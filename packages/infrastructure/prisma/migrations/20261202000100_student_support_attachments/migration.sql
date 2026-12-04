-- CreateTable
CREATE TABLE IF NOT EXISTS "StudentSupportAttachmentRecord" (
    "id" TEXT NOT NULL,
    "caseId" TEXT NOT NULL,
    "studentId" TEXT NOT NULL,
    "uploadedBy" TEXT NOT NULL,
    "uploaderKind" TEXT NOT NULL,
    "filename" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "byteSize" INTEGER NOT NULL,
    "sha256" TEXT NOT NULL,
    "contentBytes" BYTEA NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StudentSupportAttachmentRecord_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "StudentSupportAttachmentRecord_caseId_createdAt_idx" ON "StudentSupportAttachmentRecord"("caseId", "createdAt");

-- AddForeignKey
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'StudentSupportAttachmentRecord_caseId_fkey'
  ) THEN
    ALTER TABLE "StudentSupportAttachmentRecord"
      ADD CONSTRAINT "StudentSupportAttachmentRecord_caseId_fkey"
      FOREIGN KEY ("caseId") REFERENCES "StudentSupportCaseRecord"("id")
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;
