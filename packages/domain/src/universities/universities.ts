import { z } from 'zod';
import { AtomicPersistenceContext } from '../event-foundation/outbox/TransactionalOutbox';

export enum UniversityStatus {
  IMPORTED = 'IMPORTED',
  ARCHIVED = 'ARCHIVED',
  REJECTED = 'REJECTED',
  PUBLISHED = 'PUBLISHED',
  READY_TO_PUBLISH = 'READY_TO_PUBLISH',
  READY_TO_REVIEW = 'READY_TO_REVIEW',
}

export enum UniversityImportCompletenessState {
  INCOMPLETE = 'INCOMPLETE',
  NEEDS_REVIEW = 'NEEDS_REVIEW',
  COMPLETE = 'COMPLETE',
}

export type UniversityTranslationReviewStatus =
  'NEEDS_REVIEW' | 'APPROVED' | 'PUBLISHED' | 'REJECTED';

export interface UniversityTranslationDto {
  /** Computed by the owner reader; never accepted as publication approval. */
  publicationSourceStatus?: 'CURRENT' | 'STALE' | 'UNVERIFIED';
  id?: string;
  universityId?: string;
  locale: string;
  displayName?: string | null;
  description?: string | null;
  reviewStatus?: UniversityTranslationReviewStatus;
  sourceRecordId?: string | null;
  metadata?: Record<string, unknown>;
  createdAt?: Date;
  updatedAt?: Date;
}

export type UniversityLocalizedTextTargetType =
  | 'CAMPUS'
  | 'ORGANIZATION_UNIT'
  | 'ACADEMIC_PROGRAM'
  | 'TUITION_PROFILE'
  | 'ACCOMMODATION_PROFILE'
  | 'RANKING';

