import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class CreateMeetingDto {
  @ApiProperty({ example: 'Weekly planning' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title!: string;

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
