import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsObject, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';

export class CreateMeetingDto {
  @ApiProperty({ example: 'Weekly planning' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

  @ApiPropertyOptional({
    example: '2026-12-10T14:30:00+01:00',
    description: 'Scheduled meeting start in ISO 8601 format with an explicit timezone offset.',
  })
  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(?:Z|[+-]\d{2}:\d{2})$/, { message: 'scheduledAt must include a timezone, such as Z or +01:00' })
  scheduledAt?: string;

  @ApiProperty({ example: 'user-123' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  userId!: string;

  @ApiProperty({ example: 'tenant-123' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  tenantId!: string;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true, example: { startWithAudioMuted: true } })
  @IsOptional()
  @IsObject()
  config?: Record<string, unknown>;
}
