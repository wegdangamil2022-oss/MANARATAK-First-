import { Prisma, PrismaClient } from '@prisma/client';
import { SearchRequest, SearchResult, type SearchMatch } from '@manaratak/domain';
import type {
  IPublicSearchGateway,
  PublicSearchCursorPage,
  PublicSearchInput,
  PublicSearchKind,
} from '@manaratak/application';

type SearchRow = {
  kind: PublicSearchKind | null;
  id: string | null;
  slug: string | null;
  title: string | null;
  subtitle: string | null;
  originType: string | null;
  contentType: string | null;
  score: number | null;
  filteredTotal: number | null;
  allTotal: number | null;
  countsByKind: Record<string, number> | null;
};

type CursorShape = { score: number; title: string; kind: PublicSearchKind; id: string };

const ALL_KINDS: readonly PublicSearchKind[] = [
  'scholarships',
  'universities',
  'majors',
  'countries',
  'courses',
  'exams',
  'articles',
  'services',
  'tools',
  'jobs',
];

function encodeCursor(value: CursorShape): string {
  return Buffer.from(JSON.stringify(value), 'utf8').toString('base64url');
}
function decodeCursor(value?: string): CursorShape | null {
  if (!value) return null;
  try {
    const raw = JSON.parse(
      Buffer.from(value, 'base64url').toString('utf8'),
    ) as Partial<CursorShape>;
    if (
      !Number.isFinite(raw.score) ||
      typeof raw.title !== 'string' ||
      typeof raw.id !== 'string' ||
      !ALL_KINDS.includes(raw.kind as PublicSearchKind)
    )
      return null;
    return raw as CursorShape;
  } catch {
    return null;
  }
}

export class PrismaPublicSearchEngineGateway implements IPublicSearchGateway {
  public constructor(private readonly prisma: PrismaClient) {}

  public async execute(request: SearchRequest): Promise<SearchResult> {
    if (request.scope.getValue() !== 'PUBLIC_CATALOG') throw new Error('SEARCH_SCOPE_UNSUPPORTED');
    if (request.pagination.page !== 1) throw new Error('PUBLIC_SEARCH_REQUIRES_CURSOR_PAGINATION');
    const startedAt = Date.now();
    const page = await this.searchPublic({
      query: request.criteria.query,
      locale: 'ar',
      limit: request.pagination.limit,
    });
    return new SearchResult(
      page.items.length + (page.hasMore ? 1 : 0),
      Date.now() - startedAt,
      page.items,
    );
  }

