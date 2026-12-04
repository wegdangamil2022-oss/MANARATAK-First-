import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { PublicScholarshipUseCases } from '@manaratak/application';
import { parseRequestLocale, toApiValidationErrorPayload } from '../locale/LocaleQueryContract.js';
import { getOrLoadPublicCache } from '../cache/PublicCatalogResponseCache.js';

export class ScholarshipPublicRouter {
  public static create(cradle: { publicScholarshipUseCases: PublicScholarshipUseCases }): Router {
    const router = Router();
    const { publicScholarshipUseCases } = cradle;
    const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };

    const date = z.string().datetime({ offset: true }).transform((value) => new Date(value));
    const listQuerySchema = z.object({
      nationalityCountryReferenceId:z.string().min(1).optional(),
      search:z.string().trim().max(200).optional(),
      countryReferenceId: z.string().min(1).optional(),
      studyLanguageReferenceId: z.string().min(1).optional(),
      currencyReferenceId: z.string().min(1).optional(),
      degreeLevelId: z.string().min(1).optional(),
      degreeLevel: z.enum(['BACHELOR', 'MASTER', 'DOCTORATE', 'FELLOWSHIP']).optional(),
      majorId: z.string().min(1).optional(),
      majorName: z.string().trim().max(120).optional(),
      internationalTestId: z.string().min(1).optional(),
      universityId: z.string().min(1).optional(),
      academicProgramId: z.string().min(1).optional(),
      fundingCoverage: z.string().min(1).optional(),
      fundingType: z.enum(['FULL', 'PARTIAL', 'MIXED']).optional(),
      sponsorName: z.string().min(1).optional(),
      applicationDeadlineFrom: date.optional(),
      applicationDeadlineTo: date.optional(),
      cursor: z.string().trim().min(1).max(2048).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      summary: z.coerce.boolean().optional(),
    }).strict().refine((value) => !value.applicationDeadlineFrom || !value.applicationDeadlineTo || value.applicationDeadlineFrom <= value.applicationDeadlineTo, {
      message: 'applicationDeadlineFrom must be <= applicationDeadlineTo',
    });

    router.get('/', asyncHandler(async (req: Request, res: Response) => {
      const locale = parseRequestLocale(req.query);
      const { locale: _locale, ...query } = req.query;
      const filters = listQuerySchema.parse(query);
      const cacheKey = `scholarships:list:${locale}:${JSON.stringify(filters)}`;
      const payload = await getOrLoadPublicCache(cacheKey, 180_000, () =>
        publicScholarshipUseCases.listScholarships(filters, locale),
      );
      res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
      res.json(payload);
    }));

    router.get('/facets', asyncHandler(async (_req: Request, res: Response) => {
      const payload = await getOrLoadPublicCache('scholarships:facets:v1', 300_000, () =>
        publicScholarshipUseCases.listFacets(),
      );
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=900');
      res.json(payload);
    }));

    router.get('/:slug/reference',asyncHandler(async(req:Request,res:Response)=>{z.object({}).strict().parse(req.query);res.setHeader('Cache-Control','no-store');const reference=await publicScholarshipUseCases.referenceState(req.params.slug);if(!reference)return void res.status(404).json({error:'Not found'});res.json({data:reference});}));
    router.get('/:slug', asyncHandler(async (req: Request, res: Response) => {
      try {
        const locale = parseRequestLocale(req.query);
        const cacheKey = `scholarships:detail:${locale}:${req.params.slug}`;
        const payload = await getOrLoadPublicCache(cacheKey, 180_000, () =>
          publicScholarshipUseCases.getScholarship(req.params.slug, locale),
        );
        res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
        res.json(payload);
      } catch (err: any) {
        if (err.message === 'Scholarship not found') return res.status(404).json({ error: 'Not found' });
        throw err;
      }
    }));

    router.use((err: any, req: Request, res: Response, next: NextFunction) => {
      if (err instanceof z.ZodError) return res.status(400).json(toApiValidationErrorPayload(err));
      res.status(500).json({ error: 'Internal Server Error' });
    });
    return router;
  }
}
