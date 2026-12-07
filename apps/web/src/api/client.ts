import {
  parsePublicRelationshipGraphPage,
  type PublicRelationshipGraphPage,
} from '../features/public-template/PublicGraphPageContract';
import {
  parseTestDiscoveryPage,
  type TestDiscoveryPublicPage,
} from '../features/public-template/TestDiscoveryContract';
import { CsrfClientManager } from '@manaratak/shared';

function currentPublicLocale(): 'ar' | 'en' {
  if (typeof window !== 'undefined') {
    const routeLocale = window.location.pathname.split('/').filter(Boolean)[0];
    if (routeLocale === 'ar' || routeLocale === 'en') return routeLocale;
  }
  if (typeof document !== 'undefined' && document.documentElement.lang === 'en') return 'en';
  return 'ar';
}

export interface ReferenceCountryDto {
  id: string;
  iso2Code: string;
  iso3Code: string;
  name: string;
  nameAr?: string | null;
  officialName?: string | null;
  region?: string | null;
  subregion?: string | null;
  defaultCurrencyCode?: string | null;
  defaultLanguageCode?: string | null;
  callingCode?: string | null;
  flagAssetId?: string | null;
  isActive: boolean;
  metadata?: Record<string, unknown>;
}

export interface PublicStudyDestinationGuideSections {
  templateVersion?: string;
  countryIdentity?: {
    officialNameAr?: string;
    officialNameEn?: string;
    capitalAr?: string;
    locationAr?: string;
    currencyLabelAr?: string;
    officialLanguageAr?: string;
    studyLanguageLabelAr?: string;
    lastReviewedLabelAr?: string;
  };
  degreeTracks?: {
    introAr?: string;
    rows: Array<{ track: string; duration: string; language: string; tuition: string }>;
    notableFieldsAr?: string;
    extraNotesAr?: string;
  };
  admissionDetails?: {
    introAr?: string;
    documentsAr: string[];
    deadlinesNoteAr?: string;
    extraNotesAr?: string;
  };
  tuitionByField?: {
    introAr?: string;
    currencyHeaderAr?: string;
    rows: Array<{ field: string; cost: string; note?: string }>;
    footerNoteAr?: string;
  };
  livingBudget?: {
    introAr?: string;
    rows: Array<{ item: string; monthlyCost: string }>;
    footerNoteAr?: string;
  };
  visaDetails?: {
    summaryAr?: string;
    requirementsAr?: string[];
    extraNotesAr?: string;
  };
  studentCities?: Array<{ nameAr: string; regionAr?: string; summaryAr: string }>;
  studentLifeAndWork?: {
    lifeSummaryAr?: string;
    workRulesAr?: string;
    extraNotesAr?: string;
  };
  recognitionAndPostGrad?: {
    recognitionAr?: string;
    postGradWorkAr?: string;
    extraNotesAr?: string;
  };
  applicationRoadmap?: {
    steps: Array<{ stepNumber: number; titleAr: string; detailAr: string }>;
    timelineNoteAr?: string;
  };
  faqItems?: Array<{ questionAr: string; answerAr: string }>;
  officialSourceGroups?: Array<{ categoryAr: string; links: Array<{ labelAr: string; url: string }> }>;
  lastReviewedNoteAr?: string;
}

export interface PublicStudyDestinationDto {
  publicId: string;
  slug: string;
  isFeatured: boolean;
  scholarshipsCount?: number | null;
  universitiesCount?: number | null;
  guideSections?: PublicStudyDestinationGuideSections | null;
  overviewAr?: string | null;
  overviewEn?: string | null;
  studySystemSummaryAr?: string | null;
  studySystemSummaryEn?: string | null;
  admissionHighlightsAr: string[];
  admissionHighlightsEn: string[];
  visaSummaryAr?: string | null;
  visaSummaryEn?: string | null;
  visaRequirementsAr: string[];
  visaRequirementsEn: string[];
  visaOfficialUrl?: string | null;
  livingCostTier?: 'LOW' | 'MODERATE' | 'HIGH' | 'VERY_HIGH' | null;
  averageMonthlyLivingCostMin?: number | null;
  averageMonthlyLivingCostMax?: number | null;
  costHighlightsAr: Array<{ label: string; value: string }>;
  costHighlightsEn: Array<{ label: string; value: string }>;
  studentLifeHighlightsAr: string[];
  studentLifeHighlightsEn: string[];
  officialLinks: Array<{
    labelAr: string;
    labelEn?: string;
    url: string;
    category: string;
    noteAr?: string;
    noteEn?: string;
  }>;
  country: Pick<
    ReferenceCountryDto,
    | 'id'
    | 'iso2Code'
    | 'iso3Code'
    | 'name'
    | 'nameAr'
    | 'officialName'
    | 'region'
    | 'subregion'
    | 'defaultCurrencyCode'
    | 'defaultLanguageCode'
    | 'callingCode'
  >;
  studyLanguages: Array<{ id: string; name: string; nameAr?: string | null; isoCode: string }>;
  livingCostCurrency: { id: string; name: string; nameAr?: string | null; isoCode: string } | null;
  cities: Array<{ id: string; name: string; nameAr?: string | null }>;
  image: { url: string; expiresAt: string } | null;
  lastReviewedAt: string;
  referenceWarnings: string[];
}

export interface AdministrativeRegionDto {
  id: string;
  countryReferenceId?: string | null;
  countryIso2Code: string;
  regionCode: string;
  name: string;
  nameAr?: string | null;
  localName?: string | null;
  regionType?: string | null;
}

export interface ReferenceCityDto {
  id: string;
  countryReferenceId?: string | null;
  countryIso2Code: string;
  name: string;
  region?: string | null;
  timezone?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  isActive: boolean;
  metadata?: Record<string, unknown>;
  administrativeRegionId?: string | null;
  administrativeRegion?: AdministrativeRegionDto | null;
}

export interface ReferenceCountryFilters {
  page?: number;
  pageSize?: number;
  locale?: 'ar' | 'en';
  region?: string;
  q?: string;
  activeOnly?: boolean;
}

export type AcademicTaxonomyNodeType =
  | 'ACADEMIC_FIELD'
  | 'DISCIPLINE'
  | 'PROGRAM_AREA'
  | 'SPECIALIZATION_CATEGORY'
  | 'STANDARD_CLASSIFICATION';
export type AcademicTaxonomyStatus = 'DRAFT' | 'READY_TO_REVIEW' | 'ACTIVE' | 'ARCHIVED';
export type AcademicStandardType = 'ISCED' | 'CIP' | 'CUSTOM_NATIONAL';

export interface AcademicTaxonomyNodeDto {
  nodeId: string;
  nodeType: AcademicTaxonomyNodeType;
  canonicalCode: string;
  canonicalName: string;
  description?: string;
  status: AcademicTaxonomyStatus;
  standardType?: AcademicStandardType;
  standardCode?: string;
  localizedNames?: Record<string, string>;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface AcademicTaxonomyFilters {
  q?: string;
  nodeType?: AcademicTaxonomyNodeType;
  status?: AcademicTaxonomyStatus;
  standardType?: AcademicStandardType;
}

export interface AcademicTaxonomyAliasDto {
  aliasId: string;
  nodeId: string;
  locale?: string;
  alias: string;
  normalizedAlias: string;
  createdAt: string;
}

export interface AcademicStandardMappingDto {
  mappingId: string;
  sourceNodeId: string;
  targetNodeId: string;
  sourceStandard: AcademicStandardType;
  targetStandard: AcademicStandardType;
  strength: string;
  confidence?: number;
  notes?: string;
  createdAt: string;
}

export interface ScholarshipFilters {
  nationalityCountryReferenceId?: string;
  search?: string;
  countryReferenceId?: string;
  studyLanguageReferenceId?: string;
  currencyReferenceId?: string;
  degreeLevelId?: string;
  degreeLevel?: 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP' | string;
  majorId?: string;
  majorName?: string;
  internationalTestId?: string;
  universityId?: string;
  academicProgramId?: string;
  fundingCoverage?: string;
  fundingType?: 'FULL' | 'PARTIAL' | 'MIXED';
  sponsorName?: string;
  applicationDeadlineFrom?: string;
  applicationDeadlineTo?: string;
  cursor?: string;
  page?: number;
  limit?: number;
  summary?: boolean;
}

export interface PublicScholarshipMajorFacetDto {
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
  majorsByDegree: Record<string, PublicScholarshipMajorFacetDto[]>;
}

export interface AdminScholarshipFilters {
  status?: string;
  completenessStatus?: string;
  country?: string;
  degreeLevel?: string;
  fundingCoverage?: string;
  fundingType?: 'FULL' | 'PARTIAL';
  sponsorName?: string;
  verificationStatus?: string;
  translationState?: 'NEEDS_TRANSLATION' | 'TRANSLATED';
  deadlineFrom?: string;
  deadlineTo?: string;
  sourceType?: string;
  query?: string;
  page?: number;
  pageSize?: number;
}

export interface AdminScholarshipSummary {
  all: number;
  imported: number;
  missingFields: number;
  needsVerification: number;
  needsTranslation: number;
  readyToPublish: number;
  published: number;
  archived: number;
}

export interface UniversityFilters {
  locale?: 'ar' | 'en';
  countryReferenceId?: string;
  countryIso2Code?: string;
  regionReferenceId?: string;
  cityReferenceId?: string;
  continent?: string;
  countryName?: string;
  cityName?: string;
  institutionType?: string;
  majorId?: string;
  search?: string;
  cursor?: string;
  page?: number;
  limit?: number;
  summary?: boolean;
}

export interface PublicUniversityFacetsDto {
  continents: string[];
  countries: Array<{
    id: string;
    nameAr: string;
    nameEn: string;
    region: string | null;
    iso2Code: string | null;
  }>;
  citiesByCountry: Record<string, string[]>;
}

export interface MajorFilters {
  search?: string;
  locale?: 'ar' | 'en';
  degreeLevel?: string;
  academicFieldOrDiscipline?: string;
  collegeOrFaculty?: string;
  cursor?: string;
  page?: number;
  limit?: number;
  summary?: boolean;
}

export interface CourseFilters {
  search?: string;
  taxonomyNodeId?: string;
  majorId?: string;
  internationalTestId?: string;
  accessType?: string;
  originType?: string;
  platformName?: string;
  category?: string;
  learningLanguage?: string;
  difficultyLevel?: string;
  isFreeCertificate?: boolean;
  cursor?: string;
  page?: number;
  limit?: number;
  summary?: boolean;
}

export interface PublicCourseFacetOption {
  id: string;
  labelAr: string;
  labelEn: string;
  count: number;
}

export interface PublicCourseValueFacet {
  value: string;
  count: number;
}

export interface PublicCourseFacetsDto {
  total: number;
  academicFields: PublicCourseFacetOption[];
  majors: PublicCourseFacetOption[];
  platforms: PublicCourseValueFacet[];
  languages: PublicCourseValueFacet[];
  levels: PublicCourseValueFacet[];
}

export type NativeCourseStatus =
  'DRAFT' | 'READY_TO_REVIEW' | 'READY_TO_PUBLISH' | 'PUBLISHED' | 'REJECTED' | 'ARCHIVED';
export interface NativeCourseDto {
  id: string;
  publicId: string;
  slug: string;
  displayName: string;
  canonicalName: string;
  originType: 'NATIVE_MANARATAK_COURSE';
  status: NativeCourseStatus;
  accessType: 'FREE_STUDY' | 'FREE_CERTIFICATE' | 'FREE_STUDY_AND_CERTIFICATE' | 'PAID';
  directCourseUrl: string;
  learningLanguage?: string;
  learningLanguageReferenceId?: string | null;
  category?: string;
  difficultyLevel?: string;
  studyDuration?: string;
  certificateAvailable?: boolean;
  thumbnailAssetId?: string;
  optionalFields?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}
export interface CreateNativeCourseInput {
  titleAr: string;
  titleEn?: string;
  accessType?: 'FREE_STUDY' | 'FREE_CERTIFICATE' | 'FREE_STUDY_AND_CERTIFICATE' | 'PAID';
  learningLanguage?: string;
  category?: string;
  difficultyLevel?: string;
}
export interface UpdateNativeCourseInput {
  displayName?: string;
  accessType?: 'FREE_STUDY' | 'FREE_CERTIFICATE' | 'FREE_STUDY_AND_CERTIFICATE' | 'PAID';
  learningLanguage?: string | null;
  category?: string | null;
  difficultyLevel?: string | null;
  studyDuration?: string | null;
  certificateAvailable?: boolean | null;
  thumbnailAssetId?: string | null;
  description?: string;
  courseContent?: string;
  titleEn?: string;
  instructor?: string;
  prerequisites?: string[];
  targetAudience?: string[];
  learningOutcomes?: string[];
  promotionalVideoAssetId?: string;
  completionCriteria?: Record<string, unknown>;
}

export interface CourseEnrollmentPolicyDto {
  courseId: string;
  isCapacityLimited: boolean;
  maximumSeats?: number | null;
  requiresApproval: boolean;
  waitlistEnabled: boolean;
  prerequisiteCourseIds: string[];
  eligibilityRules?: Record<string, unknown> | null;
  requiresFinancialClearance: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CourseRelationshipReviewModel {
  courseId: string;
  source: {
    status: string;
    sourceImportRecordId?: string | null;
    titleEn?: string;
    relatedMajors?: Array<{ id: string; slug?: string; name: string }>;
    curriculumModules?: Array<{ title: string; description: string }>;
    lessonsCount?: number;
    shortCourseTopicsRaw?: string | null;
    learningLanguageRaw?: string | null;
    learningLanguageReferenceId?: string | null;
    learningLanguageResolutionState: string;
    learningLanguageResolutionMethod?: string | null;
    externalProviderId?: string | null;
  };
  taxonomyLinks: Array<
    Record<string, any> & {
      id: string;
      taxonomyNodeId: string;
      sourceTerm: string;
      reviewState: string;
      taxonomyNode?: {
        id: string;
        canonicalCode: string;
        canonicalName: string;
        nodeType: string;
      } | null;
    }
  >;
  majorProjections: Array<
    Record<string, any> & {
      id: string;
      majorId: string;
      relationshipType: string;
      projectionState: string;
      major?: {
        id: string;
        publicId: string;
        slug: string;
        displayName: string;
        status: string;
      } | null;
    }
  >;
  internationalTestRelationships: Array<
    Record<string, any> & {
      id: string;
      internationalTestId: string;
      relationshipType: 'PREPARATION' | 'PRACTICE' | 'EXAM_READINESS' | 'RELATED';
      reviewState: string;
      internationalTest?: {
        id: string;
        publicId: string;
        slug: string;
        displayName: string;
        abbreviation?: string | null;
        status: string;
      } | null;
    }
  >;
  geography: {
    courseId: string;
    providerId?: string | null;
    providerName?: string | null;
    providerHeadquartersCountryReferenceId?: string | null;
    providerHeadquartersCountry?: {
      id: string;
      iso2Code: string;
      iso3Code: string;
      name: string;
    } | null;
    studyCountryReferenceIds: string[];
    semantics: 'PROVIDER_HEADQUARTERS_ONLY' | 'NO_GEOGRAPHY';
  };
  closure: {
    languageCanonical: boolean;
    approvedTaxonomyLinks: number;
    approvedMajorProjections: number;
    approvedInternationalTestRelationships: number;
    reviewRequired: boolean;
  };
}

export interface AdminReferenceLanguageDto {
  id: string;
  isoCode: string;
  name: string;
  nameAr?: string | null;
  nativeName?: string | null;
  direction: 'LTR' | 'RTL';
  isActive: boolean;
}

export interface CourseModuleDto {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  position: number;
  status: string;
  createdAt: string;
  updatedAt: string;
}
export interface CourseLessonDto {
  id: string;
  courseId: string;
  moduleId: string;
  title: string;
  summary?: string | null;
  lessonType: string;
  position: number;
  estimatedDurationMinutes?: number | null;
  contentText?: string | null;
  status: string;
  createdAt: string;
  updatedAt: string;
}
export interface CourseLessonAssetDto {
  id: string;
  lessonId: string;
  assetId: string;
  assetReference?: string | null;
  title?: string | null;
  assetType: string;
  position: number;
  isRequired: boolean;
  metadata?: Record<string, unknown> | null;
}
export interface CourseQuizDto {
  assessmentType?: 'QUIZ' | 'ASSIGNMENT';
  id: string;
  courseId: string;
  moduleId?: string | null;
  lessonId?: string | null;
  title: string;
  instructions?: string | null;
  position: number;
  passingScore?: number | null;
  maxAttempts?: number | null;
  status: string;
}
export interface CourseQuestionBankDto {
  id: string;
  courseId: string;
  title: string;
  description?: string | null;
  status: string;
}
export interface CourseQuestionDto {
  id: string;
  courseId: string;
  quizId?: string | null;
  questionBankId?: string | null;
  questionType: string;
  prompt: string;
  choices?: unknown;
  correctAnswer?: unknown;
  explanation?: string | null;
  points: number;
  position: number;
  status: string;
}
export interface CourseCurriculumSnapshotDto {
  modules: CourseModuleDto[];
  lessons: CourseLessonDto[];
  assets: CourseLessonAssetDto[];
  quizzes: CourseQuizDto[];
  questionBanks: CourseQuestionBankDto[];
  questions: CourseQuestionDto[];
}
export interface NativeCourseReadinessDto {
  ready: boolean;
  percentage: number;
  checks: Array<{
    key: string;
    label: string;
    state: 'COMPLETE' | 'INCOMPLETE' | 'OPTIONAL';
    message?: string;
    targetSection?: string;
  }>;
}

export interface CmsFilters {
  contentType?: string;
  categorySlug?: string;
  q?: string;
  locale?: string;
  page?: number;
  pageSize?: number;
}

export interface StudentToolFilters {
  category?: string;
  visibility?: string;
  implementationStatus?: string;
  search?: string;
}

export interface ServiceFilters {
  search?: string;
  locale?: 'ar' | 'en';
  audience?: 'student' | 'general';
  serviceCategory?: string;
  fulfillmentType?: string;
  serviceAvailabilityStatus?: string;
  deliveryMode?: string;
  cursor?: string;
  page?: number;
  limit?: number;
  summary?: boolean;
}

export interface InternationalTestFilters {
  searchQuery?: string;
  locale?: 'ar' | 'en';
  testCategory?: string;
  providerName?: string;
  page?: number;
  pageSize?: number;
  summary?: boolean;
}

export interface PublicSearchRequest {
  scope: string;
  query: string;
  page?: number;
  limit?: number;
}

export interface PublicSearchMatchDto {
  target: {
    entityNamespace: string;
    resourceKey: string;
  };
  score: number;
  payload?: Record<string, unknown>;
}

export interface PublicSearchResponseDto {
  requestId: string;
  reference: string;
  matches: PublicSearchMatchDto[];
  totalCount: number;
  executionTimeMs: number;
}

export interface PublicScholarshipDto {
  hasUnavailableRequirements?: boolean;
  studyCountryLabel?: string;
  providerName?: string | null;
  description?: string | null;
  notes?: string | null;
  officialEnglishName?: string | null;
  applicationStatusLabel?: string | null;
  deadlineText?: string | null;
  importantNotes?: string[];
  majorStructure?: {
    tabs: Array<{
      degreeKey: 'bachelor' | 'master' | 'phd' | 'fellowship' | 'general';
      degreeLabel: string;
      groups: Array<{
        languageId: string;
        languageLabel: string;
        showHeader: boolean;
        majors: string[];
      }>;
      majorIds?: Record<string, string>;
    }>;
    notes: string[];
  };
  benefitGroups?: Array<{
    id: string;
    title: string;
    badge?: string;
    items: string[];
  }>;
  academicYear?: string | null;
  cycleName?: string | null;
  countryScope?: string | null;
  studyLanguageSourceLabel?: string | null;
  deadlineType?: string | null;
  applicationMethod?: string | null;
  amountMinorUnits?: string | null;
  amountCurrencyCode?: string | null;
  isFullyFunded?: boolean;
  officialWebsite?: string | null;
  sourceUrl?: string | null;
  publicId: string;
  slug: string;
  displayName: string;
  canonicalName: string;
  countryReferenceId?: string | null;
  countrySourceLabel?: string | null;
  studyLanguageReferenceId?: string | null;
  fundingTypeCode?: string | null;
  applicationUrl?: string | null;
  degreeTargets?: Array<{
    degreeLevelId?: string | null;
    sourceLabel?: string | null;
    resolutionStatus?: string;
    degreeLevel?: { canonicalCode?: string; nameAr?: string; nameEn?: string };
  }>;
  fundedProgramPairs?: Array<{
    linkKey: string;
    universityId: string;
    academicProgramId: string;
    degreeLevelId: string;
    majorId: string;
    programName: string;
    degreeLabel?: string;
    majorLabel?: string;
    studyLanguages?: Array<{ id: string; name: string }>;
  }>;
  majorTargets?: Array<{
    majorId?: string | null;
    sourceLabel?: string | null;
    resolutionStatus?: string;
  }>;
  eligibilityItems?: Array<{
    itemKey?: string;
    itemTypeCode: string;
    countryLabel?: string;
    operatorCode?: string | null;
    minimumValue?: string | number | null;
    maximumValue?: string | number | null;
    isRequired?: boolean;
    valueText?: string | null;
    countryReferenceId?: string | null;
    degreeLevelId?: string | null;
    majorId?: string | null;
    internationalTestId?: string | null;
    resolutionStatus?: string;
  }>;
  requiredDocumentItems?: Array<{
    documentKey?: string;
    displayName: string;
    description?: string | null;
    isRequired?: boolean;
    internationalTestId?: string | null;
    resolutionStatus?: string;
  }>;
  universityLinks?: Array<{
    universityId?: string | null;
    academicProgramId?: string | null;
    sourceLabel?: string | null;
    resolutionStatus?: string;
  }>;
  benefits?: Array<{
    currency?: { isoCode?: string; nameAr?: string; name?: string };
    isOptional?: boolean;
    isCovered?: boolean;
    notes?: string | null;
    durationText?: string | null;
    frequencyCode?: string | null;
    benefitTypeCode: string;
    coverageTypeCode?: string | null;
    valueText?: string | null;
    amount?: string | number | null;
    currencyReferenceId?: string | null;
  }>;
  publishedStudyOptions?: Array<{
    language: string;
    programs: string[];
    institution?: string;
  }>;
  fundingCoverage: string;
  coverageDetails: string;
  eligibleMajorsOrFields: string | string[];
  degreeLevel: string;

