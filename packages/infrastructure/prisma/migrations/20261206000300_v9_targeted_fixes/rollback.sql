-- Reverse SQL for 20261206000300_v9_targeted_fixes
DROP INDEX IF EXISTS "ServiceRequestSubItemRecord_parent_service_req_key";
ALTER TABLE "ServiceRequestSubItemRecord" DROP COLUMN IF EXISTS "requirementKeyNormalized";
ALTER TABLE "ServiceRequestApplicationLinkRecord" DROP COLUMN IF EXISTS "opportunityTitle";
DROP INDEX IF EXISTS "StudentApplicationTracker_student_opportunityKind_status_idx";
ALTER TABLE "StudentApplicationTracker" DROP COLUMN IF EXISTS "opportunityTitle";
ALTER TABLE "StudentApplicationTracker" DROP COLUMN IF EXISTS "opportunityKind";
