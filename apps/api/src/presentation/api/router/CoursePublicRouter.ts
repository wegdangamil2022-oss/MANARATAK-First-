import { publishedCatalogImage, type PublishedCatalogImageServices } from '../../media/PublishedCatalogImage.js';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { CourseAccessType, CourseOriginType } from '@manaratak/domain';
import { CourseRelationshipQueryService, PublicCourseUseCases } from '@manaratak/application';
import { parseRequestLocale, toApiValidationErrorPayload } from '../locale/LocaleQueryContract.js';
import { getOrLoadPublicCache } from '../cache/PublicCatalogResponseCache.js';

export class CoursePublicRouter {
  public static create(
    cradle: PublishedCatalogImageServices & { publicCourseUseCases: PublicCourseUseCases; courseRelationshipQueryService: CourseRelationshipQueryService },
  ): Router {
    const router = Router();
    router.use((_req,res,next)=>{res.set('Cache-Control','no-store');next();});
    const { publicCourseUseCases, courseRelationshipQueryService } = cradle;

    const asyncHandler = (fn: Function) => (req: Request, res: Response, next: NextFunction) => {
      Promise.resolve(fn(req, res, next)).catch(next);
    };

    const listQuerySchema = z.object({
      search: z.string().trim().max(200).optional(),
      accessType: z.nativeEnum(CourseAccessType).optional(),
      originType: z.nativeEnum(CourseOriginType).optional(),
      platformName: z.string().optional(),
      category: z.string().optional(),
      learningLanguage: z.string().optional(),
      difficultyLevel: z.string().optional(),
      isFreeCertificate: z.enum(['true', 'false']).transform((v) => v === 'true').optional(),
      majorId: z.string().trim().min(1).optional(),
      taxonomyNodeId: z.string().trim().min(1).optional(),
      learningLanguageReferenceId: z.string().trim().min(1).optional(),
      providerHeadquartersCountryReferenceId: z.string().trim().min(1).optional(),
      internationalTestId: z.string().trim().min(1).optional(),
      cursor: z.string().trim().min(1).max(2048).optional(),
      page: z.coerce.number().int().min(1).max(1000).optional(),
      limit: z.coerce.number().int().min(1).max(100).default(20),
    }).strict();

    router.get('/facets', asyncHandler(async (req: Request, res: Response) => {
      const originType = typeof req.query.originType === 'string' && Object.values(CourseOriginType).includes(req.query.originType as CourseOriginType)
        ? (req.query.originType as CourseOriginType)
        : undefined;
      const taxonomyNodeId = typeof req.query.taxonomyNodeId === 'string' && req.query.taxonomyNodeId.trim()
        ? req.query.taxonomyNodeId.trim()
        : undefined;
      const payload = await getOrLoadPublicCache(
        `courses:facets:${originType ?? 'all'}:${taxonomyNodeId ?? 'all'}`,
        600_000,
        () => publicCourseUseCases.listFacets({ originType, taxonomyNodeId }),
      );
      res.setHeader('Cache-Control', 'public, max-age=120, stale-while-revalidate=600');
      res.json(payload);
    }));

    router.get(
      '/:slug/preview',
      asyncHandler(async (req: Request, res: Response) => {
        res.setHeader('Cache-Control', 'no-store');
        res.json(
          await publicCourseUseCases.preview(req.params.slug, parseRequestLocale(req.query)),
        );
      }),
    );
    router.post(
      '/:slug/lessons/:lessonId/assets/:referenceId/preview-delivery-grant',
      asyncHandler(async (req: Request, res: Response) => {
        if (!cradle.assetReferencePolicy || !cradle.processAssetLifecycleUseCase)
          return res.status(503).json({ error: 'COURSE_PREVIEW_MEDIA_UNAVAILABLE' });
        const assetId = await publicCourseUseCases.resolvePreviewAsset(
          req.params.slug,
          req.params.lessonId,
          req.params.referenceId,
        );
        await cradle.assetReferencePolicy.assertUsable(assetId, {
          purpose: 'COURSE_PUBLIC_PREVIEW',
          publicPublication: true,
        });
        res.setHeader('Cache-Control', 'no-store');
        res.json(
          await cradle.processAssetLifecycleUseCase.requestDeliveryGrant({
            assetId,
            expiresInSeconds: 300,
          }),
        );
      }),
    );

    router.get('/', asyncHandler(async (req: Request, res: Response) => {
      const locale = parseRequestLocale(req.query);
      const { locale: _locale, ...query } = req.query;
      const filters = listQuerySchema.parse(query);
      const { learningLanguageReferenceId, providerHeadquartersCountryReferenceId, internationalTestId, ...baseFilters } = filters;
      const hasExternalRelationOnly = Boolean(learningLanguageReferenceId || providerHeadquartersCountryReferenceId || internationalTestId);
      const cacheKey = `courses:list:${locale}:${JSON.stringify(filters)}`;
      const payload = await getOrLoadPublicCache(
        cacheKey,
        600_000,
        async () => {
          const result = hasExternalRelationOnly
            ? await courseRelationshipQueryService.listPublishedRelatedCourses({
                ...baseFilters,
                learningLanguageReferenceId,
                providerHeadquartersCountryReferenceId,
                internationalTestId,
              })
            : await publicCourseUseCases.listCourses(baseFilters, locale);
          const published = hasExternalRelationOnly ? publicCourseUseCases.localizeRelationshipPage(result, locale) : result;
          return {
            ...published,
            data: await Promise.all(
              published.data.map(async (dto) => ({
                ...dto,
                image: await publishedCatalogImage(
                  'thumbnailAssetId' in dto && typeof dto.thumbnailAssetId === 'string' ? dto.thumbnailAssetId : null,
                  'COURSE_THUMBNAIL',
                  cradle,
                ),
              })),
            ),
          };
        },
        (val) => Array.isArray(val.data) && val.data.every((item: any) => !item.image),
      );
      const hasSignedImage = Array.isArray(payload.data) && payload.data.some((item: any) => Boolean(item.image));
      res.setHeader(
        'Cache-Control',
        hasSignedImage ? 'no-store' : 'public, max-age=120, stale-while-revalidate=600',
      );
      res.json(payload);
    }));

    router.get('/:slug', asyncHandler(async (req: Request, res: Response) => {
      try {
        const locale = parseRequestLocale(req.query);
        const slug = req.params.slug;
        const payload = await getOrLoadPublicCache(
          `courses:slug:${locale}:${slug}`,
          180_000,
          async () => {
            const course = await publicCourseUseCases.getCourse(slug, locale);
            return {
              ...course,
              image: await publishedCatalogImage(course.thumbnailAssetId, 'COURSE_THUMBNAIL', cradle),
            };
          },
          (val) => !val.image,
        );
        res.setHeader(
          'Cache-Control',
          payload.image ? 'no-store' : 'public, max-age=60, stale-while-revalidate=300',
        );
        res.json(payload);
      } catch (err: any) {
        if (err.message === 'Course not found') {
          return res.status(404).json({ error: 'Not found' });
        }
        throw err;
      }
    }));

    router.get('/:slug/launch',asyncHandler(async(req:Request,res:Response)=>{
      try{const course=await publicCourseUseCases.getCourse(req.params.slug,parseRequestLocale(req.query));if(course.originType!=='EXTERNAL_LINKED_COURSE')return res.status(404).json({error:'Not found'});const url=new URL(course.directCourseUrl);if(url.protocol!=='https:'||url.username||url.password)return res.status(404).json({error:'Not found'});res.set('Cache-Control','no-store');return res.redirect(303,url.toString());}catch(error){if(error instanceof Error&&error.message==='Course not found')return res.status(404).json({error:'Not found'});throw error;}
    }));

    router.use((err: any, req: Request, res: Response, next: NextFunction) => {
      if (err?.message === 'Course not found' || err?.message === 'Course preview not found')
        return res.status(404).json({ error: 'COURSE_PREVIEW_NOT_FOUND' });
      if (err instanceof z.ZodError) {
        return res.status(400).json(toApiValidationErrorPayload(err));
      }
      res.status(500).json({ error: 'Internal Server Error' });
    });

    if (process.env.NODE_ENV !== 'test' && !process.env.VITEST) {
      const warmTimer = setTimeout(() => {
        const defaultFilters = {
          originType: CourseOriginType.EXTERNAL_LINKED_COURSE,
          page: 1,
          limit: 20,
        };
        void getOrLoadPublicCache(
          `courses:list:ar:${JSON.stringify(defaultFilters)}`,
          600_000,
          async () => {
            const published = await publicCourseUseCases.listCourses(defaultFilters, 'ar');
            return {
              ...published,
              data: await Promise.all(
                published.data.map(async (dto) => ({
                  ...dto,
                  image: await publishedCatalogImage(
                    'thumbnailAssetId' in dto && typeof dto.thumbnailAssetId === 'string' ? dto.thumbnailAssetId : null,
                    'COURSE_THUMBNAIL',
                    cradle,
                  ),
                })),
              ),
            };
          },
          (val) => Array.isArray(val.data) && val.data.every((item: any) => !item.image),
        ).catch(() => undefined);
        void getOrLoadPublicCache(
          `courses:facets:${CourseOriginType.EXTERNAL_LINKED_COURSE}:all`,
          600_000,
          () => publicCourseUseCases.listFacets({ originType: CourseOriginType.EXTERNAL_LINKED_COURSE }),
        ).catch(() => undefined);
      }, 2_000);
      warmTimer.unref?.();
    }

    return router;
  }
}
