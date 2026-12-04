import { boundedCursorLimit } from '../api-foundation/StableCursor';
import {
  academicFieldPrestigeRank,
  cleanFacetText,
  coursePlatformPrestigeRank,
  coursePlatformRankSql,
  coursePlatformTierSql,
  decodeOffsetCursor,
  encodeOffsetCursor,
  isCleanFacetValue,
  majorPrestigeRank,
} from '../catalog-ranking/CatalogPrestigeRanking';
import { coursePublicTrustPredicate } from './CoursePublicTrustPredicate';
import {
  currentPublicCourseEligibility,
  invalidateExternalCourseEligibilityCache,
  listIneligiblePublishedExternalCourseIds,
} from './CoursePublicEligibility';
import { nativeCourseLearningReport } from './CourseNativeLearningReport';
import { courseCatalogOrder, courseCatalogWhere, courseLinkHealthWhere } from './CourseCatalogQuery';
import { Prisma, PrismaClient } from '@prisma/client';
import {
  AtomicPersistenceContext,
  CourseAccessType,
  CourseDto,
  CourseFilters,
  CourseImportCompletenessState,
  CourseOriginType,
  CourseStatus,
  CreateCourseDto,
  ICourseRepository,
  ITransactionalCourseRepository,
  PaginatedCourseResult,
  PublicCourseFacetsDto,
  PublicCourseFilters,
  UpdateCourseDto,
} from '@manaratak/domain';

interface CourseTransactionContext extends AtomicPersistenceContext {
  readonly transactionClient: Prisma.TransactionClient;
}

interface CourseRecord {
  externalProvider?: { displayName: string } | null;
  majorProjections?: Array<{major:{id:string;publicId?:string;slug?:string;displayName:string;localizedNameAr?:string|null;localizedNameEn?:string|null}}>;
  academicTaxonomyLinks?: Array<{taxonomyNode:{id:string;canonicalName:string;localizedNames:Prisma.JsonValue|null}}>;
  id: string;
  publicId: string;
  slug: string;
  canonicalName: string;
  canonicalDedupKey: string;
  displayName: string;
  accessType: string;
  originType: string;
  directCourseUrl: string;
  status: string;
  completenessStatus: string;
  version: number;
  externalProviderId: string | null;
  originalSourceTitle: string | null;
  isStudyFree: boolean | null;
  isFreeCertificate: boolean | null;
  certificateType: string | null;
  learningLanguageRaw: string | null;
  learningLanguageReferenceId: string | null;
  studyLevelRaw: string | null;
  studyDurationRaw: string | null;
  shortCourseTopicsRaw: string | null;
  platformName: string | null;
  providerName: string | null;
  learningLanguage: string | null;
  studyDuration: string | null;
  certificateAvailable: boolean | null;
  category: string | null;
  difficultyLevel: string | null;
  sourceUrl: string | null;
  officialSourceUrl: string | null;
  thumbnailAssetId: string | null;
  sourceImportRecordId: string | null;
  optionalFields: Prisma.JsonValue | null;
  createdAt: Date;
  updatedAt: Date;
}

function parseAccessType(value: string): CourseAccessType {
  switch (value) {
    case CourseAccessType.FREE_STUDY:
    case CourseAccessType.FREE_CERTIFICATE:
    case CourseAccessType.FREE_STUDY_AND_CERTIFICATE:
    case CourseAccessType.PAID:
      return value as CourseAccessType;
    default:
      throw new Error(`COURSE_ACCESS_TYPE_INVALID:${value}`);
  }
}

function parseOriginType(value: string): CourseOriginType {
  switch (value) {
    case CourseOriginType.EXTERNAL_LINKED_COURSE:
    case CourseOriginType.NATIVE_MANARATAK_COURSE:
    case CourseOriginType.PAID_COURSE:
      return value as CourseOriginType;
    default:
      throw new Error(`COURSE_ORIGIN_TYPE_INVALID:${value}`);
  }
}

function parseStatus(value: string): CourseStatus {
  switch (value) {
    case CourseStatus.DRAFT:
    case CourseStatus.IMPORTED:
    case CourseStatus.INCOMPLETE:
    case CourseStatus.READY_TO_REVIEW:
    case CourseStatus.READY_TO_PUBLISH:
    case CourseStatus.PUBLISHED:
    case CourseStatus.REJECTED:
    case CourseStatus.ARCHIVED:
      return value as CourseStatus;
    default:
      throw new Error(`COURSE_STATUS_INVALID:${value}`);
  }
}

function parseCompleteness(value: string): CourseImportCompletenessState {
  switch (value) {
    case CourseImportCompletenessState.IMPORTED:
    case CourseImportCompletenessState.INCOMPLETE:
    case CourseImportCompletenessState.COMPLETE:
    case CourseImportCompletenessState.NEEDS_REVIEW:
    case CourseImportCompletenessState.REJECTED:
      return value as CourseImportCompletenessState;
    default:
      throw new Error(`COURSE_COMPLETENESS_STATUS_INVALID:${value}`);
  }
}


const RESERVED_OPTIONAL_FIELD_KEYS = new Set([
  'id',
  'publicId',
  'slug',
  'canonicalName',
  'canonicalDedupKey',
  'displayName',
  'accessType',
  'originType',
  'directCourseUrl',
  'status',
  'completenessStatus',
  'version',
  'externalProviderId',
  'originalSourceTitle',
  'isStudyFree',
  'isFreeCertificate',
  'certificateType',
  'learningLanguageRaw',
  'learningLanguageReferenceId',
  'studyLevelRaw',
  'studyDurationRaw',
  'shortCourseTopicsRaw',
  'platformName',
  'providerName',
  'learningLanguage',
  'studyDuration',
  'certificateAvailable',
  'category',
  'difficultyLevel',
  'sourceUrl',
  'officialSourceUrl',
  'thumbnailAssetId',
  'sourceImportRecordId',
  'createdAt',
  'updatedAt',
  'optionalFields',
]);

function sanitizeOptionalFields(value: unknown): Record<string, unknown> | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const result = Object.fromEntries(
    Object.entries(value as Record<string, unknown>).filter(
      ([key, item]) => !RESERVED_OPTIONAL_FIELD_KEYS.has(key) && item !== undefined,
    ),
  );
  return Object.keys(result).length > 0 ? result : {};
}

function asInputJson(value: Record<string, unknown> | undefined): Prisma.InputJsonObject | undefined {
  if (value === undefined) return undefined;
  return JSON.parse(JSON.stringify(value)) as Prisma.InputJsonObject;
}

