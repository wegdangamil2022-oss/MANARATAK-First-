-- Rollback persistent student session policy columns
ALTER TABLE "SessionRecord"
  DROP COLUMN IF EXISTS "absoluteExpiresAt",
  DROP COLUMN IF EXISTS "slidingTtlSeconds",
  DROP COLUMN IF EXISTS "sessionPolicy";
