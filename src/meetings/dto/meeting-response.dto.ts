import { ApiProperty } from '@nestjs/swagger';

export class MeetingResponseDto {
  @ApiProperty({ example: 'cm123abc' })
  meetingId!: string;

  @ApiProperty({ example: 'meeting-a5d3d10b' })
  roomName!: string;

  @ApiProperty({ example: 'https://meet.example.com/meeting-a5d3d10b' })
  meetingUrl!: string;

  @ApiProperty({ example: 'meet.example.com' })
  domain!: string;

  @ApiProperty({ description: 'Short-lived Jitsi JWT. Pass it to the Jitsi client, not to other users.' })
  jwt!: string;

  @ApiProperty({ example: '2026-12-03T20:00:00.000Z' })
  expiresAt!: string;

  @ApiProperty({ example: true })
  transcriptionEnabled!: boolean;

  @ApiProperty({ example: 'created', enum: ['created', 'active', 'ended'] })
  status!: string;

  @ApiProperty({ example: '2026-12-03T19:00:00.000Z' })
  createdAt!: string;
}
