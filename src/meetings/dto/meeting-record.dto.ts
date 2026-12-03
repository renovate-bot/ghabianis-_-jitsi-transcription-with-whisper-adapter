import { ApiProperty } from '@nestjs/swagger';

export class MeetingRecordDto {
  @ApiProperty() id!: string;
  @ApiProperty() tenantId!: string;
  @ApiProperty() roomName!: string;
  @ApiProperty() title!: string;
  @ApiProperty() createdBy!: string;
  @ApiProperty({ type: 'object', additionalProperties: true }) config!: Record<string, unknown>;
  @ApiProperty({ enum: ['created', 'active', 'ended'] }) status!: string;
  @ApiProperty() createdAt!: string;
  @ApiProperty() updatedAt!: string;
}
