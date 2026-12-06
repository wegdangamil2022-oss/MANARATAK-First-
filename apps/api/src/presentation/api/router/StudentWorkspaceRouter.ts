import { readCertificateArtifact } from '@manaratak/application';
import type {
  MfaUseCases,
  StudentDocumentUploadUseCases,
  StudentDocumentReviewUseCases,
  ManagedApplicationEvidenceUseCases,
} from '@manaratak/application';
import { Router, Request, Response, NextFunction } from 'express';
import { assertPasswordPolicy, type ICredentialVerifier } from '@manaratak/application';
import {
  attachV9ExtensionsOnRequestCreated,
  cancelStudentAccountDeletionRequest,
  cancelStudentEmailChange,
  confirmStudentEmailChange,
  createStudentAccountDeletionRequest,
  createStudentDataExportRequest,
  decideServiceRequestQuote,
  deleteStudentServiceDraft,
  getAccountSecurityOverview,
  getServiceRequestV9Extensions,
  getStudentDataExportDownload,
  linkCertificateAsSmartDocument,
  linkDeliverableAsSmartDocument,
  listSmartStudentDocuments,
  listStudentApplicationServiceLinks,
  listStudentDocumentSharings,
  listStudentPrivacyRequests,
  listStudentSearchHistory,
  listStudentServiceDrafts,
  PasswordHasher,
  patchStudentPrivacyConsent,
  regenerateMfaRecoveryCodes,
  replaceSmartStudentDocument,
  requestStudentEmailChange,
  revokeOtherStudentSessions,
  revokeStudentDocumentSharing,
  revokeStudentSession,
  saveStudentServiceDraft,
  searchStudentAccountUnified,
  setPasswordForGoogleOnlyAccount,
  unlinkGoogleLoginMethod,
  updateStudentPhone,
  upsertSmartStudentDocument,
  type StudentSearchScope,
} from '@manaratak/infrastructure';
import {
  appendUnifiedThreadMessage,
  confirmDeliverableReceipt,
  getServiceRequestDeliverableDownload,
  listServiceRequestDeliverables,
  listStudentNotificationsPaginated,
  markAllStudentNotificationsRead,
  requestDeliverableRevision,
} from './studentServiceBridge.js';
import { careerStudentRouter } from './CareerStudentRouter.js';
import { CareerEngagementUseCases } from '@manaratak/application';
import { z } from 'zod';
import { IPrincipalAccessValidator, ISessionManager, ITokenProvider } from '@manaratak/core';
import {
  ServiceOperationsUseCases,
  FinancePlatformUseCases,
  FinanceStudentUseCases,
  StudentWorkspaceUseCases,
  StudentApplicationTrackerUseCases,
  StudentSavedItemHydrationService,
  StudentDashboardHydrationService,
  StudentServiceRequestUseCases,
  ProcessAssetLifecycleUseCase,
  CertificateReadModelService,
} from '@manaratak/application';
import {
  AssetId,
  AssetLifecycleState,
  IAssetRecordRepository,
  ServiceRequestStatus,
  StudentSavedItemType,
} from '@manaratak/domain';
import { AuthMiddleware } from '../../middleware/AuthMiddleware.js';
import { createStudentRoleGuard } from '../../security/StudentRoleGuard.js';
import type { IRoleAssignmentRepository } from '@manaratak/domain';
import { createCanonicalIdempotencyMiddleware } from '../../middleware/CanonicalIdempotencyMiddleware.js';
import type { PrismaApiIdempotencyStore } from '@manaratak/infrastructure';

export class StudentWorkspaceRouter {
  public static create(cradle: {
    managedApplicationEvidenceUseCases?: ManagedApplicationEvidenceUseCases;
    studentDocumentUploadUseCases?: StudentDocumentUploadUseCases;
    studentDocumentReviewUseCases?: StudentDocumentReviewUseCases;
    careerEngagementUseCases: CareerEngagementUseCases;
    certificateReadModelService: CertificateReadModelService;
    studentWorkspaceUseCases: StudentWorkspaceUseCases;
    supportCaseStudentRouter?: Router;
    roleAssignmentRepository: IRoleAssignmentRepository;
    studentApplicationTrackerUseCases: StudentApplicationTrackerUseCases;
    financeStudentUseCases: FinanceStudentUseCases;
    financePlatformUseCases: FinancePlatformUseCases;
    studentSavedItemHydrationService: StudentSavedItemHydrationService;
    studentDashboardHydrationService: StudentDashboardHydrationService;
    studentServiceRequestUseCases: StudentServiceRequestUseCases;
    serviceOperationsUseCases?: ServiceOperationsUseCases;
    tokenProvider: ITokenProvider;
    sessionManager: ISessionManager;
    principalAccessValidator: IPrincipalAccessValidator;
    mfaUseCases: MfaUseCases;
    apiIdempotencyStore: PrismaApiIdempotencyStore;
    assetRecordRepository: IAssetRecordRepository & {
      queryAdmin(
        input: any,
      ): Promise<{ items: any[]; nextCursor: string | null; hasMore: boolean }>;
    };
    processAssetLifecycleUseCase: ProcessAssetLifecycleUseCase;
    credentialVerifier?: ICredentialVerifier;
    emailDeliveryGateway?: { send?(input: { to: string; subject: string; text: string; html?: string }): Promise<unknown> };
    prisma?: any;
  }): Router {
    if (!cradle.mfaUseCases) throw new Error('STUDENT_MFA_POLICY_REQUIRED');
    const router = Router();
    const {
      studentWorkspaceUseCases,
      studentApplicationTrackerUseCases,
      financeStudentUseCases,
      financePlatformUseCases,
      studentSavedItemHydrationService,
      studentDashboardHydrationService,
      studentServiceRequestUseCases,
      tokenProvider,
      sessionManager,
      principalAccessValidator,
      apiIdempotencyStore,
      assetRecordRepository,
      processAssetLifecycleUseCase,
    } = cradle;

    const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };

    const FORBIDDEN_JSON_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
    const isSafeBoundedJson = (value: unknown, depth = 0): boolean => {
      if (depth > 5) return false;
      if (value === null || typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
        return typeof value !== 'string' || value.length <= 4000;
      }
      if (Array.isArray(value)) {
        return value.length <= 50 && value.every((item) => isSafeBoundedJson(item, depth + 1));
      }
      if (typeof value === 'object') {
        const entries = Object.entries(value as Record<string, unknown>);
        if (entries.length > 30) return false;
        return entries.every(
          ([key, item]) => !FORBIDDEN_JSON_KEYS.has(key) && key.length <= 80 && isSafeBoundedJson(item, depth + 1),
        );
      }
      return false;
    };
    const boundedJsonRecord = z
      .record(z.string().max(80), z.unknown())
      .refine((value) => isSafeBoundedJson(value) && JSON.stringify(value).length <= 16_384, {
        message: 'STUDENT_JSON_PAYLOAD_INVALID',
      });
    const boundedIdParam = z.string().trim().min(1).max(160);

    const workspaceSchema = z
      .object({
        expectedVersion: z.number().int().positive(),
        displayName: z
          .string()
          .trim()
          .min(1)
          .max(120)
          .refine((value) => !/[\u0000-\u001F\u007F<>]/.test(value), {
            message: 'STUDENT_DISPLAY_NAME_INVALID',
          })
          .nullable()
          .optional(),
        preferredLanguage: z.string().trim().min(2).max(16).nullable().optional(),
        timezone: z.string().trim().min(1).max(64).nullable().optional(),
        theme: z.enum(['LIGHT', 'DARK', 'SYSTEM']).nullable().optional(),
        avatarAssetId: z
          .string()
          .trim()
          .min(1)
          .max(160)
          .refine((value) => !value.startsWith('preview-avatar-'), {
            message: 'STUDENT_AVATAR_INVALID_REFERENCE',
          })
          .nullable()
          .optional(),
        layoutPreferences: boundedJsonRecord.nullable().optional(),
        notificationMatrix: z
          .object({
            inApp: z.boolean().optional(),
            email: z.boolean().optional(),
            push: z.boolean().optional(),
            learning: z.boolean().optional(),
            certificates: z.boolean().optional(),
            scholarships: z.boolean().optional(),
            payments: z.boolean().optional(),
            messages: z.boolean().optional(),
            services: z.boolean().optional(),
            marketing: z.boolean().optional(),
          })
          .strict()
          .nullable()
          .optional(),
        accessibilityPreferences: z
          .object({
            textScale: z.enum(['SMALL', 'DEFAULT', 'LARGE']).optional(),
            reduceMotion: z.boolean().optional(),
            highContrast: z.boolean().optional(),
          })
          .strict()
          .nullable()
          .optional(),
        metadata: boundedJsonRecord.nullable().optional(),
      })
      .strict(); // privacyPreferences is intentionally rejected; use PUT /student/privacy-consent.

    const privacyConsentSchema = z
      .object({
        expectedVersion: z.number().int().positive(),
        purpose: z.string().trim().min(1).max(200),
        privacyPreferences: z
          .object({
            retainSearchHistory: z.boolean(),
            allowPersonalization: z.boolean(),
            allowProductAnalytics: z.boolean(),
            publicProfileEnabled: z.boolean(),
          })
          .strict(),
      })
      .strict();