export class PrismaCourseRepository implements ITransactionalCourseRepository {
  public constructor(private readonly prisma: PrismaClient, private readonly transactionBound = false) {}

  public withTransaction(context: AtomicPersistenceContext): ICourseRepository {
    const transactionClient = (context as Partial<CourseTransactionContext>).transactionClient;
    if (!context.boundaryId || !transactionClient) {
      throw new Error('COURSE_ATOMIC_TRANSACTION_CONTEXT_REQUIRED');
    }
    return new PrismaCourseRepository(transactionClient as unknown as PrismaClient, true);
  }

  public async assertCurrentVersion(id: string, expectedVersion: number): Promise<void> {
    if (!this.transactionBound) throw new Error('COURSE_ATOMIC_TRANSACTION_CONTEXT_REQUIRED');
    const rows = await this.prisma.$queryRaw<Array<{ version: number }>>`SELECT version FROM "Course" WHERE id = ${id} FOR UPDATE`;
    if (!rows.length) throw new Error('COURSE_NOT_FOUND');
    if (rows[0].version !== expectedVersion) throw new Error('COURSE_STALE_VERSION');
  }

  public async lockPublicationReferences(id: string): Promise<void> {
    if (!this.transactionBound) throw new Error('COURSE_ATOMIC_TRANSACTION_CONTEXT_REQUIRED');
    // The caller already holds the Course revision lock. Lock parents before
    // their dependent evidence, then reread readiness on this transaction.
    await this.prisma.$queryRaw`SELECT id FROM "ExternalCourseProvider" WHERE id IN (SELECT "externalProviderId" FROM "Course" WHERE id=${id}) ORDER BY id FOR SHARE`;
    await this.prisma.$queryRaw`SELECT id FROM "ExternalCourseProviderDomain" WHERE "providerId" IN (SELECT "externalProviderId" FROM "Course" WHERE id=${id}) ORDER BY id FOR SHARE`;
    await this.prisma.$queryRaw`SELECT id FROM "ReferenceLanguage" WHERE id IN (SELECT "learningLanguageReferenceId" FROM "Course" WHERE id=${id}) ORDER BY id FOR SHARE`;
    await this.prisma.$queryRaw`SELECT id FROM "CourseSourceIdentity" WHERE "courseId"=${id} ORDER BY id FOR SHARE`;
    await this.prisma.$queryRaw`SELECT id FROM "CourseSourceUrlHistory" WHERE "courseSourceIdentityId" IN (SELECT id FROM "CourseSourceIdentity" WHERE "courseId"=${id}) ORDER BY id FOR SHARE`;
  }

  public async create(data: CreateCourseDto): Promise<CourseDto> {
    return this.withVersionTransaction(async db => {
      const record = await db.course.create({
        data: {
          publicId: data.publicId,
          slug: data.slug,
          canonicalName: data.canonicalName,
          canonicalDedupKey: data.canonicalDedupKey,
          displayName: data.displayName,
          accessType: data.accessType,
          originType: data.originType,
          directCourseUrl: data.directCourseUrl,
          status: data.status,
          completenessStatus: data.completenessStatus,
          externalProviderId: data.externalProviderId,
          originalSourceTitle: data.originalSourceTitle,
          isStudyFree: data.isStudyFree,
          isFreeCertificate: data.isFreeCertificate,
          certificateType: data.certificateType,
          learningLanguageRaw: data.learningLanguageRaw,
          studyLevelRaw: data.studyLevelRaw,
          studyDurationRaw: data.studyDurationRaw,
          shortCourseTopicsRaw: data.shortCourseTopicsRaw,
          platformName: data.platformName,
          providerName: data.providerName,
          learningLanguage: data.learningLanguage,
          studyDuration: data.studyDuration,
          certificateAvailable: data.certificateAvailable,
          category: data.category,
          difficultyLevel: data.difficultyLevel,
          sourceUrl: data.sourceUrl,
          officialSourceUrl: data.officialSourceUrl,
          thumbnailAssetId: data.thumbnailAssetId,
          sourceImportRecordId: data.sourceImportRecordId,
          optionalFields: asInputJson(sanitizeOptionalFields(data.optionalFields)),
        },
      });
      await this.captureVersion(db, record, 'COURSE_CREATED');
      invalidateExternalCourseEligibilityCache();
      return this.mapToDto(record as CourseRecord);
    });
  }

  public async update(id: string, updates: UpdateCourseDto): Promise<CourseDto> {
    return this.withVersionTransaction(async db => {
      await db.$queryRaw`SELECT id FROM "Course" WHERE id = ${id} FOR UPDATE`;
      const existing = await db.course.findUnique({ where: { id } });
      if (!existing) throw new Error(`COURSE_NOT_FOUND:${id}`);

      const optionalFields = updates.optionalFields === undefined
        ? undefined
        : {
            ...(sanitizeOptionalFields(existing.optionalFields) ?? {}),
            ...(sanitizeOptionalFields(updates.optionalFields) ?? {}),
          };

      const record = await db.course.update({
        where: { id },
        data: {
          displayName: updates.displayName,
          accessType: updates.accessType,
          originType: updates.originType,
          directCourseUrl: updates.directCourseUrl,
          completenessStatus: updates.completenessStatus,
          externalProviderId: updates.externalProviderId,
          originalSourceTitle: updates.originalSourceTitle,
          isStudyFree: updates.isStudyFree,
          isFreeCertificate: updates.isFreeCertificate,
          certificateType: updates.certificateType,
          learningLanguageRaw: updates.learningLanguageRaw,
          ...(updates.learningLanguageRaw !== undefined && updates.learningLanguageRaw !== existing.learningLanguageRaw ? {
            learningLanguageReferenceId: null, learningLanguageResolutionState: 'UNRESOLVED', learningLanguageResolutionMethod: null,
            learningLanguageReviewedBy: null, learningLanguageAdminReviewedRaw: null,
          } : {}),
          studyLevelRaw: updates.studyLevelRaw,
          studyDurationRaw: updates.studyDurationRaw,
          shortCourseTopicsRaw: updates.shortCourseTopicsRaw,
          platformName: updates.platformName,
          providerName: updates.providerName,
          learningLanguage: updates.learningLanguage,
          studyDuration: updates.studyDuration,
          certificateAvailable: updates.certificateAvailable,
          category: updates.category,
          difficultyLevel: updates.difficultyLevel,
          sourceUrl: updates.sourceUrl,
          officialSourceUrl: updates.officialSourceUrl,
          thumbnailAssetId: updates.thumbnailAssetId,
          optionalFields: asInputJson(optionalFields),
          version: { increment: 1 },
          status: existing.status === CourseStatus.READY_TO_PUBLISH ? CourseStatus.READY_TO_REVIEW : undefined,
        },
      });
      await this.captureVersion(db, record, 'COURSE_UPDATED');
      invalidateExternalCourseEligibilityCache();
      return this.mapToDto(record as CourseRecord);
    });
  }

