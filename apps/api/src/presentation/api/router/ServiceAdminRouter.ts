import { testDiscoveryOwnerRouter } from './TestDiscoveryOwnerRouter.js';
import type {TestDiscoveryOwnerUseCases} from '@manaratak/application';
import { randomUUID } from 'node:crypto';
import express, { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  getServiceRequestV9Extensions,
  proposeServiceRequestQuote,
  reviewServiceRequestRequirement,
  upsertSubServiceItem,
} from '@manaratak/infrastructure';
import {
  appendUnifiedThreadMessage,
  createCustomServiceNotification,
  deliverFileForServiceRequest,
  getDeliverablesCountByRequestIds,
  getServiceRequestDeliverableDownload,
  getUnifiedStudentThread,
  listServiceRequestDeliverables,
  markUnifiedThreadRead,
  resolveStudentIdentitiesMap,
  retryDeliverableChatCard,
  type DeliveryMode,
} from './studentServiceBridge.js';
import { SUPPORT_ATTACHMENT_MAX_BYTES } from './supportAttachments.js';
import {
  AuthorizationEvaluatorService,
  ServiceAvailabilityStatus,
  ServiceCategory,
  ServiceDeliveryMode,
  ServiceFulfillmentType,
  ServiceStatus,
  ServiceCompletenessStatus,
  ServiceRequestStatus,
  UpdateServiceCatalogItemDto,
} from '@manaratak/domain';
import {
  ServiceOperationsUseCases,
  AdminServiceCatalogUseCases,
  AdminServiceFulfillmentUseCases,
} from '@manaratak/application';

export class ServiceAdminRouter {
  public static create(cradle: {
    serviceTestDiscovery?:TestDiscoveryOwnerUseCases;
    serviceOperationsUseCases: ServiceOperationsUseCases;
    authEvaluatorService: AuthorizationEvaluatorService;
    adminServiceCatalogUseCases: AdminServiceCatalogUseCases;
    adminServiceFulfillmentUseCases: AdminServiceFulfillmentUseCases;
    prisma?: any;
  }): Router {
    const router = Router();
    if(cradle.serviceTestDiscovery)router.use('/:ownerKey/test-discovery',testDiscoveryOwnerRouter(cradle.serviceTestDiscovery,cradle.authEvaluatorService,{view:'admin:services:manage',propose:'admin:services:manage',review:'admin:services:manage'}));
    const { adminServiceCatalogUseCases, adminServiceFulfillmentUseCases } = cradle;
    const requirePermission = async (req: Request, permission: string) => {
      if (!req.authUserId) throw new Error('SERVICE_AUTHENTICATION_REQUIRED');
      const decision = await cradle.authEvaluatorService.evaluatePermission(
        req.authUserId,
        permission,
        {
          requestTime: new Date(),
          resourceId:
            req.params.requestId ??
            req.params.requestReference ??
            req.params.id ??
            req.path.split('/')[2],
          studentReferenceId: req.query.studentReferenceId,
          serviceId: req.query.serviceId,
          ip: req.ip,
        },
      );
      if (!decision.isGranted) throw new Error('SERVICE_ACCESS_DENIED');
    };
    router.use((req: Request, _res: Response, next: NextFunction) => {
      req.headers['x-correlation-id'] = randomUUID();
      next();
    });

    const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };

    const listQuerySchema = z.object({
      supportedCountryReferenceId: z.string().trim().min(1).max(160).optional(),
      supportedLanguageReferenceId: z.string().trim().min(1).max(160).optional(),
      search: z.string().trim().max(120).optional(),
      status: z.preprocess(
        (value) => (value === '' || value === 'all' ? undefined : value),
        z.nativeEnum(ServiceStatus).optional(),
      ),
      completenessStatus: z.nativeEnum(ServiceCompletenessStatus).optional(),
      serviceCategory: z.nativeEnum(ServiceCategory).optional(),
      fulfillmentType: z.nativeEnum(ServiceFulfillmentType).optional(),
      serviceAvailabilityStatus: z.nativeEnum(ServiceAvailabilityStatus).optional(),
      deliveryMode: z.nativeEnum(ServiceDeliveryMode).optional(),
      page: z.coerce.number().int().positive().max(10000).default(1),
      pageSize: z.coerce.number().int().positive().max(100).default(20),
    });

