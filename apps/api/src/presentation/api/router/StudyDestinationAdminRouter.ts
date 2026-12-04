import type {} from '../../middleware/AuthMiddleware.js';
import { SecurityMiddlewareFactory } from '../../security/SecurityMiddlewareFactory.js';
import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import {
  AuthorizationEvaluatorService,
  StudyDestinationCompletenessStatus,
  StudyDestinationLivingCostTier,
  StudyDestinationStatus,
  STUDY_DESTINATION_READINESS_KEYS,
} from '@manaratak/domain';
import { CrossDomainGraphReadService, StudyDestinationUseCases } from '@manaratak/application';

const stringList = z.array(z.string().trim().min(1)).max(100);
const costHighlights = z
  .array(
    z.object({
      label: z.string().trim().min(1).max(160),
      value: z.string().trim().min(1).max(240),
    }),
  )
  .max(50);
const officialLinks = z
  .array(
    z.object({
      labelAr: z.string().trim().min(1).max(160),
      labelEn: z.string().max(160).optional(),
      url: z.string().url(),
      category: z.enum([
        'GOVERNMENT_STUDY',
        'IMMIGRATION_VISA',
        'EDUCATION_AUTHORITY',
        'SCHOLARSHIP_PORTAL',
        'COST_OF_LIVING',
        'STUDENT_SUPPORT',
        'OTHER',
      ]),
      noteAr: z.string().trim().max(500).optional(),
      noteEn: z.string().max(500).optional(),
    }),
  )
  .max(50);
const evidenceSources = z
  .array(
    z.object({
      label: z.string().trim().min(1).max(200),
      url: z.string().url(),
      sourceType: z.enum([
        'GOVERNMENT',
        'OFFICIAL_EDUCATION_AUTHORITY',
        'OFFICIAL_IMMIGRATION',
        'OFFICIAL_STATISTICS',
        'OTHER_OFFICIAL',
      ]),
      }).strict(),
  )
  .max(50);

