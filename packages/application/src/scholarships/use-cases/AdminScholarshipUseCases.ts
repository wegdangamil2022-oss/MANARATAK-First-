import {prepareOwnerDescription, assertNoForgedOwnerDescriptions, assertOwnerDescriptionsCurrent, type OwnerDescriptionInput} from '../../localization/OwnerLocalizedDescription';
import { assertUniversityProgramParent, appendScholarshipEligibilityEdit, assertScholarshipEligibilityMetadataUnchanged } from '@manaratak/domain';
import { 
  IScholarshipRepository, 
  ITransactionalScholarshipRepository,
  ScholarshipDto, 
  UpdateScholarshipDto,
  ScholarshipStatus,
  ScholarshipPublicationStatus,
  ScholarshipCompletenessState,
  ScholarshipFilters,
  PaginatedResult,
  ScholarshipCompletenessClassifier,
  ScholarshipDeduplicationService,
  ScholarshipNamingService,
  ScholarshipRepositoryUpdateDto,
  ScholarshipBenefitDto,
  ScholarshipDegreeTargetDto,
  ScholarshipMajorTargetDto,
  ScholarshipEligibilityItemDto,
  ScholarshipRequiredDocumentDto,
  ScholarshipUniversityLinkDto,
} from '@manaratak/domain';
import { generateOpaqueIdentifier } from '@manaratak/core';
import type { IScholarshipCanonicalLookupGateway, ScholarshipCanonicalLookupTarget } from '../resolution';
import { assertNoTranslationPayloadFields } from '@manaratak/shared';
import { AtomicDomainMutationCoordinator, AtomicMutationRequestContext } from '../../event-foundation/use-cases/AtomicDomainMutationCoordinator';

export interface ScholarshipMutationContext extends AtomicMutationRequestContext {
  expectedRevision?: number;
  reason?: string;
}

type AdminScholarshipRepository = IScholarshipRepository & {
  getAdminSummary?: () => Promise<Record<string, number>>;
};
export interface ScholarshipCanonicalAuthoringInput {
  sponsorUniversityId?: string | null;
  countryReferenceId?: string | null;
  studyLanguageReferenceId?: string | null;
  benefits?: ScholarshipBenefitDto[];
  degreeTargets?: ScholarshipDegreeTargetDto[];
  majorTargets?: ScholarshipMajorTargetDto[];
  eligibilityItems?: ScholarshipEligibilityItemDto[];
  requiredDocumentItems?: ScholarshipRequiredDocumentDto[];
  universityLinks?: ScholarshipUniversityLinkDto[];
}

export interface BulkPublishScholarshipsInput {
  scholarshipIds?: string[];
  scope?: 'READY_TO_PUBLISH' | 'READY_TO_REVIEW' | 'ALL_ELIGIBLE';
  dryRun?: boolean;
  limit?: number;
}

export interface BulkPublishScholarshipItemResult {
  id: string;
  displayName: string;
  status: string;
  outcome: 'ELIGIBLE' | 'PUBLISHED' | 'ALREADY_PUBLISHED' | 'BLOCKED' | 'FAILED';
  blocker: string | null;
}

export interface BulkPublishScholarshipsResult {
  dryRun: boolean;
  totalScanned: number;
  eligibleCount: number;
  publishedCount: number;
  alreadyPublishedCount: number;
  blockedCount: number;
  failedCount: number;
  items: BulkPublishScholarshipItemResult[];
}

type AdminScholarshipFilters = ScholarshipFilters & {
  fundingCoverage?: string; sponsorName?: string; verificationStatus?: string;
  translationState?: 'NEEDS_TRANSLATION' | 'TRANSLATED'; deadlineFrom?: Date; deadlineTo?: Date;
  sourceType?: string; query?: string;
};

export class AdminScholarshipUseCases {
  constructor(
    private readonly repository: AdminScholarshipRepository,
    private readonly atomicMutations?: AtomicDomainMutationCoordinator,
    private readonly canonicalLookup?: IScholarshipCanonicalLookupGateway,
  ) {}

  async listReferenceTransitions(id:string){if(!this.repository.listReferenceTransitions)throw new Error('SCHOLARSHIP_REFERENCE_NOT_CONFIGURED');return this.repository.listReferenceTransitions(id);}
  async proposeReferenceTransition(id:string,input:{changeType:'MERGE'|'TOMBSTONE'|'RESTORE';targetOwnerId?:string},context:ScholarshipMutationContext){
    return this.mutate('SCHOLARSHIP_REFERENCE_PROPOSED',id,context,async repository=>{if(!repository.proposeReferenceTransition)throw new Error('SCHOLARSHIP_REFERENCE_NOT_CONFIGURED');return repository.proposeReferenceTransition({...input,sourceOwnerId:id,sourceRevision:context.expectedRevision!,actorId:context.actorId,reason:context.reason!});});
  }
  async approveReferenceTransition(id:string,transitionId:string,context:ScholarshipMutationContext){
    return this.mutate('SCHOLARSHIP_REFERENCE_APPROVED',id,context,async repository=>{if(!repository.approveReferenceTransition)throw new Error('SCHOLARSHIP_REFERENCE_NOT_CONFIGURED');await repository.approveReferenceTransition(id,transitionId,context.expectedRevision!,context.actorId,context.reason!);});
  }

  public async listScholarships(filters: AdminScholarshipFilters): Promise<PaginatedResult<ScholarshipDto>> {
    return this.repository.list(filters);
  }

  public async getScholarshipSummary() {
    if (!this.repository.getAdminSummary) throw new Error('SCHOLARSHIP_ADMIN_SUMMARY_NOT_CONFIGURED');
    return this.repository.getAdminSummary();
  }

  public async getScholarship(id: string): Promise<ScholarshipDto> {
    const scholarship = await this.repository.findById(id);
    if (!scholarship) {
      throw new Error(`Scholarship with id ${id} not found`);
    }
    return scholarship;
  }

  public async getScholarshipCatalogDetail(id: string): Promise<{
    publicHref: string | null;
    publicationReadiness: { eligible: boolean; blocker: string | null };
    scholarship: ScholarshipDto;
    completeness: ReturnType<typeof ScholarshipCompletenessClassifier.classify>;
    unresolvedLinks: Array<{
      area:
        | 'COUNTRY' | 'STUDY_LANGUAGE' | 'CURRENCY' | 'DEGREE' | 'MAJOR' | 'UNIVERSITY' | 'ACADEMIC_PROGRAM' | 'INTERNATIONAL_TEST';
      key: string;
      rawValue: string | null;
      canonicalId: string | null;
      resolutionStatus: string;
    }>;
  }> {
    const scholarship = await this.getScholarship(id);
    let publicHref: string | null = null;
    if (scholarship.slug && scholarship.status === ScholarshipStatus.PUBLISHED && scholarship.publicationStatus === ScholarshipPublicationStatus.PUBLISHED && typeof this.repository.findPublishedBySlug === 'function') {
      try {
        const visible = await this.repository.findPublishedBySlug(scholarship.slug);
        if (visible?.id === scholarship.id) publicHref = '/scholarships/' + encodeURIComponent(scholarship.slug);
      } catch { /* A failed visibility read must not manufacture a public link. */ }
    }
    let publicationReadiness: { eligible: boolean; blocker: string | null };
    try {
      await this.assertPublicationReady(scholarship);
      publicationReadiness = { eligible: true, blocker: null };
    } catch (error) {
      publicationReadiness = { eligible: false, blocker: error instanceof Error && /^[A-Z][A-Z0-9_]+$/.test(error.message) ? error.message : 'SCHOLARSHIP_READINESS_UNAVAILABLE' };
    }
    return {
      publicHref,
      publicationReadiness,
      scholarship,
      completeness: this.catalogCompleteness(scholarship),
      unresolvedLinks: this.unresolvedLinks(scholarship),
    };
  }