  public async findByDedupKey(dedupKey: string): Promise<CourseDto | null> {
    const record = await this.prisma.course.findUnique({ where: { canonicalDedupKey: dedupKey } });
    return record ? this.mapToDto(record) : null;
  }

  public async findById(id: string): Promise<CourseDto | null> {
    const record = await this.prisma.course.findUnique({ where: { id } });
    return record ? this.mapToDto(record) : null;
  }

  public async findByPublicId(publicId: string): Promise<CourseDto | null> {
    const record = await this.prisma.course.findUnique({ where: { publicId } });
    return record ? this.mapToDto(record) : null;
  }

  public async findBySlug(slug: string): Promise<CourseDto | null> {
    const record = await this.prisma.course.findUnique({ where: { slug },include: {majorProjections:{where:{projectionState:"APPROVED",major:{status:"PUBLISHED"}},select:{major:{select:{id:true,displayName:true}}}}} });
    return record ? this.mapToDto(record) : null;
  }

  public async updateStatus(id: string, status: CourseStatus): Promise<void> {
    await this.withVersionTransaction(async db => {
      const record = await db.course.update({ where: { id }, data: { status, version: { increment: 1 } } });
      await this.captureVersion(db, record, `COURSE_STATUS_${status}`);
      invalidateExternalCourseEligibilityCache();
    });
  }

  public async updateImportLink(id: string, sourceImportRecordId: string): Promise<void> {
    await this.withVersionTransaction(async db => {
      const record = await db.course.update({ where: { id }, data: { sourceImportRecordId, version: { increment: 1 } } });
      await this.captureVersion(db, record, 'COURSE_IMPORT_LINK_UPDATED');
    });
  }

  public async listByStatus(status: CourseStatus): Promise<CourseDto[]> {
    const data = await this.prisma.course.findMany({ where: { status }, orderBy: { createdAt: 'desc' } });
    return data.map((record) => this.mapToDto(record));
  }