  requiredDocuments?: string;
  eligibilityCriteria?: string;
  studyLanguage?: string;
  applicationDeadline?: string | null;
  studyCountry?: string;
  applicationLink?: string;
  officialSourceUrl?: string;
  sponsorName?: string;
  targetUniversities?: string | string[];
  targetAcademicPrograms?: string | string[];
  fundingAmount?: string;
  currency?: string;
  duration?: string;
  localizedNames?: Record<string, string>;

  updatedAt: string;
}

export interface PublicUniversityDto {
  publicProfile?: import('@manaratak/domain').UniversityPublicProfileDto;
  image?: { url: string; expiresAt: string } | null;
  localization?: {
    requestedLocale?: string;
    resolvedLocale?: string | null;
    availability?: string;
    fullyLocalized?: boolean;
    indexable?: boolean;
  };
  institutionalOwnership?: string | null;
  organizationUnits?: Record<string, unknown>[];
  tuitionProfiles?: Record<string, unknown>[];
  accommodationProfiles?: Record<string, unknown>[];
  generalRequiredDocuments?: string[];
  additionalGraduateRequirements?: string[];
  officialRequiredDocumentsUrl?: string;
  internationalAdmissions?: Record<string, unknown>;
  availableDegrees?: string[];
  faculties?: string[];
  studyModes?: string[];
  requiredLanguages?: string[];
  officialLanguageRequirementsUrl?: string;
  publicId: string;
  slug: string;
  displayName: string;
  canonicalName: string;
  officialWebsite: string;
  country: string;
  institutionType: string;
  countryReferenceId?: string | null;
  regionReferenceId?: string | null;
  cityReferenceId?: string | null;
  cityReferenceLabel?: string | null;
  countryReferenceNameAr?: string | null;
  countryReferenceNameEn?: string | null;
  countryIso2Code?: string | null;
  countryRegion?: string | null;
  hasFullDetails?: boolean;

  sourceUrl?: string | null;
  officialSourceUrl?: string | null;
  city?: string | null;
  logoAssetId?: string | null;
  foundedYear?: number | null;

  localizedNames?: Record<string, string>;
  campuses?: Record<string, unknown>[];
  accreditations?: Record<string, unknown>[];
  rankings?: Record<string, unknown>[];
  description?: string;
  languagesOfInstruction?: string[];
  tuitionReferences?: Record<string, unknown>[];
  admissionRequirements?: Record<string, unknown>[];
  academicPrograms?: Record<string, unknown>[];
  contactEmail?: string;
  contactPhone?: string;
  socialLinks?: Record<string, string>;
  metadata?: Record<string, unknown>;

  updatedAt: string;
}

export interface PublicMajorDto {
  localization?: {
    requestedLocale?: string;
    resolvedLocale?: string | null;
    availability?: string;
    fullyLocalized?: boolean;
    indexable?: boolean;
  };
  publicId: string;
  slug: string;
  displayName: string;
  localizedNameAr?: string;
  localizedNameEn?: string;
  canonicalName: string;
  degreeLevel: string;
  sourceClassificationSystem: string;

  academicFieldOrDiscipline?: string | null;
  collegeOrFaculty?: string | null;
  studyDuration?: string | null;
  classificationCode?: string | null;
  sourceUrl?: string | null;
  officialSourceUrl?: string | null;

  localizedNames?: Record<string, string>;
  aliases?: string | string[];
  synonyms?: string | string[];
  equivalencyMappings?: Record<string, unknown>[];
  degreeLevelMappings?: Record<string, unknown>[];
  relatedMajors?: string | string[];
  description?: string;
  studentFriendlySummary?: string;
  acquiredSkills?: string[];
  careerOutcomes?: string[];
  typicalCourses?: string[];
  contentSections?: Array<{
    sectionKey?: string;
    title?: string;
    content?: string;
    reviewStatus?: string;
    metadata?: Record<string, unknown>;
  }>;
  phaseLinks?: Array<{
    targetType: 'ACADEMIC_PROGRAM' | 'SCHOLARSHIP' | 'COURSE' | 'CAREER' | 'JOB' | 'TAXONOMY_NODE';
    label: string;
    href: string;
    query: Record<string, string>;
    phase: number;
    relationship: string;
    source: 'MAJOR_IDENTITY' | 'MAJOR_LEVEL_PROFILE' | 'TEXT_MATCH' | 'TAXONOMY_MAPPING';
    metadata?: Record<string, unknown>;
  }>;
  relationships?: Array<{
    targetMajorId?: string;
    relationshipType?: string;
    notes?: string;
    metadata?: Record<string, unknown>;
  }>;
  metadata?: Record<string, unknown>;

  updatedAt: string;
}

export interface PublicCourseDto {
  image?: { url: string; expiresAt: string } | null;
  /** Required canonical P13 owner identity. Keep synchronized with the owner DTO. */
  ownerId: string;
  publicId: string;
  slug: string;
  displayName: string;
  canonicalName: string;
  accessType: string;
  originType: string;
  directCourseUrl: string;
  isStudyFree?: boolean | null;
  isFreeCertificate?: boolean | null;
  certificateType?: string | null;
  learningLanguageReferenceId?: string | null;

  platformName?: string | null;
  providerName?: string | null;
  learningLanguage?: string | null;
  studyDuration?: string | null;
  certificateAvailable?: boolean | null;
  category?: string | null;
  academicFieldId?: string | null;
  academicFieldAr?: string | null;
  academicFieldEn?: string | null;
  difficultyLevel?: string | null;
  sourceUrl?: string | null;
  officialSourceUrl?: string | null;
  thumbnailAssetId?: string | null;

  description?: string;
  instructor?: string;
  prerequisites?: string[];
  targetAudience?: string[];
  learningOutcomes?: string[];
  titleEn?: string;
  relatedMajors?: Array<{ id: string; slug?: string; name: string }>;
  curriculumModules?: Array<{ title: string; description: string }>;
  lessonsCount?: number;
  shortCourseTopicsRaw?: string | null;
  studyLevelRaw?: string | null;
  studyDurationRaw?: string | null;
  learningLanguageRaw?: string | null;
  courseContent?: string;
  relatedMajorsOrFields?: string | string[];
  acquiredSkills?: string[];
  localizedNames?: Record<string, string>;
  metadata?: Record<string, unknown>;

  updatedAt: string;
}

export interface StudentCourseProgressSnapshotDto {
  enrollment: {
    id: string;
    courseId: string;
    studentReferenceId: string;
    status: string;
    enrolledAt: string;
    completedAt?: string | null;
    progressPercentage: number;
    lastAccessedAt?: string | null;
  };
  lessons: Array<{
    id: string;
    courseId: string;
    lessonId: string;
    studentReferenceId: string;
    status: string;
    progressPercentage: number;
    startedAt?: string | null;
    completedAt?: string | null;
  }>;
  quizAttempts: Array<{
    metadata?: { assessmentGrade?: { feedback?: string; gradedAt?: string } };
    id: string;
    courseId: string;
    quizId: string;
    studentReferenceId: string;
    attemptNumber: number;
    status: string;
    score?: number | null;
    passed?: boolean | null;
    startedAt: string;
    submittedAt?: string | null;
  }>;
  completion?: {
    id: string;
    status: string;
    completedAt: string;
    eligibleForCertificate: boolean;
  } | null;
}

export interface CourseLearnerQuestionDto {
  id: string;
  quizId?: string | null;
  questionType: 'MULTIPLE_CHOICE' | 'TRUE_FALSE' | string;
  prompt: string;
  choices?: unknown;
  points: number;
  position: number;
}

export interface CourseLearnerWorkspaceDto {
  resumeLessonId?: string | null;
  course?: { id: string; displayName: string; version: number };
  progress: StudentCourseProgressSnapshotDto;
  curriculum: {
    contentBlocks?: Omit<
      import('@manaratak/domain').CourseContentBlockDto,
      'courseId' | 'status'
    >[];
    modules: CourseModuleDto[];
    lessons: (CourseLessonDto & {
      locked?: boolean;
      lockReason?: 'SCHEDULED' | 'PREVIOUS_LESSON' | null;
      availableAt?: string | null;
    })[];
    assets: Array<{
      id: string;
      lessonId: string;
      title?: string | null;
      assetType: string;
      position: number;
      isRequired: boolean;
    }>;
    quizzes: CourseQuizDto[];
    questions: CourseLearnerQuestionDto[];
  };
}

export type CoursePublicPreviewDto = {
  course: {
    id: string;
    slug: string;
    displayName: string;
    description?: string;
    learningOutcomes?: unknown;
  };
  curriculum: {
    modules: { id: string; title: string; position: number }[];
    lessons: {
      id: string;
      moduleId: string;
      title: string;
      summary?: string | null;
      contentText?: string | null;
      previewAvailable: boolean;
      position: number;
    }[];
    contentBlocks: NonNullable<CourseLearnerWorkspaceDto['curriculum']['contentBlocks']>;
    assets: CourseLearnerWorkspaceDto['curriculum']['assets'];
  };
};

export interface StudentCourseQuizAttemptDto {
  id: string;
  courseId: string;
  quizId: string;
  studentReferenceId: string;
  attemptNumber: number;
  status: string;
  score?: number | null;
  passed?: boolean | null;
  startedAt: string;
  submittedAt?: string | null;
}

export interface CertificateVerificationDto {
  issuerAffiliation?: {
    state:
      | 'CURRENT'
      | 'CHANGED'
      | 'RETIRED'
      | 'UNAVAILABLE'
      | 'UNVERIFIED'
      | 'LEGACY_UNVERIFIED'
      | 'NOT_APPLICABLE';
    historicalOwnerState?: string;
    currentDisplayName?: string;
    currentUniversitySlug?: string;
  };
  publicId: string;
  serialNumber: string;
  verificationCode: string;
  verificationUrl?: string | null;
  status: string;
  lifecycleStatus?: string;
  temporalStatus?: 'CURRENT' | 'EXPIRED';
  verificationFailure?: 'INTEGRITY_INVALID' | 'REVALIDATION_REQUIRED';
  certificateType?: string;
  recipientDisplayName?: string | null;
  recipientDisplayNames?: { ar?: string; en?: string } | null;
  achievementType?: 'COURSE' | 'LEARNING_PATH';
  achievementDisplayName?: string;
  achievementDisplayNames?: { ar?: string; en?: string } | null;
  courseDisplayName?: string | null;
  learningPathDisplayName?: string | null;
  completedAt?: string;
  /** Compatibility alias for older admin-preview code; public API uses completedAt. */
  courseCompletedAt?: string;
  issuedAt?: string;
  expiresAt?: string | null;
  score?: number | null;
  validityPolicy?: string;
  issuerName?: string | null;
  grade?: string | null;
  skills: string[];
  competencies: string[];
  templateVersion?: string | null;
  revokedAt?: string | null;
  isValid: boolean;
  integrityVerified: boolean;
}

export interface AdminCertificateDto extends CertificateVerificationDto {
  id: string;
  studentReferenceId: string;
  verificationHash?: string;
  revocationReason?: string | null;
  courseId: string;
  courseCompletionId: string;
  validityPolicy: string;
  templateId?: string | null;
  certificatePdfAssetId?: string | null;
  previewImageAssetId?: string | null;
  verificationQrAssetId?: string | null;
  digitalSignature?: string | null;
  signingKeyReference?: string | null;
  score?: number | null;
  archivedAt?: string | null;
  replacesCertificateId?: string | null;
  replacedByCertificateId?: string | null;
}

export interface AdminCertificateTemplateDto {
  id: string;
  publicId: string;
  code: string;
  name: string;
  nameAr: string;
  nameEn: string;
  templateVersion: string;
  status: string;
  issuerName: string;
  issuerReferenceId?: string | null;
  language: 'ARABIC' | 'ENGLISH' | 'BILINGUAL';
  layout: 'LANDSCAPE' | 'PORTRAIT';
  accentColor: string;
  secondaryColor: string;
  titleAr: string;
  titleEn: string;
  bodyAr: string;
  bodyEn: string;
  signatoryNameAr?: string | null;
  signatoryNameEn?: string | null;
  signatoryTitleAr?: string | null;
  signatoryTitleEn?: string | null;
  logoAssetId?: string | null;
  sealAssetId?: string | null;
  signatureAssetId?: string | null;
  designAssetId?: string | null;
  updatedAt: string;
}

export interface CertificateAnalyticsDto {
  total: number;
  active: number;
  revoked: number;
  archived: number;
  expiringSoon: number;
  templates: number;
  verifications: number;
}

export interface StudentWorkspaceDto {
  id: string;
  studentReferenceId: string;
  displayName?: string | null;
  preferredLanguage?: string | null;
  avatarAssetId?: string | null;
  status: string;
  version: number;
  timezone?: string | null;
  theme?: string | null;
  layoutPreferences?: Record<string, unknown> | null;
  notificationMatrix?: Record<string, unknown> | null;
  privacyPreferences?: Record<string, unknown> | null;
  accessibilityPreferences?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  lastActiveAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StudentOwnedAssetDto {
  id: string;
  reference: string;
  lifecycleState?: string;
  metadata?: { originalFilename?: string; mimeType?: string };
}

export interface StudentOwnedAssetPageDto {
  items: StudentOwnedAssetDto[];
  hasMore: boolean;
  nextCursor: string | null;
}

export interface StudentAssetDeliveryGrantDto {
  mimeType: string;
  assetId: string;
  url: string;
  headers?: Record<string, string>;
  expiresAt: string;
}

export interface StudentPrivacyConsentDecisionDto {
  id: string;
  studentReferenceId: string;
  workspaceVersion: number;
  changedFields: string[];
  afterPreferences: Record<string, boolean>;
  decidedAt: string;
}

export interface StudentSavedItemDto {
  id: string;
  studentReferenceId: string;
  collectionId?: string | null;
  entityType: string;
  entityId: string;
  entitySlug?: string | null;
  displayName?: string | null;
  notes?: string | null;
  metadata?: Record<string, unknown> | null;
  savedAt: string;
  updatedAt: string;
}

export interface HydratedStudentSavedItemDto {
  savedItem: StudentSavedItemDto;
  owner: {
    referenceState?: PublicScholarshipReferenceState;
    visibility?: 'PUBLIC' | 'STUDENT_PRIVATE';
    privateReference?: string;
    ownerType: string;
    ownerId: string;
    publicId?: string;
    slug?: string;
    displayName?: string;
    lifecycleStatus?: string;
    available: boolean;
  } | null;
}

export interface StudentServicePackageDto {
  id: string;
  displayName: string;
  price: { amountMinorUnits: string; currencyCode: string; scale: number } | null;
  items: Array<{
    serviceId: string;
    displayName: string;
    localizedContent?: Record<string, { displayName: string }> | null;
    quantity: number;
    inputSchema: Array<{
      key: string;
      type: 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'ASSET';
      required: boolean;
    }>;
  }>;
}
export interface StudentServiceRequestDto {
  id: string;
  publicId: string;
  studentReferenceId: string;
  serviceId: string;
  status: string;
  requestParameters: Record<string, unknown>;
  providerReferenceId?: string | null;
  financeInvoiceId?: string | null;
  financeInvoicePublicId?: string | null;
  fulfillmentMetadata?: Record<string, unknown> | null;
  dueAt?: string | null;
  createdAt: string;
  updatedAt: string;
  completedAt?: string | null;
  version: number;
}

export interface PublicScholarshipReferenceState {
  ownerId: string;
  state: 'MERGED' | 'TOMBSTONE' | 'RESTORED';
  ownerRevision: number;
  effectiveAt: string;
  replacement?: { ownerId: string; publicId: string; slug: string; displayName: string };
}
export interface StudentApplicationTrackerDto {
  cycleReferenceId?: string;
  ownerSnapshot?: Record<string, unknown> | null;
  id: string;
  studentReferenceId: string;
  scholarshipId: string;
  scholarshipSlug?: string | null;
  stage: string;
  notes?: string | null;
  deadlineAt?: string | null;
  status: 'ACTIVE' | 'ARCHIVED';
  version: number;
  createdAt: string;
  updatedAt: string;
  archivedAt?: string | null;
  checklist: Array<{
    id: string;
    trackerId: string;
    label: string;
    completed: boolean;
    position: number;
    completedAt?: string | null;
    createdAt: string;
    updatedAt: string;
  }>;
  owner?: {
    referenceState?: PublicScholarshipReferenceState;
    id: string;
    slug?: string | null;
    displayName: string;
    country?: string | null;
    deadlineAt?: string | null;
    lifecycleStatus?: string | null;
    available: boolean;
  } | null;
}

export interface StudentSavedCollectionDto {
  id: string;
  studentReferenceId: string;
  name: string;
  description?: string | null;
  type: string;
  color?: string | null;
  icon?: string | null;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface StudentCourseProgressDto {
  enrollmentId: string;
  courseId: string;
  courseSlug: string;
  courseName: string;
  status: string;
  progressPercentage: number;
  enrolledAt: string;
  lastAccessedAt?: string | null;
  completedAt?: string | null;
}

export interface StudentCertificateProjectionDto {
  verificationUrl?: string;
  id: string;
  publicId: string;
  serialNumber: string;
  verificationCode: string;
  status: string;
  courseDisplayName: string;
  achievementDisplayNames?: { ar?: string; en?: string } | null;
  recipientDisplayName?: string | null;
  recipientDisplayNames?: { ar?: string; en?: string } | null;
  grade?: string | null;
  score?: number | null;
  issuedAt: string;
  expiresAt?: string | null;
  certificatePdfAssetId?: string | null;
  previewImageAssetId?: string | null;
}

export interface StudentActivityDto {
  id: string;
  activityType?: string;
  eventType?: string;
  title: string;
  description?: string | null;
  entityType?: string | null;
  entityId?: string | null;
  entitySlug?: string | null;
  sourceDomain?: string;
  occurredAt: string;
}

export interface StudentNotificationProjectionDto {
  id: string;
  category: string;
  title: string;
  message: string;
  actionUrl?: string | null;
  readAt?: string | null;
  occurredAt: string;
}

export interface UnifiedThreadContextCardDto {
  cardKind:
    | 'SERVICE_REQUEST'
    | 'SERVICE_NOTICE'
    | 'CHAT_ATTACHMENT'
    | 'OFFICIAL_DELIVERY'
    | 'REVISION_REQUEST';
  serviceRequestId?: string | null;
  serviceRequestPublicId?: string | null;
  serviceTitle?: string | null;
  serviceStatus?: string | null;
  deliverableId?: string | null;
  attachmentId?: string | null;
  filename?: string | null;
  mimeType?: string | null;
  byteSize?: number | null;
}

export interface UnifiedThreadMessageDto {
  id: string;
  caseId: string;
  authorId: string;
  authorKind: 'STUDENT' | 'AGENT';
  visibility: 'PUBLIC' | 'INTERNAL';
  body: string;
  createdAt: string;
  contextCard?: UnifiedThreadContextCardDto | null;
}

export interface UnifiedThreadAttachmentDto {
  id: string;
  caseId: string;
  uploaderKind: 'STUDENT' | 'AGENT';
  filename: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

export interface UnifiedStudentThreadDto {
  studentId: string;
  studentDisplayName: string | null;
  studentEmail?: string | null;
  permanentCaseId: string;
  permanentCasePublicId: string;
  studentUnreadCount: number;
  staffUnreadCount: number;
  lastStudentReadAt: string | null;
  lastStaffReadAt: string | null;
  messages: UnifiedThreadMessageDto[];
  linkedRequests: Array<{
    id: string;
    publicId: string;
    serviceId: string;
    serviceTitle: string;
    status: string;
    updatedAt: string;
  }>;
}

export interface StudentServiceDeliverableDto {
  id: string;
  requestId: string;
  attachmentId: string;
  artifactType: string;
  version: number;
  filename: string;
  mimeType: string;
  byteSize: number;
  deliveryMode: 'CHAT_ONLY' | 'OFFICIAL_DELIVERY_ONLY' | 'OFFICIAL_DELIVERY_AND_CHAT';
  notes: string | null;
  deliveredBy: string;
  deliveredAt: string;
  receiptConfirmedAt: string | null;
  revisionRequestedAt: string | null;
  revisionReason: string | null;
  messageId: string | null;
  approvalStatus?: string | null;
  sessionDetails?: Record<string, unknown> | null;
  linkedDocumentId?: string | null;
}

export interface StudentQuickActionDto {
  id: string;
  label: string;
  description: string;
  href: string;
  priority: number;
  kind: string;
}

export interface StudentRecentlyViewedDto {
  id: string;
  entityType: string;
  entityId: string;
  entitySlug?: string | null;
  viewedAt: string;
}

export interface StudentWorkspaceSnapshotDto {
  id: string;
  label?: string | null;
  workspaceVersion: number;
  createdAt: string;
}

export interface StudentWidgetDefinitionDto {
  key: string;
  labelAr: string;
  labelEn: string;
  defaultVisible: boolean;
  supportedDevices: string[];
}

export interface StudentDashboardSummaryDto {
  workspace: StudentWorkspaceDto;
  savedItems: StudentSavedItemDto[];
  collections: StudentSavedCollectionDto[];
  timeline: StudentActivityDto[];
  recentActivity: StudentActivityDto[];
  courseEnrollments: StudentCourseProgressDto[];
  certificates: StudentCertificateProjectionDto[];
  notifications: StudentNotificationProjectionDto[];
  quickActions: StudentQuickActionDto[];
  recentlyViewed: StudentRecentlyViewedDto[];
  widgetRegistry: StudentWidgetDefinitionDto[];
  statistics: {
    savedItems: number;
    activeCourses: number;
    completedCourses: number;
    averageCourseProgress: number;
    certificates: number;
    unreadNotifications: number;
  };
  certificateCount: number;
  activeCourseEnrollmentCount: number;
  completedCourseEnrollmentCount: number;
  capabilityStatus: Record<string, 'AVAILABLE' | 'DEGRADED' | 'NOT_CONFIGURED'>;
  partialFailures: string[];
}

export interface MoneyAmountDto {
  amountMinorUnits: string;
  currencyCode: string;
  scale: number;
}

export interface StudentFinanceInvoiceDto {
  id: string;
  publicId: string;
  invoiceNumber: string;
  originDomain: string;
  originReferenceId: string;
  studentReferenceId?: string | null;
  payerReferenceId?: string | null;
  status: string;
  totalAmount: MoneyAmountDto;
  amountDue: MoneyAmountDto;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: MoneyAmountDto;
    totalPrice: MoneyAmountDto;
  }>;
  dueDate?: string | null;
  issuedAt?: string | null;
  paidAt?: string | null;
  updatedAt: string;
}

export interface StudentFinancePaymentDto {
  id: string;
  publicId: string;
  invoiceId: string;
  amount: MoneyAmountDto;
  status: string;
  paymentMethod: string;
  gatewayProvider?: string | null;
  gatewayReference?: string | null;
  capturedAt?: string | null;
  createdAt: string;
}

export interface CmsLocalizedPayloadDto {
  id: string;
  contentId: string;
  locale: string;
  localizedSlug: string;
  title: string;
  summary?: string | null;
  body: string;
  readingTimeMinutes?: number | null;
  seoMetadata?: Record<string, unknown> | null;
  metadata?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string;
}

export interface PublicCmsContentDto {
  publicId: string;
  contentId: string;
  siteIdentifier: string;
  locale: string;
  slug: string;
  canonicalUrl: string;
  contentType: string;
  title: string;
  summary?: string | null;
  body: string;
  categorySlug?: string | null;
  featuredAssetId?: string | null;
  attachmentAssetIds: string[];
  tags: Array<{ normalizedValue: string; label: string }>;
  publishedAt: string;
  versionNumber: number;
  availableLocales: Array<{ locale: string; slug: string }>;
  localizedPayload?: CmsLocalizedPayloadDto | null;
  seoMetadata: {
    title: string;
    description: string;
    canonicalUrl?: string | null;
    keywords: string[];
    noIndex: boolean;
    noFollow: boolean;
    openGraphAssetId?: string | null;
  };
}

export interface PublicStudentToolDto {
  id?: string;
  toolKey: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  category: string;
  executionType: string;
  visibility: string;
  implementationStatus: string;
  lifecycle: string;
  availability: {
    publicEnabled: boolean;
    anonymousEnabled: boolean;
    authenticatedEnabled: boolean;
    adminOnly: boolean;
    maintenanceMode: boolean;
    allowedLocales?: string[];
    allowedRegions?: string[];
  };
  featureFlags: {
    globallyEnabled: boolean;
    anonymousEnabled: boolean;
    authenticatedEnabled: boolean;
    maintenanceMode: boolean;
  };
  estimatedMinutes: number;
  inputSchema?: {
    fields?: Array<{
      key: string;
      labelAr: string;
      labelEn?: string;
      required: boolean;
      type: string;
    }>;
  };
  outputSchema?: {
    fields?: Array<{
      key: string;
      labelAr: string;
      labelEn?: string;
      required: boolean;
      type: string;
    }>;
  };
  dependencies?: Array<{
    phase: string;
    required: boolean;
    description: string;
    capabilityKey?: string | null;
  }>;
  currentVersion: { semanticVersion: string };
  launchOrder: number;
}

export interface StudentToolExecutionResponseDto {
  toolKey: string;
  executionId: string;
  toolVersion: string;
  status: string;
  result?: unknown;
  warnings?: string[];
  resultExpiresAt?: string | null;
}

export interface PublicServiceCatalogItemDto {
  approvedPrice?: { amountMinorUnits: string; currencyCode: string; scale: number } | null;
  cancellationPolicyCode?: string;
  fulfillmentPolicy?: 'FREE' | 'CHARGEABLE' | 'QUOTE_REQUIRED';
  inputSchema?: Array<{
    key: string;
    type: 'TEXT' | 'NUMBER' | 'BOOLEAN' | 'ASSET';
    required: boolean;
  }>;
  localizedContent?: Record<string, { displayName: string; serviceDescription: string }> | null;
  publicId: string;
  slug: string;
  displayName: string;
  serviceCategory: string;
  fulfillmentType: string;
  serviceDescription: string;
  serviceAvailabilityStatus: string;
  requiredInputsOrDocuments: string[];
  deliveryMode: string;
  responsibleServiceOwnerType: string;
  providerName?: string | null;
  estimatedDeliveryTime?: string | null;
  appointmentRequired?: boolean | null;
  supportedCountryReferenceIds?: string[] | null;
  supportedLanguageReferenceIds?: string[] | null;
  supportedCountries?: string[] | null;
  supportedLanguages?: string[] | null;
  servicePrerequisites?: string[] | null;
  deliveryArtifactTypes?: string[] | null;
  pricingReferenceId?: string | null;
  thumbnailAssetId?: string | null;
  publicDisplayMetadata?: Record<string, unknown> | null;
}

export interface PublicInternationalTestVariantDto {
  id: string;
  variantName: string;
  deliveryMode: string;
  isActive: boolean;
  specificOfficialUrl?: string;
  administrativeNotes?: string;
}

export interface PublicInternationalTestSectionDto {
  id: string;
  sectionName: string;
  sectionType: string;
  durationMinutes?: number;
  order: number;
  questionTypes?: string[];
  scoreMinimum?: number;
  scoreMaximum?: number;
}

export interface PublicInternationalTestScoreScaleDto {
  id: string;
  overallMinimum: number;
  overallMaximum: number;
  scoreIncrement?: number;
  bandsOrLevels?: string[];
  passFailRules?: string;
  cefrEquivalency?: string;
  crossTestEquivalency?: string;
  resultValidityDurationMonths?: number;
  resultDeliveryTimeDays?: number;
  scoreReportingUrl?: string;
}

export interface PublicInternationalTestFeeMetadataDto {
  id: string;
  feeType: string;
  amount: number;
  currencyCode: string;
  hasRegionalVariation: boolean;
  validityWindowNotes?: string;
}

export interface PublicInternationalTestOfficialLinkDto {
  id: string;
  linkType: string;
  url: string;
  description?: string;
}

export interface PublicInternationalTestReferenceRelationshipDto {
  id?: string;
  canonicalReferenceId: string;
  referenceCode?: string;
  relationshipType: string;
  notes?: string;
}

export interface PublicInternationalTestAvailabilityDto {
  id: string;
  availableCountryIds: string[];
  availableCityIds?: string[];
  onlineAvailabilityRegions?: string[];
  testingWindowsNotes?: string;
}

export interface PublicInternationalTestPreparationMaterialDto {
  id: string;
  materialType: string;
  url?: string;
  assetId?: string;
  title: string;
  description?: string;
}

export interface PublicInternationalTestDto {
  id: string;
  publicId?: string;
  slug: string;
  canonicalName: string;
  description?: string | null;
  displayName: string;
  localizedNameAr?: string;
  localizedNameEn?: string;
  abbreviation?: string;
  testCode?: string;
  testCategory: string;
  providerName: string;

