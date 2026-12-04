import type {
  ScholarshipBenefitDto,
  ScholarshipDegreeTargetDto,
  ScholarshipDto,
  ScholarshipEligibilityItemDto,
  ScholarshipMajorTargetDto,
  ScholarshipRequiredDocumentDto,
  ScholarshipUniversityLinkDto,
} from '@manaratak/domain';
import { reviewReasonHeaders } from '@manaratak/shared';
import { adminApiClient } from './client';

export interface ScholarshipCatalogUnresolvedLink {
  area:
    | 'COUNTRY'
    | 'STUDY_LANGUAGE'
    | 'CURRENCY'
    | 'DEGREE'
    | 'MAJOR'
    | 'UNIVERSITY'
    | 'ACADEMIC_PROGRAM'
    | 'INTERNATIONAL_TEST';
  key: string;
  rawValue: string | null;
  canonicalId: string | null;
  resolutionStatus: string;
}

export interface ScholarshipCatalogAuditEvent {
  id: string;
  action: string;
  actorId: string;
  actorType: string;
  source: string;
  timestamp: string;
  correlationReference?: string;
}

export interface ScholarshipCatalogDetailResponse {
  publicHref?: string | null;
  publicationReadiness?: { eligible: boolean; blocker: string | null };
  scholarship: ScholarshipDto;
  completeness: {
    state: 'INCOMPLETE' | 'NEEDS_REVIEW' | 'COMPLETE';
    missingFields: string[];
    identityMissingFields: string[];
    coreMissingFields: string[];
    optionalMissingFields: string[];
    missingCount: number;
    identityReady: boolean;
  };
  unresolvedLinks: ScholarshipCatalogUnresolvedLink[];
  history: ScholarshipCatalogAuditEvent[];
  historyAvailable: boolean;
  historyHasMore?: boolean;
  historyLimit?: number;
}

export interface ScholarshipCatalogUpdate {
  metadata?: Record<string, unknown>;
  displayName?: string;
  providerName?: string | null;
  amountMinorUnits?: string | null;
  amountCurrencyCode?: string | null;
  isFullyFunded?: boolean;
  applicationDeadline?: string | null;
  officialWebsite?: string | null;
  sourceUrl?: string | null;
  academicYear?: string | null;
  cycleName?: string | null;
  countrySourceLabel?: string | null;
  countryScope?: string | null;
  fundingTypeCode?: string | null;
  deadlineType?: string | null;
  applicationMethod?: string | null;
  applicationUrl?: string | null;
  officialSourceUrl?: string | null;
  sourceLocale?: string | null;
  studyLanguageSourceLabel?: string | null;
  description?: string | null;
  notes?: string | null;

  benefits?: ScholarshipBenefitDto[];
  degreeTargets?: ScholarshipDegreeTargetDto[];
  majorTargets?: ScholarshipMajorTargetDto[];
  eligibilityItems?: ScholarshipEligibilityItemDto[];
  requiredDocumentItems?: ScholarshipRequiredDocumentDto[];
}

export interface BulkPublishScholarshipsResult {
  dryRun: boolean;
  totalScanned: number;
  eligibleCount: number;
  publishedCount: number;
  alreadyPublishedCount: number;
  blockedCount: number;
  failedCount: number;
  items: Array<{
    id: string;
    displayName: string;
    status: string;
    outcome: 'ELIGIBLE' | 'PUBLISHED' | 'ALREADY_PUBLISHED' | 'BLOCKED' | 'FAILED';
    blocker: string | null;
  }>;
}

const BASE = '/admin/scholarships';
function revisionHeader(revision: number | undefined) {
  if (!Number.isSafeInteger(revision) || revision! < 1)
    throw new Error('SCHOLARSHIP_REVISION_PRECONDITION_REQUIRED');
  return String(revision);
}

export const scholarshipCatalogApi = {
  updateUniversities(
    id: string,
    universityLinks: ScholarshipUniversityLinkDto[],
    reason: string,
    revision: number | undefined,
  ) {
    return adminApiClient.request<ScholarshipDto>(
      `${BASE}/${encodeURIComponent(id)}/canonical-relationships`,
      {
        method: 'PUT',
        headers: { 'X-Review-Reason': reason, 'If-Match': revisionHeader(revision) },
        body: JSON.stringify({
          universityLinks: universityLinks.map(
            ({
              linkKey,
              universityId,
              academicProgramId,
              sourceLabel,
              relationshipTypeCode,
              metadata,
            }) => ({
              linkKey,
              universityId,
              academicProgramId,
              sourceLabel,
              relationshipTypeCode,
              metadata,
            }),
          ),
        }),
      },
    );
  },
  updateCriterion(
    id: string,
    key: string,
    text: string,
    reason: string,
    revision: number | undefined,
  ) {
    return adminApiClient.request<ScholarshipDto>(
      `${BASE}/${encodeURIComponent(id)}/eligibility-criteria/${encodeURIComponent(key)}`,
      {
        method: 'PATCH',
        headers: { 'X-Review-Reason': reason, 'If-Match': revisionHeader(revision) },
        body: JSON.stringify({ text }),
      },
    );
  },
  detail(id: string) {
    return adminApiClient.request<ScholarshipCatalogDetailResponse>(
      `${BASE}/${encodeURIComponent(id)}/catalog-detail`,
      { cache: 'no-store' },
    );
  },

  update(
    id: string,
    input: ScholarshipCatalogUpdate,
    reason: string,
    revision: number | undefined,
  ) {
    return adminApiClient.request<ScholarshipDto>(`${BASE}/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'X-Review-Reason': reason, 'If-Match': revisionHeader(revision) },
      body: JSON.stringify(input),
    });
  },

  command(
    id: string,
    command: 'mark-ready' | 'mark-publishable' | 'publish' | 'unpublish' | 'archive' | 'reject',
    reason: string,
    revision: number | undefined,
  ) {
    return adminApiClient.request<{ success: true }>(
      `${BASE}/${encodeURIComponent(id)}/${command}`,
      {
        method: 'POST',
        headers: { 'X-Review-Reason': reason, 'If-Match': revisionHeader(revision) },
      },
    );
  },

  bulkPublish(
    input: {
      scholarshipIds?: string[];
      scope?: 'READY_TO_PUBLISH' | 'READY_TO_REVIEW' | 'ALL_ELIGIBLE';
      dryRun: boolean;
      limit?: number;
    },
    reason?: string,
  ) {
    const trimmedReason = reason?.trim();
    return adminApiClient.request<BulkPublishScholarshipsResult>(`${BASE}/bulk-publish`, {
      method: 'POST',
      headers: trimmedReason ? reviewReasonHeaders(trimmedReason) : undefined,
      body: JSON.stringify(input),
    });
  },
};