  async adminFilterWhere(filters: CourseFilters): Promise<Prisma.CourseWhereInput> {
    const where = courseCatalogWhere(filters);
    if (filters.taxonomyNodeId) {
      // UNION also bounds traversal in the presence of a malformed cycle.
      const descendants = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        WITH RECURSIVE field_nodes(id) AS (
          SELECT id FROM "AcademicTaxonomyNode" WHERE id=${filters.taxonomyNodeId} AND status='ACTIVE'
          UNION
          SELECT n.id FROM "AcademicTaxonomyEdge" e JOIN field_nodes p ON p.id=e."parentNodeId"
          JOIN "AcademicTaxonomyNode" n ON n.id=e."childNodeId" WHERE n.status='ACTIVE'
        ) SELECT id FROM field_nodes
      `);
      where.academicTaxonomyLinks = { some: { taxonomyNodeId: { in: descendants.map(node => node.id) }, reviewState: 'APPROVED', taxonomyNode: { status: 'ACTIVE' } } };
    }
    return where;
  }

  public async list(filters: CourseFilters): Promise<PaginatedCourseResult<CourseDto>> {
    const nativeMetrics = filters.includeStatistics && filters.originType === CourseOriginType.NATIVE_MANARATAK_COURSE;
    if (filters.includeStatistics && !this.transactionBound) return this.prisma.$transaction(
      tx => new PrismaCourseRepository(tx as unknown as PrismaClient, true).list(filters),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, maxWait: 15_000, timeout: 25_000 },
    );
    const page = Math.max(1, filters.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
    const where = await this.adminFilterWhere(filters);
    const result = await this.listPage(where, page, pageSize, filters.sort, filters.includeStatistics);
    if (nativeMetrics) result.nativeLearning = await nativeCourseLearningReport(this.prisma, filters, result.data.map(row => row.id));
    if (filters.includeStatistics) {
      const groups = await this.prisma.course.groupBy({ by: ['status', 'completenessStatus', 'originType'], where, _count: { _all: true } });
      const sum = (predicate: (row: typeof groups[number]) => boolean) => groups.reduce((count, row) => count + (predicate(row) ? row._count._all : 0), 0);
      result.statistics = { scope: 'FILTERED', total: result.total,
        published: sum(row => row.status === 'PUBLISHED'), drafts: sum(row => row.status === 'DRAFT'),
        needsReview: sum(row => !['PUBLISHED', 'ARCHIVED', 'REJECTED'].includes(row.status) &&
          (['IMPORTED', 'INCOMPLETE', 'READY_TO_REVIEW'].includes(row.status) || ['NEEDS_REVIEW', 'INCOMPLETE'].includes(row.completenessStatus))),
        native: sum(row => row.originType === 'NATIVE_MANARATAK_COURSE'),
        external: sum(row => row.originType === 'EXTERNAL_LINKED_COURSE'),
        legacyPaidOrigin: sum(row => row.originType === 'PAID_COURSE'),
      };
      if (filters.originType === CourseOriginType.EXTERNAL_LINKED_COURSE) {
        const broken = await this.prisma.course.count({ where: { AND: [where, courseLinkHealthWhere('BROKEN')] } });
        const needsVerification = await this.prisma.course.count({ where: { AND: [where, { OR: [courseLinkHealthWhere('UNKNOWN'), courseLinkHealthWhere('NEEDS_REVIEW')] }] } });
        result.externalOverview = { broken, needsVerification, incomplete: sum(row => row.completenessStatus === 'INCOMPLETE'),
          ready: sum(row => row.status === 'READY_TO_PUBLISH'), archived: sum(row => row.status === 'ARCHIVED') };
      }
    }
    return result;
  }

  private publishedWhere(scope: Prisma.CourseWhereInput = {}): Promise<Prisma.CourseWhereInput> {
    return currentPublicCourseEligibility(this.prisma, scope);
  }

  public async catalogOptions(input: { field: 'learningLanguage' | 'difficultyLevel'; originType?: CourseOriginType; search?: string; page: number }): Promise<{ data: string[]; hasMore: boolean }> {
    if (!['learningLanguage', 'difficultyLevel'].includes(input.field)) throw new Error('COURSE_CATALOG_OPTION_FIELD_FORBIDDEN');
    const column = input.field === 'learningLanguage'
      ? Prisma.sql`COALESCE(NULLIF(btrim("learningLanguage"), ''), CASE WHEN "originType" = 'EXTERNAL_LINKED_COURSE' THEN NULLIF(btrim("learningLanguageRaw"), '') END)`
      : Prisma.sql`COALESCE(NULLIF(btrim("difficultyLevel"), ''), CASE WHEN "originType" = 'EXTERNAL_LINKED_COURSE' THEN NULLIF(btrim("studyLevelRaw"), '') END)`;
    const origin = input.originType ? Prisma.sql`AND "originType" = ${input.originType}` : Prisma.empty;
    const search = input.search ? Prisma.sql`AND strpos(lower(${column}), lower(${input.search})) > 0` : Prisma.empty;
    // DISTINCT must execute in PostgreSQL; Prisma's client-side distinct may otherwise
    // materialize the catalog before applying the picker page boundary.
    const data = await this.prisma.$queryRaw<Array<{ value: string }>>(Prisma.sql`
      SELECT DISTINCT ${column} AS "value" FROM "Course"
      WHERE ${column} IS NOT NULL AND btrim(${column}) <> '' ${origin} ${search}
      ORDER BY "value" ASC LIMIT 26 OFFSET ${(Math.max(1, Math.min(input.page, 1000)) - 1) * 25}
    `);
    return { data: data.slice(0, 25).map(row => row.value), hasMore: data.length > 25 };
  }

  public async findPublishedBySlug(slug: string): Promise<CourseDto | null> {
    if (!this.transactionBound) return this.prisma.$transaction(
      tx => new PrismaCourseRepository(tx as unknown as PrismaClient, true).findPublishedBySlug(slug),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
    );
    const record = await this.prisma.course.findFirst({ where: await this.publishedWhere({ slug }),
      include: {
        externalProvider: { select: { displayName: true } },
        majorProjections: { where: { projectionState: 'APPROVED', major: { status: 'PUBLISHED' } }, select: { major: { select: { id: true, publicId: true, slug: true, displayName: true, localizedNameAr: true, localizedNameEn: true } } } },
        academicTaxonomyLinks: { where: { reviewState: 'APPROVED', taxonomyNode: { status: 'ACTIVE' } }, take: 3, select: { taxonomyNode: { select: { id: true, canonicalName: true, localizedNames: true } } } },
      },
    });
    return record ? this.mapToDto(record as CourseRecord) : null;
  }

  public async stampVersionActor(id:string,version:number,actorId:string):Promise<void> {
    if(!this.transactionBound)throw new Error('COURSE_ATOMIC_TRANSACTION_CONTEXT_REQUIRED');
    await this.prisma.courseVersion.updateMany({where:{courseId:id,versionNumber:version,createdBy:null},data:{createdBy:actorId}});
  }
  public async isPubliclyEligible(id:string):Promise<boolean> {
    const rows=await this.prisma.$queryRaw<Array<{id:string}>>(Prisma.sql`SELECT c.id FROM "Course" c WHERE c.id=${id} AND c.status='PUBLISHED' AND c."completenessStatus"='COMPLETE' AND ${coursePublicTrustPredicate()} LIMIT 1`);
    return rows.length===1;
  }
  private async taxonomyDescendants(nodeId: string): Promise<string[]> {
    const rows = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      WITH RECURSIVE field_nodes(id) AS (
        SELECT id FROM "AcademicTaxonomyNode" WHERE id=${nodeId} AND status='ACTIVE'
        UNION
        SELECT n.id FROM "AcademicTaxonomyEdge" e JOIN field_nodes p ON p.id=e."parentNodeId"
        JOIN "AcademicTaxonomyNode" n ON n.id=e."childNodeId" WHERE n.status='ACTIVE'
      ) SELECT id FROM field_nodes
    `);
    return rows.map((r) => r.id);
  }
  public async listPublished(filters: PublicCourseFilters): Promise<PaginatedCourseResult<CourseDto>> {
    if (!this.transactionBound) return this.prisma.$transaction(
      tx => new PrismaCourseRepository(tx as unknown as PrismaClient, true).listPublished(filters),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, maxWait: 15000, timeout: 45000 },
    );
    const filtersWhere: Prisma.CourseWhereInput = {};
    const andFilters: Prisma.CourseWhereInput[] = [];

    if (filters.accessType) filtersWhere.accessType = filters.accessType;
    if (filters.originType) filtersWhere.originType = filters.originType;
    if (filters.platformName) {
      andFilters.push({
        OR: [
          { platformName: { contains: filters.platformName, mode: 'insensitive' } },
          { providerName: { contains: filters.platformName, mode: 'insensitive' } },
          { externalProvider: { is: { displayName: { contains: filters.platformName, mode: 'insensitive' } } } },
        ],
      });
    }
    if (filters.category) filtersWhere.category = filters.category;
    if (filters.learningLanguage) {
      andFilters.push({
        OR: [
          { learningLanguage: { contains: filters.learningLanguage, mode: 'insensitive' } },
          { learningLanguageRaw: { contains: filters.learningLanguage, mode: 'insensitive' } },
          { optionalFields: { path: ['ownerLocalizedDescriptions', 'ar', 'displayFields', 'learningLanguageLabel'], string_contains: filters.learningLanguage } },
        ],
      });
    }
    if (filters.difficultyLevel) {
      if (filters.difficultyLevel.trim() === 'مبتدئ / متوسط') {
        andFilters.push({
          OR: [
            { difficultyLevel: { contains: 'مبتدئ / متوسط', mode: 'insensitive' } },
            { difficultyLevel: null },
            { difficultyLevel: '' },
            { studyLevelRaw: { contains: 'Not officially specified', mode: 'insensitive' } },
            { optionalFields: { path: ['ownerLocalizedDescriptions', 'ar', 'displayFields', 'difficultyLevel'], string_contains: 'غير محدد' } },
          ],
        });
      } else {
        andFilters.push({
          OR: [
            { difficultyLevel: { contains: filters.difficultyLevel, mode: 'insensitive' } },
            { studyLevelRaw: { contains: filters.difficultyLevel, mode: 'insensitive' } },
            { optionalFields: { path: ['ownerLocalizedDescriptions', 'ar', 'displayFields', 'difficultyLevel'], string_contains: filters.difficultyLevel } },
          ],
        });
      }
    }
    if (filters.isFreeCertificate !== undefined) {
      filtersWhere.isFreeCertificate = filters.isFreeCertificate;
    }
    if (filters.taxonomyNodeId) {
      const descendants = await this.taxonomyDescendants(filters.taxonomyNodeId);
      filtersWhere.academicTaxonomyLinks = {
        some: {
          taxonomyNodeId: { in: descendants.length ? descendants : [filters.taxonomyNodeId] },
          reviewState: 'APPROVED',
          taxonomyNode: { status: 'ACTIVE' },
        },
      };
    }
    if (filters.majorId) {
      filtersWhere.majorProjections = {
        some: { majorId: filters.majorId, projectionState: 'APPROVED', major: { status: 'PUBLISHED' } },
      };
    }
    if (filters.search?.trim()) {
      const q = filters.search.trim();
      andFilters.push({
        OR: [
          { displayName: { contains: q, mode: 'insensitive' } },
          { canonicalName: { contains: q, mode: 'insensitive' } },
          { originalSourceTitle: { contains: q, mode: 'insensitive' } },
          { slug: { contains: q, mode: 'insensitive' } },
          { publicId: { contains: q, mode: 'insensitive' } },
          { category: { contains: q, mode: 'insensitive' } },
          { platformName: { contains: q, mode: 'insensitive' } },
          { providerName: { contains: q, mode: 'insensitive' } },
          { shortCourseTopicsRaw: { contains: q, mode: 'insensitive' } },
          { optionalFields: { path: ['ownerLocalizedDescriptions', 'ar', 'displayName'], string_contains: q } },
          { optionalFields: { path: ['ownerLocalizedDescriptions', 'en', 'displayName'], string_contains: q } },
          { optionalFields: { path: ['ownerLocalizedDescriptions', 'ar', 'displayFields', 'platformName'], string_contains: q } },
          { optionalFields: { path: ['ownerLocalizedDescriptions', 'ar', 'displayFields', 'shortTopics'], string_contains: q } },
          { externalProvider: { is: { OR: [
            { displayName: { contains: q, mode: 'insensitive' } },
            { canonicalName: { contains: q, mode: 'insensitive' } },
          ] } } },
        ],
      });
    }
    if (andFilters.length) filtersWhere.AND = andFilters;
    const where = await this.publishedWhere(filtersWhere);

