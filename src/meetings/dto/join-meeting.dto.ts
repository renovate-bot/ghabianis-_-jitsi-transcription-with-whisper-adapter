import { ApiProperty } from '@nestjs/swagger';
import { IsString, MaxLength, MinLength } from 'class-validator';

export class JoinMeetingDto {
  @ApiProperty({ example: 'user-123', description: 'Stable ID of the user joining the meeting.' })
  @IsString()
  @MinLength(1)
  @MaxLength(128)
  userId!: string;
}
