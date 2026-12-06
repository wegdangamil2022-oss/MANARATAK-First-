import express, { Router, type Request, type Response, type NextFunction } from 'express';
import { z } from 'zod';
import {
  SUPPORT_STATUSES,
  SUPPORT_CATEGORIES,
  type AuthorizationEvaluatorService,
  type IAuditRecordRepository,
  type SupportCase,
} from '@manaratak/domain';
import type { SupportCaseUseCases } from '@manaratak/application';
import { SecurityMiddlewareFactory } from '../../security/SecurityMiddlewareFactory.js';
import { AuditHelper } from '../../audit/AuditHelper.js';
import {
  getSupportAttachment,
  getSupportAttachmentForStudent,
  listSupportAttachments,
  listSupportAttachmentsForStudent,
  saveSupportAttachment,
  SUPPORT_ATTACHMENT_MAX_BYTES,
  validateAttachmentUpload,
} from './supportAttachments.js';
import {
  appendUnifiedThreadMessage,
  attachSavedDocumentToUnifiedThread,
  getOrCreatePermanentStudentThread,
  getUnifiedStudentThread,
  listAdminUnifiedStudentInboxes,
  markUnifiedThreadRead,
} from './studentServiceBridge.js';

const messageContextCardSchema = z
  .object({
    cardKind: z.enum([
      'SERVICE_REQUEST',
      'SERVICE_NOTICE',
      'CHAT_ATTACHMENT',
      'OFFICIAL_DELIVERY',
      'REVISION_REQUEST',
      'REQUIREMENT_REQUEST',
      'QUOTE_PROPOSED',
    ]),
    serviceRequestId: z.string().trim().max(160).nullable().optional(),
    serviceRequestPublicId: z.string().trim().max(80).nullable().optional(),
    serviceTitle: z.string().trim().max(240).nullable().optional(),
    serviceStatus: z.string().trim().max(80).nullable().optional(),
    deliverableId: z.string().trim().max(160).nullable().optional(),
    attachmentId: z.string().trim().max(160).nullable().optional(),
    filename: z.string().trim().max(240).nullable().optional(),
    mimeType: z.string().trim().max(120).nullable().optional(),
    byteSize: z.number().int().min(0).max(50_000_000).nullable().optional(),
  })
  .strict();