  public async createScholarship(input: {
    displayName: string;
    fundingCoverage: string;
    coverageDetails?: string;
    eligibleMajorsOrFields?: string | string[];
    degreeLevel: string;
    studyCountry?: string;
    applicationDeadline?: Date | null;
    sponsorName?: string;
    applicationLink?: string;
    officialSourceUrl?: string;
    eligibilityCriteria?: string;
    requiredDocuments?: string[] | string;
    studyLanguage?: string;
    fundingAmount?: string;
    currency?: string;
    duration?: string;
  }, context?: ScholarshipMutationContext): Promise<ScholarshipDto> {
    const displayName = (input.displayName || '').trim();
    if (!displayName) {
      throw new Error('Scholarship name is required.');
    }
    if (!input.fundingCoverage || !input.fundingCoverage.trim()) {
      throw new Error('Funding coverage is required.');
    }
    if (!input.degreeLevel || !input.degreeLevel.trim()) {
      throw new Error('Degree level is required.');
    }
    if ((!input.applicationLink || !input.applicationLink.trim()) && (!input.officialSourceUrl || !input.officialSourceUrl.trim())) {
      throw new Error('Either application link or official source URL is required.');
    }

    const payloadForClassification = {
      scholarshipName: displayName,
      fundingCoverage: input.fundingCoverage,
      coverageDetails: input.coverageDetails,
      eligibleMajorsOrFields: input.eligibleMajorsOrFields,
      degreeLevel: input.degreeLevel,
      applicationLink: input.applicationLink,
      officialSourceUrl: input.officialSourceUrl,
      studyCountry: input.studyCountry,
      description: input.coverageDetails || input.eligibilityCriteria,
    };

    const classification = ScholarshipCompletenessClassifier.classify(payloadForClassification);

    const publicId = `sch_${generateOpaqueIdentifier()}`;
    const slug = publicId + '-' + displayName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '') || `scholarship-${Date.now()}`;
    const canonicalName = displayName;
    const canonicalDedupKey = ScholarshipDeduplicationService.buildKey({
      cleanedScholarshipName: ScholarshipNamingService.clean(displayName).cleanedScholarshipName,
      providerName: input.sponsorName || 'Admin Entry',
      countrySourceLabel: input.studyCountry ?? null,
      officialSourceUrl: input.officialSourceUrl ?? input.applicationLink ?? null,
    }).duplicateKey;

    const initialStatus = classification.state === ScholarshipCompletenessState.COMPLETE
      ? ScholarshipStatus.READY_TO_REVIEW
      : ScholarshipStatus.IMPORTED;

    const scholarshipData = {
      publicId,
      slug,
      canonicalName,
      canonicalDedupKey,
      displayName,
      providerName: input.sponsorName || 'Admin Entry',
      sponsorName: input.sponsorName,
      fundingCoverage: input.fundingCoverage,
      coverageDetails: input.coverageDetails || '',
      eligibleMajorsOrFields: input.eligibleMajorsOrFields || [],
      degreeLevel: input.degreeLevel,
      studyCountry: input.studyCountry || '',
      countrySourceLabel: input.studyCountry || null,
      applicationDeadline: input.applicationDeadline || null,
      applicationLink: input.applicationLink || '',
      officialSourceUrl: input.officialSourceUrl || '',
      eligibilityCriteria: input.eligibilityCriteria || '',
      requiredDocuments: Array.isArray(input.requiredDocuments) ? input.requiredDocuments.join(', ') : input.requiredDocuments || '',
      studyLanguage: input.studyLanguage || '',
      fundingAmount: input.fundingAmount || '',
      currency: input.currency || '',
      duration: input.duration || '',
      status: initialStatus,
      completenessStatus: classification.state,
      publicationStatus: ScholarshipPublicationStatus.DRAFT,
      optionalFields: { creationSource: 'ADMIN_ENTRY', createdBy: context?.actorId },
    };

