import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomBytes } from 'node:crypto';
import { Prisma } from '@prisma/client';
import { JitsiTokenService } from './jitsi-token.service';
import { PrismaService } from '../prisma/prisma.service';

export interface CreateMeetingInput {
  title: string;
  userId: string;
  tenantId: string;
  config?: Record<string, unknown>;
  scheduledAt?: string;
}

export interface UpdateMeetingInput {
  title?: string;
  scheduledAt?: string | null;
  config?: Record<string, unknown>;
}

export interface MeetingRecord {
  id: string;
  roomName: string;
  meetingUrl: string | null;
  title: string;
  scheduledAt: Date | null;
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
    const nestMeetingUrl = this.nestJoinUrl(id, input.tenantId);
    const issuedToken = this.jitsiToken.generate({
      room: roomName,
      userId: input.userId,
      moderator: true,
      tenantId: input.tenantId,
    });
    const directMeetingUrl = `${meetingBaseUrl}/${roomName}?jwt=${encodeURIComponent(issuedToken.token)}`;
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
          meetingUrl: nestMeetingUrl,
          scheduledAt: input.scheduledAt ? new Date(input.scheduledAt) : null,
          createdBy: input.userId,
          config: (input.config ?? {}) as Prisma.InputJsonValue,
        },
      });
    });
    return {
      meetingId: id,
      roomName,
      meetingUrl: nestMeetingUrl,
      persistentMeetingUrl: nestMeetingUrl,
      directMeetingUrl,
      domain,
      jwt: issuedToken.token,
      expiresAt: issuedToken.expiresAt,
      transcriptionEnabled: true,
      scheduledAt: meeting.scheduledAt?.toISOString() ?? null,
      status: meeting.status.toLowerCase(),
      createdAt: meeting.createdAt.toISOString(),
    };
  }

  async createJoinToken(tenantId: string, meetingId: string, userId: string) {
    const meeting = await this.prisma.meeting.findFirst({
      where: { id: meetingId, tenantId },
      select: { id: true, roomName: true, createdBy: true },
    });
    if (!meeting) throw new NotFoundException('Meeting not found');

    const domain = process.env.JITSI_DOMAIN;
    if (!domain) throw new Error('JITSI_DOMAIN is required');
    const meetingBaseUrl = (process.env.JITSI_MEETING_URL ?? 'https://localhost:8000').replace(/\/$/, '');
    const issuedToken = this.jitsiToken.generate({
      room: meeting.roomName,
      userId,
      moderator: meeting.createdBy === userId,
      tenantId,
    });

    return {
      meetingId: meeting.id,
      roomName: meeting.roomName,
      meetingUrl: `${meetingBaseUrl}/${meeting.roomName}?jwt=${encodeURIComponent(issuedToken.token)}`,
      domain,
      jwt: issuedToken.token,
      expiresAt: issuedToken.expiresAt,
    };
  }

  async createJoinPage(tenantId: string, meetingId: string, userId?: string): Promise<string> {
    const meeting = await this.prisma.meeting.findFirst({
      where: { id: meetingId, tenantId },
      select: { createdBy: true },
    });
    if (!meeting) throw new NotFoundException('Meeting not found');

    const join = await this.createJoinToken(tenantId, meetingId, userId || meeting.createdBy);
    const src = join.meetingUrl.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Join meeting</title>
  <style>html,body{width:100%;height:100%;margin:0;overflow:hidden}iframe{width:100%;height:100%;border:0}</style>
</head>
<body><iframe title="Jitsi meeting" allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write" allowfullscreen src="${src}"></iframe></body>
</html>`;
  }

  async list(tenantId: string) {
    const meetings = await this.prisma.meeting.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'desc' },
    });
    return meetings.map((meeting) => ({
      ...meeting,
      meetingUrl: meeting.meetingUrl ?? this.nestJoinUrl(meeting.id, meeting.tenantId),
      status: meeting.status.toLowerCase(),
    }));
  }

  async get(tenantId: string, meetingId: string) {
    const meeting = await this.prisma.meeting.findFirst({ where: { id: meetingId, tenantId } });
    if (!meeting) throw new NotFoundException('Meeting not found');
    return {
      ...meeting,
      meetingUrl: meeting.meetingUrl ?? this.nestJoinUrl(meeting.id, meeting.tenantId),
      status: meeting.status.toLowerCase(),
    };
  }

  private nestJoinUrl(meetingId: string, tenantId: string): string {
    const apiBaseUrl = (process.env.API_PUBLIC_URL ?? 'http://localhost:3000').replace(/\/$/, '');
    const url = new URL(`${apiBaseUrl}/meetings/${encodeURIComponent(meetingId)}/join`);
    url.searchParams.set('tenantId', tenantId);
    return url.toString();
  }

  async update(tenantId: string, meetingId: string, input: UpdateMeetingInput) {
    if (Object.keys(input).length === 0) {
      throw new BadRequestException('At least one of title, scheduledAt, or config must be provided');
    }

    const existing = await this.prisma.meeting.findFirst({
      where: { id: meetingId, tenantId },
      select: { id: true },
    });
    if (!existing) throw new NotFoundException('Meeting not found');

    const meeting = await this.prisma.meeting.update({
      where: { id: meetingId },
      data: {
        title: input.title,
        scheduledAt: input.scheduledAt === undefined
          ? undefined
          : input.scheduledAt === null
            ? null
            : new Date(input.scheduledAt),
        config: input.config === undefined ? undefined : input.config as Prisma.InputJsonValue,
      },
    });
    return { ...meeting, status: meeting.status.toLowerCase() };
  }

  async delete(tenantId: string, meetingId: string) {
    const meeting = await this.prisma.meeting.findFirst({
      where: { id: meetingId, tenantId },
      select: { id: true },
    });
    if (!meeting) throw new NotFoundException('Meeting not found');

    await this.prisma.meeting.delete({ where: { id: meetingId } });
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