    const includeRelations = {
      externalProvider: { select: { displayName: true } },
      majorProjections: { where: { projectionState: 'APPROVED', major: { status: 'PUBLISHED' } }, select: { major: { select: { id: true, publicId: true, slug: true, displayName: true, localizedNameAr: true, localizedNameEn: true } } } },
      academicTaxonomyLinks: { where: { reviewState: 'APPROVED', taxonomyNode: { status: 'ACTIVE' } }, take: 3, select: { taxonomyNode: { select: { id: true, canonicalName: true, localizedNames: true } } } },
    };

    const matchingRows = await this.prisma.course.findMany({ where, select: { id: true } });
    const total = matchingRows.length;
    const isPageMode = Boolean(filters.page && filters.page >= 1 && !filters.cursor);
    const pageSize = isPageMode
      ? Math.min(Math.max(filters.limit ?? 50, 1), 100)
      : boundedCursorLimit(filters.limit, 20, 100);
    const page = isPageMode ? Math.floor(filters.page!) : 1;

    if (total === 0) {
      return {
        data: [],
        total: 0,
        page,
        pageSize,
        totalPages: isPageMode ? 1 : 0,
        ...(isPageMode ? {} : { hasMore: false, nextCursor: null }),
      };
    }

    const candidateIds = matchingRows.map((row) => row.id);
    const platExpr = Prisma.sql`COALESCE(NULLIF(ep."displayName", ''), NULLIF(c."providerName", ''), NULLIF(c."platformName", ''), '')`;
    const platTierExpr = coursePlatformTierSql(platExpr);
    const platRankExpr = coursePlatformRankSql(platExpr);

    const cursorState = isPageMode ? { mode: 'offset' as const, offset: (page - 1) * pageSize } : decodeOffsetCursor(filters.cursor);
    const startOffset = cursorState.mode === 'offset' ? cursorState.offset : 0;

