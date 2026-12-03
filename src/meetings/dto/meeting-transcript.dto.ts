import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class TranscriptSegmentResponseDto {
  @ApiProperty() id!: string;
  @ApiProperty() eventId!: string;
  @ApiProperty() text!: string;
  @ApiPropertyOptional({ nullable: true, example: 1.25 }) start!: number | null;
  @ApiPropertyOptional({ nullable: true, example: 3.8 }) end!: number | null;
  @ApiPropertyOptional({ nullable: true, example: 'speaker-1' }) speaker!: string | null;
  @ApiProperty({ type: 'object', additionalProperties: true }) metadata!: Record<string, unknown>;
  @ApiProperty() createdAt!: string;
}

export class MeetingTranscriptResponseDto {
  @ApiProperty() meetingId!: string;
  @ApiProperty() roomName!: string;
  @ApiProperty() title!: string;
  @ApiProperty({ type: [TranscriptSegmentResponseDto] }) segments!: TranscriptSegmentResponseDto[];
}
