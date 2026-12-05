import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import {
  ensureSupportAttachmentsTable,
  getSupportAttachment,
  saveSupportAttachment,
  validateAttachmentUpload,
} from './supportAttachments.js';

export type DeliveryMode = 'CHAT_ONLY' | 'OFFICIAL_DELIVERY_ONLY' | 'OFFICIAL_DELIVERY_AND_CHAT';

export type MessageContextCardKind =
  | 'SERVICE_REQUEST'
  | 'SERVICE_NOTICE'
  | 'CHAT_ATTACHMENT'
  | 'OFFICIAL_DELIVERY'
  | 'REVISION_REQUEST';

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

const ensuredBridgeClients = new WeakSet<PrismaClient>();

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
    )
  `);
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

export async function resolveStudentIdentitiesMap(
  prisma: PrismaClient,
  studentIds: readonly string[],
): Promise<Map<string, StudentIdentitySummary>> {
  const uniqueIds = [...new Set(studentIds.map((id) => id.trim()).filter(Boolean))];
  const map = new Map<string, StudentIdentitySummary>();
  if (uniqueIds.length === 0) return map;

  const [workspaces, users] = await Promise.all([
    prisma.studentWorkspace.findMany({
      where: { studentReferenceId: { in: uniqueIds } },
      select: { studentReferenceId: true, displayName: true },
    }),
    prisma.userRecord
      .findMany({
        where: { identityId: { in: uniqueIds } },
        select: { identityId: true, displayName: true, primaryEmail: true },
      })
      .catch(() => [] as Array<{ identityId: string; displayName: string | null; primaryEmail: string | null }>),
  ]);

  const userById = new Map(users.map((u) => [u.identityId, u]));
  const wsById = new Map(workspaces.map((w) => [w.studentReferenceId, w]));

  for (const id of uniqueIds) {
    const ws = wsById.get(id);
    const user = userById.get(id);
    const cleanWsName = ws?.displayName?.trim() || null;
    const cleanUserName = user?.displayName?.trim() || null;
    map.set(id, {
      studentId: id,
      displayName: cleanWsName || cleanUserName || null,
      primaryEmail: user?.primaryEmail?.trim() || null,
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

  // Reuse most recently active existing support case if any, otherwise create permanent case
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

  await prisma.$executeRaw`
    INSERT INTO "StudentPermanentThreadRecord" ("studentId", "caseId", "updatedAt")
    VALUES (${studentId}, ${canonicalCaseId}, NOW())
    ON CONFLICT ("studentId") DO UPDATE SET "caseId" = EXCLUDED."caseId", "updatedAt" = NOW()
    WHERE "StudentPermanentThreadRecord"."caseId" IS NULL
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

  const existingUnread = await prisma.studentNotificationProjection.findFirst({
    where: {
      studentReferenceId: studentId,
      category: 'SUPPORT_MESSAGES_AGGREGATED',
      readAt: null,
    },
    orderBy: { occurredAt: 'desc' },
  });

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
  } = {},
): Promise<UnifiedStudentThreadDto> {
  const thread = await getOrCreatePermanentStudentThread(prisma, studentId);
  const limit = Math.min(200, Math.max(10, options.limit ?? 100));

  const [cases, identities, rawRequests] = await Promise.all([
    prisma.studentSupportCaseRecord.findMany({
      where: { studentId },
      select: { id: true },
    }),
    resolveStudentIdentitiesMap(prisma, [studentId]),
    prisma.serviceRequestRecord.findMany({
      where: { studentReferenceId: studentId },
      orderBy: { updatedAt: 'desc' },
      take: 25,
      include: { service: { select: { displayName: true } } },
    }),
  ]);

  const caseIds = cases.map((c) => c.id);
  const rawMessages =
    caseIds.length > 0
      ? await prisma.studentSupportMessageRecord.findMany({
          where: {
            caseId: { in: caseIds },
            ...(options.includeInternal ? {} : { visibility: 'PUBLIC' }),
          },
          orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
          take: limit,
        })
      : [];

  const msgIds = rawMessages.map((m) => m.id);
  const contextRows =
    msgIds.length > 0
      ? await prisma.$queryRaw<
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
        `
      : [];

  const ctxByMessageId = new Map(contextRows.map((row) => [row.messageId, row]));
  const counts = await countUnifiedThreadUnread(
    prisma,
    studentId,
    thread.lastStudentReadAt,
    thread.lastStaffReadAt,
  );

  let messages: UnifiedThreadMessageDto[] = rawMessages.map((m) => {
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

  if (options.requestIdFilter) {
    messages = messages.filter(
      (msg) =>
        msg.contextCard?.serviceRequestId === options.requestIdFilter ||
        msg.contextCard?.serviceRequestPublicId === options.requestIdFilter,
    );
  }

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

  // Idempotency check (prevents duplicate receipt or delivery messages on retry)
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

  const now = new Date();
  const messageId = randomUUID();

  await prisma.studentSupportMessageRecord.create({
    data: {
      id: messageId,
      caseId: thread.caseId,
      authorId: input.authorId,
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

  // Mark reader cursor for sender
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
      authorId: input.authorId,
      authorKind: input.authorKind,
      visibility,
      body: cleanBody,
      createdAt: now.toISOString(),
      contextCard: input.contextCard ?? null,
    },
  };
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
  const safeActionUrl = sanitizeInternalActionUrl(input.actionUrl, defaultUrl);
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
    filename: string;
    mimeType: string;
    buffer: Buffer;
    notes?: string;
    idempotencyKey?: string;
  },
): Promise<{
  mode: DeliveryMode;
  attachmentId: string;
  deliverable: ServiceRequestDeliverableDto | null;
  message: UnifiedThreadMessageDto | null;
  notificationId: string | null;
  chatError: string | null;
}> {
  await ensureV9StudentServiceBridgeTables(prisma);
  const validated = validateAttachmentUpload(input.buffer, input.mimeType, input.filename);
  const thread = await getOrCreatePermanentStudentThread(prisma, input.studentId);

  // Single physical upload stored once in StudentSupportAttachmentRecord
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

  if (input.mode === 'CHAT_ONLY') {
    const body =
      input.notes?.trim() ||
      `تم إرفاق الملف «${validated.filename}» بخصوص طلب ${input.serviceTitle}.`;
    const appended = await appendUnifiedThreadMessage(prisma, {
      studentId: input.studentId,
      authorId: input.actorId,
      authorKind: 'AGENT',
      visibility: 'PUBLIC',
      body,
      suppressAggregatedNotification: false,
      contextCard: {
        cardKind: 'CHAT_ATTACHMENT',
        serviceRequestId: input.requestId,
        serviceRequestPublicId: input.requestPublicId,
        serviceTitle: input.serviceTitle,
        serviceStatus: input.serviceStatus,
        attachmentId: savedAttachment.id,
        filename: validated.filename,
        mimeType: validated.mimeType,
        byteSize: validated.byteSize,
      },
    });
    return {
      mode: input.mode,
      attachmentId: savedAttachment.id,
      deliverable: null,
      message: appended.message,
      notificationId: null,
      chatError: null,
    };
  }

  // Official delivery (OFFICIAL_DELIVERY_ONLY or OFFICIAL_DELIVERY_AND_CHAT)
  const versionRows = await prisma.$queryRaw<Array<{ maxVer: number | null }>>`
    SELECT MAX("version") AS "maxVer"
    FROM "ServiceRequestDeliverableRecord"
    WHERE "requestId" = ${input.requestId} AND "artifactType" = ${input.artifactType}
  `;
  const nextVersion = Number(versionRows[0]?.maxVer ?? 0) + 1;
  const deliverableId = randomUUID();
  const now = new Date();

  await prisma.$executeRaw`
    INSERT INTO "ServiceRequestDeliverableRecord" (
      "id", "requestId", "studentId", "attachmentId", "artifactType", "version",
      "filename", "mimeType", "byteSize", "deliveryMode", "notes", "deliveredBy", "deliveredAt"
    )
    VALUES (
      ${deliverableId}, ${input.requestId}, ${input.studentId}, ${savedAttachment.id},
      ${input.artifactType}, ${nextVersion}, ${validated.filename}, ${validated.mimeType},
      ${validated.byteSize}, ${input.mode}, ${input.notes?.trim() || null}, ${input.actorId}, ${now}
    )
  `;

  // Independent important-event notification: ready for pickup
  const notificationId = randomUUID();
  await prisma.studentNotificationProjection.create({
    data: {
      id: notificationId,
      studentReferenceId: input.studentId,
      category: 'SERVICES',
      title: `جاهز للاستلام — ${input.serviceTitle}`,
      message: `تم تسليم المخرج الرسمي «${validated.filename}» (الإصدار ${nextVersion}) للطلب ${input.requestPublicId}.`,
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
        `تم تسليم المخرج الرسمي «${validated.filename}» (الإصدار ${nextVersion}) لطلب ${input.serviceTitle}. يمكنك معاينته وتحميله مباشرة.`;
      const appended = await appendUnifiedThreadMessage(prisma, {
        studentId: input.studentId,
        authorId: input.actorId,
        authorKind: 'AGENT',
        visibility: 'PUBLIC',
        body,
        suppressAggregatedNotification: true,
        contextCard: {
          cardKind: 'OFFICIAL_DELIVERY',
          serviceRequestId: input.requestId,
          serviceRequestPublicId: input.requestPublicId,
          serviceTitle: input.serviceTitle,
          serviceStatus: input.serviceStatus,
          deliverableId,
          attachmentId: savedAttachment.id,
          filename: validated.filename,
          mimeType: validated.mimeType,
          byteSize: validated.byteSize,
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
    attachmentId: savedAttachment.id,
    deliverable: {
      id: deliverableId,
      requestId: input.requestId,
      attachmentId: savedAttachment.id,
      artifactType: input.artifactType,
      version: nextVersion,
      filename: validated.filename,
      mimeType: validated.mimeType,
      byteSize: validated.byteSize,
      deliveryMode: input.mode,
      notes: input.notes?.trim() || null,
      deliveredBy: input.actorId,
      deliveredAt: now.toISOString(),
      receiptConfirmedAt: null,
      revisionRequestedAt: null,
      revisionReason: null,
      messageId: sentMessage?.id ?? null,
    },
    message: sentMessage,
    notificationId,
    chatError,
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

  return rows.map((row) => ({
    id: String(row.id),
    requestId: String(row.requestId),
    attachmentId: String(row.attachmentId),
    artifactType: String(row.artifactType),
    version: Number(row.version ?? 1),
    filename: String(row.filename),
    mimeType: String(row.mimeType),
    byteSize: Number(row.byteSize),
    deliveryMode: row.deliveryMode as DeliveryMode,
    notes: row.notes ? String(row.notes) : null,
    deliveredBy: String(row.deliveredBy),
    deliveredAt: toIso(row.deliveredAt) ?? new Date().toISOString(),
    receiptConfirmedAt: toIso(row.receiptConfirmedAt),
    revisionRequestedAt: toIso(row.revisionRequestedAt),
    revisionReason: row.revisionReason ? String(row.revisionReason) : null,
    messageId: row.messageId ? String(row.messageId) : null,
  }));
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
  if (!rows[0]) return null;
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
  options: { q?: string; limit?: number; includeEmail?: boolean } = {},
): Promise<AdminUnifiedStudentInboxRowDto[]> {
  await ensureV9StudentServiceBridgeTables(prisma);
  const limit = Math.min(100, Math.max(1, options.limit ?? 50));

  // Gather all students who have either a permanent thread, support case, or service request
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
      take: 200,
    }),
    prisma.serviceRequestRecord.findMany({
      select: { studentReferenceId: true, status: true, publicId: true, updatedAt: true },
      orderBy: { updatedAt: 'desc' },
      take: 400,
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

  const rows: AdminUnifiedStudentInboxRowDto[] = [];
  for (const sid of filteredStudentIds.slice(0, limit)) {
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
