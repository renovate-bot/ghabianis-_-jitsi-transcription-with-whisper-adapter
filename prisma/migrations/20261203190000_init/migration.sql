CREATE TYPE "MeetingStatus" AS ENUM ('CREATED', 'ACTIVE', 'ENDED');

CREATE TABLE "Tenant" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Tenant_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "Meeting" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "roomName" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "createdBy" TEXT NOT NULL,
    "config" JSONB NOT NULL DEFAULT '{}',
    "status" "MeetingStatus" NOT NULL DEFAULT 'CREATED',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Meeting_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "TranscriptSegment" (
    "id" TEXT NOT NULL,
    "eventId" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "start" DOUBLE PRECISION,
    "end" DOUBLE PRECISION,
    "speaker" TEXT,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TranscriptSegment_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "WebhookEvent" (
    "eventId" TEXT NOT NULL,
    "meetingId" TEXT NOT NULL,
    "payload" JSONB NOT NULL,
    "receivedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "WebhookEvent_pkey" PRIMARY KEY ("eventId")
);

CREATE UNIQUE INDEX "Meeting_roomName_key" ON "Meeting"("roomName");
CREATE INDEX "Meeting_tenantId_createdAt_idx" ON "Meeting"("tenantId", "createdAt");
CREATE INDEX "Meeting_tenantId_status_idx" ON "Meeting"("tenantId", "status");
CREATE UNIQUE INDEX "TranscriptSegment_eventId_key" ON "TranscriptSegment"("eventId");
CREATE INDEX "TranscriptSegment_meetingId_createdAt_idx" ON "TranscriptSegment"("meetingId", "createdAt");
CREATE INDEX "WebhookEvent_meetingId_receivedAt_idx" ON "WebhookEvent"("meetingId", "receivedAt");

ALTER TABLE "Meeting" ADD CONSTRAINT "Meeting_tenantId_fkey"
  FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TranscriptSegment" ADD CONSTRAINT "TranscriptSegment_meetingId_fkey"
  FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "WebhookEvent" ADD CONSTRAINT "WebhookEvent_meetingId_fkey"
  FOREIGN KEY ("meetingId") REFERENCES "Meeting"("id") ON DELETE CASCADE ON UPDATE CASCADE;
