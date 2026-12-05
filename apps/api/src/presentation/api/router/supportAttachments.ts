import { createHash, randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';

export const SUPPORT_ATTACHMENT_MAX_BYTES = 8 * 1024 * 1024;

export const ALLOWED_SUPPORT_ATTACHMENT_MIMES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);

export interface SupportAttachmentSummary {
  id: string;
  caseId: string;
  uploaderKind: 'STUDENT' | 'AGENT';
  filename: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

export interface SupportAttachmentDownload extends SupportAttachmentSummary {
  contentBytes: Buffer;
}

const ensuredClients = new WeakSet<PrismaClient>();

export async function ensureSupportAttachmentsTable(prisma: PrismaClient): Promise<void> {
  if (ensuredClients.has(prisma)) return;
  await prisma.$executeRawUnsafe(`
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
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "StudentSupportAttachmentRecord_caseId_createdAt_idx"
    ON "StudentSupportAttachmentRecord"("caseId", "createdAt")
  `);
  ensuredClients.add(prisma);
}

export function sanitizeAttachmentFilename(raw: string): string {
  const base = raw
    .replace(/[/\\]/g, '_')
    .replace(/[\u0000-\u001F\u007F"<>|:*?]/g, '')
    .trim();
  if (!base) return 'attachment';
  return base.slice(0, 180);
}

function matchesMagicBytes(buf: Buffer, mimeType: string): boolean {
  if (buf.length < 4) return false;
  switch (mimeType) {
    case 'application/pdf':
      return buf.subarray(0, 5).toString('ascii') === '%PDF-';
    case 'image/png':
      return (
        buf.length >= 8 &&
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47 &&
        buf[4] === 0x0d &&
        buf[5] === 0x0a &&
        buf[6] === 0x1a &&
        buf[7] === 0x0a
      );
    case 'image/jpeg':
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    case 'image/webp':
      return (
        buf.length >= 12 &&
        buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
        buf.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    case 'application/vnd.openxmlformats-officedocument.wordprocessingml.document':
      return buf[0] === 0x50 && buf[1] === 0x4b && (buf[2] === 0x03 || buf[2] === 0x05);
    default:
      return false;
  }
}

export function normalizeAttachmentMime(rawHeader: string | undefined): string {
  return (rawHeader ?? '').split(';')[0].trim().toLowerCase();
}

export function validateAttachmentUpload(
  buf: Buffer,
  rawMimeType: string | undefined,
  rawFilename: string | undefined,
): { filename: string; mimeType: string; byteSize: number; sha256: string } {
  const mimeType = normalizeAttachmentMime(rawMimeType);
  if (!ALLOWED_SUPPORT_ATTACHMENT_MIMES.has(mimeType)) {
    throw new Error('SUPPORT_ATTACHMENT_TYPE_UNSUPPORTED');
  }
  if (!Buffer.isBuffer(buf) || buf.length < 1 || buf.length > SUPPORT_ATTACHMENT_MAX_BYTES) {
    throw new Error('SUPPORT_ATTACHMENT_SIZE_INVALID');
  }
  if (!matchesMagicBytes(buf, mimeType)) {
    throw new Error('SUPPORT_ATTACHMENT_SIGNATURE_INVALID');
  }
  const filename = sanitizeAttachmentFilename(rawFilename || 'file');
  const sha256 = createHash('sha256').update(buf).digest('hex');
  return { filename, mimeType, byteSize: buf.length, sha256 };
}

export async function saveSupportAttachment(
  prisma: PrismaClient,
  input: {
    caseId: string;
    studentId: string;
    uploadedBy: string;
    uploaderKind: 'STUDENT' | 'AGENT';
    filename: string;
    mimeType: string;
    byteSize: number;
    sha256: string;
    contentBytes: Buffer;
  },
): Promise<SupportAttachmentSummary> {
  await ensureSupportAttachmentsTable(prisma);
  const id = randomUUID();
  const createdAt = new Date();
  await prisma.$executeRaw`
    INSERT INTO "StudentSupportAttachmentRecord"
      ("id", "caseId", "studentId", "uploadedBy", "uploaderKind", "filename", "mimeType", "byteSize", "sha256", "contentBytes", "createdAt")
    VALUES
      (${id}, ${input.caseId}, ${input.studentId}, ${input.uploadedBy}, ${input.uploaderKind}, ${input.filename}, ${input.mimeType}, ${input.byteSize}, ${input.sha256}, ${input.contentBytes}, ${createdAt})
  `;
  return {
    id,
    caseId: input.caseId,
    uploaderKind: input.uploaderKind,
    filename: input.filename,
    mimeType: input.mimeType,
    byteSize: input.byteSize,
    createdAt: createdAt.toISOString(),
  };
}

export async function listSupportAttachments(
  prisma: PrismaClient,
  caseId: string,
): Promise<SupportAttachmentSummary[]> {
  await ensureSupportAttachmentsTable(prisma);
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      caseId: string;
      uploaderKind: string;
      filename: string;
      mimeType: string;
      byteSize: number;
      createdAt: Date;
    }>
  >`
    SELECT "id", "caseId", "uploaderKind", "filename", "mimeType", "byteSize", "createdAt"
    FROM "StudentSupportAttachmentRecord"
    WHERE "caseId" = ${caseId}
    ORDER BY "createdAt" ASC
    LIMIT 100
  `;
  return rows.map((row) => ({
    id: row.id,
    caseId: row.caseId,
    uploaderKind: row.uploaderKind === 'AGENT' ? 'AGENT' : 'STUDENT',
    filename: row.filename,
    mimeType: row.mimeType,
    byteSize: Number(row.byteSize),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  }));
}

export async function getSupportAttachment(
  prisma: PrismaClient,
  caseId: string,
  attachmentId: string,
): Promise<SupportAttachmentDownload | null> {
  await ensureSupportAttachmentsTable(prisma);
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      caseId: string;
      uploaderKind: string;
      filename: string;
      mimeType: string;
      byteSize: number;
      contentBytes: Uint8Array | Buffer;
      createdAt: Date;
    }>
  >`
    SELECT "id", "caseId", "uploaderKind", "filename", "mimeType", "byteSize", "contentBytes", "createdAt"
    FROM "StudentSupportAttachmentRecord"
    WHERE "id" = ${attachmentId} AND "caseId" = ${caseId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    caseId: row.caseId,
    uploaderKind: row.uploaderKind === 'AGENT' ? 'AGENT' : 'STUDENT',
    filename: row.filename,
    mimeType: row.mimeType,
    byteSize: Number(row.byteSize),
    contentBytes: Buffer.isBuffer(row.contentBytes)
      ? row.contentBytes
      : Buffer.from(row.contentBytes),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}

export async function listSupportAttachmentsForStudent(
  prisma: PrismaClient,
  studentId: string,
): Promise<SupportAttachmentSummary[]> {
  await ensureSupportAttachmentsTable(prisma);
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      caseId: string;
      uploaderKind: string;
      filename: string;
      mimeType: string;
      byteSize: number;
      createdAt: Date;
    }>
  >`
    SELECT "id", "caseId", "uploaderKind", "filename", "mimeType", "byteSize", "createdAt"
    FROM "StudentSupportAttachmentRecord"
    WHERE "studentId" = ${studentId}
    ORDER BY "createdAt" DESC
    LIMIT 150
  `;
  return rows.map((row) => ({
    id: row.id,
    caseId: row.caseId,
    uploaderKind: row.uploaderKind === 'AGENT' ? 'AGENT' : 'STUDENT',
    filename: row.filename,
    mimeType: row.mimeType,
    byteSize: Number(row.byteSize),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  }));
}

export async function getSupportAttachmentForStudent(
  prisma: PrismaClient,
  studentId: string,
  attachmentId: string,
): Promise<SupportAttachmentDownload | null> {
  await ensureSupportAttachmentsTable(prisma);
  const rows = await prisma.$queryRaw<
    Array<{
      id: string;
      caseId: string;
      uploaderKind: string;
      filename: string;
      mimeType: string;
      byteSize: number;
      contentBytes: Uint8Array | Buffer;
      createdAt: Date;
    }>
  >`
    SELECT "id", "caseId", "uploaderKind", "filename", "mimeType", "byteSize", "contentBytes", "createdAt"
    FROM "StudentSupportAttachmentRecord"
    WHERE "id" = ${attachmentId} AND "studentId" = ${studentId}
    LIMIT 1
  `;
  const row = rows[0];
  if (!row) return null;
  return {
    id: row.id,
    caseId: row.caseId,
    uploaderKind: row.uploaderKind === 'AGENT' ? 'AGENT' : 'STUDENT',
    filename: row.filename,
    mimeType: row.mimeType,
    byteSize: Number(row.byteSize),
    contentBytes: Buffer.isBuffer(row.contentBytes)
      ? row.contentBytes
      : Buffer.from(row.contentBytes),
    createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : String(row.createdAt),
  };
}
