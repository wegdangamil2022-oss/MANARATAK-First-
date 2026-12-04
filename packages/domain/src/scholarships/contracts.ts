import type { AtomicPersistenceContext } from '../event-foundation/outbox/TransactionalOutbox';

export enum ScholarshipCompletenessState {
  INCOMPLETE = 'INCOMPLETE',
  NEEDS_REVIEW = 'NEEDS_REVIEW',
  COMPLETE = 'COMPLETE',
}

/** Canonical lifecycle dimension; independent of legacy workflow/review status. */
export enum ScholarshipVerificationStatus {
  PENDING = 'PENDING',
  VERIFIED = 'VERIFIED',
  FAILED = 'FAILED',
}

/** Canonical public exposure dimension; never infer this only from workflow status. */
export enum ScholarshipPublicationStatus {
  DRAFT = 'DRAFT',
  PUBLISHED = 'PUBLISHED',
  ARCHIVED = 'ARCHIVED',
}

export enum ScholarshipStatus {
  IMPORTED = 'IMPORTED',
  ARCHIVED = 'ARCHIVED',
  REJECTED = 'REJECTED',
  PUBLISHED = 'PUBLISHED',
  READY_TO_PUBLISH = 'READY_TO_PUBLISH',
  READY_TO_REVIEW = 'READY_TO_REVIEW',
}

