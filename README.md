<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Realtime Whisper Adapter

This repository includes a FastAPI WebSocket adapter at `adapter/` for the
`opus-transcriber-proxy` OpenAI Realtime custom provider. It accepts mono,
signed PCM16 little-endian audio at 24 kHz, buffers `input_audio_buffer.append`
events until `input_audio_buffer.commit`, and transcribes locally with
`faster-whisper`. It responds with Realtime `session.created` / `session.updated`
events and transcription `started`, `delta`, and `completed` events.

### Run with Docker Compose

The Compose stack includes Jitsi Meet (web, Prosody, Jicofo, and Videobridge),
the transcription proxy and Whisper adapter, the Nest API, and PostgreSQL. Its
Docker network is created by Compose. Add the settings from `.env.example` to
your existing `.env` (keep any existing settings), and replace all example
values. Generate an adapter secret
with PowerShell using:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Use the generated value for `WHISPER_ADAPTER_SECRET`; Compose passes it to both
the proxy and adapter. Set `JITSI_DOMAIN=localhost`, choose a `JITSI_JWT_APP_ID`,
and use the same `JITSI_JWT_APP_SECRET` for the API and Jitsi services. Set the
database, webhook, Jicofo, and JVB passwords as well. With the example local
URL, open Jitsi at `https://localhost:8000`. Meeting creation returns a local
link with its short-lived JWT included, so it can be opened directly. Jitsi's
Videobridge publishes UDP port 10000 for media.

```dotenv
WHISPER_ADAPTER_SECRET=replace-with-a-long-random-secret
POSTGRES_PASSWORD=replace-with-a-database-password
JITSI_DOMAIN=localhost
JITSI_MEETING_URL=https://localhost:8000
JITSI_JWT_APP_ID=jitsi-local
JITSI_JWT_APP_SECRET=replace-with-a-long-random-secret
JICOFO_AUTH_PASSWORD=replace-with-a-random-jicofo-password
JVB_AUTH_PASSWORD=replace-with-a-random-jvb-password
TRANSCRIPTION_WEBHOOK_SECRET=replace-with-a-webhook-secret
```

Build and start the services with `docker compose up -d --build`. The first
adapter start downloads the configured Whisper model into the persistent
`whisper-models` volume. Choose `WHISPER_MODEL` (`tiny`, `base`, `small`, etc.),
`WHISPER_DEVICE`, and `WHISPER_COMPUTE_TYPE` in Compose to match available CPU
or GPU resources. The adapter's HTTP health endpoint is `/health`; its
WebSocket endpoint is `/v1/realtime` on port 9000 inside the Compose network.

The proxy should pass `WHISPER_ADAPTER_SECRET` as an `Authorization: Bearer`
token. The adapter also accepts `x-api-key`. Set an empty secret only for
isolated local development. Audio beyond `MAX_AUDIO_SECONDS` is rejected;
the default is ten minutes per commit. Each commit is a complete inference
request, so callers should commit at utterance/segment boundaries.

The adapter currently supports PCM16 input and transcription events. It does
not resample audio or implement server-side VAD, output audio, or general
Realtime response generation; callers must provide 24 kHz PCM16 and commit
the audio buffer.

## NestJS API

The Nest application listens on port 3000 by default. `GET /` is a simple
process check. Interactive API documentation is available at
`http://localhost:3000/api/docs` (OpenAPI JSON at `/api/docs-json`). The UI
includes request/response examples and a **Try it out** form for each route.
The meeting endpoints are:

- `POST /meetings` with `{ "title", "userId", "tenantId", "scheduledAt?", "config?" }` creates
  a room and saves a stable NestJS join-page URL in the database. `meetingUrl`
  and `persistentMeetingUrl` both contain that URL. Opening it loads Jitsi in a
  fullscreen page and mints a fresh Jitsi JWT each time, so reloading the page
  renews the token without changing the meeting link. `directMeetingUrl` is a
  tokenized Jitsi URL for clients that integrate Jitsi directly. `GET /meetings`
  and `GET /meetings/:meetingId` return the persisted join-page URL.
  `scheduledAt` is optional and must be ISO 8601 with a
  timezone, for example `2026-12-10T14:30:00+01:00`.
- The join-page URL is served by NestJS at `GET /meetings/:meetingId/join` with
  `tenantId` in the query string. Set `API_PUBLIC_URL` to the URL browsers use
  to reach the NestJS API; it defaults to `http://localhost:3000`.
- `POST /meetings/:meetingId/join-token` with an `x-tenant-id` header and
  `{ "userId" }` issues a fresh join URL for an existing room. Use this after
  the URL's JWT expires; tokens last 24 hours by default and can be configured
  with `JITSI_JWT_TTL_SECONDS`.
- `PATCH /meetings/:meetingId` with an `x-tenant-id` header updates `title`,
  `scheduledAt`, and/or `config`. Send `scheduledAt: null` to clear its schedule.
- `DELETE /meetings/:meetingId` with an `x-tenant-id` header deletes the meeting
  and its stored transcript segments and webhook events.
- `GET /meetings` and `GET /meetings/:meetingId` require an `x-tenant-id`
  header and only return records for that tenant.
- `GET /meetings/:meetingId/transcript` returns the saved final transcript
  segments for that meeting. Use the `meetingId` returned by `POST /meetings`
  and provide the same `x-tenant-id` header.
- `POST /transcription/webhooks/transcription` accepts `{ "eventId",
  "meetingId", "text", "start?", "end?", "speaker?", "metadata?" }` and requires
  `x-webhook-signature: sha256=<hex HMAC-SHA256>` over the exact raw request
  body, using `TRANSCRIPTION_WEBHOOK_SECRET`. Repeated event IDs are
  acknowledged idempotently.

For the transcription route, Swagger exposes the signature header field. To
try it, compute `sha256=` plus the HMAC-SHA256 hex digest of the exact JSON
request bytes using `TRANSCRIPTION_WEBHOOK_SECRET`; use the same bytes in
Swagger's request body. The signature is verified against the raw body.

Meeting, transcript segment, and webhook idempotency records are stored in
PostgreSQL using Prisma. The schema is in `prisma/schema.prisma`, with the
initial migration in `prisma/migrations/`. Compose waits for PostgreSQL and
runs `prisma migrate deploy` before starting the API. For local development,
set `DATABASE_URL`, then run `npm run db:deploy` and `npm run db:generate`.
The proxy forwards final transcription events to the local Whisper adapter's
dispatcher, which signs and posts them to the Nest webhook. The adapter maps
the Jitsi room name to the meeting record before saving each segment. After
starting transcription in the meeting, use **GET `/meetings/{meetingId}/transcript`**
in Swagger to retrieve the saved segments. Interim captions are not persisted.

The schema models tenants, meetings, transcript segments, and idempotent
webhook events. The Redis Compose service is currently unused. The
meeting API does not yet authenticate callers, so supplied tenant and user IDs
must only be accepted behind a trusted authentication layer before public use.

## Project setup

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Run tests

```bash
# unit tests
$ npm run test

# e2e tests
$ npm run test:e2e

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).
