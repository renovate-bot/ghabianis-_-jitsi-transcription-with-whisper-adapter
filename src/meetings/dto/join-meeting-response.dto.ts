import { ApiProperty } from '@nestjs/swagger';

export class JoinMeetingResponseDto {
  @ApiProperty({ example: 'cm123abc' })
  meetingId!: string;

  @ApiProperty({ example: 'meeting-a5d3d10b' })
  roomName!: string;

  @ApiProperty({ example: 'https://localhost:8000/meeting-a5d3d10b?jwt=...' })
  meetingUrl!: string;

  @ApiProperty({ example: 'localhost' })
  domain!: string;

  @ApiProperty({ description: 'Fresh short-lived Jitsi JWT for this user and room.' })
  jwt!: string;

  @ApiProperty({ example: '2026-12-03T21:00:00.000Z' })
  expiresAt!: string;
}
