import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import {
  ensureSupportAttachmentsTable,
  getSupportAttachment,
  saveSupportAttachment,
  validateAttachmentUpload,
} from './V9SupportAttachmentsStore';

export type DeliveryMode = 'CHAT_ONLY' | 'OFFICIAL_DELIVERY_ONLY' | 'OFFICIAL_DELIVERY_AND_CHAT';

export type MessageContextCardKind =
  | 'SERVICE_REQUEST'
  | 'SERVICE_NOTICE'
  | 'CHAT_ATTACHMENT'
  | 'OFFICIAL_DELIVERY'
  | 'REVISION_REQUEST'
  | 'REQUIREMENT_REQUEST'
  | 'QUOTE_PROPOSED'
  | 'QUOTE_ACCEPTED'
  | 'QUOTE_DECLINED';

export interface MessageContextCardDto {
  cardKind: MessageContextCardKind;
  serviceRequestId?: string | null;
  serviceRequestPublicId?: string | null;
  serviceTitle?: string | null;
  serviceStatus?: string | null;
  deliverableId?: string | null;
  attachmentId?: string | null;
  filename?: string | null;
  mimeType?: string | null;
  byteSize?: number | null;
}

export interface UnifiedThreadMessageDto {
  id: string;
  caseId: string;
  authorId: string;
  authorKind: 'STUDENT' | 'AGENT';
  visibility: 'PUBLIC' | 'INTERNAL';
  body: string;
  createdAt: string;
  contextCard?: MessageContextCardDto | null;
}

export interface UnifiedStudentThreadDto {
  studentId: string;
  studentDisplayName: string | null;
  studentEmail?: string | null;
  permanentCaseId: string;
  permanentCasePublicId: string;
  studentUnreadCount: number;
  staffUnreadCount: number;
  lastStudentReadAt: string | null;
  lastStaffReadAt: string | null;
  hasMoreOlder?: boolean;
  oldestCursor?: string | null;
  messages: UnifiedThreadMessageDto[];
  linkedRequests: Array<{
    id: string;
    publicId: string;
    serviceId: string;
    serviceTitle: string;
    status: string;
    updatedAt: string;
  }>;
}

export interface ServiceDeliverableSessionDetails {
  sessionKind?: 'CONSULTATION' | 'BOOKING_CONFIRMATION' | 'EXAM_REGISTRATION' | 'COURSE_ENROLLMENT' | 'OTHER';
  scheduledAt?: string | null;
  timezone?: string | null;
  meetingUrl?: string | null;
  confirmationCode?: string | null;
  summary?: string | null;
}

export interface ServiceRequestDeliverableDto {
  id: string;
  requestId: string;
  attachmentId: string;
  artifactType: string;
  version: number;
  filename: string;
  mimeType: string;
  byteSize: number;
  deliveryMode: DeliveryMode;
  notes: string | null;
  deliveredBy: string;
  deliveredAt: string;
  receiptConfirmedAt: string | null;
  revisionRequestedAt: string | null;
  revisionReason: string | null;
  messageId: string | null;
  approvalStatus?: string;
  sessionDetails?: ServiceDeliverableSessionDetails | null;
  linkedDocumentId?: string | null;
}

export interface AdminUnifiedStudentInboxRowDto {
  studentId: string;
  studentDisplayName: string | null;
  studentEmail: string | null;
  permanentCaseId: string;
  permanentCasePublicId: string;
  lastMessagePreview: string;
  lastMessageAt: string | null;
  lastMessageAuthorKind: 'STUDENT' | 'AGENT' | null;
  staffUnreadCount: number;
  activeServiceRequestsCount: number;
  totalServiceRequestsCount: number;
}

export interface StudentIdentitySummary {
  studentId: string;
  displayName: string | null;
  primaryEmail: string | null;
}

const SYSTEM_SERVICES_ACTOR_ID = 'system:manaratak-services';
const ensuredBridgeClients = new WeakSet<object>();

