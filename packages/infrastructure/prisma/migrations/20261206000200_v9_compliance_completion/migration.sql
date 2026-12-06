-- V9.0 Compliance Completion Migration:
-- Account Security (sessions metadata, email change, MFA recovery codes),
-- Privacy Requests (data export & account deletion),
-- Smart Documents Center (versions, relations, validity, usage/sharing),
-- Services Engine Extensions (sub-services, quotes, application links, drafts, requirement reviews, deliverable idempotency).

ALTER TABLE "SessionRecord"
  ADD COLUMN IF NOT EXISTS "userAgent" TEXT,
  ADD COLUMN IF NOT EXISTS "deviceLabel" TEXT,
  ADD COLUMN IF NOT EXISTS "ipAddress" TEXT,
  ADD COLUMN IF NOT EXISTS "lastSeenAt" TIMESTAMP(3);

ALTER TABLE "ServiceRequestDeliverableRecord"
  ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT,
  ADD COLUMN IF NOT EXISTS "approvalStatus" TEXT NOT NULL DEFAULT 'PUBLISHED',
  ADD COLUMN IF NOT EXISTS "sessionDetails" JSONB,
  ADD COLUMN IF NOT EXISTS "linkedDocumentId" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "ServiceRequestDeliverableRecord_requestId_idempotencyKey_key"
  ON "ServiceRequestDeliverableRecord"("requestId", "idempotencyKey")
  WHERE "idempotencyKey" IS NOT NULL;

