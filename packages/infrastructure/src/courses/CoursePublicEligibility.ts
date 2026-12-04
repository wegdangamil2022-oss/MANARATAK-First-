import { Prisma } from '@prisma/client';
import { courseSourceApprovalPredicate } from './CoursePublicTrustPredicate';
import { publicCourseLanguageProof } from './CoursePublicLanguageProof';

/** Shared current owner proof for public detail, search/count, relations and CMS. */
export function publicCourseEligibility(): Prisma.CourseWhereInput {
  return {
    status: 'PUBLISHED',
    completenessStatus: 'COMPLETE',
    AND: [{ OR: [
      { originType: { not: 'EXTERNAL_LINKED_COURSE' } },
      {
        originType: 'EXTERNAL_LINKED_COURSE',
        accessType: { in: ['FREE_STUDY', 'FREE_STUDY_AND_CERTIFICATE'] },
        isStudyFree: true,
        externalProvider: { is: { status: 'APPROVED' } },
      },
    ] }, publicCourseLanguageProof()],
  };
}

function normalizedUrl(value: string): string | null {
  try {
    const url = new URL(value);
    if (!['https:', 'http:'].includes(url.protocol) || url.username || url.password) return null;
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (key.toLowerCase().startsWith('utm_') || ['gclid', 'fbclid'].includes(key.toLowerCase())) url.searchParams.delete(key);
    }
    if (url.pathname !== '/') url.pathname = url.pathname.replace(/\/+$/, '');
    return url.toString();
  } catch { return null; }
}

const EXTERNAL_ELIGIBILITY_CACHE_TTL_MS = 90_000;
let cachedIneligibleExternalIds: { ids: string[]; expiresAt: number } | null = null;
let inFlightIneligibleExternalIds: Promise<string[]> | null = null;

function isEligibilityCacheEnabled(): boolean {
  return process.env.NODE_ENV !== 'test' && !process.env.VITEST;
}

export function invalidateExternalCourseEligibilityCache(): void {
  cachedIneligibleExternalIds = null;
  inFlightIneligibleExternalIds = null;
}

/** Resolve cross-owner URL/provider equality in the caller's public-read snapshot.
 * Prisma relation filters cannot compare a child's URL/provider to its Course.
 * Batch proof hydration to avoid one query per Course; apply the allowlist before
 * pagination/count so withdrawn records cannot produce short pages or bad totals.
 */
