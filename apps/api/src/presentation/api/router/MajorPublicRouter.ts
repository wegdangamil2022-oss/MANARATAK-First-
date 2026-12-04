import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { LocalizedPublicMajorUseCases } from '@manaratak/application';
import { IMajorRepository } from '@manaratak/domain';
import { localeQuerySchema, parseRequestLocale, toApiValidationErrorPayload } from '../locale/LocaleQueryContract.js';
import { getOrLoadPublicCache } from '../cache/PublicCatalogResponseCache.js';

function stripMajorSummary(dto: any) {
  const { contentSections: _contentSections, ...rest } = dto || {};
  const slimProfiles = Array.isArray(rest.profiles)
    ? rest.profiles.map((p: any) => {
        const { contentSections: _pSections, ...pRest } = p || {};
        return pRest;
      })
    : rest.profiles;
  return { ...rest, profiles: slimProfiles };
}

export class MajorPublicRouter {
  public static create(cradle: { majorRepository: IMajorRepository }): Router {
    const router = Router();
    const localized = new LocalizedPublicMajorUseCases(cradle.majorRepository);
    const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => Promise.resolve(fn(req, res, next)).catch(next);

    const listQuerySchema = z.object({
      taxonomyNodeId: z.string().uuid().optional(),
      degreeLevel: z.string().optional(),
      search:z.string().trim().max(200).optional(),
      academicFieldOrDiscipline: z.string().optional(),
      collegeOrFaculty: z.string().optional(),
      cursor: z.string().trim().min(1).max(2048).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
      summary: z.coerce.boolean().optional(),
    }).merge(localeQuerySchema);

    router.get('/', asyncHandler(async (req: Request, res: Response) => {
      const { locale, summary, ...filters } = listQuerySchema.parse(req.query);
      const cacheKey = `majors:list:${locale}:${summary ? 'sum' : 'full'}:${JSON.stringify(filters)}`;
      const payload = await getOrLoadPublicCache(cacheKey, 180_000, async () => {
        const result = await localized.listMajors(filters, locale);
        return summary ? { ...result, data: result.data.map(stripMajorSummary) } : result;
      });
      res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
      res.json(payload);
    }));

    router.get('/facets', asyncHandler(async (req: Request, res: Response) => {
      const degreeLevel =
        typeof req.query.degreeLevel === 'string' && req.query.degreeLevel.trim()
          ? req.query.degreeLevel.trim()
          : undefined;
      const payload = await getOrLoadPublicCache(`majors:facets:${degreeLevel ?? 'all'}`, 300_000, () =>
        localized.listFacets({ degreeLevel }),
      );
      res.setHeader('Cache-Control', 'public, max-age=300, stale-while-revalidate=600');
      res.json(payload);
    }));

    router.get('/:slug', asyncHandler(async (req: Request, res: Response) => {
      const degreeLevel = typeof req.query.level === 'string'
        ? req.query.level
        : typeof req.query.degreeLevel === 'string'
        ? req.query.degreeLevel
        : undefined;
      const profileCode = typeof req.query.code === 'string' ? req.query.code : undefined;
      const locale = parseRequestLocale(req.query);
      try {
        const cacheKey = `majors:detail:${locale}:${req.params.slug}:${degreeLevel ?? ''}:${profileCode ?? ''}`;
        const payload = await getOrLoadPublicCache(cacheKey, 180_000, () =>
          localized.getMajor(req.params.slug, locale, { degreeLevel, profileCode }),
        );
        res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
        res.json(payload);
      } catch (err: any) {
        if (err.message === 'Major not found' || err.message === 'Major level profile not published') {
          return res.status(404).json({ error: 'Not found' });
        }
        throw err;
      }
    }));

    router.get('/:slug/:level', asyncHandler(async (req: Request, res: Response) => {
      const locale = parseRequestLocale(req.query);
      try {
        const cacheKey = `majors:detail:${locale}:${req.params.slug}:${req.params.level}:`;
        const payload = await getOrLoadPublicCache(cacheKey, 180_000, () =>
          localized.getMajor(req.params.slug, locale, { degreeLevel: req.params.level }),
        );
        res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
        res.json(payload);
      } catch (err: any) {
        if (err.message === 'Major not found' || err.message === 'Major level profile not published') {
          return res.status(404).json({ error: 'Not found' });
        }
        throw err;
      }
    }));

    router.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      if (err instanceof z.ZodError) return res.status(400).json(toApiValidationErrorPayload(err));
      if(err instanceof Error && err.message==='CURSOR_INVALID') return res.status(400).json({error:'CURSOR_INVALID'});
      res.status(500).json({ error: 'Internal Server Error' });
    });
    return router;
  }
}