  status: string;
  isPubliclyVisible?: boolean;
  completenessStatus?: string;

  variants?: PublicInternationalTestVariantDto[];
  scoreScale?: PublicInternationalTestScoreScaleDto;
  sections?: PublicInternationalTestSectionDto[];
  fees?: PublicInternationalTestFeeMetadataDto[];

  registrationRequirements?: string;
  identificationRequirements?: string;
  retakePolicy?: string;
  cancellationReschedulingNotes?: string;
  accessibilityNotes?: string;

  availability?: PublicInternationalTestAvailabilityDto;
  countryRelationships?: PublicInternationalTestReferenceRelationshipDto[];
  languageRelationships?: PublicInternationalTestReferenceRelationshipDto[];
  officialLinks?: PublicInternationalTestOfficialLinkDto[];
  preparationMaterials?: PublicInternationalTestPreparationMaterialDto[];
  contentSections?: Array<{ sectionKey: string; number: number; title: string; content: string }>;

  [key: string]: unknown;
}

export interface PublicCareerEmployerDto {
  id: string;
  publicId: string;
  slug: string;
  displayName: string;
  employerType: string;
  industry?: string | null;
  countryReferenceId?: string | null;
  cityReferenceId?: string | null;
  country?: string | null;
  city?: string | null;
  websiteUrl?: string | null;
  description?: string | null;
}

export interface PublicCareerJobDto {
  id: string;
  publicId: string;
  slug: string;
  title: string;
  opportunityType: string;
  employmentType: string;
  jobCategory: string;
  description: string;
  countryReferenceId: string;
  cityReferenceId?: string | null;
  country?: string | null;
  city?: string | null;
  employerId: string;
  employer?: PublicCareerEmployerDto;
  applicationDeadline?: string | null;
  externalPostingUrl?: string | null;
  salaryRange?: Record<string, unknown> | null;
  requiredSkills?: string[] | null;
  educationRequirement?: string | null;
  languageRequirements?: string[] | null;
  remoteOption: boolean;
  metadata?: Record<string, unknown> | null;
  updatedAt: string;
}

export interface StablePublicGraphIdentity {
  labelLocale?: string;
  localeFallback?: boolean;
  ownerId: string;
  publicId?: string;
  slug?: string;
  canonicalCode?: string;
  displayName: string;
}

export interface PublicEditorialGraphIdentity {
  contentId: string;
  publicId: string;
  slug: string;
  contentType: string;
  title: string;
  summary?: string | null;
  locale: string;
  publishedAt: string;
}

export interface PublicGraphReadScope {
  capturedAt: string;
  consistency: 'LIVE_OWNER_READS';
  collections: Record<
    string,
    {
      state: 'AVAILABLE' | 'UNAVAILABLE' | 'NOT_INTEGRATED';
      scope?: 'OWNER_QUERY' | 'PROGRAM_PAGE_SAMPLE';
      total?: number | null;
      hasMore?: boolean;
      nextCursor?: string | null;
    }
  >;
}

export interface PublicMajorGraphDto {
  readScope?: PublicGraphReadScope;
  subject: StablePublicGraphIdentity;
  relationships: {
    universities: PaginatedResult<
      StablePublicGraphIdentity & {
        matchingPrograms?: Array<{
          ownerId: string;
          displayName?: string;
          labelLocale?: string;
          localeFallback?: boolean;
          sourceProgramName: string;
          degreeLevelId?: string | null;
          majorOwnerId: string;
        }>;
      }
    >;
    scholarships: PaginatedResult<StablePublicGraphIdentity>;
    courses: PaginatedResult<
      StablePublicGraphIdentity & {
        directCourseUrl: string;
        providerName?: string | null;
        category?: string | null;
      }
    >;
    editorialContent: PublicEditorialGraphIdentity[];
  };
}

export interface PublicUniversityGraphDto {
  readScope?: PublicGraphReadScope;
  subject: StablePublicGraphIdentity;
  countryOwnerId?: string | null;
  relationships: {
    majors: StablePublicGraphIdentity[];
    academicPrograms: Array<{
      ownerId: string;
      displayName?: string;
      labelLocale?: string;
      localeFallback?: boolean;
      sourceProgramName: string;
      degreeLevelId?: string | null;
      majorOwnerId: string;
    }>;
    scholarships: PaginatedResult<StablePublicGraphIdentity>;
    editorialContent: PublicEditorialGraphIdentity[];
  };
}

export interface PublicScholarshipGraphDto {
  readScope?: PublicGraphReadScope;
  subject: StablePublicGraphIdentity;
  countryOwnerId?: string | null;
  relationships: {
    universities: StablePublicGraphIdentity[];
    academicPrograms: Array<{
      ownerId: string;
      universityOwnerId: string;
      universityPublicId: string;
      universitySlug: string;
      universityDisplayName: string;
      sourceProgramName: string;
      degreeLevelId?: string | null;
      majorOwnerId?: string | null;
      majorMappingState: string;
      status: string;
    }>;
    majors: StablePublicGraphIdentity[];
    editorialContent: PublicEditorialGraphIdentity[];
  };
}

export interface PublicCountryGraphDto {
  readScope?: PublicGraphReadScope;
  subject: StablePublicGraphIdentity & { canonicalCode: string };
  relationships: {
    universities: PaginatedResult<StablePublicGraphIdentity>;
    academicPrograms: Array<{
      ownerId: string;
      universityOwnerId: string;
      universityPublicId: string;
      universitySlug: string;
      universityDisplayName: string;
      sourceProgramName: string;
      degreeLevelId?: string | null;
      majorOwnerId?: string | null;
      majorMappingState: string;
      status: string;
    }>;
    majors: StablePublicGraphIdentity[];
    scholarships: PaginatedResult<StablePublicGraphIdentity>;
    internationalTests: PaginatedResult<
      StablePublicGraphIdentity & { providerName: string; status: string }
    >;
    services: PaginatedResult<
      StablePublicGraphIdentity & { serviceCategory: string; deliveryMode: string }
    >;
    careerJobs: PaginatedResult<
      StablePublicGraphIdentity & { opportunityType: string; employmentType: string }
    >;
    providerHeadquartersCourses: PaginatedResult<
      StablePublicGraphIdentity & {
        directCourseUrl: string;
        providerName?: string | null;
        category?: string | null;
      }
    >;
    editorialContent: PublicEditorialGraphIdentity[];
  };
}

export interface CareerFilters {
  search?: string;
  remoteOption?: boolean;
  country?: string;
  locale?: 'ar' | 'en';
  opportunityType?: string;
  employmentType?: string;
  jobCategory?: string;
  countryReferenceId?: string;
  cityReferenceId?: string;
  employerId?: string;
  cursor?: string;
  page?: number;
  limit?: number;
  summary?: boolean;
}

export interface PaginatedResult<T> {
  facets?: Record<string, number>;
  data: T[];
  total: number;
  page?: number;
  pageSize?: number;
  totalPages?: number;
  hasMore: boolean;
  nextCursor: string | null;
}

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

const csrfManager = CsrfClientManager.getInstance(API_BASE_URL);

function ensureCanonicalMutationHeaders(init?: RequestInit): RequestInit | undefined {
  if (!init) return init;
  const method = (init.method || 'GET').toUpperCase();
  if (!['POST', 'PUT', 'PATCH'].includes(method)) return init;
  const headers = new Headers(init.headers);
  if (!headers.has('Idempotency-Key')) headers.set('Idempotency-Key', crypto.randomUUID());
  if (!headers.has('X-Correlation-ID')) headers.set('X-Correlation-ID', crypto.randomUUID());
  return { ...init, headers };
}

type RefreshOutcome = 'SUCCESS' | 'UNAUTHENTICATED' | 'TRANSIENT';

const AUTH_SYNC_CHANNEL_NAME = 'manaratak_auth_sync';
const AUTH_REFRESH_LOCK_NAME = 'manaratak:auth:refresh';

let isRefreshing = false;
let refreshSubscribers: ((outcome: RefreshOutcome) => void)[] = [];
let activeWebRefreshPromise: Promise<RefreshOutcome> | null = null;
let webRefreshFailedPermanently = false;
let lastRefreshSucceededAt = 0;

export function __resetWebAuthRefreshStateForTests(): void {
  isRefreshing = false;
  refreshSubscribers = [];
  activeWebRefreshPromise = null;
  webRefreshFailedPermanently = false;
  lastRefreshSucceededAt = 0;
}

type AuthSyncSignal =
  | { type: 'REFRESH_SUCCEEDED'; at: number }
  | { type: 'LOGIN'; at: number }
  | { type: 'LOGOUT'; at: number };

let authSyncChannel: BroadcastChannel | null = null;
function getAuthSyncChannel(): BroadcastChannel | null {
  if (typeof window === 'undefined' || typeof BroadcastChannel === 'undefined') return null;
  if (!authSyncChannel) {
    try {
      authSyncChannel = new BroadcastChannel(AUTH_SYNC_CHANNEL_NAME);
      authSyncChannel.onmessage = (event: MessageEvent<AuthSyncSignal>) => {
        const msg = event?.data;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'REFRESH_SUCCEEDED' || msg.type === 'LOGIN') {
          if (typeof msg.at === 'number' && msg.at > lastRefreshSucceededAt) {
            lastRefreshSucceededAt = msg.at;
          }
          webRefreshFailedPermanently = false;
          csrfManager.clearToken();
        } else if (msg.type === 'LOGOUT') {
          csrfManager.clearToken();
          webRefreshFailedPermanently = false;
          lastRefreshSucceededAt = 0;
          try {
            window.dispatchEvent(
              new CustomEvent('manaratak-student-preferences', { detail: { clearProfile: true } }),
            );
          } catch {
            // Ignore in headless/non-DOM environments
          }
        }
      };
    } catch {
      authSyncChannel = null;
    }
  }
  return authSyncChannel;
}

function broadcastAuthSync(signal: AuthSyncSignal): void {
  try {
    getAuthSyncChannel()?.postMessage(signal);
  } catch {
    // BroadcastChannel may be unavailable in private/sandboxed contexts
  }
}

async function withCrossTabRefreshLock<T>(work: () => Promise<T>): Promise<T> {
  const navLocks =
    typeof navigator !== 'undefined' && navigator && 'locks' in navigator
      ? (navigator as Navigator & { locks?: { request?: <R>(name: string, cb: () => Promise<R>) => Promise<R> } }).locks
      : undefined;
  if (navLocks && typeof navLocks.request === 'function') {
    try {
      return await navLocks.request(AUTH_REFRESH_LOCK_NAME, work);
    } catch {
      return await work();
    }
  }
  return await work();
}

export function isAuthFailureError(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const err = error as { status?: unknown; isAuthFailure?: unknown; code?: unknown };
  if (err.isAuthFailure === true) return true;
  if (err.status === 401) return true;
  if (err.code === 'UNAUTHORIZED' || err.code === 'SESSION_NOT_ACTIVE' || err.code === 'INVALID_TOKEN') {
    return true;
  }
  return false;
}

export function isTransientNetworkOrServerError(error: unknown): boolean {
  if (!error) return false;
  if (error instanceof TypeError) return true;
  if (typeof error === 'object') {
    const err = error as { status?: unknown; isTransient?: unknown; code?: unknown; name?: unknown; message?: unknown };
    if (err.isTransient === true) return true;
    if (typeof err.status === 'number' && (err.status === 0 || err.status === 408 || err.status === 429 || err.status >= 500)) {
      return true;
    }
    if (err.code === 'AUTH_UNAVAILABLE' || err.code === 'AUTH_TRANSIENT_UNAVAILABLE') return true;
    if (err.name === 'AbortError') return true;
    if (typeof err.message === 'string' && /Failed to fetch|NetworkError|Load failed|network/i.test(err.message)) {
      return true;
    }
  }
  return false;
}

function subscribeTokenRefresh(cb: (outcome: RefreshOutcome) => void) {
  refreshSubscribers.push(cb);
}

function onRefreshed(outcome: RefreshOutcome) {
  refreshSubscribers.forEach((cb) => cb(outcome));
  refreshSubscribers = [];
}

function createTransientAuthResponse(): Response {
  return new Response(
    JSON.stringify({
      error: {
        code: 'AUTH_TRANSIENT_UNAVAILABLE',
        message: 'تعذر الاتصال مؤقتاً بالخادم، جلستك ما زالت محفوظة.',
      },
    }),
    {
      status: 503,
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
    },
  );
}

const PUBLIC_GET_CACHE_TTL_MS = 5 * 60 * 1000;
const PUBLIC_GET_CACHE_MAX_ENTRIES = 350;
const publicGetResponseCache = new Map<string, { body: string; contentType: string; expiresAt: number }>();
const publicGetInFlight = new Map<string, Promise<{ status: number; body: string; contentType: string }>>();

export function clearPublicApiResponseCache(): void {
  publicGetResponseCache.clear();
}

export async function apiFetch(
  input: string | URL | Request,
  init?: RequestInit,
): Promise<Response> {
  const urlStr = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
  const method = (init?.method || 'GET').toUpperCase();
  const isCacheablePublicGet =
    method === 'GET' &&
    urlStr.includes('/public/') &&
    !urlStr.endsWith('/reference') &&
    !init?.headers;

  if (isCacheablePublicGet) {
    const now = Date.now();
    const cached = publicGetResponseCache.get(urlStr);
    if (cached && cached.expiresAt > now) {
      publicGetResponseCache.delete(urlStr);
      publicGetResponseCache.set(urlStr, cached);
      return new Response(cached.body, {
        status: 200,
        headers: { 'Content-Type': cached.contentType },
      });
    }

    const existingFlight = publicGetInFlight.get(urlStr);
    if (existingFlight) {
      const shared = await existingFlight;
      return new Response(shared.body, {
        status: shared.status,
        headers: { 'Content-Type': shared.contentType },
      });
    }

    const flight = (async () => {
      const res = await csrfManager.fetchWithCsrf(input, ensureCanonicalMutationHeaders(init) || {});
      const body = await res.text();
      const contentType = res.headers.get('content-type') || 'application/json; charset=utf-8';
      if (res.status === 200 && body.length <= 4 * 1024 * 1024) {
        if (publicGetResponseCache.size >= PUBLIC_GET_CACHE_MAX_ENTRIES) {
          const oldest = publicGetResponseCache.keys().next().value;
          if (oldest) publicGetResponseCache.delete(oldest);
        }
        publicGetResponseCache.set(urlStr, {
          body,
          contentType,
          expiresAt: Date.now() + PUBLIC_GET_CACHE_TTL_MS,
        });
      }
      return { status: res.status, body, contentType };
    })();

    publicGetInFlight.set(urlStr, flight);
    try {
      const result = await flight;
      return new Response(result.body, {
        status: result.status,
        headers: { 'Content-Type': result.contentType },
      });
    } finally {
      publicGetInFlight.delete(urlStr);
    }
  }

  const isAuthRoute =
    urlStr.includes('/auth/login') ||
    urlStr.includes('/auth/refresh') ||
    urlStr.includes('/auth/logout') ||
    urlStr.includes('/auth/register') ||
    urlStr.includes('/auth/verify-email') ||
    urlStr.includes('/auth/resend-verification') ||
    urlStr.includes('/auth/forgot-password') ||
    urlStr.includes('/auth/reset-password') ||
    urlStr.includes('/auth/google');

  const isPublicUnauthenticatedAuthPost =
    method === 'POST' &&
    (urlStr.includes('/auth/login') ||
      urlStr.includes('/auth/register') ||
      urlStr.includes('/auth/verify-email') ||
      urlStr.includes('/auth/resend-verification') ||
      urlStr.includes('/auth/forgot-password') ||
      urlStr.includes('/auth/reset-password'));

  const modifiedInit = ensureCanonicalMutationHeaders(init) || {};
  const requestStartedAt = Date.now();
  const response = isPublicUnauthenticatedAuthPost
    ? await (typeof window !== 'undefined' && window.fetch ? window.fetch.bind(window) : fetch)(input, {
        ...modifiedInit,
        credentials: modifiedInit.credentials ?? 'include',
      })
    : await csrfManager.fetchWithCsrf(input, modifiedInit);

  if (response.status === 401 && !isAuthRoute) {
    getAuthSyncChannel();

    if (isRefreshing) {
      return new Promise<Response>((resolve) => {
        subscribeTokenRefresh((outcome) => {
          if (outcome === 'SUCCESS') {
            resolve(csrfManager.fetchWithCsrf(input, modifiedInit));
          } else if (outcome === 'TRANSIENT') {
            resolve(createTransientAuthResponse());
          } else {
            resolve(response);
          }
        });
      });
    }

    if (webRefreshFailedPermanently) {
      return response;
    }

    isRefreshing = true;

    if (!activeWebRefreshPromise) {
      activeWebRefreshPromise = withCrossTabRefreshLock<RefreshOutcome>(async () => {
        // Another tab rotated the shared HttpOnly cookie AFTER this request began — skip duplicate rotation and retry!
        if (lastRefreshSucceededAt > requestStartedAt) {
          csrfManager.clearToken();
          webRefreshFailedPermanently = false;
          return 'SUCCESS';
        }
        try {
          const refreshRes = await csrfManager.fetchWithCsrf(`${API_BASE_URL}/auth/refresh`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            credentials: 'include',
          });
          if (refreshRes.ok) {
            const payload = await refreshRes.json().catch(() => ({}));
            if (payload?.data?.authenticated === true) {
              try {
                window.localStorage?.removeItem('manaratak_refresh_token');
                window.sessionStorage?.removeItem('manaratak_refresh_token');
              } catch {}
              csrfManager.clearToken();
              webRefreshFailedPermanently = false;
              lastRefreshSucceededAt = Date.now();
              broadcastAuthSync({ type: 'REFRESH_SUCCEEDED', at: lastRefreshSucceededAt });
              return 'SUCCESS';
            }
            return 'TRANSIENT';
          }
          if (refreshRes.status === 401) {
            webRefreshFailedPermanently = true;
            return 'UNAUTHENTICATED';
          }
          // 5xx, 429, 408, or transient 403 race must NOT terminate the session.
          return 'TRANSIENT';
        } catch {
          // Network/offline error must NOT terminate the session.
          return 'TRANSIENT';
        }
      });
    }

    const refreshOutcome = await activeWebRefreshPromise;
    onRefreshed(refreshOutcome);
    isRefreshing = false;
    activeWebRefreshPromise = null;

    if (refreshOutcome === 'SUCCESS') {
      return csrfManager.fetchWithCsrf(input, modifiedInit);
    }
    if (refreshOutcome === 'TRANSIENT') {
      return createTransientAuthResponse();
    }
    return response;
  }

