import { NextFunction, Request, Response, Router } from 'express';
import { z } from 'zod';
import { StudyDestinationUseCases } from '@manaratak/application';
import { getOrLoadPublicCache } from '../cache/PublicCatalogResponseCache.js';

function stripStudyDestinationSummary(dto: any) {
  if (!dto || typeof dto !== 'object') return dto;
  const {
    guideSections: _guideSections,
    officialLinks: _officialLinks,
    overviewAr: _overviewAr,
    overviewEn: _overviewEn,
    studySystemSummaryAr: _studySystemSummaryAr,
    studySystemSummaryEn: _studySystemSummaryEn,
    admissionHighlightsAr: _admissionHighlightsAr,
    admissionHighlightsEn: _admissionHighlightsEn,
    visaSummaryAr: _visaSummaryAr,
    visaSummaryEn: _visaSummaryEn,
    visaRequirementsAr: _visaRequirementsAr,
    visaRequirementsEn: _visaRequirementsEn,
    costHighlightsAr: _costHighlightsAr,
    costHighlightsEn: _costHighlightsEn,
    studentLifeHighlightsAr: _studentLifeHighlightsAr,
    studentLifeHighlightsEn: _studentLifeHighlightsEn,
    ...rest
  } = dto;
  return {
    ...rest,
    officialLinks: [],
    admissionHighlightsAr: [],
    admissionHighlightsEn: [],
    visaRequirementsAr: [],
    visaRequirementsEn: [],
    costHighlightsAr: [],
    costHighlightsEn: [],
    studentLifeHighlightsAr: [],
    studentLifeHighlightsEn: [],
    guideSections: null,
  };
}

export class StudyDestinationPublicRouter {
  public static create(cradle: { studyDestinationUseCases: StudyDestinationUseCases }): Router {
    const router = Router();
    // Secure delivery grants expire within five minutes; shared caches must not retain them.
    router.use((_req, res, next) => {
      res.set('Cache-Control', 'no-store');
      next();
    });
    const { studyDestinationUseCases } = cradle;
    const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => Promise.resolve(fn(req, res, next)).catch(next);
    const listSchema = z.object({
      q: z.string().trim().max(200).optional(),
      region: z.string().trim().max(100).optional(),
      countryReferenceId: z.string().uuid().optional(),
      isFeatured: z.preprocess((value: unknown) => value === undefined ? undefined : String(value).toLowerCase() === 'true', z.boolean().optional()),
      page: z.coerce.number().int().min(1).optional(),
      pageSize: z.coerce.number().int().min(1).max(100).optional(),
      summary: z.coerce.boolean().optional(),
    });

    router.get('/', asyncHandler(async (req: Request, res: Response) => {
      const { summary, ...filters } = listSchema.parse(req.query);
      const cacheKey = `destinations:list:${summary ? 'sum' : 'full'}:${JSON.stringify(filters)}`;
      const payload = await getOrLoadPublicCache(
        cacheKey,
        180_000,
        async () => {
          const result = await studyDestinationUseCases.listPublic(filters);
          return summary
            ? { ...result, data: result.data.map(stripStudyDestinationSummary) }
            : result;
        },
        (val: any) => Array.isArray(val?.data) && val.data.every((item: any) => !item?.image),
      );
      res.json(payload);
    }));

    router.get('/:slug', asyncHandler(async (req: Request, res: Response) => {
      const slug = req.params.slug;
      const cacheKey = `destinations:slug:${slug.trim().toLowerCase()}`;
      const payload = await getOrLoadPublicCache(
        cacheKey,
        180_000,
        () => studyDestinationUseCases.getPublicBySlug(slug),
        (val: any) => !val?.image,
      );
      res.json(payload);
    }));

    router.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
      if (err instanceof z.ZodError) {
        const validationError = err as z.ZodError;
        return res.status(400).json({ error: 'Validation Error', details: validationError.issues });
      }
      if (err instanceof Error &&
        ['STUDY_DESTINATION_APPROVED_REVISION_REQUIRED', 'STUDY_DESTINATION_STALE_REVIEW'].includes(
          err.message,
        )
      )
        return res.status(404).json({ error: 'STUDY_DESTINATION_NOT_FOUND' });
      if (err instanceof Error && err.message === 'STUDY_DESTINATION_REFERENCE_SNAPSHOT_CHANGED')
        return res.status(409).json({ error: err.message });
      if (err instanceof Error && err.message === 'STUDY_DESTINATION_NOT_FOUND') return res.status(404).json({ error: err.message });
      return next(err);
    });
    return router;
  }
}