    const serviceBodySchema = z.object({
      managedApplication: z.boolean().default(false),
      fulfillmentPolicy: z.enum(['FREE', 'CHARGEABLE', 'QUOTE_REQUIRED']).default('QUOTE_REQUIRED'),
      inputSchema: z
        .array(
          z
            .object({
              key: z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,63}$/),
              type: z.enum(['TEXT', 'NUMBER', 'BOOLEAN', 'ASSET']),
              required: z.boolean(),
              sensitive: z.boolean().optional(),
            })
            .strict(),
        )
        .max(40)
        .refine((fields) => new Set(fields.map((f) => f.key)).size === fields.length)
        .default([]),
      localizedContent: z
        .object({
          ar: z.object({
            displayName: z.string().min(1).max(240),
            serviceDescription: z.string().min(1).max(10000),
          }),
          en: z.object({
            displayName: z.string().min(1).max(240),
            serviceDescription: z.string().min(1).max(10000),
          }),
        })
        .nullable()
        .optional(),
      displayName: z.string().min(1).max(240),
      serviceCategory: z.nativeEnum(ServiceCategory),
      fulfillmentType: z.nativeEnum(ServiceFulfillmentType),
      serviceDescription: z.string().min(1),
      serviceAvailabilityStatus: z.nativeEnum(ServiceAvailabilityStatus),
      requiredInputsOrDocuments: z.array(z.string().min(1)).min(1),
      deliveryMode: z.nativeEnum(ServiceDeliveryMode),
      responsibleServiceOwnerType: z.string().min(1),
      providerName: z.string().nullable().optional(),
      providerReferenceId: z.string().nullable().optional(),
      estimatedDeliveryTime: z.string().nullable().optional(),
      slaPolicy: z.record(z.string(), z.unknown()).nullable().optional(),
      appointmentRequired: z.boolean().nullable().optional(),
      supportedCountryReferenceIds: z.array(z.string().min(1)).nullable().optional(),
      supportedLanguageReferenceIds: z.array(z.string().min(1)).nullable().optional(),
      supportedCountries: z.array(z.string().min(1)).nullable().optional(),
      supportedLanguages: z.array(z.string().min(1)).nullable().optional(),
      servicePrerequisites: z.array(z.string()).nullable().optional(),
      deliveryArtifactTypes: z.array(z.string()).nullable().optional(),
      pricingReferenceId: z.string().nullable().optional(),
      thumbnailAssetId: z.string().nullable().optional(),
      publicDisplayMetadata: z.record(z.string(), z.unknown()).nullable().optional(),
      optionalFields: z.record(z.string(), z.unknown()).nullable().optional(),
    });

    const expectedVersionSchema = z
      .object({ expectedVersion: z.number().int().positive() })
      .strict();
    const updateBodySchema = serviceBodySchema
      .partial()
      .extend({ expectedVersion: z.number().int().positive() })
      .strict();

    const requestListQuerySchema = z.object({
      search: z.string().trim().max(120).optional(),
      overdue: z
        .enum(['true', 'false'])
        .transform((value) => value === 'true')
        .optional(),
      mine: z.enum(['true','false']).transform(value=>value==='true').optional(),
      providerReferenceId: z.string().min(1).optional(),
      studentReferenceId: z.string().min(1).optional(),
      serviceId: z.string().min(1).optional(),
      status: z.preprocess(
        (value) => (value === '' || value === 'all' ? undefined : value),
        z.nativeEnum(ServiceRequestStatus).optional(),
      ),
      page: z.coerce.number().int().positive().max(10000).default(1),
      pageSize: z.coerce.number().int().positive().max(100).default(20),
    });
    const requestTransitionSchema = z
      .object({
        status: z.nativeEnum(ServiceRequestStatus),
        fulfillmentMetadata: z.record(z.string(), z.unknown()).nullable().optional(),
        expectedVersion: z.number().int().positive(),
      })
      .strict();
    const requestInvoiceSchema = z
      .object({
        description: z.string().trim().min(1).max(240).optional(),
        quantity: z.number().int().positive().max(100).optional(),
        amountMinorUnits: z.string().regex(/^[1-9]\d{0,29}$/),
        currencyCode: z.string().trim().min(3).max(3),
        scale: z.number().int().min(0).max(6),
        expectedVersion: z.number().int().positive(),
      })
      .strict();

    router.use(
      asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
        // Express matches routes case-insensitively and permits a trailing slash.
        const policyPath = req.path.replace(/\/+$/, '').toLowerCase();
        const read = req.method === 'GET' || req.method === 'HEAD';
        const requests = policyPath.startsWith('/requests');
        await requirePermission(
          req,
          requests
            ? read
              ? 'admin:services:requests:view'
              : 'admin:services:requests:fulfill'
            : policyPath.startsWith('/operations')
              ? !read && /^\/operations\/(?:bookings|executions|deliveries)(?:\/|$)/.test(policyPath)
                ? 'admin:services:requests:fulfill' : 'admin:services:operations:manage'
              : policyPath.endsWith('/mark-publishable')
              ? 'admin:services:review'
              : policyPath.endsWith('/publish') || policyPath.endsWith('/unpublish')
                ? 'admin:services:publish'
                : 'admin:services:manage',
        );
        if (policyPath.endsWith('/finance-invoice'))
          await requirePermission(req, 'admin:finance:invoice:manage');
        if (requests && read && !['/requests/unassigned','/requests'].includes(policyPath))
          await requirePermission(req, 'admin:services:requests:pii');
        next();
      }),
    );

    const mayReadAll = async (req: Request) =>
      (
        await cradle.authEvaluatorService.evaluatePermission(
          req.authUserId!,
          'admin:services:requests:all',
          { resourceId: req.path.split('/')[2] },
        )
      ).isGranted;
    const scopedRequest = async (req: Request) => {
      const reference = req.params.requestId ?? req.params.requestReference;
      const record = await adminServiceFulfillmentUseCases.getRequest(reference);
      if (record.assignedStaffId !== req.authUserId && !(await mayReadAll(req)))
        throw new Error('SERVICE_REQUEST_NOT_FOUND');
      return record;
    };
    router.get(
      '/requests/unassigned',
      asyncHandler(async (req: Request, res: Response) => {
        await requirePermission(req, 'admin:services:requests:assign');
        const result = await adminServiceFulfillmentUseCases.listRequests({
          unassigned: true,
          page: 1,
          pageSize: 20,
        });
        res.json({
          ...result,
          data: result.data.map((row) => ({
            id: row.id,
            publicId: row.publicId,
            serviceId: row.serviceId,
            status: row.status,
            version: row.version,
            dueAt: row.dueAt,
          })),
        });
      }),
    );
    router.post(
      '/requests/:requestId/claim',
      asyncHandler(async (req: Request, res: Response) => {
        await requirePermission(req, 'admin:services:requests:assign');
        const row = await adminServiceFulfillmentUseCases.claimRequest(
          req.params.requestId,
          req.authUserId!,
          z.number().int().positive().parse(req.body.expectedVersion),
        );
        res.json({ id: row.id, publicId: row.publicId, status: row.status, version: row.version });
      }),
    );
    router.get(
      '/requests/:requestReference/timeline',
      asyncHandler(async (req: Request, res: Response) => {
        const record = await scopedRequest(req);
        res.json({ data: await adminServiceFulfillmentUseCases.requestTimeline(record.id) });
      }),
    );
    const operationBody = {
      providers: z
        .object({
          displayName: z.string().min(1).max(200),
          timezone: z.string().max(100),
          capacity: z.number().int().min(1).max(1000),
          countryReferenceId: z.string().nullable().optional(),
          supportedServiceIds: z.array(z.string().min(1)).min(1).max(100),
          qualificationMetadata: z
            .object({ assetId: z.string().min(1), expiresAt: z.string().datetime() })
            .nullable()
            .optional(),
        })
        .strict(),
      packages: z
        .object({
          displayName: z.string().min(1).max(200),
          items: z
            .array(
              z
                .object({
                  serviceId: z.string().min(1),
                  sequence: z.number().int().positive(),
                  quantity: z.number().int().positive().max(100),
                  required: z.boolean().optional(),
                })
                .strict(),
            )
            .min(1)
            .max(50),
        })
        .strict(),
      pricing: z
        .object({
          serviceId: z.string().min(1).optional(),
          packageId: z.string().min(1).optional(),
          currencyCode: z.string().regex(/^[A-Z]{3}$/),
          scale: z.number().int().min(0).max(6),
          amountMinorUnits: z.string().regex(/^(?:0|[1-9]\d{0,29})$/),
          effectiveFrom: z.coerce.date().optional(),
          effectiveTo: z.coerce.date().nullable().optional(),
        })
        .strict(),
      slots: z
        .object({
          providerId: z.string().min(1),
          serviceId: z.string().min(1),
          startsAt: z.coerce.date(),
          endsAt: z.coerce.date(),
          timezone: z.string().max(100),
          capacity: z.number().int().min(1).max(1000).optional(),
        })
        .strict(),
      workflows: z
        .object({
          name: z.string().min(1).max(200),
          serviceId: z.string().min(1).optional(),
          packageId: z.string().min(1).optional(),
          steps: z
            .array(
              z
                .object({
                  key: z.string().min(1).max(80),
                  sequence: z.number().int().positive(),
                  slaMinutes: z.number().int().positive().optional(),
                  requiredArtifactTypes: z.array(z.string().max(80)).optional(),
                })
                .strict(),
            )
            .min(1)
            .max(50),
        })
        .strict(),
      discounts: z
        .object({
          code: z.string().max(80).optional(),
          discountType: z.enum(['FIXED', 'PERCENTAGE']),
          valueMinorUnits: z
            .string()
            .regex(/^[1-9]\d{0,29}$/)
            .optional(),
          percentageBasisPoints: z.number().int().min(1).max(10000).optional(),
          currencyCode: z
            .string()
            .regex(/^[A-Z]{3}$/)
            .optional(),
          serviceId: z.string().optional(),
          packageId: z.string().optional(),
          activeFrom: z.coerce.date().optional(),
          activeTo: z.coerce.date().nullable().optional(),
          maxRedemptions: z.number().int().positive().optional(),
        })
        .strict(),
      promotions: z
        .object({
          name: z.string().min(1).max(200),
          discountId: z.string().min(1),
          serviceId: z.string().optional(),
          packageId: z.string().optional(),
          activeFrom: z.coerce.date().optional(),
          activeTo: z.coerce.date().nullable().optional(),
        })
        .strict(),
    };
    const operation = (req: Request) => {
      const reason = z.string().trim().min(3).max(500).parse(req.body.reason);
      if (!req.authUserId) throw new Error('SERVICE_AUTHENTICATION_REQUIRED');
      return cradle.serviceOperationsUseCases.forActor({
        actorId: req.authUserId,
        reason,
        correlationId: String(req.headers['x-correlation-id']),
      });
    };
    router.get(
      '/operations/:kind',
      asyncHandler(async (req: Request, res: Response) => {
        await requirePermission(req, 'admin:services:operations:manage');
        if (['bookings', 'executions', 'deliveries'].includes(req.params.kind))
          await requirePermission(req, 'admin:services:requests:pii');
        const query = z.object({
          page: z.coerce.number().int().min(1).max(10000).default(1),
          search: z.string().trim().max(120).optional(),
        }).strict().parse(req.query);
        const actorScope = (await mayReadAll(req)) ? undefined : req.authUserId;
        res.setHeader('Cache-Control', 'no-store');
        res.json(query.search
          ? await cradle.serviceOperationsUseCases.listOperations(req.params.kind, query.page, actorScope, query.search)
          : await cradle.serviceOperationsUseCases.listOperations(req.params.kind, query.page, actorScope));
      }),
    );
    const creators = {
      providers: 'registerProvider',
      packages: 'createPackage',
      pricing: 'createPricing',
      slots: 'createAvailabilitySlot',
      workflows: 'createWorkflowDefinition',
      discounts: 'createDiscount',
      promotions: 'createPromotion',
    } as const;
    for (const kind of Object.keys(creators) as Array<keyof typeof creators>)
      router.post(
        `/operations/${kind}`,
        asyncHandler(async (req: Request, res: Response) => {
          await requirePermission(req, 'admin:services:operations:manage');
          const { reason, ...body } = operationBody[kind]
            .extend({ reason: z.string().trim().min(3).max(500) })
            .strict().parse(req.body);
          res
            .status(201)
            .json(await (operation(req)[creators[kind]] as any).call(operation(req), body));
        }),
      );
    router.post(
      '/operations/providers/:id/evidence',
      asyncHandler(async (req: Request, res: Response) => {
        await requirePermission(req, 'admin:services:operations:manage');
        const body = z
          .object({
            assetId: z.string().min(1),
            expiresAt: z.string().datetime(),
            expectedVersion: z.number().int().positive(),
            reason: z.string().min(3).max(500),
          })
          .strict()
          .parse(req.body);
        res.json(
          await operation(req).updateProviderEvidence(
            req.params.id,
            { assetId: body.assetId, expiresAt: body.expiresAt },
            body.expectedVersion,
          ),
        );
      }),
    );
    const activations = {
      providers: 'qualifyProvider',
      packages: 'activatePackage',
      pricing: 'activatePricing',
      promotions: 'activatePromotion',
      workflows: 'activateWorkflowDefinition',
    } as const;
    for (const kind of Object.keys(activations) as Array<keyof typeof activations>)
      router.post(
        `/operations/${kind}/:id/activate`,
        asyncHandler(async (req: Request, res: Response) => {
          await requirePermission(req, 'admin:services:operations:manage');
          await requirePermission(
            req,
            kind === 'providers'
              ? 'admin:services:providers:approve'
              : kind === 'pricing'
                ? 'admin:services:pricing:approve'
                : 'admin:services:review',
          );
          const version = z.number().int().positive().parse(req.body.expectedVersion);
          if (kind === 'providers') {
            const review = z
              .object({
                legalReviewed: z.literal(true),
                authorityReviewed: z.literal(true),
                scopeReviewed: z.literal(true),
              })
              .strict()
              .parse(req.body.review);
            res.json(await operation(req).qualifyProvider(req.params.id, version, review));
          } else res.json(await operation(req)[activations[kind]](req.params.id, version));
        }),
      );
    router.post(
      '/operations/bookings/:id/transition',
      asyncHandler(async (req: Request, res: Response) => {
        await requirePermission(req, 'admin:services:requests:fulfill');
        await cradle.serviceOperationsUseCases.assertCaseActor(
          req.params.id,
          req.authUserId!,
          await mayReadAll(req),
          false,
        );
        const body = z
          .object({
            status: z.enum(['CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED']),
            expectedVersion: z.number().int().positive(),
            reason: z.string(),
          })
          .strict()
          .parse(req.body);
        res.json(
          await operation(req).transitionBooking(
            req.params.id,
            body.status as any,
            body.expectedVersion,
          ),
        );
      }),
    );
    router.post(
      '/operations/bookings/:id/start-workflow',
      asyncHandler(async (req: Request, res: Response) => {
        await requirePermission(req, 'admin:services:requests:fulfill');
        await cradle.serviceOperationsUseCases.assertCaseActor(
          req.params.id,
          req.authUserId!,
          await mayReadAll(req),
          false,
        );
        res.json(await operation(req).startWorkflow(req.params.id));
      }),
    );
    router.post(
      '/operations/executions/:id/advance',
      asyncHandler(async (req: Request, res: Response) => {
        await requirePermission(req, 'admin:services:requests:fulfill');
        await cradle.serviceOperationsUseCases.assertCaseActor(
          req.params.id,
          req.authUserId!,
          await mayReadAll(req),
          true,
        );
        res.json(
          await operation(req).advanceWorkflow(
            req.params.id,
            z.number().int().positive().parse(req.body.expectedVersion),
          ),
        );
      }),
    );
    router.post(
      '/operations/deliveries',
      asyncHandler(async (req: Request, res: Response) => {
        await requirePermission(req, 'admin:services:requests:fulfill');
        const { reason, ...body } = z
          .object({
            bookingId: z.string().min(1),
            workflowExecutionId: z.string().min(1),
            reason: z.string().trim().min(3).max(500),
            artifactType: z.string().min(1).max(80),
            assetId: z.string().min(1),
          })
          .strict()
          .parse(req.body);
        await cradle.serviceOperationsUseCases.assertCaseActor(
          body.bookingId,
          req.authUserId!,
          await mayReadAll(req),
        );
        res
          .status(201)
          .json(
            await operation(req).addDeliveryArtifact({ ...body, deliveredBy: req.authUserId! }),
          );
      }),
    );

    router.get(
      '/',
      asyncHandler(async (req: Request, res: Response) => {
        const filters = listQuerySchema.parse(req.query);
        res.json(await adminServiceCatalogUseCases.listServices(filters));
      }),
    );

    router.post(
      '/',
      asyncHandler(async (req: Request, res: Response) => {
        const body = serviceBodySchema.parse(req.body);
        res.status(201).json(await adminServiceCatalogUseCases.createService(body, req.authUserId));
      }),
    );

    router.get(
      '/requests',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        const { mine, ...filters } = requestListQuerySchema.parse(req.query);
        const pii = (await cradle.authEvaluatorService.evaluatePermission(req.authUserId!, 'admin:services:requests:pii', {
          resourceId: 'requests', requestTime: new Date(), ip: req.ip, userAgent: req.headers['user-agent'],
        })).isGranted;
        // PII-derived filters and searches can themselves disclose identities through counts.
        // Non-PII staff may still search strictly by public request reference ID (e.g. SRV- or MN-).
        const isPublicRequestIdQuery =
          typeof filters.search === 'string' &&
          /^(?:SRV|MN|REQ)-[A-Za-z0-9_-]{3,}$/i.test(filters.search.trim());
        if (
          !pii &&
          (filters.studentReferenceId ||
            filters.providerReferenceId ||
            (filters.search && !isPublicRequestIdQuery))
        )
          throw new Error('SERVICE_ACCESS_DENIED');
        const result = await adminServiceFulfillmentUseCases.listRequests({
          ...filters,
          ...(mine || !(await mayReadAll(req)) ? { assignedStaffId: req.authUserId! } : {}),
        });
        if (!pii) {
          res.json({
            ...result,
            data: result.data.map((row) => ({
              id: row.id,
              publicId: row.publicId,
              serviceId: row.serviceId,
              status: row.status,
              version: row.version,
              dueAt: row.dueAt,
              createdAt: row.createdAt,
              updatedAt: row.updatedAt,
            })),
          });
          return;
        }
        if (cradle.prisma && result.data.length > 0) {
          const studentIds = [...new Set(result.data.map((r) => r.studentReferenceId))];
          const requestIds = result.data.map((r) => r.id);
          const [identities, deliverablesCounts] = await Promise.all([
            resolveStudentIdentitiesMap(cradle.prisma, studentIds),
            getDeliverablesCountByRequestIds(cradle.prisma, requestIds),
          ]);
          res.json({
            ...result,
            data: result.data.map((row) => {
              const identity = identities.get(row.studentReferenceId);
              return {
                ...row,
                studentDisplayName: identity?.displayName ?? null,
                studentEmail: identity?.primaryEmail ?? null,
                deliverablesCount: deliverablesCounts.get(row.id) ?? 0,
              };
            }),
          });
          return;
        }
        res.json(result);
      }),
    );

    router.get(
      '/requests/grouped-by-student',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        const { mine, page = 1, pageSize = 25, ...filters } = requestListQuerySchema.parse(req.query);
        const result = await adminServiceFulfillmentUseCases.listRequests({
          ...filters,
          page: 1,
          pageSize: 500,
          ...(mine || !(await mayReadAll(req)) ? { assignedStaffId: req.authUserId! } : {}),
        });
        const studentIds = [...new Set(result.data.map((r) => r.studentReferenceId))];
        const requestIds = result.data.map((r) => r.id);
        const [identities, deliverablesCounts, subItems] = cradle.prisma
          ? await Promise.all([
              resolveStudentIdentitiesMap(cradle.prisma, studentIds),
              getDeliverablesCountByRequestIds(cradle.prisma, requestIds),
              cradle.prisma.serviceRequestSubItemRecord
                ?.findMany({ where: { parentRequestId: { in: requestIds } } })
                .catch(() => []) ?? Promise.resolve([]),
            ])
          : [new Map(), new Map<string, number>(), []];

        const subItemsByReq = new Map<string, Array<Record<string, unknown>>>();
        for (const sub of subItems as Array<Record<string, unknown>>) {
          const pid = String(sub.parentRequestId);
          const list = subItemsByReq.get(pid) ?? [];
          list.push(sub);
          subItemsByReq.set(pid, list);
        }

        const grouped = new Map<
          string,
          {
            studentReferenceId: string;
            studentDisplayName: string | null;
            studentEmail: string | null;
            activeCount: number;
            completedCount: number;
            totalCount: number;
            subItemsCount: number;
            latestActivityAt: string;
            requests: Array<Record<string, unknown>>;
          }
        >();
        for (const row of result.data) {
          const sid = row.studentReferenceId;
          const identity = identities.get(sid);
          const existing = grouped.get(sid) ?? {
            studentReferenceId: sid,
            studentDisplayName: identity?.displayName ?? null,
            studentEmail: identity?.primaryEmail ?? null,
            activeCount: 0,
            completedCount: 0,
            totalCount: 0,
            subItemsCount: 0,
            latestActivityAt: new Date(row.updatedAt ?? row.createdAt).toISOString(),
            requests: [] as Array<Record<string, unknown>>,
          };
          existing.totalCount += 1;
          if (row.status === ServiceRequestStatus.COMPLETED) existing.completedCount += 1;
          else if (row.status !== ServiceRequestStatus.CANCELLED) existing.activeCount += 1;
          const reqSubs = subItemsByReq.get(row.id) ?? [];
          existing.subItemsCount += reqSubs.length;
          const ts = new Date(row.updatedAt ?? row.createdAt).toISOString();
          if (ts > existing.latestActivityAt) existing.latestActivityAt = ts;
          existing.requests.push({
            ...row,
            studentDisplayName: identity?.displayName ?? null,
            deliverablesCount: deliverablesCounts.get(row.id) ?? 0,
            subItems: reqSubs,
          });
          grouped.set(sid, existing);
        }
        const allGroups = [...grouped.values()].sort((a, b) =>
          b.latestActivityAt.localeCompare(a.latestActivityAt),
        );
        const start = (page - 1) * pageSize;
        const pagedGroups = allGroups.slice(start, start + pageSize);
        res.json({
          totalStudents: allGroups.length,
          totalRequests: result.data.length,
          page,
          pageSize,
          hasMore: start + pageSize < allGroups.length,
          groups: pagedGroups,
        });
      }),
    );

    const resolveServiceTitle = async (serviceId: string): Promise<string> => {
      try {
        const svc = await adminServiceCatalogUseCases.getService(serviceId);
        return svc?.localizedContent?.ar?.displayName || svc?.displayName || serviceId;
      } catch {
        return serviceId;
      }
    };

    router.get(
      '/requests/:requestId/thread',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const q = z
          .object({
            limit: z.coerce.number().int().min(1).max(200).default(100),
            onlyThisRequest: z.enum(['true', 'false']).optional(),
          })
          .parse(req.query);
        const canNotes = (
          await cradle.authEvaluatorService.evaluatePermission(
            req.authUserId!,
            'admin:students:support:cases:notes',
            { requestTime: new Date(), ip: req.ip },
          )
        ).isGranted;
        const thread = await getUnifiedStudentThread(cradle.prisma, record.studentReferenceId, {
          includeInternal: canNotes,
          includeEmail: true,
          limit: q.limit,
          requestIdFilter: q.onlyThisRequest === 'true' ? record.id : undefined,
        });
        await markUnifiedThreadRead(cradle.prisma, record.studentReferenceId, 'AGENT');
        res.json({ thread });
      }),
    );

    router.post(
      '/requests/:requestId/messages',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const body = z
          .object({
            body: z.string().trim().min(1).max(4000),
            internal: z.boolean().optional(),
            attachRequestContext: z.boolean().optional(),
          })
          .strict()
          .parse(req.body);
        if (body.internal) {
          await requirePermission(req, 'admin:students:support:cases:notes');
        }
        const serviceTitle = await resolveServiceTitle(record.serviceId);
        const result = await appendUnifiedThreadMessage(cradle.prisma, {
          studentId: record.studentReferenceId,
          authorId: req.authUserId!,
          authorKind: 'AGENT',
          visibility: body.internal ? 'INTERNAL' : 'PUBLIC',
          body: body.body,
          idempotencyKey: req.header('Idempotency-Key') ?? undefined,
          contextCard:
            body.attachRequestContext === false
              ? null
              : {
                  cardKind: 'SERVICE_REQUEST',
                  serviceRequestId: record.id,
                  serviceRequestPublicId: record.publicId,
                  serviceTitle,
                  serviceStatus: record.status,
                },
        });
        res.status(result.deduplicated ? 200 : 201).json(result);
      }),
    );

    router.get(
      '/requests/:requestId/deliveries',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const data = await listServiceRequestDeliverables(cradle.prisma, record.id);
        res.json({ data });
      }),
    );

    router.get(
      '/requests/:requestId/deliveries/:deliverableId/download',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const file = await getServiceRequestDeliverableDownload(
          cradle.prisma,
          record.id,
          req.params.deliverableId,
        );
        if (!file) throw new Error('SERVICE_DELIVERABLE_NOT_FOUND');
        const asciiFallback =
          file.filename.replace(/[^\x20-\x7E]/g, '_').replace(/"/g, '') || 'deliverable';
        res.setHeader('Content-Type', file.mimeType);
        res.setHeader('Content-Length', String(file.contentBytes.length));
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader(
          'Content-Disposition',
          `attachment; filename="${asciiFallback}"; filename*=UTF-8''${encodeURIComponent(file.filename)}`,
        );
        res.send(file.contentBytes);
      }),
    );

    router.post(
      '/requests/:requestId/deliveries',
      express.raw({
        type: (r) => {
          const ct = String(r.headers['content-type'] ?? '').toLowerCase();
          return !ct.includes('application/json');
        },
        limit: SUPPORT_ATTACHMENT_MAX_BYTES,
      }),
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const serviceTitle = await resolveServiceTitle(record.serviceId);

        let mode: DeliveryMode;
        let artifactType: string;
        let filename: string | undefined;
        let mimeType: string | undefined;
        let buffer: Buffer | undefined;
        let sessionDetails: Record<string, unknown> | null = null;
        let notes: string | undefined;
        let subItemId: string | undefined;

        if (Buffer.isBuffer(req.body)) {
          const q = z
            .object({
              mode: z.enum(['CHAT_ONLY', 'OFFICIAL_DELIVERY_ONLY', 'OFFICIAL_DELIVERY_AND_CHAT']),
              artifactType: z.string().trim().min(1).max(80).default('FINAL_DELIVERABLE'),
              filename: z.string().trim().min(1).max(240),
              notes: z.string().trim().max(1500).optional(),
              subItemId: z.string().trim().min(1).max(160).optional(),
            })
            .parse(req.query);
          mode = q.mode;
          artifactType = q.artifactType;
          filename = q.filename;
          mimeType = String(req.header('content-type') ?? 'application/octet-stream');
          buffer = req.body;
          notes = q.notes;
          subItemId = q.subItemId;
        } else {
          const parsed = z
            .object({
              mode: z.enum(['CHAT_ONLY', 'OFFICIAL_DELIVERY_ONLY', 'OFFICIAL_DELIVERY_AND_CHAT']),
              artifactType: z.string().trim().min(1).max(80).default('FINAL_DELIVERABLE'),
              filename: z.string().trim().min(1).max(240).optional(),
              mimeType: z.string().trim().min(1).max(120).optional(),
              contentBase64: z.string().min(1).max(12_000_000).optional(),
              sessionDetails: z
                .object({
                  sessionKind: z
                    .enum(['CONSULTATION', 'BOOKING_CONFIRMATION', 'EXAM_REGISTRATION', 'COURSE_ENROLLMENT', 'OTHER'])
                    .optional(),
                  scheduledAt: z.string().trim().max(80).nullable().optional(),
                  timezone: z.string().trim().max(64).nullable().optional(),
                  meetingUrl: z.string().trim().max(500).nullable().optional(),
                  confirmationCode: z.string().trim().max(120).nullable().optional(),
                  summary: z.string().trim().max(1500).nullable().optional(),
                })
                .nullable()
                .optional(),
              notes: z.string().trim().max(1500).optional(),
              idempotencyKey: z.string().trim().min(4).max(160).optional(),
              subItemId: z.string().trim().min(1).max(160).optional(),
            })
            .strict()
            .parse(req.body);
          mode = parsed.mode;
          artifactType = parsed.artifactType;
          filename = parsed.filename;
          mimeType = parsed.mimeType;
          buffer = parsed.contentBase64 ? Buffer.from(parsed.contentBase64, 'base64') : undefined;
          sessionDetails = parsed.sessionDetails ?? null;
          notes = parsed.notes;
          subItemId = parsed.subItemId;
        }

        const result = await deliverFileForServiceRequest(cradle.prisma, {
          requestId: record.id,
          requestPublicId: record.publicId,
          serviceTitle,
          serviceStatus: record.status,
          studentId: record.studentReferenceId,
          actorId: req.authUserId!,
          artifactType,
          mode,
          filename,
          mimeType,
          buffer,
          sessionDetails: sessionDetails as any,
          notes,
          subItemId,
          idempotencyKey:
            req.header('Idempotency-Key') ??
            (typeof req.body?.idempotencyKey === 'string' ? req.body.idempotencyKey : undefined),
        });
        res.status(result.deduplicated ? 200 : 201).json(result);
      }),
    );

    router.post(
      '/requests/:requestId/deliveries/:deliverableId/retry-chat',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const serviceTitle = await resolveServiceTitle(record.serviceId);
        const result = await retryDeliverableChatCard(cradle.prisma, {
          requestId: record.id,
          requestPublicId: record.publicId,
          serviceTitle,
          serviceStatus: record.status,
          deliverableId: req.params.deliverableId,
          actorId: req.authUserId!,
        });
        res.json({ data: result });
      }),
    );

    // --- V9 Admin Service Extensions: Sub-Services, Quotes, Requirements Review, Application Link ---
    router.get(
      '/requests/:requestId/v9-details',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        res.json({ data: await getServiceRequestV9Extensions(cradle.prisma, record.id) });
      }),
    );

    router.post(
      '/requests/:requestId/quotes',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        await requirePermission(req, 'admin:finance:invoice:manage');
        const record = await scopedRequest(req);
        const body = z
          .object({
            currencyCode: z.string().trim().regex(/^[A-Z]{3}$/).default('USD'),
            manaratakFeeMinor: z.number().int().min(0),
            externalFeeMinor: z.number().int().min(0).default(0),
            lineItems: z
              .array(
                z.object({
                  label: z.string().trim().min(1).max(200),
                  kind: z.enum(['MANARATAK_FEE', 'EXTERNAL_FEE', 'ADD_ON']),
                  amountMinor: z.number().int().min(0),
                }),
              )
              .min(1)
              .max(30),
            notes: z.string().trim().max(1500).optional(),
            expiresInDays: z.number().int().min(1).max(90).optional(),
          })
          .strict()
          .parse(req.body);
        const serviceTitle = await resolveServiceTitle(record.serviceId);
        const created = await proposeServiceRequestQuote(cradle.prisma, {
          requestId: record.id,
          requestPublicId: record.publicId,
          serviceTitle,
          studentId: record.studentReferenceId,
          staffId: req.authUserId!,
          ...body,
        });
        res.status(201).json({ data: created });
      }),
    );

    router.post(
      '/requests/:requestId/sub-items',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const body = z
          .object({
            serviceId: z.string().trim().min(1).max(160),
            serviceTitle: z.string().trim().min(1).max(200),
            requirementKey: z.string().trim().max(120).nullable().optional(),
            status: z.string().trim().max(60).optional(),
            assignedStaffId: z.string().trim().max(160).nullable().optional(),
            manaratakFeeMinor: z.number().int().min(0).optional(),
            externalFeeMinor: z.number().int().min(0).optional(),
            currencyCode: z.string().trim().length(3).optional(),
            pricingMode: z.enum(['FREE', 'FIXED', 'QUOTE_REQUIRED']).optional(),
            notes: z.string().trim().max(1000).nullable().optional(),
          })
          .strict()
          .parse(req.body);
        const created = await upsertSubServiceItem(cradle.prisma, {
          parentRequestId: record.id,
          studentId: record.studentReferenceId,
          ...body,
        });
        res.status(201).json({ data: created });
      }),
    );

    router.patch(
      '/requests/:requestId/sub-items/:subItemId',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const body = z
          .object({
            status: z.string().trim().max(60).optional(),
            assignedStaffId: z.string().trim().max(160).nullable().optional(),
            manaratakFeeMinor: z.number().int().min(0).optional(),
            externalFeeMinor: z.number().int().min(0).optional(),
            currencyCode: z.string().trim().length(3).optional(),
            pricingMode: z.enum(['FREE', 'FIXED', 'QUOTE_REQUIRED']).optional(),
            deliverableId: z.string().trim().max(160).nullable().optional(),
            notes: z.string().trim().max(1000).nullable().optional(),
          })
          .strict()
          .parse(req.body);
        const updated = await upsertSubServiceItem(cradle.prisma, {
          parentRequestId: record.id,
          studentId: record.studentReferenceId,
          subItemId: req.params.subItemId,
          ...body,
        });
        res.json({ data: updated });
      }),
    );

    router.post(
      '/requests/:requestId/requirements/review',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const body = z
          .object({
            requirementKey: z.string().trim().min(1).max(120),
            requirementLabel: z.string().trim().min(1).max(240),
            requirementSource: z.enum(['OFFICIAL_SOURCE', 'SERVICE']).optional(),
            status: z.enum(['APPROVED', 'REJECTED', 'REPLACEMENT_REQUESTED', 'MISSING']),
            reviewReason: z.string().trim().max(1500).optional(),
            notifyStudentInChat: z.boolean().default(true),
          })
          .strict()
          .parse(req.body);
        const serviceTitle = await resolveServiceTitle(record.serviceId);
        const saved = await reviewServiceRequestRequirement(cradle.prisma, {
          requestId: record.id,
          requestPublicId: record.publicId,
          serviceTitle,
          studentId: record.studentReferenceId,
          staffId: req.authUserId!,
          ...body,
        });
        res.json({ data: saved });
      }),
    );

    router.post(
      '/requests/:requestId/notifications',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        if (!cradle.prisma) throw new Error('SERVICE_BRIDGE_NOT_READY');
        const record = await scopedRequest(req);
        const body = z
          .object({
            title: z.string().trim().min(2).max(160),
            message: z.string().trim().min(2).max(2000),
            actionUrl: z.string().trim().max(400).optional(),
            alsoSendToConversation: z.boolean().default(false),
            idempotencyKey: z.string().trim().min(4).max(160).optional(),
          })
          .strict()
          .parse(req.body);
        const serviceTitle = await resolveServiceTitle(record.serviceId);
        const idemKey =
          body.idempotencyKey || req.header('Idempotency-Key') || `srv-notice-${randomUUID()}`;
        const result = await createCustomServiceNotification(cradle.prisma, {
          requestId: record.id,
          requestPublicId: record.publicId,
          serviceTitle,
          serviceStatus: record.status,
          studentId: record.studentReferenceId,
          actorId: req.authUserId!,
          title: body.title,
          message: body.message,
          actionUrl: body.actionUrl,
          alsoSendToConversation: body.alsoSendToConversation,
          idempotencyKey: idemKey,
        });
        res.status(201).json(result);
      }),
    );

    router.get(
      '/requests/:requestReference/quote',
      asyncHandler(async (req: Request, res: Response) => {
        await requirePermission(req, 'admin:finance:invoice:manage');
        await scopedRequest(req);
        res.json(
          await adminServiceFulfillmentUseCases.getRequestQuote(req.params.requestReference),
        );
      }),
    );
    router.get(
      '/requests/:requestReference',
      asyncHandler(async (req: Request, res: Response) => {
        const record = await scopedRequest(req);
        if (cradle.prisma) {
          const [identities, deliverablesCounts] = await Promise.all([
            resolveStudentIdentitiesMap(cradle.prisma, [record.studentReferenceId]),
            getDeliverablesCountByRequestIds(cradle.prisma, [record.id]),
          ]);
          const identity = identities.get(record.studentReferenceId);
          res.json({
            ...record,
            studentDisplayName: identity?.displayName ?? null,
            studentEmail: identity?.primaryEmail ?? null,
            deliverablesCount: deliverablesCounts.get(record.id) ?? 0,
          });
          return;
        }
        res.json(record);
      }),
    );

    router.post(
      '/requests/:requestId/transition',
      asyncHandler(async (req: Request, res: Response) => {
        await scopedRequest(req);
        const body = requestTransitionSchema.parse(req.body);
        res.json(
          await adminServiceFulfillmentUseCases.transitionRequest(
            req.params.requestId,
            body.status,
            body.expectedVersion,
            body.fulfillmentMetadata,
          ),
        );
      }),
    );

    router.post(
      '/requests/:requestId/provider',
      asyncHandler(async (req: Request, res: Response) => {
        await scopedRequest(req);
        const body = z
          .object({
            providerReferenceId: z.string().trim().min(1).max(200),
            expectedVersion: z.number().int().positive(),
          })
          .strict()
          .parse(req.body);
        res.json(
          await adminServiceFulfillmentUseCases.assignProvider(
            req.params.requestId,
            body.providerReferenceId,
            body.expectedVersion,
          ),
        );
      }),
    );

    router.post(
      '/requests/:requestId/finance-invoice',
      asyncHandler(async (req: Request, res: Response) => {
        if (!req.authUserId) throw new Error('ADMIN_AUTHENTICATION_REQUIRED');
        await scopedRequest(req);
        const body = requestInvoiceSchema.parse(req.body);
        res.status(201).json(
          await adminServiceFulfillmentUseCases.createFinanceInvoice({
            requestId: req.params.requestId,
            actorId: req.authUserId,
            ...body,
          }),
        );
      }),
    );

    router.get(
      '/:id',
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await adminServiceCatalogUseCases.getService(req.params.id));
      }),
    );

    router.patch(
      '/:id',
      asyncHandler(async (req: Request, res: Response) => {
        const { expectedVersion, ...updates } = updateBodySchema.parse(req.body);
        res.json(
          await adminServiceCatalogUseCases.updateService(
            req.params.id,
            updates as UpdateServiceCatalogItemDto,
            expectedVersion,
            req.authUserId,
          ),
        );
      }),
    );

    router.post(
      '/:id/mark-ready',
      asyncHandler(async (req: Request, res: Response) => {
        const { expectedVersion } = expectedVersionSchema.parse(req.body);
        res.json(
          await adminServiceCatalogUseCases.markReadyToReview(req.params.id, expectedVersion),
        );
      }),
    );

    const reviewBody = z
      .object({
        expectedVersion: z.number().int().positive(),
        reason: z.string().trim().min(3).max(500),
        checklist: z
          .object({
            legal: z.literal(true),
            provider: z.literal(true),
            price: z.literal(true),
            privacy: z.literal(true),
            availability: z.literal(true),
            language: z.literal(true),
          })
          .strict(),
      })
      .strict();
    router.post(
      '/:id/mark-publishable',
      asyncHandler(async (req: Request, res: Response) => {
        const { expectedVersion } = reviewBody.parse(req.body);
        res.json(
          await adminServiceCatalogUseCases.markReadyToPublish(
            req.params.id,
            expectedVersion,
            req.authUserId,
            reviewBody.parse(req.body),
          ),
        );
      }),
    );

    router.post(
      '/:id/publish',
      asyncHandler(async (req: Request, res: Response) => {
        const { expectedVersion } = expectedVersionSchema.parse(req.body);
        res.json(await adminServiceCatalogUseCases.publish(req.params.id, expectedVersion));
      }),
    );

    router.post(
      '/:id/unpublish',
      asyncHandler(async (req: Request, res: Response) => {
        const { expectedVersion } = expectedVersionSchema.parse(req.body);
        res.json(await adminServiceCatalogUseCases.unpublish(req.params.id, expectedVersion));
      }),
    );

    router.post(
      '/:id/reject',
      asyncHandler(async (req: Request, res: Response) => {
        const { expectedVersion } = expectedVersionSchema.parse(req.body);
        res.json(await adminServiceCatalogUseCases.reject(req.params.id, expectedVersion));
      }),
    );

    router.post(
      '/:id/archive',
      asyncHandler(async (req: Request, res: Response) => {
        const { expectedVersion } = expectedVersionSchema.parse(req.body);
        res.json(await adminServiceCatalogUseCases.archive(req.params.id, expectedVersion));
      }),
    );

    router.use((err: any, req: Request, res: Response, next: NextFunction) => {
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: 'Validation Error', details: err.issues });
      }
      const allowed = new Set([
        'SERVICE_AND_PACKAGE_MUTUALLY_EXCLUSIVE',
        'SERVICE_APPOINTMENT_POLICY_REQUIRED',
        'SERVICE_APPROVED_PRICING_REQUIRED',
        'SERVICE_BOOKING_ACTIVE_PRICING_REQUIRED',
        'SERVICE_BOOKING_BEFORE_INVOICE_REQUIRED',
        'SERVICE_BOOKING_HOLD_EXPIRED',
        'SERVICE_BOOKING_NOT_CONFIRMED',
        'SERVICE_BOOKING_NOT_FOUND',
        'SERVICE_BOOKING_PAYLOAD_CONFLICT',
        'SERVICE_BOOKING_PROVIDER_SCOPE_MISMATCH',
        'SERVICE_BOOKING_REQUEST_MISMATCH',
        'SERVICE_BOOKING_REQUEST_REQUIRED',
        'SERVICE_BOOKING_REQUIRED',
        'SERVICE_BOOKING_SLOT_ALREADY_STARTED',
        'SERVICE_BOOKING_SLOT_PROVIDER_MISMATCH',
        'SERVICE_BOOKING_SLOT_SERVICE_MISMATCH',
        'SERVICE_BOOKING_SLOT_UNAVAILABLE',
        'SERVICE_BOOKING_STUDENT_REQUIRED',
        'SERVICE_BOOKING_TRANSITION_INVALID',
        'SERVICE_DELIVERY_ARTIFACT_METADATA_REQUIRED',
        'SERVICE_DELIVERY_ARTIFACT_TYPE_INVALID',
        'SERVICE_DELIVERY_POLICY_REQUIRED',
        'SERVICE_DELIVERY_REVIEW_REQUIRED',
        'SERVICE_DELIVERY_WORKFLOW_MISMATCH',
        'SERVICE_DISCOUNT_CURRENCY_MISMATCH',
        'SERVICE_DISCOUNT_FIXED_VALUE_INVALID',
        'SERVICE_DISCOUNT_MAX_REDEMPTIONS_INVALID',
        'SERVICE_DISCOUNT_NOT_ACTIVE',
        'SERVICE_DISCOUNT_PERCENTAGE_INVALID',
        'SERVICE_DISCOUNT_SCOPE_MISMATCH',
        'SERVICE_DISCOUNT_WINDOW_INVALID',
        'SERVICE_EXPECTED_VERSION_REQUIRED',
        'SERVICE_FINANCE_CANCELLATION_PENDING',
        'SERVICE_FINANCE_INVOICE_REQUIRED',
        'SERVICE_FINANCIAL_CLEARANCE_REQUIRED',
        'SERVICE_FREE_INVOICE_FORBIDDEN',
        'SERVICE_FREE_POLICY_REQUIRED',
        'SERVICE_FULFILLMENT_POLICY_REQUIRED',
        'SERVICE_IDEMPOTENCY_KEY_REQUIRED',
        'SERVICE_IDEMPOTENCY_PAYLOAD_CONFLICT',
        'SERVICE_INDEPENDENT_REVIEW_REQUIRED',
        'SERVICE_INPUT_CONSENT_REQUIRED',
        'SERVICE_INPUT_RAW_URL_FORBIDDEN',
        'SERVICE_INPUT_REQUIRED',
        'SERVICE_INPUT_SCHEMA_INVALID',
        'SERVICE_INPUT_SCHEMA_REQUIRED',
        'SERVICE_INPUT_TOO_LARGE',
        'SERVICE_INPUT_TYPE_INVALID',
        'SERVICE_INPUT_UNKNOWN_FIELD',
        'SERVICE_INVOICE_LINK_PENDING',
        'SERVICE_MAINTENANCE_LIMIT_INVALID',
        'SERVICE_MONEY_MINOR_UNITS_INVALID',
        'SERVICE_NOT_AVAILABLE',
        'SERVICE_NOT_FOUND',
        'SERVICE_NOT_PUBLISHED',
        'SERVICE_OPERATIONS_AUDIT_REQUIRED',
        'SERVICE_OPERATIONS_NOT_CONFIGURED',
        'SERVICE_OR_PACKAGE_REQUIRED',
        'SERVICE_PACKAGE_CONSENT_REQUIRED',
        'SERVICE_PACKAGE_DELIVERY_POLICY_REQUIRED',
        'SERVICE_PACKAGE_ITEM_NOT_PUBLISHED',
        'SERVICE_PACKAGE_ITEM_REQUIRED',
        'SERVICE_PACKAGE_NAME_REQUIRED',
        'SERVICE_PACKAGE_NOT_ACTIVE',
        'SERVICE_PACKAGE_NOT_DRAFT',
        'SERVICE_PACKAGE_NOT_FOUND',
        'SERVICE_PACKAGE_QUANTITY_INVALID',
        'SERVICE_PACKAGE_SEQUENCE_INVALID',
        'SERVICE_PRICE_QUOTE_MISMATCH',
        'SERVICE_PRICING_ACTIVE_VERSION_EXISTS',
        'SERVICE_PRICING_AMOUNT_INVALID',
        'SERVICE_PRICING_CURRENCY_INVALID',
        'SERVICE_PRICING_EFFECTIVE_WINDOW_INVALID',
        'SERVICE_PRICING_NOT_DRAFT',
        'SERVICE_PRICING_NOT_FOUND',
        'SERVICE_PRICING_REQUIRED',
        'SERVICE_PRICING_SCALE_INVALID',
        'SERVICE_PROMOTION_DISCOUNT_NOT_FOUND',
        'SERVICE_PROMOTION_DISCOUNT_SCOPE_MISMATCH',
        'SERVICE_PROMOTION_NAME_REQUIRED',
        'SERVICE_PROMOTION_NOT_ACTIVATABLE',
        'SERVICE_PROMOTION_NOT_ACTIVE',
        'SERVICE_PROMOTION_NOT_FOUND',
        'SERVICE_PROMOTION_SCOPE_MISMATCH',
        'SERVICE_PROMOTION_WINDOW_INVALID',
        'SERVICE_PROVIDER_ACCREDITATION_REQUIRED',
        'SERVICE_PROVIDER_CAPACITY_INVALID',
        'SERVICE_PROVIDER_COUNTRY_MISMATCH',
        'SERVICE_PROVIDER_NAME_REQUIRED',
        'SERVICE_PROVIDER_NOT_FOUND',
        'SERVICE_PROVIDER_NOT_QUALIFIED',
        'SERVICE_PROVIDER_REFERENCE_REQUIRED',
        'SERVICE_PROVIDER_REQUIRED',
        'SERVICE_PROVIDER_RETIRED',
        'SERVICE_PROVIDER_REVIEW_REQUIRED',
        'SERVICE_PROVIDER_SERVICE_NOT_SUPPORTED',
        'SERVICE_PROVIDER_SUPPORTED_SERVICE_REQUIRED',
        'SERVICE_PUBLICATION_TRANSITION_NOT_ALLOWED',
        'SERVICE_PUBLISHED_UPDATE_INCOMPLETE',
        'SERVICE_REFERENCE_GATEWAY_REQUIRED',
        'SERVICE_REQUEST_EXPECTED_VERSION_REQUIRED',
        'SERVICE_REQUEST_NOT_FOUND',
        'SERVICE_REQUEST_NOT_INVOICEABLE',
        'SERVICE_REQUEST_PROVIDER_ASSIGNMENT_CLOSED',
        'SERVICE_REQUEST_REFERENCE_REQUIRED',
        'SERVICE_REQUEST_VERSION_CONFLICT',
        'SERVICE_REVIEW_EVIDENCE_REQUIRED',
        'SERVICE_REVIEW_STALE',
        'SERVICE_REVIEW_TRANSITION_NOT_ALLOWED',
        'SERVICE_SECURE_DELIVERY_NOT_CONFIGURED',
        'SERVICE_SLA_REQUIRED',
        'SERVICE_SLOT_CAPACITY_INVALID',
        'SERVICE_SLOT_SERVICE_NOT_FOUND',
        'SERVICE_SLOT_TIMEZONE_PROVIDER_MISMATCH',
        'SERVICE_SLOT_WINDOW_INVALID',
        'SERVICE_SUPPORT_TRIAGE_NOT_CONFIGURED',
        'SERVICE_SUPPORT_TRIAGE_QUERY_INVALID',
        'SERVICE_TIMEZONE_INVALID',
        'SERVICE_TRANSLATIONS_REQUIRED',
        'SERVICE_WORKFLOW_ACTIVE_DEFINITION_REQUIRED',
        'SERVICE_WORKFLOW_ACTIVE_VERSION_EXISTS',
        'SERVICE_WORKFLOW_DEFINITION_INVALID',
        'SERVICE_WORKFLOW_DEFINITION_NOT_DRAFT',
        'SERVICE_WORKFLOW_DEFINITION_NOT_FOUND',
        'SERVICE_WORKFLOW_EXECUTION_NOT_FOUND',
        'SERVICE_WORKFLOW_EXECUTION_REQUIRED',
        'SERVICE_WORKFLOW_SLA_INVALID',
        'SERVICE_WORKFLOW_STEP_INVALID',
        'SERVICE_AND_PACKAGE_MUTUALLY_EXCLUSIVE',
        'SERVICE_BOOKING_ACTIVE_PRICING_REQUIRED',
        'SERVICE_BOOKING_CAPACITY_AUTHORITY_MISSING',
        'SERVICE_BOOKING_CAPACITY_CONFLICT',
        'SERVICE_BOOKING_CAPACITY_EXHAUSTED',
        'SERVICE_BOOKING_HOLD_EXPIRED',
        'SERVICE_BOOKING_NOT_CONFIRMED',
        'SERVICE_BOOKING_NOT_FOUND',
        'SERVICE_BOOKING_PAYLOAD_CONFLICT',
        'SERVICE_BOOKING_PRICING_SNAPSHOT_STALE',
        'SERVICE_BOOKING_PROVIDER_SCOPE_MISMATCH',
        'SERVICE_BOOKING_REQUEST_MISMATCH',
        'SERVICE_BOOKING_REQUEST_REQUIRED',
        'SERVICE_BOOKING_SLOT_ALREADY_STARTED',
        'SERVICE_BOOKING_SLOT_PROVIDER_MISMATCH',
        'SERVICE_BOOKING_SLOT_SERVICE_MISMATCH',
        'SERVICE_BOOKING_SLOT_UNAVAILABLE',
        'SERVICE_BOOKING_STUDENT_REQUIRED',
        'SERVICE_BOOKING_TRANSACTION_REQUIRED',
        'SERVICE_BOOKING_TRANSITION_INVALID',
        'SERVICE_DELIVERY_ARTIFACT_METADATA_REQUIRED',
        'SERVICE_DELIVERY_ARTIFACT_TYPE_INVALID',
        'SERVICE_DELIVERY_REVIEW_REQUIRED',
        'SERVICE_DELIVERY_WORKFLOW_MISMATCH',
        'SERVICE_DISCOUNT_ATOMIC_REDEMPTION_CONFLICT',
        'SERVICE_DISCOUNT_CURRENCY_MISMATCH',
        'SERVICE_DISCOUNT_FIXED_VALUE_INVALID',
        'SERVICE_DISCOUNT_MAX_REDEMPTIONS_INVALID',
        'SERVICE_DISCOUNT_NOT_ACTIVE',
        'SERVICE_DISCOUNT_PERCENTAGE_INVALID',
        'SERVICE_DISCOUNT_REDEMPTION_LIMIT_REACHED',
        'SERVICE_DISCOUNT_SCOPE_MISMATCH',
        'SERVICE_DISCOUNT_WINDOW_INVALID',
        'SERVICE_FINANCE_CANCELLATION_PENDING',
        'SERVICE_FINANCIAL_CLEARANCE_REQUIRED',
        'SERVICE_INDEPENDENT_REVIEW_REQUIRED',
        'SERVICE_MONEY_MINOR_UNITS_INVALID',
        'SERVICE_NOT_FOUND',
        'SERVICE_NOT_PUBLISHED',
        'SERVICE_OPERATIONS_AUDIT_REQUIRED',
        'SERVICE_OPERATIONS_NOT_CONFIGURED',
        'SERVICE_OPERATION_EXPECTED_VERSION_REQUIRED',
        'SERVICE_OPERATION_QUERY_INVALID',
        'SERVICE_OPERATION_TERMINAL',
        'SERVICE_OPERATION_VERSION_CONFLICT',
        'SERVICE_OR_PACKAGE_REQUIRED',
        'SERVICE_PACKAGE_ITEM_REQUIRED',
        'SERVICE_PACKAGE_NAME_REQUIRED',
        'SERVICE_PACKAGE_NOT_ACTIVE',
        'SERVICE_PACKAGE_NOT_DRAFT',
        'SERVICE_PACKAGE_NOT_FOUND',
        'SERVICE_PACKAGE_QUANTITY_INVALID',
        'SERVICE_PACKAGE_SEQUENCE_INVALID',
        'SERVICE_PRICING_ACTIVE_VERSION_EXISTS',
        'SERVICE_PRICING_AMOUNT_INVALID',
        'SERVICE_PRICING_CURRENCY_INVALID',
        'SERVICE_PRICING_EFFECTIVE_WINDOW_INVALID',
        'SERVICE_PRICING_NOT_DRAFT',
        'SERVICE_PRICING_NOT_FOUND',
        'SERVICE_PRICING_SCALE_INVALID',
        'SERVICE_PROMOTION_DISCOUNT_NOT_FOUND',
        'SERVICE_PROMOTION_DISCOUNT_SCOPE_MISMATCH',
        'SERVICE_PROMOTION_NAME_REQUIRED',
        'SERVICE_PROMOTION_NOT_ACTIVATABLE',
        'SERVICE_PROMOTION_NOT_ACTIVE',
        'SERVICE_PROMOTION_NOT_FOUND',
        'SERVICE_PROMOTION_SCOPE_MISMATCH',
        'SERVICE_PROMOTION_WINDOW_INVALID',
        'SERVICE_PROVIDER_ACCREDITATION_REQUIRED',
        'SERVICE_PROVIDER_CAPACITY_INVALID',
        'SERVICE_PROVIDER_CONCURRENT_CAPACITY_EXHAUSTED',
        'SERVICE_PROVIDER_NAME_REQUIRED',
        'SERVICE_PROVIDER_NOT_FOUND',
        'SERVICE_PROVIDER_NOT_QUALIFIED',
        'SERVICE_PROVIDER_RETIRED',
        'SERVICE_PROVIDER_SERVICE_NOT_SUPPORTED',
        'SERVICE_PROVIDER_SUPPORTED_SERVICE_REQUIRED',
        'SERVICE_SLOT_CAPACITY_INVALID',
        'SERVICE_SLOT_SERVICE_NOT_FOUND',
        'SERVICE_SLOT_TIMEZONE_PROVIDER_MISMATCH',
        'SERVICE_SLOT_WINDOW_INVALID',
        'SERVICE_TIMEZONE_INVALID',
        'SERVICE_WORKFLOW_ACTIVE_DEFINITION_REQUIRED',
        'SERVICE_WORKFLOW_ACTIVE_VERSION_EXISTS',
        'SERVICE_WORKFLOW_DEFINITION_INVALID',
        'SERVICE_WORKFLOW_DEFINITION_NOT_DRAFT',
        'SERVICE_WORKFLOW_DEFINITION_NOT_FOUND',
        'SERVICE_WORKFLOW_EXECUTION_NOT_FOUND',
        'SERVICE_WORKFLOW_EXECUTION_REQUIRED',
        'SERVICE_WORKFLOW_SLA_INVALID',
        'SERVICE_WORKFLOW_STEP_INVALID',
        'SERVICE_PROVIDER_REVIEW_REQUIRED',
        'SERVICE_PACKAGE_DELIVERY_POLICY_REQUIRED',
        'SERVICE_REVIEW_EVIDENCE_REQUIRED',
        'SERVICE_PROVIDER_CAPACITY_EXHAUSTED',
        'SERVICE_ACCESS_DENIED',
        'SERVICE_AND_PACKAGE_MUTUALLY_EXCLUSIVE',
        'SERVICE_APPOINTMENT_POLICY_REQUIRED',
        'SERVICE_APPROVED_PRICING_REQUIRED',
        'SERVICE_AUTHENTICATION_REQUIRED',
        'SERVICE_BOOKING_ACTIVE_PRICING_REQUIRED',
        'SERVICE_BOOKING_NOT_FOUND',
        'SERVICE_BOOKING_PROVIDER_SCOPE_MISMATCH',
        'SERVICE_BOOKING_SLOT_ALREADY_STARTED',
        'SERVICE_BOOKING_SLOT_PROVIDER_MISMATCH',
        'SERVICE_BOOKING_SLOT_SERVICE_MISMATCH',
        'SERVICE_BOOKING_SLOT_UNAVAILABLE',
        'SERVICE_BOOKING_STUDENT_REQUIRED',
        'SERVICE_DELIVERY_ARTIFACT_METADATA_REQUIRED',
        'SERVICE_DELIVERY_POLICY_REQUIRED',
        'SERVICE_DELIVERY_REVIEW_REQUIRED',
        'SERVICE_DISCOUNT_CURRENCY_MISMATCH',
        'SERVICE_DISCOUNT_FIXED_VALUE_INVALID',
        'SERVICE_DISCOUNT_MAX_REDEMPTIONS_INVALID',
        'SERVICE_DISCOUNT_NOT_ACTIVE',
        'SERVICE_DISCOUNT_PERCENTAGE_INVALID',
        'SERVICE_DISCOUNT_SCOPE_MISMATCH',
        'SERVICE_DISCOUNT_WINDOW_INVALID',
        'SERVICE_DURABLE_OUTBOX_REQUIRED',
        'SERVICE_EXPECTED_VERSION_REQUIRED',
        'SERVICE_FINANCE_CANCELLATION_PENDING',
        'SERVICE_FINANCE_INVOICE_REQUIRED',
        'SERVICE_FINANCE_ORIGIN_MISMATCH',
        'SERVICE_FINANCIAL_CLEARANCE_REQUIRED',
        'SERVICE_FREE_INVOICE_FORBIDDEN',
        'SERVICE_FULFILLMENT_POLICY_REQUIRED',
        'SERVICE_IDEMPOTENCY_KEY_REQUIRED',
        'SERVICE_IDEMPOTENCY_PAYLOAD_CONFLICT',
        'SERVICE_INDEPENDENT_REVIEW_REQUIRED',
        'SERVICE_INPUT_CONSENT_REQUIRED',
        'SERVICE_INPUT_RAW_URL_FORBIDDEN',
        'SERVICE_INPUT_REQUIRED',
        'SERVICE_INPUT_SCHEMA_INVALID',
        'SERVICE_INPUT_SCHEMA_REQUIRED',
        'SERVICE_INPUT_TOO_LARGE',
        'SERVICE_INPUT_TYPE_INVALID',
        'SERVICE_INPUT_UNKNOWN_FIELD',
        'SERVICE_INVOICE_LINK_PENDING',
        'SERVICE_MONEY_MINOR_UNITS_INVALID',
        'SERVICE_NOT_AVAILABLE',
        'SERVICE_NOT_FOUND',
        'SERVICE_NOT_PUBLISHED',
        'SERVICE_OPERATIONS_NOT_CONFIGURED',
        'SERVICE_OR_PACKAGE_REQUIRED',
        'SERVICE_PACKAGE_ITEM_REQUIRED',
        'SERVICE_PACKAGE_NAME_REQUIRED',
        'SERVICE_PACKAGE_NOT_ACTIVE',
        'SERVICE_PACKAGE_NOT_DRAFT',
        'SERVICE_PACKAGE_NOT_FOUND',
        'SERVICE_PACKAGE_QUANTITY_INVALID',
        'SERVICE_PACKAGE_SEQUENCE_INVALID',
        'SERVICE_PRICE_QUOTE_MISMATCH',
        'SERVICE_PRICING_ACTIVE_VERSION_EXISTS',
        'SERVICE_PRICING_AMOUNT_INVALID',
        'SERVICE_PRICING_CURRENCY_INVALID',
        'SERVICE_PRICING_EFFECTIVE_WINDOW_INVALID',
        'SERVICE_PRICING_NOT_DRAFT',
        'SERVICE_PRICING_NOT_FOUND',
        'SERVICE_PRICING_REQUIRED',
        'SERVICE_PRICING_SCALE_INVALID',
        'SERVICE_PROMOTION_DISCOUNT_NOT_FOUND',
        'SERVICE_PROMOTION_DISCOUNT_SCOPE_MISMATCH',
        'SERVICE_PROMOTION_NAME_REQUIRED',
        'SERVICE_PROMOTION_NOT_ACTIVATABLE',
        'SERVICE_PROMOTION_NOT_ACTIVE',
        'SERVICE_PROMOTION_NOT_FOUND',
        'SERVICE_PROMOTION_SCOPE_MISMATCH',
        'SERVICE_PROMOTION_WINDOW_INVALID',
        'SERVICE_PROVIDER_CAPACITY_INVALID',
        'SERVICE_PROVIDER_COUNTRY_MISMATCH',
        'SERVICE_PROVIDER_NAME_REQUIRED',
        'SERVICE_PROVIDER_NOT_FOUND',
        'SERVICE_PROVIDER_NOT_QUALIFIED',
        'SERVICE_PROVIDER_REFERENCE_REQUIRED',
        'SERVICE_PROVIDER_REQUIRED',
        'SERVICE_PROVIDER_RETIRED',
        'SERVICE_PROVIDER_SERVICE_NOT_SUPPORTED',
        'SERVICE_PROVIDER_SUPPORTED_SERVICE_REQUIRED',
        'SERVICE_PUBLICATION_TRANSITION_NOT_ALLOWED',
        'SERVICE_PUBLISHED_UPDATE_INCOMPLETE',
        'SERVICE_REQUEST_EXPECTED_VERSION_REQUIRED',
        'SERVICE_REQUEST_NOT_FOUND',
        'SERVICE_REQUEST_NOT_INVOICEABLE',
        'SERVICE_REQUEST_PROVIDER_ASSIGNMENT_CLOSED',
        'SERVICE_REQUEST_REFERENCE_REQUIRED',
        'SERVICE_REQUEST_VERSION_CONFLICT',
        'SERVICE_REVIEW_STALE',
        'SERVICE_REVIEW_TRANSITION_NOT_ALLOWED',
        'SERVICE_SLA_REQUIRED',
        'SERVICE_SLOT_CAPACITY_INVALID',
        'SERVICE_SLOT_SERVICE_NOT_FOUND',
        'SERVICE_SLOT_TIMEZONE_PROVIDER_MISMATCH',
        'SERVICE_SLOT_WINDOW_INVALID',
        'SERVICE_SUPPORT_TRIAGE_COUNT_OVERFLOW',
        'SERVICE_SUPPORT_TRIAGE_NOT_CONFIGURED',
        'SERVICE_SUPPORT_TRIAGE_QUERY_INVALID',
        'SERVICE_TIMEZONE_INVALID',
        'SERVICE_TRANSLATIONS_REQUIRED',
        'SERVICE_VERSION_CONFLICT',
        'SERVICE_WORKFLOW_ACTIVE_DEFINITION_REQUIRED',
        'SERVICE_WORKFLOW_ACTIVE_VERSION_EXISTS',
        'SERVICE_WORKFLOW_DEFINITION_INVALID',
        'SERVICE_WORKFLOW_DEFINITION_NOT_DRAFT',
        'SERVICE_WORKFLOW_DEFINITION_NOT_FOUND',
        'SERVICE_WORKFLOW_SLA_INVALID',
        'SERVICE_WORKFLOW_STEP_INVALID',
        'SERVICE_BRIDGE_NOT_READY',
        'SERVICE_DELIVERABLE_NOT_FOUND',
        'SERVICE_DELIVERABLE_INVALID_INPUT',
        'SUPPORT_MESSAGE_BODY_INVALID',
        'SUPPORT_ATTACHMENT_TYPE_UNSUPPORTED',
        'SUPPORT_ATTACHMENT_SIZE_INVALID',
        'SUPPORT_ATTACHMENT_SIGNATURE_INVALID',
      ]);
      const code = ['P2002', 'P2034'].includes(err.code)
        ? 'SERVICE_OPERATION_VERSION_CONFLICT'
        : err.code === 'P2025'
          ? 'SERVICE_VERSION_CONFLICT'
          : allowed.has(err.message)
            ? err.message
            : 'SERVICE_OPERATION_FAILED';
      const status =
        code === 'SERVICE_OPERATION_FAILED'
          ? 500
          : code === 'SERVICE_AUTHENTICATION_REQUIRED'
            ? 401
            : code === 'SERVICE_ACCESS_DENIED'
              ? 403
              : code.includes('NOT_FOUND')
                ? 404
                : /CONFLICT|PENDING|CLEARANCE|REVIEW|INVOICE|NOT_/.test(code)
                  ? 409
                  : 422;
      res.status(status).json({ error: code, correlationId: req.headers['x-correlation-id'] });
    });

    return router;
  }
}
