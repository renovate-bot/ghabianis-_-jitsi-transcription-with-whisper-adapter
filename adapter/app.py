"""OpenAI Realtime-compatible WebSocket adapter backed by faster-whisper."""

import asyncio
import base64
import binascii
import hashlib
import hmac
import json
import logging
import os
import uuid
from concurrent.futures import ThreadPoolExecutor
from typing import Any

import numpy as np
import requests
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from faster_whisper import WhisperModel

logging.basicConfig(level=os.getenv("LOG_LEVEL", "INFO"))
logger = logging.getLogger("whisper-adapter")

MODEL_NAME = os.getenv("WHISPER_MODEL", "base")
MODEL_DEVICE = os.getenv("WHISPER_DEVICE", "cpu")
MODEL_COMPUTE_TYPE = os.getenv("WHISPER_COMPUTE_TYPE", "int8")
SAMPLE_RATE = 24_000
MAX_AUDIO_SECONDS = int(os.getenv("MAX_AUDIO_SECONDS", "600"))
SECRET = os.getenv("ADAPTER_SECRET", "")
WEBHOOK_URL = os.getenv("TRANSCRIPTION_WEBHOOK_URL", "")
WEBHOOK_SECRET = os.getenv("TRANSCRIPTION_WEBHOOK_SECRET", "")

app = FastAPI(title="Realtime Whisper Adapter", version="1.0.0")
executor = ThreadPoolExecutor(max_workers=int(os.getenv("WHISPER_WORKERS", "1")))
model: WhisperModel | None = None


@app.on_event("startup")
def load_model() -> None:
    global model
    logger.info("Loading faster-whisper model %s on %s", MODEL_NAME, MODEL_DEVICE)
    model = WhisperModel(
        MODEL_NAME,
        device=MODEL_DEVICE,
        compute_type=MODEL_COMPUTE_TYPE,
        download_root=os.getenv("WHISPER_MODEL_DIR", "/models"),
    )
    logger.info("Whisper model ready")


@app.get("/health")
def health() -> dict[str, Any]:
    return {"status": "ok" if model is not None else "loading", "model": MODEL_NAME}


class SessionState:
    def __init__(self) -> None:
        self.audio = bytearray()
        self.language: str | None = None
        self.item_id: str | None = None

    def clear(self) -> None:
        self.audio.clear()
        self.item_id = None


def _transcribe(audio_bytes: bytes, language: str | None) -> list[dict[str, Any]]:
    if model is None:
        raise RuntimeError("Whisper model is not ready")
    audio = np.frombuffer(audio_bytes, dtype="<i2").astype(np.float32) / 32768.0
    segments, _ = model.transcribe(
        audio,
        language=language,
        beam_size=1,
        vad_filter=True,
        without_timestamps=False,
    )
    return [
        {"text": segment.text.strip(), "start": segment.start, "end": segment.end}
        for segment in segments
        if segment.text.strip()
    ]


async def _send_error(ws: WebSocket, message: str, code: str = "invalid_request_error") -> None:
    await ws.send_json({
        "type": "error",
        "error": {"type": code, "code": code, "message": message, "param": None, "event_id": None},
    })


async def _transcribe_commit(ws: WebSocket, state: SessionState) -> None:
    if not state.audio:
        await _send_error(ws, "Cannot commit an empty audio buffer.")
        return
    item_id = state.item_id or f"item_{uuid.uuid4().hex}"
    audio = bytes(state.audio)
    state.clear()
    try:
        await ws.send_json({
            "type": "conversation.item.input_audio_transcription.started",
            "event_id": f"event_{uuid.uuid4().hex}",
            "item_id": item_id,
            "content_index": 0,
        })
        segments = await asyncio.get_running_loop().run_in_executor(
            executor, _transcribe, audio, state.language
        )
        pieces: list[str] = []
        for segment in segments:
            piece = segment["text"]
            if pieces and not piece[0].isspace():
                piece = " " + piece
            pieces.append(piece)
            await ws.send_json({
                "type": "conversation.item.input_audio_transcription.delta",
                "event_id": f"event_{uuid.uuid4().hex}",
                "item_id": item_id,
                "content_index": 0,
                "delta": piece,
            })
        transcript = "".join(pieces).strip()
        if not transcript:
            transcript = ""
        await ws.send_json({
            "type": "conversation.item.input_audio_transcription.completed",
            "event_id": f"event_{uuid.uuid4().hex}",
            "item_id": item_id,
            "content_index": 0,
            "transcript": transcript,
        })
    except Exception:
        logger.exception("Transcription failed")
        await _send_error(ws, "Transcription failed.", "server_error")