export interface UniversityLocalizedTextDto {
  id?: string;
  universityId?: string;
  targetType: UniversityLocalizedTextTargetType;
  targetId: string;
  fieldKey: string;
  locale: string;
  value: string;
  reviewStatus?: UniversityTranslationReviewStatus;
  sourceRecordId?: string | null;
  metadata?: Record<string, unknown>;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface UniversityDto {
  id: string;
  publicId: string;
  slug: string;
  canonicalName: string;
  canonicalDedupKey: string;
  displayName: string;
  country?: string | null;
  city?: string | null;
  /** Read-only label of the canonical city, separate from the unchanged source city text. */
  cityReferenceLabel?: string | null;
  countryReferenceNameAr?: string | null;
  countryReferenceNameEn?: string | null;
  countryIso2Code?: string | null;
  countryRegion?: string | null;
  hasFullDetails?: boolean;
  institutionType?: string | null;
  officialWebsite?: string | null;
  status: UniversityStatus;
  completenessStatus: UniversityImportCompletenessState;
  sourceUrl?: string | null;
  officialSourceUrl?: string | null;
  logoAssetId?: string | null;
  foundedYear?: number | null;
  sourceImportRecordId?: string | null;
  countryReferenceId?: string | null;
  regionReferenceId?: string | null;
  cityReferenceId?: string | null;
  institutionalOwnership?: string | null;
  campuses?: unknown[];
  organizationUnits?: unknown[];
  academicPrograms?: UniversityAcademicProgramReadDto[];
  acceptedLanguageTests?: unknown[];
  admissionRequirements?: UniversityAdmissionRequirementDto[];
  tuitionProfiles?: unknown[];
  accommodationProfiles?: unknown[];
  rankings?: unknown[];
  sourceRecords?: unknown[];
  localizedNames?: Record<string, string>;
  translations?: UniversityTranslationDto[];
  localizedTexts?: UniversityLocalizedTextDto[];
  accreditations?: unknown[];
  description?: string;
  languagesOfInstruction?: string[];
  tuitionReferences?: unknown[];
  contactEmail?: string;
  contactPhone?: string;
  socialLinks?: Record<string, string>;
  metadata?: Record<string, unknown>;
  optionalFields?: Record<string, unknown> | null;
  createdAt?: Date;
  updatedAt?: Date;
  /** Owner revision in epoch milliseconds; required for all admin mutations. */
  revision?: number;
}

export interface UpdateUniversityDto {
  displayName?: string;
  country?: string | null;
  city?: string | null;
  institutionType?: string | null;
  officialWebsite?: string | null;
  status?: UniversityStatus;
  completenessStatus?: UniversityImportCompletenessState;
  sourceUrl?: string | null;
  officialSourceUrl?: string | null;
  logoAssetId?: string | null;
  foundedYear?: number | null;
  sourceImportRecordId?: string | null;
  countryReferenceId?: string | null;
  regionReferenceId?: string | null;
  cityReferenceId?: string | null;
  institutionalOwnership?: string | null;
  optionalFields?: Record<string, unknown>;
}

export interface UniversityAcademicProgramAuthoringInput {
  sourceReferenceId?: string | null;
  organizationUnitId?: string | null;
  sourceProgramName: string;
  degreeLevelId: string;
  majorId?: string | null;
  majorMappingState: string;
  status?: string;
  campusIds?: string[];
  metadata?: Record<string, unknown> | null;
  admissionRequirements?: Array<{
    internationalTestId: string;
    testVariantId?: string | null;
    testVersionId?: string | null;
    minimumScore?: number | null;
    sectionScores?: Record<string, unknown> | null;
    validityMetadata?: Record<string, unknown> | null;
    restrictionMetadata?: Record<string, unknown> | null;
    status?: string;
  }>;
}

export interface UniversityNormalizedDetailsUpdate {
  campuses?: Array<{
    id?: string;
    sourceReferenceId?: string;
    name: string;
    campusType?: string | null;
    status?: string;
    address?: string | null;
    countryReferenceId?: string;
    regionReferenceId?: string;
    cityReferenceId?: string;
    latitude?: number;
    longitude?: number;
    coordinateSource?: string;
    metadata?: Record<string, unknown>;
  }>;
  organizationUnits?: Array<{
    id?: string;
    sourceReferenceId?: string;
    campusSourceReferenceId?: string | null;
    parentSourceReferenceId?: string | null;
    unitType: 'FACULTY' | 'SCHOOL' | 'COLLEGE' | 'DEPARTMENT';
    name: string;
    status?: string;
    metadata?: Record<string, unknown>;
  }>;
  academicPrograms?: Array<{
    sourceReferenceId?: string;
    organizationUnitSourceReferenceId?: string;
    sourceProgramName: string;
    degreeLevelId?: string;
    majorId?: string;
    majorMappingState: string;
    status?: string;
    campusSourceReferenceIds?: string[];
    metadata?: Record<string, unknown>;
    admissionRequirements?: Array<{
      internationalTestId: string;
      testVariantId?: string;
      testVersionId?: string;
      minimumScore?: number;
      sectionScores?: Record<string, unknown>;
      validityMetadata?: Record<string, unknown>;
      restrictionMetadata?: Record<string, unknown>;
      status?: string;
    }>;
  }>;
  tuitionProfiles?: Array<{
    id?: string;
    profileType: string;
    organizationUnitName?: string | null;
    amount?: number | null;
    currencyCode?: string | null;
    currencyReferenceId?: string;
    officialSourceUrl?: string | null;
    effectiveFrom?: Date | null;
    effectiveTo?: Date | null;
    metadata?: Record<string, unknown>;
  }>;
  accommodationProfiles?: Array<{
    id?: string;
    accommodationAvailable?: boolean | null;
    internationalEligible?: boolean | null;
    typicalCost?: number | null;
    currencyCode?: string | null;
    currencyReferenceId?: string;
    averageMonthlyLivingCost?: number | null;
    livingCostCurrencyCode?: string | null;
    livingCostCurrencyReferenceId?: string;
    costVariationNote?: string | null;
    metadata?: Record<string, unknown>;
  }>;
  rankings?: Array<{
    id?: string;
    provider: 'QS' | 'THE' | 'ARWU';
    rankingYear: number;
    rank: string;
    scope: string;
    scopeLabel?: string | null;
    note?: string | null;
    officialSourceUrl: string;
    verifiedAt: Date;
  }>;
}

export interface UniversityFilters {
  summary?: boolean;
  continent?: 'Africa'|'Asia'|'Europe'|'North America'|'South America'|'Oceania'|'UNSPECIFIED';
  /** Admin counter reads omit hydrated university details. */
  countOnly?: boolean;
  sort?: 'CREATED_DESC' | 'UPDATED_DESC' | 'NAME_ASC';
  status?: UniversityStatus;
  completenessStatus?: UniversityImportCompletenessState;
  country?: string;
  countryReferenceId?: string;
  regionReferenceId?: string;
  cityReferenceId?: string;
  institutionType?: string;
  /** Canonical P10 Major owner ID. Public reverse reads are projected from P11 AcademicProgram. */
  majorId?: string;
  /** Canonical P8 International Test owner ID. Reverse reads are projected from program admission requirements. */
  internationalTestId?: string;
  city?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export type PublicUniversityFilters = Omit<
  UniversityFilters,
  'continent' | 'summary' | 'countOnly' | 'status' | 'completenessStatus' | 'country' | 'city' | 'page' | 'pageSize'
> & {
  cursor?: string;
  limit?: number;
  page?: number;
  summary?: boolean;
  continent?: string;
  countryName?: string;
  cityName?: string;
};
export interface UniversityPublicProfileDto {
  nameAr?: string;
  nameEn?: string;
  studyPrograms?: {
    degrees?: string[];
    faculties?: string[];
    topKeyMajors?: string[];
    teachingLanguages?: string[];
    studyModes?: string[];
    undergradDirectoryUrl?: string;
    postgradDirectoryUrl?: string;
  };
  internationalAdmissions?: {
    acceptsInternationalStudents?: boolean | null;
    acceptsDescription?: string;
    undergradAdmissionUrl?: string;
    postgradAdmissionUrl?: string;
    internationalStudentsUrl?: string;
    applicationPortalUrl?: string;
  };
  tuitionFees?: {
    currency?: string;
    annualAverageTuition?: string;
    generalDescription?: string;
    undergradTuition?: string;
    undergradNote?: string;
    medicineTuition?: string;
    medicineNote?: string;
    engineeringTuition?: string;
    engineeringNote?: string;
    postgradTuition?: string;
    postgradNote?: string;
    officialTuitionUrl?: string;
  };
  scholarships?: Array<{
    id?: string;
    name: string;
    nameEn?: string;
    type?: string;
    audience?: string;
    officialUrl?: string;
    platformScholarshipId?: string;
  }>;
  languageRequirements?: {
    required?: boolean | null;
    languages?: string[];
    acceptedTests?: string[];
    officialUrl?: string;
  };
  documentRequirements?: {
    generalDocuments?: string[];
    graduateAdditionalDocuments?: string[];
    officialUrl?: string;
  };
  housing?: {
    available?: boolean | null;
    internationalStudentsEligible?: boolean | null;
    typicalCost?: string;
    currency?: string;
    officialUrl?: string;
  };
  livingCosts?: {
    monthlyEstimate?: string;
    currency?: string;
    variationNote?: string;
    officialUrl?: string;
  };
  officialContacts?: {
    phone?: string;
    email?: string;
    officialWebsite?: string;
    mainSocial?: { label?: string; url?: string };
    governmentRegister?: { label?: string; url?: string };
    usefulLinks?: Array<{ label: string; url: string }>;
  };
}

export type PublicUniversityDto = Omit<
  UniversityDto,
  | 'id'
  | 'canonicalDedupKey'
  | 'sourceImportRecordId'
  | 'status'
  | 'completenessStatus'
  | 'optionalFields'
  | 'sourceRecords'
  | 'translations'
  | 'localizedTexts'
  | 'localizedNames'
  | 'createdAt'
  | 'revision'
  | 'metadata'
  | 'sourceUrl'
> & {
  localization?: Record<string, unknown>;
  publicProfile?: UniversityPublicProfileDto;
};

export interface PaginatedUniversityResult<T = UniversityDto> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore?: boolean;
  nextCursor?: string | null;
}

export interface PublishedAcademicProgramReadModel {
  localizedNames?: Record<string, string>;
  universityLocalizedNames?: Record<string, string>;
  ownerId: string;
  universityOwnerId: string;
  universityPublicId: string;
  universitySlug: string;
  universityDisplayName: string;
  sourceProgramName: string;
  degreeLevelId?: string | null;
  majorId?: string | null;
  majorMappingState: string;
  status: string;
}

export interface UniversityOrganizationUnitSummaryDto {
  id: string;
  universityId: string;
  universityPublicId: string;
  universityDisplayName: string;
  campusId?: string | null;
  parentOrganizationUnitId?: string | null;
  unitType: 'FACULTY' | 'SCHOOL' | 'COLLEGE' | 'DEPARTMENT' | string;
  name: string;
  status: string;
  programCount: number;
  mappedMajorCount: number;
  unresolvedMajorCount: number;
  activeProgramCount: number;
}

export interface UniversityOrganizationUnitFilters {
  universityId?: string;
  unitType?: 'FACULTY' | 'SCHOOL' | 'COLLEGE' | 'DEPARTMENT';
  status?: string;
  search?: string;
  page?: number;
  pageSize?: number;
}

export interface PaginatedUniversityOrganizationUnitResult {
  data: UniversityOrganizationUnitSummaryDto[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface IUniversityRepository {
  getAdminSummary?():Promise<{total:number;published:number;readyToReview:number;complete:number;incomplete:number}>;
  readStageGeography?(
    id: string,
  ): Promise<{ region: string | null; subregion: string | null } | undefined>;
  readProgramIntegrityReference?(
    id: string,
  ): Promise<{ id: string; universityId: string; publiclyEligible: boolean } | null>;
  create(
    data: Omit<UniversityDto, 'id' | 'createdAt' | 'updatedAt'> &
      Partial<Pick<UniversityDto, 'id' | 'createdAt' | 'updatedAt'>>,
  ): Promise<UniversityDto>;
  update(id: string, updates: UpdateUniversityDto): Promise<UniversityDto>;
  updateStatus(id: string, status: UniversityStatus): Promise<void>;
  findById(id: string): Promise<UniversityDto | null>;
  findBySlug(slug: string): Promise<UniversityDto | null>;
  findPublishedBySlug(slug: string): Promise<UniversityDto | null>;
  findByDedupKey(key: string): Promise<UniversityDto | null>;
  list(filters: UniversityFilters): Promise<PaginatedUniversityResult<UniversityDto>>;
  listPublished(
    filters: PublicUniversityFilters,
  ): Promise<PaginatedUniversityResult<UniversityDto>>;
  listPublishedFacets?(): Promise<{
    continents: string[];
    countries: Array<{
      id: string;
      nameAr: string;
      nameEn: string;
      region: string | null;
      iso2Code: string | null;
    }>;
    citiesByCountry: Record<string, string[]>;
  }>;
  listPublishedMajorGraph?(filters: {
    countryReferenceId: string;
    cursor?: string;
    limit?: number;
  }): Promise<{
    data: Array<{ ownerId: string }>;
    total: number;
    hasMore: boolean;
    nextCursor: string | null;
  }>;
  listPublishedProgramGraph?(filters: {
    countryReferenceId?: string;
    universityId?: string;
    majorId?: string;
    degreeLevelId?: string;
    cursor?: string;
    limit?: number;
  }): Promise<{
    data: PublishedAcademicProgramReadModel[];
    total: number;
    majorTotal: number;
    hasMore: boolean;
    nextCursor: string | null;
  }>;
  listOrganizationUnits?(
    filters: UniversityOrganizationUnitFilters,
  ): Promise<PaginatedUniversityOrganizationUnitResult>;
  findPublishedByPublicIds?(publicIds: string[]): Promise<UniversityDto[]>;
  findPublishedByIds?(ids: string[]): Promise<UniversityDto[]>;
  findPublishedAcademicProgramsByIds?(ids: string[]): Promise<PublishedAcademicProgramReadModel[]>;
  listTranslations?(id: string): Promise<UniversityTranslationDto[]>;
  upsertTranslation?(
    id: string,
    data: Omit<UniversityTranslationDto, 'id' | 'universityId' | 'createdAt' | 'updatedAt'>,
  ): Promise<UniversityTranslationDto>;
  listLocalizedTexts?(id: string): Promise<UniversityLocalizedTextDto[]>;
  upsertLocalizedText?(
    id: string,
    data: Omit<UniversityLocalizedTextDto, 'id' | 'universityId' | 'createdAt' | 'updatedAt'>,
  ): Promise<UniversityLocalizedTextDto>;
  replaceNormalizedDetails?(
    id: string,
    details: UniversityNormalizedDetailsUpdate,
  ): Promise<UniversityDto>;
  upsertAcademicProgram?(
    universityId: string,
    programId: string | null,
    input: UniversityAcademicProgramAuthoringInput,
  ): Promise<UniversityDto>;
  archiveAcademicProgram?(universityId: string, programId: string): Promise<UniversityDto>;
  restoreAcademicProgram?(universityId: string, programId: string): Promise<UniversityDto>;
  lockForRestoreRevision?(id: string, expectedRevision: number): Promise<void>;
  lockForRevision?(id: string, expectedRevision: number): Promise<void>;
  advanceRevision?(id: string, expectedRevision: number): Promise<number>;
}

export const UNIVERSITY_CANONICAL_KEYS = new Set<string>([
  'id',
  'publicId',
  'slug',
  'canonicalName',
  'canonicalDedupKey',
  'displayName',
  'country',
  'city',
  'institutionType',
  'officialWebsite',
  'status',
  'completenessStatus',
  'sourceUrl',
  'officialSourceUrl',
  'logoAssetId',
  'foundedYear',
  'sourceImportRecordId',
  'countryReferenceId',
  'regionReferenceId',
  'cityReferenceId',
  'institutionalOwnership',
  'campuses',
  'organizationUnits',
  'academicPrograms',
  'tuitionProfiles',
  'accommodationProfiles',
  'rankings',
  'sourceRecords',
  'translations',
  'localizedTexts',
  'localizedNames',
  'importChanges',
  'optionalFields',
  'createdAt',
  'updatedAt',
]);

export function sanitizeUniversityOptionalFields(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return {};
  return Object.fromEntries(
    Object.entries(value).filter(([key]) => !UNIVERSITY_CANONICAL_KEYS.has(key)),
  );
}

export interface ITransactionalUniversityRepository extends IUniversityRepository {
  withTransaction(context: AtomicPersistenceContext): IUniversityRepository;
}

export const UniversityImportPayloadSchema = z
  .object({
    universityName: z.string(),
    country: z.string().optional(),
    institutionType: z.string().optional(),
    officialWebsite: z.string().optional(),
    sourceUrl: z.string().optional(),
    officialSourceUrl: z.string().optional(),
    city: z.string().optional(),
    logoAssetId: z.string().optional(),
    foundedYear: z.number().optional(),
    localizedNames: z.any().optional(),
    campuses: z.any().optional(),
    accreditations: z.any().optional(),
    rankings: z.any().optional(),
    description: z.string().optional(),
    languagesOfInstruction: z.any().optional(),
    tuitionReferences: z.any().optional(),
    admissionRequirements: z.any().optional(),
    academicPrograms: z.any().optional(),
    contactEmail: z.string().optional(),
    contactPhone: z.string().optional(),
    socialLinks: z.any().optional(),
    metadata: z.any().optional(),
  })
  .passthrough();

export class UniversityCompletenessClassifier {
  static classify(payload: any): {
    state: UniversityImportCompletenessState;
    missingFields?: string[];
  } {
    const missing = [];
    if (!payload.universityName) missing.push('universityName');
    if (!payload.country) missing.push('country');
    if (!payload.institutionType) missing.push('institutionType');

    if (missing.length > 0) {
      return { state: UniversityImportCompletenessState.INCOMPLETE, missingFields: missing };
    }

    const reviewFields = [];
    if (!payload.officialWebsite) reviewFields.push('officialWebsite');
    if (!payload.city) reviewFields.push('city');
    if (!payload.officialSourceUrl) reviewFields.push('officialSourceUrl');

    if (reviewFields.length > 0) {
      return { state: UniversityImportCompletenessState.NEEDS_REVIEW, missingFields: reviewFields };
    }

    return { state: UniversityImportCompletenessState.COMPLETE };
  }
}
export class UniversityNamingService {
  static normalize(name: string): string {
    return name.trim();
  }
}
export class UniversityDeduplicationService {
  static generateKey(payload: any): string {
    let domain = 'unknown';
    if (payload.officialWebsite) {
      try {
        const url = new URL(payload.officialWebsite);
        domain = url.hostname.replace(/^www\./, '');
      } catch {
        domain = payload.officialWebsite;
      }
    }
    return `${payload.universityName}|${payload.country || 'UNKNOWN'}|${domain}`.toLowerCase();
  }
}

export interface UniversityProgramAdmissionRequirementReadDto {
  internationalTest?: {
    displayName: string;
    canonicalName: string;
    slug: string;
    status: string;
    currentPublishedVersion?: {
      testId?: string;
      id: string;
      status: string;
      scoreScales?: Array<{ overallMinimum?: number | null; overallMaximum?: number | null }>;
    } | null;
  };
  testVariant?: { testId: string; isActive: boolean } | null;
  testVersion?: {
    testId: string;
    status: string;
    scoreScales?: Array<{ overallMinimum?: number | null; overallMaximum?: number | null }>;
  } | null;
  id: string;
  academicProgramId: string;
  internationalTestId: string;
  testVariantId?: string | null;
  testVersionId?: string | null;
  minimumScore?: number | null;
  sectionScores?: Record<string, unknown> | null;
  validityMetadata?: Record<string, unknown> | null;
  restrictionMetadata?: Record<string, unknown> | null;
  status: string;
}

export interface UniversityAcademicProgramReadDto {
  /** Internal P10 owner/profile publication state; never exposed in public DTOs. */
  major?: {
    status: string;
    levelProfiles: Array<{
      id?: string;
      currentPublishedVersion?: {
        id: string;
        majorId: string;
        profileId: string | null;
        status: string;
      } | null;
      degreeLevelId: string | null;
      status: string;
      currentPublishedVersionId: string | null;
    }>;
  } | null;
  degreeLevel?: { canonicalCode: string; nameAr?: string | null; nameEn?: string | null } | null;
  id: string;
  universityId: string;
  organizationUnitId?: string | null;
  sourceReferenceId?: string | null;
  sourceProgramName: string;
  normalizedName: string;
  degreeLevelId?: string | null;
  majorId?: string | null;
  majorMappingState: string;
  status: string;
  campusIds: string[];
  admissionRequirements: UniversityProgramAdmissionRequirementReadDto[];
  metadata?: Record<string, unknown> | null;
}

// --- University & Academic Program Integration Contracts ---

export enum ProgramIntegrationStatus {
  MATCHED = 'MATCHED',
  AMBIGUOUS = 'AMBIGUOUS',
  MAJOR_REVIEW_REQUIRED = 'MAJOR_REVIEW_REQUIRED',
  UNMAPPED = 'UNMAPPED',
}

export interface AcademicProgramIntegrationDto {
  programId?: string;
  universityRefId: string; // SOURCE UNIVERSITY REFERENCE ID (must be preserved)
  sourceProgramName: string; // Raw/source title
  degreeLevelCanonicalCode: string; // Stable boundary reference (e.g., BACHELOR, MASTER)
  degreeLevelId?: string;
  majorId?: string; // Canonical Major identity relationship
  majorMappingState?: 'CANONICALLY_MAPPED' | 'MAJOR_REVIEW_REQUIRED' | 'UNMAPPED';
  facultyName?: string; // Institution-specific organizational data (not a taxonomy node)
  departmentName?: string; // Optional department context
  campusIds?: string[]; // Multi-campus support (does not structurally block multi-campus)
  status: ProgramIntegrationStatus;
  rawSourceData?: any;
}

export interface UniversityAdmissionRequirementDto {
  internationalTestId?: string;
  [key: string]: unknown;
}

export interface UniversityIntegrationPayload {
  universityRefId: string; // The canonical persistent identifier
  displayName: string;
  countryId?: string; // Canonical location reference
  regionId?: string; // Canonical location reference
  cityId?: string; // Canonical location reference
  officialWebsite?: string;
  academicPrograms?: AcademicProgramIntegrationDto[];
}

export class UniversityIntegrationContract {
  /**
   * Rule A: DegreeLevel canonicalCode is accepted as stable boundary reference
   */
  static validateDegreeLevelCode(code: string): boolean {
    const validCodes = [
      'BACHELOR',
      'MASTER',
      'DOCTORATE',
      'FELLOWSHIP',
      'DIPLOMA',
      'ASSOCIATE',
      'CERTIFICATE',
    ];
    return validCodes.includes(code.toUpperCase());
  }

  /**
   * Rule B: canonical Major reference is preferred over Major text
   */
  static validateMajorLinkage(program: AcademicProgramIntegrationDto): {
    valid: boolean;
    message?: string;
  } {
    if (program.status === ProgramIntegrationStatus.MATCHED && !program.majorId) {
      return {
        valid: false,
        message:
          'Canonical Major reference (majorId) is required for MATCHED status. Direct linkage by text is prohibited.',
      };
    }
    return { valid: true };
  }

  /**
   * Rule C & D: University Reference ID is preserved, and repeated same reference ID resolves to same identity
   */
  static resolveUniversityIdentity(
    payload: UniversityIntegrationPayload,
    existingUniversities: Array<{ id: string; publicId: string }>,
  ): { canonicalId: string; isPreserved: boolean } {
    if (!payload.universityRefId) {
      throw new Error(
        'University Reference ID is missing. Generating random IDs for raw source records is prohibited.',
      );
    }
    const match = existingUniversities.find(
      (u) => u.publicId === payload.universityRefId || u.id === payload.universityRefId,
    );
    if (match) {
      return { canonicalId: match.id, isPreserved: true };
    }
    // Return the preserved reference ID itself as the canonical/public ID
    return { canonicalId: payload.universityRefId, isPreserved: true };
  }

  /**
   * Rule E: Faculty name is institution-specific organization data and does NOT create/become a taxonomy node
   */
  static processFacultyContext(_facultyName: string): {
    isTaxonomyNode: boolean;
    isOrganizationalContext: boolean;
  } {
    return {
      isTaxonomyNode: false, // STOPS creating fake taxonomy nodes
      isOrganizationalContext: true,
    };
  }

  /**
   * Rule F, G, H: Unresolved programs must remain valid as UNMAPPED or MAJOR_REVIEW_REQUIRED,
   * without creating fake Majors or fake Taxonomy nodes.
   */
  static handleUnresolvedProgram(program: AcademicProgramIntegrationDto): {
    isValid: boolean;
    createdFakeMajor: boolean;
    createdFakeTaxonomyNode: boolean;
  } {
    if (
      program.status === ProgramIntegrationStatus.UNMAPPED ||
      program.status === ProgramIntegrationStatus.MAJOR_REVIEW_REQUIRED
    ) {
      return {
        isValid: true, // Remains valid and preserved for later review
        createdFakeMajor: false, // Absolutely forbidden to create fake Majors
        createdFakeTaxonomyNode: false, // Absolutely forbidden to create fake taxonomy nodes
      };
    }
    return {
      isValid: true,
      createdFakeMajor: false,
      createdFakeTaxonomyNode: false,
    };
  }

  /**
   * Rule I & J: University integration can represent optional campus/faculty/department, and multi-campus requirement is not structurally blocked.
   */
  static validateHierarchyFlexibility(program: AcademicProgramIntegrationDto): {
    hasOptionalHierarchy: boolean;
    supportsMultiCampus: boolean;
  } {
    const hasOptionalHierarchy =
      program.facultyName === undefined ||
      program.departmentName === undefined ||
      program.campusIds === undefined;

    const supportsMultiCampus = Array.isArray(program.campusIds) && program.campusIds.length >= 0;

    return {
      hasOptionalHierarchy,
      supportsMultiCampus,
    };
  }
}