const guideSectionsSchema = z
  .object({
    templateVersion: z.string().trim().max(80).optional(),
    countryIdentity: z
      .object({
        officialNameAr: z.string().trim().max(300).optional(),
        officialNameEn: z.string().trim().max(300).optional(),
        capitalAr: z.string().trim().max(160).optional(),
        locationAr: z.string().trim().max(240).optional(),
        currencyLabelAr: z.string().trim().max(240).optional(),
        officialLanguageAr: z.string().trim().max(300).optional(),
        studyLanguageLabelAr: z.string().trim().max(300).optional(),
        lastReviewedLabelAr: z.string().trim().max(160).optional(),
      })
      .strict()
      .optional(),
    degreeTracks: z
      .object({
        introAr: z.string().max(6000).optional(),
        rows: z
          .array(
            z
              .object({
                track: z.string().trim().min(1).max(200),
                duration: z.string().trim().max(300),
                language: z.string().trim().max(400),
                tuition: z.string().trim().max(500),
              })
              .strict(),
          )
          .max(20),
        notableFieldsAr: z.string().max(4000).optional(),
        extraNotesAr: z.string().max(6000).optional(),
      })
      .strict()
      .optional(),
    admissionDetails: z
      .object({
        introAr: z.string().max(6000).optional(),
        documentsAr: z.array(z.string().trim().min(1).max(1500)).max(40),
        deadlinesNoteAr: z.string().max(4000).optional(),
        extraNotesAr: z.string().max(6000).optional(),
      })
      .strict()
      .optional(),
    tuitionByField: z
      .object({
        introAr: z.string().max(6000).optional(),
        currencyHeaderAr: z.string().trim().max(240).optional(),
        rows: z
          .array(
            z
              .object({
                field: z.string().trim().min(1).max(300),
                cost: z.string().trim().min(1).max(500),
                note: z.string().trim().max(500).optional(),
              })
              .strict(),
          )
          .max(40),
        footerNoteAr: z.string().max(4000).optional(),
      })
      .strict()
      .optional(),
    livingBudget: z
      .object({
        introAr: z.string().max(6000).optional(),
        rows: z
          .array(
            z
              .object({
                item: z.string().trim().min(1).max(300),
                monthlyCost: z.string().trim().min(1).max(400),
              })
              .strict(),
          )
          .max(30),
        footerNoteAr: z.string().max(4000).optional(),
      })
      .strict()
      .optional(),
    visaDetails: z
      .object({
        summaryAr: z.string().max(12000).optional(),
        requirementsAr: z.array(z.string().trim().min(1).max(1500)).max(40).optional(),
        extraNotesAr: z.string().max(12000).optional(),
      })
      .strict()
      .optional(),
    studentCities: z
      .array(
        z
          .object({
            nameAr: z.string().trim().min(1).max(160),
            regionAr: z.string().trim().max(200).optional(),
            summaryAr: z.string().trim().min(1).max(2500),
          })
          .strict(),
      )
      .max(20)
      .optional(),
    studentLifeAndWork: z
      .object({
        lifeSummaryAr: z.string().max(8000).optional(),
        workRulesAr: z.string().max(8000).optional(),
        extraNotesAr: z.string().max(8000).optional(),
      })
      .strict()
      .optional(),
    recognitionAndPostGrad: z
      .object({
        recognitionAr: z.string().max(8000).optional(),
        postGradWorkAr: z.string().max(8000).optional(),
        extraNotesAr: z.string().max(8000).optional(),
      })
      .strict()
      .optional(),
    applicationRoadmap: z
      .object({
        steps: z
          .array(
            z
              .object({
                stepNumber: z.number().int().min(1).max(30),
                titleAr: z.string().trim().min(1).max(240),
                detailAr: z.string().trim().max(2000),
              })
              .strict(),
          )
          .max(25),
        timelineNoteAr: z.string().max(4000).optional(),
      })
      .strict()
      .optional(),
    faqItems: z
      .array(
        z
          .object({
            questionAr: z.string().trim().min(1).max(500),
            answerAr: z.string().trim().min(1).max(3000),
          })
          .strict(),
      )
      .max(40)
      .optional(),
    officialSourceGroups: z
      .array(
        z
          .object({
            categoryAr: z.string().trim().min(1).max(200),
            links: z
              .array(
                z
                  .object({
                    labelAr: z.string().trim().min(1).max(240),
                    url: z.string().url().max(2000),
                  })
                  .strict(),
              )
              .max(30),
          })
          .strict(),
      )
      .max(20)
      .optional(),
    lastReviewedNoteAr: z.string().trim().max(300).optional(),
  })
  .strict();

export class StudyDestinationAdminRouter {
  public static create(cradle: {
    studyDestinationUseCases: StudyDestinationUseCases;
    crossDomainGraphReadService: CrossDomainGraphReadService;
  },
    evaluatorOverride?: AuthorizationEvaluatorService,
  ): Router {
    const router = Router();
    const { studyDestinationUseCases, crossDomainGraphReadService } = cradle;
    const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) =>
      Promise.resolve(fn(req, res, next)).catch(next);

