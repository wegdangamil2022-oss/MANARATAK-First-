import { publishedCatalogImage, type PublishedCatalogImageServices } from '../../media/PublishedCatalogImage.js';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { LocalizedPublicUniversityUseCases } from '@manaratak/application';
import { IReferenceDataRepository, IUniversityRepository, PublicUniversityFilters } from '@manaratak/domain';
import { localeQuerySchema, parseRequestLocale, toApiValidationErrorPayload } from '../locale/LocaleQueryContract.js';
import { getOrLoadPublicCache } from '../cache/PublicCatalogResponseCache.js';

export class UniversityPublicRouter {
  public static create(cradle: PublishedCatalogImageServices & { universityRepository: IUniversityRepository; referenceDataRepository: IReferenceDataRepository }): Router {
    const router = Router();
    const localized = new LocalizedPublicUniversityUseCases(cradle.universityRepository);

    const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };

    const listQuerySchema = z.object({
      countryReferenceId: z.string().trim().min(1).optional(),
      countryIso2Code: z.string().trim().length(2).transform((value) => value.toUpperCase()).optional(),
      regionReferenceId: z.string().trim().min(1).optional(),
      cityReferenceId: z.string().trim().min(1).optional(),
      continent: z.string().trim().min(1).max(80).optional(),
      countryName: z.string().trim().min(1).max(120).optional(),
      cityName: z.string().trim().min(1).max(120).optional(),
      institutionType: z.string().optional(),
      majorId: z.string().trim().min(1).optional(),
      search: z.string().trim().min(1).max(200).optional(),
      cursor: z.string().trim().min(1).max(2048).optional(),
      page: z.coerce.number().int().min(1).max(2000).optional(),
      summary: z.coerce.boolean().optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }).merge(localeQuerySchema).strict();

    router.get('/facets', asyncHandler(async (_req: Request, res: Response) => {
      const facets = await getOrLoadPublicCache('universities:facets', 300_000, () => localized.listFacets());
      res.setHeader('Cache-Control', 'public, max-age=300');
      res.json(facets);
    }));

    router.get('/', asyncHandler(async (req: Request, res: Response) => {
      const { locale, ...filters } = listQuerySchema.parse(req.query);
      let resolvedFilters: PublicUniversityFilters = filters;
      if (filters.countryIso2Code) {
        const country = await cradle.referenceDataRepository.getCountry(filters.countryIso2Code);
        if (!country) return res.status(400).json({ error: 'UNKNOWN_COUNTRY_FILTER' });
        if (filters.countryReferenceId && filters.countryReferenceId !== country.id) {
          return res.status(400).json({ error: 'COUNTRY_REFERENCE_CODE_MISMATCH' });
        }
        const { countryIso2Code: _countryIso2Code, ...rest } = filters;
        resolvedFilters = { ...rest, countryReferenceId: country.id };
      }
      const cacheKey = `universities:list:${locale}:${JSON.stringify(resolvedFilters)}`;
      const payload = await getOrLoadPublicCache(
        cacheKey,
        180_000,
        async () => {
          const result = await localized.listUniversities(resolvedFilters, locale);
          return {
            ...result,
            data: await Promise.all(
              result.data.map(async (dto) => ({
                ...dto,
                image: dto.logoAssetId ? await publishedCatalogImage(dto.logoAssetId, 'UNIVERSITY_LOGO', cradle) : null,
              })),
            ),
          };
        },
        (val) => Array.isArray(val.data) && val.data.every((item: any) => !item.image),
      );
      res.setHeader('Cache-Control', 'no-store');
      res.json(payload);
    }));

    router.get('/:slug', asyncHandler(async (req: Request, res: Response) => {
      try {
        const locale = parseRequestLocale(req.query);
        const cacheKey = `universities:detail:${locale}:${req.params.slug}`;
        const payload = await getOrLoadPublicCache(
          cacheKey,
          180_000,
          async () => {
            const dto = await localized.getUniversity(req.params.slug, locale);
            return {
              ...dto,
              image: dto.logoAssetId ? await publishedCatalogImage(dto.logoAssetId, 'UNIVERSITY_LOGO', cradle) : null,
            };
          },
          (val: any) => !val.image,
        );
        res.setHeader('Cache-Control', 'no-store');
        res.json(payload);
      } catch (err: any) {
        if (err.message === 'University not found') return res.status(404).json({ error: 'Not found' });
        throw err;
      }
    }));

    router.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
      if (err instanceof z.ZodError) return res.status(400).json(toApiValidationErrorPayload(err));
      res.status(500).json({ error: 'Internal Server Error' });
    });
    return router;
  }
}
