-- Rollback SQL for 20261206000200_v9_compliance_completion (disposable/non-production use or pre-cutover rollback)
DROP TABLE IF EXISTS "ServiceRequestRequirementReviewRecord";
DROP TABLE IF EXISTS "ServiceRequestDraftRecord";
DROP TABLE IF EXISTS "ServiceRequestApplicationLinkRecord";
DROP TABLE IF EXISTS "ServiceRequestQuoteRecord";
DROP TABLE IF EXISTS "ServiceRequestSubItemRecord";
DROP TABLE IF EXISTS "StudentDocumentUsageRecord";
DROP TABLE IF EXISTS "StudentDocumentRecord";
DROP TABLE IF EXISTS "StudentPrivacyRequestRecord";
DROP TABLE IF EXISTS "StudentMfaRecoveryCodeRecord";
DROP TABLE IF EXISTS "StudentEmailChangeRequestRecord";
DROP INDEX IF EXISTS "ServiceRequestDeliverableRecord_requestId_idempotencyKey_key";
ALTER TABLE "ServiceRequestDeliverableRecord"
  DROP COLUMN IF EXISTS "linkedDocumentId",
  DROP COLUMN IF EXISTS "sessionDetails",
  DROP COLUMN IF EXISTS "approvalStatus",
  DROP COLUMN IF EXISTS "idempotencyKey";
ALTER TABLE "SessionRecord"
  DROP COLUMN IF EXISTS "lastSeenAt",
  DROP COLUMN IF EXISTS "ipAddress",
  DROP COLUMN IF EXISTS "deviceLabel",
  DROP COLUMN IF EXISTS "userAgent";
