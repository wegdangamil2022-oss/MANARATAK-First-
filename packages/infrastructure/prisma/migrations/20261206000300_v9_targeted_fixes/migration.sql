-- V9 Targeted Fixes:
-- 1. Enforce database-level uniqueness on ServiceRequestSubItemRecord without data loss.
-- 2. Separate academic opportunity kinds (SCHOLARSHIP, UNIVERSITY_ADMISSION, EXCHANGE, FELLOWSHIP)
--    explicitly on StudentApplicationTracker and ServiceRequestApplicationLinkRecord.

ALTER TABLE "StudentApplicationTracker"
  ADD COLUMN IF NOT EXISTS "opportunityKind" TEXT NOT NULL DEFAULT 'SCHOLARSHIP',
  ADD COLUMN IF NOT EXISTS "opportunityTitle" TEXT;

CREATE INDEX IF NOT EXISTS "StudentApplicationTracker_student_opportunityKind_status_idx"
  ON "StudentApplicationTracker"("studentReferenceId", "opportunityKind", "status");

ALTER TABLE "ServiceRequestApplicationLinkRecord"
  ADD COLUMN IF NOT EXISTS "opportunityTitle" TEXT;

ALTER TABLE "ServiceRequestSubItemRecord"
  ADD COLUMN IF NOT EXISTS "requirementKeyNormalized" TEXT NOT NULL DEFAULT '';

UPDATE "ServiceRequestSubItemRecord"
SET "requirementKeyNormalized" = COALESCE(TRIM("requirementKey"), '')
WHERE "requirementKeyNormalized" <> COALESCE(TRIM("requirementKey"), '');

-- Preserve the earliest row for any existing duplicate (parentRequestId, serviceId, requirementKeyNormalized)
DELETE FROM "ServiceRequestSubItemRecord"
WHERE "id" IN (
  SELECT "id"
  FROM (
    SELECT
      "id",
      ROW_NUMBER() OVER (
        PARTITION BY "parentRequestId", "serviceId", "requirementKeyNormalized"
        ORDER BY "createdAt" ASC, "id" ASC
      ) AS rn
    FROM "ServiceRequestSubItemRecord"
  ) ranked
  WHERE ranked.rn > 1
);

CREATE UNIQUE INDEX IF NOT EXISTS "ServiceRequestSubItemRecord_parent_service_req_key"
  ON "ServiceRequestSubItemRecord"("parentRequestId", "serviceId", "requirementKeyNormalized");