    const savedItemSchema = z
      .object({
        entityType: z.nativeEnum(StudentSavedItemType),
        entityId: z.string().trim().min(1).max(160),
        collectionId: z.string().uuid().nullable().optional(),
        entitySlug: z.string().trim().max(160).nullable().optional(),
        displayName: z.string().trim().max(240).nullable().optional(),
        notes: z.string().trim().max(2000).nullable().optional(),
        metadata: boundedJsonRecord.nullable().optional(),
      })
      .strict();

    const applicationTrackerCreateSchema = z
      .object({
        cycleId: z.string().trim().min(1).max(160).optional(),
        scholarshipId: z.string().trim().min(1),
        scholarshipSlug: z.string().trim().min(1).nullable().optional(),
        stage: z.string().trim().min(1).max(80).optional(),
        notes: z.string().trim().max(2000).nullable().optional(),
        deadlineAt: z.coerce.date().nullable().optional(),
        checklistLabels: z.array(z.string().trim().min(1).max(240)).max(25).optional(),
      })
      .strict();
    const applicationTrackerUpdateSchema = z
      .object({
        expectedVersion: z.number().int().positive(),
        stage: z.string().trim().min(1).max(80).optional(),
        notes: z.string().trim().max(2000).nullable().optional(),
        deadlineAt: z.coerce.date().nullable().optional(),
      })
      .strict();
    const applicationChecklistUpdateSchema = z
      .object({ expectedVersion: z.number().int().positive(), completed: z.boolean() })
      .strict();
    const applicationArchiveSchema = z
      .object({ expectedVersion: z.number().int().positive() })
      .strict();

