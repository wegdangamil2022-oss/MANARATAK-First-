-- Add persistent student session policy, sliding idle window, and absolute max lifetime
ALTER TABLE "SessionRecord"
  ADD COLUMN IF NOT EXISTS "sessionPolicy" TEXT NOT NULL DEFAULT 'STANDARD',
  ADD COLUMN IF NOT EXISTS "slidingTtlSeconds" INTEGER,
  ADD COLUMN IF NOT EXISTS "absoluteExpiresAt" TIMESTAMP(3);
