import { BadRequestException, Body, Controller, Get, Headers, Param, Post } from '@nestjs/common';
import { ApiBadRequestResponse, ApiCreatedResponse, ApiHeader, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { MeetingResponseDto } from './dto/meeting-response.dto';
import { MeetingRecordDto } from './dto/meeting-record.dto';
import { MeetingTranscriptResponseDto } from './dto/meeting-transcript.dto';
import { MeetingsService } from './meetings.service';

@ApiTags('Meetings')
@Controller('meetings')
export class MeetingsController {
  constructor(private readonly meetings: MeetingsService) {}

  @Post()
  @ApiOperation({ summary: 'Create a Jitsi meeting and issue a signed join token' })
  @ApiCreatedResponse({ type: MeetingResponseDto })
  @ApiBadRequestResponse({ description: 'Request body failed validation.' })
  create(@Body() body: CreateMeetingDto) {
    return this.meetings.create(body);
  }

  @Get()
  @ApiOperation({ summary: 'List meetings for a tenant' })
  @ApiHeader({ name: 'x-tenant-id', required: true, example: 'tenant-123' })
  @ApiOkResponse({ type: MeetingRecordDto, isArray: true })
  @ApiBadRequestResponse({ description: 'The x-tenant-id header is required.' })
  list(@Headers('x-tenant-id') tenantId?: string) {
    if (!tenantId) throw new BadRequestException('x-tenant-id header is required');
    return this.meetings.list(tenantId);
  }

  @Get(':meetingId')
  @ApiOperation({ summary: 'Get a meeting by ID within a tenant' })
  @ApiHeader({ name: 'x-tenant-id', required: true, example: 'tenant-123' })
  @ApiOkResponse({ type: MeetingRecordDto })
  @ApiBadRequestResponse({ description: 'The x-tenant-id header is required.' })
  @ApiNotFoundResponse({ description: 'Meeting not found for the supplied tenant.' })
  get(@Param('meetingId') meetingId: string, @Headers('x-tenant-id') tenantId?: string) {
    if (!tenantId) throw new BadRequestException('x-tenant-id header is required');
    return this.meetings.get(tenantId, meetingId);
  }

  @Get(':meetingId/transcript')
  @ApiOperation({ summary: 'Retrieve saved transcript segments for a meeting' })
  @ApiHeader({ name: 'x-tenant-id', required: true, example: 'tenant-123' })
  @ApiOkResponse({ type: MeetingTranscriptResponseDto })
  @ApiBadRequestResponse({ description: 'The x-tenant-id header is required.' })
  @ApiNotFoundResponse({ description: 'Meeting not found for the supplied tenant.' })
  transcript(@Param('meetingId') meetingId: string, @Headers('x-tenant-id') tenantId?: string) {
    if (!tenantId) throw new BadRequestException('x-tenant-id header is required');
    return this.meetings.getTranscript(tenantId, meetingId);
  }
}
