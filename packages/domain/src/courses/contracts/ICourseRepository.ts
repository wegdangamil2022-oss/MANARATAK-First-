import type { AtomicPersistenceContext } from '../../event-foundation/outbox/TransactionalOutbox';
import { CourseAccessType } from '../enums/CourseAccessType';
import { CourseImportCompletenessState } from '../enums/CourseImportCompletenessState';
import { CourseOriginType } from '../enums/CourseOriginType';
import { CourseStatus } from '../enums/CourseStatus';
import { CreateCourseDto, CourseDto } from '../entities/Course';
import { PublicCourseFilters } from './PublicCourseFilters';

export interface CourseFilters {
  /** Internal owner-scoped read boundary, never a public catalog query parameter. */
  courseId?: string;
  search?: string;
  externalProviderId?: string;
  majorId?: string;
  /** Approved academic field, including active descendants. */
  taxonomyNodeId?: string;
  relationshipState?: 'CLASSIFIED' | 'UNCLASSIFIED' | 'HAS_MAJORS' | 'NO_MAJORS';
  category?: string;
  learningLanguage?: string;
  difficultyLevel?: string;
  isFreeCertificate?: boolean;
  studyAccess?: 'FREE' | 'PAID' | 'UNKNOWN';
  certificateState?: 'FREE' | 'NON_FREE' | 'UNAVAILABLE' | 'UNKNOWN';
  linkHealth?: 'VERIFIED' | 'BROKEN' | 'NEEDS_REVIEW' | 'UNKNOWN';
  sort?: 'UPDATED_DESC' | 'UPDATED_ASC' | 'NAME_ASC' | 'NAME_DESC' | 'STATUS_ASC';
  includeStatistics?: boolean;
  /** Native learning cohort: UTC enrollment dates, inclusive from / exclusive to. */
  cohortFrom?: string;
  cohortTo?: string;
  hasEnrollments?: boolean;
  instructor?: string;

  status?: CourseStatus;
  completenessStatus?: CourseImportCompletenessState;
  accessType?: CourseAccessType;
  originType?: CourseOriginType;
  platformName?: string;
  page?: number;
  pageSize?: number;
}

export interface PaginatedCourseResult<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasMore?: boolean;
  externalOverview?: { incomplete: number; broken: number; needsVerification: number; ready: number; archived: number };
  nativeLearning?: {
    scope: 'FILTERED_ENROLLMENT_COHORT'; asOf: string; cohortFrom: string | null; cohortTo: string | null;
    eligibleStatuses: readonly string[]; totals: NativeCourseLearningCounts;
    byCourse: Record<string, NativeCourseLearningCounts>;
  };
  nextCursor?: string | null;
  statistics?: {
    scope: 'FILTERED'; total: number; published: number; needsReview: number; drafts: number;
    native: number; external: number; legacyPaidOrigin: number;
  };
}

export interface NativeCourseLearningCounts {
  enrollments: number; uniqueStudents: number; eligibleEnrollments: number; started: number; completions: number;
  averageProgress: number | null; completionRate: number | null;
}

export interface UpdateCourseDto {
  displayName?: string;
  accessType?: CourseAccessType;
  originType?: CourseOriginType;
  directCourseUrl?: string;
  completenessStatus?: CourseImportCompletenessState;

  externalProviderId?: string | null;
  originalSourceTitle?: string | null;
  isStudyFree?: boolean | null;
  isFreeCertificate?: boolean | null;
  certificateType?: string | null;
  learningLanguageRaw?: string | null;
  studyLevelRaw?: string | null;
  studyDurationRaw?: string | null;
  shortCourseTopicsRaw?: string | null;

  platformName?: string | null;
  providerName?: string | null;
  learningLanguage?: string | null;
  studyDuration?: string | null;
  certificateAvailable?: boolean | null;
  category?: string | null;
  difficultyLevel?: string | null;
  sourceUrl?: string | null;
  officialSourceUrl?: string | null;
  thumbnailAssetId?: string | null;

  optionalFields?: Record<string, unknown>;
}

export interface ICourseRepository {
  isPubliclyEligible?(id:string):Promise<boolean>;
  stampVersionActor?(id:string,version:number,actorId:string):Promise<void>;
  assertCurrentVersion?(id: string, expectedVersion: number): Promise<void>;
  lockPublicationReferences?(id: string): Promise<void>;
  create(data: CreateCourseDto): Promise<CourseDto>;
  update(id: string, data: UpdateCourseDto): Promise<CourseDto>;
  findByDedupKey(dedupKey: string): Promise<CourseDto | null>;
  findById(id: string): Promise<CourseDto | null>;
  findByPublicId(publicId: string): Promise<CourseDto | null>;
  findBySlug(slug: string): Promise<CourseDto | null>;
  findPublishedBySlug(slug: string): Promise<CourseDto | null>;
  updateStatus(id: string, status: CourseStatus): Promise<void>;
  updateImportLink(id: string, sourceImportRecordId: string): Promise<void>;
  listByStatus(status: CourseStatus): Promise<CourseDto[]>;
  list(filters: CourseFilters): Promise<PaginatedCourseResult<CourseDto>>;
  catalogOptions?(input: { field: 'learningLanguage' | 'difficultyLevel'; originType?: CourseOriginType; search?: string; page: number }): Promise<{ data: string[]; hasMore: boolean }>;
  listPublished(filters: PublicCourseFilters): Promise<PaginatedCourseResult<CourseDto>>;
  listPublishedFacets?(filters?: { originType?: CourseOriginType; taxonomyNodeId?: string }): Promise<import('./PublicCourseFilters').PublicCourseFacetsDto>;
}

export interface ITransactionalCourseRepository extends ICourseRepository {
  withTransaction(context: AtomicPersistenceContext): ICourseRepository;
}