    return this.mutate('SCHOLARSHIP_CREATED', publicId, context, async (repository) => {
      const v2 = await repository.findByDedupKey(canonicalDedupKey);
      const legacyKey = ScholarshipDeduplicationService.buildLegacyKey({
        cleanedScholarshipName: ScholarshipNamingService.clean(displayName).cleanedScholarshipName,
        providerName: input.sponsorName || 'Admin Entry',
      });
      const legacy = await repository.findByDedupKey(legacyKey);
      if (v2 || legacy) throw new Error('SCHOLARSHIP_CANONICAL_DEDUPE_COLLISION_OR_RECONCILIATION_REQUIRED');
      return repository.create(scholarshipData);
    });
  }

  public async saveLocalizedDescription(id:string,input:OwnerDescriptionInput,context?:ScholarshipMutationContext):Promise<ScholarshipDto> {
    return this.mutate('SCHOLARSHIP_DESCRIPTION_TRANSLATED',id,context,async repository=>{
      const current=await repository.findById(id);
      if(!current || current.publicationStatus!==ScholarshipPublicationStatus.DRAFT || ['ARCHIVED','REJECTED'].includes(current.status)) throw new Error('SCHOLARSHIP_NON_EDITABLE_STATUS');
      return repository.update(id,{optionalFields:prepareOwnerDescription('SCHOLARSHIP',current,input),status:current.status===ScholarshipStatus.READY_TO_PUBLISH ? ScholarshipStatus.READY_TO_REVIEW : undefined});
    });
  }

  public async updateScholarship(id: string, updates: UpdateScholarshipDto, context?: ScholarshipMutationContext): Promise<ScholarshipDto> {
    assertNoForgedOwnerDescriptions(updates.optionalFields);
    assertNoTranslationPayloadFields('SCHOLARSHIP', updates as unknown as Record<string, unknown>, ['localizedNames']);
    assertNoTranslationPayloadFields('SCHOLARSHIP', updates.optionalFields, ['localizedNames']);
    const existing = await this.getScholarship(id);
    if (updates.metadata !== undefined) {
      assertScholarshipEligibilityMetadataUnchanged(existing.metadata, updates.metadata);
      updates = { ...updates, metadata: { ...existing.metadata, ...updates.metadata } };
    }
    if (existing.publicationStatus !== ScholarshipPublicationStatus.DRAFT || [ScholarshipStatus.ARCHIVED, ScholarshipStatus.REJECTED].includes(existing.status)) throw new Error('SCHOLARSHIP_NON_EDITABLE_STATUS');
    const canonicalSafeUpdates = this.preserveCanonicalReferences(existing, updates);
    const classification = this.catalogCompleteness(existing, canonicalSafeUpdates);
    const dataToUpdate: ScholarshipRepositoryUpdateDto = {
      ...canonicalSafeUpdates,
      completenessStatus: classification.state,
      status: existing.status === ScholarshipStatus.READY_TO_PUBLISH ? ScholarshipStatus.READY_TO_REVIEW : undefined,
    };
    const identityChanged =
      (updates.providerName !== undefined && !this.semanticEquivalent(existing.providerName, updates.providerName)) ||
      (updates.academicYear !== undefined && !this.semanticEquivalent(existing.academicYear, updates.academicYear)) ||
      (updates.countryReferenceId !== undefined && !this.semanticEquivalent(existing.countryReferenceId, updates.countryReferenceId)) ||
      (updates.countrySourceLabel !== undefined && !this.semanticEquivalent(existing.countrySourceLabel, updates.countrySourceLabel)) ||
      (updates.officialSourceUrl !== undefined && !this.semanticEquivalent(existing.officialSourceUrl, updates.officialSourceUrl));
    if (identityChanged) {
      const cleanedName = ScholarshipNamingService.clean(existing.canonicalName).cleanedScholarshipName;
      dataToUpdate.canonicalDedupKey = ScholarshipDeduplicationService.buildKey({
        cleanedScholarshipName: cleanedName,
        providerName: canonicalSafeUpdates.providerName !== undefined ? canonicalSafeUpdates.providerName : existing.providerName,
        year: canonicalSafeUpdates.academicYear !== undefined ? canonicalSafeUpdates.academicYear : existing.academicYear,
        countryReferenceId: canonicalSafeUpdates.countryReferenceId !== undefined ? canonicalSafeUpdates.countryReferenceId : existing.countryReferenceId,
        countrySourceLabel: canonicalSafeUpdates.countrySourceLabel !== undefined ? canonicalSafeUpdates.countrySourceLabel : existing.countrySourceLabel,
        officialSourceUrl: canonicalSafeUpdates.officialSourceUrl !== undefined ? canonicalSafeUpdates.officialSourceUrl : existing.officialSourceUrl,
      }).duplicateKey;
    }
    return this.mutate('SCHOLARSHIP_UPDATED', id, context, async (repository) => {
      if (dataToUpdate.canonicalDedupKey && dataToUpdate.canonicalDedupKey !== existing.canonicalDedupKey) {
        const owner = await repository.findByDedupKey(dataToUpdate.canonicalDedupKey);
        if (owner && owner.id !== existing.id) throw new Error('SCHOLARSHIP_CANONICAL_DEDUPE_COLLISION');
      }
      return repository.update(id, dataToUpdate);
    });
  }

  public async updateEligibilityCriterion(id: string, key: string, text: string, context: ScholarshipMutationContext): Promise<ScholarshipDto> {
    return this.mutate('SCHOLARSHIP_ELIGIBILITY_CRITERION_UPDATED', id, context, async (repository) => {
      const current = await repository.findById(id);
      if (!current) throw new Error('SCHOLARSHIP_NOT_FOUND');
      if (current.publicationStatus !== ScholarshipPublicationStatus.DRAFT || [ScholarshipStatus.ARCHIVED, ScholarshipStatus.REJECTED].includes(current.status))
        throw new Error('SCHOLARSHIP_NON_EDITABLE_STATUS');
      const metadata = appendScholarshipEligibilityEdit(current.metadata, key, text, context.actorId, context.reason!, new Date().toISOString());
      return repository.update(id, { metadata, status: current.status === ScholarshipStatus.READY_TO_PUBLISH ? ScholarshipStatus.READY_TO_REVIEW : undefined });
    });
  }


  public async replaceCanonicalRelationships(
    id: string,
    input: ScholarshipCanonicalAuthoringInput,
    context?: ScholarshipMutationContext,
  ): Promise<ScholarshipDto> {
    const existing = await this.getScholarship(id);
    if (existing.publicationStatus !== ScholarshipPublicationStatus.DRAFT || [ScholarshipStatus.ARCHIVED, ScholarshipStatus.REJECTED].includes(existing.status)) throw new Error('SCHOLARSHIP_NON_EDITABLE_STATUS');
    if (!this.canonicalLookup) throw new Error('SCHOLARSHIP_CANONICAL_LOOKUP_NOT_CONFIGURED');

    await this.assertCanonicalReference('UNIVERSITY', input.sponsorUniversityId);
    await this.assertCanonicalReference('COUNTRY', input.countryReferenceId);
    await this.assertCanonicalReference('LANGUAGE', input.studyLanguageReferenceId);

    const unique = (keys: string[], area: string) => { if (new Set(keys).size !== keys.length) throw new Error(`SCHOLARSHIP_DUPLICATE_CHILD_KEY:${area}`); };
    if (input.benefits) unique(input.benefits.map((x) => x.benefitKey), 'BENEFITS');
    if (input.degreeTargets) unique(input.degreeTargets.map((x) => x.targetKey), 'DEGREES');
    if (input.majorTargets) unique(input.majorTargets.map((x) => x.targetKey), 'MAJORS');
    if (input.eligibilityItems) unique(input.eligibilityItems.map((x) => x.itemKey), 'ELIGIBILITY');
    if (input.requiredDocumentItems) unique(input.requiredDocumentItems.map((x) => x.documentKey), 'DOCUMENTS');
    if (input.universityLinks) unique(input.universityLinks.map((x) => x.linkKey), 'UNIVERSITIES');

    const benefits = input.benefits === undefined ? undefined : await Promise.all(input.benefits.map(async (item) => {
      await this.assertCanonicalReference('CURRENCY', item.currencyReferenceId);
      if (item.amount !== undefined && item.amount !== null && (!Number.isFinite(Number(item.amount)) || Number(item.amount) < 0)) throw new Error(`SCHOLARSHIP_INVALID_FUNDING_AMOUNT:${item.benefitKey}`);
      if (item.amount !== undefined && item.amount !== null && !item.currencyReferenceId) throw new Error(`SCHOLARSHIP_FUNDING_CURRENCY_REQUIRED:${item.benefitKey}`);
      return { ...item };
    }));
    const degreeTargets = input.degreeTargets === undefined ? undefined : await Promise.all(input.degreeTargets.map(async (item) => {
      await this.assertCanonicalReference('DEGREE_LEVEL', item.degreeLevelId);
      return { ...item, resolutionStatus: item.degreeLevelId ? 'RESOLVED' : 'UNRESOLVED' };
    }));
    const majorTargets = input.majorTargets === undefined ? undefined : await Promise.all(input.majorTargets.map(async (item) => {
      await this.assertCanonicalReference('MAJOR', item.majorId);
      return { ...item, resolutionStatus: item.majorId ? 'RESOLVED' : 'UNRESOLVED' };
    }));
    const eligibilityItems = input.eligibilityItems === undefined ? undefined : await Promise.all(input.eligibilityItems.map(async (item) => {
      await this.assertCanonicalReference('COUNTRY', item.countryReferenceId);
      await this.assertCanonicalReference('DEGREE_LEVEL', item.degreeLevelId);
      await this.assertCanonicalReference('MAJOR', item.majorId);
      await this.assertCanonicalReference('INTERNATIONAL_TEST', item.internationalTestId);
      for (const number of [item.minimumValue, item.maximumValue]) if (number !== undefined && number !== null && (!Number.isFinite(Number(number)) || Number(number) < 0)) throw new Error(`SCHOLARSHIP_INVALID_ELIGIBILITY_VALUE:${item.itemKey}`);
      if (item.minimumValue != null && item.maximumValue != null && Number(item.minimumValue) > Number(item.maximumValue)) throw new Error(`SCHOLARSHIP_ELIGIBILITY_RANGE_INVALID:${item.itemKey}`);
      const hasCanonicalRelationship = Boolean(item.countryReferenceId || item.degreeLevelId || item.majorId || item.internationalTestId);
      return { ...item, resolutionStatus: hasCanonicalRelationship ? 'RESOLVED' : 'UNRESOLVED' };
    }));
    const requiredDocumentItems = input.requiredDocumentItems === undefined ? undefined : await Promise.all(input.requiredDocumentItems.map(async (item) => {
      await this.assertCanonicalReference('INTERNATIONAL_TEST', item.internationalTestId);
      return { ...item, resolutionStatus: item.internationalTestId ? 'RESOLVED' : item.sourceLabel ? 'UNRESOLVED' : 'NOT_APPLICABLE',
              };
    }));
    const universityLinks = input.universityLinks === undefined ? undefined : await Promise.all(input.universityLinks.map(async (item) => {
      const university = await this.assertCanonicalReference('UNIVERSITY', item.universityId);
      const program = await this.assertCanonicalReference('ACADEMIC_PROGRAM', item.academicProgramId);
              let impliedUniversityId: string | null | undefined;
              try {
                impliedUniversityId = assertUniversityProgramParent(university?.id ?? item.universityId, program);
              } catch (error) {
                if (error instanceof Error && error.message === 'SCHOLARSHIP_ACADEMIC_PROGRAM_UNIVERSITY_MISMATCH')
                  throw new Error(`${error.message}:${item.linkKey}`);
                throw error;
              }
              if (impliedUniversityId && !university)
                await this.assertCanonicalReference('UNIVERSITY', impliedUniversityId);
              return { ...item,
                universityId: impliedUniversityId,
                resolutionStatus: impliedUniversityId ? 'RESOLVED' : 'UNRESOLVED' };
    }));

    const dataToUpdate: ScholarshipRepositoryUpdateDto = {
      sponsorUniversityId: input.sponsorUniversityId,
      countryReferenceId: input.countryReferenceId,
      studyLanguageReferenceId: input.studyLanguageReferenceId,
      studyLanguageResolutionStatus: input.studyLanguageReferenceId === undefined ? undefined : input.studyLanguageReferenceId ? 'RESOLVED' : 'UNRESOLVED',
      benefits,
      degreeTargets,
      majorTargets,
      eligibilityItems,
      requiredDocumentItems,
      universityLinks,
    };
    dataToUpdate.completenessStatus = this.catalogCompleteness(existing, dataToUpdate).state;
    if (existing.status === ScholarshipStatus.READY_TO_PUBLISH) dataToUpdate.status = ScholarshipStatus.READY_TO_REVIEW;

    if (input.countryReferenceId !== undefined && input.countryReferenceId !== existing.countryReferenceId) {
      const cleanedName = ScholarshipNamingService.clean(existing.canonicalName).cleanedScholarshipName;
      dataToUpdate.canonicalDedupKey = ScholarshipDeduplicationService.buildKey({
        cleanedScholarshipName: cleanedName,
        providerName: existing.providerName,
        year: existing.academicYear,
        countryReferenceId: input.countryReferenceId,
        countrySourceLabel: existing.countrySourceLabel,
        officialSourceUrl: existing.officialSourceUrl,
      }).duplicateKey;
    }

    return this.mutate('SCHOLARSHIP_CANONICAL_RELATIONSHIPS_REPLACED', id, context, async (repository) => {
      if (dataToUpdate.canonicalDedupKey && dataToUpdate.canonicalDedupKey !== existing.canonicalDedupKey) {
        const owner = await repository.findByDedupKey(dataToUpdate.canonicalDedupKey);
        if (owner && owner.id !== existing.id) throw new Error('SCHOLARSHIP_CANONICAL_DEDUPE_COLLISION');
      }
      return repository.update(id, dataToUpdate);
    });
  }

  public async markReadyToReview(id: string, context?: ScholarshipMutationContext): Promise<void> {
    const existing = await this.getScholarship(id);
    if ([ScholarshipStatus.ARCHIVED, ScholarshipStatus.REJECTED, ScholarshipStatus.PUBLISHED].includes(existing.status)) throw new Error('SCHOLARSHIP_INVALID_LIFECYCLE_TRANSITION');
    if (existing.completenessStatus === ScholarshipCompletenessState.INCOMPLETE) {
      throw new Error('Cannot mark INCOMPLETE scholarship as READY_TO_REVIEW');
    }
    if (existing.status !== ScholarshipStatus.READY_TO_REVIEW) {
      await this.lifecycleMutation('SCHOLARSHIP_MARKED_READY_TO_REVIEW', id, { workflowStatus: ScholarshipStatus.READY_TO_REVIEW }, context);
    }
  }

  public async markReadyToPublish(id: string, context?: ScholarshipMutationContext): Promise<void> {
    const existing = await this.getScholarship(id);
    await this.assertPublicationReady(existing);
    if (existing.status !== ScholarshipStatus.READY_TO_REVIEW) throw new Error('SCHOLARSHIP_REVIEW_REQUIRED_BEFORE_PUBLISH');
    await this.lifecycleMutation('SCHOLARSHIP_MARKED_READY_TO_PUBLISH', id, { workflowStatus: ScholarshipStatus.READY_TO_PUBLISH }, context);
  }

  public async publish(id: string, context?: ScholarshipMutationContext): Promise<void> {
    const existing = await this.getScholarship(id);
    if (existing.status !== ScholarshipStatus.READY_TO_PUBLISH) throw new Error('Only READY_TO_PUBLISH scholarships can be PUBLISHED');
    await this.assertPublicationReady(existing);
    await this.lifecycleMutation('SCHOLARSHIP_PUBLISHED', id, {
      workflowStatus: ScholarshipStatus.PUBLISHED,
      publicationStatus: ScholarshipPublicationStatus.PUBLISHED,
    }, context);
  }

  public async bulkPublish(
    input: BulkPublishScholarshipsInput,
    context?: ScholarshipMutationContext,
  ): Promise<BulkPublishScholarshipsResult> {
    const dryRun = input.dryRun !== false;
    const limit = Math.min(Math.max(input.limit ?? 100, 1), 100);
    const scope = input.scope ?? 'ALL_ELIGIBLE';
    if (!dryRun && (!context?.actorId || !context.reason?.trim() || context.reason.trim().length < 3)) {
      throw new Error('SCHOLARSHIP_REVIEW_REASON_AND_ACTOR_REQUIRED');
    }

    const candidates: ScholarshipDto[] = [];
    const items: BulkPublishScholarshipItemResult[] = [];
    const seen = new Set<string>();

    if (input.scholarshipIds?.length) {
      const uniqueIds = [...new Set(input.scholarshipIds.map((id) => id.trim()).filter(Boolean))].slice(0, limit);
      for (const id of uniqueIds) {
        const found = await this.repository.findById(id);
        if (!found) {
          seen.add(id);
          items.push({
            id,
            displayName: id,
            status: 'MISSING',
            outcome: 'BLOCKED',
            blocker: 'SCHOLARSHIP_NOT_FOUND',
          });
          continue;
        }
        seen.add(found.id);
        candidates.push(found);
      }
    } else {
      const pushBatch = (rows: ScholarshipDto[]) => {
        for (const row of rows) {
          if (seen.has(row.id) || candidates.length + items.length >= limit) continue;
          seen.add(row.id);
          candidates.push(row);
        }
      };

      if (scope === 'READY_TO_PUBLISH' || scope === 'ALL_ELIGIBLE') {
        const res = await this.repository.list({
          status: ScholarshipStatus.READY_TO_PUBLISH,
          page: 1,
          pageSize: limit,
        });
        pushBatch(res.data);
      }
      if ((scope === 'READY_TO_REVIEW' || scope === 'ALL_ELIGIBLE') && candidates.length < limit) {
        const res = await this.repository.list({
          status: ScholarshipStatus.READY_TO_REVIEW,
          page: 1,
          pageSize: limit - candidates.length,
        });
        pushBatch(res.data);
      }
      if (scope === 'ALL_ELIGIBLE' && candidates.length < limit) {
        const completeImported = await this.repository.list({
          status: ScholarshipStatus.IMPORTED,
          completenessStatus: ScholarshipCompletenessState.COMPLETE,
          page: 1,
          pageSize: Math.min(25, limit - candidates.length),
        });
        pushBatch(completeImported.data);
      }
      if (scope === 'ALL_ELIGIBLE' && dryRun && candidates.length < Math.min(12, limit)) {
        const sampleImported = await this.repository.list({
          status: ScholarshipStatus.IMPORTED,
          page: 1,
          pageSize: Math.min(12, limit) - candidates.length,
        });
        pushBatch(sampleImported.data);
      }
    }

    let eligibleCount = 0;
    let publishedCount = 0;
    let alreadyPublishedCount = 0;
    let blockedCount = items.filter((item) => item.outcome === 'BLOCKED').length;
    let failedCount = 0;

    const toBlockerCode = (err: unknown): string => {
      if (err instanceof Error && /^[A-Z][A-Z0-9_:]+$/.test(err.message)) {
        return err.message;
      }
      return 'SCHOLARSHIP_NOT_READY_FOR_PUBLICATION';
    };

    for (const candidate of candidates) {
      if (
        candidate.status === ScholarshipStatus.PUBLISHED &&
        candidate.publicationStatus === ScholarshipPublicationStatus.PUBLISHED
      ) {
        alreadyPublishedCount += 1;
        items.push({
          id: candidate.id,
          displayName: candidate.displayName,
          status: candidate.status,
          outcome: 'ALREADY_PUBLISHED',
          blocker: null,
        });
        continue;
      }

      if ([ScholarshipStatus.ARCHIVED, ScholarshipStatus.REJECTED].includes(candidate.status)) {
        blockedCount += 1;
        items.push({
          id: candidate.id,
          displayName: candidate.displayName,
          status: candidate.status,
          outcome: 'BLOCKED',
          blocker: `SCHOLARSHIP_STATUS_${candidate.status}`,
        });
        continue;
      }

      try {
        await this.assertPublicationReady(candidate);
      } catch (err) {
        blockedCount += 1;
        items.push({
          id: candidate.id,
          displayName: candidate.displayName,
          status: candidate.status,
          outcome: 'BLOCKED',
          blocker: toBlockerCode(err),
        });
        continue;
      }

      if (dryRun) {
        eligibleCount += 1;
        items.push({
          id: candidate.id,
          displayName: candidate.displayName,
          status: candidate.status,
          outcome: 'ELIGIBLE',
          blocker: null,
        });
        continue;
      }

      eligibleCount += 1;
      try {
        let current = candidate;
        if (current.status === ScholarshipStatus.IMPORTED) {
          await this.markReadyToReview(current.id, {
            ...context!,
            expectedRevision: current.revision ?? 1,
          });
          current = await this.getScholarship(current.id);
        }
        if (current.status === ScholarshipStatus.READY_TO_REVIEW) {
          await this.markReadyToPublish(current.id, {
            ...context!,
            expectedRevision: current.revision ?? 1,
          });
          current = await this.getScholarship(current.id);
        }
        if (current.status === ScholarshipStatus.READY_TO_PUBLISH) {
          await this.publish(current.id, {
            ...context!,
            expectedRevision: current.revision ?? 1,
          });
          current = await this.getScholarship(current.id);
        } else if (current.status !== ScholarshipStatus.PUBLISHED) {
          throw new Error('SCHOLARSHIP_INVALID_LIFECYCLE_TRANSITION');
        }
        publishedCount += 1;
        items.push({
          id: current.id,
          displayName: current.displayName,
          status: current.status,
          outcome: 'PUBLISHED',
          blocker: null,
        });
      } catch (err) {
        failedCount += 1;
        items.push({
          id: candidate.id,
          displayName: candidate.displayName,
          status: candidate.status,
          outcome: 'FAILED',
          blocker: toBlockerCode(err),
        });
      }
    }

    return {
      dryRun,
      totalScanned: items.length,
      eligibleCount,
      publishedCount,
      alreadyPublishedCount,
      blockedCount,
      failedCount,
      items,
    };
  }

  public async unpublish(id: string, context?: ScholarshipMutationContext): Promise<void> {
    const existing = await this.getScholarship(id);
    if (existing.publicationStatus !== ScholarshipPublicationStatus.PUBLISHED) {
      throw new Error('Cannot unpublish a scholarship that is not PUBLISHED');
    }
    await this.lifecycleMutation('SCHOLARSHIP_UNPUBLISHED', id, {
      workflowStatus: ScholarshipStatus.READY_TO_REVIEW,
      publicationStatus: ScholarshipPublicationStatus.DRAFT,
    }, context);
  }

  public async reject(id: string, context?: ScholarshipMutationContext): Promise<void> {
    const existing = await this.getScholarship(id);
    if (existing.publicationStatus === ScholarshipPublicationStatus.PUBLISHED) {
      throw new Error('Cannot reject a PUBLISHED scholarship. Unpublish first.');
    }
    if ([ScholarshipStatus.ARCHIVED, ScholarshipStatus.REJECTED].includes(existing.status)) throw new Error('SCHOLARSHIP_INVALID_LIFECYCLE_TRANSITION');
    await this.lifecycleMutation('SCHOLARSHIP_REJECTED', id, { workflowStatus: ScholarshipStatus.REJECTED }, context);
  }

  public async archive(id: string, context?: ScholarshipMutationContext): Promise<void> {
    const existing = await this.getScholarship(id);
    if (existing.status === ScholarshipStatus.ARCHIVED) throw new Error('SCHOLARSHIP_ALREADY_ARCHIVED');
    await this.lifecycleMutation('SCHOLARSHIP_ARCHIVED', id, {
      workflowStatus: ScholarshipStatus.ARCHIVED,
      publicationStatus: ScholarshipPublicationStatus.ARCHIVED,
    }, context);
  }


  private async assertCanonicalReference(target: ScholarshipCanonicalLookupTarget, id: string | null | undefined) {
    if (!id) return null;
    if (!this.canonicalLookup) throw new Error('SCHOLARSHIP_CANONICAL_LOOKUP_NOT_CONFIGURED');
    const candidates = await this.canonicalLookup.findCandidates(target, { target, canonicalId: id });
    const candidate = candidates.find((item) => item.id === id || item.publicId === id);
    if (!candidate) throw new Error(`SCHOLARSHIP_CANONICAL_REFERENCE_NOT_FOUND:${target}:${id}`);
    if (candidate.lifecycle && /(?:DEPRECATED|ARCHIVED|SUPERSEDED|MERGED|REJECTED|INACTIVE|SUSPENDED)/u.test(candidate.lifecycle.toUpperCase())) {
      throw new Error(`SCHOLARSHIP_CANONICAL_REFERENCE_NOT_ACTIVE:${target}:${id}:${candidate.lifecycle}`);
    }
    return candidate;
  }

  private async assertPublicationReady(existing: ScholarshipDto): Promise<void> {
    assertOwnerDescriptionsCurrent('SCHOLARSHIP',existing);
    if (existing.completenessStatus !== ScholarshipCompletenessState.COMPLETE) throw new Error('SCHOLARSHIP_NOT_COMPLETE');
    if (existing.verificationStatus !== 'VERIFIED') throw new Error('SCHOLARSHIP_SOURCE_NOT_VERIFIED');
    if (this.unresolvedLinks(existing).length > 0) throw new Error('SCHOLARSHIP_CANONICAL_LINKS_UNRESOLVED');
    if (!existing.versions?.length) throw new Error('SCHOLARSHIP_VERSION_REQUIRED');
    if (!existing.sponsorContext) throw new Error('SCHOLARSHIP_SPONSOR_CONTEXT_REQUIRED');
    if (existing.sponsorContext.universityId) {
      const sponsor = await this.assertCanonicalReference('UNIVERSITY', existing.sponsorContext.universityId);
      if (sponsor?.lifecycle !== 'PUBLISHED') throw new Error('SCHOLARSHIP_SPONSOR_UNIVERSITY_NOT_PUBLISHED');
    }
    if (!existing.applicationCycles?.length) throw new Error('SCHOLARSHIP_APPLICATION_CYCLE_REQUIRED');
    for (const item of [...(existing.majorTargets ?? []), ...(existing.eligibilityItems ?? [])]) {
      if (!item.majorId) continue;
      const major = await this.assertCanonicalReference('MAJOR', item.majorId);
      if (major?.lifecycle !== 'PUBLISHED') throw new Error('SCHOLARSHIP_MAJOR_NOT_PUBLISHED');
    }
    for (const item of existing.universityLinks ?? []) {
      if (!item.universityId) continue;
      const university = await this.assertCanonicalReference('UNIVERSITY', item.universityId);
      if (university?.lifecycle !== 'PUBLISHED') throw new Error('SCHOLARSHIP_UNIVERSITY_NOT_PUBLISHED');
      if (item.academicProgramId) {
        const program = await this.assertCanonicalReference('ACADEMIC_PROGRAM', item.academicProgramId);
        if (program?.lifecycle !== 'ACTIVE' || program.ownerId !== university.id)
          throw new Error('SCHOLARSHIP_PROGRAM_NOT_ACTIVE_OR_OWNER_MISMATCH');
      }
    }
    if (!existing.officialSourceUrl?.startsWith('https://') && !existing.sourceEvidence?.some((e) => e.isOfficial && e.sourceUrl.startsWith('https://'))) throw new Error('SCHOLARSHIP_OFFICIAL_SOURCE_REQUIRED');
  }

  private preserveCanonicalReferences(existing: ScholarshipDto, updates: UpdateScholarshipDto): UpdateScholarshipDto {
    const result: UpdateScholarshipDto = { ...updates };
    const byKey = <T>(items: readonly T[] | undefined, key: (item: T) => string) =>
      new Map((items ?? []).map((item) => [key(item), item]));

    if (updates.benefits !== undefined) {
      const current = byKey(existing.benefits, (item) => item.benefitKey);
      result.benefits = updates.benefits.map((item) => {
        const previous = current.get(item.benefitKey);
        return {
          ...item,
          currencyReferenceId: previous?.currencyReferenceId,
          metadata: previous?.metadata,
        };
      });
    }
    if (updates.degreeTargets !== undefined) {
      const current = byKey(existing.degreeTargets, (item) => item.targetKey);
      result.degreeTargets = updates.degreeTargets.map((item) => {
        const previous = current.get(item.targetKey);
        const equivalent = Boolean(previous && this.semanticEquivalent(previous.sourceLabel, item.sourceLabel));
        return {
          ...item,
          degreeLevelId: equivalent ? previous?.degreeLevelId : null,
          resolutionStatus: equivalent ? (previous?.resolutionStatus ?? 'UNRESOLVED')
            : 'UNRESOLVED',
          metadata: equivalent ? previous?.metadata : undefined,
        };
      });
    }
    if (updates.majorTargets !== undefined) {
      const current = byKey(existing.majorTargets, (item) => item.targetKey);
      result.majorTargets = updates.majorTargets.map((item) => {
        const previous = current.get(item.targetKey);
        const equivalent = Boolean(previous && this.semanticEquivalent(previous.sourceLabel, item.sourceLabel));
        return {
          ...item,
          majorId: equivalent ? previous?.majorId : null,
          resolutionStatus: equivalent ? (previous?.resolutionStatus ?? 'UNRESOLVED')
            : 'UNRESOLVED',
          metadata: equivalent ? previous?.metadata : undefined,
        };
      });
    }
    if (updates.eligibilityItems !== undefined) {
      const current = byKey(existing.eligibilityItems, (item) => item.itemKey);
      result.eligibilityItems = updates.eligibilityItems.map((item) => {
        const previous = current.get(item.itemKey);
        const equivalent = Boolean(previous && this.semanticFingerprint([
          previous.itemTypeCode, previous.operatorCode, previous.valueText, previous.minimumValue, previous.maximumValue,
        ]) === this.semanticFingerprint([
          item.itemTypeCode, item.operatorCode, item.valueText, item.minimumValue, item.maximumValue,
        ]));
        return {
          ...item,
          countryReferenceId: equivalent ? previous?.countryReferenceId : null,
          degreeLevelId: equivalent ? previous?.degreeLevelId : null,
          majorId: equivalent ? previous?.majorId : null,
          internationalTestId: equivalent ? previous?.internationalTestId : null,
          resolutionStatus: equivalent ? (previous?.resolutionStatus ?? 'UNRESOLVED')
            : 'UNRESOLVED',
          metadata: equivalent ? previous?.metadata : undefined,
        };
      });
    }
    if (updates.requiredDocumentItems !== undefined) {
      const current = byKey(existing.requiredDocumentItems, (item) => item.documentKey);
      result.requiredDocumentItems = updates.requiredDocumentItems.map((item) => {
        const previous = current.get(item.documentKey);
        const equivalent = Boolean(previous && this.semanticFingerprint([
          previous.documentTypeCode, previous.displayName, previous.sourceLabel,
        ]) === this.semanticFingerprint([
          item.documentTypeCode, item.displayName, item.sourceLabel,
        ]));
        return {
          ...item,
          internationalTestId: equivalent ? previous?.internationalTestId : null,
          resolutionStatus: equivalent ? (previous?.resolutionStatus ?? 'UNRESOLVED')
            : 'UNRESOLVED',
          metadata: equivalent ? previous?.metadata : undefined,
        };
      });
    }

    // Catalog authoring never mutates immutable provenance/canonical collections
    // through the generic PATCH boundary. Dedicated canonical/import flows own them.
    delete result.sourceEvidence;
    delete result.universityLinks;
    const countrySemanticsUpdated = Object.prototype.hasOwnProperty.call(updates, 'countrySourceLabel') ||
      Object.prototype.hasOwnProperty.call(updates, 'countryScope');
    if (countrySemanticsUpdated) {
      const nextLabel = updates.countrySourceLabel !== undefined ? updates.countrySourceLabel : existing.countrySourceLabel;
      const nextScope = updates.countryScope !== undefined ? updates.countryScope : existing.countryScope;
      result.countryReferenceId = this.countrySemanticsCompatible(
        existing.countrySourceLabel, existing.countryScope, nextLabel, nextScope,
      ) ? (existing.countryReferenceId ?? null)
        : null;
    } else delete result.countryReferenceId;
    if (Object.prototype.hasOwnProperty.call(updates, 'studyLanguageSourceLabel')) {
      const equivalent = this.semanticEquivalent(existing.studyLanguageSourceLabel, updates.studyLanguageSourceLabel);
      result.studyLanguageReferenceId = equivalent ? (existing.studyLanguageReferenceId ?? null)
        : null;
      result.studyLanguageResolutionStatus = equivalent ? (existing.studyLanguageResolutionStatus ?? 'UNRESOLVED')
        : 'UNRESOLVED';
    } else {
      delete result.studyLanguageReferenceId;
      delete result.studyLanguageResolutionStatus;
    }
    return result;
  }

  private semanticNormalize(value: unknown): string {
    if (value === null || value === undefined) return '';
    return String(value).normalize('NFKC').trim().replace(/\s+/gu, ' ').toLocaleLowerCase('und');
  }

  private semanticEquivalent(left: unknown, right: unknown): boolean {
    return this.semanticNormalize(left) === this.semanticNormalize(right);
  }

  private semanticFingerprint(values: readonly unknown[]): string {
    return values.map((value) => this.semanticNormalize(value)).join('\u001f');
  }

  private isNonSingleCountryScope(scope: unknown): boolean {
    const normalized = this.semanticNormalize(scope).replace(/[\s-]+/gu, '_');
    return new Set(['global', 'worldwide', 'multi_country', 'multiple_countries', 'international']).has(normalized);
  }

  private isExplicitSingleCountryScope(scope: unknown): boolean {
    const normalized = this.semanticNormalize(scope).replace(/[\s-]+/gu, '_');
    return (
      !normalized || new Set(['single_country', 'country', 'specific_country', 'national', 'domestic']).has(normalized,
      )
    );
  }

  private countrySemanticsCompatible(oldLabel: unknown, oldScope: unknown, nextLabel: unknown, nextScope: unknown): boolean {
    if (this.isNonSingleCountryScope(nextScope) || this.isNonSingleCountryScope(oldScope)) return false;
    if (!this.semanticEquivalent(oldLabel, nextLabel)) return false;
    return (
      this.semanticEquivalent(oldScope, nextScope) ||
      (this.isExplicitSingleCountryScope(oldScope) && this.isExplicitSingleCountryScope(nextScope)));
  }

  private catalogCompleteness(
    existing: ScholarshipDto,
    updates: UpdateScholarshipDto = {},
  ): ReturnType<typeof ScholarshipCompletenessClassifier.classify> {
    const merged = <K extends keyof ScholarshipDto>(key: K): ScholarshipDto[K] => {
      const candidate = (updates as Partial<ScholarshipDto>)[key];
      return (candidate !== undefined ? candidate : existing[key]) as ScholarshipDto[K];
    };

    const benefits = merged('benefits') ?? [];
    const degreeTargets = merged('degreeTargets') ?? [];
    const eligibilityItems = merged('eligibilityItems') ?? [];
    const requiredDocumentItems = merged('requiredDocumentItems') ?? [];
    const sourceEvidence = merged('sourceEvidence') ?? [];
    const internationalTests = [
      ...eligibilityItems.filter((item) => Boolean(item.internationalTestId)),
      ...requiredDocumentItems.filter((item) => Boolean(item.internationalTestId)),
    ];

    const sourceTraceable = Boolean(
      merged('officialSourceUrl') ||
      merged('sourceUrl') ||
      merged('officialWebsite') ||
      merged('applicationUrl') ||
      merged('applicationLink') ||
      sourceEvidence.some((item) => Boolean(item.sourceUrl)),
    );

    const deadline = merged('applicationDeadline');
    return ScholarshipCompletenessClassifier.classify({
      scholarshipName: merged('displayName'),
      displayName: merged('displayName'),
      providerName: merged('providerName') ?? undefined,
      sourceTraceable,
      isFullyFunded: merged('isFullyFunded'),
      extractedFundingTypeCode: merged('fundingTypeCode'),
      studyCountry: merged('countrySourceLabel') ?? undefined,
      extractedDegreeLevels: degreeTargets.map((item) => item.sourceLabel ?? item.degreeLevelId ?? '').filter(Boolean),
      applicationDeadline: deadline instanceof Date ? deadline.toISOString() : deadline ? String(deadline) : undefined,
      officialSourceUrl: merged('officialSourceUrl') ?? undefined,
      sourceUrl: merged('sourceUrl') ?? undefined,
      officialWebsite: merged('officialWebsite') ?? undefined,
      applicationLink: merged('applicationUrl') ?? undefined,
      eligibleMajorsOrFields: (merged('majorTargets') ?? []).map((item) => item.sourceLabel ?? item.majorId ?? '').filter(Boolean),
      studyLanguage: merged('studyLanguageSourceLabel') ?? undefined,
      amountMinorUnits: merged('amountMinorUnits') ?? undefined,
      amountCurrencyCode: merged('amountCurrencyCode') ?? undefined,
      duration: benefits.map((item) => item.durationText ?? '').filter(Boolean).join(' '),
      metadata: {
        fundingTypeCode: merged('fundingTypeCode'),
        benefits,
        countryReferenceId: merged('countryReferenceId'),
        countryScope: merged('countryScope'),
        degreeTargets,
        eligibilityItems,
        requiredDocumentItems,
        internationalTests,
        deadlineType: merged('deadlineType'),
      },
    });
  }

  private unresolvedLinks(scholarship: ScholarshipDto): Array<{
    area:
      | 'COUNTRY' | 'STUDY_LANGUAGE' | 'CURRENCY' | 'DEGREE' | 'MAJOR' | 'UNIVERSITY' | 'ACADEMIC_PROGRAM' | 'INTERNATIONAL_TEST';
    key: string;
    rawValue: string | null;
    canonicalId: string | null;
    resolutionStatus: string;
  }> {
    const result: Array<{
      area:
        | 'COUNTRY' | 'STUDY_LANGUAGE' | 'CURRENCY' | 'DEGREE' | 'MAJOR' | 'UNIVERSITY' | 'ACADEMIC_PROGRAM' | 'INTERNATIONAL_TEST';
      key: string;
      rawValue: string | null;
      canonicalId: string | null;
      resolutionStatus: string;
    }> = [];
    const unresolved = (status: string | null | undefined, canonicalId: string | null | undefined) =>
      !canonicalId || !['RESOLVED', 'NOT_APPLICABLE'].includes(String(status ?? 'UNRESOLVED').toUpperCase());

    const nonSingleCountry = this.isNonSingleCountryScope(scholarship.countryScope);
    if (nonSingleCountry && scholarship.countryReferenceId) {
      result.push({ area: 'COUNTRY', key: 'country', rawValue: scholarship.countrySourceLabel ?? scholarship.countryScope ?? null, canonicalId: scholarship.countryReferenceId, resolutionStatus: 'INCONSISTENT_SCOPE' });
    } else if (!nonSingleCountry && scholarship.countrySourceLabel && !scholarship.countryReferenceId) {
      result.push({ area: 'COUNTRY', key: 'country', rawValue: scholarship.countrySourceLabel, canonicalId: null, resolutionStatus: 'UNRESOLVED' });
    }
    if (scholarship.studyLanguageSourceLabel && unresolved(scholarship.studyLanguageResolutionStatus, scholarship.studyLanguageReferenceId)) {
      result.push({
        area: 'STUDY_LANGUAGE',
        key: 'studyLanguage',
        rawValue: scholarship.studyLanguageSourceLabel,
        canonicalId: scholarship.studyLanguageReferenceId ?? null,
        resolutionStatus: scholarship.studyLanguageResolutionStatus ?? 'UNRESOLVED',
      });
    }
    for (const item of scholarship.benefits ?? []) {
      const hasMonetaryAmount = item.amount !== null && item.amount !== undefined && String(item.amount).trim() !== '';
      if (hasMonetaryAmount && !item.currencyReferenceId) result.push({
        area: 'CURRENCY', key: item.benefitKey, rawValue: scholarship.currency ?? scholarship.amountCurrencyCode ?? null,
        canonicalId: null, resolutionStatus: 'UNRESOLVED',
      });
    }
    for (const item of scholarship.degreeTargets ?? []) {
      if (unresolved(item.resolutionStatus, item.degreeLevelId)) result.push({ area: 'DEGREE', key: item.targetKey, rawValue: item.sourceLabel ?? null, canonicalId: item.degreeLevelId ?? null, resolutionStatus: item.resolutionStatus ?? 'UNRESOLVED' });
    }
    for (const item of scholarship.majorTargets ?? []) {
      if (unresolved(item.resolutionStatus, item.majorId)) result.push({ area: 'MAJOR', key: item.targetKey, rawValue: item.sourceLabel ?? null, canonicalId: item.majorId ?? null, resolutionStatus: item.resolutionStatus ?? 'UNRESOLVED' });
    }
    for (const item of scholarship.universityLinks ?? []) {
      const isAcademicProgramTarget = String(item.relationshipTypeCode ?? '').toUpperCase() === 'TARGET_PROGRAM' || Boolean(item.academicProgramId);
      const canonicalId = isAcademicProgramTarget ? item.academicProgramId : item.universityId;
      if (unresolved(item.resolutionStatus, canonicalId)) result.push({
        area: isAcademicProgramTarget ? 'ACADEMIC_PROGRAM' : 'UNIVERSITY',
        key: item.linkKey,
        rawValue: item.sourceLabel ?? null,
        canonicalId: canonicalId ?? null,
        resolutionStatus: item.resolutionStatus ?? 'UNRESOLVED',
      });
    }
    for (const item of scholarship.eligibilityItems ?? []) {
      const type = String(item.itemTypeCode).toUpperCase();
      const checks = [
        { matches: type.includes('COUNTRY'), area: 'COUNTRY' as const, id: item.countryReferenceId },
        { matches: type.includes('DEGREE'), area: 'DEGREE' as const, id: item.degreeLevelId },
        { matches: type.includes('MAJOR'), area: 'MAJOR' as const, id: item.majorId },
        { matches: type.includes('TEST'), area: 'INTERNATIONAL_TEST' as const, id: item.internationalTestId },
      ];
      for (const check of checks) if (check.matches && unresolved(item.resolutionStatus, check.id)) {
        result.push({ area: check.area, key: item.itemKey, rawValue: item.valueText ?? null, canonicalId: check.id ?? null, resolutionStatus: item.resolutionStatus ?? 'UNRESOLVED' });
      }
    }
    for (const item of scholarship.requiredDocumentItems ?? []) {
      if (String(item.documentTypeCode ?? '').toUpperCase().includes('TEST') && unresolved(item.resolutionStatus, item.internationalTestId)) {
        result.push({ area: 'INTERNATIONAL_TEST', key: item.documentKey, rawValue: item.sourceLabel ?? item.displayName, canonicalId: item.internationalTestId ?? null, resolutionStatus: item.resolutionStatus ?? 'UNRESOLVED' });
      }
    }
    return result;
  }

  private mutate<T>(action: string, id: string, context: ScholarshipMutationContext | undefined, mutation: (repository: IScholarshipRepository) => Promise<T>): Promise<T> {
    if (!context?.actorId || !context.reason?.trim()) throw new Error('SCHOLARSHIP_REVIEW_REASON_AND_ACTOR_REQUIRED');
    if (!this.atomicMutations) throw new Error('SCHOLARSHIP_ATOMIC_AUDIT_OUTBOX_REQUIRED');
    const repository = this.repository as Partial<ITransactionalScholarshipRepository>;
    if (!repository.withTransaction) throw new Error('SCHOLARSHIP_TRANSACTIONAL_PERSISTENCE_REQUIRED');
    if (action !== 'SCHOLARSHIP_CREATED' && (!Number.isSafeInteger(context.expectedRevision) || (context.expectedRevision ?? 0) < 1)) {
      throw new Error('SCHOLARSHIP_REVISION_PRECONDITION_REQUIRED');
    }
    return this.atomicMutations.execute({
      domain: 'SCHOLARSHIPS', aggregateType: 'SCHOLARSHIP', aggregateId: id, action, context,
      auditMetadata: { reason: context.reason.trim(), previousRevision: context.expectedRevision ?? null },
      outbox: { metadata: { reason: context.reason.trim(), previousRevision: context.expectedRevision ?? null } },
    }, async (transaction) => {
      const owner = repository.withTransaction!(transaction);
      if (action !== 'SCHOLARSHIP_CREATED') {
        if (!owner.assertCurrentRevision) throw new Error('SCHOLARSHIP_REVISION_LOCK_NOT_CONFIGURED');
        await owner.assertCurrentRevision(id, context.expectedRevision!);
      }
      return mutation(owner);
    });
  }

  private lifecycleMutation(
    action: string,
    id: string,
    lifecycle: { workflowStatus?: ScholarshipStatus; publicationStatus?: ScholarshipPublicationStatus },
    context?: ScholarshipMutationContext,
  ): Promise<void> {
    return this.mutate(action, id, context, (repository) => {
      if (repository.updateLifecycle) return repository.updateLifecycle(id, lifecycle);
      // Temporary source-only compatibility for old adapters; real Prisma persistence always uses canonical fields.
      if (lifecycle.workflowStatus) return repository.updateStatus(id, lifecycle.workflowStatus);
      throw new Error('SCHOLARSHIP_LIFECYCLE_PERSISTENCE_REQUIRED');
    });
  }
}
