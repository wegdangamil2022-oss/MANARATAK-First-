import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { CrossDomainGraphReadService } from '@manaratak/application';
import { getOrLoadPublicCache } from '../cache/PublicCatalogResponseCache.js';

export class CrossDomainReadModelRouter {
  public static create(cradle: { crossDomainGraphReadService: CrossDomainGraphReadService }): Router {
    const router = Router();
    const { crossDomainGraphReadService } = cradle;
    const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) =>
      Promise.resolve(fn(req, res, next)).catch(next);

    const paginationSchema = z.object({
  locale: z.enum(['ar', 'en']).default('ar'),
      page: z.coerce.number().int().min(1).max(1).default(1),
      pageSize: z.coerce.number().int().min(1).max(50).default(12),
      universityCursor:z.string().min(1).max(2048).optional(),
      scholarshipCursor:z.string().min(1).max(2048).optional(),
      serviceCursor:z.string().min(1).max(2048).optional(),
      courseCursor:z.string().min(1).max(2048).optional(),
      majorCursor:z.string().min(1).max(2048).optional(),
      editorialCursor:z.string().min(1).max(2048).optional(),
      testCursor:z.string().min(1).max(2048).optional(),
      careerCursor:z.string().min(1).max(2048).optional(),
      toolCursor:z.string().min(1).max(2048).optional(),
        programCursor: z.string().min(1).max(2048).optional(),
    }).strict();

    const parse=(req:Request,kind:'majors'|'universities'|'scholarships'|'countries'|'tests')=>{
      const supported:Record<string,string[]>={majors:['universityCursor','scholarshipCursor','courseCursor','editorialCursor'],universities:['majorCursor','programCursor','scholarshipCursor','editorialCursor'],scholarships:['universityCursor','programCursor','majorCursor','editorialCursor'],countries:['universityCursor','programCursor','majorCursor','scholarshipCursor','testCursor','serviceCursor','careerCursor','courseCursor','editorialCursor'],tests:['universityCursor','scholarshipCursor','courseCursor','toolCursor','serviceCursor','editorialCursor']};
      const value=paginationSchema.parse(req.query);
      if(Object.keys(value).some(key=>key.endsWith('Cursor')&&!supported[kind].includes(key)))throw new Error('GRAPH_CURSOR_INVALID');
      return value;
    };
    router.use((_req,res,next)=>{res.setHeader('Cache-Control','no-store');next();});
    router.get('/tests/:id',asyncHandler(async(req:Request,res:Response)=>{
      const parsed = parse(req,'tests');
      res.json(await getOrLoadPublicCache(`graph:tests:${req.params.id}:${JSON.stringify(parsed)}`, 60_000, () =>
        crossDomainGraphReadService.getInternationalTestGraphById(req.params.id, parsed),
      ));
    }));
    router.get('/majors/:slug', asyncHandler(async (req: Request, res: Response) => {
      const parsed = parse(req,'majors');
      res.json(await getOrLoadPublicCache(`graph:majors:${req.params.slug}:${JSON.stringify(parsed)}`, 60_000, () =>
        crossDomainGraphReadService.getMajorGraphBySlug(req.params.slug, parsed),
      ));
    }));

    router.get('/universities/:slug', asyncHandler(async (req: Request, res: Response) => {
      const parsed = parse(req,'universities');
      res.json(await getOrLoadPublicCache(`graph:universities:${req.params.slug}:${JSON.stringify(parsed)}`, 60_000, () =>
        crossDomainGraphReadService.getUniversityGraphBySlug(req.params.slug, parsed),
      ));
    }));

    router.get('/scholarships/:slug', asyncHandler(async (req: Request, res: Response) => {
      const parsed = parse(req,'scholarships');
      res.json(await getOrLoadPublicCache(`graph:scholarships:${req.params.slug}:${JSON.stringify(parsed)}`, 60_000, () =>
        crossDomainGraphReadService.getScholarshipGraphBySlug(req.params.slug, parsed),
      ));
    }));

    router.get('/countries/:iso2Code', asyncHandler(async (req: Request, res: Response) => {
      const parsed = parse(req,'countries');
      res.json(await getOrLoadPublicCache(`graph:countries:${req.params.iso2Code}:${JSON.stringify(parsed)}`, 60_000, () =>
        crossDomainGraphReadService.getCountryGraphByIso2Code(req.params.iso2Code, parsed),
      ));
    }));

    router.use((err: unknown, _req: Request, res: Response, next: NextFunction) => {
      if(err instanceof Error&&['GRAPH_CURSOR_INVALID','CURSOR_INVALID'].includes(err.message))return res.status(400).json({error:'GRAPH_CURSOR_INVALID'});
      if (err instanceof z.ZodError) {
        return res.status(400).json({ error: 'Validation Error', details: err.issues });
      }
      if (err instanceof Error && ['Major not found', 'University not found', 'Scholarship not found', 'Country not found','International test not found'].includes(err.message)) {
        return res.status(404).json({ error: 'Not found' });
      }
      return next(err);
    });

    return router;
  }
}
