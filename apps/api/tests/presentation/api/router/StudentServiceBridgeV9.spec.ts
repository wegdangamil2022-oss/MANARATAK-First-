import { describe, expect, it, vi } from 'vitest';
import express from 'express';
import request from 'supertest';
import {
  appendUnifiedThreadMessage,
  createCustomServiceNotification,
  deliverFileForServiceRequest,
  getOrCreatePermanentStudentThread,
  getUnifiedStudentThread,
  markUnifiedThreadRead,
  sanitizeInternalActionUrl,
} from '../../../../src/presentation/api/router/studentServiceBridge';
import { SupportCaseRouter } from '../../../../src/presentation/api/router/SupportCaseRouter';

/**
 * Lightweight in-memory Prisma mock exercising the exact SQL & Prisma client
 * contracts of studentServiceBridge.ts without requiring an external PostgreSQL instance.
 */
function createMockBridgePrisma() {
  const permanentThreads = new Map<
    string,
    { studentId: string; caseId: string; lastStudentReadAt: Date | null; lastStaffReadAt: Date | null }
  >();
  const supportCases = new Map<
    string,
    {
      id: string;
      publicId: string;
      studentId: string;
      title: string;
      category: string;
      status: string;
      priority: string;
      version: number;
      createdAt: Date;
      updatedAt: Date;
      lastStudentMessageAt: Date | null;
      lastPublicReplyAt: Date | null;
    }
  >();
  const supportMessages: Array<{
    id: string;
    caseId: string;
    authorId: string;
    authorKind: string;
    visibility: string;
    body: string;
    createdAt: Date;
  }> = [];
  const messageContexts = new Map<
    string,
    {
      messageId: string;
      caseId: string;
      studentId: string;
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
      idempotencyKey: string | null;
    }
  >();
  const attachments = new Map<
    string,
    {
      id: string;
      caseId: string;
      studentId: string;
      uploadedBy: string;
      uploaderKind: string;
      filename: string;
      mimeType: string;
      byteSize: number;
      sha256: string;
      contentBytes: Buffer;
      createdAt: Date;
    }
  >();
  const deliverables: Array<{
    id: string;
    requestId: string;
    studentId: string;
    attachmentId: string;
    artifactType: string;
    version: number;
    filename: string;
    mimeType: string;
    byteSize: number;
    deliveryMode: string;
    notes: string | null;
    deliveredBy: string;
    deliveredAt: Date;
    receiptConfirmedAt: Date | null;
    revisionRequestedAt: Date | null;
    revisionReason: string | null;
    messageId: string | null;
  }> = [];
  const notifications: Array<{
    id: string;
    studentReferenceId: string;
    category: string;
    title: string;
    message: string;
    actionUrl: string | null;
    sourceEventId: string;
    readAt: Date | null;
    occurredAt: Date;
  }> = [];

  const workspaces = new Map<string, { studentReferenceId: string; displayName: string | null }>([
    ['student-1', { studentReferenceId: 'student-1', displayName: 'أحمد العلي' }],
    ['student-2', { studentReferenceId: 'student-2', displayName: 'سارة محمد' }],
  ]);

  const prisma: any = {
    $executeRawUnsafe: vi.fn(async () => 0),
    $executeRaw: vi.fn(async (strings: TemplateStringsArray, ...values: any[]) => {
      const sql = strings.join(' ? ');
      if (sql.includes('INSERT INTO "StudentPermanentThreadRecord"')) {
        const [studentId, caseId] = values;
        if (!permanentThreads.has(studentId)) {
          permanentThreads.set(studentId, {
            studentId,
            caseId,
            lastStudentReadAt: null,
            lastStaffReadAt: null,
          });
        }
        return 1;
      }
      if (sql.includes('UPDATE "StudentPermanentThreadRecord"') && sql.includes('"lastStudentReadAt"')) {
        const hasDateParam = values.length === 3;
        const studentId = hasDateParam ? values[2] : values[0];
        const ts = hasDateParam ? values[0] : new Date();
        const row = permanentThreads.get(studentId);
        if (row) row.lastStudentReadAt = ts;
        return 1;
      }
      if (sql.includes('UPDATE "StudentPermanentThreadRecord"') && sql.includes('"lastStaffReadAt"')) {
        const hasDateParam = values.length === 3;
        const studentId = hasDateParam ? values[2] : values[0];
        const ts = hasDateParam ? values[0] : new Date();
        const row = permanentThreads.get(studentId);
        if (row) row.lastStaffReadAt = ts;
        return 1;
      }
      if (sql.includes('INSERT INTO "SupportMessageContextRecord"')) {
        const [
          messageId,
          caseId,
          studentId,
          cardKind,
          serviceRequestId,
          serviceRequestPublicId,
          serviceTitle,
          serviceStatus,
          deliverableId,
          attachmentId,
          filename,
          mimeType,
          byteSize,
          idempotencyKey,
        ] = values;
        if (!messageContexts.has(messageId)) {
          messageContexts.set(messageId, {
            messageId,
            caseId,
            studentId,
            cardKind,
            serviceRequestId,
            serviceRequestPublicId,
            serviceTitle,
            serviceStatus,
            deliverableId,
            attachmentId,
            filename,
            mimeType,
            byteSize,
            idempotencyKey,
          });
        }
        return 1;
      }
      if (sql.includes('INSERT INTO "StudentSupportAttachmentRecord"')) {
        const [
          id,
          caseId,
          studentId,
          uploadedBy,
          uploaderKind,
          filename,
          mimeType,
          byteSize,
          sha256,
          contentBytes,
          createdAt,
        ] = values;
        attachments.set(id, {
          id,
          caseId,
          studentId,
          uploadedBy,
          uploaderKind,
          filename,
          mimeType,
          byteSize,
          sha256,
          contentBytes,
          createdAt,
        });
        return 1;
      }
      if (sql.includes('INSERT INTO "ServiceRequestDeliverableRecord"')) {
        const [
          id,
          requestId,
          studentId,
          attachmentId,
          artifactType,
          version,
          filename,
          mimeType,
          byteSize,
          deliveryMode,
          notes,
          deliveredBy,
          deliveredAt,
          messageId,
        ] = values;
        deliverables.push({
          id,
          requestId,
          studentId,
          attachmentId,
          artifactType,
          version,
          filename,
          mimeType,
          byteSize,
          deliveryMode,
          notes,
          deliveredBy,
          deliveredAt,
          receiptConfirmedAt: null,
          revisionRequestedAt: null,
          revisionReason: null,
          messageId,
        });
        return 1;
      }
      if (sql.includes('UPDATE "ServiceRequestDeliverableRecord"') && sql.includes('"messageId"')) {
        const [messageId, id] = values;
        const found = deliverables.find((d) => d.id === id);
        if (found) found.messageId = messageId;
        return 1;
      }
      return 0;
    }),
    $queryRaw: vi.fn(async (strings: TemplateStringsArray, ...values: any[]) => {
      const sql = strings.join(' ? ');
      if (sql.includes('FROM "StudentPermanentThreadRecord"')) {
        const sid = values[0];
        const row = permanentThreads.get(sid);
        return row ? [row] : [];
      }
      if (sql.includes('FROM "SupportMessageContextRecord"') && sql.includes('"idempotencyKey"')) {
        const [studentId, key] = values;
        for (const ctx of messageContexts.values()) {
          if (ctx.studentId === studentId && ctx.idempotencyKey === key) {
            return [{ messageId: ctx.messageId }];
          }
        }
        return [];
      }
      if (sql.includes('FROM "SupportMessageContextRecord"')) {
        const studentId = values[0];
        return [...messageContexts.values()].filter((c) => c.studentId === studentId);
      }
      if (sql.includes('MAX("version")') && sql.includes('ServiceRequestDeliverableRecord')) {
        const [reqId, artifactType] = values;
        const matching = deliverables.filter(
          (d) => d.requestId === reqId && (!artifactType || d.artifactType === artifactType),
        );
        const maxVer = matching.reduce((m, d) => Math.max(m, d.version), 0);
        return [{ maxVer }];
      }
      return [];
    }),
    studentWorkspace: {
      findMany: vi.fn(async ({ where }: any) => {
        const ids: string[] = where?.studentReferenceId?.in ?? [];
        return ids.map((id) => workspaces.get(id)).filter(Boolean);
      }),
    },
    userRecord: {
      findMany: vi.fn(async () => []),
    },
    studentSupportCaseRecord: {
      findUnique: vi.fn(async ({ where }: any) => supportCases.get(where.id) ?? null),
      findFirst: vi.fn(async ({ where }: any) => {
        for (const c of supportCases.values()) {
          if (c.studentId === where.studentId) return c;
        }
        return null;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        return [...supportCases.values()].filter((c) => c.studentId === where.studentId);
      }),
      create: vi.fn(async ({ data }: any) => {
        const row = {
          ...data,
          createdAt: data.createdAt ?? new Date(),
          updatedAt: data.updatedAt ?? new Date(),
          lastStudentMessageAt: null,
          lastPublicReplyAt: null,
        };
        supportCases.set(row.id, row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const row = supportCases.get(where.id);
        if (!row) throw new Error('NOT_FOUND');
        Object.assign(row, {
          ...data,
          version: typeof data.version === 'object' ? row.version + 1 : data.version ?? row.version,
        });
        return row;
      }),
    },
    studentSupportMessageRecord: {
      create: vi.fn(async ({ data }: any) => {
        const row = { ...data, createdAt: data.createdAt ?? new Date() };
        supportMessages.push(row);
        return row;
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        return supportMessages.find((m) => m.id === where.id) ?? null;
      }),
      findMany: vi.fn(async ({ where }: any) => {
        const caseIds: string[] = where?.caseId?.in ?? [];
        return supportMessages
          .filter((m) => caseIds.includes(m.caseId))
          .filter((m) => !where.visibility || m.visibility === where.visibility)
          .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
      }),
      count: vi.fn(async ({ where }: any) => {
        const caseIds: string[] = where?.caseId?.in ?? [];
        return supportMessages.filter((m) => {
          if (!caseIds.includes(m.caseId)) return false;
          if (where.authorKind && m.authorKind !== where.authorKind) return false;
          if (where.visibility && m.visibility !== where.visibility) return false;
          if (where.createdAt?.gt && !(m.createdAt.getTime() > where.createdAt.gt.getTime()))
            return false;
          return true;
        }).length;
      }),
    },
    studentNotificationProjection: {
      findFirst: vi.fn(async ({ where }: any) => {
        return (
          notifications.find(
            (n) =>
              n.studentReferenceId === where.studentReferenceId &&
              n.category === where.category &&
              (where.readAt === null ? n.readAt === null : true),
          ) ?? null
        );
      }),
      findUnique: vi.fn(async ({ where }: any) => {
        return notifications.find((n) => n.sourceEventId === where.sourceEventId) ?? null;
      }),
      create: vi.fn(async ({ data }: any) => {
        const row = { readAt: null, ...data };
        notifications.push(row);
        return row;
      }),
      update: vi.fn(async ({ where, data }: any) => {
        const found = notifications.find((n) => n.id === where.id);
        if (found) Object.assign(found, data);
        return found;
      }),
      updateMany: vi.fn(async ({ where, data }: any) => {
        let count = 0;
        for (const n of notifications) {
          if (
            n.studentReferenceId === where.studentReferenceId &&
            (!where.category || n.category === where.category) &&
            (where.readAt === null ? n.readAt === null : true)
          ) {
            Object.assign(n, data);
            count += 1;
          }
        }
        return { count };
      }),
      count: vi.fn(async ({ where }: any) => {
        return notifications.filter(
          (n) =>
            n.studentReferenceId === where.studentReferenceId &&
            (where.readAt === null ? n.readAt === null : true),
        ).length;
      }),
    },
    studentPersonalStatistics: {
      updateMany: vi.fn(async () => ({ count: 1 })),
    },
    serviceRequestRecord: {
      findMany: vi.fn(async () => []),
    },
  };

  return { prisma, permanentThreads, supportCases, supportMessages, attachments, deliverables, notifications };
}

describe('V9 Student <-> Admin Service Bridge', () => {
  it('sanitizes custom notification action URLs against open redirects', () => {
    expect(sanitizeInternalActionUrl('/student?tab=services&requestId=req-1', '/student')).toBe(
      '/student?tab=services&requestId=req-1',
    );
    expect(sanitizeInternalActionUrl('https://evil.example/phish', '/student')).toBe('/student');
    expect(sanitizeInternalActionUrl('//evil.example/phish', '/student')).toBe('/student');
    expect(sanitizeInternalActionUrl('javascript:alert(1)', '/student')).toBe('/student');
  });

  it('maintains one permanent thread per student, hides INTERNAL notes from students, and aggregates unread notifications', async () => {
    const store = createMockBridgePrisma();
    const first = await getOrCreatePermanentStudentThread(store.prisma, 'student-1');
    const second = await getOrCreatePermanentStudentThread(store.prisma, 'student-1');
    expect(second.caseId).toBe(first.caseId);

    // Agent sends 3 public messages + 1 internal note
    await appendUnifiedThreadMessage(store.prisma, {
      studentId: 'student-1',
      authorId: 'agent-1',
      authorKind: 'AGENT',
      visibility: 'PUBLIC',
      body: 'رسالة أولى من فريق منارتك',
    });
    await appendUnifiedThreadMessage(store.prisma, {
      studentId: 'student-1',
      authorId: 'agent-1',
      authorKind: 'AGENT',
      visibility: 'INTERNAL',
      body: 'ملاحظة داخلية سرية لا تظهر للطالب',
    });
    await appendUnifiedThreadMessage(store.prisma, {
      studentId: 'student-1',
      authorId: 'agent-1',
      authorKind: 'AGENT',
      visibility: 'PUBLIC',
      body: 'رسالة ثانية من فريق منارتك',
    });
    await appendUnifiedThreadMessage(store.prisma, {
      studentId: 'student-1',
      authorId: 'agent-1',
      authorKind: 'AGENT',
      visibility: 'PUBLIC',
      body: 'رسالة ثالثة من فريق منارتك',
    });

    // Only ONE active aggregated unread-messages notification must exist (count = 3)
    const activeAggregated = store.notifications.filter(
      (n) => n.category === 'SUPPORT_MESSAGES_AGGREGATED' && n.readAt === null,
    );
    expect(activeAggregated).toHaveLength(1);
    expect(activeAggregated[0].message).toContain('3');

    // Student thread MUST hide INTERNAL notes and resolve real displayName
    const studentView = await getUnifiedStudentThread(store.prisma, 'student-1', {
      includeInternal: false,
    });
    expect(studentView.studentDisplayName).toBe('أحمد العلي');
    expect(studentView.messages.every((m) => m.visibility === 'PUBLIC')).toBe(true);
    expect(studentView.messages).toHaveLength(3);
    expect(studentView.studentUnreadCount).toBe(3);

    // Agent view with notes permission sees internal note too
    const agentView = await getUnifiedStudentThread(store.prisma, 'student-1', {
      includeInternal: true,
    });
    expect(agentView.messages).toHaveLength(4);

    // Marking read as student clears unread count AND marks aggregated notification read
    const afterRead = await markUnifiedThreadRead(store.prisma, 'student-1', 'STUDENT');
    expect(afterRead.studentUnreadCount).toBe(0);
    expect(activeAggregated[0].readAt).not.toBeNull();
  });

  it('implements 1-upload -> 3-mode file delivery without duplicate uploads or duplicate aggregated notices', async () => {
    const store = createMockBridgePrisma();
    const validPdf = Buffer.from('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF');

    // Mode 1: CHAT_ONLY -> no official deliverable, 1 chat attachment message
    const mode1 = await deliverFileForServiceRequest(store.prisma, {
      requestId: 'req-100',
      requestPublicId: 'MN-100',
      serviceTitle: 'ترجمة أكاديمية معتمدة',
      serviceStatus: 'IN_PROGRESS',
      studentId: 'student-1',
      actorId: 'agent-1',
      artifactType: 'DRAFT_FOR_REVIEW',
      mode: 'CHAT_ONLY',
      filename: 'draft.pdf',
      mimeType: 'application/pdf',
      buffer: validPdf,
    });
    expect(mode1.deliverable).toBeNull();
    expect(mode1.message?.contextCard?.cardKind).toBe('CHAT_ATTACHMENT');
    expect(store.deliverables).toHaveLength(0);
    expect(store.attachments.size).toBe(1);

    // Mode 2: OFFICIAL_DELIVERY_ONLY -> v1 deliverable + SERVICES notification, NO chat message
    const mode2 = await deliverFileForServiceRequest(store.prisma, {
      requestId: 'req-100',
      requestPublicId: 'MN-100',
      serviceTitle: 'ترجمة أكاديمية معتمدة',
      serviceStatus: 'READY_FOR_DELIVERY',
      studentId: 'student-1',
      actorId: 'agent-1',
      artifactType: 'FINAL_DELIVERABLE',
      mode: 'OFFICIAL_DELIVERY_ONLY',
      filename: 'final-v1.pdf',
      mimeType: 'application/pdf',
      buffer: validPdf,
    });
    expect(mode2.deliverable?.version).toBe(1);
    expect(mode2.message).toBeNull();
    expect(mode2.notificationId).toBeTruthy();
    expect(store.deliverables).toHaveLength(1);
    expect(store.attachments.size).toBe(2);

    // Mode 3: OFFICIAL_DELIVERY_AND_CHAT -> single physical upload + v2 deliverable + OFFICIAL_DELIVERY chat card + NO extra aggregated notice
    const prevAggCount = store.notifications.filter(
      (n) => n.category === 'SUPPORT_MESSAGES_AGGREGATED',
    ).length;
    const mode3 = await deliverFileForServiceRequest(store.prisma, {
      requestId: 'req-100',
      requestPublicId: 'MN-100',
      serviceTitle: 'ترجمة أكاديمية معتمدة',
      serviceStatus: 'READY_FOR_DELIVERY',
      studentId: 'student-1',
      actorId: 'agent-1',
      artifactType: 'FINAL_DELIVERABLE',
      mode: 'OFFICIAL_DELIVERY_AND_CHAT',
      filename: 'final-v2.pdf',
      mimeType: 'application/pdf',
      buffer: validPdf,
    });
    expect(mode3.deliverable?.version).toBe(2);
    expect(mode3.message?.contextCard?.cardKind).toBe('OFFICIAL_DELIVERY');
    expect(mode3.notificationId).toBeTruthy();
    // Single physical upload stored once (2 -> 3, not 4!)
    expect(store.attachments.size).toBe(3);
    // No duplicate aggregated notification added for system delivery card
    expect(
      store.notifications.filter((n) => n.category === 'SUPPORT_MESSAGES_AGGREGATED').length,
    ).toBe(prevAggCount);
  });

  it('creates idempotent custom service notifications with optional unified chat copy without duplicate aggregated alerts', async () => {
    const store = createMockBridgePrisma();
    const res1 = await createCustomServiceNotification(store.prisma, {
      requestId: 'req-200',
      requestPublicId: 'MN-200',
      serviceTitle: 'تقديم على منحة CSC',
      serviceStatus: 'WAITING_STUDENT',
      studentId: 'student-1',
      actorId: 'agent-1',
      title: 'مستند إضافي مطلوب',
      message: 'يرجى رفع صورة جواز السفر المحدث.',
      alsoSendToConversation: true,
      idempotencyKey: 'custom-notice-key-1',
    });
    expect(res1.notificationCreated).toBe(true);
    expect(res1.conversationSent).toBe(true);
    expect(res1.conversationError).toBeNull();
    expect(store.notifications.filter((n) => n.category === 'SERVICES')).toHaveLength(1);
    expect(
      store.notifications.filter((n) => n.category === 'SUPPORT_MESSAGES_AGGREGATED'),
    ).toHaveLength(0);

    // Repeating with same idempotencyKey must NOT duplicate notification or message!
    const res2 = await createCustomServiceNotification(store.prisma, {
      requestId: 'req-200',
      requestPublicId: 'MN-200',
      serviceTitle: 'تقديم على منحة CSC',
      serviceStatus: 'WAITING_STUDENT',
      studentId: 'student-1',
      actorId: 'agent-1',
      title: 'مستند إضافي مطلوب',
      message: 'يرجى رفع صورة جواز السفر المحدث.',
      alsoSendToConversation: true,
      idempotencyKey: 'custom-notice-key-1',
    });
    expect(res2.notificationId).toBe(res1.notificationId);
    expect(store.notifications.filter((n) => n.category === 'SERVICES')).toHaveLength(1);
    expect(store.supportMessages).toHaveLength(1);
  });

  it('enforces strict RBAC on admin unified student thread HTTP routes', async () => {
    const store = createMockBridgePrisma();
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      req.authUserId = 'agent-limited';
      next();
    });
    const evaluator = {
      evaluatePermission: vi.fn(async (_id: string, key: string) => ({
        isGranted: key === 'admin:students:support:cases:view',
      })),
    };
    app.use(
      '/support',
      SupportCaseRouter.create(
        {
          supportCaseUseCases: { readiness: vi.fn(), access: vi.fn() } as never,
          authEvaluatorService: evaluator as never,
          auditRecordRepo: { save: vi.fn(async () => {}) } as never,
          supportAgentChoices: vi.fn(async () => []),
          prisma: store.prisma,
        },
        false,
      ),
    );

    // Has cases:view -> can read unified thread
    const getRes = await request(app).get('/support/students/student-1/thread');
    expect(getRes.status).toBe(200);
    expect(getRes.body.thread.studentDisplayName).toBe('أحمد العلي');

    // Missing cases:reply -> 403 on public reply
    const replyRes = await request(app)
      .post('/support/students/student-1/thread/messages')
      .set('Idempotency-Key', 'idem-reply-check-1')
      .send({ body: 'مرحباً بك' });
    expect(replyRes.status).toBe(403);

    // Missing cases:notes -> 403 on internal note
    const noteRes = await request(app)
      .post('/support/students/student-1/thread/messages')
      .set('Idempotency-Key', 'idem-note-check-1')
      .send({ body: 'ملاحظة داخلية', internal: true });
    expect(noteRes.status).toBe(403);
  });
});