export async function ensureV9StudentServiceBridgeTables(prisma: PrismaClient): Promise<void> {
  await ensureSupportAttachmentsTable(prisma);
  if (ensuredBridgeClients.has(prisma)) return;

  await prisma.$executeRawUnsafe(`
    CREATE TABLE IF NOT EXISTS "StudentPermanentThreadRecord" (
      "studentId" TEXT NOT NULL,
      "caseId" TEXT NOT NULL,
      "lastStudentReadAt" TIMESTAMP(3),
      "lastStaffReadAt" TIMESTAMP(3),
      "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
      CONSTRAINT "StudentPermanentThreadRecord_pkey" PRIMARY KEY ("studentId")
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "StudentPermanentThreadRecord_caseId_idx"
    ON "StudentPermanentThreadRecord"("caseId")
  `);
  await prisma.$executeRawUnsafe(`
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
    )
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "SupportMessageContextRecord_studentId_createdAt_idx"
    ON "SupportMessageContextRecord"("studentId", "createdAt")
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "SupportMessageContextRecord_serviceRequestId_idx"
    ON "SupportMessageContextRecord"("serviceRequestId")
  `);
  await prisma.$executeRawUnsafe(`
    CREATE UNIQUE INDEX IF NOT EXISTS "SupportMessageContextRecord_studentId_idempotencyKey_key"
    ON "SupportMessageContextRecord"("studentId", "idempotencyKey")
    WHERE "idempotencyKey" IS NOT NULL
  `).catch(() => {});
  await prisma.$executeRawUnsafe(`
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
      "idempotencyKey" TEXT,
      "approvalStatus" TEXT NOT NULL DEFAULT 'PUBLISHED',
      "sessionDetails" JSONB,
      "linkedDocumentId" TEXT,
      CONSTRAINT "ServiceRequestDeliverableRecord_pkey" PRIMARY KEY ("id")
    )
  `);
  await prisma.$executeRawUnsafe(`
    ALTER TABLE "ServiceRequestDeliverableRecord"
      ADD COLUMN IF NOT EXISTS "idempotencyKey" TEXT,
      ADD COLUMN IF NOT EXISTS "approvalStatus" TEXT NOT NULL DEFAULT 'PUBLISHED',
      ADD COLUMN IF NOT EXISTS "sessionDetails" JSONB,
      ADD COLUMN IF NOT EXISTS "linkedDocumentId" TEXT
  `).catch(() => {});
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "ServiceRequestDeliverableRecord_requestId_deliveredAt_idx"
    ON "ServiceRequestDeliverableRecord"("requestId", "deliveredAt")
  `);
  await prisma.$executeRawUnsafe(`
    CREATE INDEX IF NOT EXISTS "ServiceRequestDeliverableRecord_studentId_deliveredAt_idx"
    ON "ServiceRequestDeliverableRecord"("studentId", "deliveredAt")
  `);

  ensuredBridgeClients.add(prisma);
}

/**
 * Ensures the system services actor exists in IdentityRecord so Postgres FK on
 * StudentSupportMessageRecord.authorId never fails on automated receipt messages.
 */
async function ensureSystemActorIdentity(prisma: PrismaClient, authorId: string): Promise<string> {
  if (authorId !== SYSTEM_SERVICES_ACTOR_ID) return authorId;
  const identityDelegate = (prisma as any).identityRecord;
  if (!identityDelegate?.upsert) return authorId;
  try {
    await identityDelegate.upsert({
      where: { id: SYSTEM_SERVICES_ACTOR_ID },
      update: {},
      create: {
        id: SYSTEM_SERVICES_ACTOR_ID,
        type: 'SYSTEM',
        status: 'ACTIVE',
        createdBy: SYSTEM_SERVICES_ACTOR_ID,
      },
    });
  } catch {
    // Non-blocking in test mocks or restricted schemas; message insert will report real FK state.
  }
  return authorId;
}

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

export function sanitizeInternalActionUrl(raw: string | null | undefined, fallback: string): string {
  const value = (raw ?? '').trim();
  if (!value) return fallback;
  if (value.length > 300) return fallback;
  if (/^\/(?:ar\/|en\/)?(?:student|scholarships|universities|majors|countries|courses|services|international-tests|articles|careers|favorites|notifications|tools)(?:[/?#][^\s<>]*)?$/i.test(value)) {
    return value;
  }
  return fallback;
}

export async function validateLinkedStudentActionUrl(
  prisma: PrismaClient,
  studentId: string,
  rawUrl: string | null | undefined,
  fallback: string,
): Promise<string> {
  const sanitized = sanitizeInternalActionUrl(rawUrl, fallback);
  if (sanitized === fallback) return sanitized;
  try {
    const parsed = new URL(sanitized, 'https://manarataked.local');
    const reqId = parsed.searchParams.get('requestId');
    if (reqId && (prisma as any).serviceRequestRecord?.findFirst) {
      const owned = await prisma.serviceRequestRecord.findFirst({
        where: { OR: [{ id: reqId }, { publicId: reqId }], studentReferenceId: studentId },
        select: { id: true },
      });
      if (!owned) return fallback;
    }
    const trackerId = parsed.searchParams.get('trackerId');
    if (trackerId && (prisma as any).studentApplicationTracker?.findFirst) {
      const ownedTracker = await prisma.studentApplicationTracker.findFirst({
        where: { id: trackerId, studentReferenceId: studentId },
        select: { id: true },
      });
      if (!ownedTracker) return fallback;
    }
  } catch {
    return fallback;
  }
  return sanitized;
}

export async function resolveStudentIdentitiesMap(
  prisma: PrismaClient,
  studentIds: readonly string[],
): Promise<Map<string, StudentIdentitySummary>> {
  const uniqueIds = Array.from(new Set(studentIds.filter(Boolean)));
  const map = new Map<string, StudentIdentitySummary>();
  if (uniqueIds.length === 0) return map;

  const [users, workspaces] = await Promise.all([
    prisma.userRecord.findMany({
      where: { identityId: { in: uniqueIds } },
      select: { identityId: true, displayName: true, primaryEmail: true },
    }),
    prisma.studentWorkspace.findMany({
      where: { studentReferenceId: { in: uniqueIds } },
      select: { studentReferenceId: true, displayName: true },
    }),
  ]);

  const userById = new Map(users.map((u) => [u.identityId, u]));
  const wsById = new Map(workspaces.map((w) => [w.studentReferenceId, w]));

  for (const id of uniqueIds) {
    const user = userById.get(id);
    const ws = wsById.get(id);
    const rawName = (ws?.displayName || user?.displayName || '').trim();
    map.set(id, {
      studentId: id,
      displayName: rawName.length > 0 ? rawName : null,
      primaryEmail: user?.primaryEmail ?? null,
    });
  }
  return map;
}

export async function getOrCreatePermanentStudentThread(
  prisma: PrismaClient,
  studentId: string,
): Promise<{
  studentId: string;
  caseId: string;
  publicId: string;
  lastStudentReadAt: Date | null;
  lastStaffReadAt: Date | null;
}> {
  await ensureV9StudentServiceBridgeTables(prisma);

  const existingRows = await prisma.$queryRaw<
    Array<{
      studentId: string;
      caseId: string;
      lastStudentReadAt: Date | null;
      lastStaffReadAt: Date | null;
    }>
  >`
    SELECT "studentId", "caseId", "lastStudentReadAt", "lastStaffReadAt"
    FROM "StudentPermanentThreadRecord"
    WHERE "studentId" = ${studentId}
    LIMIT 1
  `;

  if (existingRows[0]) {
    const existingCase = await prisma.studentSupportCaseRecord.findUnique({
      where: { id: existingRows[0].caseId },
      select: { id: true, publicId: true, status: true },
    });
    if (existingCase) {
      if (['RESOLVED', 'CLOSED', 'CANCELLED'].includes(existingCase.status)) {
        await prisma.studentSupportCaseRecord.update({
          where: { id: existingCase.id },
          data: { status: 'OPEN', closedAt: null, resolvedAt: null, version: { increment: 1 } },
        });
      }
      return {
        studentId,
        caseId: existingCase.id,
        publicId: existingCase.publicId,
        lastStudentReadAt: existingRows[0].lastStudentReadAt,
        lastStaffReadAt: existingRows[0].lastStaffReadAt,
      };
    }
  }

  const existingCase = await prisma.studentSupportCaseRecord.findFirst({
    where: { studentId },
    orderBy: [{ updatedAt: 'desc' }, { createdAt: 'desc' }],
    select: { id: true, publicId: true, status: true },
  });

  let canonicalCaseId: string;
  let canonicalPublicId: string;

  if (existingCase) {
    canonicalCaseId = existingCase.id;
    canonicalPublicId = existingCase.publicId;
    if (['RESOLVED', 'CLOSED', 'CANCELLED'].includes(existingCase.status)) {
      await prisma.studentSupportCaseRecord.update({
        where: { id: existingCase.id },
        data: { status: 'OPEN', closedAt: null, resolvedAt: null, version: { increment: 1 } },
      });
    }
  } else {
    canonicalCaseId = randomUUID();
    canonicalPublicId = `CONV-${canonicalCaseId.slice(0, 8).toUpperCase()}`;
    const now = new Date();
    await prisma.studentSupportCaseRecord.create({
      data: {
        id: canonicalCaseId,
        publicId: canonicalPublicId,
        studentId,
        title: 'محادثة فريق منارتك',
        category: 'GENERAL',
        status: 'OPEN',
        priority: 'NORMAL',
        origin: 'STUDENT_PORTAL',
        version: 1,
        lastStudentMessageAt: now,
        slaSnapshot: { firstResponseHours: 24, resolutionHours: 72, reopenDays: 36500 },
      },
    });
  }

  // Atomic conflict-safe 1-to-1 binding: first writer wins, concurrent callers adopt canonical caseId
  await prisma.$executeRaw`
    INSERT INTO "StudentPermanentThreadRecord" ("studentId", "caseId", "updatedAt")
    VALUES (${studentId}, ${canonicalCaseId}, NOW())
    ON CONFLICT ("studentId") DO NOTHING
  `;

  const confirmed = await prisma.$queryRaw<
    Array<{
      studentId: string;
      caseId: string;
      lastStudentReadAt: Date | null;
      lastStaffReadAt: Date | null;
    }>
  >`
    SELECT "studentId", "caseId", "lastStudentReadAt", "lastStaffReadAt"
    FROM "StudentPermanentThreadRecord"
    WHERE "studentId" = ${studentId}
    LIMIT 1
  `;

  const row = confirmed[0];
  const resolvedCase =
    row && row.caseId !== canonicalCaseId
      ? await prisma.studentSupportCaseRecord.findUnique({
          where: { id: row.caseId },
          select: { id: true, publicId: true },
        })
      : { id: canonicalCaseId, publicId: canonicalPublicId };

  return {
    studentId,
    caseId: resolvedCase?.id ?? canonicalCaseId,
    publicId: resolvedCase?.publicId ?? canonicalPublicId,
    lastStudentReadAt: row?.lastStudentReadAt ?? null,
    lastStaffReadAt: row?.lastStaffReadAt ?? null,
  };
}

async function recomputeStudentUnreadNotificationStat(
  prisma: PrismaClient,
  studentId: string,
): Promise<number> {
  const unreadCount = await prisma.studentNotificationProjection.count({
    where: { studentReferenceId: studentId, readAt: null },
  });
  await prisma.studentPersonalStatistics
    .updateMany({
      where: { studentReferenceId: studentId },
      data: { unreadNotifications: unreadCount },
    })
    .catch(() => {});
  return unreadCount;
}

export async function countUnifiedThreadUnread(
  prisma: PrismaClient,
  studentId: string,
  lastStudentReadAt: Date | null,
  lastStaffReadAt: Date | null,
): Promise<{ studentUnreadCount: number; staffUnreadCount: number }> {
  const cases = await prisma.studentSupportCaseRecord.findMany({
    where: { studentId },
    select: { id: true },
  });
  const caseIds = cases.map((c) => c.id);
  if (caseIds.length === 0) return { studentUnreadCount: 0, staffUnreadCount: 0 };

  const [studentUnreadCount, staffUnreadCount] = await Promise.all([
    prisma.studentSupportMessageRecord.count({
      where: {
        caseId: { in: caseIds },
        authorKind: 'AGENT',
        visibility: 'PUBLIC',
        ...(lastStudentReadAt ? { createdAt: { gt: lastStudentReadAt } } : {}),
      },
    }),
    prisma.studentSupportMessageRecord.count({
      where: {
        caseId: { in: caseIds },
        authorKind: 'STUDENT',
        visibility: 'PUBLIC',
        ...(lastStaffReadAt ? { createdAt: { gt: lastStaffReadAt } } : {}),
      },
    }),
  ]);
  return { studentUnreadCount, staffUnreadCount };
}

export async function upsertAggregatedSupportMessageNotification(
  prisma: PrismaClient,
  studentId: string,
): Promise<{ unreadMessages: number; notificationId: string | null }> {
  const thread = await getOrCreatePermanentStudentThread(prisma, studentId);
  const { studentUnreadCount } = await countUnifiedThreadUnread(
    prisma,
    studentId,
    thread.lastStudentReadAt,
    thread.lastStaffReadAt,
  );

  const existingUnreadList =
    typeof prisma.studentNotificationProjection.findMany === 'function'
      ? await prisma.studentNotificationProjection.findMany({
          where: {
            studentReferenceId: studentId,
            category: 'SUPPORT_MESSAGES_AGGREGATED',
            readAt: null,
          },
          orderBy: { occurredAt: 'desc' },
          take: 10,
        })
      : await prisma.studentNotificationProjection
          .findFirst({
            where: {
              studentReferenceId: studentId,
              category: 'SUPPORT_MESSAGES_AGGREGATED',
              readAt: null,
            },
            orderBy: { occurredAt: 'desc' },
          })
          .then((row) => (row ? [row] : []));
  const existingUnread = existingUnreadList[0] ?? null;

  if (studentUnreadCount <= 0) {
    if (existingUnread) {
      await prisma.studentNotificationProjection.updateMany({
        where: {
          studentReferenceId: studentId,
          category: 'SUPPORT_MESSAGES_AGGREGATED',
          readAt: null,
        },
        data: { readAt: new Date() },
      });
      await recomputeStudentUnreadNotificationStat(prisma, studentId);
    }
    return { unreadMessages: 0, notificationId: null };
  }

  // Ensure strictly ONE active unread aggregated notification per student (Clause 29)
  if (existingUnreadList.length > 1) {
    const duplicateIds = existingUnreadList.slice(1).map((item) => item.id);
    await prisma.studentNotificationProjection.updateMany({
      where: { id: { in: duplicateIds } },
      data: { readAt: new Date() },
    });
  }

  const title = 'رسائل جديدة من فريق منارتك';
  const message =
    studentUnreadCount === 1
      ? 'لديك رسالة جديدة غير مقروءة من فريق منارتك.'
      : studentUnreadCount === 2
        ? 'لديك رسالتان جديدتان غير مقروءتين من فريق منارتك.'
        : `لديك ${studentUnreadCount} رسائل غير مقروءة من فريق منارتك.`;
  const now = new Date();

  if (existingUnread) {
    await prisma.studentNotificationProjection.update({
      where: { id: existingUnread.id },
      data: {
        title,
        message,
        actionUrl: '/student?tab=messages',
        occurredAt: now,
      },
    });
    await recomputeStudentUnreadNotificationStat(prisma, studentId);
    return { unreadMessages: studentUnreadCount, notificationId: existingUnread.id };
  }

  const newId = randomUUID();
  await prisma.studentNotificationProjection.create({
    data: {
      id: newId,
      studentReferenceId: studentId,
      category: 'SUPPORT_MESSAGES_AGGREGATED',
      title,
      message,
      actionUrl: '/student?tab=messages',
      sourceEventId: `support-agg:${studentId}:${newId}`,
      occurredAt: now,
    },
  });
  await recomputeStudentUnreadNotificationStat(prisma, studentId);
  return { unreadMessages: studentUnreadCount, notificationId: newId };
}

export async function getUnifiedStudentThread(
  prisma: PrismaClient,
  studentId: string,
  options: {
    includeInternal?: boolean;
    includeEmail?: boolean;
    limit?: number;
    requestIdFilter?: string;
    beforeCursor?: string;
  } = {},
): Promise<UnifiedStudentThreadDto> {
  const thread = await getOrCreatePermanentStudentThread(prisma, studentId);
  const limit = Math.min(200, Math.max(10, options.limit ?? 100));

  const [cases, identities, rawRequests, contextRows] = await Promise.all([
    prisma.studentSupportCaseRecord.findMany({
      where: { studentId },
      select: { id: true },
    }),
    resolveStudentIdentitiesMap(prisma, [studentId]),
    prisma.serviceRequestRecord.findMany({
      where: { studentReferenceId: studentId },
      orderBy: { updatedAt: 'desc' },
      take: 30,
      include: { service: { select: { displayName: true } } },
    }),
    prisma.$queryRaw<
      Array<{
        messageId: string;
        cardKind: string;
        serviceRequestId: string | null;
        serviceRequestPublicId: string | null;
        serviceTitle: string | null;
        serviceStatus: string | null;
        deliverableId: string | null;
        attachmentId: string | null;
        filename: string | null;
        mimeType: string | null;
        byteSize: number | null;
      }>
    >`
      SELECT "messageId", "cardKind", "serviceRequestId", "serviceRequestPublicId",
             "serviceTitle", "serviceStatus", "deliverableId", "attachmentId",
             "filename", "mimeType", "byteSize"
      FROM "SupportMessageContextRecord"
      WHERE "studentId" = ${studentId}
    `,
  ]);

  const caseIds = cases.map((c) => c.id);
  const ctxByMessageId = new Map(contextRows.map((row) => [row.messageId, row]));

  // Filter requestId BEFORE applying take: limit so matching older cards are never dropped
  let filteredMessageIds: string[] | null = null;
  if (options.requestIdFilter) {
    filteredMessageIds = contextRows
      .filter(
        (ctx) =>
          ctx.serviceRequestId === options.requestIdFilter ||
          ctx.serviceRequestPublicId === options.requestIdFilter,
      )
      .map((ctx) => ctx.messageId);
  }

  const parsedBefore =
    options.beforeCursor && !Number.isNaN(Date.parse(options.beforeCursor))
      ? new Date(options.beforeCursor)
      : null;

  // Query newest messages first (DESC) then reverse so messages beyond #100 are NEVER cut off
  const rawDescMessages =
    caseIds.length > 0 && (filteredMessageIds === null || filteredMessageIds.length > 0)
      ? await prisma.studentSupportMessageRecord.findMany({
          where: {
            caseId: { in: caseIds },
            ...(options.includeInternal ? {} : { visibility: 'PUBLIC' }),
            ...(filteredMessageIds !== null ? { id: { in: filteredMessageIds } } : {}),
            ...(parsedBefore ? { createdAt: { lt: parsedBefore } } : {}),
          },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: limit + 1,
        })
      : [];

  const hasMoreOlder = rawDescMessages.length > limit;
  const pageMessages = (hasMoreOlder ? rawDescMessages.slice(0, limit) : rawDescMessages).reverse();

  const counts = await countUnifiedThreadUnread(
    prisma,
    studentId,
    thread.lastStudentReadAt,
    thread.lastStaffReadAt,
  );

  const messages: UnifiedThreadMessageDto[] = pageMessages.map((m) => {
    const ctx = ctxByMessageId.get(m.id);
    return {
      id: m.id,
      caseId: m.caseId,
      authorId: m.authorId,
      authorKind: m.authorKind as 'STUDENT' | 'AGENT',
      visibility: m.visibility as 'PUBLIC' | 'INTERNAL',
      body: m.body,
      createdAt: toIso(m.createdAt) ?? new Date().toISOString(),
      contextCard: ctx
        ? {
            cardKind: ctx.cardKind as MessageContextCardKind,
            serviceRequestId: ctx.serviceRequestId,
            serviceRequestPublicId: ctx.serviceRequestPublicId,
            serviceTitle: ctx.serviceTitle,
            serviceStatus: ctx.serviceStatus,
            deliverableId: ctx.deliverableId,
            attachmentId: ctx.attachmentId,
            filename: ctx.filename,
            mimeType: ctx.mimeType,
            byteSize: ctx.byteSize,
          }
        : null,
    };
  });

  const identity = identities.get(studentId);
  return {
    studentId,
    studentDisplayName: identity?.displayName ?? null,
    ...(options.includeEmail ? { studentEmail: identity?.primaryEmail ?? null } : {}),
    permanentCaseId: thread.caseId,
    permanentCasePublicId: thread.publicId,
    studentUnreadCount: counts.studentUnreadCount,
    staffUnreadCount: counts.staffUnreadCount,
    lastStudentReadAt: toIso(thread.lastStudentReadAt),
    lastStaffReadAt: toIso(thread.lastStaffReadAt),
    hasMoreOlder,
    oldestCursor: messages[0]?.createdAt ?? null,
    messages,
    linkedRequests: rawRequests.map((r) => ({
      id: r.id,
      publicId: r.publicId,
      serviceId: r.serviceId,
      serviceTitle: r.service?.displayName || r.publicId,
      status: r.status,
      updatedAt: toIso(r.updatedAt) ?? new Date().toISOString(),
    })),
  };
}

export async function appendUnifiedThreadMessage(
  prisma: PrismaClient,
  input: {
    studentId: string;
    authorId: string;
    authorKind: 'STUDENT' | 'AGENT';
    body: string;
    visibility?: 'PUBLIC' | 'INTERNAL';
    contextCard?: MessageContextCardDto | null;
    suppressAggregatedNotification?: boolean;
    idempotencyKey?: string;
  },
): Promise<{ message: UnifiedThreadMessageDto; permanentCaseId: string; deduplicated: boolean }> {
  const cleanBody = input.body.trim();
  if (!cleanBody || cleanBody.length > 4000) {
    throw new Error('SUPPORT_MESSAGE_BODY_INVALID');
  }
  const thread = await getOrCreatePermanentStudentThread(prisma, input.studentId);
  const visibility: 'PUBLIC' | 'INTERNAL' =
    input.authorKind === 'AGENT' && input.visibility === 'INTERNAL' ? 'INTERNAL' : 'PUBLIC';

  if (input.idempotencyKey) {
    const existingCtx = await prisma.$queryRaw<Array<{ messageId: string }>>`
      SELECT "messageId"
      FROM "SupportMessageContextRecord"
      WHERE "studentId" = ${input.studentId} AND "idempotencyKey" = ${input.idempotencyKey}
      LIMIT 1
    `;
    if (existingCtx[0]) {
      const existingMsg = await prisma.studentSupportMessageRecord.findUnique({
        where: { id: existingCtx[0].messageId },
      });
      if (existingMsg) {
        return {
          permanentCaseId: thread.caseId,
          deduplicated: true,
          message: {
            id: existingMsg.id,
            caseId: existingMsg.caseId,
            authorId: existingMsg.authorId,
            authorKind: existingMsg.authorKind as 'STUDENT' | 'AGENT',
            visibility: existingMsg.visibility as 'PUBLIC' | 'INTERNAL',
            body: existingMsg.body,
            createdAt: toIso(existingMsg.createdAt) ?? new Date().toISOString(),
            contextCard: input.contextCard ?? null,
          },
        };
      }
    }
  }

  const safeAuthorId = await ensureSystemActorIdentity(prisma, input.authorId);
  const now = new Date();
  const messageId = randomUUID();

  await prisma.studentSupportMessageRecord.create({
    data: {
      id: messageId,
      caseId: thread.caseId,
      authorId: safeAuthorId,
      authorKind: input.authorKind,
      visibility,
      body: cleanBody,
      createdAt: now,
    },
  });

  await prisma.studentSupportCaseRecord.update({
    where: { id: thread.caseId },
    data: {
      status: 'OPEN',
      ...(input.authorKind === 'STUDENT'
        ? { lastStudentMessageAt: now }
        : visibility === 'PUBLIC'
          ? { lastPublicReplyAt: now }
          : {}),
      updatedAt: now,
      version: { increment: 1 },
    },
  });

  if (input.contextCard || input.idempotencyKey) {
    const card = input.contextCard;
    await prisma.$executeRaw`
      INSERT INTO "SupportMessageContextRecord" (
        "messageId", "caseId", "studentId", "cardKind",
        "serviceRequestId", "serviceRequestPublicId", "serviceTitle", "serviceStatus",
        "deliverableId", "attachmentId", "filename", "mimeType", "byteSize", "idempotencyKey"
      )
      VALUES (
        ${messageId}, ${thread.caseId}, ${input.studentId}, ${card?.cardKind ?? 'SERVICE_REQUEST'},
        ${card?.serviceRequestId ?? null}, ${card?.serviceRequestPublicId ?? null},
        ${card?.serviceTitle ?? null}, ${card?.serviceStatus ?? null},
        ${card?.deliverableId ?? null}, ${card?.attachmentId ?? null},
        ${card?.filename ?? null}, ${card?.mimeType ?? null},
        ${card?.byteSize ?? null}, ${input.idempotencyKey ?? null}
      )
      ON CONFLICT ("messageId") DO NOTHING
    `;
  }

  if (input.authorKind === 'STUDENT') {
    await prisma.$executeRaw`
      UPDATE "StudentPermanentThreadRecord"
      SET "lastStudentReadAt" = NOW(), "updatedAt" = NOW()
      WHERE "studentId" = ${input.studentId}
    `;
  } else if (visibility === 'PUBLIC') {
    await prisma.$executeRaw`
      UPDATE "StudentPermanentThreadRecord"
      SET "lastStaffReadAt" = NOW(), "updatedAt" = NOW()
      WHERE "studentId" = ${input.studentId}
    `;
    if (!input.suppressAggregatedNotification) {
      await upsertAggregatedSupportMessageNotification(prisma, input.studentId);
    }
  }

  return {
    permanentCaseId: thread.caseId,
    deduplicated: false,
    message: {
      id: messageId,
      caseId: thread.caseId,
      authorId: safeAuthorId,
      authorKind: input.authorKind,
      visibility,
      body: cleanBody,
      createdAt: now.toISOString(),
      contextCard: input.contextCard ?? null,
    },
  };
}

/**
 * V9 Clause 8.1.1: Attach an already-saved student document by reference (no duplicate upload).
 */
export async function attachSavedDocumentToUnifiedThread(
  prisma: PrismaClient,
  input: {
    studentId: string;
    assetId: string;
    body?: string;
    serviceRequestId?: string | null;
    idempotencyKey?: string;
  },
) {
  const asset = await prisma.assetRecord.findFirst({
    where: {
      id: input.assetId,
      ownerId: input.studentId,
      ownerType: 'STUDENT',
      lifecycleState: 'ACTIVE',
      deletedAt: null,
    },
    select: { id: true, metadata: true },
  });
  if (!asset) {
    throw new Error('STUDENT_SAVED_DOCUMENT_NOT_FOUND');
  }
  const meta = (asset.metadata ?? {}) as Record<string, unknown>;
  const filename =
    typeof meta.originalFilename === 'string' && meta.originalFilename.trim()
      ? meta.originalFilename.trim()
      : 'document';
  const mimeType =
    typeof meta.mimeType === 'string' && meta.mimeType.trim()
      ? meta.mimeType.trim()
      : 'application/octet-stream';
  const byteSize = typeof meta.byteSize === 'number' ? meta.byteSize : null;

  let serviceRequestPublicId: string | null = null;
  let serviceTitle: string | null = null;
  let serviceStatus: string | null = null;
  if (input.serviceRequestId) {
    const req = await prisma.serviceRequestRecord.findFirst({
      where: { id: input.serviceRequestId, studentReferenceId: input.studentId },
      include: { service: { select: { displayName: true } } },
    });
    if (!req) throw new Error('SERVICE_REQUEST_NOT_FOUND');
    serviceRequestPublicId = req.publicId;
    serviceTitle = req.service?.displayName ?? req.publicId;
    serviceStatus = req.status;
  }

  return appendUnifiedThreadMessage(prisma, {
    studentId: input.studentId,
    authorId: input.studentId,
    authorKind: 'STUDENT',
    visibility: 'PUBLIC',
    body: input.body?.trim() || `مستند محفوظ مرفق: ${filename}`,
    idempotencyKey: input.idempotencyKey,
    contextCard: {
      cardKind: 'CHAT_ATTACHMENT',
      serviceRequestId: input.serviceRequestId ?? null,
      serviceRequestPublicId,
      serviceTitle,
      serviceStatus,
      attachmentId: `asset:${asset.id}`,
      filename,
      mimeType,
      byteSize,
    },
  });
}

export async function markUnifiedThreadRead(
  prisma: PrismaClient,
  studentId: string,
  readerKind: 'STUDENT' | 'AGENT',
): Promise<{ studentUnreadCount: number; staffUnreadCount: number }> {
  await getOrCreatePermanentStudentThread(prisma, studentId);
  const now = new Date();
  if (readerKind === 'STUDENT') {
    await prisma.$executeRaw`
      UPDATE "StudentPermanentThreadRecord"
      SET "lastStudentReadAt" = ${now}, "updatedAt" = ${now}
      WHERE "studentId" = ${studentId}
    `;
    await prisma.studentNotificationProjection.updateMany({
      where: {
        studentReferenceId: studentId,
        category: 'SUPPORT_MESSAGES_AGGREGATED',
        readAt: null,
      },
      data: { readAt: now },
    });
    await recomputeStudentUnreadNotificationStat(prisma, studentId);
  } else {
    await prisma.$executeRaw`
      UPDATE "StudentPermanentThreadRecord"
      SET "lastStaffReadAt" = ${now}, "updatedAt" = ${now}
      WHERE "studentId" = ${studentId}
    `;
  }
  const updated = await getOrCreatePermanentStudentThread(prisma, studentId);
  return countUnifiedThreadUnread(
    prisma,
    studentId,
    updated.lastStudentReadAt,
    updated.lastStaffReadAt,
  );
}

export async function createCustomServiceNotification(
  prisma: PrismaClient,
  input: {
    requestId: string;
    requestPublicId: string;
    serviceTitle: string;
    serviceStatus?: string;
    studentId: string;
    actorId: string;
    title: string;
    message: string;
    actionUrl?: string;
    alsoSendToConversation: boolean;
    idempotencyKey: string;
  },
): Promise<{
  notificationCreated: boolean;
  notificationId: string;
  conversationSent: boolean;
  messageId: string | null;
  conversationError: string | null;
}> {
  const defaultUrl = `/student?tab=services&requestId=${encodeURIComponent(input.requestId)}`;
  const safeActionUrl = await validateLinkedStudentActionUrl(
    prisma,
    input.studentId,
    input.actionUrl,
    defaultUrl,
  );
  const sourceEventId = `admin-custom-notice:${input.requestId}:${input.idempotencyKey}`;

  let notificationId: string;
  const existing = await prisma.studentNotificationProjection.findUnique({
    where: { sourceEventId },
    select: { id: true },
  });

  if (existing) {
    notificationId = existing.id;
  } else {
    notificationId = randomUUID();
    await prisma.studentNotificationProjection.create({
      data: {
        id: notificationId,
        studentReferenceId: input.studentId,
        category: 'SERVICES',
        title: input.title.trim(),
        message: input.message.trim(),
        actionUrl: safeActionUrl,
        sourceEventId,
        occurredAt: new Date(),
      },
    });
    await recomputeStudentUnreadNotificationStat(prisma, input.studentId);
  }

  let conversationSent = false;
  let messageId: string | null = null;
  let conversationError: string | null = null;

  if (input.alsoSendToConversation) {
    try {
      const msgResult = await appendUnifiedThreadMessage(prisma, {
        studentId: input.studentId,
        authorId: input.actorId,
        authorKind: 'AGENT',
        visibility: 'PUBLIC',
        body: `${input.title.trim()}\n${input.message.trim()}`,
        suppressAggregatedNotification: true,
        idempotencyKey: `notice-chat:${input.idempotencyKey}`,
        contextCard: {
          cardKind: 'SERVICE_NOTICE',
          serviceRequestId: input.requestId,
          serviceRequestPublicId: input.requestPublicId,
          serviceTitle: input.serviceTitle,
          serviceStatus: input.serviceStatus ?? null,
        },
      });
      conversationSent = true;
      messageId = msgResult.message.id;
    } catch (err) {
      conversationError = err instanceof Error ? err.message : 'CONVERSATION_SEND_FAILED';
    }
  }

  return {
    notificationCreated: true,
    notificationId,
    conversationSent,
    messageId,
    conversationError,
  };
}

function mapDeliverableRow(row: Record<string, any>): ServiceRequestDeliverableDto {
  return {
    id: String(row.id),
    requestId: String(row.requestId),
    attachmentId: String(row.attachmentId),
    artifactType: String(row.artifactType),
    version: Number(row.version ?? 1),
    filename: String(row.filename),
    mimeType: String(row.mimeType),
    byteSize: Number(row.byteSize ?? 0),
    deliveryMode: row.deliveryMode as DeliveryMode,
    notes: row.notes ? String(row.notes) : null,
    deliveredBy: String(row.deliveredBy),
    deliveredAt: toIso(row.deliveredAt) ?? new Date().toISOString(),
    receiptConfirmedAt: toIso(row.receiptConfirmedAt),
    revisionRequestedAt: toIso(row.revisionRequestedAt),
    revisionReason: row.revisionReason ? String(row.revisionReason) : null,
    messageId: row.messageId ? String(row.messageId) : null,
    approvalStatus: row.approvalStatus ? String(row.approvalStatus) : 'PUBLISHED',
    sessionDetails: (row.sessionDetails as ServiceDeliverableSessionDetails | null) ?? null,
    linkedDocumentId: row.linkedDocumentId ? String(row.linkedDocumentId) : null,
  };
}

export async function deliverFileForServiceRequest(
  prisma: PrismaClient,
  input: {
    requestId: string;
    requestPublicId: string;
    serviceTitle: string;
    serviceStatus: string;
    studentId: string;
    actorId: string;
    artifactType: string;
    mode: DeliveryMode;
    filename?: string;
    mimeType?: string;
    buffer?: Buffer;
    sessionDetails?: ServiceDeliverableSessionDetails | null;
    notes?: string;
    idempotencyKey?: string;
    subItemId?: string | null;
  },
): Promise<{
  mode: DeliveryMode;
  attachmentId: string;
  deliverable: ServiceRequestDeliverableDto | null;
  message: UnifiedThreadMessageDto | null;
  notificationId: string | null;
  chatError: string | null;
  deduplicated?: boolean;
}> {
  await ensureV9StudentServiceBridgeTables(prisma);

  const normalizedSubItemId = input.subItemId?.trim() || null;
  if (normalizedSubItemId) {
    const ownedSubItem = await prisma.serviceRequestSubItemRecord
      .findFirst({
        where: {
          id: normalizedSubItemId,
          parentRequestId: input.requestId,
          studentReferenceId: input.studentId,
        },
        select: { id: true },
      })
      .catch(() => null);
    if (!ownedSubItem) {
      throw new Error('SUB_SERVICE_ITEM_NOT_FOUND');
    }
  }

  // V9 Clause 13.3: Honor idempotencyKey to prevent duplicate deliverables/attachments/messages on retry
  if (input.idempotencyKey && input.mode !== 'CHAT_ONLY') {
    const existingRows = await prisma.$queryRaw<Array<Record<string, any>>>`
      SELECT *
      FROM "ServiceRequestDeliverableRecord"
      WHERE "requestId" = ${input.requestId} AND "idempotencyKey" = ${input.idempotencyKey}
      LIMIT 1
    `;
    if (existingRows[0]) {
      const existing = mapDeliverableRow(existingRows[0]);
      return {
        mode: existing.deliveryMode,
        attachmentId: existing.attachmentId,
        deliverable: existing,
        message: null,
        notificationId: null,
        chatError: existing.deliveryMode === 'OFFICIAL_DELIVERY_AND_CHAT' && !existing.messageId
          ? 'CHAT_NOTIFICATION_PENDING_RETRY'
          : null,
        deduplicated: true,
      };
    }
  }

  const thread = await getOrCreatePermanentStudentThread(prisma, input.studentId);
  const isSessionOnlyDeliverable =
    !input.buffer &&
    Boolean(input.sessionDetails) &&
    input.mode !== 'CHAT_ONLY';

  let savedAttachmentId = '';
  let validatedFilename = input.filename || 'session-confirmation';
  let validatedMime = input.mimeType || 'application/json';
  let validatedSize = 0;

  if (!isSessionOnlyDeliverable) {
    if (!input.buffer) throw new Error('SERVICE_DELIVERABLE_INVALID_INPUT');
    const validated = validateAttachmentUpload(input.buffer, input.mimeType, input.filename);
    const savedAttachment = await saveSupportAttachment(prisma, {
      caseId: thread.caseId,
      studentId: input.studentId,
      uploadedBy: input.actorId,
      uploaderKind: 'AGENT',
      filename: validated.filename,
      mimeType: validated.mimeType,
      byteSize: validated.byteSize,
      sha256: validated.sha256,
      contentBytes: input.buffer,
    });
    savedAttachmentId = savedAttachment.id;
    validatedFilename = validated.filename;
    validatedMime = validated.mimeType;
    validatedSize = validated.byteSize;
  } else {
    savedAttachmentId = `session:${randomUUID()}`;
    validatedFilename = input.filename?.trim() || 'تأكيد جلسة / حجز';
    validatedMime = 'application/vnd.manaratak.session+json';
    validatedSize = 0;
  }

  if (input.mode === 'CHAT_ONLY') {
    const body =
      input.notes?.trim() ||
      `تم إرفاق الملف «${validatedFilename}» بخصوص طلب ${input.serviceTitle}.`;
    const appended = await appendUnifiedThreadMessage(prisma, {
      studentId: input.studentId,
      authorId: input.actorId,
      authorKind: 'AGENT',
      visibility: 'PUBLIC',
      body,
      suppressAggregatedNotification: false,
      idempotencyKey: input.idempotencyKey ? `chat-only:${input.idempotencyKey}` : undefined,
      contextCard: {
        cardKind: 'CHAT_ATTACHMENT',
        serviceRequestId: input.requestId,
        serviceRequestPublicId: input.requestPublicId,
        serviceTitle: input.serviceTitle,
        serviceStatus: input.serviceStatus,
        attachmentId: savedAttachmentId,
        filename: validatedFilename,
        mimeType: validatedMime,
        byteSize: validatedSize,
      },
    });
    return {
      mode: input.mode,
      attachmentId: savedAttachmentId,
      deliverable: null,
      message: appended.message,
      notificationId: null,
      chatError: null,
    };
  }

  const versionRows = await prisma.$queryRaw<Array<{ maxVer: number | null }>>`
    SELECT MAX("version") AS "maxVer"
    FROM "ServiceRequestDeliverableRecord"
    WHERE "requestId" = ${input.requestId} AND "artifactType" = ${input.artifactType}
  `;
  const nextVersion = Number(versionRows[0]?.maxVer ?? 0) + 1;
  const deliverableId = randomUUID();
  const now = new Date();
  const sessionJson = input.sessionDetails ? JSON.stringify(input.sessionDetails) : null;

  await prisma.$executeRaw`
    INSERT INTO "ServiceRequestDeliverableRecord" (
      "id", "requestId", "studentId", "attachmentId", "artifactType", "version",
      "filename", "mimeType", "byteSize", "deliveryMode", "notes", "deliveredBy", "deliveredAt",
      "idempotencyKey", "approvalStatus", "sessionDetails"
    )
    VALUES (
      ${deliverableId}, ${input.requestId}, ${input.studentId}, ${savedAttachmentId},
      ${input.artifactType}, ${nextVersion}, ${validatedFilename}, ${validatedMime},
      ${validatedSize}, ${input.mode}, ${input.notes?.trim() || null}, ${input.actorId}, ${now},
      ${input.idempotencyKey ?? null}, 'PUBLISHED', ${sessionJson}::jsonb
    )
  `;

  if (normalizedSubItemId) {
    await prisma.serviceRequestSubItemRecord
      .updateMany({
        where: {
          id: normalizedSubItemId,
          parentRequestId: input.requestId,
          studentReferenceId: input.studentId,
        },
        data: { deliverableId },
      })
      .catch(() => {});
  }

  const notificationId = randomUUID();
  await prisma.studentNotificationProjection.create({
    data: {
      id: notificationId,
      studentReferenceId: input.studentId,
      category: 'SERVICES',
      title: `جاهز للاستلام — ${input.serviceTitle}`,
      message: isSessionOnlyDeliverable
        ? `تم تأكيد مخرج الجلسة/الحجز «${validatedFilename}» للطلب ${input.requestPublicId}.`
        : `تم تسليم المخرج الرسمي «${validatedFilename}» (الإصدار ${nextVersion}) للطلب ${input.requestPublicId}.`,
      actionUrl: `/student?tab=services&requestId=${encodeURIComponent(input.requestId)}`,
      sourceEventId: `service-deliverable:${deliverableId}`,
      occurredAt: now,
    },
  });
  await recomputeStudentUnreadNotificationStat(prisma, input.studentId);

  let sentMessage: UnifiedThreadMessageDto | null = null;
  let chatError: string | null = null;

  if (input.mode === 'OFFICIAL_DELIVERY_AND_CHAT') {
    try {
      const body =
        input.notes?.trim() ||
        (isSessionOnlyDeliverable
          ? `تم تأكيد الجلسة/الحجز «${validatedFilename}» لطلب ${input.serviceTitle}. يمكنك الاطلاع على التفاصيل داخل الطلب.`
          : `تم تسليم المخرج الرسمي «${validatedFilename}» (الإصدار ${nextVersion}) لطلب ${input.serviceTitle}. يمكنك معاينته وتحميله مباشرة.`);
      const appended = await appendUnifiedThreadMessage(prisma, {
        studentId: input.studentId,
        authorId: input.actorId,
        authorKind: 'AGENT',
        visibility: 'PUBLIC',
        body,
        suppressAggregatedNotification: true,
        idempotencyKey: `deliver-chat:${deliverableId}`,
        contextCard: {
          cardKind: 'OFFICIAL_DELIVERY',
          serviceRequestId: input.requestId,
          serviceRequestPublicId: input.requestPublicId,
          serviceTitle: input.serviceTitle,
          serviceStatus: input.serviceStatus,
          deliverableId,
          attachmentId: savedAttachmentId,
          filename: validatedFilename,
          mimeType: validatedMime,
          byteSize: validatedSize,
        },
      });
      sentMessage = appended.message;
      await prisma.$executeRaw`
        UPDATE "ServiceRequestDeliverableRecord"
        SET "messageId" = ${appended.message.id}
        WHERE "id" = ${deliverableId}
      `;
    } catch (err) {
      chatError = err instanceof Error ? err.message : 'CHAT_NOTIFICATION_FAILED';
    }
  }

  return {
    mode: input.mode,
    attachmentId: savedAttachmentId,
    deliverable: {
      id: deliverableId,
      requestId: input.requestId,
      attachmentId: savedAttachmentId,
      artifactType: input.artifactType,
      version: nextVersion,
      filename: validatedFilename,
      mimeType: validatedMime,
      byteSize: validatedSize,
      deliveryMode: input.mode,
      notes: input.notes?.trim() || null,
      deliveredBy: input.actorId,
      deliveredAt: now.toISOString(),
      receiptConfirmedAt: null,
      revisionRequestedAt: null,
      revisionReason: null,
      messageId: sentMessage?.id ?? null,
      approvalStatus: 'PUBLISHED',
      sessionDetails: input.sessionDetails ?? null,
      linkedDocumentId: null,
    },
    message: sentMessage,
    notificationId,
    chatError,
  };
}

/**
 * V9 Clause 13.3: Partial-failure recovery — retry posting ONLY the unified chat card
 * for an already-published deliverable without re-uploading or duplicating the deliverable.
 */
export async function retryDeliverableChatCard(
  prisma: PrismaClient,
  input: {
    requestId: string;
    requestPublicId: string;
    serviceTitle: string;
    serviceStatus: string;
    deliverableId: string;
    actorId: string;
  },
): Promise<{ deliverable: ServiceRequestDeliverableDto; message: UnifiedThreadMessageDto }> {
  await ensureV9StudentServiceBridgeTables(prisma);
  const rows = await prisma.$queryRaw<Array<Record<string, any>>>`
    SELECT *
    FROM "ServiceRequestDeliverableRecord"
    WHERE "id" = ${input.deliverableId} AND "requestId" = ${input.requestId}
    LIMIT 1
  `;
  if (!rows[0]) throw new Error('SERVICE_DELIVERABLE_NOT_FOUND');
  const item = mapDeliverableRow(rows[0]);
  const studentId = String(rows[0].studentId);

  const appended = await appendUnifiedThreadMessage(prisma, {
    studentId,
    authorId: input.actorId,
    authorKind: 'AGENT',
    visibility: 'PUBLIC',
    body:
      item.notes ||
      `تم تسليم المخرج الرسمي «${item.filename}» (الإصدار ${item.version}) لطلب ${input.serviceTitle}. يمكنك معاينته وتحميله مباشرة.`,
    suppressAggregatedNotification: true,
    idempotencyKey: `deliver-chat:${item.id}`,
    contextCard: {
      cardKind: 'OFFICIAL_DELIVERY',
      serviceRequestId: input.requestId,
      serviceRequestPublicId: input.requestPublicId,
      serviceTitle: input.serviceTitle,
      serviceStatus: input.serviceStatus,
      deliverableId: item.id,
      attachmentId: item.attachmentId,
      filename: item.filename,
      mimeType: item.mimeType,
      byteSize: item.byteSize,
    },
  });

  await prisma.$executeRaw`
    UPDATE "ServiceRequestDeliverableRecord"
    SET "messageId" = ${appended.message.id}
    WHERE "id" = ${item.id}
  `;

  return {
    deliverable: { ...item, messageId: appended.message.id },
    message: appended.message,
  };
}

export async function listServiceRequestDeliverables(
  prisma: PrismaClient,
  requestId: string,
  expectedStudentId?: string,
): Promise<ServiceRequestDeliverableDto[]> {
  await ensureV9StudentServiceBridgeTables(prisma);
  const rows = expectedStudentId
    ? await prisma.$queryRaw<Array<Record<string, any>>>`
        SELECT *
        FROM "ServiceRequestDeliverableRecord"
        WHERE "requestId" = ${requestId} AND "studentId" = ${expectedStudentId}
        ORDER BY "deliveredAt" DESC
      `
    : await prisma.$queryRaw<Array<Record<string, any>>>`
        SELECT *
        FROM "ServiceRequestDeliverableRecord"
        WHERE "requestId" = ${requestId}
        ORDER BY "deliveredAt" DESC
      `;

  return rows.map(mapDeliverableRow);
}

export async function getServiceRequestDeliverableDownload(
  prisma: PrismaClient,
  requestId: string,
  deliverableId: string,
  expectedStudentId?: string,
) {
  await ensureV9StudentServiceBridgeTables(prisma);
  const rows = expectedStudentId
    ? await prisma.$queryRaw<Array<{ attachmentId: string; studentId: string }>>`
        SELECT "attachmentId", "studentId"
        FROM "ServiceRequestDeliverableRecord"
        WHERE "id" = ${deliverableId} AND "requestId" = ${requestId} AND "studentId" = ${expectedStudentId}
        LIMIT 1
      `
    : await prisma.$queryRaw<Array<{ attachmentId: string; studentId: string }>>`
        SELECT "attachmentId", "studentId"
        FROM "ServiceRequestDeliverableRecord"
        WHERE "id" = ${deliverableId} AND "requestId" = ${requestId}
        LIMIT 1
      `;
  if (!rows[0] || rows[0].attachmentId.startsWith('session:')) return null;
  const thread = await getOrCreatePermanentStudentThread(prisma, rows[0].studentId);
  return getSupportAttachment(prisma, thread.caseId, rows[0].attachmentId);
}

export async function confirmDeliverableReceipt(
  prisma: PrismaClient,
  requestId: string,
  deliverableId: string,
  studentId: string,
): Promise<ServiceRequestDeliverableDto | null> {
  await ensureV9StudentServiceBridgeTables(prisma);
  const now = new Date();
  const updated = await prisma.$executeRaw`
    UPDATE "ServiceRequestDeliverableRecord"
    SET "receiptConfirmedAt" = COALESCE("receiptConfirmedAt", ${now})
    WHERE "id" = ${deliverableId} AND "requestId" = ${requestId} AND "studentId" = ${studentId}
  `;
  if (!updated) return null;
  const list = await listServiceRequestDeliverables(prisma, requestId, studentId);
  return list.find((d) => d.id === deliverableId) ?? null;
}

export async function requestDeliverableRevision(
  prisma: PrismaClient,
  input: {
    requestId: string;
    requestPublicId: string;
    serviceTitle: string;
    serviceStatus: string;
    deliverableId: string;
    studentId: string;
    reason: string;
  },
): Promise<{ deliverable: ServiceRequestDeliverableDto | null; message: UnifiedThreadMessageDto | null }> {
  await ensureV9StudentServiceBridgeTables(prisma);
  const cleanReason = input.reason.trim();
  if (cleanReason.length < 3) throw new Error('REVISION_REASON_REQUIRED');
  const now = new Date();
  const updated = await prisma.$executeRaw`
    UPDATE "ServiceRequestDeliverableRecord"
    SET "revisionRequestedAt" = ${now}, "revisionReason" = ${cleanReason}
    WHERE "id" = ${input.deliverableId} AND "requestId" = ${input.requestId} AND "studentId" = ${input.studentId}
  `;
  if (!updated) return { deliverable: null, message: null };

  const appended = await appendUnifiedThreadMessage(prisma, {
    studentId: input.studentId,
    authorId: input.studentId,
    authorKind: 'STUDENT',
    body: `طلب تصحيح للمخرج الرسمي في الطلب ${input.requestPublicId} (${input.serviceTitle}):\n${cleanReason}`,
    contextCard: {
      cardKind: 'REVISION_REQUEST',
      serviceRequestId: input.requestId,
      serviceRequestPublicId: input.requestPublicId,
      serviceTitle: input.serviceTitle,
      serviceStatus: input.serviceStatus,
      deliverableId: input.deliverableId,
    },
  });

  const list = await listServiceRequestDeliverables(prisma, input.requestId, input.studentId);
  return {
    deliverable: list.find((d) => d.id === input.deliverableId) ?? null,
    message: appended.message,
  };
}

export async function listAdminUnifiedStudentInboxes(
  prisma: PrismaClient,
  options: { q?: string; limit?: number; page?: number; includeEmail?: boolean } = {},
): Promise<AdminUnifiedStudentInboxRowDto[]> {
  await ensureV9StudentServiceBridgeTables(prisma);
  const limit = Math.min(100, Math.max(1, options.limit ?? 50));
  const page = Math.max(1, options.page ?? 1);
  const offset = (page - 1) * limit;

  const [threadRows, caseStudents, requestStudents] = await Promise.all([
    prisma.$queryRaw<
      Array<{
        studentId: string;
        caseId: string;
        lastStudentReadAt: Date | null;
        lastStaffReadAt: Date | null;
      }>
    >`SELECT "studentId", "caseId", "lastStudentReadAt", "lastStaffReadAt" FROM "StudentPermanentThreadRecord"`,
    prisma.studentSupportCaseRecord.findMany({
      distinct: ['studentId'],
      select: { studentId: true, id: true, publicId: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 1000,
    }),
    prisma.serviceRequestRecord.findMany({
      select: { studentReferenceId: true, status: true, publicId: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 2000,
    }),
  ]);

  const studentIdsSet = new Set<string>();
  const threadByStudent = new Map(threadRows.map((t) => [t.studentId, t]));
  for (const t of threadRows) studentIdsSet.add(t.studentId);
  for (const c of caseStudents) studentIdsSet.add(c.studentId);
  for (const r of requestStudents) studentIdsSet.add(r.studentReferenceId);

  const allStudentIds = [...studentIdsSet];
  if (allStudentIds.length === 0) return [];

  const [identities, allCases] = await Promise.all([
    resolveStudentIdentitiesMap(prisma, allStudentIds),
    prisma.studentSupportCaseRecord.findMany({
      where: { studentId: { in: allStudentIds } },
      select: { id: true, publicId: true, studentId: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
    }),
  ]);

  const reqCountsByStudent = new Map<string, { active: number; total: number; publicIds: string[] }>();
  for (const r of requestStudents) {
    const cur = reqCountsByStudent.get(r.studentReferenceId) ?? { active: 0, total: 0, publicIds: [] };
    cur.total += 1;
    if (!['COMPLETED', 'CANCELLED'].includes(r.status)) cur.active += 1;
    cur.publicIds.push(r.publicId);
    reqCountsByStudent.set(r.studentReferenceId, cur);
  }

  const casesByStudent = new Map<string, Array<{ id: string; publicId: string }>>();
  for (const c of allCases) {
    const arr = casesByStudent.get(c.studentId) ?? [];
    arr.push({ id: c.id, publicId: c.publicId });
    casesByStudent.set(c.studentId, arr);
  }

  const qLower = (options.q ?? '').trim().toLowerCase();
  const filteredStudentIds = allStudentIds.filter((sid) => {
    if (!qLower) return true;
    const identity = identities.get(sid);
    const reqInfo = reqCountsByStudent.get(sid);
    return (
      sid.toLowerCase().includes(qLower) ||
      (identity?.displayName?.toLowerCase().includes(qLower) ?? false) ||
      (options.includeEmail && (identity?.primaryEmail?.toLowerCase().includes(qLower) ?? false)) ||
      (reqInfo?.publicIds.some((pid) => pid.toLowerCase().includes(qLower)) ?? false)
    );
  });

  const targetPageIds = filteredStudentIds.slice(offset, offset + limit);
  const rows: AdminUnifiedStudentInboxRowDto[] = [];

  for (const sid of targetPageIds) {
    const threadRow = threadByStudent.get(sid);
    const studentCases = casesByStudent.get(sid) ?? [];
    const caseIds = studentCases.map((c) => c.id);
    const canonicalCase =
      (threadRow && studentCases.find((c) => c.id === threadRow.caseId)) || studentCases[0];

    let lastMsg: { body: string; createdAt: Date; authorKind: string } | null = null;
    let staffUnreadCount = 0;

    if (caseIds.length > 0) {
      const [latest, unread] = await Promise.all([
        prisma.studentSupportMessageRecord.findFirst({
          where: { caseId: { in: caseIds }, visibility: 'PUBLIC' },
          orderBy: { createdAt: 'desc' },
          select: { body: true, createdAt: true, authorKind: true },
        }),
        prisma.studentSupportMessageRecord.count({
          where: {
            caseId: { in: caseIds },
            authorKind: 'STUDENT',
            visibility: 'PUBLIC',
            ...(threadRow?.lastStaffReadAt ? { createdAt: { gt: threadRow.lastStaffReadAt } } : {}),
          },
        }),
      ]);
      lastMsg = latest;
      staffUnreadCount = unread;
    }

    const identity = identities.get(sid);
    const reqInfo = reqCountsByStudent.get(sid) ?? { active: 0, total: 0, publicIds: [] };
    rows.push({
      studentId: sid,
      studentDisplayName: identity?.displayName ?? null,
      studentEmail: options.includeEmail ? identity?.primaryEmail ?? null : null,
      permanentCaseId: canonicalCase?.id ?? '',
      permanentCasePublicId: canonicalCase?.publicId ?? '',
      lastMessagePreview: lastMsg?.body.slice(0, 140) ?? 'لا توجد رسائل بعد',
      lastMessageAt: toIso(lastMsg?.createdAt),
      lastMessageAuthorKind: (lastMsg?.authorKind as 'STUDENT' | 'AGENT') ?? null,
      staffUnreadCount,
      activeServiceRequestsCount: reqInfo.active,
      totalServiceRequestsCount: reqInfo.total,
    });
  }

  rows.sort((a, b) => {
    if (b.staffUnreadCount !== a.staffUnreadCount) return b.staffUnreadCount - a.staffUnreadCount;
    return (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? '');
  });
  return rows;
}

export async function listStudentNotificationsPaginated(
  prisma: PrismaClient,
  studentId: string,
  options: { filter?: 'ALL' | 'UNREAD' | 'READ'; limit?: number } = {},
) {
  const limit = Math.min(100, Math.max(1, options.limit ?? 50));
  const where = {
    studentReferenceId: studentId,
    ...(options.filter === 'UNREAD'
      ? { readAt: null }
      : options.filter === 'READ'
        ? { readAt: { not: null } }
        : {}),
  };
  const [items, unreadCount] = await Promise.all([
    prisma.studentNotificationProjection.findMany({
      where,
      orderBy: { occurredAt: 'desc' },
      take: limit,
    }),
    prisma.studentNotificationProjection.count({
      where: { studentReferenceId: studentId, readAt: null },
    }),
  ]);
  return {
    data: items.map((n) => ({
      id: n.id,
      category: n.category,
      title: n.title,
      message: n.message,
      actionUrl: n.actionUrl ?? null,
      readAt: toIso(n.readAt),
      occurredAt: toIso(n.occurredAt) ?? new Date().toISOString(),
    })),
    unreadCount,
  };
}

export async function markAllStudentNotificationsRead(
  prisma: PrismaClient,
  studentId: string,
): Promise<{ updatedCount: number; unreadNotifications: number }> {
  const now = new Date();
  const result = await prisma.studentNotificationProjection.updateMany({
    where: { studentReferenceId: studentId, readAt: null },
    data: { readAt: now },
  });
  const unreadNotifications = await recomputeStudentUnreadNotificationStat(prisma, studentId);
  return { updatedCount: result.count, unreadNotifications };
}

export async function getDeliverablesCountByRequestIds(
  prisma: PrismaClient,
  requestIds: readonly string[],
): Promise<Map<string, number>> {
  const map = new Map<string, number>();
  if (requestIds.length === 0) return map;
  await ensureV9StudentServiceBridgeTables(prisma);
  const rows = await prisma.$queryRaw<Array<{ requestId: string; count: bigint | number }>>`
    SELECT "requestId", COUNT(*) AS "count"
    FROM "ServiceRequestDeliverableRecord"
    GROUP BY "requestId"
  `;
  const targetSet = new Set(requestIds);
  for (const r of rows) {
    if (targetSet.has(r.requestId)) {
      map.set(r.requestId, Number(r.count));
    }
  }
  return map;
}