    const collectionSchema = z
      .object({
        name: z.string().trim().min(1).max(80),
        description: z.string().trim().max(240).nullable().optional(),
        color: z
          .string()
          .regex(/^#[0-9A-Fa-f]{6}$/)
          .nullable()
          .optional(),
        icon: z.string().trim().max(40).nullable().optional(),
      })
      .strict();

    router.use(
      new AuthMiddleware(tokenProvider, sessionManager, principalAccessValidator, cradle.mfaUseCases).generate(),
    );
    router.use(createStudentRoleGuard(cradle.roleAssignmentRepository));
    // Private support command receipts live in the owner store, after current role/row authorization.
    if (cradle.supportCaseStudentRouter) router.use('/support', cradle.supportCaseStudentRouter);
    router.use((_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    });
    router.use(
      createCanonicalIdempotencyMiddleware({ store: apiIdempotencyStore, requireKey: true }),
    );
    const ownStudent = (req: Request): string => {
      if (!req.authUserId) throw new Error('STUDENT_AUTHENTICATION_REQUIRED');
      return req.authUserId;
    };

    const ownStudentPath = (req: Request): string => {
      const studentReferenceId = ownStudent(req);
      if (req.params.studentReferenceId && req.params.studentReferenceId !== studentReferenceId) {
        throw new Error('STUDENT_ROUTE_OWNERSHIP_MISMATCH');
      }
      return studentReferenceId;
    };
    const assetDeliveryGrantSchema = z
      .object({
        expiresInSeconds: z.number().int().min(30).max(600).optional(),
      })
      .strict();

    const paymentAttemptSchema = z
      .object({
        amount: z.object({
          amountMinorUnits: z.string().regex(/^\d+$/),
          currencyCode: z.string().regex(/^[A-Z]{3}$/),
          scale: z.number().int().min(0).max(6),
        }),
        paymentMethodToken: z.string().trim().min(1).max(512),
        gatewayProvider: z.string().trim().min(1).max(80),
      })
      .strict();

    router.post(
      '/document-uploads',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.studentDocumentUploadUseCases)
          return void res.status(503).json({ error: 'DOCUMENT_UPLOAD_UNAVAILABLE' });
        const body = z
          .object({
            originalFilename: z.string().trim().min(1).max(240),
            mimeType: z.enum(['application/pdf', 'image/jpeg', 'image/png', 'image/webp']),
            byteSize: z
              .number()
              .int()
              .positive()
              .max(10 * 1024 * 1024),
            consent: z.literal(true),
            purpose: z.enum(['DOCUMENT', 'AVATAR']).optional(),
          })
          .strict()
          .parse(req.body);
        res.setHeader('Cache-Control', 'no-store');
        res.status(201).json({
          data: await cradle.studentDocumentUploadUseCases.allocate(ownStudent(req), body),
        });
      }),
    );
    router.post(
      '/document-uploads/:assetId/complete',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.studentDocumentUploadUseCases)
          return void res.status(503).json({ error: 'DOCUMENT_UPLOAD_UNAVAILABLE' });
        z.object({})
          .strict()
          .parse(req.body ?? {});
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          data: await cradle.studentDocumentUploadUseCases.complete(
            ownStudent(req),
            z.string().uuid().parse(req.params.assetId),
          ),
        });
      }),
    );
    router.put(
      '/application-trackers/:trackerId/documents/:requirementId/review-consent',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.studentDocumentReviewUseCases)
          return void res.status(503).json({ error: 'DOCUMENT_REVIEW_UNAVAILABLE' });
        const body = z
          .object({ expectedVersion: z.number().int().positive(), granted: z.boolean() })
          .strict()
          .parse(req.body);
        res.setHeader('Cache-Control', 'no-store');
        await cradle.studentDocumentReviewUseCases.consent(
          ownStudent(req),
          req.params.trackerId,
          req.params.requirementId,
          body.expectedVersion,
          body.granted,
        );
        res.status(204).send();
      }),
    );
    router.get(
      '/assets',
      asyncHandler(async (req: Request, res: Response) => {
        const ownerId = ownStudent(req);
        const query = z
          .object({
            limit: z.coerce.number().int().min(1).max(100).default(50),
            mimeTypePrefix: z.enum(['image/', 'application/pdf']).default('image/'),
            cursor: z.string().trim().min(1).max(256).optional(),
          })
          .strict()
          .parse(req.query);
        const result = await assetRecordRepository.queryAdmin({
          lifecycleState: AssetLifecycleState.ACTIVE,
          ownerType: 'STUDENT',
          privateOwnerScope: true,
          ownerId,
          mimeTypePrefix: query.mimeTypePrefix,
          limit: query.limit,
          cursor: query.cursor,
        });
        res.json(result);
      }),
    );
    router.get(
      '/certificates',
      asyncHandler(async (req: Request, res: Response) => {
        const { cursor } = z
          .object({ cursor: z.string().uuid().optional() })
          .strict()
          .parse(req.query);
        const data = await cradle.certificateReadModelService.listForStudent(
          ownStudent(req),
          cursor,
        );
        res.json({
          data,
          nextCursor: data.length === 50 ? data[data.length - 1].certificateId : null,
        });
      }),
    );
    router.get(
      '/certificates/:certificateId/artifacts/:kind/content',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        const ownerId = ownStudent(req),
          kind = z.enum(['pdf', 'preview']).parse(req.params.kind);
        const content = await readCertificateArtifact(
          kind,
          () =>
            cradle.certificateReadModelService.deliveryArtifact(
              req.params.certificateId,
              kind,
              ownerId,
            ),
          processAssetLifecycleUseCase,
        );
        res.setHeader('Content-Type', content.mimeType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader(
          'Content-Disposition',
          kind === 'pdf' ? 'attachment; filename="certificate.pdf"' : 'inline; filename="preview"',
        );
        res.send(Buffer.from(content.bytes));
      }),
    );
    router.post(
      '/certificates/:certificateId/artifacts/:kind/delivery-grant',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        const kind = z.enum(['pdf', 'preview']).parse(req.params.kind);
        await cradle.certificateReadModelService.deliveryArtifact(
          req.params.certificateId,
          kind,
          ownStudent(req),
        );
        res.status(410).json({ error: 'CERTIFICATE_AUTHENTICATED_DELIVERY_REQUIRED' });
      }),
    );

    router.post(
      '/assets/:assetId/delivery-grant',
      asyncHandler(async (req: Request, res: Response) => {
        const ownerId = ownStudent(req);
        const asset = await assetRecordRepository.findById(new AssetId(req.params.assetId));
        if (!asset) return void res.status(404).json({ error: 'ASSET_NOT_FOUND' });
        if (asset.owner.ownerType !== 'STUDENT' || asset.owner.ownerId !== ownerId) {
          return void res.status(404).json({ error: 'ASSET_NOT_FOUND' });
        }
        const { expiresInSeconds } = assetDeliveryGrantSchema.parse(req.body ?? {});
        res.json(
          await processAssetLifecycleUseCase.requestDeliveryGrant({
            assetId: req.params.assetId,
            expiresInSeconds: expiresInSeconds ?? 300,
          }),
        );
      }),
    );

    router.get(
      '/workspace',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await studentWorkspaceUseCases.getWorkspace(ownStudent(req)));
      }),
    );
    router.put(
      '/workspace',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(
          await studentWorkspaceUseCases.upsertWorkspace({
            studentReferenceId: ownStudent(req),
            ...workspaceSchema.parse(req.body),
          }),
        );
      }),
    );
    router.patch(
      '/workspace',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(
          await studentWorkspaceUseCases.upsertWorkspace({
            studentReferenceId: ownStudent(req),
            ...workspaceSchema.parse(req.body),
          }),
        );
      }),
    );
    router.put(
      '/privacy-consent',
      asyncHandler(async (req: Request, res: Response) => {
        const studentReferenceId = ownStudent(req);
        const body = privacyConsentSchema.parse(req.body);
        res.json(
          await studentWorkspaceUseCases.updatePrivacyConsent({
            studentReferenceId,
            actorId: studentReferenceId,
            actorType: 'USER',
            source: 'student-workspace-api',
            ...body,
          }),
        );
      }),
    );
    router.patch(
      '/privacy-consent',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const studentId = ownStudent(req);
        const body = z
          .object({
            expectedVersion: z.number().int().positive(),
            purpose: z.string().trim().min(1).max(200),
            privacyPreferences: z
              .object({
                retainSearchHistory: z.boolean().optional(),
                allowPersonalization: z.boolean().optional(),
                allowProductAnalytics: z.boolean().optional(),
                publicProfileEnabled: z.boolean().optional(),
              })
              .strict(),
          })
          .strict()
          .parse(req.body);
        res.json(
          await patchStudentPrivacyConsent(cradle.prisma, {
            studentId,
            expectedVersion: body.expectedVersion,
            purpose: body.purpose,
            partial: body.privacyPreferences,
          }),
        );
      }),
    );

    // --- V9 Clause 38-39: Account, Identity, Security, Sessions & MFA Recovery ---
    router.get(
      '/account/security',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        res.json({
          data: await getAccountSecurityOverview(cradle.prisma, ownStudent(req), req.authSessionId),
        });
      }),
    );
    router.put(
      '/account/phone',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({ primaryPhone: z.string().trim().max(32).nullable() })
          .strict()
          .parse(req.body);
        res.json({
          data: await updateStudentPhone(cradle.prisma, ownStudent(req), body.primaryPhone),
        });
      }),
    );
    router.post(
      '/account/email-change/request',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const studentId = ownStudent(req);
        const body = z
          .object({
            newEmail: z.string().trim().email().max(255),
            currentPassword: z.string().min(1).max(128).optional(),
          })
          .strict()
          .parse(req.body);
        const overview = await getAccountSecurityOverview(cradle.prisma, studentId, req.authSessionId);
        if (overview.loginMethods.hasPassword) {
          if (!body.currentPassword || !cradle.credentialVerifier) {
            return void res.status(400).json({ error: 'CURRENT_PASSWORD_REQUIRED' });
          }
          const ok = await cradle.credentialVerifier.verify(studentId, body.currentPassword);
          if (!ok) return void res.status(403).json({ error: 'CURRENT_PASSWORD_INVALID' });
        }
        const created = await requestStudentEmailChange(cradle.prisma, {
          studentId,
          newEmail: body.newEmail,
        });
        let emailDispatched = false;
        if (cradle.emailDeliveryGateway?.send) {
          try {
            await cradle.emailDeliveryGateway.send({
              to: created.pendingEmail,
              subject: 'تأكيد تغيير البريد الإلكتروني في منارتك',
              text: `رمز تأكيد تغيير بريدك الإلكتروني هو: ${created.verificationCode}\nصالح لمدة 24 ساعة.`,
            });
            emailDispatched = true;
          } catch {
            emailDispatched = false;
          }
        }
        res.status(201).json({
          data: {
            requestId: created.requestId,
            pendingEmail: created.pendingEmail,
            expiresAt: created.expiresAt,
            emailDispatched,
            ...(process.env.NODE_ENV !== 'production' ? { devVerificationCode: created.verificationCode } : {}),
          },
        });
      }),
    );
    router.post(
      '/account/email-change/confirm',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({ code: z.string().trim().regex(/^\d{6}$/) })
          .strict()
          .parse(req.body);
        res.json({
          data: await confirmStudentEmailChange(cradle.prisma, {
            studentId: ownStudent(req),
            code: body.code,
          }),
        });
      }),
    );
    router.post(
      '/account/email-change/cancel',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        z.object({}).strict().parse(req.body ?? {});
        res.json({ data: await cancelStudentEmailChange(cradle.prisma, ownStudent(req)) });
      }),
    );
    router.post(
      '/account/password/set',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({ newPassword: z.string().min(8).max(128) })
          .strict()
          .parse(req.body);
        assertPasswordPolicy(body.newPassword);
        const passwordHash = await PasswordHasher.hash(body.newPassword);
        res.status(201).json({
          data: await setPasswordForGoogleOnlyAccount(cradle.prisma, {
            studentId: ownStudent(req),
            passwordHash,
          }),
        });
      }),
    );
    router.delete(
      '/account/login-methods/google',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const studentId = ownStudent(req);
        const body = z
          .object({ currentPassword: z.string().min(1).max(128) })
          .strict()
          .parse(req.body);
        if (!cradle.credentialVerifier || !(await cradle.credentialVerifier.verify(studentId, body.currentPassword))) {
          return void res.status(403).json({ error: 'CURRENT_PASSWORD_INVALID' });
        }
        res.json({ data: await unlinkGoogleLoginMethod(cradle.prisma, studentId) });
      }),
    );
    router.delete(
      '/account/sessions/:sessionId',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        res.json({
          data: await revokeStudentSession(
            cradle.prisma,
            ownStudent(req),
            boundedIdParam.parse(req.params.sessionId),
          ),
        });
      }),
    );
    router.post(
      '/account/sessions/revoke-others',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        z.object({}).strict().parse(req.body ?? {});
        res.json({
          data: await revokeOtherStudentSessions(cradle.prisma, ownStudent(req), req.authSessionId),
        });
      }),
    );
    router.post(
      '/account/mfa/recovery-codes',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const studentId = ownStudent(req);
        const body = z
          .object({ currentPassword: z.string().min(1).max(128).optional() })
          .strict()
          .parse(req.body ?? {});
        const overview = await getAccountSecurityOverview(cradle.prisma, studentId, req.authSessionId);
        if (!overview.mfa.enabled) return void res.status(400).json({ error: 'MFA_NOT_ENABLED' });
        if (overview.loginMethods.hasPassword) {
          if (!body.currentPassword || !cradle.credentialVerifier || !(await cradle.credentialVerifier.verify(studentId, body.currentPassword))) {
            return void res.status(403).json({ error: 'CURRENT_PASSWORD_INVALID' });
          }
        }
        res.status(201).json({ data: await regenerateMfaRecoveryCodes(cradle.prisma, studentId) });
      }),
    );

    // --- V9 Clause 42: Privacy Document Sharing, Data Export & Account Deletion ---
    router.get(
      '/privacy/document-sharings',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        res.json({ data: await listStudentDocumentSharings(cradle.prisma, ownStudent(req)) });
      }),
    );
    router.post(
      '/privacy/document-sharings/:shareId/revoke',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({ shareKind: z.enum(['DOCUMENT_USAGE', 'APPLICATION_BINDING']) })
          .strict()
          .parse(req.body);
        res.json({
          data: await revokeStudentDocumentSharing(
            cradle.prisma,
            ownStudent(req),
            boundedIdParam.parse(req.params.shareId),
            body.shareKind,
          ),
        });
      }),
    );
    router.get(
      '/privacy/requests',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        res.json({ data: await listStudentPrivacyRequests(cradle.prisma, ownStudent(req)) });
      }),
    );
    router.post(
      '/privacy/data-export',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const studentId = ownStudent(req);
        const body = z
          .object({
            confirm: z.literal(true),
            currentPassword: z.string().min(1).max(128).optional(),
          })
          .strict()
          .parse(req.body);
        const overview = await getAccountSecurityOverview(cradle.prisma, studentId, req.authSessionId);
        if (overview.loginMethods.hasPassword) {
          if (!body.currentPassword || !cradle.credentialVerifier) {
            return void res.status(400).json({ error: 'CURRENT_PASSWORD_REQUIRED' });
          }
          const ok = await cradle.credentialVerifier.verify(studentId, body.currentPassword);
          if (!ok) return void res.status(403).json({ error: 'CURRENT_PASSWORD_INVALID' });
        }
        res.status(201).json({ data: await createStudentDataExportRequest(cradle.prisma, studentId) });
      }),
    );
    router.get(
      '/privacy/data-export/:requestId/download',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const payload = await getStudentDataExportDownload(
          cradle.prisma,
          ownStudent(req),
          boundedIdParam.parse(req.params.requestId),
        );
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Disposition', 'attachment; filename="manaratak-my-data-export.json"');
        res.send(JSON.stringify(payload, null, 2));
      }),
    );
    router.post(
      '/privacy/account-deletion',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const studentId = ownStudent(req);
        const body = z
          .object({
            policyAcknowledged: z.literal(true),
            reason: z.string().trim().max(1000).optional(),
            currentPassword: z.string().min(1).max(128).optional(),
          })
          .strict()
          .parse(req.body);
        const overview = await getAccountSecurityOverview(cradle.prisma, studentId, req.authSessionId);
        if (overview.loginMethods.hasPassword) {
          if (!body.currentPassword || !cradle.credentialVerifier) {
            return void res.status(400).json({ error: 'CURRENT_PASSWORD_REQUIRED' });
          }
          const ok = await cradle.credentialVerifier.verify(studentId, body.currentPassword);
          if (!ok) return void res.status(403).json({ error: 'CURRENT_PASSWORD_INVALID' });
        }
        res.status(201).json({
          data: await createStudentAccountDeletionRequest(cradle.prisma, {
            studentId,
            reason: body.reason,
            policyAcknowledged: body.policyAcknowledged,
          }),
        });
      }),
    );
    router.post(
      '/privacy/account-deletion/:requestId/cancel',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        z.object({}).strict().parse(req.body ?? {});
        res.json({
          data: await cancelStudentAccountDeletionRequest(
            cradle.prisma,
            ownStudent(req),
            boundedIdParam.parse(req.params.requestId),
          ),
        });
      }),
    );

    // --- V9 Clause 52: Server-Side Unified Student Search & Search History ---
    router.get(
      '/search-history',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) return void res.json({ data: [] });
        res.json({ data: await listStudentSearchHistory(cradle.prisma, ownStudent(req)) });
      }),
    );
    router.get(
      '/search',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const query = z
          .object({
            q: z.string().trim().max(160).default(''),
            scopes: z.string().trim().max(200).optional(),
            page: z.coerce.number().int().min(1).default(1),
            pageSize: z.coerce.number().int().min(5).max(50).default(20),
          })
          .parse(req.query);
        const allowedScopes = new Set<StudentSearchScope>([
          'scholarships',
          'applications',
          'documents',
          'requests',
          'invoices',
          'courses',
          'certificates',
          'saved',
          'messages',
        ]);
        const scopes = query.scopes
          ? (query.scopes
              .split(',')
              .map((s) => s.trim())
              .filter((s): s is StudentSearchScope => allowedScopes.has(s as StudentSearchScope)))
          : undefined;
        res.json(
          await searchStudentAccountUnified(cradle.prisma, ownStudent(req), {
            q: query.q,
            scopes,
            page: query.page,
            pageSize: query.pageSize,
          }),
        );
      }),
    );

    // --- V9 Clause 51: Smart Documents Center ---
    router.get(
      '/documents',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        res.json({ data: await listSmartStudentDocuments(cradle.prisma, ownStudent(req)) });
      }),
    );
    router.post(
      '/documents',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({
            assetId: z.string().trim().min(1).max(160),
            documentType: z.string().trim().min(1).max(60),
            title: z.string().trim().min(1).max(200),
            relationType: z.enum(['ORIGINAL', 'TRANSLATED', 'CERTIFIED']).optional(),
            relatedDocumentId: z.string().trim().max(160).nullable().optional(),
            language: z.string().trim().max(32).nullable().optional(),
            issuingAuthority: z.string().trim().max(160).nullable().optional(),
            issuedAt: z.coerce.date().nullable().optional(),
            expiresAt: z.coerce.date().nullable().optional(),
          })
          .strict()
          .parse(req.body);
        res.status(201).json({ data: await upsertSmartStudentDocument(cradle.prisma, ownStudent(req), body) });
      }),
    );
    router.patch(
      '/documents/:documentId',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({
            documentType: z.string().trim().min(1).max(60),
            title: z.string().trim().min(1).max(200),
            relationType: z.enum(['ORIGINAL', 'TRANSLATED', 'CERTIFIED']).optional(),
            relatedDocumentId: z.string().trim().max(160).nullable().optional(),
            language: z.string().trim().max(32).nullable().optional(),
            issuingAuthority: z.string().trim().max(160).nullable().optional(),
            issuedAt: z.coerce.date().nullable().optional(),
            expiresAt: z.coerce.date().nullable().optional(),
          })
          .strict()
          .parse(req.body);
        res.json({
          data: await upsertSmartStudentDocument(cradle.prisma, ownStudent(req), {
            id: boundedIdParam.parse(req.params.documentId),
            ...body,
          }),
        });
      }),
    );
    router.post(
      '/documents/:documentId/replace',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({
            newAssetId: z.string().trim().min(1).max(160),
            title: z.string().trim().min(1).max(200).optional(),
            expiresAt: z.coerce.date().nullable().optional(),
            language: z.string().trim().max(32).nullable().optional(),
            issuingAuthority: z.string().trim().max(160).nullable().optional(),
          })
          .strict()
          .parse(req.body);
        res.status(201).json({
          data: await replaceSmartStudentDocument(
            cradle.prisma,
            ownStudent(req),
            boundedIdParam.parse(req.params.documentId),
            body,
          ),
        });
      }),
    );
    router.post(
      '/documents/from-certificate',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z.object({ certificateId: z.string().trim().min(1).max(160) }).strict().parse(req.body);
        res.status(201).json({
          data: await linkCertificateAsSmartDocument(cradle.prisma, ownStudent(req), body.certificateId),
        });
      }),
    );
    router.post(
      '/documents/from-deliverable',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({
            requestId: z.string().trim().min(1).max(160),
            deliverableId: z.string().trim().min(1).max(160),
            documentType: z.string().trim().min(1).max(60).optional(),
          })
          .strict()
          .parse(req.body);
        res.status(201).json({
          data: await linkDeliverableAsSmartDocument(
            cradle.prisma,
            ownStudent(req),
            body.requestId,
            body.deliverableId,
            body.documentType,
          ),
        });
      }),
    );

    // --- V9 Clauses 4 & 9: Student Application <-> Managed Service Links ---
    router.get(
      '/application-links',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) return void res.json({ data: [] });
        res.json({ data: await listStudentApplicationServiceLinks(cradle.prisma, ownStudent(req)) });
      }),
    );

    // --- V9 Clause 7.1: Resumable Service Request Drafts ---
    router.get(
      '/services/drafts',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) return void res.json({ data: [] });
        res.json({ data: await listStudentServiceDrafts(cradle.prisma, ownStudent(req)) });
      }),
    );
    router.post(
      '/services/drafts',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({
            id: z.string().trim().max(160).optional(),
            serviceKey: z.string().trim().max(160).nullable().optional(),
            sourceType: z.string().trim().max(60).nullable().optional(),
            sourceId: z.string().trim().max(160).nullable().optional(),
            step: z.number().int().min(1).max(4).default(1),
            payload: boundedJsonRecord,
          })
          .strict()
          .parse(req.body);
        res.status(201).json({ data: await saveStudentServiceDraft(cradle.prisma, ownStudent(req), body) });
      }),
    );
    router.delete(
      '/services/drafts/:draftId',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        res.json(
          await deleteStudentServiceDraft(
            cradle.prisma,
            ownStudent(req),
            boundedIdParam.parse(req.params.draftId),
          ),
        );
      }),
    );
    router.get(
      '/dashboard',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await studentDashboardHydrationService.getDashboard(ownStudent(req)));
      }),
    );
    router.get(
      '/notifications',
      asyncHandler(async (req: Request, res: Response) => {
        const studentId = ownStudent(req);
        const query = z
          .object({
            filter: z.enum(['ALL', 'UNREAD', 'READ']).default('ALL'),
            limit: z.coerce.number().int().min(1).max(100).default(50),
          })
          .parse(req.query);
        if (cradle.prisma) {
          res.json(await listStudentNotificationsPaginated(cradle.prisma, studentId, query));
          return;
        }
        const dashboard = await studentDashboardHydrationService.getDashboard(studentId);
        const raw = (dashboard as any)?.notifications ?? [];
        res.json({ data: raw, unreadCount: raw.filter((n: any) => !n.readAt).length });
      }),
    );
    router.post(
      '/notifications/read-all',
      asyncHandler(async (req: Request, res: Response) => {
        z.object({})
          .strict()
          .parse(req.body ?? {});
        const studentId = ownStudent(req);
        if (cradle.prisma) {
          res.json(await markAllStudentNotificationsRead(cradle.prisma, studentId));
          return;
        }
        res.json({ updatedCount: 0, unreadNotifications: 0 });
      }),
    );
    router.post(
      '/notifications/:notificationId/read',
      asyncHandler(async (req: Request, res: Response) => {
        z.object({})
          .strict()
          .parse(req.body ?? {});
        const notificationId = z.string().trim().min(1).max(200).parse(req.params.notificationId);
        await studentWorkspaceUseCases.markNotificationRead(ownStudent(req), notificationId);
        res.json({ success: true });
      }),
    );
    router.get(
      '/collections',
      asyncHandler(async (req: Request, res: Response) => {
        res.json({ data: await studentWorkspaceUseCases.listCollections(ownStudent(req)) });
      }),
    );
    router.post(
      '/collections',
      asyncHandler(async (req: Request, res: Response) => {
        res.status(201).json(
          await studentWorkspaceUseCases.createCollection({
            studentReferenceId: ownStudent(req),
            ...collectionSchema.parse(req.body),
          }),
        );
      }),
    );
    router.patch(
      '/collections/:collectionId',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(
          await studentWorkspaceUseCases.updateCollection(
            ownStudent(req),
            req.params.collectionId,
            collectionSchema.partial().parse(req.body),
          ),
        );
      }),
    );
    router.delete(
      '/collections/:collectionId',
      asyncHandler(async (req: Request, res: Response) => {
        await studentWorkspaceUseCases.deleteCollection(ownStudent(req), req.params.collectionId);
        res.status(204).send();
      }),
    );
    router.post(
      '/saved-items/:itemId/move',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z.object({ collectionId: z.string().uuid().nullable() }).strict().parse(req.body);
        res.json(
          await studentWorkspaceUseCases.moveSavedItem(
            ownStudent(req),
            boundedIdParam.parse(req.params.itemId),
            body.collectionId,
          ),
        );
      }),
    );
    router.get(
      '/recently-viewed',
      asyncHandler(async (req: Request, res: Response) => {
        res.json({ data: await studentWorkspaceUseCases.listRecentlyViewed(ownStudent(req)) });
      }),
    );
    router.post(
      '/recently-viewed',
      asyncHandler(async (req: Request, res: Response) => {
        const body = savedItemSchema
          .pick({ entityType: true, entityId: true, entitySlug: true })
          .strict()
          .parse(req.body);
        res.status(201).json(
          await studentWorkspaceUseCases.recordRecentlyViewed({
            studentReferenceId: ownStudent(req),
            ...body,
          }),
        );
      }),
    );
    router.delete(
      '/recently-viewed',
      asyncHandler(async (req: Request, res: Response) => {
        await studentWorkspaceUseCases.clearRecentlyViewed(ownStudent(req));
        res.status(204).send();
      }),
    );
    router.get(
      '/snapshots',
      asyncHandler(async (req: Request, res: Response) => {
        res.json({ data: await studentWorkspaceUseCases.listSnapshots(ownStudent(req)) });
      }),
    );
    router.post(
      '/snapshots',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z.object({ label: z.string().trim().max(80).nullable().optional() }).strict().parse(req.body ?? {});
        res
          .status(201)
          .json(await studentWorkspaceUseCases.createSnapshot(ownStudent(req), body.label));
      }),
    );
    router.post(
      '/snapshots/:snapshotId/restore',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z.object({ expectedVersion: z.number().int().positive() }).strict().parse(req.body);
        res.json(
          await studentWorkspaceUseCases.restoreSnapshot(
            ownStudent(req),
            boundedIdParam.parse(req.params.snapshotId),
            body.expectedVersion,
          ),
        );
      }),
    );
    router.post(
      '/dashboard/layout/reset',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z.object({ expectedVersion: z.number().int().positive() }).strict().parse(req.body);
        res.json(await studentWorkspaceUseCases.resetLayout(ownStudent(req), body.expectedVersion));
      }),
    );
    router.delete(
      '/search-history',
      asyncHandler(async (req: Request, res: Response) => {
        await studentWorkspaceUseCases.clearSearchHistory(ownStudent(req));
        res.status(204).send();
      }),
    );

    router.get(
      '/saved-items/:savedReference/private-result',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          data: await studentWorkspaceUseCases.readPrivateToolResult(
            ownStudent(req),
            z.string().uuid().parse(req.params.savedReference),
          ),
        });
      }),
    );
    router.get(
      '/saved-items/hydrated',
      asyncHandler(async (req: Request, res: Response) => {
        res.json({ data: await studentSavedItemHydrationService.listHydrated(ownStudent(req)) });
      }),
    );
    router.post(
      '/saved-items',
      asyncHandler(async (req: Request, res: Response) => {
        const body = savedItemSchema.parse(req.body);
        const saved = await studentWorkspaceUseCases.saveItem({
          studentReferenceId: ownStudent(req),
          ...body,
        });
        res.status(201).json(saved);
      }),
    );
    router.delete(
      '/saved-items/:entityType/:entityId',
      asyncHandler(async (req: Request, res: Response) => {
        const entityType = z.nativeEnum(StudentSavedItemType).parse(req.params.entityType);
        await studentWorkspaceUseCases.removeSavedItem(
          ownStudent(req),
          entityType,
          req.params.entityId,
        );
        res.status(204).send();
      }),
    );
    router.get(
      '/application-trackers',
      asyncHandler(async (req: Request, res: Response) => {
        res.json({ data: await studentApplicationTrackerUseCases.list(ownStudent(req)) });
      }),
    );
    router.post(
      '/application-trackers',
      asyncHandler(async (req: Request, res: Response) => {
        const body = applicationTrackerCreateSchema.parse(req.body);
        res.status(201).json(
          await studentApplicationTrackerUseCases.create({
            studentReferenceId: ownStudent(req),
            ...body,
          }),
        );
      }),
    );
    router.get(
      '/scholarships/:scholarshipId/application-cycles',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          data: await studentApplicationTrackerUseCases.cycles(req.params.scholarshipId),
        });
      }),
    );
    router.get(
      '/application-trackers/:trackerId/documents',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        res.json({
          data: await studentApplicationTrackerUseCases.documentReadiness(
            ownStudent(req),
            req.params.trackerId,
          ),
        });
      }),
    );
    router.delete(
      '/application-trackers/:trackerId/documents/:requirementId',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z
          .object({ expectedVersion: z.number().int().positive() })
          .strict()
          .parse(req.body);
        await studentApplicationTrackerUseCases.unbindDocument(
          ownStudent(req),
          req.params.trackerId,
          req.params.requirementId,
          body.expectedVersion,
        );
        res.setHeader('Cache-Control', 'no-store');
        res.status(204).end();
      }),
    );
    router.post(
      '/application-trackers/:trackerId/documents',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z
          .object({
            requirementId: z.string().trim().min(1).max(160),
            assetId: z.string().trim().min(1).max(160),
            expectedVersion: z.number().int().positive(),
            consent: z.literal(true),
            expiresAt: z.coerce.date().nullable().optional(),
          })
          .strict()
          .parse(req.body);
        res.setHeader('Cache-Control', 'no-store');
        res.status(201).json({
          data: await studentApplicationTrackerUseCases.bindDocument(
            ownStudent(req),
            req.params.trackerId,
            body,
          ),
        });
      }),
    );
    router.patch(
      '/application-trackers/:trackerId',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(
          await studentApplicationTrackerUseCases.update(
            ownStudent(req),
            req.params.trackerId,
            applicationTrackerUpdateSchema.parse(req.body),
          ),
        );
      }),
    );
    router.patch(
      '/application-trackers/:trackerId/checklist/:itemId',
      asyncHandler(async (req: Request, res: Response) => {
        const body = applicationChecklistUpdateSchema.parse(req.body);
        res.json(
          await studentApplicationTrackerUseCases.setChecklistItem(
            ownStudent(req),
            req.params.trackerId,
            req.params.itemId,
            body.completed,
            body.expectedVersion,
          ),
        );
      }),
    );
    router.post(
      '/application-trackers/:trackerId/archive',
      asyncHandler(async (req: Request, res: Response) => {
        const body = applicationArchiveSchema.parse(req.body);
        res.json(
          await studentApplicationTrackerUseCases.archive(
            ownStudent(req),
            req.params.trackerId,
            body.expectedVersion,
          ),
        );
      }),
    );
    router.delete(
      '/application-trackers/:trackerId',
      asyncHandler(async (req: Request, res: Response) => {
        await studentApplicationTrackerUseCases.remove(ownStudent(req), req.params.trackerId);
        res.status(204).send();
      }),
    );

    router.get(
      '/services/requests',
      asyncHandler(async (req: Request, res: Response) => {
        const query = z
          .object({
            status: z.nativeEnum(ServiceRequestStatus).optional(),
            page: z.coerce.number().int().positive().optional(),
            pageSize: z.coerce.number().int().positive().max(100).optional(),
          })
          .parse(req.query);
        res.json(await studentServiceRequestUseCases.listMyRequests(ownStudent(req), query));
      }),
    );
    router.post(
      '/direct-applications',
      asyncHandler(async (req: Request, res: Response) => {
        const { opportunityId, acknowledgement } = z
          .object({
            opportunityId: z.string().trim().min(1).max(240),
            acknowledgement: z.literal(true),
          })
          .strict()
          .parse(req.body);
        if (!cradle.managedApplicationEvidenceUseCases)
          return res.status(503).json({ error: 'APPLICATION_SOURCE_UNAVAILABLE' });
        await cradle.managedApplicationEvidenceUseCases.selfReport(
          ownStudent(req),
          opportunityId,
          String(req.get('idempotency-key')),
        );
        res
          .status(201)
          .json({ recorded: acknowledgement, verification: 'STUDENT_SELF_REPORTED_UNVERIFIED' });
      }),
    );
    router.post(
      '/services/requests',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z
          .object({
            serviceId: z.string().min(1),
            serviceTitle: z.string().trim().min(1).max(200).optional(),
            applicationOpportunityId: z.string().trim().min(1).max(240).optional(),
            relatedOpportunityId: z.string().trim().min(1).max(240).optional(),
            cycleId: z.string().trim().min(1).max(160).optional(),
            opportunityKind: z
              .enum(['SCHOLARSHIP', 'UNIVERSITY_ADMISSION', 'EXCHANGE', 'FELLOWSHIP'])
              .optional(),
            consent: z.literal(true),
            requestParameters: z.record(z.string(), z.unknown()).optional(),
            wizardMetadata: z
              .object({
                serviceCode: z.string().trim().max(80).optional(),
                sector: z.string().trim().max(40).optional(),
                sourceTitle: z.string().trim().max(240).optional(),
                sourceSlug: z.string().trim().max(240).optional(),
                targetDestination: z.string().trim().max(240).optional(),
                phoneContact: z.string().trim().max(40).optional(),
                notes: z.string().trim().max(2000).optional(),
              })
              .strict()
              .optional(),
            addOnServices: z
              .array(
                z.object({
                  serviceId: z.string().trim().min(1).max(160),
                  serviceTitle: z.string().trim().min(1).max(200),
                  requirementKey: z.string().trim().max(120).optional(),
                  manaratakFeeMinor: z.number().int().min(0).optional(),
                  externalFeeMinor: z.number().int().min(0).optional(),
                  currencyCode: z.string().trim().length(3).optional(),
                  pricingMode: z.enum(['FREE', 'FIXED', 'QUOTE_REQUIRED']).optional(),
                }),
              )
              .max(15)
              .optional(),
            requirements: z
              .array(
                z.object({
                  key: z.string().trim().min(1).max(120),
                  label: z.string().trim().min(1).max(240),
                  source: z.enum(['OFFICIAL_SOURCE', 'SERVICE']).optional(),
                  required: z.boolean().optional(),
                  documentId: z.string().trim().max(160).nullable().optional(),
                  assetId: z.string().trim().max(160).nullable().optional(),
                }),
              )
              .max(40)
              .optional(),
            linkedAssetIds: z.array(z.string().trim().min(1).max(160)).max(25).optional(),
            draftId: z.string().trim().min(1).max(160).optional(),
          })
          .strict()
          .parse(req.body);
        const studentId = ownStudent(req);
        const created = await studentServiceRequestUseCases.createRequest({
          studentReferenceId: studentId,
          idempotencyKey: String(req.headers['idempotency-key'] ?? ''),
          serviceId: body.serviceId,
          applicationOpportunityId: body.applicationOpportunityId,
          consent: body.consent,
          requestParameters: body.requestParameters,
        });
        let receiptMessageSent = false;
        let receiptMessageError: string | null = null;
        let v9ExtensionsAttached = true;
        let v9ExtensionsError: string | null = null;
        let draftDeleted = false;
        let v9Extensions: {
          subItems: unknown[];
          applicationLink: unknown;
          requirementReviews: unknown[];
        } | null = null;

        if (cradle.prisma && created?.id) {
          const svcTitle =
            body.serviceTitle?.trim() ||
            (typeof body.requestParameters?.serviceTitle === 'string' &&
            body.requestParameters.serviceTitle.trim()
              ? body.requestParameters.serviceTitle.trim().slice(0, 180)
              : created.serviceId);
          const linkOpportunityId =
            body.applicationOpportunityId ?? body.relatedOpportunityId ?? null;
          try {
            v9Extensions = await attachV9ExtensionsOnRequestCreated(cradle.prisma, {
              requestId: created.id,
              requestPublicId: created.publicId,
              studentId,
              serviceId: created.serviceId,
              serviceTitle: svcTitle,
              applicationOpportunityId: linkOpportunityId,
              cycleId: body.cycleId ?? null,
              opportunityKind: body.opportunityKind,
              opportunityTitle: body.wizardMetadata?.sourceTitle ?? null,
              addOnServices: body.addOnServices,
              requirements: body.requirements,
              linkedAssetIds: body.linkedAssetIds,
            });
            v9ExtensionsAttached = true;
          } catch (err) {
            v9ExtensionsAttached = false;
            v9ExtensionsError =
              err instanceof Error ? err.message : 'V9_EXTENSIONS_ATTACH_FAILED';
          }

          const receiptLines = [
            `تم استلام طلبك «${svcTitle}» برقم مرجعي ${created.publicId}. سيقوم فريق منارتك بمراجعته والتواصل معك هنا.`,
          ];
          if (body.wizardMetadata?.sourceTitle) {
            receiptLines.push(`الفرصة / المصدر: ${body.wizardMetadata.sourceTitle}`);
          }
          if (body.wizardMetadata?.targetDestination) {
            receiptLines.push(`الوجهة المستهدفة: ${body.wizardMetadata.targetDestination}`);
          }
          if (body.wizardMetadata?.phoneContact) {
            receiptLines.push(`هاتف التواصل: ${body.wizardMetadata.phoneContact}`);
          }
          if (body.wizardMetadata?.notes) {
            receiptLines.push(`ملاحظات الطالب: ${body.wizardMetadata.notes}`);
          }
          if ((v9Extensions?.subItems?.length ?? 0) > 0) {
            receiptLines.push(
              `الخدمات الفرعية المرفقة: ${v9Extensions!.subItems.length} خدمة إضافية مستقلة.`,
            );
          }

          try {
            await appendUnifiedThreadMessage(cradle.prisma, {
              studentId,
              authorId: 'system:manaratak-services',
              authorKind: 'AGENT',
              visibility: 'PUBLIC',
              body: receiptLines.join('\n'),
              suppressAggregatedNotification: false,
              idempotencyKey: `receipt:${created.id}`,
              contextCard: {
                cardKind: 'SERVICE_REQUEST',
                serviceRequestId: created.id,
                serviceRequestPublicId: created.publicId,
                serviceTitle: svcTitle,
                serviceStatus: created.status,
              },
            });
            receiptMessageSent = true;
          } catch (err) {
            receiptMessageSent = false;
            receiptMessageError =
              err instanceof Error ? err.message : 'RECEIPT_MESSAGE_FAILED';
          }

          // Only delete draft when secondary extensions AND receipt succeeded so student never loses draft data
          if (body.draftId && v9ExtensionsAttached && receiptMessageSent) {
            try {
              await deleteStudentServiceDraft(cradle.prisma, studentId, body.draftId);
              draftDeleted = true;
            } catch {
              draftDeleted = false;
            }
          }
        }
        res.status(201).json({
          ...created,
          receiptMessageSent,
          receiptMessageError,
          v9ExtensionsAttached,
          v9ExtensionsError,
          draftDeleted,
          subItems: v9Extensions?.subItems ?? [],
          applicationLink: v9Extensions?.applicationLink ?? null,
          requirementReviews: v9Extensions?.requirementReviews ?? [],
        });
      }),
    );
    router.get(
      '/services/requests/:requestId/v9-details',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const studentId = ownStudent(req);
        const ownedRequest = await studentServiceRequestUseCases.getMyRequest(
          studentId,
          req.params.requestId,
        );
        res.json({
          data: await getServiceRequestV9Extensions(cradle.prisma, ownedRequest.id, studentId),
        });
      }),
    );
    router.post(
      '/services/requests/:requestId/quotes/:quoteId/decide',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const studentId = ownStudent(req);
        const ownedRequest = await studentServiceRequestUseCases.getMyRequest(
          studentId,
          req.params.requestId,
        );
        const body = z
          .object({
            decision: z.enum(['ACCEPTED', 'DECLINED']),
            note: z.string().trim().max(1000).optional(),
          })
          .strict()
          .parse(req.body);
        res.json({
          data: await decideServiceRequestQuote(cradle.prisma, {
            studentId,
            requestId: ownedRequest.id,
            quoteId: boundedIdParam.parse(req.params.quoteId),
            decision: body.decision,
            note: body.note,
          }),
        });
      }),
    );
    router.get(
      '/services/requests/:requestId',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(
          await studentServiceRequestUseCases.getMyRequest(ownStudent(req), req.params.requestId),
        );
      }),
    );

    router.delete(
      '/services/requests/:requestId/inputs',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z
          .object({ expectedVersion: z.number().int().positive() })
          .strict()
          .parse(req.body);
        res.json(
          await studentServiceRequestUseCases.eraseMyRequestInputs(
            ownStudent(req),
            req.params.requestId,
            body.expectedVersion,
          ),
        );
      }),
    );
    router.get(
      '/services/requests/:requestId/availability',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.serviceOperationsUseCases) throw new Error('SERVICE_OPERATIONS_NOT_CONFIGURED');
        res.json(
          await cradle.serviceOperationsUseCases.availableForRequest(
            ownStudent(req),
            req.params.requestId,
            z.string().min(1).max(2048).optional().parse(req.query.cursor),
          ),
        );
      }),
    );
    router.post(
      '/services/requests/:requestId/bookings',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z
          .object({
            slotId: z.string().min(1),
            packageId: z.string().min(1).optional(),
            packageConsent: z.literal(true).optional(),
            packageParameters: z.record(z.string(), z.record(z.string(), z.unknown())).optional(),
          })
          .strict()
          .parse(req.body);
        if (!cradle.serviceOperationsUseCases) throw new Error('SERVICE_OPERATIONS_NOT_CONFIGURED');
        const actorId = ownStudent(req);
        const operation = cradle.serviceOperationsUseCases.forActor({
          actorId,
          correlationId: actorId,
          reason: 'Student booking request',
        });
        res
          .status(201)
          .json(
            await operation.bookRequest(
              actorId,
              req.params.requestId,
              body.slotId,
              String(req.headers['idempotency-key'] ?? ''),
              body.packageId,
              body.packageConsent,
              body.packageParameters,
            ),
          );
      }),
    );
    router.get(
      '/services/requests/:requestId/packages',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.serviceOperationsUseCases) throw new Error('SERVICE_OPERATIONS_NOT_CONFIGURED');
        res.json(
          await cradle.serviceOperationsUseCases.packagesForRequest(
            ownStudent(req),
            req.params.requestId,
            z.string().min(1).max(2048).optional().parse(req.query.cursor),
          ),
        );
      }),
    );
    router.get(
      '/services/requests/:requestId/deliverables',
      asyncHandler(async (req: Request, res: Response) => {
        const studentId = ownStudent(req);
        // Verify ownership first
        const ownedRequest = await studentServiceRequestUseCases.getMyRequest(
          studentId,
          req.params.requestId,
        );
        const bridgeItems = cradle.prisma
          ? await listServiceRequestDeliverables(cradle.prisma, ownedRequest.id, studentId)
          : [];
        let legacyItems: any[] = [];
        if (cradle.serviceOperationsUseCases) {
          try {
            legacyItems = await cradle.serviceOperationsUseCases.myDeliverables(
              studentId,
              ownedRequest.id,
            );
          } catch {
            legacyItems = [];
          }
        }
        res.json({
          data: bridgeItems,
          legacyDeliverables: legacyItems,
        });
      }),
    );
    router.get(
      '/services/requests/:requestId/deliverables/:deliverableId/download',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const studentId = ownStudent(req);
        const ownedRequest = await studentServiceRequestUseCases.getMyRequest(
          studentId,
          req.params.requestId,
        );
        const file = await getServiceRequestDeliverableDownload(
          cradle.prisma,
          ownedRequest.id,
          req.params.deliverableId,
          studentId,
        );
        if (!file) throw new Error('SERVICE_DELIVERABLE_NOT_FOUND');
        const asciiFallback =
          file.filename.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '') || 'deliverable';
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
    router.post(
      '/services/requests/:requestId/deliverables/:deliverableId/confirm-receipt',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        z.object({})
          .strict()
          .parse(req.body ?? {});
        const studentId = ownStudent(req);
        const ownedRequest = await studentServiceRequestUseCases.getMyRequest(
          studentId,
          req.params.requestId,
        );
        const updated = await confirmDeliverableReceipt(
          cradle.prisma,
          ownedRequest.id,
          req.params.deliverableId,
          studentId,
        );
        res.json({ data: updated });
      }),
    );
    router.post(
      '/services/requests/:requestId/deliverables/:deliverableId/request-revision',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const body = z
          .object({ reason: z.string().trim().min(4).max(1500) })
          .strict()
          .parse(req.body);
        const studentId = ownStudent(req);
        const ownedRequest = await studentServiceRequestUseCases.getMyRequest(
          studentId,
          req.params.requestId,
        );
        const result = await requestDeliverableRevision(cradle.prisma, {
          requestId: ownedRequest.id,
          requestPublicId: ownedRequest.publicId,
          serviceTitle: ownedRequest.serviceId,
          serviceStatus: ownedRequest.status,
          deliverableId: req.params.deliverableId,
          studentId,
          reason: body.reason,
        });
        res.json({ data: result.deliverable, message: result.message });
      }),
    );
    router.post(
      '/services/requests/:requestId/deliverables/:artifactId/grant',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.serviceOperationsUseCases) throw new Error('SERVICE_OPERATIONS_NOT_CONFIGURED');
        res.json(
          await cradle.serviceOperationsUseCases.myDeliveryGrant(
            ownStudent(req),
            req.params.requestId,
            req.params.artifactId,
          ),
        );
      }),
    );
    router.use('/services', (err: any, _req: Request, res: Response, next: NextFunction) => {
      if (!err) return next();
      const allowed = new Set([
        'SERVICE_INPUT_ERASURE_LEGAL_HOLD',
        'SERVICE_INPUT_ERASURE_BOOKING_ACTIVE',
        'SERVICE_REQUEST_VERSION_CONFLICT',
        'SERVICE_FINANCE_CANCELLATION_PENDING',
        'SERVICE_IDEMPOTENCY_KEY_REQUIRED',
        'SERVICE_IDEMPOTENCY_PAYLOAD_CONFLICT',
        'SERVICE_INPUT_CONSENT_REQUIRED',
        'SERVICE_INPUT_UNKNOWN_FIELD',
        'SERVICE_INPUT_REQUIRED',
        'SERVICE_INPUT_TYPE_INVALID',
        'SERVICE_INPUT_RAW_URL_FORBIDDEN',
        'SERVICE_INPUT_TOO_LARGE',
        'SERVICE_NOT_AVAILABLE',
        'SERVICE_REQUEST_NOT_FOUND',
        'SERVICE_BOOKING_SLOT_UNAVAILABLE',
        'SERVICE_BOOKING_CAPACITY_EXHAUSTED',
        'SERVICE_BOOKING_CAPACITY_CONFLICT',
        'SERVICE_BOOKING_REQUEST_MISMATCH',
        'SERVICE_BOOKING_ACTIVE_PRICING_REQUIRED',
        'SERVICE_PACKAGE_CONSENT_REQUIRED',
        'SERVICE_PACKAGE_ITEM_NOT_PUBLISHED',
        'SERVICE_DELIVERY_REVIEW_REQUIRED',
        'SERVICE_DELIVERY_WORKFLOW_MISMATCH',
        'SERVICE_SECURE_DELIVERY_NOT_CONFIGURED',
        'SERVICE_BOOKING_BEFORE_INVOICE_REQUIRED',
        'SERVICE_FREE_POLICY_REQUIRED',
        'SERVICE_PACKAGE_INPUT_ASSET_OWNER_MISMATCH',
        'SERVICE_BRIDGE_NOT_READY',
        'SERVICE_DELIVERABLE_NOT_FOUND',
        'SERVICE_DELIVERABLE_INVALID_INPUT',
      ]);
      const code = allowed.has(err.message)
        ? err.message
        : err instanceof z.ZodError
          ? 'SERVICE_VALIDATION_ERROR'
          : 'SERVICE_REQUEST_FAILED';
      res
        .status(
          code === 'SERVICE_REQUEST_FAILED'
            ? 500
            : code.includes('CONFLICT')
              ? 409
              : code.includes('NOT_FOUND')
                ? 404
                : 422,
        )
        .json({ error: code });
    });

    router.use('/careers', careerStudentRouter(cradle.careerEngagementUseCases));

    router.use('/:studentReferenceId', (req: Request, res: Response, next: NextFunction) => {
      if (req.authUserId !== req.params.studentReferenceId) {
        res.status(403).json({ error: 'STUDENT_WORKSPACE_ACCESS_DENIED' });
        return;
      }
      next();
    });

    router.get(
      '/:studentReferenceId/workspace',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await studentWorkspaceUseCases.getWorkspace(req.params.studentReferenceId));
      }),
    );

    router.put(
      '/:studentReferenceId/workspace',
      asyncHandler(async (req: Request, res: Response) => {
        const body = workspaceSchema.parse(req.body);
        res.json(
          await studentWorkspaceUseCases.upsertWorkspace({
            studentReferenceId: req.params.studentReferenceId,
            ...body,
          }),
        );
      }),
    );

    router.get(
      '/:studentReferenceId/dashboard',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(
          await studentDashboardHydrationService.getDashboard(req.params.studentReferenceId),
        );
      }),
    );

    router.get(
      '/:studentReferenceId/saved-items',
      asyncHandler(async (req: Request, res: Response) => {
        res.json({
          data: await studentWorkspaceUseCases.listSavedItems(req.params.studentReferenceId),
        });
      }),
    );

    router.get(
      '/:studentReferenceId/collections',
      asyncHandler(async (req: Request, res: Response) => {
        res.json({
          data: await studentWorkspaceUseCases.listCollections(req.params.studentReferenceId),
        });
      }),
    );

    router.post(
      '/:studentReferenceId/collections',
      asyncHandler(async (req: Request, res: Response) => {
        const body = collectionSchema.parse(req.body);
        const collection = await studentWorkspaceUseCases.createCollection({
          studentReferenceId: req.params.studentReferenceId,
          ...body,
        });
        res.status(201).json(collection);
      }),
    );

    router.post(
      '/:studentReferenceId/saved-items',
      asyncHandler(async (req: Request, res: Response) => {
        const body = savedItemSchema.parse(req.body);
        const saved = await studentWorkspaceUseCases.saveItem({
          studentReferenceId: req.params.studentReferenceId,
          ...body,
        });
        res.status(201).json(saved);
      }),
    );

    router.delete(
      '/:studentReferenceId/saved-items/:entityType/:entityId',
      asyncHandler(async (req: Request, res: Response) => {
        const entityType = z.nativeEnum(StudentSavedItemType).parse(req.params.entityType);
        await studentWorkspaceUseCases.removeSavedItem(
          req.params.studentReferenceId,
          entityType,
          req.params.entityId,
        );
        res.status(204).send();
      }),
    );

    router.post(
      '/:studentReferenceId/activity',
      asyncHandler(async (req: Request, res: Response) => {
        const body = z
          .object({
            activityType: z.string().trim().min(1).max(60),
            title: z.string().trim().min(1).max(160),
            entityType: z.string().trim().max(60).nullable().optional(),
            entityId: z.string().trim().max(160).nullable().optional(),
            entitySlug: z.string().trim().max(160).nullable().optional(),
            metadata: boundedJsonRecord.nullable().optional(),
          })
          .strict()
          .parse(req.body);
        res.status(201).json(
          await studentWorkspaceUseCases.recordActivity({
            studentReferenceId: req.params.studentReferenceId,
            ...body,
          }),
        );
      }),
    );

    router.post(
      '/:studentReferenceId/search-history',
      asyncHandler(async (req: Request, res: Response) => {
        const { query } = z.object({ query: z.string().trim().min(1).max(160) }).strict().parse(req.body);
        await studentWorkspaceUseCases.recordSearch(req.params.studentReferenceId, query);
        res.status(204).send();
      }),
    );

    router.delete(
      '/:studentReferenceId/search-history',
      asyncHandler(async (req: Request, res: Response) => {
        await studentWorkspaceUseCases.clearSearchHistory(req.params.studentReferenceId);
        res.status(204).send();
      }),
    );

    router.post(
      '/:studentReferenceId/snapshots',
      asyncHandler(async (req: Request, res: Response) => {
        const { label } = z
          .object({ label: z.string().trim().max(80).nullable().optional() })
          .strict()
          .parse(req.body ?? {});
        res
          .status(201)
          .json(
            await studentWorkspaceUseCases.createSnapshot(req.params.studentReferenceId, label),
          );
      }),
    );

    router.get(
      '/:studentReferenceId/finance/invoices',
      asyncHandler(async (req: Request, res: Response) => {
        const pagination = z
          .object({
            page: z.coerce.number().int().positive().optional(),
            pageSize: z.coerce.number().int().positive().max(100).optional(),
          })
          .parse(req.query);
        res.json(await financeStudentUseCases.listStudentInvoices(ownStudentPath(req), pagination));
      }),
    );

    for (const kind of ['wallets', 'transfers'] as const) {
      router.get(
        `/:studentReferenceId/finance/${kind}`,
        asyncHandler(async (req: Request, res: Response) => {
          const pagination = z
            .object({
              page: z.coerce.number().int().positive().default(1),
              pageSize: z.coerce.number().int().min(1).max(50).default(20),
            })
            .parse(req.query);
          res.json(await financeStudentUseCases.listHistory(ownStudentPath(req), kind, pagination));
        }),
      );
    }
    router.get(
      '/:studentReferenceId/finance/overview',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await financeStudentUseCases.getStudentFinancialOverview(ownStudentPath(req)));
      }),
    );

    router.get(
      '/:studentReferenceId/finance/invoices/:invoiceId',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(
          await financeStudentUseCases.getStudentInvoice(ownStudentPath(req), req.params.invoiceId),
        );
      }),
    );

    router.get(
      '/:studentReferenceId/finance/invoices/:invoiceId/payments',
      asyncHandler(async (req: Request, res: Response) => {
        res.json({
          data: await financeStudentUseCases.listStudentInvoicePayments(
            ownStudentPath(req),
            req.params.invoiceId,
          ),
        });
      }),
    );

    router.post(
      '/:studentReferenceId/finance/invoices/:invoiceId/wallet-payment',
      asyncHandler(async (req: Request, res: Response) => {
        const studentReferenceId = ownStudentPath(req);
        await financeStudentUseCases.getStudentInvoice(studentReferenceId, req.params.invoiceId);
        const body = z
          .object({
            consent: z.literal(true),
            walletId: z.string().min(1).max(160),
            expectedVersion: z.number().int().positive(),
            amount: z.object({
              amountMinorUnits: z.string().regex(/^[1-9]\d{0,29}$/),
              currencyCode: z.string().regex(/^[A-Z]{3}$/),
              scale: z.number().int().min(0).max(6),
            }),
          })
          .strict()
          .parse(req.body);
        const idempotencyKey = String(req.headers['idempotency-key'] || '').trim();
        if (!idempotencyKey || idempotencyKey.length > 160)
          throw new Error('FINANCE_IDEMPOTENCY_REQUIRED');
        res.json(
          await financePlatformUseCases.payInvoiceFromWallet(
            { invoiceId: req.params.invoiceId, walletId: body.walletId, amount: body.amount },
            {
              actorId: studentReferenceId,
              idempotencyKey,
              expectedVersion: body.expectedVersion,
              reason: 'Authenticated payer consent for invoice wallet payment',
              correlationId:
                String(req.headers['x-correlation-id'] || '').slice(0, 100) || undefined,
            },
          ),
        );
      }),
    );
    router.post(
      '/:studentReferenceId/finance/invoices/:invoiceId/payment-attempts',
      asyncHandler(async (req: Request, res: Response) => {
        const studentReferenceId = ownStudentPath(req);
        await financeStudentUseCases.getStudentInvoice(studentReferenceId, req.params.invoiceId);
        const idempotencyKey = String(req.headers['idempotency-key'] || '').trim();
        if (!idempotencyKey) throw new Error('PAYMENT_IDEMPOTENCY_KEY_REQUIRED');
        const body = paymentAttemptSchema.parse(req.body);
        res.status(201).json(
          await financePlatformUseCases.capturePayment(
            {
              invoiceId: req.params.invoiceId,
              amount: body.amount,
              paymentMethodToken: body.paymentMethodToken,
              gatewayProvider: body.gatewayProvider,
            },
            {
              actorId: studentReferenceId,
              idempotencyKey,
              correlationId: String(req.headers['x-correlation-id'] || '').trim() || undefined,
              reason: 'Authenticated student payment attempt',
            },
          ),
        );
      }),
    );

    router.use((err: any, req: Request, res: Response, next: NextFunction) => {
      if (!req.path.includes('/finance/')) return next(err);
      const message = String(err?.message || '');
      let status = 500,
        code = 'FINANCE_INTERNAL_ERROR';
      if (err instanceof z.ZodError) {
        status = 400;
        code = 'FINANCE_VALIDATION_ERROR';
      } else if (/NOT_CONFIGURED|RUNTIME_PENDING/.test(message)) {
        status = 503;
        code = 'FINANCE_CAPABILITY_UNAVAILABLE';
      } else if (/OWNERSHIP|not found|NOT_FOUND/.test(message)) {
        status = 404;
        code = 'FINANCE_RECORD_NOT_FOUND';
      } else if (/CONSENT/.test(message)) {
        status = 403;
        code = 'FINANCE_PAYER_CONSENT_REQUIRED';
      } else if (/VERSION|CONFLICT|idempotency|already|RESERVED|OUTCOME_PENDING/i.test(message)) {
        status = 409;
        code = 'FINANCE_COMMAND_CONFLICT';
      } else if (/invalid|required|cannot|must|exceed|Insufficient|not payable/i.test(message)) {
        status = 400;
        code = 'FINANCE_OPERATION_REJECTED';
      } else if (/PROVIDER|EVIDENCE/.test(message)) {
        status = 503;
        code = 'FINANCE_PROVIDER_OUTCOME_UNCONFIRMED';
      }
      res.status(status).json({ error: code, code });
    });
    router.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: 'VALIDATION_ERROR' });
      }
      const rawMessage = typeof err?.message === 'string' ? err.message.trim() : '';
      const isCanonicalDomainCode = /^[A-Z][A-Z0-9_]{2,80}$/.test(rawMessage);
      const safeCode = isCanonicalDomainCode ? rawMessage : 'STUDENT_REQUEST_FAILED';
      const status =
        safeCode.includes('NOT_CONFIGURED') || safeCode.includes('RUNTIME_PENDING')
          ? 503
          : safeCode.includes('STUDENT_ROUTE_OWNERSHIP_MISMATCH')
            ? 404
            : safeCode.includes('VERSION_CONFLICT')
              ? 409
              : safeCode.includes('SUSPENDED') || safeCode.includes('ARCHIVED')
                ? 423
                : safeCode.includes('NOT_FOUND')
                  ? 404
                  : safeCode === 'STUDENT_REQUEST_FAILED'
                    ? 500
                    : 400;
      res.status(status).json({ error: safeCode });
    });

    return router;
  }
}