  return response;
}

const STUDENT_TOOLS_SESSION_STORAGE_KEY = 'manaratak_student_tools_session';
let studentToolsSessionToken: string | null = null;
const studentToolIntents = new Map<string, { digest: string; key: string }>();

async function studentToolFetch(
  input: string | URL | Request,
  init?: RequestInit,
): Promise<Response> {
  const headers = new Headers(init?.headers);
  if (studentToolsSessionToken) headers.set('x-student-tools-session', studentToolsSessionToken);
  try {
    const anonymousSession = sessionStorage.getItem(STUDENT_TOOLS_SESSION_STORAGE_KEY);
    if (anonymousSession) headers.set('x-student-tools-session', anonymousSession);
  } catch {
    // Storage may be unavailable in privacy-restricted contexts; server-side network limiting still applies.
  }
  const response = await apiFetch(input, { ...init, headers });
  const issued = response.headers.get('x-student-tools-session');
  if (issued) {
    studentToolsSessionToken = issued;
    try {
      sessionStorage.setItem(STUDENT_TOOLS_SESSION_STORAGE_KEY, issued);
    } catch {
      /* no-op */
    }
  }
  return response;
}

function getAdminHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  return {
    ...extraHeaders,
  };
}

function getStudentHeaders(extraHeaders: Record<string, string> = {}): Record<string, string> {
  return {
    ...extraHeaders,
  };
}

async function parseErrorMessage(res: Response, fallback: string): Promise<string> {
  try {
    const errorData = await res.json();
    if (typeof errorData === 'string') return errorData;
    if (errorData?.error) {
      if (typeof errorData.error === 'string') return errorData.error;
      if (typeof errorData.error.message === 'string') return errorData.error.message;
      if (typeof errorData.error.code === 'string') return errorData.error.code;
    }
    if (typeof errorData?.message === 'string') return errorData.message;
    if (typeof errorData?.code === 'string') return errorData.code;
    if (typeof errorData?.detail === 'string') return errorData.detail;
  } catch {
    // Ignore parse errors
  }
  return fallback;
}

async function studentCourseRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await apiFetch(`${API_BASE_URL}/student/courses${path}`, {
    ...init,
    headers: getStudentHeaders({
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers as Record<string, string> | undefined),
    }),
  });
  if (!response.ok) {
    if (response.status === 401) throw new Error('STUDENT_AUTHENTICATION_REQUIRED');
    throw new Error(
      await parseErrorMessage(response, `Student course request failed (${response.status})`),
    );
  }
  if (response.status === 204) return undefined as T;
  return response.json() as Promise<T>;
}

export type PublicGlobalSearchKind =
  | 'scholarships'
  | 'universities'
  | 'majors'
  | 'countries'
  | 'courses'
  | 'exams'
  | 'articles'
  | 'services'
  | 'tools'
  | 'jobs';
export interface PublicGlobalSearchItem {
  target: { entityNamespace: string; resourceKey: string };
  score: number;
  kind: PublicGlobalSearchKind;
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  originType?: string;
  contentType?: string;
  url: string;
}
export interface PublicGlobalSearchPage {
  items: PublicGlobalSearchItem[];
  hasMore: boolean;
  nextCursor: string | null;
  total?: number;
  allTotal?: number;
  page?: number;
  totalPages?: number;
  countsByKind?: Partial<Record<PublicGlobalSearchKind, number>>;
}

export class ApiClient {
  static async acceptStaffInvitation(input: {
    id: string;
    token: string;
    confirm: true;
  }): Promise<void> {
    const res = await apiFetch(API_BASE_URL + '/auth/staff-invitations/accept', {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
      cache: 'no-store',
    });
    if (!res.ok) throw Error('STAFF_INVITATION_DENIED');
  }

