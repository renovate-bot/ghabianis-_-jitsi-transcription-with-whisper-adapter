import {
  Controller,
  Headers,
  HttpCode,
  NotFoundException,
  Post,
  UnauthorizedException,
  Body,
  Injectable,
  Req,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { Prisma } from '@prisma/client';
import type { RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';
import { ApiBadRequestResponse, ApiBody, ApiHeader, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse } from '@nestjs/swagger';
import { TranscriptionWebhookDto } from './dto/transcription-webhook.dto';

@Injectable()
export class TranscriptionService {
  constructor(private readonly prisma: PrismaService) {}

  async persistSegment(dto: TranscriptionWebhookDto) {
    const meeting = await this.prisma.meeting.findFirst({
      where: { OR: [{ id: dto.meetingId }, { roomName: dto.meetingId }] },
      select: { id: true },
    });
    if (!meeting) throw new NotFoundException('Meeting not found for transcript event');

    const payload = JSON.parse(JSON.stringify({ ...dto, meetingId: meeting.id })) as Prisma.InputJsonValue;

    try {
      const segment = await this.prisma.$transaction(async (transaction) => {
        await transaction.webhookEvent.create({
          data: { eventId: dto.eventId, meetingId: meeting.id, payload },
        });
        return transaction.transcriptSegment.create({
          data: {
            eventId: dto.eventId,
            meetingId: meeting.id,
            text: dto.text,
            start: dto.start,
            end: dto.end,
            speaker: dto.speaker,
            metadata: (dto.metadata ?? {}) as Prisma.InputJsonValue,
          },
        });
      });
      return { segment, duplicate: false };
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const existing = await this.prisma.transcriptSegment.findUnique({
          where: { eventId: dto.eventId },
        });
        if (existing) return { segment: existing, duplicate: true };
      }
      throw error;
    }
  }
}

@ApiTags('Transcription')
@Controller('transcription')
export class TranscriptionController {
  constructor(private readonly transcription: TranscriptionService) {}

  @Post('webhooks/transcription')
  @HttpCode(200)
  @ApiOperation({ summary: 'Receive and persist one transcription segment' })
  @ApiBody({ type: TranscriptionWebhookDto })
  @ApiHeader({
    name: 'x-webhook-signature',
    required: true,
    description: 'sha256=<hex HMAC-SHA256 of the exact raw request body>',
    example: 'sha256=0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef',
  })
  @ApiOkResponse({ description: 'Segment accepted; duplicate event IDs return duplicate=true.' })
  @ApiBadRequestResponse({ description: 'Request body failed validation.' })
  @ApiUnauthorizedResponse({ description: 'Signature is missing or invalid.' })
  @ApiNotFoundResponse({ description: 'The meeting ID or room name was not found.' })
  async handleTranscriptionWebhook(
    @Body() body: TranscriptionWebhookDto,
    @Headers('x-webhook-signature') signature?: string,
    @Req() request?: RawBodyRequest<Request>,
  ) {
    const secret = process.env.TRANSCRIPTION_WEBHOOK_SECRET;
    if (!secret) throw new Error('TRANSCRIPTION_WEBHOOK_SECRET is required');
    if (!signature) throw new UnauthorizedException('Missing webhook signature');

    const expected = createHmac('sha256', secret)
      .update(request?.rawBody ?? JSON.stringify(body))
      .digest('hex');
    const provided = signature.replace(/^sha256=/i, '');
    const expectedBytes = Buffer.from(expected, 'hex');
    const providedBytes = Buffer.from(provided, 'hex');
    if (providedBytes.length !== expectedBytes.length || !timingSafeEqual(expectedBytes, providedBytes)) {
      throw new UnauthorizedException('Invalid webhook signature');
    }

    const result = await this.transcription.persistSegment(body as TranscriptionWebhookDto);
    return { received: true, duplicate: result.duplicate, segment: result.segment };
  }
}
