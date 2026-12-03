import { ApiProperty } from '@nestjs/swagger';

export class MeetingResponseDto {
  @ApiProperty({ example: 'cm123abc' })
  meetingId!: string;

  @ApiProperty({ example: 'meeting-a5d3d10b' })
  roomName!: string;

  @ApiProperty({ example: 'http://localhost:3000/meetings/meeting-id/join?tenantId=tenant-123', description: 'Persistent NestJS join page URL; refreshes issue a fresh Jitsi token.' })
  meetingUrl!: string;

  @ApiProperty({ example: 'http://localhost:3000/meetings/meeting-id/join?tenantId=tenant-123' })
  persistentMeetingUrl!: string;

  @ApiProperty({ example: 'https://meet.example.com/meeting-a5d3d10b?jwt=...' })
  directMeetingUrl!: string;

  @ApiProperty({ example: 'meet.example.com' })
  domain!: string;

  @ApiProperty({ description: 'Short-lived Jitsi JWT. Pass it to the Jitsi client, not to other users.' })
  jwt!: string;

  @ApiProperty({ example: '2026-12-03T20:00:00.000Z' })
  expiresAt!: string;

  @ApiProperty({ example: true })
  transcriptionEnabled!: boolean;

  @ApiProperty({ example: '2026-12-10T13:30:00.000Z', nullable: true })
  scheduledAt!: string | null;

  @ApiProperty({ example: 'created', enum: ['created', 'active', 'ended'] })
  status!: string;

  @ApiProperty({ example: '2026-12-03T19:00:00.000Z' })
  createdAt!: string;
}