const id = z.string().trim().min(1).max(128);
const version = z.number().int().positive();
const page = {
  limit: z.coerce.number().int().min(1).max(100).default(25),
  cursor: z.string().max(2048).optional(),
};
const baseCase = {
  title: z.string().trim().min(3).max(160),
  body: z.string().trim().min(3).max(4000),
  category: z.enum(SUPPORT_CATEGORIES),
  followupTo: id.optional(),
};
type Dependencies = {
  supportCaseUseCases: SupportCaseUseCases;
  authEvaluatorService: AuthorizationEvaluatorService;
  auditRecordRepo: IAuditRecordRepository;
  supportAgentChoices: (query: string) => Promise<Array<{ id: string; label: string }>>;
  prisma?: any;
};
export class SupportCaseRouter {
  static create(deps: Dependencies, student = false) {
    const router = Router(),
      uc = deps.supportCaseUseCases;
    const permission = (action: string) =>
      SecurityMiddlewareFactory.createAdminPermissionGuard(
        'admin:students:support:' + action,
        deps.authEvaluatorService,
      );
    const allowed = async (req: Request, action: string) =>
      !student &&
      (
        await deps.authEvaluatorService.evaluatePermission(
          req.authUserId!,
          'admin:students:support:' + action,
          { ip: req.ip, requestTime: new Date() },
        )
      ).isGranted;
    const access = async (req: Request) =>
      uc.access(
        req.authUserId!,
        student ? 'STUDENT' : 'AGENT',
        await allowed(req, 'cases:all'),
        await allowed(req, 'cases:notes'),
      );
    const visibleCase = (record: SupportCase) =>
      student
        ? {
            id: record.id,
            publicId: record.publicId,
            title: record.title,
            category: record.category,
            status: record.status,
            version: record.version,
            createdAt: record.createdAt,
            updatedAt: record.updatedAt,
            resolvedAt: record.resolvedAt,
            closedAt: record.closedAt,
          }
        : record;
    const visibleCommand = (result: { record: SupportCase; replayed: boolean }) => ({
      ...result,
      record: visibleCase(result.record),
    });
    const context = (req: Request) => ({
      actorId: req.authUserId!,
      requestId: req.header('Idempotency-Key') ?? '',
      correlationId: req.header('x-correlation-id'),
      source: student ? 'student-support-portal' : 'admin-support',
    });
    const run =
      (fn: (req: Request, res: Response) => Promise<unknown>) =>
      (req: Request, res: Response, next: NextFunction) => {
        void fn(req, res).catch(next);
      };
    const auditRead = async (req: Request, target: string) => {
      if (student) return;
      await AuditHelper.recordMutation(
        deps.auditRecordRepo,
        req,
        {
          action: 'SUPPORT_CASE_ACCESS',
          category: 'STUDENT_SUPPORT',
          targetType: 'SUPPORT_CASE',
          targetId: target,
          result: 'SUCCESS',
          metadata: { operation: 'READ' },
        },
        { reliability: 'REQUIRED', principal: 'REQUIRED' },
      );
    };
    router.use((req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      if (!req.authUserId)
        return void res.status(401).json({ error: { code: 'SUPPORT_AUTH_REQUIRED' } });
      next();
    });
    if (!student)
      router.use(
        SecurityMiddlewareFactory.createAdminPermissionGuard(
          [
            'admin:students:support:cases:view',
            'admin:students:support:settings',
            'admin:students:support:metrics',
          ],
          deps.authEvaluatorService,
        ),
      );
    router.use((req, res, next) => {
      if (['POST', 'PUT', 'PATCH'].includes(req.method)) {
        const key = req.header('Idempotency-Key');
        if (!key || key.length < 8 || key.length > 200)
          return void res.status(400).json({ error: { code: 'SUPPORT_COMMAND_REQUIRED' } });
      }
      next();
    });
    router.get(
      '/readiness',
      run(async (_req, res) => {
        const r = await uc.readiness();
        const attachmentsAvailable = Boolean(deps.prisma);
        res.json(
          student
            ? {
                ready: r.ready,
                attachments: attachmentsAvailable,
                notificationDelivery: r.notificationDelivery,
              }
            : { ...r, attachments: attachmentsAvailable },
        );
      }),
    );
    if (!student) {
      router.get(
        '/agents',
        permission('cases:assign'),
        run(async (req, res) => {
          await auditRead(req, 'agent-picker');
          res.json({
            items: await deps.supportAgentChoices(
              z
                .string()
                .trim()
                .max(100)
                .parse(req.query.q ?? ''),
            ),
          });
        }),
      );
      router.get(
        '/metrics',
        permission('metrics'),
        run(async (req, res) => {
          await auditRead(req, 'metrics');
          res.json(await uc.metrics(await access(req)));
        }),
      );
      router.get(
        '/configuration',
        permission('settings'),
        run(async (req, res) => {
          await auditRead(req, 'configuration');
          res.json(await uc.configuration());
        }),
      );
      router.get(
        '/choices',
        permission('cases:view'),
        run(async (req, res) => {
          const config = await uc.configuration(),
            a = await access(req);
          res.json({
            teams: config.teams.filter(
              (team) => team.active && (a.allTeams || a.teamIds.includes(team.id)),
            ),
            macros: config.macros.filter((macro) => macro.status === 'APPROVED'),
          });
        }),
      );
      const common = { id, version: z.number().int().min(0) };
      router.put(
        '/configuration/:kind',
        permission('settings'),
        run(async (req, res) => {
          const kind = z.enum(['team', 'policy', 'macro']).parse(req.params.kind);
          if (kind === 'team') {
            const { memberIds, ...input } = z
              .object({
                ...common,
                name: z.string().trim().min(2).max(100),
                active: z.boolean(),
                memberIds: z.array(id).max(100),
              })
              .strict()
              .parse(req.body);
            res.json(
              await uc.saveConfiguration(kind, input, [...new Set(memberIds)], context(req)),
            );
          } else if (kind === 'policy') {
            const input = z
              .object({
                ...common,
                name: z.string().trim().min(2).max(100),
                active: z.boolean(),
                data: z
                  .object({
                    firstReplyMinutes: version.max(525600),
                    resolutionMinutes: version.max(525600),
                    reopenDays: version.max(365),
                    pauseWaitingForStudent: z.boolean(),
                    calendar: z
                      .object({
                        timeZone: z.string().min(1).max(80),
                        weekdays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
                        opensAtMinute: z.number().int().min(0).max(1439),
                        closesAtMinute: version.max(1440),
                        holidays: z.array(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).max(366),
                      })
                      .strict(),
                  })
                  .strict(),
              })
              .strict()
              .parse(req.body);
            res.json(await uc.saveConfiguration(kind, input, [], context(req)));
          } else {
            const input = z
              .object({
                ...common,
                title: z.string().trim().min(2).max(100),
                locale: z.enum(['ar', 'en']),
                body: z.string().trim().min(1).max(4000),
                status: z.enum(['DRAFT', 'APPROVED', 'RETIRED']),
              })
              .strict()
              .parse(req.body);
            res.json(await uc.saveConfiguration(kind, input, [], context(req)));
          }
        }),
      );
    }
    if (!student) router.use(permission('cases:view'));
    const streamAttachment = (
      res: Response,
      file: { filename: string; mimeType: string; contentBytes: Buffer },
    ) => {
      const asciiFallback =
        file.filename.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '') || 'file';
      res.setHeader('Content-Type', file.mimeType);
      res.setHeader('Content-Length', String(file.contentBytes.length));
      res.setHeader('X-Content-Type-Options', 'nosniff');
      res.setHeader('Cache-Control', 'private, no-store');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
      );
      res.send(file.contentBytes);
    };

    // --- V9 Unified Permanent Student Thread Routes ---
    if (student) {
      router.get(
        '/thread',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_THREAD_NOT_READY');
          const q = z
            .object({
              limit: z.coerce.number().int().min(1).max(200).default(100),
              requestId: z.string().trim().min(1).max(160).optional(),
              beforeCursor: z.string().trim().min(1).max(80).optional(),
            })
            .strict()
            .parse(req.query);
          const [thread, attachments] = await Promise.all([
            getUnifiedStudentThread(deps.prisma, req.authUserId!, {
              includeInternal: false,
              includeEmail: false,
              limit: q.limit,
              requestIdFilter: q.requestId,
              beforeCursor: q.beforeCursor,
            }),
            listSupportAttachmentsForStudent(deps.prisma, req.authUserId!),
          ]);
          res.json({ thread, attachments });
        }),
      );
      router.post(
        '/thread/saved-documents',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_THREAD_NOT_READY');
          const input = z
            .object({
              assetId: z.string().trim().min(1).max(160),
              body: z.string().trim().max(2000).optional(),
              serviceRequestId: z.string().trim().max(160).nullable().optional(),
            })
            .strict()
            .parse(req.body);
          const result = await attachSavedDocumentToUnifiedThread(deps.prisma, {
            studentId: req.authUserId!,
            assetId: input.assetId,
            body: input.body,
            serviceRequestId: input.serviceRequestId ?? null,
            idempotencyKey: req.header('Idempotency-Key') ?? undefined,
          });
          res.status(result.deduplicated ? 200 : 201).json(result);
        }),
      );
      router.post(
        '/thread/messages',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_THREAD_NOT_READY');
          const input = z
            .object({
              body: z.string().trim().min(1).max(4000),
              contextCard: messageContextCardSchema.nullable().optional(),
            })
            .strict()
            .parse(req.body);
          const result = await appendUnifiedThreadMessage(deps.prisma, {
            studentId: req.authUserId!,
            authorId: req.authUserId!,
            authorKind: 'STUDENT',
            visibility: 'PUBLIC',
            body: input.body,
            contextCard: input.contextCard ?? null,
            idempotencyKey: req.header('Idempotency-Key') ?? undefined,
          });
          res.status(result.deduplicated ? 200 : 201).json(result);
        }),
      );
      router.post(
        '/thread/read',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_THREAD_NOT_READY');
          const counts = await markUnifiedThreadRead(deps.prisma, req.authUserId!, 'STUDENT');
          res.json({ ok: true, ...counts });
        }),
      );
      router.post(
        '/thread/attachments',
        express.raw({ type: () => true, limit: SUPPORT_ATTACHMENT_MAX_BYTES }),
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_ATTACHMENTS_NOT_READY');
          const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
          const rawFilename =
            typeof req.query.filename === 'string' ? req.query.filename : 'attachment';
          const validated = validateAttachmentUpload(
            rawBody,
            req.header('content-type'),
            rawFilename,
          );
          const thread = await getOrCreatePermanentStudentThread(deps.prisma, req.authUserId!);
          const saved = await saveSupportAttachment(deps.prisma, {
            caseId: thread.caseId,
            studentId: req.authUserId!,
            uploadedBy: req.authUserId!,
            uploaderKind: 'STUDENT',
            filename: validated.filename,
            mimeType: validated.mimeType,
            byteSize: validated.byteSize,
            sha256: validated.sha256,
            contentBytes: rawBody,
          });
          let message = null;
          if (req.query.sendMessage === 'true') {
            const caption =
              typeof req.query.caption === 'string' && req.query.caption.trim()
                ? req.query.caption.trim().slice(0, 2000)
                : `تم إرفاق ملف: ${validated.filename}`;
            const appended = await appendUnifiedThreadMessage(deps.prisma, {
              studentId: req.authUserId!,
              authorId: req.authUserId!,
              authorKind: 'STUDENT',
              visibility: 'PUBLIC',
              body: caption,
              idempotencyKey: req.header('Idempotency-Key')
                ? `att:${req.header('Idempotency-Key')}`
                : undefined,
              contextCard: {
                cardKind: 'CHAT_ATTACHMENT',
                attachmentId: saved.id,
                filename: validated.filename,
                mimeType: validated.mimeType,
                byteSize: validated.byteSize,
                serviceRequestId:
                  typeof req.query.serviceRequestId === 'string'
                    ? req.query.serviceRequestId.trim().slice(0, 160)
                    : null,
              },
            });
            message = appended.message;
          }
          res.status(201).json({ attachment: saved, message });
        }),
      );
      router.get(
        '/thread/attachments/:attachmentId',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_ATTACHMENTS_NOT_READY');
          const attachmentId = id.parse(req.params.attachmentId);
          const file = await getSupportAttachmentForStudent(
            deps.prisma,
            req.authUserId!,
            attachmentId,
          );
          if (!file)
            return void res.status(404).json({ error: { code: 'SUPPORT_ATTACHMENT_NOT_FOUND' } });
          streamAttachment(res, file);
        }),
      );
    } else {
      router.get(
        '/students',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_THREAD_NOT_READY');
          const q = z
            .object({
              q: z.string().trim().max(120).optional(),
              limit: z.coerce.number().int().min(1).max(100).default(50),
              page: z.coerce.number().int().min(1).default(1),
            })
            .strict()
            .parse(req.query);
          const canPii =
            (await allowed(req, 'cases:pii')) ||
            (await deps.authEvaluatorService.evaluatePermission(
              req.authUserId!,
              'admin:services:requests:pii',
              { requestTime: new Date(), ip: req.ip },
            )).isGranted;
          await auditRead(req, 'unified-students-inbox');
          const items = await listAdminUnifiedStudentInboxes(deps.prisma, {
            q: q.q,
            limit: q.limit,
            page: q.page,
            includeEmail: canPii,
          });
          res.json({ items, canPii });
        }),
      );
      router.get(
        '/students/:studentId/thread',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_THREAD_NOT_READY');
          const studentId = id.parse(req.params.studentId);
          const q = z
            .object({
              limit: z.coerce.number().int().min(1).max(200).default(100),
              requestId: z.string().trim().min(1).max(160).optional(),
              beforeCursor: z.string().trim().min(1).max(80).optional(),
            })
            .strict()
            .parse(req.query);
          const [includeInternal, canPii] = await Promise.all([
            allowed(req, 'cases:notes'),
            deps.authEvaluatorService
              .evaluatePermission(req.authUserId!, 'admin:services:requests:pii', {
                requestTime: new Date(),
                ip: req.ip,
              })
              .then((r) => r.isGranted)
              .catch(() => false),
          ]);
          await auditRead(req, `student-thread:${studentId}`);
          const [thread, attachments] = await Promise.all([
            getUnifiedStudentThread(deps.prisma, studentId, {
              includeInternal,
              includeEmail: canPii,
              limit: q.limit,
              requestIdFilter: q.requestId,
              beforeCursor: q.beforeCursor,
            }),
            listSupportAttachmentsForStudent(deps.prisma, studentId),
          ]);
          res.json({ thread, attachments });
        }),
      );
      router.post(
        '/students/:studentId/thread/messages',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_THREAD_NOT_READY');
          const studentId = id.parse(req.params.studentId);
          const input = z
            .object({
              body: z.string().trim().min(1).max(4000),
              internal: z.boolean().optional(),
              contextCard: messageContextCardSchema.nullable().optional(),
            })
            .strict()
            .parse(req.body);
          const internal = Boolean(input.internal);
          if (!(await allowed(req, internal ? 'cases:notes' : 'cases:reply'))) {
            return void res.status(403).json({ error: { code: 'SUPPORT_ACCESS_DENIED' } });
          }
          const result = await appendUnifiedThreadMessage(deps.prisma, {
            studentId,
            authorId: req.authUserId!,
            authorKind: 'AGENT',
            visibility: internal ? 'INTERNAL' : 'PUBLIC',
            body: input.body,
            contextCard: input.contextCard ?? null,
            idempotencyKey: req.header('Idempotency-Key') ?? undefined,
          });
          await AuditHelper.recordMutation(
            deps.auditRecordRepo,
            req,
            {
              action: internal ? 'SUPPORT_UNIFIED_INTERNAL_NOTE' : 'SUPPORT_UNIFIED_REPLY',
              category: 'STUDENT_SUPPORT',
              targetType: 'SUPPORT_CASE',
              targetId: result.permanentCaseId,
              result: 'SUCCESS',
              metadata: { studentId, messageId: result.message.id, internal },
            },
            { reliability: 'REQUIRED', principal: 'REQUIRED' },
          );
          res.status(result.deduplicated ? 200 : 201).json(result);
        }),
      );
      router.post(
        '/students/:studentId/thread/read',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_THREAD_NOT_READY');
          const studentId = id.parse(req.params.studentId);
          const counts = await markUnifiedThreadRead(deps.prisma, studentId, 'AGENT');
          res.json({ ok: true, ...counts });
        }),
      );
      router.post(
        '/students/:studentId/thread/attachments',
        express.raw({ type: () => true, limit: SUPPORT_ATTACHMENT_MAX_BYTES }),
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_ATTACHMENTS_NOT_READY');
          if (!(await allowed(req, 'cases:reply'))) {
            return void res.status(403).json({ error: { code: 'SUPPORT_ACCESS_DENIED' } });
          }
          const studentId = id.parse(req.params.studentId);
          const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
          const rawFilename =
            typeof req.query.filename === 'string' ? req.query.filename : 'attachment';
          const validated = validateAttachmentUpload(
            rawBody,
            req.header('content-type'),
            rawFilename,
          );
          const thread = await getOrCreatePermanentStudentThread(deps.prisma, studentId);
          const saved = await saveSupportAttachment(deps.prisma, {
            caseId: thread.caseId,
            studentId,
            uploadedBy: req.authUserId!,
            uploaderKind: 'AGENT',
            filename: validated.filename,
            mimeType: validated.mimeType,
            byteSize: validated.byteSize,
            sha256: validated.sha256,
            contentBytes: rawBody,
          });
          await AuditHelper.recordMutation(
            deps.auditRecordRepo,
            req,
            {
              action: 'SUPPORT_ATTACHMENT_UPLOADED',
              category: 'STUDENT_SUPPORT',
              targetType: 'SUPPORT_CASE',
              targetId: thread.caseId,
              result: 'SUCCESS',
              metadata: {
                studentId,
                attachmentId: saved.id,
                mimeType: saved.mimeType,
                byteSize: saved.byteSize,
              },
            },
            { reliability: 'REQUIRED', principal: 'REQUIRED' },
          );
          res.status(201).json({ attachment: saved });
        }),
      );
      router.get(
        '/students/:studentId/thread/attachments/:attachmentId',
        run(async (req, res) => {
          if (!deps.prisma) throw Error('SUPPORT_ATTACHMENTS_NOT_READY');
          const studentId = id.parse(req.params.studentId);
          const attachmentId = id.parse(req.params.attachmentId);
          const file = await getSupportAttachmentForStudent(deps.prisma, studentId, attachmentId);
          if (!file)
            return void res.status(404).json({ error: { code: 'SUPPORT_ATTACHMENT_NOT_FOUND' } });
          await auditRead(req, `student-attachment:${studentId}:${attachmentId}`);
          streamAttachment(res, file);
        }),
      );
    }

    router.get(
      '/command-status',
      run(async (req, res) => {
        const key = z.string().min(8).max(200).parse(req.header('Idempotency-Key'));
        await auditRead(req, 'command-status');
        res.json(await uc.commandStatus(key, await access(req)));
      }),
    );
    router.get(
      '/cases/:id/messages/:messageId/status',
      run(async (req, res) => {
        const result = await uc.messageStatus(
          id.parse(req.params.id),
          id.parse(req.params.messageId),
          await access(req),
        );
        await auditRead(req, req.params.id);
        res.json(result);
      }),
    );
    router.get(
      '/cases',
      run(async (req, res) => {
        const schema = z
          .object({
            ...page,
            q: z.string().trim().max(120).optional(),
            status: z.enum(SUPPORT_STATUSES).optional(),
            priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional(),
            category: z.enum(SUPPORT_CATEGORIES).optional(),
            studentId: id.optional(),
            teamId: id.optional(),
            view: z
              .enum([
                'ALL',
                'MINE',
                'UNASSIGNED',
                'NEEDS_REPLY',
                'WAITING',
                'OVERDUE',
                'RESOLVED',
                'REOPENED',
              ])
              .optional(),
          })
          .strict();
        if (student) schema.omit({ studentId: true, teamId: true, view: true }).parse(req.query);
        const query = schema.parse(req.query);
        await auditRead(req, 'inbox');
        const result = await uc.list(query, await access(req));
        res.json({ ...result, items: result.items.map(visibleCase) });
      }),
    );
    router.post(
      '/cases',
      ...(!student ? [permission('cases:create'), permission('cases:all')] : []),
      run(async (req, res) => {
        const input = student
          ? z.object(baseCase).strict().parse(req.body)
          : z
              .object({ ...baseCase, studentId: id, reason: z.string().trim().min(3).max(2000) })
              .strict()
              .parse(req.body);
        res
          .status(201)
          .json(visibleCommand(await uc.create(input, await access(req), context(req))));
      }),
    );
    router.get(
      '/cases/:id',
      run(async (req, res) => {
        const item = await uc.get(id.parse(req.params.id), await access(req));
        await auditRead(req, item.id);
        res.json(visibleCase(item));
      }),
    );
    router.get(
      '/cases/:id/messages',
      run(async (req, res) => {
        const q = z.object(page).strict().parse(req.query);
        const result = await uc.messages(
          id.parse(req.params.id),
          await access(req),
          q.limit,
          q.cursor,
        );
        await auditRead(req, req.params.id);
        res.json(result);
      }),
    );
    if (student)
      router.post(
        '/cases/:id/close',
        run(async (req, res) => {
          const input = z
            .object({ expectedVersion: version, confirm: z.literal(true) })
            .strict()
            .parse(req.body);
          res.json(
            visibleCommand(
              await uc.studentClose(
                id.parse(req.params.id),
                input.expectedVersion,
                await access(req),
                context(req),
              ),
            ),
          );
        }),
      );
    router.post(
      '/cases/:id/messages',
      run(async (req, res) => {
        const input = student
          ? z
              .object({ body: z.string().trim().min(1).max(4000) })
              .strict()
              .parse(req.body)
          : z
              .object({
                body: z.string().trim().min(1).max(4000),
                expectedVersion: version,
                internal: z.boolean().optional(),
                requestInformation: z.boolean().optional(),
              })
              .strict()
              .parse(req.body);
        const internal = 'internal' in input && input.internal;
        if (!student && !(await allowed(req, internal ? 'cases:notes' : 'cases:reply')))
          return void res.status(403).json({ error: { code: 'SUPPORT_ACCESS_DENIED' } });
        res
          .status(201)
          .json(
            visibleCommand(
              await uc.reply(id.parse(req.params.id), input, await access(req), context(req)),
            ),
          );
      }),
    );
    router.get(
      '/cases/:id/attachments',
      run(async (req, res) => {
        if (!deps.prisma) throw Error('SUPPORT_ATTACHMENTS_NOT_READY');
        const caseId = id.parse(req.params.id);
        await uc.get(caseId, await access(req));
        await auditRead(req, caseId);
        res.json({ items: await listSupportAttachments(deps.prisma, caseId) });
      }),
    );
    router.post(
      '/cases/:id/attachments',
      express.raw({ type: () => true, limit: SUPPORT_ATTACHMENT_MAX_BYTES }),
      run(async (req, res) => {
        if (!deps.prisma) throw Error('SUPPORT_ATTACHMENTS_NOT_READY');
        const caseId = id.parse(req.params.id);
        const supportCase = await uc.get(caseId, await access(req));
        if (!student && !(await allowed(req, 'cases:reply'))) {
          return void res.status(403).json({ error: { code: 'SUPPORT_ACCESS_DENIED' } });
        }
        if (supportCase.status === 'CLOSED' || supportCase.status === 'CANCELLED') {
          return void res.status(409).json({ error: { code: 'SUPPORT_CASE_CONFLICT' } });
        }
        const rawBody = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
        const rawFilename = typeof req.query.filename === 'string' ? req.query.filename : 'attachment';
        const validated = validateAttachmentUpload(
          rawBody,
          req.header('content-type'),
          rawFilename,
        );
        const saved = await saveSupportAttachment(deps.prisma, {
          caseId: supportCase.id,
          studentId: supportCase.studentId,
          uploadedBy: req.authUserId!,
          uploaderKind: student ? 'STUDENT' : 'AGENT',
          filename: validated.filename,
          mimeType: validated.mimeType,
          byteSize: validated.byteSize,
          sha256: validated.sha256,
          contentBytes: rawBody,
        });
        if (!student) {
          await AuditHelper.recordMutation(
            deps.auditRecordRepo,
            req,
            {
              action: 'SUPPORT_ATTACHMENT_UPLOADED',
              category: 'STUDENT_SUPPORT',
              targetType: 'SUPPORT_CASE',
              targetId: supportCase.id,
              result: 'SUCCESS',
              metadata: {
                attachmentId: saved.id,
                mimeType: saved.mimeType,
                byteSize: saved.byteSize,
              },
            },
            { reliability: 'REQUIRED', principal: 'REQUIRED' },
          );
        }
        res.status(201).json({ attachment: saved });
      }),
    );
    router.get(
      '/cases/:id/attachments/:attachmentId',
      run(async (req, res) => {
        if (!deps.prisma) throw Error('SUPPORT_ATTACHMENTS_NOT_READY');
        const caseId = id.parse(req.params.id);
        const attachmentId = id.parse(req.params.attachmentId);
        await uc.get(caseId, await access(req));
        const file = await getSupportAttachment(deps.prisma, caseId, attachmentId);
        if (!file) return void res.status(404).json({ error: { code: 'SUPPORT_ATTACHMENT_NOT_FOUND' } });
        await auditRead(req, caseId);
        const asciiFallback = file.filename.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '') || 'file';
        res.setHeader('Content-Type', file.mimeType);
        res.setHeader('Content-Length', String(file.contentBytes.length));
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'private, no-store');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
        );
        res.send(file.contentBytes);
      }),
    );
    if (!student) {
      router.get(
        '/cases/:id/events',
        run(async (req, res) => {
          const q = z.object(page).strict().parse(req.query);
          const result = await uc.events(
            id.parse(req.params.id),
            await access(req),
            q.limit,
            q.cursor,
          );
          await auditRead(req, req.params.id);
          res.json(result);
        }),
      );
      router.patch(
        '/cases/:id',
        run(async (req, res) => {
          const input = z
            .object({
              expectedVersion: version,
              status: z.enum(SUPPORT_STATUSES).optional(),
              priority: z.enum(['LOW', 'NORMAL', 'HIGH', 'URGENT']).optional(),
              teamId: id.nullable().optional(),
              assigneeId: id.nullable().optional(),
              relatedCaseId: id.optional(),
              reason: z.string().trim().min(3).max(2000),
            })
            .strict()
            .parse(req.body);
          if (
            (input.status || input.priority || input.relatedCaseId) &&
            !(await allowed(req, 'cases:manage'))
          )
            return void res.status(403).json({ error: { code: 'SUPPORT_ACCESS_DENIED' } });
          if (
            (input.teamId !== undefined || input.assigneeId !== undefined) &&
            !(await allowed(req, 'cases:assign'))
          )
            return void res.status(403).json({ error: { code: 'SUPPORT_ACCESS_DENIED' } });
          if (
            ![
              input.status,
              input.priority,
              input.relatedCaseId,
              input.teamId,
              input.assigneeId,
            ].some((value) => value !== undefined)
          )
            throw Error('SUPPORT_INPUT_INVALID');
          res.json(
            await uc.change(id.parse(req.params.id), input, await access(req), context(req)),
          );
        }),
      );
    }
    router.use((error: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (error instanceof z.ZodError)
        return void res.status(400).json({ error: { code: 'SUPPORT_INPUT_INVALID' } });
      const code = error instanceof Error ? error.message.split(':')[0] : '';
      if (!code.startsWith('SUPPORT_') && !code.startsWith('STUDENT_SUPPORT_CURSOR'))
        return next(error);
      const status = code.includes('NOT_FOUND')
        ? 404
        : code.includes('CONFLICT') ||
            code.includes('FOLLOWUP_REQUIRED') ||
            code.includes('REOPEN_REQUIRED')
          ? 409
          : code.includes('NOT_READY')
            ? 503
            : code.includes('DENIED') ||
                code.includes('INELIGIBLE') ||
                code.includes('MEMBERSHIP_REQUIRED')
              ? 403
              : 400;
      res.status(status).json({ error: { code } });
    });
    return router;
  }
}