export async function listIneligiblePublishedExternalCourseIds(
  db: Pick<Prisma.TransactionClient, 'course' | '$queryRaw'>,
): Promise<string[]> {
  if (isEligibilityCacheEnabled()) {
    const now = Date.now();
    if (cachedIneligibleExternalIds && cachedIneligibleExternalIds.expiresAt > now) {
      return cachedIneligibleExternalIds.ids;
    }
    if (inFlightIneligibleExternalIds) {
      return inFlightIneligibleExternalIds;
    }
  }

  const run = async (): Promise<string[]> => {
    // Single-query complement verification of all published external courses enforcing 100% of:
    // - publicCourseLanguageProof (missing language claim OR RESOLVED active ReferenceLanguage)
    // - courseSourceApprovalPredicate (APPROVED provider, allowlisted HTTPS domain, matching CourseSourceApproval & CourseVersion history, ACTIVE CourseSourceIdentity, VERIFIED current CourseSourceUrlHistory)
    // - single current history row (hist_cnt = 1) + JS normalizedUrl() equality
    // Push trivial exact-match clean rows out inside PostgreSQL and pre-aggregate history counts
    // in a single pass instead of a per-row correlated subquery across 20,000+ rows.
    const rows = await db.$queryRaw<Array<{
      id: string;
      direct_url: string;
      current_url: string | null;
      hist_url: string | null;
      hist_norm_url: string | null;
      hist_cnt: number;
      trust_ok: boolean;
    }>>(Prisma.sql`
      WITH current_history_counts AS (
        SELECT "courseSourceIdentityId", count(*)::int AS hist_cnt
        FROM "CourseSourceUrlHistory"
        WHERE "isCurrent" = TRUE
        GROUP BY "courseSourceIdentityId"
      ),
      candidate AS (
        SELECT
          c.id,
          c."directCourseUrl" AS direct_url,
          si."currentUrl" AS current_url,
          h.url AS hist_url,
          h."normalizedUrl" AS hist_norm_url,
          COALESCE(hc.hist_cnt, 0) AS hist_cnt,
          (
            (
              (c."learningLanguageReferenceId" IS NULL AND COALESCE(c."learningLanguageRaw", '') = '' AND COALESCE(c."learningLanguage", '') = '')
              OR (
                c."learningLanguageResolutionState" = 'RESOLVED'
                AND EXISTS (SELECT 1 FROM "ReferenceLanguage" rl WHERE rl.id = c."learningLanguageReferenceId" AND rl."isActive" = TRUE AND rl."lifecycleState" = 'ACTIVE')
              )
            )
            AND ${courseSourceApprovalPredicate()}
          ) AS trust_ok
        FROM "Course" c
        LEFT JOIN "CourseSourceIdentity" si
          ON si."courseId" = c.id
         AND si."providerId" = c."externalProviderId"
         AND si.status = 'ACTIVE'
        LEFT JOIN current_history_counts hc
          ON hc."courseSourceIdentityId" = si.id
        LEFT JOIN "CourseSourceUrlHistory" h
          ON h."courseSourceIdentityId" = si.id
         AND h."isCurrent" = TRUE
         AND h."checkedAt" IS NOT NULL
         AND h."verificationState" IN ('VERIFIED', 'REDIRECTED')
        WHERE c."originType" = 'EXTERNAL_LINKED_COURSE'
          AND c.status = 'PUBLISHED'
          AND c."completenessStatus" = 'COMPLETE'
          AND c."isStudyFree" = TRUE
          AND c."accessType" IN ('FREE_STUDY', 'FREE_STUDY_AND_CERTIFICATE')
      ),
      valid_ids AS (
        SELECT DISTINCT id
        FROM candidate
        WHERE trust_ok IS TRUE
          AND hist_cnt = 1
          AND direct_url LIKE 'https://%'
          AND direct_url NOT LIKE '%@%'
          AND direct_url NOT LIKE '%#%'
          AND current_url = direct_url
          AND hist_url = direct_url
          AND hist_norm_url = direct_url
      )
      SELECT c.*
      FROM candidate c
      WHERE NOT EXISTS (SELECT 1 FROM valid_ids v WHERE v.id = c.id)
    `);

    const byId = new Map<string, boolean>();
    for (const row of rows) {
      let ok = false;
      if (row.trust_ok && row.hist_cnt === 1 && row.current_url && row.hist_url && row.hist_norm_url) {
        const url = normalizedUrl(row.direct_url);
        if (
          url &&
          normalizedUrl(row.current_url) === url &&
          normalizedUrl(row.hist_url) === url &&
          normalizedUrl(row.hist_norm_url) === url
        ) {
          ok = true;
        }
      }
      byId.set(row.id, (byId.get(row.id) ?? false) || ok);
    }
    const excluded: string[] = [];
    for (const [id, ok] of byId.entries()) {
      if (!ok) excluded.push(id);
    }
    if (isEligibilityCacheEnabled()) {
      cachedIneligibleExternalIds = {
        ids: excluded,
        expiresAt: Date.now() + EXTERNAL_ELIGIBILITY_CACHE_TTL_MS,
      };
    }
    return excluded;
  };

  if (!isEligibilityCacheEnabled()) {
    return run();
  }

  const pending = run().finally(() => {
    if (inFlightIneligibleExternalIds === pending) {
      inFlightIneligibleExternalIds = null;
    }
  });
  inFlightIneligibleExternalIds = pending;
  return pending;
}

export async function currentPublicCourseEligibility(
  db: Pick<Prisma.TransactionClient, 'course' | '$queryRaw'>,
  scope: Prisma.CourseWhereInput = {},
): Promise<Prisma.CourseWhereInput> {
  const base = publicCourseEligibility();
  if (typeof scope.originType === 'string' && scope.originType !== 'EXTERNAL_LINKED_COURSE') {
    return { ...scope, ...base, AND: [base, scope] };
  }
  const excluded = await listIneligiblePublishedExternalCourseIds(db);
  if (excluded.length === 0) {
    return { ...scope, ...base, AND: [base, scope] };
  }
  return { ...scope, ...base, AND: [base, scope, { OR: [
    { originType: { not: 'EXTERNAL_LINKED_COURSE' } }, { id: { notIn: excluded } },
  ] }] };
}
