import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO8601, IsObject, IsOptional, IsString, Matches, MaxLength, MinLength, ValidateIf } from 'class-validator';

export class UpdateMeetingDto {
  @ApiPropertyOptional({ example: 'Updated planning meeting' })
  @ValidateIf((_object, value) => value !== undefined)
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title?: string;

  @ApiPropertyOptional({
    example: '2026-12-10T14:30:00+01:00',
    nullable: true,
    description: 'ISO 8601 start time with timezone. Set null to clear the schedule.',
  })
  @IsOptional()
  @IsISO8601({ strict: true, strictSeparator: true })
  @Matches(/(?:Z|[+-]\d{2}:\d{2})$/, { message: 'scheduledAt must include a timezone, such as Z or +01:00' })
  scheduledAt?: string | null;

  @ApiPropertyOptional({ type: 'object', additionalProperties: true })
  @ValidateIf((_object, value) => value !== undefined)
  @IsObject()
  config?: Record<string, unknown>;
}
