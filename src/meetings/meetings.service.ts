import { Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { JitsiTokenService } from './jitsi-token.service';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateMeetingInput {
  title: string;
  userId: string;
  tenantId: string;
  config?: Record<string, unknown>;
}

export interface MeetingRecord {
  id: string;
  roomName: string;
  title: string;
  tenantId: string;
  createdBy: string;
  config: Record<string, unknown>;
  status: string;
  createdAt: string;
}

@Injectable()
export class MeetingsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jitsiToken: JitsiTokenService,
  ) {}

  async create(input: CreateMeetingInput) {
    const domain = process.env.JITSI_DOMAIN;
    if (!domain) throw new Error('JITSI_DOMAIN is required');
    const meetingBaseUrl = (process.env.JITSI_MEETING_URL ?? 'https://localhost:8000').replace(/\/$/, '');

    const id = randomBytes(16).toString('hex');
    const roomName = `meeting-${id}`;
    const jwt = await this.jitsiToken.generate({
      room: roomName,
      userId: input.userId,
      moderator: true,
      tenantId: input.tenantId,
    });
    const meeting = await this.prisma.$transaction(async (transaction) => {
      await transaction.tenant.upsert({
        where: { id: input.tenantId },
        update: {},
        create: { id: input.tenantId },
      });
      return transaction.meeting.create({
        data: {
          id,
          tenantId: input.tenantId,
          roomName,
          title: input.title,
          createdBy: input.userId,
          config: (input.config ?? {}) as Prisma.InputJsonValue,
        },
      });
    });
    return {
      meetingId: id,
      roomName,
      meetingUrl: `${meetingBaseUrl}/${roomName}?jwt=${encodeURIComponent(jwt)}`,
      domain,
      jwt,
      expiresAt: new Date(Date.now() + 3_600_000).toISOString(),
      transcriptionEnabled: true,
      status: meeting.status.toLowerCase(),
      createdAt: meeting.createdAt.toISOString(),
    };
  }

  async list(tenantId: string) {
    const meetings = await this.prisma.meeting.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return meetings.map((meeting) => ({ ...meeting, status: meeting.status.toLowerCase() }));
  }

  async get(tenantId: string, meetingId: string) {
    const meeting = await this.prisma.meeting.findFirst({ where: { id: meetingId, tenantId } });
    if (!meeting) throw new NotFoundException('Meeting not found');
    return { ...meeting, status: meeting.status.toLowerCase() };
  }

  async getTranscript(tenantId: string, meetingId: string) {
    const meeting = await this.prisma.meeting.findFirst({
      where: { id: meetingId, tenantId },
      select: { id: true, roomName: true, title: true },
    });
    if (!meeting) throw new NotFoundException('Meeting not found');

    const segments = await this.prisma.transcriptSegment.findMany({
      where: { meetingId: meeting.id },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    });
    return { meetingId: meeting.id, roomName: meeting.roomName, title: meeting.title, segments };
  }
}