@app.websocket("/v1/realtime")
async def realtime(ws: WebSocket) -> None:
    # Jicofo passes the custom provider key in X-Custom-Openai-Api-Key.
    supplied = ws.headers.get("authorization", "")
    token = (
        supplied.removeprefix("Bearer ")
        or ws.headers.get("x-custom-openai-api-key", "")
        or ws.headers.get("x-api-key", "")
    )
    if SECRET and not hmac.compare_digest(token, SECRET):
        await ws.close(code=1008, reason="Unauthorized")
        return

    await ws.accept(subprotocol="realtime")
    state = SessionState()
    session_id = f"sess_{uuid.uuid4().hex}"
    await ws.send_json({
        "type": "session.created",
        "event_id": f"event_{uuid.uuid4().hex}",
        "session": {
            "id": session_id,
            "object": "realtime.session",
            "model": "whisper-" + MODEL_NAME,
            "modalities": ["text"],
            "input_audio_format": "pcm16",
            "input_audio_transcription": {"model": "whisper-" + MODEL_NAME},
        },
    })

    try:
        while True:
            raw = await ws.receive_text()
            try:
                message = json.loads(raw)
            except json.JSONDecodeError:
                await _send_error(ws, "Message must be valid JSON.")
                continue

            event_type = message.get("type")
            if event_type == "session.update":
                session = message.get("session") or {}
                transcription = session.get("input_audio_transcription") or {}
                language = transcription.get("language")
                state.language = language if isinstance(language, str) and language else None
                await ws.send_json({
                    "type": "session.updated",
                    "event_id": f"event_{uuid.uuid4().hex}",
                    "session": {
                        "id": session_id,
                        "object": "realtime.session",
                        "model": "whisper-" + MODEL_NAME,
                        "input_audio_format": "pcm16",
                        "input_audio_transcription": {"model": "whisper-" + MODEL_NAME, "language": state.language},
                    },
                })
            elif event_type == "input_audio_buffer.append":
                encoded = message.get("audio")
                if not isinstance(encoded, str):
                    await _send_error(ws, "Audio append event must include base64 audio.")
                    continue
                try:
                    chunk = base64.b64decode(encoded, validate=True)
                except (binascii.Error, ValueError):
                    await _send_error(ws, "Audio must be valid base64.")
                    continue
                if len(state.audio) + len(chunk) > MAX_AUDIO_SECONDS * SAMPLE_RATE * 2:
                    await _send_error(ws, f"Audio buffer exceeds {MAX_AUDIO_SECONDS} seconds.")
                    state.clear()
                    continue
                state.audio.extend(chunk)
                state.item_id = state.item_id or f"item_{uuid.uuid4().hex}"
            elif event_type == "input_audio_buffer.commit":
                if len(state.audio) % 2:
                    await _send_error(ws, "PCM16 audio buffer must contain an even number of bytes.")
                    state.clear()
                    continue
                await _transcribe_commit(ws, state)
            elif event_type == "input_audio_buffer.clear":
                state.clear()
                await ws.send_json({"type": "input_audio_buffer.cleared", "event_id": f"event_{uuid.uuid4().hex}"})
            elif event_type in {"response.create", "response.cancel", "conversation.item.create"}:
                # The transcription proxy controls commits; generation and turn detection are not used.
                continue
            else:
                await _send_error(ws, f"Unsupported event type: {event_type}")
    except WebSocketDisconnect:
        logger.debug("Realtime client disconnected: %s", session_id)


def _forward_transcript(payload: dict[str, Any]) -> None:
    if not WEBHOOK_URL or not WEBHOOK_SECRET:
        raise RuntimeError("Transcript webhook is not configured")

    body = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    signature = hmac.new(WEBHOOK_SECRET.encode("utf-8"), body, hashlib.sha256).hexdigest()
    response = requests.post(
        WEBHOOK_URL,
        data=body,
        headers={"Content-Type": "application/json", "x-webhook-signature": f"sha256={signature}"},
        timeout=15,
    )
    response.raise_for_status()


@app.websocket("/dispatcher")
async def dispatcher(ws: WebSocket) -> None:
    """Persist final transcripts received from opus-transcriber-proxy."""
    authorization = ws.headers.get("authorization", "")
    supplied = authorization.removeprefix("Bearer ")
    if not WEBHOOK_SECRET or not hmac.compare_digest(supplied, WEBHOOK_SECRET):
        await ws.close(code=1008, reason="Unauthorized")
        return
    if not WEBHOOK_URL:
        await ws.close(code=1011, reason="Transcript webhook is not configured")
        return

    await ws.accept()
    try:
        while True:
            raw = await ws.receive_text()
            try:
                message = json.loads(raw)
                session_id = str(message["sessionId"])
                endpoint_id = str(message.get("endpointId", ""))
                text = str(message["text"]).strip()
                timestamp = int(message["timestamp"])
            except (json.JSONDecodeError, KeyError, TypeError, ValueError):
                logger.warning("Ignoring malformed dispatcher transcript message")
                continue

            if not session_id or not text:
                continue

            event_fingerprint = "\0".join((session_id, endpoint_id, str(timestamp), text))
            event_id = "jitsi_" + hashlib.sha256(event_fingerprint.encode("utf-8")).hexdigest()
            payload = {
                "eventId": event_id,
                # Prosody sets the dispatcher sessionId to the Jitsi room name.
                "meetingId": session_id,
                "text": text,
                "speaker": endpoint_id or None,
                "metadata": {
                    "endpointId": endpoint_id or None,
                    "timestamp": timestamp,
                    "language": message.get("language"),
                },
            }
            try:
                await asyncio.to_thread(_forward_transcript, payload)
            except Exception:
                logger.exception("Failed to persist transcript event %s", event_id)
    except WebSocketDisconnect:
        logger.info("Transcription dispatcher disconnected")