    const rankedIdsRows = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      WITH ranked AS (
        SELECT
          c.id,
          ${platTierExpr} AS plat_tier,
          ${platRankExpr} AS plat_rank,
          ROW_NUMBER() OVER (
            PARTITION BY ${platExpr}
            ORDER BY CASE WHEN c."isFreeCertificate" = TRUE THEN 0 ELSE 1 END ASC, c.id ASC
          ) AS plat_seq
        FROM "Course" c
        LEFT JOIN "ExternalCourseProvider" ep ON ep.id = c."externalProviderId"
        WHERE c.id = ANY(${candidateIds}::text[])
      )
      SELECT id
      FROM ranked
      ORDER BY
        plat_tier ASC,
        CASE WHEN plat_tier = 1 THEN FLOOR((plat_seq - 1) / 2) ELSE 0 END ASC,
        plat_rank ASC,
        plat_seq ASC,
        id ASC
      LIMIT ${isPageMode ? pageSize : pageSize + 1} OFFSET ${startOffset}
    `);

    const hasMore = isPageMode ? page * pageSize < total : rankedIdsRows.length > pageSize;
    const pageIds = (isPageMode ? rankedIdsRows : rankedIdsRows.slice(0, pageSize)).map((r) => r.id);
    if (!pageIds.length) {
      return {
        data: [],
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
        ...(isPageMode ? {} : { hasMore: false, nextCursor: null }),
      };
    }

    const hydratedRows = await this.prisma.course.findMany({
      where: { id: { in: pageIds } },
      include: includeRelations,
    });
    const byId = new Map(hydratedRows.map((row: any) => [String(row.id), this.mapToDto(row as CourseRecord)]));
    const orderedData = pageIds.map((id) => byId.get(id)).filter((item): item is CourseDto => Boolean(item));

    if (isPageMode) {
      return {
        data: orderedData,
        total,
        page,
        pageSize,
        totalPages: Math.max(1, Math.ceil(total / pageSize)),
      };
    }

    return {
      data: orderedData,
      total,
      page: Math.floor(startOffset / pageSize) + 1,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
      hasMore,
      nextCursor: hasMore ? encodeOffsetCursor(startOffset + pageSize) : null,
    };
  }

  public async listPublishedFacets(filters?: { originType?: CourseOriginType; taxonomyNodeId?: string }): Promise<PublicCourseFacetsDto> {
    if (!this.transactionBound) return this.prisma.$transaction(
      tx => new PrismaCourseRepository(tx as unknown as PrismaClient, true).listPublishedFacets(filters),
      { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead, maxWait: 15000, timeout: 45000 },
    );

    const excludedExternalIds = await listIneligiblePublishedExternalCourseIds(this.prisma);
    const originCondition = filters?.originType
      ? Prisma.sql`AND c."originType" = ${filters.originType}`
      : Prisma.empty;
    const excludedCondition = excludedExternalIds.length
      ? Prisma.sql`AND NOT (c."originType" = 'EXTERNAL_LINKED_COURSE' AND c.id = ANY(${excludedExternalIds}::text[]))`
      : Prisma.empty;
    const baseEligibleSql = Prisma.sql`
      c.status = 'PUBLISHED'
      AND c."completenessStatus" = 'COMPLETE'
      ${originCondition}
      AND (
        c."originType" <> 'EXTERNAL_LINKED_COURSE'
        OR (
          c."isStudyFree" = TRUE
          AND c."accessType" IN ('FREE_STUDY', 'FREE_STUDY_AND_CERTIFICATE')
          AND EXISTS (SELECT 1 FROM "ExternalCourseProvider" p WHERE p.id = c."externalProviderId" AND p.status = 'APPROVED')
        )
      )
      AND (
        (c."learningLanguageReferenceId" IS NULL AND COALESCE(c."learningLanguageRaw", '') = '' AND COALESCE(c."learningLanguage", '') = '')
        OR (
          c."learningLanguageResolutionState" = 'RESOLVED'
          AND EXISTS (SELECT 1 FROM "ReferenceLanguage" rl WHERE rl.id = c."learningLanguageReferenceId" AND rl."isActive" = TRUE AND rl."lifecycleState" = 'ACTIVE')
        )
      )
      ${excludedCondition}
    `;

    const metaQuery = this.prisma.$queryRaw<Array<{ plat: string; lang: string; raw_lvl: string }>>(Prisma.sql`
      SELECT
        COALESCE(NULLIF(ep."displayName", ''), NULLIF(c."providerName", ''), NULLIF(c."platformName", ''), '') AS plat,
        COALESCE(NULLIF(c."optionalFields"->'ownerLocalizedDescriptions'->'ar'->'displayFields'->>'learningLanguageLabel', ''), NULLIF(c."learningLanguage", ''), '') AS lang,
        COALESCE(NULLIF(c."optionalFields"->'ownerLocalizedDescriptions'->'ar'->'displayFields'->>'difficultyLevel', ''), NULLIF(c."difficultyLevel", ''), NULLIF(c."studyLevelRaw", ''), '') AS raw_lvl
      FROM "Course" c
      LEFT JOIN "ExternalCourseProvider" ep ON ep.id = c."externalProviderId"
      WHERE ${baseEligibleSql}
    `);

    const fieldQuery = this.prisma.$queryRaw<Array<{ id: string; label_ar: string | null; label_en: string; cnt: number }>>(Prisma.sql`
      WITH RECURSIVE eligible_courses(id) AS (
        SELECT c.id FROM "Course" c WHERE ${baseEligibleSql}
      ),
      tree(course_id, node_id) AS (
        SELECT l."courseId", l."taxonomyNodeId"
        FROM "CourseAcademicTaxonomyLink" l
        JOIN eligible_courses ec ON ec.id = l."courseId"
        JOIN "AcademicTaxonomyNode" n ON n.id = l."taxonomyNodeId" AND n.status = 'ACTIVE'
        WHERE l."reviewState" = 'APPROVED'
        UNION
        SELECT t.course_id, e."parentNodeId"
        FROM tree t
        JOIN "AcademicTaxonomyEdge" e ON e."childNodeId" = t.node_id
      )
      SELECT n.id, n."localizedNames"->>'ar' AS label_ar, COALESCE(n."localizedNames"->>'en', n."canonicalName") AS label_en,
             count(DISTINCT t.course_id)::int AS cnt
      FROM tree t
      JOIN "AcademicTaxonomyNode" n ON n.id = t.node_id
      WHERE n."nodeType" = 'ACADEMIC_FIELD' AND n.status = 'ACTIVE'
      GROUP BY n.id, n."localizedNames", n."canonicalName"
      ORDER BY cnt DESC, label_ar ASC
    `);

    let majorQuery: Promise<Array<{ id: string; label_ar: string | null; label_en: string; degree_level: string | null; cnt: number }>>;
    if (filters?.taxonomyNodeId) {
      const descendants = await this.taxonomyDescendants(filters.taxonomyNodeId);
      const targetNodes = descendants.length ? descendants : [filters.taxonomyNodeId];
      majorQuery = this.prisma.$queryRaw<Array<{ id: string; label_ar: string | null; label_en: string; degree_level: string | null; cnt: number }>>(Prisma.sql`
        WITH scoped_courses(id) AS (
          SELECT DISTINCT l."courseId"
          FROM "CourseAcademicTaxonomyLink" l
          JOIN "Course" c ON c.id = l."courseId"
          WHERE ${baseEligibleSql}
            AND l."reviewState" = 'APPROVED'
            AND l."taxonomyNodeId" = ANY(${targetNodes}::text[])
        )
        SELECT m.id,
               COALESCE(NULLIF(m."localizedNameAr", ''), m."displayName") AS label_ar,
               COALESCE(NULLIF(m."localizedNameEn", ''), m."displayName") AS label_en,
               CASE
                 WHEN m."publicId" LIKE 'MJR-%' THEN 'BACHELOR'
                 WHEN m."publicId" LIKE 'MAS-%' THEN 'MASTER'
                 WHEN m."publicId" LIKE 'DOC-%' THEN 'DOCTORATE'
                 WHEN m."publicId" LIKE 'FEL-%' THEN 'FELLOWSHIP'
                 ELSE NULL
               END AS degree_level,
               count(DISTINCT p."courseId")::int AS cnt
        FROM "CourseMajorProjection" p
        JOIN scoped_courses sc ON sc.id = p."courseId"
        JOIN "Major" m ON m.id = p."majorId" AND m.status = 'PUBLISHED'
        WHERE p."projectionState" = 'APPROVED'
        GROUP BY m.id, m."publicId", m."localizedNameAr", m."localizedNameEn", m."displayName"
        ORDER BY cnt DESC,
          CASE
            WHEN m."publicId" LIKE 'MJR-%' THEN 1
            WHEN m."publicId" LIKE 'MAS-%' THEN 2
            WHEN m."publicId" LIKE 'DOC-%' THEN 3
            WHEN m."publicId" LIKE 'FEL-%' THEN 4
            ELSE 5
          END ASC,
          label_ar ASC
        LIMIT 200
      `);
    } else {
      majorQuery = this.prisma.$queryRaw<Array<{ id: string; label_ar: string | null; label_en: string; degree_level: string | null; cnt: number }>>(Prisma.sql`
        WITH eligible_courses(id) AS (
          SELECT c.id FROM "Course" c WHERE ${baseEligibleSql}
        )
        SELECT m.id,
               COALESCE(NULLIF(m."localizedNameAr", ''), m."displayName") AS label_ar,
               COALESCE(NULLIF(m."localizedNameEn", ''), m."displayName") AS label_en,
               CASE
                 WHEN m."publicId" LIKE 'MJR-%' THEN 'BACHELOR'
                 WHEN m."publicId" LIKE 'MAS-%' THEN 'MASTER'
                 WHEN m."publicId" LIKE 'DOC-%' THEN 'DOCTORATE'
                 WHEN m."publicId" LIKE 'FEL-%' THEN 'FELLOWSHIP'
                 ELSE NULL
               END AS degree_level,
               count(DISTINCT p."courseId")::int AS cnt
        FROM "CourseMajorProjection" p
        JOIN eligible_courses ec ON ec.id = p."courseId"
        JOIN "Major" m ON m.id = p."majorId" AND m.status = 'PUBLISHED'
        WHERE p."projectionState" = 'APPROVED'
        GROUP BY m.id, m."publicId", m."localizedNameAr", m."localizedNameEn", m."displayName"
        ORDER BY cnt DESC,
          CASE
            WHEN m."publicId" LIKE 'MJR-%' THEN 1
            WHEN m."publicId" LIKE 'MAS-%' THEN 2
            WHEN m."publicId" LIKE 'DOC-%' THEN 3
            WHEN m."publicId" LIKE 'FEL-%' THEN 4
            ELSE 5
          END ASC,
          label_ar ASC
        LIMIT 200
      `);
    }

    const [metaRows, fieldRows, majorRows] = await Promise.all([metaQuery, fieldQuery, majorQuery]);
    if (!metaRows.length) {
      return { total: 0, academicFields: [], majors: [], platforms: [], languages: [], levels: [] };
    }

    const platformMap = new Map<string, number>();
    const langMap = new Map<string, number>();
    const levelMap = new Map<string, number>();
    for (const r of metaRows) {
      const plat = cleanFacetText(r.plat);
      if (plat && isCleanFacetValue(plat, 60)) platformMap.set(plat, (platformMap.get(plat) ?? 0) + 1);
      let lang = cleanFacetText(r.lang);
      if (lang === 'الماليزية') lang = 'الملايوية';
      if (lang && isCleanFacetValue(lang, 36)) langMap.set(lang, (langMap.get(lang) ?? 0) + 1);
      const lvlNorm = (r.raw_lvl || '').trim().toLowerCase();
      const canonicalLvl =
        /advanced|متقدم/.test(lvlNorm)
          ? 'متقدم'
          : /intermediate|متوسط/.test(lvlNorm) && !/beginner|مبتدئ/.test(lvlNorm)
            ? 'متوسط'
            : /beginner|entry|intro|سهل|تمهيد|مبتدئ|مستوى الدخول/.test(lvlNorm) && !/intermediate|متوسط/.test(lvlNorm)
              ? 'مبتدئ'
              : /all|جميع/.test(lvlNorm)
                ? 'جميع المستويات'
                : 'مبتدئ / متوسط';
      levelMap.set(canonicalLvl, (levelMap.get(canonicalLvl) ?? 0) + 1);
    }

    const degreeArMap: Record<string, string> = {
      BACHELOR: 'بكالوريوس',
      MASTER: 'ماجستير',
      DOCTORATE: 'دكتوراه',
      FELLOWSHIP: 'زمالة',
      DIPLOMA: 'دبلوم',
    };
    const degreeEnMap: Record<string, string> = {
      BACHELOR: 'Bachelor',
      MASTER: 'Master',
      DOCTORATE: 'Doctorate',
      FELLOWSHIP: 'Fellowship',
      DIPLOMA: 'Diploma',
    };
    const nameCounts = new Map<string, number>();
    for (const r of majorRows) {
      const k = cleanFacetText(r.label_ar || r.label_en);
      if (!k || !isCleanFacetValue(k, 52)) continue;
      nameCounts.set(k, (nameCounts.get(k) ?? 0) + 1);
    }

    const dedupedMajors = [...new Map(
      majorRows
        .filter((r) => isCleanFacetValue(cleanFacetText(r.label_ar || r.label_en), 52))
        .map((r) => {
          const baseAr = cleanFacetText(r.label_ar || r.label_en);
          const baseEn = cleanFacetText(r.label_en);
          const dup = (nameCounts.get(baseAr) ?? 0) > 1;
          const degKey = (r.degree_level || '').toUpperCase();
          const labelAr = dup && degreeArMap[degKey] ? `${baseAr} (${degreeArMap[degKey]})` : baseAr;
          const labelEn = dup && degreeEnMap[degKey] ? `${baseEn} (${degreeEnMap[degKey]})` : baseEn;
          return [labelAr, { id: r.id, labelAr, labelEn, count: r.cnt }] as const;
        }),
    ).values()].sort(
      (a, b) =>
        majorPrestigeRank(a.labelAr, a.labelEn) - majorPrestigeRank(b.labelAr, b.labelEn) ||
        b.count - a.count ||
        a.labelAr.localeCompare(b.labelAr, 'ar'),
    );

    const orderedFields = fieldRows
      .map((r) => ({
        id: r.id,
        labelAr: cleanFacetText(r.label_ar || r.label_en),
        labelEn: cleanFacetText(r.label_en),
        count: r.cnt,
      }))
      .filter((item) => isCleanFacetValue(item.labelAr, 60))
      .sort(
        (a, b) =>
          academicFieldPrestigeRank(a.labelAr, a.labelEn) - academicFieldPrestigeRank(b.labelAr, b.labelEn) ||
          b.count - a.count ||
          a.labelAr.localeCompare(b.labelAr, 'ar'),
      );

    const orderedPlatforms = [...platformMap.entries()]
      .sort(
        (a, b) =>
          coursePlatformPrestigeRank(a[0]) - coursePlatformPrestigeRank(b[0]) ||
          b[1] - a[1] ||
          a[0].localeCompare(b[0]),
      )
      .map(([value, count]) => ({ value, count }));

    return {
      total: metaRows.length,
      academicFields: orderedFields,
      majors: dedupedMajors,
      platforms: orderedPlatforms,
      languages: [...langMap.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, count })),
      levels: [...levelMap.entries()].sort((a, b) => b[1] - a[1]).map(([value, count]) => ({ value, count })),
    };
  }

  private async listPage(
    where: Prisma.CourseWhereInput,
    page: number,
    pageSize: number,
    sort?: CourseFilters['sort'],
    catalog = false,
  ): Promise<PaginatedCourseResult<CourseDto>> {
    const [data, total] = await Promise.all([
      this.prisma.course.findMany({
        where,
        skip: (page - 1) * pageSize,
        take: pageSize,
        orderBy: courseCatalogOrder(sort),
        ...(catalog ? { include: {
          externalProvider: { select: { displayName: true } },
          majorProjections: { where: { projectionState: 'APPROVED' }, select: { major: { select: { id: true, displayName: true } } } },
        } } : {}),
      }),
      this.prisma.course.count({ where }),
    ]);

    return {
      data: data.map((record) => this.mapToDto(record)),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  private async withVersionTransaction<T>(work: (db: any) => Promise<T>): Promise<T> {
    const candidate = this.prisma as any;
    if (typeof candidate.$transaction === 'function') {
      return candidate.$transaction((tx: any) => work(tx), {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    }
    // Transaction-bound repositories created by withTransaction already participate
    // in the outer atomic business/audit/outbox boundary.
    return work(candidate);
  }

  private async captureVersion(db: any, course: any, reason: string): Promise<void> {
    const [modules, lessons, assets, quizzes, questionBanks, questions, contentBlocks] = await Promise.all([
      db.courseModule.findMany({ where: { courseId: course.id }, orderBy: { position: 'asc' } }),
      db.courseLesson.findMany({ where: { courseId: course.id }, orderBy: [{ moduleId: 'asc' }, { position: 'asc' }] }),
      db.courseLessonAsset.findMany({ where: { courseId: course.id }, orderBy: [{ lessonId: 'asc' }, { position: 'asc' }] }),
      db.courseQuiz.findMany({ where: { courseId: course.id }, orderBy: { position: 'asc' } }),
      db.courseQuestionBank.findMany({ where: { courseId: course.id }, orderBy: { createdAt: 'asc' } }),
      db.courseQuestion.findMany({ where: { courseId: course.id }, orderBy: [{ quizId: 'asc' }, { position: 'asc' }] }),
      db.courseLessonContentBlock.findMany({ where: { courseId: course.id, status: { not: 'ARCHIVED' } }, orderBy: [{ lessonId: 'asc' }, { position: 'asc' }] }),
    ]);
    const snapshot = JSON.parse(JSON.stringify({ course, modules, lessons, assets, quizzes, questionBanks, questions, contentBlocks }));
    await db.courseVersion.create({
      data: { courseId: course.id, versionNumber: course.version, reason, snapshot },
    });
  }

  private mapToDto(record: CourseRecord): CourseDto {
    const firstTax = record.academicTaxonomyLinks?.[0]?.taxonomyNode;
    const taxNames = firstTax?.localizedNames && typeof firstTax.localizedNames === 'object' && !Array.isArray(firstTax.localizedNames)
      ? (firstTax.localizedNames as Record<string, unknown>)
      : {};
    const academicFieldAr = typeof taxNames.ar === 'string' && taxNames.ar.trim() ? taxNames.ar.trim() : undefined;
    const academicFieldEn = (typeof taxNames.en === 'string' && taxNames.en.trim() ? taxNames.en.trim() : firstTax?.canonicalName) || undefined;
    return {
      id: record.id,
      providerDisplayName: record.externalProvider?.displayName,
      academicFieldId: firstTax?.id,
      academicFieldAr,
      academicFieldEn,
      relatedMajors: (() => {
        const degreeRank = (publicId?: string): number => {
          const code = (publicId || '').toUpperCase();
          if (code.startsWith('MJR-')) return 1; // Bachelor first
          if (code.startsWith('MAS-')) return 2; // Master second
          if (code.startsWith('DOC-')) return 3; // Doctorate third
          if (code.startsWith('FEL-')) return 4; // Fellowship fourth
          return 5;
        };
        const sorted = [...(record.majorProjections ?? [])].sort(
          (a, b) => degreeRank(a.major.publicId) - degreeRank(b.major.publicId),
        );
        const byName = new Map<string, { id: string; slug?: string; name: string }>();
        for (const row of sorted) {
          const nameAr = (row.major.localizedNameAr || row.major.displayName || '').trim();
          const key = nameAr || row.major.id;
          // Keep the first (highest degree priority: Bachelor -> Master -> Doctorate)
          if (!byName.has(key)) {
            byName.set(key, { id: row.major.id, slug: row.major.slug, name: nameAr || row.major.displayName });
          }
        }
        return [...byName.values()];
      })(),
      publicId: record.publicId,
      slug: record.slug,
      canonicalName: record.canonicalName,
      canonicalDedupKey: record.canonicalDedupKey,
      displayName: record.displayName,
      accessType: parseAccessType(record.accessType),
      originType: parseOriginType(record.originType),
      directCourseUrl: record.directCourseUrl,
      status: parseStatus(record.status),
      completenessStatus: parseCompleteness(record.completenessStatus),
      version: record.version,
      externalProviderId: record.externalProviderId ?? undefined,
      originalSourceTitle: record.originalSourceTitle ?? undefined,
      isStudyFree: record.isStudyFree ?? undefined,
      isFreeCertificate: record.isFreeCertificate ?? undefined,
      certificateType: record.certificateType ?? undefined,
      learningLanguageRaw: record.learningLanguageRaw ?? undefined,
      learningLanguageReferenceId: record.learningLanguageReferenceId ?? undefined,
      studyLevelRaw: record.studyLevelRaw ?? undefined,
      studyDurationRaw: record.studyDurationRaw ?? undefined,
      shortCourseTopicsRaw: record.shortCourseTopicsRaw ?? undefined,
      platformName: record.platformName ?? undefined,
      providerName: record.providerName ?? undefined,
      learningLanguage: record.learningLanguage ?? undefined,
      studyDuration: record.studyDuration ?? undefined,
      certificateAvailable: record.certificateAvailable ?? undefined,
      category: record.category ?? undefined,
      difficultyLevel: record.difficultyLevel ?? undefined,
      sourceUrl: record.sourceUrl ?? undefined,
      officialSourceUrl: record.officialSourceUrl ?? undefined,
      thumbnailAssetId: record.thumbnailAssetId ?? undefined,
      sourceImportRecordId: record.sourceImportRecordId ?? undefined,
      optionalFields: sanitizeOptionalFields(record.optionalFields),
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }
}
