import { BadRequestException, Body, Controller, Delete, Get, Header, Headers, HttpCode, HttpStatus, Param, Patch, Post, Query } from '@nestjs/common';
import { ApiBadRequestResponse, ApiCreatedResponse, ApiHeader, ApiNoContentResponse, ApiNotFoundResponse, ApiOkResponse, ApiOperation, ApiProduces, ApiQuery, ApiTags } from '@nestjs/swagger';
import { CreateMeetingDto } from './dto/create-meeting.dto';
import { MeetingResponseDto } from './dto/meeting-response.dto';
import { MeetingRecordDto } from './dto/meeting-record.dto';
import { MeetingTranscriptResponseDto } from './dto/meeting-transcript.dto';
import { JoinMeetingDto } from './dto/join-meeting.dto';
import { JoinMeetingResponseDto } from './dto/join-meeting-response.dto';
import { UpdateMeetingDto } from './dto/update-meeting.dto';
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

  @Post(':meetingId/join-token')
  @ApiOperation({ summary: 'Issue a fresh Jitsi token for an existing meeting (use after a token expires)' })
  @ApiHeader({ name: 'x-tenant-id', required: true, example: 'tenant-123' })
  @ApiCreatedResponse({ type: JoinMeetingResponseDto })
  @ApiBadRequestResponse({ description: 'The x-tenant-id header or userId is missing or invalid.' })
  @ApiNotFoundResponse({ description: 'Meeting not found for the supplied tenant.' })
  joinToken(
    @Param('meetingId') meetingId: string,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: JoinMeetingDto,
  ) {
    if (!tenantId) throw new BadRequestException('x-tenant-id header is required');
    return this.meetings.createJoinToken(tenantId, meetingId, body.userId);
  }

  @Get(':meetingId/join')
  @Header('Content-Type', 'text/html; charset=utf-8')
  @ApiOperation({ summary: 'Open a meeting through a persistent NestJS link; refreshes issue a fresh Jitsi token' })
  @ApiProduces('text/html')
  @ApiQuery({ name: 'tenantId', required: true, example: 'tenant-123' })
  @ApiQuery({ name: 'userId', required: false, example: 'user-123' })
  @ApiOkResponse({ description: 'Fullscreen page that loads the Jitsi meeting and renews its token on each page load.' })
  @ApiNotFoundResponse({ description: 'Meeting not found for the supplied tenant.' })
  joinPage(
    @Param('meetingId') meetingId: string,
    @Query('tenantId') tenantId?: string,
    @Query('userId') userId?: string,
  ) {
    if (!tenantId) throw new BadRequestException('tenantId query parameter is required');
    return this.meetings.createJoinPage(tenantId, meetingId, userId);
  }

  @Patch(':meetingId')
  @ApiOperation({ summary: 'Update a meeting title, scheduled start time, or configuration' })
  @ApiHeader({ name: 'x-tenant-id', required: true, example: 'tenant-123' })
  @ApiOkResponse({ type: MeetingRecordDto })
  @ApiBadRequestResponse({ description: 'Invalid body, missing tenant header, or no update fields supplied.' })
  @ApiNotFoundResponse({ description: 'Meeting not found for the supplied tenant.' })
  update(
    @Param('meetingId') meetingId: string,
    @Headers('x-tenant-id') tenantId: string | undefined,
    @Body() body: UpdateMeetingDto,
  ) {
    if (!tenantId) throw new BadRequestException('x-tenant-id header is required');
    return this.meetings.update(tenantId, meetingId, body);
  }

  @Delete(':meetingId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Delete a meeting and its saved transcript data' })
  @ApiHeader({ name: 'x-tenant-id', required: true, example: 'tenant-123' })
  @ApiNoContentResponse({ description: 'Meeting and related transcript records deleted.' })
  @ApiBadRequestResponse({ description: 'The x-tenant-id header is required.' })
  @ApiNotFoundResponse({ description: 'Meeting not found for the supplied tenant.' })
  async remove(@Param('meetingId') meetingId: string, @Headers('x-tenant-id') tenantId?: string) {
    if (!tenantId) throw new BadRequestException('x-tenant-id header is required');
    await this.meetings.delete(tenantId, meetingId);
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
