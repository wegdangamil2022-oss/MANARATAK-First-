-- V9.0 Student Account & Admin Service Center Bridge Tables
-- Preserves all legacy support cases, immutable message triggers, and service requests.

CREATE TABLE IF NOT EXISTS "StudentPermanentThreadRecord" (
    "studentId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "lastStudentReadAt" TIMESTAMP(3),
    "lastStaffReadAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentPermanentThreadRecord_pkey" PRIMARY KEY ("studentId")
);

CREATE INDEX IF NOT EXISTS "StudentPermanentThreadRecord_caseId_idx"
    ON "StudentPermanentThreadRecord"("caseId");

CREATE TABLE IF NOT EXISTS "SupportMessageContextRecord" (
    "messageId" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "cardKind" TEXT NOT NULL,
    "serviceRequestId" TEXT,
    "serviceRequestPublicId" TEXT,
    "serviceTitle" TEXT,
    "serviceStatus" TEXT,
    "deliverableId" TEXT,
    "attachmentId" TEXT,
    "filename" TEXT,
    "mimeType" TEXT,
    "byteSize" INTEGER,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "SupportMessageContextRecord_pkey" PRIMARY KEY ("messageId")
);

CREATE INDEX IF NOT EXISTS "SupportMessageContextRecord_studentId_createdAt_idx"
    ON "SupportMessageContextRecord"("studentId", "createdAt");

CREATE INDEX IF NOT EXISTS "SupportMessageContextRecord_serviceRequestId_idx"
    ON "SupportMessageContextRecord"("serviceRequestId");

CREATE UNIQUE INDEX IF NOT EXISTS "SupportMessageContextRecord_studentId_idempotencyKey_key"
    ON "SupportMessageContextRecord"("studentId", "idempotencyKey")
    WHERE "idempotencyKey" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "ServiceRequestDeliverableRecord" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "attachmentId" TEXT NOT NULL,
    "artifactType" TEXT NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 1,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "deliveryMode" TEXT NOT NULL,
    "notes" TEXT,
    "deliveredBy" TEXT NOT NULL,
    "deliveredAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "receiptConfirmedAt" TIMESTAMP(3),
    "revisionRequestedAt" TIMESTAMP(3),
    "revisionReason" TEXT,
    "messageId" TEXT,

    CONSTRAINT "ServiceRequestDeliverableRecord_pkey" PRIMARY KEY ("id")
);

CREATE INDEX IF NOT EXISTS "ServiceRequestDeliverableRecord_requestId_deliveredAt_idx"
    ON "ServiceRequestDeliverableRecord"("requestId", "deliveredAt");

CREATE INDEX IF NOT EXISTS "ServiceRequestDeliverableRecord_studentId_deliveredAt_idx"
    ON "ServiceRequestDeliverableRecord"("studentId", "deliveredAt");