    const guard = (action: string) =>
      SecurityMiddlewareFactory.createAdminPermissionGuard(
        'admin:study-destinations:' + action,
        evaluatorOverride,
      );
    const commandSchema = z.object({
      expectedRevision: z.number().int().nonnegative().optional(),
      reason: z.string().trim().min(1).max(2000).optional(),
    });
    const context = (req: Request) => {
      if (!req.authUserId) throw new Error('STUDY_DESTINATION_ACTOR_REASON_REQUIRED');
      const body = commandSchema.parse(req.body ?? {}),
        header = req.get('If-Match');
      const expectedRevision =
        header && /^(?:"[0-9]+"|[0-9]+)$/.test(header)
          ? Number(header.replace(/"/g, ''))
          : body.expectedRevision;
      if (
        header &&
        (!/^(?:"[0-9]+"|[0-9]+)$/.test(header) ||
          (body.expectedRevision !== undefined && body.expectedRevision !== expectedRevision))
      )
        throw new Error('STUDY_DESTINATION_PRECONDITION_REQUIRED');
      if (!Number.isSafeInteger(expectedRevision))
        throw new Error('STUDY_DESTINATION_PRECONDITION_REQUIRED');
      return {
        actorId: req.authUserId,
        reason: z
          .string()
          .trim()
          .min(1)
          .max(2000)
          .parse(req.get('X-Review-Reason') ?? body.reason),
        expectedRevision: expectedRevision!,
        correlationId: req.get('X-Correlation-Id'),
      };
    };
    const decisionSchema = z
      .object({
        fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
        authorities: z
          .array(
            z
              .object({
                origin: z.string().url().max(500),
                authorityName: z.string().trim().min(1).max(200),
                evidenceUrl: z.string().url().max(2000),
                exceptionReason: z.string().trim().min(30).max(2000).optional(),
              })
              .strict(),
          )
          .min(1)
          .max(100),
      })
      .strict();

    const listSchema = z.object({
      q: z.string().trim().max(200).optional(),
      region: z.string().trim().max(100).optional(),
      missingCheck: z.enum(STUDY_DESTINATION_READINESS_KEYS).optional(),
      status: z.preprocess(
        (value) => (value === '' || value === 'ALL' || value === 'all' ? undefined : value),
        z.union([z.nativeEnum(StudyDestinationStatus), z.literal('NO_PROFILE')]).optional(),
      ),
      completenessStatus: z.nativeEnum(StudyDestinationCompletenessStatus).optional(),
      page: z.coerce.number().int().min(1).optional(),
      pageSize: z.coerce.number().int().min(1).max(100).optional(),
    });

    const profileSchema = z
      .object({
        expectedUpdatedAt: z.string().datetime().optional(),
        cityReferenceIds: z.array(z.string().uuid()).max(25).optional(),
        overviewAr: z.string().max(12000).nullable().optional(),
        overviewEn: z.string().max(12000).nullable().optional(),
        studySystemSummaryAr: z.string().max(12000).nullable().optional(),
        studySystemSummaryEn: z.string().max(12000).nullable().optional(),
        admissionHighlightsAr: stringList.optional(),
        admissionHighlightsEn: z.array(z.string().min(1)).max(100).optional(),
        visaSummaryAr: z.string().max(12000).nullable().optional(),
        visaSummaryEn: z.string().max(12000).nullable().optional(),
        visaRequirementsAr: stringList.optional(),
        visaRequirementsEn: z.array(z.string().min(1)).max(100).optional(),
        visaOfficialUrl: z.string().url().nullable().optional(),
        livingCostTier: z.nativeEnum(StudyDestinationLivingCostTier).nullable().optional(),
        averageMonthlyLivingCostMin: z.number().nonnegative().nullable().optional(),
        averageMonthlyLivingCostMax: z.number().nonnegative().nullable().optional(),
        livingCostCurrencyReferenceId: z.string().uuid().nullable().optional(),
        costHighlightsAr: costHighlights.optional(),
        costHighlightsEn: z.array(z.object({label:z.string().min(1).max(160),value:z.string().min(1).max(240)})).max(50).optional(),
        studentLifeHighlightsAr: stringList.optional(),
        studentLifeHighlightsEn: z.array(z.string().min(1)).max(100).optional(),
        officialLinks: officialLinks.optional(),
        guideSections: guideSectionsSchema.nullable().optional(),
        sourceAuditDate: z.string().datetime().nullable().optional(),
        evidenceSources: evidenceSources.optional(),
        imageAssetId: z.string().uuid().nullable().optional(),
        studyLanguageReferenceIds: z.array(z.string().uuid()).max(30).optional(),
        isFeatured: z.boolean().optional(),
      })
      .strict();
    // Both command metadata and domain payload are strictly validated before destructuring.
    const profileCommandSchema = profileSchema.extend(commandSchema.shape).strict();
    const decisionCommandSchema = decisionSchema.extend(commandSchema.shape).strict();

    router.get(
      '/',
      guard('read'),
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await studyDestinationUseCases.listAdmin(listSchema.parse(req.query)));
      }),
    );

    router.get(
      '/:iso2Code',
      guard('read'),
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await studyDestinationUseCases.getAdminByCountryIso2(req.params.iso2Code));
      }),
    );

    router.get(
      '/:iso2Code/preview',
      guard('read'),
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        // Same authorized owner aggregate; never expose a draft on public routes.
        res.json(await studyDestinationUseCases.getAdminByCountryIso2(req.params.iso2Code));
      }),
    );

    router.get(
      '/:iso2Code/relationships',
      guard('read'),
      asyncHandler(async (req: Request, res: Response) => {
        const query = z
          .object({
            page: z.coerce.number().int().min(1).optional(),
            pageSize: z.coerce.number().int().min(1).max(50).optional(),
            locale: z.enum(['ar', 'en']).optional(),
            universityCursor: z.string().max(2000).optional(),
            scholarshipCursor: z.string().max(2000).optional(),
            serviceCursor: z.string().max(2000).optional(),
            courseCursor: z.string().max(2000).optional(),
            programCursor: z.string().max(2000).optional(),
            testPage: z.coerce.number().int().min(1).max(10000).optional(),
            careerPage: z.coerce.number().int().min(1).max(10000).optional(),
          })
          .parse(req.query);
        res.json(
          await crossDomainGraphReadService.getCountryGraphByIso2Code(req.params.iso2Code, query),
        );
      }),
    );

    router.put(
      '/:iso2Code/profile',
      guard('edit'),
      asyncHandler(async (req: Request, res: Response) => {
        const command = context(req);
        const { reason: _reason, expectedRevision: _revision, ...payload } = profileCommandSchema.parse(req.body);
        const { expectedUpdatedAt, ...input } = profileSchema.parse(payload);
        res.json(
          await studyDestinationUseCases.upsertProfile(
            req.params.iso2Code,
            input,
            expectedUpdatedAt,
            command,
          ),
        );
      }),
    );

    router.post(
      '/:iso2Code/submit-review',
      guard('edit'),
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await studyDestinationUseCases.submitForReview(req.params.iso2Code, context(req)));
      }),
    );

    router.post(
      '/:iso2Code/verify-source',
      guard('verify'),
      asyncHandler(async (req: Request, res: Response) => {
        const command = context(req);
        const { reason: _reason, expectedRevision: _revision, ...decision } = decisionCommandSchema.parse(req.body);
        res.json(await studyDestinationUseCases.verifySources(req.params.iso2Code,
            command,
            decisionSchema.parse(decision),
          ),
        );
      }),
    );

    router.post(
      '/:iso2Code/publish',
      guard('publish'),
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await studyDestinationUseCases.publish(req.params.iso2Code, context(req)));
      }),
    );

    router.post(
      '/:iso2Code/archive',
      guard('publish'),
      asyncHandler(async (req: Request, res: Response) => {
        res.json(await studyDestinationUseCases.archive(req.params.iso2Code, context(req)));
      }),
    );

    router.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (err instanceof z.ZodError) {
        const validationError = err as z.ZodError;
        return res.status(400).json({ error: 'Validation Error', details: validationError.issues });
      }
      if (err instanceof Error) {
        if (err.message.startsWith('TRANSLATION_CONTENT_AUTHORING_DISABLED'))
          return res.status(403).json({ error: 'TRANSLATION_CONTENT_AUTHORING_DISABLED' });
        if (err.message === 'STUDY_DESTINATION_PRECONDITION_REQUIRED')
          return res.status(428).json({ error: err.message });
        if (err.message.includes('INDEPENDENT_'))
          return res.status(403).json({ error: err.message });
        if (
          [
            'STUDY_DESTINATION_VERSION_CONFLICT',
            'STUDY_DESTINATION_REVIEW_FINGERPRINT_CONFLICT',
          ].includes(err.message)
        )
          return res.status(409).json({ error: err.message });
        const notFound = [
          'STUDY_DESTINATION_COUNTRY_NOT_FOUND',
          'STUDY_DESTINATION_PROFILE_NOT_FOUND',
          'STUDY_DESTINATION_NOT_FOUND',
        ];
        if (notFound.includes(err.message)) return res.status(404).json({ error: err.message });
        if (err.message.startsWith('STUDY_DESTINATION_') || err.message.startsWith('INVALID_'))
          return res.status(422).json({ error: err.message });
      }
      return next(err);
    });

    return router;
  }
}