export interface ScholarshipBenefitDto {
  id?: string;
  scholarshipId?: string;
  benefitKey: string;
  benefitTypeCode: string;
  coverageTypeCode?: string | null;
  amount?: string | number | null;
  currencyReferenceId?: string | null;
  valueText?: string | null;
  durationText?: string | null;
  frequencyCode?: string | null;
  isCovered?: boolean;
  isOptional?: boolean;
  displayOrder?: number;
  notes?: string | null;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ScholarshipDegreeTargetDto {
  degreeLevel?: { canonicalCode: string; nameEn: string; nameAr: string };
  id?: string;
  scholarshipId?: string;
  targetKey: string;
  degreeLevelId?: string | null;
  sourceLabel?: string | null;
  resolutionStatus?: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ScholarshipMajorTargetDto {
  id?: string;
  scholarshipId?: string;
  targetKey: string;
  majorId?: string | null;
  sourceLabel?: string | null;
  resolutionStatus?: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ScholarshipEligibilityItemDto {
  /** Read-only canonical country label; never an input resolver. */
  countryLabel?:string;
  id?: string;
  scholarshipId?: string;
  itemKey: string;
  itemTypeCode: string;
  operatorCode?: string | null;
  valueText?: string | null;
  minimumValue?: string | number | null;
  maximumValue?: string | number | null;
  countryReferenceId?: string | null;
  degreeLevelId?: string | null;
  majorId?: string | null;
  internationalTestId?: string | null;
  isRequired?: boolean;
  priorityOrder?: number;
  resolutionStatus?: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ScholarshipRequiredDocumentDto {
  id?: string;
  scholarshipId?: string;
  documentKey: string;
  documentTypeCode?: string | null;
  displayName: string;
  description?: string | null;
  internationalTestId?: string | null;
  sourceLabel?: string | null;
  resolutionStatus?: string;
  isRequired?: boolean;
  displayOrder?: number;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ScholarshipSourceEvidenceDto {
  id?: string;
  scholarshipId?: string;
  evidenceKey: string;
  sourceTypeCode: string;
  sourceUrl: string;
  sourceName?: string | null;
  sourceHash?: string | null;
  trustLevel?: string | null;
  isOfficial?: boolean;
  importRecordId?: string | null;
  capturedAt?: Date;
  verifiedAt?: Date | null;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface ScholarshipUniversityLinkDto {
  university?: { id: string; displayName: string; status: string } | null;
  id?: string;
  scholarshipId?: string;
  linkKey: string;
  universityId?: string | null;
  academicProgramId?: string | null;
  sourceLabel?: string | null;
  relationshipTypeCode?: string;
  resolutionStatus?: string;
  metadata?: Record<string, unknown> | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface CreateScholarshipDto {
  description?: string | null;
  notes?: string | null;
  publicId: string;
  slug: string;
  canonicalName: string;
  canonicalDedupKey: string;
  displayName: string;
  status: ScholarshipStatus;
  completenessStatus: ScholarshipCompletenessState;
  verificationStatus?: ScholarshipVerificationStatus;
  publicationStatus?: ScholarshipPublicationStatus;
  providerName?: string | null;
  /** Link scholarship sponsor to an existing P11 University, never copy its identity. */
  sponsorUniversityId?: string | null;
  amountMinorUnits?: string | null;
  /** Legacy source/compatibility code; canonical monetary benefits use currencyReferenceId. */
  amountCurrencyCode?: string | null;
  isFullyFunded?: boolean;
  applicationDeadline?: Date | null;
  officialWebsite?: string | null;
  sourceUrl?: string | null;

  academicYear?: string | null;
  cycleName?: string | null;
  countryReferenceId?: string | null;
  countrySourceLabel?: string | null;
  countryScope?: string | null;
  fundingTypeCode?: string | null;
  deadlineType?: string | null;
  applicationMethod?: string | null;
  applicationUrl?: string | null;
  officialSourceUrl?: string | null;
  sourceImportRecordId?: string | null;
  sourceLocale?: string | null;
  lastVerifiedAt?: Date | null;
  studyLanguageReferenceId?: string | null;
  studyLanguageSourceLabel?: string | null;
  studyLanguageResolutionStatus?: string | null;

  benefits?: ScholarshipBenefitDto[];
  degreeTargets?: ScholarshipDegreeTargetDto[];
  majorTargets?: ScholarshipMajorTargetDto[];
  eligibilityItems?: ScholarshipEligibilityItemDto[];
  requiredDocumentItems?: ScholarshipRequiredDocumentDto[];
  sourceEvidence?: ScholarshipSourceEvidenceDto[];
  universityLinks?: ScholarshipUniversityLinkDto[];

  // Legacy compatibility fields retained during Expand/Backfill.
  fundingCoverage?: string;
  coverageDetails?: string;
  eligibleMajorsOrFields?: string | string[];
  degreeLevel?: string;
  studyCountry?: string;
  applicationLink?: string;
  sponsorName?: string;
  requiredDocuments?: string | string[];
  eligibilityCriteria?: string;
  studyLanguage?: string;
  targetUniversities?: string[];
  targetAcademicPrograms?: string[];
  fundingAmount?: string | number;
  currency?: string;
  duration?: string;
  localizedNames?: Record<string, string>;
  metadata?: Record<string, unknown>;
  optionalFields?: Record<string, unknown>;
}

export interface ScholarshipVersionDto {
  id?: string;
  scholarshipId?: string;
  versionNumber: number;
  status: string;
  sourceImportRecordId?: string | null;
  snapshot: Record<string, unknown>;
  changeSummary?: Record<string, unknown> | null;
  createdAt?: Date;
  publishedAt?: Date | null;
}

export interface ScholarshipSponsorContextDto {
  id?: string;
  scholarshipId?: string;
  sponsorType: string;
  displayName: string;
  universityId?: string | null;
  source?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface ScholarshipApplicationCycleDto {
  id?: string;
  scholarshipId?: string;
  versionId?: string | null;
  cycleKey: string;
  academicYear?: string | null;
  opensAt?: Date | null;
  closesAt?: Date | null;
  graceEndsAt?: Date | null;
  status: string;
  metadata?: Record<string, unknown> | null;
}

export interface ScholarshipFundedProgramPairDto {
  studyLanguages?: Array<{id:string;name:string}>;
  linkKey: string;
  universityId: string;
  academicProgramId: string;
  degreeLevelId: string;
  majorId: string;
  programName: string;
  degreeLabel?: string;
  majorLabel?: string;
}

export interface ScholarshipDto extends CreateScholarshipDto {
  studyCountryLabel?:string;
  /** Read-only owner projection, never a Cartesian product of target lists. */
  fundedProgramPairs?: ScholarshipFundedProgramPairDto[];
  id: string;
  /** Monotonic owner revision for conditional writes. */
  revision?: number;
  versions?: ScholarshipVersionDto[];
  sponsorContext?: ScholarshipSponsorContextDto | null;
  applicationCycles?: ScholarshipApplicationCycleDto[];
  createdAt: Date;
  updatedAt: Date;
}

export type UpdateScholarshipDto = Partial<
  Omit<CreateScholarshipDto, 'publicId' | 'slug' | 'canonicalName' | 'canonicalDedupKey'>
>;

// Internal persistence shape. canonicalDedupKey is derived by Application and
// is deliberately absent from UpdateScholarshipDto/API authoring contracts.
export type ScholarshipRepositoryUpdateDto = UpdateScholarshipDto & {
  canonicalDedupKey?: string;
};

export interface ScholarshipFilters {
  summary?: boolean;
  /** Internal aggregate reads; transport schemas do not expose this switch. */
  countOnly?: boolean;
  countryLabel?: string;
  degreeLabel?: string;
  majorLabel?: string;
  languageLabel?: string;
  fundingType?: 'FULL' | 'PARTIAL';
  deadlineStatus?: 'OPEN' | 'CLOSING_SOON' | 'CLOSED' | 'OPEN_ALL_YEAR';
  status?: ScholarshipStatus;
  completenessStatus?: ScholarshipCompletenessState;
  countryReferenceId?: string;
  studyLanguageReferenceId?: string;
  currencyReferenceId?: string;
  degreeLevelId?: string;
  majorId?: string;
  internationalTestId?: string;
  universityId?: string;
  academicProgramId?: string;
  fundingCoverage?: string;
  sponsorName?: string;
  verificationStatus?: ScholarshipVerificationStatus;
  translationState?: 'NEEDS_TRANSLATION' | 'TRANSLATED';
  translationLocale?:'ar'|'en';
  sort?:'CREATED_DESC'|'UPDATED_DESC'|'DEADLINE_ASC'|'COMPLETENESS_ASC';
  deadlineFrom?: Date;
  deadlineTo?: Date;
  sourceType?: string;
  query?: string;
  page?: number;
  pageSize?: number;
}

export interface ScholarshipAdminSummary {
  inReview?: number;
  incomplete?: number;
  all: number;
  imported: number;
  missingFields: number;
  needsVerification: number;
  needsTranslation: number;
  readyToPublish: number;
  published: number;
  archived: number;
}

export interface PublicScholarshipFilters {
  /** Explicit resolved IN nationality conditions; unknown conditions fail closed. */
  nationalityCountryReferenceId?: string;
  /** Internal exact-owner parity probe; public HTTP filters do not accept this field. */
  ownerId?:string;
  search?:string;
  fundingType?: 'FULL' | 'PARTIAL' | 'MIXED';
  degreeLevel?: 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP';
  majorName?: string;
  countryReferenceId?: string;
  studyLanguageReferenceId?: string;
  currencyReferenceId?: string;
  degreeLevelId?: string;
  majorId?: string;
  internationalTestId?: string;
  universityId?: string;
  academicProgramId?: string;
  fundingCoverage?: string;
  sponsorName?: string;
  applicationDeadlineFrom?: Date;
  applicationDeadlineTo?: Date;
  cursor?: string;
  limit?: number;
  summary?: boolean;
}

export interface PublicScholarshipMajorFacet {
  id: string;
  labelAr: string;
  labelEn: string;
  count: number;
}

export interface PublicScholarshipFacetsDto {
  total: number;
  countries: Array<{ id: string; labelAr: string; labelEn: string; count: number }>;
  degrees: Array<{ code: string; count: number }>;
  fundingTypes: Array<{ code: 'FULLY_FUNDED' | 'MIXED' | 'PARTIALLY_FUNDED'; count: number }>;
  majorsByDegree: Record<string, PublicScholarshipMajorFacet[]>;
}

export interface ScholarshipPage<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore?: boolean;
  nextCursor?: string | null;
}

export interface PublicScholarshipStudyOption {
  language: string;
  programs: string[];
  institution?: string;
}

export type PublicScholarshipDto = Omit<
  ScholarshipDto,
  | 'id'
  | 'canonicalDedupKey'
  | 'sourceImportRecordId'
  | 'status'
  | 'completenessStatus'
  | 'createdAt'
  | 'optionalFields'
  | 'verificationStatus'
  | 'publicationStatus'
  | 'versions'
  | 'sponsorContext'
  | 'applicationCycles'
  | 'revision'
  | 'sourceEvidence'
  | 'metadata'
  | 'notes'
> & {
  /** Some owner-linked requirements are unavailable; no private target identities are exposed. */
  hasUnavailableRequirements?: boolean;
  publishedStudyOptions?: PublicScholarshipStudyOption[];
  officialEnglishName?: string | null;
  applicationStatusLabel?: string | null;
  deadlineText?: string | null;
  importantNotes?: string[];
};

export interface PublishedProgramScholarshipIdentity {id:string;publicId:string;slug:string;displayName:string;localizedNames?:Record<string,string>;}
export interface PublishedProgramScholarshipPage {data:PublishedProgramScholarshipIdentity[];total:number;hasMore:boolean;nextCursor:string|null;}
export interface ScholarshipReferenceTransitionDto {id:string;sourceOwnerId:string;sourcePublicId:string;sourceSlug:string;sourceRevision:number;targetOwnerId:string|null;targetRevision:number|null;changeType:'MERGE'|'TOMBSTONE'|'RESTORE';status:'PENDING'|'APPROVED'|'SUPERSEDED';proposedBy:string;reviewedBy:string|null;reason:string;createdAt:Date;reviewedAt:Date|null;}
export interface ScholarshipReferenceState {ownerId:string;state:'MERGED'|'TOMBSTONE'|'RESTORED';ownerRevision:number;effectiveAt:string;replacement?:{ownerId:string;publicId:string;slug:string;displayName:string};}
export interface IScholarshipRepository {
 listReferenceTransitions?(sourceOwnerId:string):Promise<ScholarshipReferenceTransitionDto[]>;
 readReferenceState?(sourceOwnerId:string):Promise<ScholarshipReferenceState|null>;
 readReferenceStateBySlug?(sourceSlug:string):Promise<ScholarshipReferenceState|null>;
 proposeReferenceTransition?(input:{sourceOwnerId:string;sourceRevision:number;changeType:'MERGE'|'TOMBSTONE'|'RESTORE';targetOwnerId?:string;actorId:string;reason:string}):Promise<ScholarshipReferenceTransitionDto>;
 approveReferenceTransition?(sourceOwnerId:string,transitionId:string,sourceRevision:number,actorId:string,reason:string):Promise<void>;

  listPublishedProgramRelationshipsPage?(programIds:string[],limit:number):Promise<Record<string,PublishedProgramScholarshipPage>>;
  create(data: CreateScholarshipDto): Promise<ScholarshipDto>;
  update(id: string, updates: ScholarshipRepositoryUpdateDto): Promise<ScholarshipDto>;
  assertCurrentRevision?(id: string, expectedRevision: number): Promise<void>;
  findByDedupKey(key: string): Promise<ScholarshipDto | null>;
  findByDedupKeys?(keys: string[]): Promise<ScholarshipDto[]>;
  findById(id: string): Promise<ScholarshipDto | null>;
  findBySlug(slug: string): Promise<ScholarshipDto | null>;
  findPublishedBySlug(slug: string): Promise<ScholarshipDto | null>;
  updateStatus(id: string, status: ScholarshipStatus): Promise<void>;
  updateLifecycle?(id: string, lifecycle: {
    workflowStatus?: ScholarshipStatus;
    verificationStatus?: ScholarshipVerificationStatus;
    publicationStatus?: ScholarshipPublicationStatus;
  }): Promise<void>;
  list(filters: ScholarshipFilters): Promise<ScholarshipPage<ScholarshipDto>>;
  listPublished(filters: PublicScholarshipFilters): Promise<ScholarshipPage<ScholarshipDto>>;
  listPublishedFacets?(): Promise<PublicScholarshipFacetsDto>;
  findByPublicId?(publicId: string): Promise<ScholarshipDto | null>;
  updateImportLink?(id: string, sourceImportRecordId: string): Promise<void>;
  listByStatus?(status: ScholarshipStatus): Promise<ScholarshipDto[]>;
  listPublishable?(): Promise<ScholarshipDto[]>;
}

export interface ITransactionalScholarshipRepository extends IScholarshipRepository {
  withTransaction(context: AtomicPersistenceContext): IScholarshipRepository;
}