  static async mySupport<T>(
    path: string,
    options?: { method?: 'GET' | 'POST'; body?: unknown; key: string },
  ): Promise<T> {
    if (
      !/^\/(?:readiness|command-status|cases(?:\/[a-zA-Z0-9-]+(?:\/(?:messages(?:\/[a-zA-Z0-9-]+\/status)?|attachments(?:\/[a-zA-Z0-9-]+)?|close))?)?)(?:\?[^#]*)?$/.test(
        path,
      )
    )
      throw Error('SUPPORT_PATH_INVALID');
    const res = await apiFetch(`${API_BASE_URL}/student/support${path}`, {
      cache: 'no-store',
      headers: getStudentHeaders(
        options ? { 'Content-Type': 'application/json', 'Idempotency-Key': options.key } : {},
      ),
      ...(options
        ? {
            method: options.method ?? 'POST',
            ...(options.method === 'GET' ? {} : { body: JSON.stringify(options.body) }),
          }
        : {}),
    });
    if (!res.ok)
      throw Error('[' + res.status + '] ' + (await parseErrorMessage(res, 'SUPPORT_UNAVAILABLE')));
    return res.json();
  }

  static async uploadMySupportAttachment(
    caseId: string,
    file: File,
  ): Promise<{
    attachment: {
      id: string;
      caseId: string;
      uploaderKind: 'STUDENT' | 'AGENT';
      filename: string;
      mimeType: string;
      byteSize: number;
      createdAt: string;
    };
  }> {
    const key =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `att-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    const mimeType = file.type || 'application/octet-stream';
    const res = await apiFetch(
      `${API_BASE_URL}/student/support/cases/${encodeURIComponent(caseId)}/attachments?filename=${encodeURIComponent(file.name)}`,
      {
        method: 'POST',
        cache: 'no-store',
        headers: getStudentHeaders({
          'Content-Type': mimeType,
          'Idempotency-Key': key,
        }),
        body: file,
      },
    );
    if (!res.ok) {
      throw Error('[' + res.status + '] ' + (await parseErrorMessage(res, 'تعذر رفع المرفق')));
    }
    return res.json();
  }

  static async downloadMySupportAttachment(
    caseId: string,
    attachmentId: string,
    fallbackFilename = 'attachment',
  ): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/support/cases/${encodeURIComponent(caseId)}/attachments/${encodeURIComponent(attachmentId)}`,
      {
        method: 'GET',
        cache: 'no-store',
        headers: getStudentHeaders(),
      },
    );
    if (!res.ok) {
      throw Error('[' + res.status + '] ' + (await parseErrorMessage(res, 'تعذر تنزيل المرفق')));
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fallbackFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  static async getMyUnifiedThread(opts?: {
    limit?: number;
    requestId?: string;
    beforeCursor?: string;
  }): Promise<{ thread: UnifiedStudentThreadDto & { hasMoreOlder?: boolean; oldestCursor?: string | null }; attachments: UnifiedThreadAttachmentDto[] }> {
    const params = new URLSearchParams();
    if (opts?.limit) params.set('limit', String(opts.limit));
    if (opts?.requestId) params.set('requestId', opts.requestId);
    if (opts?.beforeCursor) params.set('beforeCursor', opts.beforeCursor);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch(`${API_BASE_URL}/student/support/thread${qs}`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) {
      throw Error('[' + res.status + '] ' + (await parseErrorMessage(res, 'تعذر تحميل المحادثة')));
    }
    return res.json();
  }

  static async attachSavedDocumentToUnifiedThread(input: {
    assetId: string;
    body?: string;
    serviceRequestId?: string | null;
    idempotencyKey?: string;
  }): Promise<{ permanentCaseId: string; deduplicated: boolean; message: UnifiedThreadMessageDto }> {
    const res = await apiFetch(`${API_BASE_URL}/student/support/thread/saved-documents`, {
      method: 'POST',
      headers: getStudentHeaders({
        'Content-Type': 'application/json',
        'Idempotency-Key': input.idempotencyKey ?? crypto.randomUUID(),
      }),
      body: JSON.stringify({
        assetId: input.assetId,
        body: input.body,
        serviceRequestId: input.serviceRequestId ?? null,
      }),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر إرفاق المستند المحفوظ في المحادثة'));
    }
    return res.json();
  }

  static async sendMyUnifiedThreadMessage(input: {
    body: string;
    contextCard?: UnifiedThreadContextCardDto | null;
    idempotencyKey?: string;
  }): Promise<{
    message: UnifiedThreadMessageDto;
    permanentCaseId: string;
    deduplicated: boolean;
  }> {
    const key =
      input.idempotencyKey ||
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `msg-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
    const res = await apiFetch(`${API_BASE_URL}/student/support/thread/messages`, {
      method: 'POST',
      cache: 'no-store',
      headers: getStudentHeaders({
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      }),
      body: JSON.stringify({
        body: input.body,
        ...(input.contextCard ? { contextCard: input.contextCard } : {}),
      }),
    });
    if (!res.ok) {
      throw Error('[' + res.status + '] ' + (await parseErrorMessage(res, 'تعذر إرسال الرسالة')));
    }
    return res.json();
  }

  static async markMyUnifiedThreadRead(): Promise<{
    ok: boolean;
    studentUnreadCount: number;
    staffUnreadCount: number;
  }> {
    const key =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `read-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    const res = await apiFetch(`${API_BASE_URL}/student/support/thread/read`, {
      method: 'POST',
      cache: 'no-store',
      headers: getStudentHeaders({
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      }),
      body: '{}',
    });
    if (!res.ok) {
      throw Error('[' + res.status + '] ' + (await parseErrorMessage(res, 'تعذر تحديث حالة القراءة')));
    }
    return res.json();
  }

  static async uploadMyUnifiedThreadAttachment(
    file: File,
    opts?: {
      sendMessage?: boolean;
      caption?: string;
      serviceRequestId?: string;
      idempotencyKey?: string;
    },
  ): Promise<{
    attachment: UnifiedThreadAttachmentDto;
    message?: UnifiedThreadMessageDto | null;
  }> {
    const key =
      opts?.idempotencyKey ||
      (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `att-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`);
    const params = new URLSearchParams({ filename: file.name });
    if (opts?.sendMessage) params.set('sendMessage', 'true');
    if (opts?.caption) params.set('caption', opts.caption);
    if (opts?.serviceRequestId) params.set('serviceRequestId', opts.serviceRequestId);
    const res = await apiFetch(
      `${API_BASE_URL}/student/support/thread/attachments?${params.toString()}`,
      {
        method: 'POST',
        cache: 'no-store',
        headers: getStudentHeaders({
          'Content-Type': file.type || 'application/octet-stream',
          'Idempotency-Key': key,
        }),
        body: file,
      },
    );
    if (!res.ok) {
      throw Error('[' + res.status + '] ' + (await parseErrorMessage(res, 'تعذر رفع المرفق')));
    }
    return res.json();
  }

  static async downloadMyUnifiedThreadAttachment(
    attachmentId: string,
    fallbackFilename = 'attachment',
  ): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/support/thread/attachments/${encodeURIComponent(attachmentId)}`,
      {
        method: 'GET',
        cache: 'no-store',
        headers: getStudentHeaders(),
      },
    );
    if (!res.ok) {
      throw Error('[' + res.status + '] ' + (await parseErrorMessage(res, 'تعذر تنزيل المرفق')));
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fallbackFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  static async getUniversityProgramPage<T>(params: URLSearchParams): Promise<T> {
    const response = await apiFetch(`${API_BASE_URL}/public/university-programs?${params}`, {
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('UNIVERSITY_PROGRAM_DISCOVERY_UNAVAILABLE');
    return response.json();
  }

  static async getPublicProgramFacetChoices(input: {
    locale: 'ar' | 'en';
    facet: 'DEGREE' | 'MAJOR' | 'LANGUAGE';
    query?: string;
    cursor?: string;
    signal?: AbortSignal;
  }): Promise<{
    items: Array<{ id: string; label: string }>;
    total: number;
    nextCursor: string | null;
  }> {
    const params = new URLSearchParams({ locale: input.locale, facet: input.facet, limit: '25' });
    if (input.query) params.set('facetSearch', input.query);
    if (input.cursor) params.set('facetCursor', input.cursor);
    const response = await apiFetch(`${API_BASE_URL}/public/academic-program-explorer?${params}`, {
      signal: input.signal,
      cache: 'no-store',
    });
    if (!response.ok) throw new Error('PUBLIC_DEGREE_CHOICES_UNAVAILABLE');
    return (await response.json()).data;
  }

  static async searchPublicCatalog(input: {
    q: string;
    locale?: 'ar' | 'en';
    limit?: number;
    page?: number;
    cursor?: string;
    kinds?: PublicGlobalSearchKind[];
    signal?: AbortSignal;
  }): Promise<PublicGlobalSearchPage> {
    const params = new URLSearchParams({
      q: input.q,
      locale: input.locale ?? currentPublicLocale(),
      limit: String(input.limit ?? 20),
    });
    if (input.page && input.page >= 1) params.set('page', String(input.page));
    if (input.cursor) params.set('cursor', input.cursor);
    if (input.kinds?.length) params.set('kinds', input.kinds.join(','));
    const res = await apiFetch(`${API_BASE_URL}/search/public?${params.toString()}`, {
      signal: input.signal,
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تنفيذ البحث العام'));
    return res.json();
  }

  static async getStudyDestinations(
    filters: {
      q?: string;
      region?: string;
      countryReferenceId?: string;
      isFeatured?: boolean;
      page?: number;
      pageSize?: number;
      summary?: boolean;
    } = {},
  ): Promise<PaginatedResult<PublicStudyDestinationDto>> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null) params.set(key, String(value));
    });
    const res = await apiFetch(`${API_BASE_URL}/study-destinations?${params.toString()}`);
    if (!res.ok)
      throw new Error(await parseErrorMessage(res, 'Failed to fetch study destinations'));
    return res.json();
  }

  static async getStudyDestinationBySlug(slug: string): Promise<PublicStudyDestinationDto> {
    const res = await apiFetch(`${API_BASE_URL}/study-destinations/${encodeURIComponent(slug)}`);
    if (!res.ok) {
      if (res.status === 404) throw new Error('Study destination not found');
      throw new Error(await parseErrorMessage(res, 'Failed to fetch study destination'));
    }
    return res.json();
  }

  static async getReferenceCountries(
    filters: ReferenceCountryFilters = {},
    signal?: AbortSignal,
  ): Promise<ReferenceCountryDto[]> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, String(value));
      }
    });

    const res = await apiFetch(`${API_BASE_URL}/reference-data/countries?${params.toString()}`, {
      signal,
    });
    if (!res.ok) {
      const msg = await parseErrorMessage(res, 'Failed to fetch countries');
      throw new Error(msg);
    }
    const payload = await res.json();
    return payload.data || [];
  }

  static async getReferenceCountry(iso2Code: string): Promise<ReferenceCountryDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/reference-data/countries/${encodeURIComponent(iso2Code)}`,
    );
    if (!res.ok) {
      if (res.status === 404) throw new Error('Country not found');
      const msg = await parseErrorMessage(res, 'Failed to fetch country');
      throw new Error(msg);
    }
    return res.json();
  }

  static async listReferenceCities(
    filters: { countryIso2Code?: string; q?: string; region?: string } = {},
  ): Promise<ReferenceCityDto[]> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
    });
    const res = await apiFetch(`${API_BASE_URL}/reference-data/cities?${params.toString()}`);
    if (!res.ok) {
      const msg = await parseErrorMessage(res, 'Failed to fetch cities');
      throw new Error(msg);
    }
    const payload = await res.json();
    return payload.data || [];
  }

  static async search(request: PublicSearchRequest): Promise<PublicSearchResponseDto> {
    const res = await apiFetch(`${API_BASE_URL}/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        scope: request.scope,
        criteria: {
          query: request.query,
          filters: [],
          logicalOperator: 'AND',
        },
        pagination: {
          page: request.page ?? 1,
          limit: request.limit ?? 10,
        },
      }),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to execute search',
      );
    }
    return res.json();
  }

  static async getScholarships(
    filters: ScholarshipFilters,
    locale: 'ar' | 'en' = currentPublicLocale(),
    signal?: AbortSignal,
  ): Promise<PaginatedResult<PublicScholarshipDto>> {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });

    params.set('locale', locale);
    const res = await apiFetch(`${API_BASE_URL}/public/scholarships?${params.toString()}`, {
      signal,
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch scholarships',
      );
    }
    return res.json();
  }

  static async getScholarshipFacets(signal?: AbortSignal): Promise<PublicScholarshipFacetsDto> {
    const res = await apiFetch(`${API_BASE_URL}/public/scholarships/facets`, { signal });
    if (!res.ok) {
      throw new Error('Failed to fetch scholarship facets');
    }
    return res.json();
  }

  static async getScholarshipBySlug(
    slug: string,
    locale: 'ar' | 'en' = currentPublicLocale(),
  ): Promise<PublicScholarshipDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/scholarships/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`,
    );
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('Scholarship not found');
      }
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch scholarship',
      );
    }
    return res.json();
  }

  static async getUniversities(
    filters: UniversityFilters,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<PublicUniversityDto>> {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });

    params.set('locale', filters.locale ?? currentPublicLocale());
    const res = await apiFetch(`${API_BASE_URL}/public/universities?${params.toString()}`, {
      signal,
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch universities',
      );
    }
    return res.json();
  }

  static async getUniversityFacets(signal?: AbortSignal): Promise<PublicUniversityFacetsDto> {
    const res = await apiFetch(`${API_BASE_URL}/public/universities/facets`, { signal });
    if (!res.ok) {
      throw new Error('Failed to fetch university facets');
    }
    return res.json();
  }

  static async getUniversityBySlug(
    slug: string,
    locale: 'ar' | 'en' = currentPublicLocale(),
  ): Promise<PublicUniversityDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/universities/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`,
    );
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('University not found');
      }
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch university',
      );
    }
    return res.json();
  }

  static async getMajorFacets(
    filters: { degreeLevel?: string; locale?: 'ar' | 'en' } = {},
    signal?: AbortSignal,
  ): Promise<{
    academicFields: Array<{ value: string; count: number }>;
    degreeLevels: Array<{ code: string; count: number }>;
    total: number;
  }> {
    const params = new URLSearchParams();
    if (filters.degreeLevel) params.set('degreeLevel', filters.degreeLevel);
    params.set('locale', filters.locale ?? currentPublicLocale());
    const res = await apiFetch(`${API_BASE_URL}/public/majors/facets?${params.toString()}`, {
      signal,
    });
    if (!res.ok) {
      throw new Error('Failed to fetch major facets');
    }
    return res.json();
  }

  static async getMajors(
    filters: MajorFilters,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<PublicMajorDto>> {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });

    params.set('locale', filters.locale ?? currentPublicLocale());
    const res = await apiFetch(`${API_BASE_URL}/public/majors?${params.toString()}`, { signal });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch majors',
      );
    }
    return res.json();
  }

  static async getMajorBySlug(
    slug: string,
    locale: 'ar' | 'en' = currentPublicLocale(),
    degreeLevel?: string,
  ): Promise<PublicMajorDto> {
    const normalizedLevel = (() => {
      const raw = degreeLevel?.trim();
      if (!raw) return undefined;
      const lower = raw.toLowerCase();
      if (['bachelor', 'master', 'doctorate', 'fellowship'].includes(lower)) return lower;
      if (raw.includes('بكالوريوس')) return 'bachelor';
      if (raw.includes('ماجستير')) return 'master';
      if (raw.includes('دكتوراه')) return 'doctorate';
      if (raw.includes('زمالة')) return 'fellowship';
      return lower;
    })();
    const res = await apiFetch(
      `${API_BASE_URL}/public/majors/${encodeURIComponent(slug)}${normalizedLevel ? `/${encodeURIComponent(normalizedLevel)}` : ''}?locale=${encodeURIComponent(locale)}`,
    );
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('Major not found');
      }
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch major',
      );
    }
    return res.json();
  }

  static getCourseLaunchUrl(slug:string){return `${API_BASE_URL}/public/courses/${encodeURIComponent(slug)}/launch`;}

  static async getCourseFacets(
    filters: Pick<CourseFilters, 'originType' | 'accessType' | 'taxonomyNodeId'> = {},
    locale: 'ar' | 'en' = currentPublicLocale(),
    signal?: AbortSignal,
  ): Promise<PublicCourseFacetsDto> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });
    params.set('locale', locale);
    const res = await apiFetch(`${API_BASE_URL}/public/courses/facets?${params.toString()}`, { signal });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch course facets',
      );
    }
    return res.json();
  }

  static async getCourses(
    filters: CourseFilters,
    locale: 'ar' | 'en' = currentPublicLocale(),
    signal?: AbortSignal,
  ): Promise<PaginatedResult<PublicCourseDto>> {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });

    params.set('locale', locale);
    const res = await apiFetch(`${API_BASE_URL}/public/courses?${params.toString()}`, { signal });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch courses',
      );
    }
    return res.json();
  }

  static async getCourseBySlug(
    slug: string,
    locale: 'ar' | 'en' = currentPublicLocale(),
  ): Promise<PublicCourseDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/courses/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`,
    );
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('Course not found');
      }
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch course',
      );
    }
    return res.json();
  }

  static enrollStudentCourse(courseId: string): Promise<StudentCourseProgressSnapshotDto> {
    return studentCourseRequest<StudentCourseProgressSnapshotDto>(
      `/${encodeURIComponent(courseId)}/enroll`,
      { method: 'POST' },
    );
  }

  static getStudentCourseWorkspace(courseId: string): Promise<CourseLearnerWorkspaceDto> {
    return studentCourseRequest<CourseLearnerWorkspaceDto>(
      `/${encodeURIComponent(courseId)}/workspace`,
    );
  }

  static getStudentCourseCertificateStatus(
    courseId: string,
  ): Promise<{
    status: string;
    certificateId: string | null;
    pdfAvailable: boolean;
    certificate?: {
      certificateId: string;
      publicId: string;
      serialNumber: string;
      verificationCode: string;
      verificationUrl: string;
      status: string;
      recipientDisplayName?: string | null;
      recipientDisplayNames?: { ar?: string; en?: string } | null;
      achievementDisplayName: string;
      achievementDisplayNames?: { ar?: string; en?: string } | null;
      grade?: string | null;
      score?: number | null;
      issuedAt: string;
      certificatePdfAssetId?: string | null;
      previewImageAssetId?: string | null;
    } | null;
  }> {
    return studentCourseRequest(`/${encodeURIComponent(courseId)}/certificate-status`);
  }

  static async getCoursePublicPreview(slug: string): Promise<CoursePublicPreviewDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/courses/${encodeURIComponent(slug)}/preview?locale=${currentPublicLocale()}`,
    );
    if (!res.ok) throw Error('COURSE_PREVIEW_UNAVAILABLE');
    return res.json();
  }
  static async getCoursePublicPreviewGrant(
    slug: string,
    lessonId: string,
    referenceId: string,
  ): Promise<StudentAssetDeliveryGrantDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/courses/${encodeURIComponent(slug)}/lessons/${encodeURIComponent(lessonId)}/assets/${encodeURIComponent(referenceId)}/preview-delivery-grant`,
      { method: 'POST' },
    );
    if (!res.ok) throw Error('COURSE_PREVIEW_MEDIA_UNAVAILABLE');
    return res.json();
  }

  static saveStudentCourseResume(
    courseId: string,
    lessonId: string,
  ): Promise<{ lessonId: string }> {
    return studentCourseRequest(`/${encodeURIComponent(courseId)}/resume`, {
      method: 'POST',
      body: JSON.stringify({ lessonId }),
    });
  }

  static markStudentCourseLessonComplete(
    courseId: string,
    lessonId: string,
  ): Promise<StudentCourseProgressSnapshotDto> {
    return studentCourseRequest<StudentCourseProgressSnapshotDto>(
      `/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/progress`,
      {
        method: 'PUT',
        body: JSON.stringify({ status: 'COMPLETED', progressPercentage: 100 }),
      },
    );
  }

  static startStudentCourseQuiz(
    courseId: string,
    quizId: string,
  ): Promise<StudentCourseQuizAttemptDto> {
    return studentCourseRequest<StudentCourseQuizAttemptDto>(
      `/${encodeURIComponent(courseId)}/quizzes/${encodeURIComponent(quizId)}/attempts`,
      { method: 'POST' },
    );
  }

  static submitStudentCourseQuiz(
    courseId: string,
    attemptId: string,
    answers: Record<string, unknown>,
  ): Promise<StudentCourseQuizAttemptDto> {
    return studentCourseRequest<StudentCourseQuizAttemptDto>(
      `/${encodeURIComponent(courseId)}/quiz-attempts/${encodeURIComponent(attemptId)}/submit`,
      {
        method: 'POST',
        body: JSON.stringify({ answers }),
      },
    );
  }

  static getStudentCourseAssetDeliveryGrant(
    courseId: string,
    lessonId: string,
    assetReferenceId: string,
  ): Promise<StudentAssetDeliveryGrantDto> {
    return studentCourseRequest<StudentAssetDeliveryGrantDto>(
      `/${encodeURIComponent(courseId)}/lessons/${encodeURIComponent(lessonId)}/assets/${encodeURIComponent(assetReferenceId)}/delivery-grant`,
      { method: 'POST' },
    );
  }

  static async listMyCertificates(
    cursor?: string,
    signal?: AbortSignal,
  ): Promise<{ data: StudentCertificateProjectionDto[]; nextCursor: string | null }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/certificates${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
      { headers: getStudentHeaders(), signal },
    );
    if (!res.ok) throw new Error('تعذر تحميل الشهادات');
    const page = (await res.json()) as {
      data: Array<
        Omit<StudentCertificateProjectionDto, 'id' | 'courseDisplayName'> & {
          certificateId: string;
          achievementDisplayName: string;
        }
      >;
      nextCursor: string | null;
    };
    return {
      data: page.data.map((row) => ({
        ...row,
        id: row.certificateId,
        courseDisplayName: row.achievementDisplayName,
      })),
      nextCursor: page.nextCursor,
    };
  }

  static async getMyCertificateArtifactBlob(
    certificateId: string,
    kind: 'pdf' | 'preview',
    signal?: AbortSignal,
  ): Promise<Blob> {
    const res = await apiFetch(
      API_BASE_URL +
        '/student/certificates/' +
        encodeURIComponent(certificateId) +
        '/artifacts/' +
        kind +
        '/content',
      {
        headers: getStudentHeaders(),
        credentials: 'include',
        redirect: 'error',
        cache: 'no-store',
        signal,
      },
    );
    if (!res.ok) throw new Error('تعذر تحميل ملف الشهادة');
    return res.blob();
  }

  static async getMyCertificateArtifactDeliveryGrant(
    certificateId: string,
    kind: 'pdf' | 'preview',
  ): Promise<StudentAssetDeliveryGrantDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/certificates/${encodeURIComponent(certificateId)}/artifacts/${kind}/delivery-grant`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({}),
      },
    );
    if (!res.ok) {
      const body = await res.json().catch(() => ({}));
      throw new Error(body.error?.message || body.error || 'تعذر تحميل ملف الشهادة');
    }
    return res.json();
  }

  static completeStudentCourse(
    courseId: string,
    options?: { recipientNameAr?: string; recipientNameEn?: string },
  ): Promise<StudentCourseProgressSnapshotDto> {
    const body =
      options && (options.recipientNameAr?.trim() || options.recipientNameEn?.trim())
        ? JSON.stringify({
            ...(options.recipientNameAr?.trim() ? { recipientNameAr: options.recipientNameAr.trim() } : {}),
            ...(options.recipientNameEn?.trim() ? { recipientNameEn: options.recipientNameEn.trim() } : {}),
          })
        : undefined;
    return studentCourseRequest<StudentCourseProgressSnapshotDto>(
      `/${encodeURIComponent(courseId)}/complete`,
      {
        method: 'POST',
        ...(body ? { body } : {}),
      },
    );
  }

  static async verifyCertificate(verificationCode: string): Promise<CertificateVerificationDto> {
    const encodedCode = encodeURIComponent(verificationCode.trim());
    const res = await apiFetch(`${API_BASE_URL}/public/certificates/verify/${encodedCode}`);
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('Certificate not found');
      }
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to verify certificate',
      );
    }
    return res.json();
  }

  static async markStudentNotificationRead(notificationId: string): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/notifications/${encodeURIComponent(notificationId)}/read`,
      {
        method: 'POST',
        headers: { ...getStudentHeaders(), 'Content-Type': 'application/json' },
        body: '{}',
      },
    );
    if (!res.ok) throw new Error('تعذر حفظ حالة قراءة الإشعار');
  }

  static async listMyNotifications(opts?: {
    filter?: 'ALL' | 'UNREAD' | 'READ';
    limit?: number;
  }): Promise<{ data: StudentNotificationProjectionDto[]; unreadCount: number }> {
    const params = new URLSearchParams();
    if (opts?.filter) params.set('filter', opts.filter);
    if (opts?.limit) params.set('limit', String(opts.limit));
    const qs = params.toString() ? `?${params.toString()}` : '';
    const res = await apiFetch(`${API_BASE_URL}/student/notifications${qs}`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحميل الإشعارات'));
    return res.json();
  }

  static async markAllMyNotificationsRead(): Promise<{
    updatedCount: number;
    unreadNotifications: number;
  }> {
    const key =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `notif-all-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const res = await apiFetch(`${API_BASE_URL}/student/notifications/read-all`, {
      method: 'POST',
      headers: getStudentHeaders({
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
      }),
      body: '{}',
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحديث جميع الإشعارات'));
    return res.json();
  }

  static async getStudentDashboard(
    studentReferenceId: string,
  ): Promise<StudentDashboardSummaryDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/${encodeURIComponent(studentReferenceId)}/dashboard`,
      { headers: getStudentHeaders() },
    );
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch student dashboard',
      );
    }
    return res.json();
  }

  static async getMyStudentDashboard(): Promise<StudentDashboardSummaryDto> {
    const res = await apiFetch(`${API_BASE_URL}/student/dashboard`, {
      headers: getStudentHeaders(),
    });
    if (!res.ok) {
      const err: any = new Error(await parseErrorMessage(res, 'تعذر تحميل مساحة الطالب'));
      err.status = res.status;
      err.isAuthFailure = res.status === 401;
      err.isTransient = res.status === 0 || res.status === 408 || res.status === 429 || res.status >= 500;
      throw err;
    }
    return res.json();
  }

  static async getStudentInvoices(
    studentReferenceId: string,
    pagination: { page?: number; pageSize?: number } = {},
  ): Promise<PaginatedResult<StudentFinanceInvoiceDto>> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/${encodeURIComponent(studentReferenceId)}/finance/invoices?${new URLSearchParams({ page: String(pagination.page ?? 1), pageSize: String(pagination.pageSize ?? 50) })}`,
      { headers: getStudentHeaders() },
    );
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch student invoices',
      );
    }
    return res.json();
  }

  static async getStudentInvoicePayments(
    studentReferenceId: string,
    invoiceId: string,
  ): Promise<StudentFinancePaymentDto[]> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/${encodeURIComponent(studentReferenceId)}/finance/invoices/${encodeURIComponent(invoiceId)}/payments`,
      { headers: getStudentHeaders() },
    );
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch student invoice payments',
      );
    }
    const payload = await res.json();
    return payload.data;
  }

  static async getCmsContent(
    filters: CmsFilters,
    signal?: AbortSignal,
  ): Promise<PaginatedResult<PublicCmsContentDto>> {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });

    const res = await apiFetch(`${API_BASE_URL}/public/cms/content?${params.toString()}`, {
      cache: 'no-cache',
      signal,
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch CMS content',
      );
    }
    return res.json();
  }

  static async getCmsContentBySlug(slug: string, locale = 'ar'): Promise<PublicCmsContentDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/cms/content/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`,
      { cache: 'no-cache' },
    );
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('CMS content not found');
      }
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch CMS content',
      );
    }
    return res.json();
  }

  static async getStudentTools(filters: StudentToolFilters = {}): Promise<PublicStudentToolDto[]> {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value);
      }
    });

    const res = await apiFetch(`${API_BASE_URL}/public/student-tools?${params.toString()}`);
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch student tools',
      );
    }

    const payload = await res.json();
    return payload.data;
  }

  static async getStudentTool(toolKey: string): Promise<PublicStudentToolDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/student-tools/${encodeURIComponent(toolKey)}`,
    );
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      throw new Error(
        (typeof payload.error === 'string' ? payload.error : payload.error?.message) ||
          'TOOL_NOT_FOUND',
      );
    }
    return (await res.json()).data;
  }

  static async executeStudentTool(
    toolKey: string,
    input: unknown,
    locale: 'ar' | 'en' = currentPublicLocale(),
    privacyConsent = false,
  ): Promise<StudentToolExecutionResponseDto> {
    const session = await studentToolFetch(`${API_BASE_URL}/public/student-tools/session`);
    if (!session.ok) throw new Error('TOOL_ANONYMOUS_SESSION_REQUIRED');
    const bytes = new TextEncoder().encode(JSON.stringify({ input, locale, privacyConsent }));
    const digest = Array.from(
      new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)),
      (byte) => byte.toString(16).padStart(2, '0'),
    ).join('');
    const storageKey = `student-tool-intent:${toolKey}`;
    let intent: { digest: string; key: string } | null = studentToolIntents.get(storageKey) ?? null;
    try {
      intent = JSON.parse(sessionStorage.getItem(storageKey) ?? 'null') ?? intent;
    } catch {
      /* unavailable */
    }
    if (intent?.digest !== digest) intent = { digest, key: crypto.randomUUID() };
    const idempotencyKey = intent!.key;
    studentToolIntents.set(storageKey, intent!);
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(intent));
    } catch {
      /* unavailable */
    }
    const res = await studentToolFetch(
      `${API_BASE_URL}/public/student-tools/${encodeURIComponent(toolKey)}/execute`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': idempotencyKey },
        body: JSON.stringify({ input, locale, privacyConsent, idempotencyKey }),
      },
    );
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to execute student tool',
      );
    }
    const payload = await res.json();
    if (payload.data.status === 'COMPLETED' || payload.data.status === 'BLOCKED') {
      studentToolIntents.delete(storageKey);
      try {
        sessionStorage.removeItem(storageKey);
      } catch {
        /* unavailable */
      }
    }
    return payload.data;
  }

  static async saveStudentToolExecution(executionId: string): Promise<{ savedReference: string }> {
    const base = `${API_BASE_URL}/public/student-tools/executions/${encodeURIComponent(executionId)}`;
    let res = await studentToolFetch(`${base}/save`, { method: 'POST' });
    if (!res.ok) {
      const payload = await res.json().catch(() => ({}));
      const code = typeof payload.error === 'string' ? payload.error : payload.error?.message;
      // Adoption is attempted only after an explicit save request. The server verifies session ownership.
      if (code !== 'TOOL_EXECUTION_NOT_FOUND') throw new Error(code || 'TOOL_SAVE_FAILED');
      res = await studentToolFetch(`${base}/claim`, { method: 'POST' });
      if (!res.ok) {
        const claim = await res.json().catch(() => ({}));
        throw new Error(
          (typeof claim.error === 'string' ? claim.error : claim.error?.message) ||
            'TOOL_SAVE_FAILED',
        );
      }
    }
    return (await res.json()).data;
  }

  static async getServices(
    filters: ServiceFilters,
  ): Promise<PaginatedResult<PublicServiceCatalogItemDto>> {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });

    const res = await apiFetch(`${API_BASE_URL}/public/services?${params.toString()}`);
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch services',
      );
    }
    return res.json();
  }

  static async getServiceBySlug(
    slug: string,
    locale: 'ar' | 'en' = 'ar',
  ): Promise<PublicServiceCatalogItemDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/services/${encodeURIComponent(slug)}?locale=${locale}`,
    );
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('Service not found');
      }
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch service',
      );
    }
    return res.json();
  }

  static async getInternationalTestDiscovery(
    slug: string,
    owner: 'STUDENT_TOOLS' | 'SERVICES',
    locale: 'ar' | 'en',
    after?: string,
  ): Promise<TestDiscoveryPublicPage> {
    const params = new URLSearchParams({ owner, locale });
    if (after) params.set('after', after);
    const res = await apiFetch(
      `${API_BASE_URL}/public/international-tests/${encodeURIComponent(slug)}/discovery?${params}`,
      { cache: 'no-store' },
    );
    if (!res.ok) throw new Error('TEST_DISCOVERY_UNAVAILABLE');
    return parseTestDiscoveryPage(await res.json(), owner);
  }
  static async getInternationalTests(
    filters: InternationalTestFilters,
  ): Promise<PaginatedResult<PublicInternationalTestDto>> {
    const params = new URLSearchParams();

    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });

    params.set('locale', filters.locale ?? currentPublicLocale());
    const res = await apiFetch(`${API_BASE_URL}/public/international-tests?${params.toString()}`);
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch international tests',
      );
    }
    return res.json();
  }

  static async getInternationalTestById(
    id: string,
    locale: 'ar' | 'en' = currentPublicLocale(),
  ): Promise<PublicInternationalTestDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/international-tests/id/${encodeURIComponent(id)}?locale=${encodeURIComponent(locale)}`,
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'International test not found'));
    return res.json();
  }

  static async getInternationalTestBySlug(
    slug: string,
    locale: 'ar' | 'en' = currentPublicLocale(),
  ): Promise<PublicInternationalTestDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/international-tests/${encodeURIComponent(slug)}?locale=${encodeURIComponent(locale)}`,
    );
    if (!res.ok) {
      if (res.status === 404) {
        throw new Error('International test not found');
      }
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch international test',
      );
    }
    return res.json();
  }

  static async careerWorkspaceRequest<T>(
    path: string,
    method = 'GET',
    body?: unknown,
    idempotencyKey?: string,
  ): Promise<T> {
    const response = await apiFetch(`${API_BASE_URL}/student/careers/${path}`, {
      method,
      headers: getStudentHeaders({
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      }),
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    if (!response.ok) throw new Error(await parseErrorMessage(response, 'CAREER_REQUEST_FAILED'));
    return response.json();
  }
  static async getPublicCareerAlumni(page = 1): Promise<{
    data: Array<{
      id: string;
      displayName: string;
      graduationYear?: number;
      employerName?: string;
    }>;
    totalPages: number;
  }> {
    const response = await apiFetch(
      `${API_BASE_URL}/public/careers/alumni?page=${page}&pageSize=20`,
    );
    if (!response.ok) throw new Error('CAREER_REQUEST_FAILED');
    return response.json();
  }

  static async getCareerJobs(
    filters: CareerFilters = {},
  ): Promise<PaginatedResult<PublicCareerJobDto>> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') params.append(key, String(value));
    });
    const res = await apiFetch(`${API_BASE_URL}/public/careers/jobs?${params.toString()}`);
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch career opportunities',
      );
    }
    return res.json();
  }

  static async getCareerJobBySlug(
    slug: string,
    locale: 'ar' | 'en' = 'ar',
  ): Promise<PublicCareerJobDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/careers/jobs/${encodeURIComponent(slug)}?locale=${locale}`,
    );
    if (!res.ok) {
      if (res.status === 404) throw new Error('Career opportunity not found');
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch career opportunity',
      );
    }
    return res.json();
  }

  static async getScholarshipReference(
    slug: string,
  ): Promise<PublicScholarshipReferenceState | null> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/scholarships/${encodeURIComponent(slug)}/reference`,
      { cache: 'no-store' },
    );
    if (res.status === 404) return null;
    if (!res.ok) throw new Error('SCHOLARSHIP_REFERENCE_UNAVAILABLE');
    const value = (await res.json()).data as PublicScholarshipReferenceState;
    if (
      !value ||
      !['MERGED', 'TOMBSTONE', 'RESTORED'].includes(value.state) ||
      typeof value.ownerId !== 'string'
    )
      throw new Error('SCHOLARSHIP_REFERENCE_INVALID');
    return value;
  }
  static async getPublicGraphPage(
    kind: 'majors' | 'universities' | 'scholarships' | 'countries' | 'tests',
    key: string,
    locale: 'ar' | 'en',
    cursors: Record<string, string> = {},
    signal?: AbortSignal,
  ): Promise<PublicRelationshipGraphPage> {
    const query = new URLSearchParams({ locale, pageSize: '24', ...cursors });
    const res = await apiFetch(
      `${API_BASE_URL}/public/graph/${kind}/${encodeURIComponent(key)}?${query}`,
      { signal, cache: 'no-store' },
    );
    if (!res.ok) throw new Error('PUBLIC_GRAPH_UNAVAILABLE');
    return parsePublicRelationshipGraphPage(await res.json());
  }

  static async getMajorGraph(
    slug: string,
    page = 1,
    pageSize = 12,
    signal?: AbortSignal,
    locale: 'ar' | 'en' = currentPublicLocale(),
  ): Promise<PublicMajorGraphDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/graph/majors/${encodeURIComponent(slug)}?page=${page}&pageSize=${pageSize}&locale=${locale}`,
      { signal },
    );
    if (!res.ok)
      throw new Error(res.status === 404 ? 'Major graph not found' : 'Failed to fetch major graph');
    return res.json();
  }

  static async getUniversityGraph(
    slug: string,
    page = 1,
    pageSize = 12,
    signal?: AbortSignal,
    locale: 'ar' | 'en' = currentPublicLocale(),
  ): Promise<PublicUniversityGraphDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/graph/universities/${encodeURIComponent(slug)}?page=${page}&pageSize=${pageSize}&locale=${locale}`,
      { signal },
    );
    if (!res.ok)
      throw new Error(
        res.status === 404 ? 'University graph not found' : 'Failed to fetch university graph',
      );
    return res.json();
  }

  static async getScholarshipGraph(
    slug: string,
    signal?: AbortSignal,
    locale: 'ar' | 'en' = currentPublicLocale(),
  ): Promise<PublicScholarshipGraphDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/graph/scholarships/${encodeURIComponent(slug)}?locale=${locale}`,
      { signal },
    );
    if (!res.ok)
      throw new Error(
        res.status === 404 ? 'Scholarship graph not found' : 'Failed to fetch scholarship graph',
      );
    return res.json();
  }

  static async getCountryGraph(
    iso2Code: string,
    page = 1,
    pageSize = 12,
    signal?: AbortSignal,
    locale: 'ar' | 'en' = currentPublicLocale(),
  ): Promise<PublicCountryGraphDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/public/graph/countries/${encodeURIComponent(iso2Code)}?page=${page}&pageSize=${pageSize}&locale=${locale}`,
      { signal },
    );
    if (!res.ok)
      throw new Error(
        res.status === 404 ? 'Country graph not found' : 'Failed to fetch country graph',
      );
    return res.json();
  }

  static async getStudentWorkspace(studentReferenceId: string): Promise<StudentWorkspaceDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/${encodeURIComponent(studentReferenceId)}/workspace`,
      { headers: getStudentHeaders() },
    );
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch student workspace',
      );
    }
    return res.json();
  }

  static async getCurrentSessionIdentity(): Promise<{
    principalId: string;
    displayName: string;
    primaryEmail?: string;
    roles?: string[];
    roleNames?: string[];
    effectivePermissions?: string[];
  }> {
    const res = await apiFetch(`${API_BASE_URL}/auth/me`, { headers: getStudentHeaders() });
    if (!res.ok) {
      const err: any = new Error(
        res.status === 401
          ? 'يلزم تسجيل الدخول للوصول إلى الحساب'
          : 'تعذر التحقق من الجلسة مؤقتاً بسبب خطأ في الخادم أو الاتصال',
      );
      err.status = res.status;
      err.isAuthFailure = res.status === 401;
      err.isTransient = res.status === 0 || res.status === 408 || res.status === 429 || res.status >= 500;
      throw err;
    }
    const payload = await res.json();
    return payload.data;
  }

  static async getCurrentStudentIdentity(): Promise<{
    principalId: string;
    displayName: string;
    primaryEmail?: string;
    roles?: string[];
    roleNames?: string[];
    effectivePermissions?: string[];
  }> {
    return this.getCurrentSessionIdentity();
  }

  private static clearAuthSessionStorage(): void {
    if (typeof window !== 'undefined') {
      try {
        // Keep the short-lived anonymous tools session for explicit post-login result adoption.
        window.sessionStorage.removeItem('manaratak_admin_bearer_token');
        window.sessionStorage.removeItem('manaratak_admin_bearer');
        window.sessionStorage.removeItem('manaratak_access_token');
      } catch {}
      if (window.localStorage) {
        window.localStorage.removeItem('manaratak_admin_bearer_token');
        window.localStorage.removeItem('manaratak_admin_bearer');
        window.localStorage.removeItem('manaratak_admin_access');
        window.localStorage.removeItem('manaratak_admin_permissions');
        window.localStorage.removeItem('manaratak_access_token');
      }
    }
    webRefreshFailedPermanently = false;
    csrfManager.clearToken();
    try {
      window.localStorage?.removeItem('manaratak_refresh_token');
      window.sessionStorage?.removeItem('manaratak_refresh_token');
    } catch {}
  }

  static async login(
    email: string,
    password: string,
    mfaCodeOrLegacy?: string | boolean,
    mfaCodeArg?: string,
  ): Promise<{
    authenticated: boolean;
    identity?: {
      principalId: string;
      displayName: string;
      primaryEmail?: string;
      roles?: string[];
      roleNames?: string[];
      effectivePermissions?: string[];
    };
  }> {
    const resolvedMfaCode =
      typeof mfaCodeOrLegacy === 'string'
        ? mfaCodeOrLegacy
        : typeof mfaCodeArg === 'string'
          ? mfaCodeArg
          : undefined;
    const res = await apiFetch(`${API_BASE_URL}/auth/login`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        email: email.trim(),
        password,
        ...(resolvedMfaCode ? { mfaCode: resolvedMfaCode } : {}),
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || !body?.data?.authenticated) {
      const msg =
        body?.error?.message || body?.detail || body?.message || 'تعذر تسجيل الدخول بهذه البيانات';
      const err: any = new Error(msg);
      err.status = res.status;
      err.code = body?.error?.code || body?.code;
      throw err;
    }
    this.clearAuthSessionStorage();
    lastRefreshSucceededAt = Date.now();
    broadcastAuthSync({ type: 'LOGIN', at: lastRefreshSucceededAt });
    return body.data;
  }

  static async register(
    displayName: string,
    email: string,
    password: string,
  ): Promise<{ registrationPending: boolean; message: string }> {
    const res = await apiFetch(`${API_BASE_URL}/auth/register`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        displayName: displayName.trim(),
        primaryEmail: email.trim(),
        password,
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg = body?.error?.message || body?.detail || body?.message || 'تعذر إنشاء الحساب';
      const err: any = new Error(msg);
      err.status = res.status;
      err.code = body?.error?.code || body?.code;
      throw err;
    }
    return body.data;
  }

  static async verifyEmail(
    token: string,
  ): Promise<{
    isEmailVerified: boolean;
    verified?: boolean;
    authenticated?: boolean;
    email?: string;
    identity?: {
      principalId: string;
      displayName: string;
      primaryEmail?: string;
      roles?: string[];
      roleNames?: string[];
      effectivePermissions?: string[];
    };
  }> {
    const res = await apiFetch(`${API_BASE_URL}/auth/verify-email`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ token: token.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        body?.error?.message ||
        body?.detail ||
        body?.message ||
        'تعذر تأكيد البريد الإلكتروني. الرمز غير صالح أو منتهي الصلاحية.';
      const err: any = new Error(msg);
      err.status = res.status;
      err.code = body?.error?.code || body?.code;
      throw err;
    }
    if (body?.data?.authenticated) {
      this.clearAuthSessionStorage();
      lastRefreshSucceededAt = Date.now();
      broadcastAuthSync({ type: 'LOGIN', at: lastRefreshSucceededAt });
    }
    return body.data;
  }

  static async verifyEmailCode(
    email: string,
    code: string,
  ): Promise<{
    isEmailVerified: boolean;
    verified?: boolean;
    authenticated?: boolean;
    email?: string;
    identity?: {
      principalId: string;
      displayName: string;
      primaryEmail?: string;
      roles?: string[];
      roleNames?: string[];
      effectivePermissions?: string[];
    };
  }> {
    const res = await apiFetch(`${API_BASE_URL}/auth/verify-email`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ email: email.trim(), code: code.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        body?.error?.message ||
        body?.detail ||
        body?.message ||
        'رمز التحقق غير صحيح أو منتهي الصلاحية.';
      const err: any = new Error(msg);
      err.status = res.status;
      err.code = body?.error?.code || body?.code;
      throw err;
    }
    if (body?.data?.authenticated) {
      this.clearAuthSessionStorage();
      lastRefreshSucceededAt = Date.now();
      broadcastAuthSync({ type: 'LOGIN', at: lastRefreshSucceededAt });
    }
    return body.data;
  }

  static async resendVerification(email: string): Promise<{ success: boolean; message?: string }> {
    const res = await apiFetch(`${API_BASE_URL}/auth/resend-verification`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ email: email.trim() }),
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) {
      const msg =
        body?.error?.message || body?.detail || body?.message || 'تعذر إعادة إرسال رسالة التأكيد.';
      const err: any = new Error(msg);
      err.status = res.status;
      err.code = body?.error?.code || body?.code;
      throw err;
    }
    return body.data;
  }

  static getGoogleAuthStartUrl(locale: 'ar' | 'en' = 'ar', mode: 'login' | 'signup' = 'login'): string {
    const safeLocale = locale === 'en' ? 'en' : 'ar';
    const safeMode = mode === 'signup' ? 'signup' : 'login';
    return `${API_BASE_URL}/auth/google/start?locale=${safeLocale}&mode=${safeMode}`;
  }

  static async getGoogleAuthStatus(): Promise<{ configured: boolean }> {
    try {
      const res = await apiFetch(`${API_BASE_URL}/auth/google/status`, {
        method: 'GET',
        headers: getStudentHeaders(),
        cache: 'no-store',
      });
      if (!res.ok) return { configured: false };
      const body = await res.json().catch(() => ({}));
      return { configured: Boolean(body?.data?.configured) };
    } catch {
      return { configured: false };
    }
  }

  static async requestPasswordReset(email: string): Promise<void> {
    const res = await apiFetch(`${API_BASE_URL}/auth/forgot-password`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ primaryEmail: email.trim() }),
    });
    if (!res.ok) throw new Error('تعذر طلب استعادة كلمة المرور. حاول لاحقًا.');
  }

  static async resetPassword(token: string, newPassword: string): Promise<void> {
    const res = await apiFetch(`${API_BASE_URL}/auth/reset-password`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ token: token.trim(), newPassword }),
    });
    if (!res.ok) throw new Error('تعذر تعيين كلمة المرور. تحقق من الرابط أو اطلب رابطًا جديدًا.');
  }

  static async loginStudent(email: string, password: string): Promise<void> {
    await this.login(email, password);
  }

  static async logoutStudent(): Promise<void> {
    try {
      await apiFetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: getStudentHeaders(),
      });
    } catch {
      // Ignore network errors on logout
    } finally {
      lastRefreshSucceededAt = 0;
      broadcastAuthSync({ type: 'LOGOUT', at: Date.now() });
      if (typeof window !== 'undefined') {
        try {
          sessionStorage.removeItem(STUDENT_TOOLS_SESSION_STORAGE_KEY);
          sessionStorage.removeItem('manaratak_post_login_return');
          sessionStorage.removeItem('manaratak_post_login_action');
          sessionStorage.removeItem('manaratak_active_identity');
          sessionStorage.removeItem('manaratak_access_token');
          sessionStorage.removeItem('manaratak_admin_bearer_token');
          sessionStorage.removeItem('manaratak_admin_bearer');
        } catch {
          /* session storage can be restricted */
        }
        try {
          localStorage.removeItem('manaratak_access_token');
          localStorage.removeItem('manaratak_refresh_token');
          localStorage.removeItem('manaratak_admin_bearer_token');
          localStorage.removeItem('manaratak_admin_bearer');
          localStorage.removeItem('manaratak_admin_access');
          localStorage.removeItem('manaratak_admin_permissions');
          localStorage.removeItem('manaratak_favorites_v2');
          localStorage.removeItem('manaratak_milestones');
          localStorage.removeItem('manaratak_notifications');
          localStorage.removeItem('manaratak_nav_state_v2');
        } catch {
          /* local storage can be restricted */
        }
      }
    }
  }

  static async getMyPrivateToolResult(savedReference: string): Promise<unknown> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/saved-items/${encodeURIComponent(savedReference)}/private-result`,
      { headers: getStudentHeaders(), cache: 'no-store' },
    );
    if (!res.ok) throw new Error('STUDENT_PRIVATE_RESULT_UNAVAILABLE');
    return (await res.json()).data;
  }
  static async listMyHydratedStudentSavedItems(): Promise<HydratedStudentSavedItemDto[]> {
    const res = await apiFetch(`${API_BASE_URL}/student/saved-items/hydrated`, {
      headers: getStudentHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر تحميل تفاصيل العناصر المحفوظة'));
    }
    const payload = await res.json();
    return Array.isArray(payload?.data) ? payload.data : [];
  }

  static async createMyStudentSavedItem(input: {
    entityType: string;
    entityId: string;
    entitySlug?: string | null;
    displayName?: string | null;
    metadata?: Record<string, unknown> | null;
  }): Promise<StudentSavedItemDto> {
    const res = await apiFetch(`${API_BASE_URL}/student/saved-items`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر حفظ العنصر'));
    }
    return res.json();
  }

  static async removeMyStudentSavedItem(entityType: string, entityId: string): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/saved-items/${encodeURIComponent(entityType)}/${encodeURIComponent(entityId)}`,
      {
        method: 'DELETE',
        headers: getStudentHeaders(),
      },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر إزالة العنصر المحفوظ'));
    }
  }

  static async getScholarshipApplicationCycles(id: string): Promise<{
    scholarshipId: string;
    displayName: string;
    cycles: Array<{ id: string; cycleKey: string; closesAt: string | null }>;
  }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/scholarships/${encodeURIComponent(id)}/application-cycles`,
      { headers: getStudentHeaders() },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر قراءة دورات المنحة'));
    return (await res.json()).data;
  }
  static async requestMyDocumentUpload(input: {
    originalFilename: string;
    mimeType: string;
    byteSize: number;
    consent: true;
    purpose?: 'DOCUMENT' | 'AVATAR';
  }): Promise<{
    assetId: string;
    uploadGrant?: {
      uploadUrl: string;
      method: 'PUT' | 'POST';
      headers: Record<string, string>;
      expiresAt: string;
    };
  }> {
    const res = await apiFetch(`${API_BASE_URL}/student/document-uploads`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
      cache: 'no-store',
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'DOCUMENT_UPLOAD_UNAVAILABLE'));
    return (await res.json()).data;
  }
  static async completeMyDocumentUpload(
    assetId: string,
  ): Promise<{ assetId: string; lifecycleState: string }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/document-uploads/${encodeURIComponent(assetId)}/complete`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({}),
        cache: 'no-store',
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'DOCUMENT_UPLOAD_INCOMPLETE'));
    return (await res.json()).data;
  }
  static async setMyDocumentReviewConsent(
    trackerId: string,
    requirementId: string,
    expectedVersion: number,
    granted: boolean,
  ): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/application-trackers/${encodeURIComponent(trackerId)}/documents/${encodeURIComponent(requirementId)}/review-consent`,
      {
        method: 'PUT',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ expectedVersion, granted }),
        cache: 'no-store',
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'DOCUMENT_REVIEW_UNAVAILABLE'));
  }
  static async getMyApplicationDocuments(id: string): Promise<{
    ownerState: string;
    entries: Array<{
      requirementId: string;
      displayName: string;
      required: boolean;
      state: string;
      linked: boolean;
      bindable: boolean;
      verification?: string;
      reviewConsentGranted?: boolean;
      reviewRequested?: boolean;
      reviewConsentUntil?: string | null;
    }>;
  }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/application-trackers/${encodeURIComponent(id)}/documents`,
      { headers: getStudentHeaders(), cache: 'no-store' },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر قراءة متطلبات المستندات'));
    return (await res.json()).data;
  }
  static async unbindMyApplicationDocument(
    id: string,
    requirementId: string,
    expectedVersion: number,
  ): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/application-trackers/${encodeURIComponent(id)}/documents/${encodeURIComponent(requirementId)}`,
      {
        method: 'DELETE',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ expectedVersion }),
      },
    );
    if (!res.ok) throw new Error('STUDENT_DOCUMENT_UNLINK_FAILED');
  }
  static async bindMyApplicationDocument(
    id: string,
    input: {
      requirementId: string;
      assetId: string;
      expectedVersion: number;
      consent: true;
      expiresAt?: string | null;
    },
  ): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/application-trackers/${encodeURIComponent(id)}/documents`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(input),
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر ربط المستند'));
  }
  static async listMyStudentApplicationTrackers(): Promise<StudentApplicationTrackerDto[]> {
    const res = await apiFetch(`${API_BASE_URL}/student/application-trackers`, {
      headers: getStudentHeaders(),
      cache: 'no-store',
    });
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      throw new Error(b?.error?.message || b?.error || 'تعذر تحميل ملفات التقديم');
    }
    return (await res.json()).data ?? [];
  }
  static async createMyStudentApplicationTracker(input: {
    scholarshipId: string;
    cycleId?: string;
    scholarshipSlug?: string | null;
    stage?: string;
    notes?: string | null;
    deadlineAt?: string | null;
    checklistLabels?: string[];
  }): Promise<StudentApplicationTrackerDto> {
    const res = await apiFetch(`${API_BASE_URL}/student/application-trackers`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      throw new Error(b?.error?.message || b?.error || 'تعذر إنشاء ملف التقديم');
    }
    return res.json();
  }
  static async updateMyStudentApplicationTracker(
    trackerId: string,
    input: {
      expectedVersion: number;
      stage?: string;
      notes?: string | null;
      deadlineAt?: string | null;
    },
  ): Promise<StudentApplicationTrackerDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/application-trackers/${encodeURIComponent(trackerId)}`,
      {
        method: 'PATCH',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(input),
      },
    );
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      throw new Error(b?.error?.message || b?.error || 'تعذر تحديث ملف التقديم');
    }
    return res.json();
  }
  static async updateMyStudentApplicationChecklistItem(
    trackerId: string,
    itemId: string,
    completed: boolean,
    expectedVersion: number,
  ): Promise<StudentApplicationTrackerDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/application-trackers/${encodeURIComponent(trackerId)}/checklist/${encodeURIComponent(itemId)}`,
      {
        method: 'PATCH',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ completed, expectedVersion }),
      },
    );
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      throw new Error(b?.error?.message || b?.error || 'تعذر تحديث المهمة');
    }
    return res.json();
  }
  static async archiveMyStudentApplicationTracker(
    trackerId: string,
    expectedVersion: number,
  ): Promise<StudentApplicationTrackerDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/application-trackers/${encodeURIComponent(trackerId)}/archive`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ expectedVersion }),
      },
    );
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      throw new Error(b?.error?.message || b?.error || 'تعذر أرشفة ملف التقديم');
    }
    return res.json();
  }
  static async removeMyStudentApplicationTracker(trackerId: string): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/application-trackers/${encodeURIComponent(trackerId)}`,
      { method: 'DELETE', headers: getStudentHeaders() },
    );
    if (!res.ok) {
      const b = await res.json().catch(() => ({}));
      throw new Error(b?.error?.message || b?.error || 'تعذر إزالة ملف التقديم');
    }
  }

  static async listMyStudentServiceRequests(
    filters: { page?: number; pageSize?: number; status?: string } = {},
  ): Promise<{
    data: StudentServiceRequestDto[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
  }> {
    const params = new URLSearchParams({
      page: String(filters.page ?? 1),
      pageSize: String(filters.pageSize ?? 20),
    });
    if (filters.status) params.set('status', filters.status);
    const res = await apiFetch(`${API_BASE_URL}/student/services/requests?${params}`, {
      headers: getStudentHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر تحميل طلبات الخدمات'));
    }
    return res.json();
  }

  static async createMyStudentServiceRequest(input: {
    serviceId: string;
    serviceTitle?: string;
    applicationOpportunityId?: string;
    relatedOpportunityId?: string;
    cycleId?: string;
    opportunityKind?: 'SCHOLARSHIP' | 'UNIVERSITY_ADMISSION' | 'EXCHANGE' | 'FELLOWSHIP';
    requestParameters?: Record<string, unknown>;
    wizardMetadata?: {
      serviceCode?: string;
      sector?: string;
      sourceTitle?: string;
      sourceSlug?: string;
      targetDestination?: string;
      phoneContact?: string;
      notes?: string;
    };
    idempotencyKey?: string;
    consent?: boolean;
    addOnServices?: Array<{
      serviceId: string;
      serviceTitle: string;
      requirementKey?: string;
      manaratakFeeMinor?: number;
      externalFeeMinor?: number;
      currencyCode?: string;
      pricingMode?: 'FREE' | 'FIXED' | 'QUOTE_REQUIRED';
    }>;
    requirements?: Array<{
      key: string;
      label: string;
      source?: 'OFFICIAL_SOURCE' | 'SERVICE';
      required?: boolean;
      documentId?: string | null;
      assetId?: string | null;
    }>;
    linkedAssetIds?: string[];
    draftId?: string;
  }): Promise<
    StudentServiceRequestDto & {
      receiptMessageSent?: boolean;
      receiptMessageError?: string | null;
      v9ExtensionsAttached?: boolean;
      v9ExtensionsError?: string | null;
      draftDeleted?: boolean;
      subItems?: unknown[];
      applicationLink?: unknown;
      requirementReviews?: unknown[];
    }
  > {
    const res = await apiFetch(`${API_BASE_URL}/student/services/requests`, {
      method: 'POST',
      headers: getStudentHeaders({
        'Content-Type': 'application/json',
        'Idempotency-Key': input.idempotencyKey ?? crypto.randomUUID(),
      }),
      body: JSON.stringify({
        serviceId: input.serviceId,
        ...(input.serviceTitle ? { serviceTitle: input.serviceTitle } : {}),
        ...(input.requestParameters && Object.keys(input.requestParameters).length > 0
          ? { requestParameters: input.requestParameters }
          : {}),
        consent: input.consent,
        ...(input.applicationOpportunityId ? { applicationOpportunityId: input.applicationOpportunityId } : {}),
        ...(input.relatedOpportunityId ? { relatedOpportunityId: input.relatedOpportunityId } : {}),
        ...(input.cycleId ? { cycleId: input.cycleId } : {}),
        ...(input.opportunityKind ? { opportunityKind: input.opportunityKind } : {}),
        ...(input.wizardMetadata ? { wizardMetadata: input.wizardMetadata } : {}),
        ...(input.addOnServices?.length ? { addOnServices: input.addOnServices } : {}),
        ...(input.requirements?.length ? { requirements: input.requirements } : {}),
        ...(input.linkedAssetIds?.length ? { linkedAssetIds: input.linkedAssetIds } : {}),
        ...(input.draftId ? { draftId: input.draftId } : {}),
      }),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر إنشاء طلب الخدمة'));
    }
    return res.json();
  }

  static async eraseMyServiceInputs(
    requestId: string,
    expectedVersion: number,
  ): Promise<StudentServiceRequestDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/inputs`,
      {
        method: 'DELETE',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ expectedVersion }),
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر حذف معطيات الطلب'));
    return res.json();
  }
  static async listMyServiceAvailability(
    requestId: string,
    cursor?: string,
  ): Promise<{
    data: Array<{ id: string; startsAt: string; endsAt: string; timezone: string }>;
    nextCursor: string | null;
  }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/availability${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
      { headers: getStudentHeaders() },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحميل المواعيد'));
    return res.json();
  }
  static async bookMyServiceRequest(
    requestId: string,
    slotId: string,
    idempotencyKey: string,
    options?: {
      packageId?: string;
      packageConsent?: boolean;
      packageParameters?: Record<string, Record<string, unknown>>;
    },
  ): Promise<{
    publicId: string;
    status: string;
    holdExpiresAt: string;
    pricingSnapshot: { finalAmountMinorUnits: string; currencyCode: string };
  }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/bookings`,
      {
        method: 'POST',
        headers: getStudentHeaders({
          'Content-Type': 'application/json',
          'Idempotency-Key': idempotencyKey,
        }),
        body: JSON.stringify({ slotId, ...options }),
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر حجز الموعد'));
    return res.json();
  }
  static async listMyServicePackages(
    requestId: string,
    cursor?: string,
  ): Promise<{ data: StudentServicePackageDto[]; nextCursor: string | null }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/packages${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
      { headers: getStudentHeaders() },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'SERVICE_PACKAGES_UNAVAILABLE'));
    return res.json();
  }
  static async listMyServiceDeliverables(requestId: string): Promise<{
    data: StudentServiceDeliverableDto[];
    legacyDeliverables?: Array<{ id: string; artifactType: string; deliveredAt: string }>;
  }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/deliverables`,
      { cache: 'no-store', headers: getStudentHeaders() },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'SERVICE_DELIVERY_UNAVAILABLE'));
    return res.json();
  }
  static async downloadMyServiceDeliverable(
    requestId: string,
    deliverableId: string,
    fallbackFilename = 'deliverable',
  ): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/deliverables/${encodeURIComponent(deliverableId)}/download`,
      { method: 'GET', cache: 'no-store', headers: getStudentHeaders() },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تنزيل المخرج الرسمي'));
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fallbackFilename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 10000);
  }
  static async confirmMyServiceDeliverableReceipt(
    requestId: string,
    deliverableId: string,
  ): Promise<{ data: StudentServiceDeliverableDto }> {
    const key =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `confirm-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/deliverables/${encodeURIComponent(deliverableId)}/confirm-receipt`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json', 'Idempotency-Key': key }),
        body: '{}',
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تأكيد الاستلام'));
    return res.json();
  }
  static async requestMyServiceDeliverableRevision(
    requestId: string,
    deliverableId: string,
    reason: string,
  ): Promise<{ data: StudentServiceDeliverableDto; message: UnifiedThreadMessageDto }> {
    const key =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `rev-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/deliverables/${encodeURIComponent(deliverableId)}/request-revision`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json', 'Idempotency-Key': key }),
        body: JSON.stringify({ reason }),
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر إرسال طلب التصحيح'));
    return res.json();
  }
  static async getMyServiceDeliveryGrant(
    requestId: string,
    artifactId: string,
  ): Promise<{ assetId: string; url: string; headers: Record<string, string>; expiresAt: string }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/deliverables/${encodeURIComponent(artifactId)}/grant`,
      { method: 'POST', headers: getStudentHeaders() },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'SERVICE_DELIVERY_UNAVAILABLE'));
    return res.json();
  }
  static async getMyStudentServiceRequest(requestId: string): Promise<StudentServiceRequestDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}`,
      { headers: getStudentHeaders() },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر تحميل طلب الخدمة'));
    }
    return res.json();
  }

  static async updateStudentWorkspace(
    studentReferenceId: string,
    workspace: Partial<StudentWorkspaceDto> & { expectedVersion: number },
  ): Promise<StudentWorkspaceDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/${encodeURIComponent(studentReferenceId)}/workspace`,
      {
        method: 'PUT',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(workspace),
      },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر حفظ إعدادات مساحة الطالب'));
    }
    return res.json();
  }

  static async listMyActiveStudentAssets(
    mimeTypePrefix = 'image/',
  ): Promise<StudentOwnedAssetPageDto> {
    const params = new URLSearchParams({ mimeTypePrefix, limit: '100' });
    const res = await apiFetch(`${API_BASE_URL}/student/assets?${params}`, {
      headers: getStudentHeaders(),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر تحميل أصول الطالب'));
    }
    return res.json();
  }

  static async getMyStudentAssetDeliveryGrant(
    assetId: string,
  ): Promise<StudentAssetDeliveryGrantDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/assets/${encodeURIComponent(assetId)}/delivery-grant`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ expiresInSeconds: 300 }),
      },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر إنشاء معاينة آمنة'));
    }
    return res.json();
  }

  static async updateMyStudentWorkspace(
    workspace: Partial<StudentWorkspaceDto> & { expectedVersion: number },
  ): Promise<StudentWorkspaceDto> {
    const res = await apiFetch(`${API_BASE_URL}/student/workspace`, {
      method: 'PUT',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(workspace),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر حفظ إعدادات مساحة الطالب'));
    }
    return res.json();
  }

  static async updateMyStudentPrivacyConsent(input: {
    expectedVersion: number;
    purpose: string;
    privacyPreferences: {
      retainSearchHistory: boolean;
      allowPersonalization: boolean;
      allowProductAnalytics: boolean;
      publicProfileEnabled: boolean;
    };
  }): Promise<StudentPrivacyConsentDecisionDto> {
    const res = await apiFetch(`${API_BASE_URL}/student/privacy-consent`, {
      method: 'PUT',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر حفظ موافقة الخصوصية'));
    }
    return res.json();
  }

  static async createStudentCollection(
    studentReferenceId: string,
    collection: { name: string; description?: string; color?: string },
  ): Promise<StudentSavedCollectionDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/${encodeURIComponent(studentReferenceId)}/collections`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(collection),
      },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر إنشاء المجموعة'));
    }
    return res.json();
  }

  static async createMyStudentCollection(collection: {
    name: string;
    description?: string;
    color?: string;
  }): Promise<StudentSavedCollectionDto> {
    const res = await apiFetch(`${API_BASE_URL}/student/collections`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(collection),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر إنشاء المجموعة'));
    }
    return res.json();
  }

  static async updateMyStudentCollection(
    collectionId: string,
    changes: { name?: string; description?: string | null; color?: string | null },
  ): Promise<StudentSavedCollectionDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/collections/${encodeURIComponent(collectionId)}`,
      {
        method: 'PATCH',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(changes),
      },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر تعديل المجموعة'));
    }
    return res.json();
  }

  static async deleteMyStudentCollection(collectionId: string): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/collections/${encodeURIComponent(collectionId)}`,
      { method: 'DELETE', headers: getStudentHeaders() },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر حذف المجموعة'));
    }
  }

  static async moveMyStudentSavedItem(
    itemId: string,
    collectionId: string | null,
  ): Promise<StudentSavedItemDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/saved-items/${encodeURIComponent(itemId)}/move`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ collectionId }),
      },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر نقل العنصر'));
    }
    return res.json();
  }

  static async createStudentWorkspaceSnapshot(
    studentReferenceId: string,
    label?: string,
  ): Promise<{ id: string; createdAt: string }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/${encodeURIComponent(studentReferenceId)}/snapshots`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ label }),
      },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر حفظ نسخة الإعدادات'));
    }
    return res.json();
  }

  static async createMyStudentWorkspaceSnapshot(
    label?: string,
  ): Promise<{ id: string; createdAt: string }> {
    const res = await apiFetch(`${API_BASE_URL}/student/snapshots`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ label }),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر حفظ نسخة الإعدادات'));
    }
    return res.json();
  }

  static async listMyStudentWorkspaceSnapshots(): Promise<StudentWorkspaceSnapshotDto[]> {
    const res = await apiFetch(`${API_BASE_URL}/student/snapshots`, {
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error('تعذر تحميل نسخ الإعدادات');
    return (await res.json()).data;
  }

  static async restoreMyStudentWorkspaceSnapshot(
    snapshotId: string,
    expectedVersion: number,
  ): Promise<StudentWorkspaceDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/snapshots/${encodeURIComponent(snapshotId)}/restore`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ expectedVersion }),
      },
    );
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر استعادة نسخة الإعدادات'));
    }
    return res.json();
  }

  static async resetMyStudentDashboardLayout(
    expectedVersion: number,
  ): Promise<StudentWorkspaceDto> {
    const res = await apiFetch(`${API_BASE_URL}/student/dashboard/layout/reset`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ expectedVersion }),
    });
    if (!res.ok) {
      throw new Error(await parseErrorMessage(res, 'تعذر إعادة ضبط التخطيط'));
    }
    return res.json();
  }

  static async clearMyRecentlyViewed(): Promise<void> {
    const res = await apiFetch(`${API_BASE_URL}/student/recently-viewed`, {
      method: 'DELETE',
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error('تعذر مسح العناصر المشاهدة مؤخرًا');
  }

  static async clearStudentSearchHistory(studentReferenceId: string): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/${encodeURIComponent(studentReferenceId)}/search-history`,
      { method: 'DELETE', headers: getStudentHeaders() },
    );
    if (!res.ok) throw new Error('تعذر مسح سجل البحث');
  }

  static async clearMyStudentSearchHistory(): Promise<void> {
    const res = await apiFetch(`${API_BASE_URL}/student/search-history`, {
      method: 'DELETE',
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error('تعذر مسح سجل البحث');
  }

  static async saveStudentItem(
    studentReferenceId: string,
    item: {
      entityType: string;
      entityId: string;
      entitySlug?: string | null;
      displayName?: string | null;
      notes?: string | null;
    },
  ): Promise<StudentSavedItemDto> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/${encodeURIComponent(studentReferenceId)}/saved-items`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(item),
      },
    );
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to save item',
      );
    }
    return res.json();
  }

  static async previewMajorCatalogText(payload: {
    catalogKind: string;
    dataText: string;
    sourceFileName?: string;
    sourceSystem?: string;
  }): Promise<any> {
    const res = await apiFetch(`${API_BASE_URL}/admin/imports/major-catalogs/preview`, {
      method: 'POST',
      headers: getAdminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to preview major catalog',
      );
    }
    return res.json();
  }

  static async importMajorCatalogFiles(payload: {
    catalogKind: string;
    sourceSystem?: string;
    files: Array<{ dataText: string; sourceFileName?: string; sourceSystem?: string }>;
  }): Promise<any> {
    const res = await apiFetch(`${API_BASE_URL}/admin/imports/major-catalogs/bulk`, {
      method: 'POST',
      headers: getAdminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to import major catalog files',
      );
    }
    return res.json();
  }

  static async previewMajorCatalogFiles(payload: {
    catalogKind: string;
    sourceSystem?: string;
    files: Array<{ dataText: string; sourceFileName?: string; sourceSystem?: string }>;
  }): Promise<any> {
    const res = await apiFetch(`${API_BASE_URL}/admin/imports/major-catalogs/bulk/preview`, {
      method: 'POST',
      headers: getAdminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to preview major catalog files',
      );
    }
    return res.json();
  }

  static async previewMajorDetailDossierText(payload: {
    catalogKind: string;
    dataText: string;
    sourceFileName?: string;
    sourceSystem?: string;
  }): Promise<any> {
    const res = await apiFetch(`${API_BASE_URL}/admin/imports/major-detail-dossiers/preview`, {
      method: 'POST',
      headers: getAdminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to preview major detail dossier',
      );
    }
    return res.json();
  }

  static async importMajorDetailDossierFiles(payload: {
    catalogKind: string;
    sourceSystem?: string;
    files: Array<{ dataText: string; sourceFileName?: string; sourceSystem?: string }>;
  }): Promise<any> {
    const res = await apiFetch(`${API_BASE_URL}/admin/imports/major-detail-dossiers/bulk`, {
      method: 'POST',
      headers: getAdminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to import major detail dossier files',
      );
    }
    return res.json();
  }

  static async previewMajorDetailDossierFiles(payload: {
    catalogKind: string;
    sourceSystem?: string;
    files: Array<{ dataText: string; sourceFileName?: string; sourceSystem?: string }>;
  }): Promise<any> {
    const res = await apiFetch(`${API_BASE_URL}/admin/imports/major-detail-dossiers/bulk/preview`, {
      method: 'POST',
      headers: getAdminHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to preview major detail dossier files',
      );
    }
    return res.json();
  }

  static async getAdminScholarships(
    filters: AdminScholarshipFilters,
  ): Promise<PaginatedResult<any>> {
    const params = new URLSearchParams();
    Object.entries(filters).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        params.append(key, value.toString());
      }
    });

    const res = await apiFetch(`${API_BASE_URL}/admin/scholarships?${params.toString()}`);
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch admin scholarships',
      );
    }
    return res.json();
  }

  static async getAdminScholarshipSummary(): Promise<AdminScholarshipSummary> {
    const res = await apiFetch(`${API_BASE_URL}/admin/scholarships/summary`);
    if (!res.ok)
      throw new Error(await parseErrorMessage(res, 'Failed to fetch scholarship summary'));
    return res.json();
  }

  static async getAdminScholarshipById(id: string): Promise<any> {
    const res = await apiFetch(`${API_BASE_URL}/admin/scholarships/${encodeURIComponent(id)}`);
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch scholarship',
      );
    }
    return res.json();
  }

  static async createAdminScholarship(payload: any): Promise<any> {
    const res = await apiFetch(`${API_BASE_URL}/admin/scholarships`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      if (errorData.details && Array.isArray(errorData.details)) {
        const issues = errorData.details.map((d: any) => d.message).join(' | ');
        throw new Error(issues || errorData.error || 'Failed to create scholarship');
      }
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to create scholarship',
      );
    }
    return res.json();
  }

  static async updateAdminScholarship(id: string, payload: any): Promise<any> {
    const res = await apiFetch(`${API_BASE_URL}/admin/scholarships/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to update scholarship',
      );
    }
    return res.json();
  }

  static async executeAdminScholarshipAction(id: string, action: string): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/admin/scholarships/${encodeURIComponent(id)}/${action}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
    );
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          `Failed to execute ${action}`,
      );
    }
  }

  static async importScholarships(
    dataText: string,
    sourceSystem = 'ADMIN_CONSOLE',
  ): Promise<{ batch: any; records: any[] }> {
    const res = await apiFetch(`${API_BASE_URL}/admin/scholarships/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ dataText, sourceSystem }),
    });
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to process import',
      );
    }
    return res.json();
  }

  static async getImportBatches(dataType?: string): Promise<any[]> {
    const suffix = dataType ? `?dataType=${encodeURIComponent(dataType)}` : '';
    const res = await apiFetch(`${API_BASE_URL}/admin/imports/batches${suffix}`);
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch import batches',
      );
    }
    return res.json();
  }

  static async getImportedRecords(params?: {
    batchId?: string;
    status?: string;
    page?: number;
    pageSize?: number;
  }): Promise<{ data: any[]; total: number; page: number; pageSize: number }> {
    const searchParams = new URLSearchParams();
    if (params?.batchId) searchParams.append('batchId', params.batchId);
    if (params?.status) searchParams.append('status', params.status);
    if (params?.page) searchParams.append('page', params.page.toString());
    if (params?.pageSize) searchParams.append('pageSize', params.pageSize.toString());

    const res = await apiFetch(
      `${API_BASE_URL}/admin/scholarships/imported-records?${searchParams.toString()}`,
    );
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to fetch imported records',
      );
    }
    return res.json();
  }

  static async promoteImportedRecord(recordId: string): Promise<any> {
    const res = await apiFetch(
      `${API_BASE_URL}/admin/scholarships/imported-records/${encodeURIComponent(recordId)}/promote`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
      },
    );
    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(
        (typeof errorData.error === 'string' ? errorData.error : errorData.error?.message) ||
          'Failed to promote imported record',
      );
    }
    return res.json();
  }

  // --- V9 Compliance Completion Student APIs ---

  static async patchMyStudentWorkspace(payload: Record<string, unknown>): Promise<StudentWorkspaceDto> {
    const res = await apiFetch(`${API_BASE_URL}/student/workspace`, {
      method: 'PATCH',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر حفظ التفضيلات'));
    return res.json();
  }

  static async patchMyStudentPrivacyConsent(payload: {
    expectedVersion: number;
    purpose: string;
    privacyPreferences: Partial<{
      retainSearchHistory: boolean;
      allowPersonalization: boolean;
      allowProductAnalytics: boolean;
      publicProfileEnabled: boolean;
    }>;
  }): Promise<{ workspaceVersion: number; afterPreferences: Record<string, boolean> }> {
    const res = await apiFetch(`${API_BASE_URL}/student/privacy-consent`, {
      method: 'PATCH',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(payload),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر حفظ موافقات الخصوصية'));
    return res.json();
  }

  static async getMyAccountSecurity(): Promise<{
    studentId: string;
    displayName: string | null;
    primaryEmail: string | null;
    isEmailVerified: boolean;
    primaryPhone: string | null;
    isPhoneVerified: boolean;
    pendingEmailChange: { id: string; newEmail: string; expiresAt: string | null; createdAt: string | null } | null;
    loginMethods: { hasPassword: boolean; hasGoogle: boolean; isGoogleOnly: boolean; canUnlinkGoogle: boolean };
    mfa: { enabled: boolean; recoveryCodesRemaining: number };
    sessions: Array<{
      id: string;
      familyId: string;
      deviceLabel: string;
      userAgent: string | null;
      ipAddress: string | null;
      createdAt: string | null;
      lastSeenAt: string | null;
      expiresAt: string | null;
      isCurrent: boolean;
    }>;
    securityAlerts: Array<{ id: string; title: string; message: string; occurredAt: string | null; readAt: string | null }>;
  }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/security`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحميل بيانات الأمان والحساب'));
    const body = await res.json();
    return body.data ?? body;
  }

  static async updateMyPhone(primaryPhone: string | null): Promise<{ primaryPhone: string | null; isPhoneVerified: boolean }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/phone`, {
      method: 'PUT',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ primaryPhone }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحديث رقم الهاتف'));
    return (await res.json()).data;
  }

  static async requestMyEmailChange(input: { newEmail: string; currentPassword?: string }): Promise<{
    requestId: string;
    pendingEmail: string;
    expiresAt: string;
    emailDispatched: boolean;
    devVerificationCode?: string;
  }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/email-change/request`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر طلب تغيير البريد الإلكتروني'));
    return (await res.json()).data;
  }

  static async confirmMyEmailChange(code: string): Promise<{ primaryEmail: string; isEmailVerified: boolean }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/email-change/confirm`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ code }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'رمز التأكيد غير صحيح أو منتهي الصلاحية'));
    return (await res.json()).data;
  }

  static async cancelMyEmailChange(): Promise<{ cancelled: boolean }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/email-change/cancel`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({}),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر إلغاء طلب تغيير البريد'));
    return (await res.json()).data;
  }

  static async changeMyPassword(input: { currentPassword: string; newPassword: string }): Promise<{ loginRequired: boolean }> {
    const res = await apiFetch(`${API_BASE_URL}/auth/change-password`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تغيير كلمة المرور'));
    const body = await res.json();
    return body.data ?? body;
  }

  static async setMyInitialPassword(newPassword: string): Promise<{ passwordSet: boolean }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/password/set`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ newPassword }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تعيين كلمة المرور'));
    return (await res.json()).data;
  }

  static async unlinkMyGoogleLogin(currentPassword: string): Promise<{ unlinked: boolean }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/login-methods/google`, {
      method: 'DELETE',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ currentPassword }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر فصل حساب Google'));
    return (await res.json()).data;
  }

  static async revokeMySession(sessionId: string): Promise<{ revoked: boolean }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/sessions/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر إنهاء الجلسة'));
    return (await res.json()).data;
  }

  static async revokeMyOtherSessions(): Promise<{ revokedCount: number }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/sessions/revoke-others`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({}),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر إنهاء الجلسات الأخرى'));
    return (await res.json()).data;
  }

  static async beginMyMfaEnroll(password: string): Promise<{ secret: string; otpauthUrl: string }> {
    const res = await apiFetch(`${API_BASE_URL}/auth/mfa/enroll`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ password }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر بدء تفعيل التحقق بخطوتين'));
    const body = await res.json();
    return body.data ?? body;
  }

  static async confirmMyMfaEnroll(code: string): Promise<{ enabled: boolean; loginRequired: boolean }> {
    const res = await apiFetch(`${API_BASE_URL}/auth/mfa/confirm`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ code }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'رمز التحقق غير صحيح'));
    const body = await res.json();
    return body.data ?? body;
  }

  static async disableMyMfa(input: { password: string; code: string }): Promise<{ enabled: boolean; loginRequired: boolean }> {
    const res = await apiFetch(`${API_BASE_URL}/auth/mfa/disable`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر إيقاف التحقق بخطوتين'));
    const body = await res.json();
    return body.data ?? body;
  }

  static async regenerateMyMfaRecoveryCodes(currentPassword?: string): Promise<{ codes: string[] }> {
    const res = await apiFetch(`${API_BASE_URL}/student/account/mfa/recovery-codes`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(currentPassword ? { currentPassword } : {}),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر إصدار رموز الاسترداد'));
    return (await res.json()).data;
  }

  static async listMyDocumentSharings(): Promise<
    Array<{
      id: string;
      shareKind: 'DOCUMENT_USAGE' | 'APPLICATION_BINDING';
      documentId: string;
      documentTitle: string;
      documentVersion: number;
      targetKind: string;
      targetId: string;
      targetLabel: string;
      requirementLabel: string | null;
      purpose: string;
      authorizedAudience: string;
      consentGrantedAt: string | null;
      consentRevokedAt: string | null;
      active: boolean;
      reviewStatus: string;
    }>
  > {
    const res = await apiFetch(`${API_BASE_URL}/student/privacy/document-sharings`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحميل سجل مشاركة المستندات'));
    return (await res.json()).data ?? [];
  }

  static async revokeMyDocumentSharing(
    shareId: string,
    shareKind: 'DOCUMENT_USAGE' | 'APPLICATION_BINDING',
  ): Promise<{ revoked: boolean }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/privacy/document-sharings/${encodeURIComponent(shareId)}/revoke`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ shareKind }),
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر سحب مشاركة المستند'));
    return (await res.json()).data;
  }

  static async listMyPrivacyRequests(): Promise<
    Array<{
      id: string;
      requestKind: 'DATA_EXPORT' | 'ACCOUNT_DELETION';
      status: string;
      reason: string | null;
      activeObligationsSnapshot: Record<string, unknown> | null;
      expiresAt: string | null;
      completedAt: string | null;
      cancelledAt: string | null;
      createdAt: string | null;
    }>
  > {
    const res = await apiFetch(`${API_BASE_URL}/student/privacy/requests`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحميل طلبات الخصوصية'));
    return (await res.json()).data ?? [];
  }

  static async requestMyDataExport(currentPassword?: string): Promise<{ id: string; status: string; expiresAt: string | null }> {
    const res = await apiFetch(`${API_BASE_URL}/student/privacy/data-export`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ confirm: true, ...(currentPassword ? { currentPassword } : {}) }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تجهيز نسخة البيانات'));
    return (await res.json()).data;
  }

  static async downloadMyDataExport(requestId: string): Promise<void> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/privacy/data-export/${encodeURIComponent(requestId)}/download`,
      { headers: getStudentHeaders(), cache: 'no-store' },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تنزيل نسخة البيانات'));
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'manaratak-my-data-export.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  static async requestMyAccountDeletion(input: {
    reason?: string;
    currentPassword?: string;
    policyAcknowledged: true;
  }): Promise<{ id: string; status: string; activeObligationsSnapshot: Record<string, unknown> | null }> {
    const res = await apiFetch(`${API_BASE_URL}/student/privacy/account-deletion`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر إرسال طلب حذف الحساب'));
    return (await res.json()).data;
  }

  static async cancelMyAccountDeletion(requestId: string): Promise<{ cancelled: boolean }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/privacy/account-deletion/${encodeURIComponent(requestId)}/cancel`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({}),
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر إلغاء طلب حذف الحساب'));
    return (await res.json()).data;
  }

  static async listMySearchHistory(): Promise<Array<{ id: string; query: string; searchedAt: string | null }>> {
    const res = await apiFetch(`${API_BASE_URL}/student/search-history`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) return [];
    return (await res.json()).data ?? [];
  }

  static async searchMyStudentAccount(input: {
    q: string;
    scopes?: string[];
    page?: number;
    pageSize?: number;
  }): Promise<{
    query: string;
    normalizedQuery: string;
    total: number;
    page: number;
    pageSize: number;
    hasMore: boolean;
    groups: Array<{ scope: string; count: number }>;
    items: Array<{
      id: string;
      scope: string;
      title: string;
      subtitle: string;
      referenceCode?: string | null;
      status?: string | null;
      targetTab: string;
      targetSubTab?: string | null;
      targetEntityId?: string | null;
      actionUrl: string;
      updatedAt?: string | null;
    }>;
  }> {
    const params = new URLSearchParams({ q: input.q });
    if (input.scopes?.length) params.set('scopes', input.scopes.join(','));
    if (input.page) params.set('page', String(input.page));
    if (input.pageSize) params.set('pageSize', String(input.pageSize));
    const res = await apiFetch(`${API_BASE_URL}/student/search?${params.toString()}`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تنفيذ البحث داخل الحساب'));
    return res.json();
  }

  static async listMySmartDocuments(): Promise<
    Array<{
      id: string;
      assetId: string | null;
      sourceKind: string;
      sourceReferenceId: string | null;
      documentType: string;
      title: string;
      originalFilename: string | null;
      mimeType: string | null;
      byteSize: number | null;
      relationType: 'ORIGINAL' | 'TRANSLATED' | 'CERTIFIED';
      relatedDocumentId: string | null;
      relatedDocumentTitle?: string | null;
      replacesDocumentId: string | null;
      version: number;
      isActiveVersion: boolean;
      versionHistory?: Array<{
        id: string;
        version: number;
        title: string;
        isActiveVersion: boolean;
        createdAt: string | null;
        assetId: string | null;
      }>;
      language: string | null;
      issuingAuthority: string | null;
      issuedAt: string | null;
      expiresAt: string | null;
      validityStatus: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | 'NO_EXPIRY';
      daysUntilExpiry: number | null;
      scanStatus: string;
      verificationStatus: string;
      verificationNotes: string | null;
      usages: Array<{
        id: string;
        shareKind: 'DOCUMENT_USAGE' | 'APPLICATION_BINDING';
        targetKind: string;
        targetId: string;
        targetLabel: string;
        documentVersion: number;
        requirementLabel: string | null;
        reviewStatus: string;
        active: boolean;
        consentGrantedAt: string | null;
      }>;
      usageCount: number;
      createdAt: string | null;
      updatedAt: string | null;
    }>
  > {
    const res = await apiFetch(`${API_BASE_URL}/student/documents`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحميل مركز المستندات'));
    return (await res.json()).data ?? [];
  }

  static async createMySmartDocument(input: {
    assetId: string;
    documentType: string;
    title: string;
    relationType?: 'ORIGINAL' | 'TRANSLATED' | 'CERTIFIED';
    relatedDocumentId?: string | null;
    language?: string | null;
    issuingAuthority?: string | null;
    issuedAt?: string | null;
    expiresAt?: string | null;
  }) {
    const res = await apiFetch(`${API_BASE_URL}/student/documents`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر حفظ بيانات المستند'));
    return (await res.json()).data;
  }

  static async updateMySmartDocument(
    documentId: string,
    input: {
      documentType: string;
      title: string;
      relationType?: 'ORIGINAL' | 'TRANSLATED' | 'CERTIFIED';
      relatedDocumentId?: string | null;
      language?: string | null;
      issuingAuthority?: string | null;
      issuedAt?: string | null;
      expiresAt?: string | null;
    },
  ) {
    const res = await apiFetch(`${API_BASE_URL}/student/documents/${encodeURIComponent(documentId)}`, {
      method: 'PATCH',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحديث بيانات المستند'));
    return (await res.json()).data;
  }

  static async replaceMySmartDocument(
    documentId: string,
    input: {
      newAssetId: string;
      title?: string;
      expiresAt?: string | null;
      language?: string | null;
      issuingAuthority?: string | null;
    },
  ) {
    const res = await apiFetch(
      `${API_BASE_URL}/student/documents/${encodeURIComponent(documentId)}/replace`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(input),
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر استبدال المستند بإصدار جديد'));
    return (await res.json()).data;
  }

  static async linkMyCertificateToDocuments(certificateId: string) {
    const res = await apiFetch(`${API_BASE_URL}/student/documents/from-certificate`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ certificateId }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر ربط الشهادة بمركز المستندات'));
    return (await res.json()).data;
  }

  static async linkMyDeliverableToDocuments(requestId: string, deliverableId: string, documentType?: string) {
    const res = await apiFetch(`${API_BASE_URL}/student/documents/from-deliverable`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ requestId, deliverableId, ...(documentType ? { documentType } : {}) }),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر حفظ المخرج في مستنداتي'));
    return (await res.json()).data;
  }

  static async listMyApplicationServiceLinks(): Promise<
    Array<{
      id: string;
      trackerId: string;
      serviceRequestId: string;
      serviceRequestPublicId: string;
      serviceTitle: string;
      serviceStatus: string;
      opportunityKind: string;
      opportunityId: string | null;
      opportunityTitle?: string | null;
      cycleId: string | null;
      createdAt: string | null;
    }>
  > {
    const res = await apiFetch(`${API_BASE_URL}/student/application-links`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) return [];
    return (await res.json()).data ?? [];
  }

  static async listMyServiceDrafts(): Promise<
    Array<{
      id: string;
      serviceKey: string | null;
      sourceType: string | null;
      sourceId: string | null;
      step: number;
      payload: Record<string, unknown>;
      updatedAt: string | null;
    }>
  > {
    const res = await apiFetch(`${API_BASE_URL}/student/services/drafts`, {
      cache: 'no-store',
      headers: getStudentHeaders(),
    });
    if (!res.ok) return [];
    return (await res.json()).data ?? [];
  }

  static async saveMyServiceDraft(input: {
    id?: string;
    serviceKey?: string | null;
    sourceType?: string | null;
    sourceId?: string | null;
    step: number;
    payload: Record<string, unknown>;
  }) {
    const res = await apiFetch(`${API_BASE_URL}/student/services/drafts`, {
      method: 'POST',
      headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify(input),
    });
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر حفظ مسودة الطلب'));
    return (await res.json()).data;
  }

  static async deleteMyServiceDraft(draftId: string): Promise<void> {
    await apiFetch(`${API_BASE_URL}/student/services/drafts/${encodeURIComponent(draftId)}`, {
      method: 'DELETE',
      headers: getStudentHeaders(),
    });
  }

  static async getMyServiceRequestV9Details(requestId: string): Promise<{
    subItems: Array<{
      id: string;
      parentRequestId: string;
      serviceId: string;
      serviceTitle: string;
      requirementKey: string | null;
      status: string;
      assignedStaffId: string | null;
      manaratakFeeMinor: number;
      externalFeeMinor: number;
      currencyCode: string;
      pricingMode: string;
      deliverableId?: string | null;
      deliverable?: {
        id: string;
        filename: string;
        version: number;
        deliveredAt: string | null;
      } | null;
      linkedDocumentId?: string | null;
      notes: string | null;
    }>;
    quotes: Array<{
      id: string;
      version: number;
      status: string;
      currencyCode: string;
      manaratakFeeMinor: number;
      externalFeeMinor: number;
      totalMinor: number;
      lineItems: Array<{ label: string; kind: string; amountMinor: number }>;
      notes: string | null;
      proposedAt: string | null;
      decidedAt: string | null;
    }>;
    activeQuote: {
      id: string;
      version: number;
      status: string;
      currencyCode: string;
      manaratakFeeMinor: number;
      externalFeeMinor: number;
      totalMinor: number;
      lineItems: Array<{ label: string; kind: string; amountMinor: number }>;
      notes: string | null;
      proposedAt: string | null;
      decidedAt: string | null;
    } | null;
    applicationLink: {
      id: string;
      trackerId: string;
      opportunityKind: string;
      opportunityId: string | null;
      opportunityTitle?: string | null;
      cycleId: string | null;
      tracker: {
        id: string;
        scholarshipId: string;
        scholarshipSlug: string | null;
        opportunityKind?: string;
        opportunityTitle?: string | null;
        cycleReferenceId?: string | null;
        stage: string;
        status: string;
        deadlineAt: string | null;
      } | null;
    } | null;
    requirementReviews: Array<{
      id: string;
      requirementKey: string;
      requirementLabel: string;
      requirementSource: string;
      required: boolean;
      documentId: string | null;
      documentTitle?: string | null;
      documentVersion?: number | null;
      documentRelationType?: string | null;
      documentValidityStatus?: string | null;
      sharingRevoked?: boolean;
      assetId: string | null;
      status: string;
      reviewReason: string | null;
      reviewedAt: string | null;
    }>;
    deliverables: StudentServiceDeliverableDto[];
  }> {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/v9-details`,
      { cache: 'no-store', headers: getStudentHeaders() },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تحميل تفاصيل الطلب الموسعة'));
    return (await res.json()).data;
  }

  static async decideMyServiceRequestQuote(
    requestId: string,
    quoteId: string,
    decision: 'ACCEPTED' | 'DECLINED',
    note?: string,
  ) {
    const res = await apiFetch(
      `${API_BASE_URL}/student/services/requests/${encodeURIComponent(requestId)}/quotes/${encodeURIComponent(quoteId)}/decide`,
      {
        method: 'POST',
        headers: getStudentHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ decision, ...(note ? { note } : {}) }),
      },
    );
    if (!res.ok) throw new Error(await parseErrorMessage(res, 'تعذر تسجيل قرارك على عرض السعر'));
    return (await res.json()).data;
  }

}
