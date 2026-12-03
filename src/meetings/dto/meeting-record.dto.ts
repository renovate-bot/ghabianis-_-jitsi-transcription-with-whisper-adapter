import { ApiProperty } from '@nestjs/swagger';

export class MeetingRecordDto {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() roomName!: string;
  @ApiProperty({ example: 'http://localhost:3000/meetings/meeting-id/join?tenantId=tenant-123', description: 'Persistent NestJS join page URL; refreshes issue a fresh Jitsi token.' }) meetingUrl!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: String, format: 'date-time', nullable: true }) scheduledAt!: string | null;
  @ApiProperty() createdBy!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) config!: Record<string, unknown>;
  @ApiProperty({ enum: ['created', 'active', 'ended'] }) status!: string;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}