  public async searchPublic(input: PublicSearchInput): Promise<PublicSearchCursorPage> {
    const query = input.query.trim();
    if (!query) {
      return {
        items: [],
        hasMore: false,
        nextCursor: null,
        total: 0,
        allTotal: 0,
        page: 1,
        totalPages: 1,
        countsByKind: {},
      };
    }
    const limit = Math.max(1, Math.min(input.limit, 50));
    const cursor = decodeCursor(input.cursor);
    if (input.cursor && !cursor) throw new Error('SEARCH_CURSOR_INVALID');
    const pageNum =
      !cursor && input.page && Number.isInteger(input.page) && input.page >= 1
        ? Math.min(input.page, 500)
        : 1;
    const offset = cursor ? 0 : (pageNum - 1) * limit;
    const kinds = (input.kinds?.length ? input.kinds : [...ALL_KINDS]).filter(
      (kind, index, values) => ALL_KINDS.includes(kind) && values.indexOf(kind) === index,
    );
    if (!kinds.length) {
      return {
        items: [],
        hasMore: false,
        nextCursor: null,
        total: 0,
        allTotal: 0,
        page: pageNum,
        totalPages: 1,
        countsByKind: {},
      };
    }

    const titleCourse =
      input.locale === 'en'
        ? Prisma.sql`c."canonicalName"`
        : Prisma.sql`COALESCE(NULLIF(btrim(c."optionalFields"->'ownerLocalizedDescriptions'->'ar'->>'displayName'), ''), c."displayName")`;
    const titleUniversity =
      input.locale === 'en'
        ? Prisma.sql`u."canonicalName"`
        : Prisma.sql`COALESCE(NULLIF(btrim(ut."displayName"), ''), NULLIF(btrim(u."optionalFields"->'publicProfile'->>'officialNameAr'), ''), NULLIF(btrim(u."optionalFields"->'localizedNames'->>'ar'), ''), u."displayName")`;
    const titleScholarship =
      input.locale === 'en'
        ? Prisma.sql`COALESCE(NULLIF(btrim(s."optionalFields"->'metadata'->'sourcePresentation'->>'officialEnglishName'), ''), s."canonicalName")`
        : Prisma.sql`COALESCE(NULLIF(btrim(s."optionalFields"->'localizedNames'->>'ar'), ''), s."displayName")`;
    const titleMajor =
      input.locale === 'en'
        ? Prisma.sql`COALESCE(m."localizedNameEn", m."canonicalName")`
        : Prisma.sql`COALESCE(m."localizedNameAr", m."displayName")`;
    const titleExam =
      input.locale === 'en'
        ? Prisma.sql`COALESCE(t."localizedNameEn", t."canonicalName")`
        : Prisma.sql`COALESCE(t."localizedNameAr", t."displayName")`;
    const titleCountry =
      input.locale === 'en' ? Prisma.sql`co."name"` : Prisma.sql`COALESCE(co."nameAr", co."name")`;
    const titleTool = input.locale === 'en' ? Prisma.sql`st."nameEn"` : Prisma.sql`st."nameAr"`;

    const cursorClause = cursor
      ? Prisma.sql`
      AND (
        f.score < ${cursor.score}
        OR (f.score = ${cursor.score} AND lower(f.title) > lower(${cursor.title}))
        OR (f.score = ${cursor.score} AND lower(f.title) = lower(${cursor.title}) AND f.kind > ${cursor.kind})
        OR (f.score = ${cursor.score} AND lower(f.title) = lower(${cursor.title}) AND f.kind = ${cursor.kind} AND f.id > ${cursor.id})
      )`
      : Prisma.empty;
    const branchQueries: Prisma.Sql[] = [
      Prisma.sql`
        SELECT 'courses'::text AS kind, c.id, c.slug, ${titleCourse}::text AS title,
          COALESCE(c."providerName", c."platformName", '')::text AS subtitle,
          c."originType"::text AS "originType", NULL::text AS "contentType",
          concat_ws(' ', c."displayName", c."canonicalName", c."originalSourceTitle", c.slug, c."shortCourseTopicsRaw", c."optionalFields"->'ownerLocalizedDescriptions'->'ar'->>'displayName', c."optionalFields"->'ownerLocalizedDescriptions'->'en'->>'displayName', c."providerName", c."platformName", c.category, c."learningLanguage") AS document
        FROM "Course" c WHERE c.status = 'PUBLISHED'`,
      Prisma.sql`
        SELECT 'universities'::text AS kind, u.id, u.slug, ${titleUniversity}::text AS title,
          concat_ws(' · ', COALESCE(NULLIF(btrim(rc."nameAr"), ''), NULLIF(btrim(u."optionalFields"->'publicProfile'->>'countryAr'), ''), u.country), COALESCE(NULLIF(btrim(rcity."nameAr"), ''), NULLIF(btrim(u."optionalFields"->'publicProfile'->>'cityAr'), ''), u.city))::text AS subtitle,
          NULL::text AS "originType", NULL::text AS "contentType",
          concat_ws(' ', u."displayName", u."canonicalName", u.slug, ut."displayName", u."optionalFields"->'publicProfile'->>'officialNameAr', u."optionalFields"->'publicProfile'->>'officialNameEn', u."optionalFields"->'localizedNames'->>'ar', u."optionalFields"->'localizedNames'->>'en', u.country, rc.name, rc."nameAr", u."optionalFields"->'publicProfile'->>'countryAr', u.city, rcity.name, rcity."nameAr", u."optionalFields"->'publicProfile'->>'cityAr', u."institutionType") AS document
        FROM "University" u
        LEFT JOIN "UniversityTranslation" ut ON ut."universityId" = u.id AND ut.locale = 'ar' AND ut."reviewStatus" = 'PUBLISHED'
        LEFT JOIN "ReferenceCountry" rc ON rc.id = u."countryReferenceId"
        LEFT JOIN "ReferenceCity" rcity ON rcity.id = u."cityReferenceId"
        WHERE u.status = 'PUBLISHED'`,
      Prisma.sql`
        SELECT 'scholarships'::text AS kind, s.id, s.slug, ${titleScholarship}::text AS title,
          concat_ws(' · ', COALESCE(NULLIF(btrim(s."optionalFields"->>'studyCountry'), ''), s."providerName"), s."academicYear")::text AS subtitle,
          NULL::text AS "originType", NULL::text AS "contentType",
          concat_ws(' ', s."displayName", s."canonicalName", s.slug, s."optionalFields"->'localizedNames'->>'ar', s."optionalFields"->'localizedNames'->>'en', s."optionalFields"->'metadata'->'sourcePresentation'->>'officialEnglishName', s."optionalFields"->>'studyCountry', s."optionalFields"->>'sponsorName', s."optionalFields"->>'targetUniversities', s."optionalFields"->>'eligibleMajorsOrFields', s."providerName", s."academicYear", s."cycleName") AS document
        FROM "Scholarship" s WHERE s."publicationStatus" = 'PUBLISHED'`,
      Prisma.sql`
        SELECT 'majors'::text AS kind, m.id, m.slug, ${titleMajor}::text AS title,
          COALESCE(m."facultyName", '')::text AS subtitle,
          NULL::text AS "originType", NULL::text AS "contentType",
          concat_ws(' ', m."displayName", m."canonicalName", m.slug, m."localizedNameAr", m."localizedNameEn", m."facultyName") AS document
        FROM "Major" m WHERE m.status = 'PUBLISHED'`,
      Prisma.sql`
        SELECT 'exams'::text AS kind, t.id, t.slug, ${titleExam}::text AS title,
          COALESCE(t."providerName", '')::text AS subtitle,
          NULL::text AS "originType", NULL::text AS "contentType",
          concat_ws(' ', t."displayName", t."canonicalName", t.slug, t."localizedNameAr", t."localizedNameEn", t.abbreviation, t."providerName", t."testCategory") AS document
        FROM "InternationalTest" t WHERE t.status = 'PUBLISHED' AND t."isPubliclyVisible" = true`,
      Prisma.sql`
        SELECT 'articles'::text AS kind, p."contentId" AS id, p.slug, p.title::text AS title,
          COALESCE(p.summary, '')::text AS subtitle,
          NULL::text AS "originType", p."contentType"::text AS "contentType",
          concat_ws(' ', p.title, p.summary, p.slug, p."contentType", p."categorySlug") AS document
        FROM "CmsPublishedContent" p
        WHERE p.status = 'PUBLISHED' AND p.locale = ${input.locale} AND p."siteIdentifier" = 'manaratak'`,
      Prisma.sql`
        SELECT 'services'::text AS kind, sv.id, sv.slug, sv."displayName"::text AS title,
          COALESCE(sv."serviceDescription", '')::text AS subtitle,
          NULL::text AS "originType", NULL::text AS "contentType",
          concat_ws(' ', sv."displayName", sv."canonicalName", sv."serviceDescription", sv."serviceCategory", sv."providerName") AS document
        FROM "ServiceCatalogRecord" sv WHERE sv.status = 'PUBLISHED'`,
      Prisma.sql`
        SELECT 'jobs'::text AS kind, j.id, j.slug, j.title::text AS title,
          concat_ws(' · ', e."displayName", j.country, j.city)::text AS subtitle,
          NULL::text AS "originType", NULL::text AS "contentType",
          concat_ws(' ', j.title, j."canonicalTitle", j.description, j."jobCategory", j.country, j.city, e."displayName") AS document
        FROM "CareerJobPostingRecord" j JOIN "CareerEmployerRecord" e ON e.id = j."employerId" WHERE j.status = 'PUBLISHED'`,
      Prisma.sql`
        SELECT 'countries'::text AS kind, co.id, lower(co."iso2Code") AS slug, ${titleCountry}::text AS title,
          COALESCE(co.region, '')::text AS subtitle,
          NULL::text AS "originType", NULL::text AS "contentType",
          concat_ws(' ', co.name, co."nameAr", co."officialName", co."iso2Code", co."iso3Code", co.region, co.subregion) AS document
        FROM "ReferenceCountry" co WHERE co."isActive" = true AND co."lifecycleState" = 'ACTIVE'`,
      Prisma.sql`
        SELECT 'tools'::text AS kind, st.id, st."toolKey" AS slug, ${titleTool}::text AS title,
          ${input.locale === 'en' ? Prisma.sql`st."descriptionEn"` : Prisma.sql`st."descriptionAr"`}::text AS subtitle,
          NULL::text AS "originType", NULL::text AS "contentType",
          concat_ws(' ', st."nameAr", st."nameEn", st."descriptionAr", st."descriptionEn", st.category) AS document
        FROM "StudentToolDefinitionRecord" st WHERE st.lifecycle = 'ACTIVE' AND st.visibility = 'PUBLIC'`,
    ];
    const candidatesUnion = Prisma.join(branchQueries, ' UNION ALL ');
    const kindsFilter = Prisma.join(kinds);

    const rows = await this.prisma.$queryRaw<SearchRow[]>(Prisma.sql`
      WITH candidates AS (
        ${candidatesUnion}
      ), ranked AS (
        SELECT c.*,
          GREATEST(
            ts_rank_cd(to_tsvector('simple', c.document), plainto_tsquery('simple', ${query})),
            CASE
              WHEN lower(c.title) = lower(${query}) THEN 10.0
              WHEN lower(c.title) LIKE lower(${query}) || '%' THEN 6.0
              WHEN lower(c.title) ILIKE '%' || ${query} || '%' THEN 4.0
              WHEN c.document ILIKE '%' || ${query} || '%' THEN 1.0
              ELSE 0.0
            END
          )::double precision AS score
        FROM candidates c
        WHERE to_tsvector('simple', c.document) @@ plainto_tsquery('simple', ${query})
           OR c.document ILIKE '%' || ${query} || '%'
      ), kind_counts AS (
        SELECT
          COALESCE(jsonb_object_agg(kind, cnt), '{}'::jsonb) AS counts,
          COALESCE(SUM(cnt), 0)::int AS all_total
        FROM (SELECT kind, COUNT(*)::int AS cnt FROM ranked GROUP BY kind) s
      ), filtered AS (
        SELECT r.*, COUNT(*) OVER()::int AS "filteredTotal"
        FROM ranked r
        WHERE r.kind IN (${kindsFilter})
      )
      SELECT
        page_rows.kind,
        page_rows.id,
        page_rows.slug,
        page_rows.title,
        page_rows.subtitle,
        page_rows."originType",
        page_rows."contentType",
        page_rows.score,
        page_rows."filteredTotal",
        kc.all_total AS "allTotal",
        kc.counts AS "countsByKind"
      FROM kind_counts kc
      LEFT JOIN LATERAL (
        SELECT f.kind, f.id, f.slug, f.title, f.subtitle, f."originType", f."contentType", f.score, f."filteredTotal"
        FROM filtered f
        WHERE 1=1 ${cursorClause}
        ORDER BY f.score DESC, lower(f.title) ASC, f.kind ASC, f.id ASC
        LIMIT ${limit + 1}
        OFFSET ${offset}
      ) page_rows ON true
    `);

    const rawCounts = rows[0]?.countsByKind ?? {};
    const countsByKind: Partial<Record<PublicSearchKind, number>> = {};
    for (const k of ALL_KINDS) {
      const val = Number((rawCounts as Record<string, unknown>)[k] ?? 0);
      if (Number.isFinite(val) && val > 0) countsByKind[k] = val;
    }
    const allTotal = Number(rows[0]?.allTotal ?? 0);
    const validRows = rows.filter(
      (row): row is SearchRow & { kind: PublicSearchKind; id: string; slug: string; title: string } =>
        Boolean(row.id && row.kind && row.slug && row.title),
    );
    const computedFilteredTotal =
      validRows[0]?.filteredTotal !== null && validRows[0]?.filteredTotal !== undefined
        ? Number(validRows[0].filteredTotal)
        : kinds.reduce((sum, k) => sum + (countsByKind[k] ?? 0), 0);

    const visible = validRows.slice(0, limit);
    const items: SearchMatch[] = visible.map((row) => ({
      target: { entityNamespace: row.kind, resourceKey: row.id },
      score: Number(row.score ?? 0),
      payload: {
        kind: row.kind,
        id: row.id,
        slug: row.slug,
        title: row.title,
        subtitle: row.subtitle ?? undefined,
        originType: row.originType ?? undefined,
        contentType: row.contentType ?? undefined,
        url: `/${input.locale}/${this.routeSegment(row.kind)}/${encodeURIComponent(row.slug)}`,
      },
    }));
    const last = visible.at(-1);
    const totalPages = Math.max(1, Math.ceil(computedFilteredTotal / limit));
    return {
      items,
      hasMore: validRows.length > limit,
      nextCursor:
        validRows.length > limit && last
          ? encodeCursor({
              score: Number(last.score ?? 0),
              title: last.title,
              kind: last.kind,
              id: last.id,
            })
          : null,
      total: computedFilteredTotal,
      allTotal,
      page: pageNum,
      totalPages,
      countsByKind,
    };
  }

  private routeSegment(kind: PublicSearchKind): string {
    const map: Record<PublicSearchKind, string> = {
      scholarships: 'scholarships',
      universities: 'universities',
      majors: 'majors',
      countries: 'countries',
      courses: 'courses',
      exams: 'tests',
      articles: 'content',
      services: 'services',
      tools: 'tools',
      jobs: 'careers',
    };
    return map[kind];
  }
}