CREATE TABLE IF NOT EXISTS "StudentEmailChangeRequestRecord" (
  "id" TEXT NOT NULL,
  "identityId" TEXT NOT NULL,
  "currentEmail" TEXT NOT NULL,
  "newEmail" TEXT NOT NULL,
  "tokenHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "expiresAt" TIMESTAMP(3) NOT NULL,
  "confirmedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentEmailChangeRequestRecord_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "StudentEmailChangeRequestRecord_tokenHash_key"
  ON "StudentEmailChangeRequestRecord"("tokenHash");
CREATE INDEX IF NOT EXISTS "StudentEmailChangeRequestRecord_identityId_status_createdAt_idx"
  ON "StudentEmailChangeRequestRecord"("identityId", "status", "createdAt");

CREATE TABLE IF NOT EXISTS "StudentMfaRecoveryCodeRecord" (
  "id" TEXT NOT NULL,
  "identityId" TEXT NOT NULL,
  "codeHash" TEXT NOT NULL,
  "usedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentMfaRecoveryCodeRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StudentMfaRecoveryCodeRecord_identityId_usedAt_idx"
  ON "StudentMfaRecoveryCodeRecord"("identityId", "usedAt");

CREATE TABLE IF NOT EXISTS "StudentPrivacyRequestRecord" (
  "id" TEXT NOT NULL,
  "studentReferenceId" TEXT NOT NULL,
  "requestKind" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "reason" TEXT,
  "policyAcknowledged" BOOLEAN NOT NULL DEFAULT false,
  "activeObligationsSnapshot" JSONB,
  "exportPayload" JSONB,
  "downloadTokenHash" TEXT,
  "expiresAt" TIMESTAMP(3),
  "completedAt" TIMESTAMP(3),
  "cancelledAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentPrivacyRequestRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StudentPrivacyRequestRecord_studentReferenceId_requestKind_createdAt_idx"
  ON "StudentPrivacyRequestRecord"("studentReferenceId", "requestKind", "createdAt");

CREATE TABLE IF NOT EXISTS "StudentDocumentRecord" (
  "id" TEXT NOT NULL,
  "studentReferenceId" TEXT NOT NULL,
  "assetId" TEXT,
  "sourceKind" TEXT NOT NULL DEFAULT 'UPLOAD',
  "sourceReferenceId" TEXT,
  "documentType" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "originalFilename" TEXT,
  "mimeType" TEXT,
  "byteSize" INTEGER,
  "relationType" TEXT NOT NULL DEFAULT 'ORIGINAL',
  "relatedDocumentId" TEXT,
  "replacesDocumentId" TEXT,
  "version" INTEGER NOT NULL DEFAULT 1,
  "isActiveVersion" BOOLEAN NOT NULL DEFAULT true,
  "language" TEXT,
  "issuingAuthority" TEXT,
  "issuedAt" TIMESTAMP(3),
  "expiresAt" TIMESTAMP(3),
  "scanStatus" TEXT NOT NULL DEFAULT 'CLEAN',
  "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED',
  "verificationNotes" TEXT,
  "verifiedBy" TEXT,
  "verifiedAt" TIMESTAMP(3),
  "metadata" JSONB,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "archivedAt" TIMESTAMP(3),
  CONSTRAINT "StudentDocumentRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StudentDocumentRecord_studentReferenceId_isActiveVersion_updatedAt_idx"
  ON "StudentDocumentRecord"("studentReferenceId", "isActiveVersion", "updatedAt");
CREATE INDEX IF NOT EXISTS "StudentDocumentRecord_studentReferenceId_expiresAt_idx"
  ON "StudentDocumentRecord"("studentReferenceId", "expiresAt");
CREATE INDEX IF NOT EXISTS "StudentDocumentRecord_assetId_idx"
  ON "StudentDocumentRecord"("assetId");

CREATE TABLE IF NOT EXISTS "StudentDocumentUsageRecord" (
  "id" TEXT NOT NULL,
  "documentId" TEXT NOT NULL,
  "documentVersion" INTEGER NOT NULL DEFAULT 1,
  "assetIdSnapshot" TEXT,
  "studentReferenceId" TEXT NOT NULL,
  "targetKind" TEXT NOT NULL,
  "targetId" TEXT NOT NULL,
  "targetLabel" TEXT,
  "requirementKey" TEXT,
  "requirementLabel" TEXT,
  "purpose" TEXT NOT NULL,
  "authorizedAudience" TEXT NOT NULL DEFAULT 'MANARATAK_REVIEW_TEAM',
  "consentGrantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "consentRevokedAt" TIMESTAMP(3),
  "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING',
  "reviewReason" TEXT,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StudentDocumentUsageRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "StudentDocumentUsageRecord_studentReferenceId_targetKind_targetId_idx"
  ON "StudentDocumentUsageRecord"("studentReferenceId", "targetKind", "targetId");
CREATE INDEX IF NOT EXISTS "StudentDocumentUsageRecord_documentId_consentRevokedAt_idx"
  ON "StudentDocumentUsageRecord"("documentId", "consentRevokedAt");

CREATE TABLE IF NOT EXISTS "ServiceRequestSubItemRecord" (
  "id" TEXT NOT NULL,
  "parentRequestId" TEXT NOT NULL,
  "studentReferenceId" TEXT NOT NULL,
  "serviceId" TEXT NOT NULL,
  "serviceTitle" TEXT NOT NULL,
  "requirementKey" TEXT,
  "status" TEXT NOT NULL DEFAULT 'REQUESTED',
  "assignedStaffId" TEXT,
  "manaratakFeeMinor" INTEGER NOT NULL DEFAULT 0,
  "externalFeeMinor" INTEGER NOT NULL DEFAULT 0,
  "currencyCode" TEXT NOT NULL DEFAULT 'USD',
  "pricingMode" TEXT NOT NULL DEFAULT 'QUOTE_REQUIRED',
  "deliverableId" TEXT,
  "linkedDocumentId" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceRequestSubItemRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ServiceRequestSubItemRecord_parentRequestId_createdAt_idx"
  ON "ServiceRequestSubItemRecord"("parentRequestId", "createdAt");
CREATE INDEX IF NOT EXISTS "ServiceRequestSubItemRecord_studentReferenceId_status_idx"
  ON "ServiceRequestSubItemRecord"("studentReferenceId", "status");

CREATE TABLE IF NOT EXISTS "ServiceRequestQuoteRecord" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "studentReferenceId" TEXT NOT NULL,
  "version" INTEGER NOT NULL DEFAULT 1,
  "status" TEXT NOT NULL DEFAULT 'PROPOSED',
  "currencyCode" TEXT NOT NULL DEFAULT 'USD',
  "manaratakFeeMinor" INTEGER NOT NULL DEFAULT 0,
  "externalFeeMinor" INTEGER NOT NULL DEFAULT 0,
  "totalMinor" INTEGER NOT NULL DEFAULT 0,
  "lineItems" JSONB NOT NULL,
  "notes" TEXT,
  "proposedBy" TEXT NOT NULL,
  "proposedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "decidedAt" TIMESTAMP(3),
  "decisionNote" TEXT,
  "expiresAt" TIMESTAMP(3),
  CONSTRAINT "ServiceRequestQuoteRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ServiceRequestQuoteRecord_requestId_version_idx"
  ON "ServiceRequestQuoteRecord"("requestId", "version");
CREATE INDEX IF NOT EXISTS "ServiceRequestQuoteRecord_studentReferenceId_status_idx"
  ON "ServiceRequestQuoteRecord"("studentReferenceId", "status");

CREATE TABLE IF NOT EXISTS "ServiceRequestApplicationLinkRecord" (
  "id" TEXT NOT NULL,
  "serviceRequestId" TEXT NOT NULL,
  "trackerId" TEXT NOT NULL,
  "studentReferenceId" TEXT NOT NULL,
  "opportunityKind" TEXT NOT NULL DEFAULT 'SCHOLARSHIP',
  "opportunityId" TEXT,
  "cycleId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceRequestApplicationLinkRecord_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ServiceRequestApplicationLinkRecord_serviceRequestId_key"
  ON "ServiceRequestApplicationLinkRecord"("serviceRequestId");
CREATE INDEX IF NOT EXISTS "ServiceRequestApplicationLinkRecord_trackerId_idx"
  ON "ServiceRequestApplicationLinkRecord"("trackerId");
CREATE INDEX IF NOT EXISTS "ServiceRequestApplicationLinkRecord_studentReferenceId_opportunityId_idx"
  ON "ServiceRequestApplicationLinkRecord"("studentReferenceId", "opportunityId");

CREATE TABLE IF NOT EXISTS "ServiceRequestDraftRecord" (
  "id" TEXT NOT NULL,
  "studentReferenceId" TEXT NOT NULL,
  "serviceKey" TEXT,
  "sourceType" TEXT,
  "sourceId" TEXT,
  "step" INTEGER NOT NULL DEFAULT 1,
  "payload" JSONB NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceRequestDraftRecord_pkey" PRIMARY KEY ("id")
);
CREATE INDEX IF NOT EXISTS "ServiceRequestDraftRecord_studentReferenceId_updatedAt_idx"
  ON "ServiceRequestDraftRecord"("studentReferenceId", "updatedAt");

CREATE TABLE IF NOT EXISTS "ServiceRequestRequirementReviewRecord" (
  "id" TEXT NOT NULL,
  "requestId" TEXT NOT NULL,
  "studentReferenceId" TEXT NOT NULL,
  "requirementKey" TEXT NOT NULL,
  "requirementLabel" TEXT NOT NULL,
  "requirementSource" TEXT NOT NULL DEFAULT 'SERVICE',
  "required" BOOLEAN NOT NULL DEFAULT true,
  "documentId" TEXT,
  "assetId" TEXT,
  "status" TEXT NOT NULL DEFAULT 'MISSING',
  "reviewReason" TEXT,
  "reviewedBy" TEXT,
  "reviewedAt" TIMESTAMP(3),
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "ServiceRequestRequirementReviewRecord_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX IF NOT EXISTS "ServiceRequestRequirementReviewRecord_requestId_requirementKey_key"
  ON "ServiceRequestRequirementReviewRecord"("requestId", "requirementKey");
CREATE INDEX IF NOT EXISTS "ServiceRequestRequirementReviewRecord_studentReferenceId_status_idx"
  ON "ServiceRequestRequirementReviewRecord"("studentReferenceId", "status");
