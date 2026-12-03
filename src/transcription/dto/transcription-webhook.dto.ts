import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsNumber, IsObject, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class TranscriptionWebhookDto {
  @ApiProperty({ example: 'evt_01JXYZ1234567890' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  eventId!: string;

  @ApiProperty({ example: 'meeting-a5d3d10b', description: 'Meeting database ID or Jitsi room name.' })
  @IsString()
  @MinLength(1)
  meetingId!: string;

  @ApiProperty({ example: 'Welcome to the meeting.' })
  @IsString()
  @MaxLength(20000)
  text!: string;

  @ApiPropertyOptional({ example: 1.25, minimum: 0, description: 'Segment start time in seconds.' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  start?: number;

  @ApiPropertyOptional({ example: 3.8, minimum: 0, description: 'Segment end time in seconds.' })
  @IsOptional()
  @IsNumber()
  @Min(0)
  end?: number;

  @ApiPropertyOptional({ example: 'speaker-1' })
  @IsOptional()
  @IsString()
  @MaxLength(128)
  speaker?: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @IsOptional()
  @IsObject()
  metadata?: Record<string, unknown>;
}
