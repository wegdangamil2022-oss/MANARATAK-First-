export enum StudentWorkspaceStatus {
  INITIALIZING = 'INITIALIZING',
  ACTIVE = 'ACTIVE',
  SUSPENDED = 'SUSPENDED',
  ARCHIVED = 'ARCHIVED',
}

export enum StudentSavedItemType {
  COURSE = 'COURSE',
  SCHOLARSHIP = 'SCHOLARSHIP',
  UNIVERSITY = 'UNIVERSITY',
  MAJOR = 'MAJOR',
  STUDY_DESTINATION = 'STUDY_DESTINATION',
  CAREER = 'CAREER',
  CERTIFICATE = 'CERTIFICATE',
  STUDENT_TOOL = 'STUDENT_TOOL',
  CMS_CONTENT = 'CMS_CONTENT',
  INTERNATIONAL_TEST = 'INTERNATIONAL_TEST',
  SERVICE = 'SERVICE',
}

export enum StudentCollectionType {
  PERSONAL = 'PERSONAL',
  SMART = 'SMART',
  FAVORITES = 'FAVORITES',
}

export type StudentWorkspaceDevice = 'DESKTOP' | 'TABLET' | 'MOBILE';

export interface StudentPrivacyPreferences {
  retainSearchHistory: boolean;
  allowPersonalization: boolean;
  allowProductAnalytics: boolean;
  publicProfileEnabled: boolean;
}


export interface StudentPrivacyConsentDecisionDto {
  id: string;
  studentReferenceId: string;
  workspaceVersion: number;
  actorId: string;
  actorType: 'USER' | 'SYSTEM';
  purpose: string;
  source: string;
  beforePreferences: StudentPrivacyPreferences;
  afterPreferences: StudentPrivacyPreferences;
  changedFields: string[];
  decidedAt: Date;
}

export interface UpdateStudentPrivacyConsentDto {
  studentReferenceId: string;
  expectedVersion: number;
  privacyPreferences: StudentPrivacyPreferences;
  actorId: string;
  actorType?: 'USER' | 'SYSTEM';
  purpose: string;
  source?: string;
  correlationId?: string | null;
}

export interface StudentAccessibilityPreferences {
  textScale: 'SMALL' | 'DEFAULT' | 'LARGE';
  reduceMotion: boolean;
  highContrast: boolean;
}

export interface StudentNotificationPreferences {
  inApp: boolean;
  email: boolean;
  push: boolean;
  learning: boolean;
  certificates: boolean;
  scholarships: boolean;
  payments: boolean;
  messages?: boolean;
  services?: boolean;
  marketing?: boolean;
}

export interface StudentWorkspaceDto {
  id: string;
  studentReferenceId: string;
  status: StudentWorkspaceStatus;
  version: number;
  displayName?: string | null;
  preferredLanguage?: string | null;
  timezone?: string | null;
  theme?: string | null;
  avatarAssetId?: string | null;
  layoutPreferences?: Record<string, unknown> | null;
  notificationMatrix?: StudentNotificationPreferences | null;
  privacyPreferences?: StudentPrivacyPreferences | null;
  accessibilityPreferences?: StudentAccessibilityPreferences | null;
  metadata?: Record<string, unknown> | null;
  lastActiveAt?: Date | null;
  suspendedAt?: Date | null;
  archivedAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface UpsertStudentWorkspaceDto {
  studentReferenceId: string;
  expectedVersion?: number;
  status?: StudentWorkspaceStatus;
  displayName?: string | null;
  preferredLanguage?: string | null;
  timezone?: string | null;
  theme?: string | null;
  avatarAssetId?: string | null;
  layoutPreferences?: Record<string, unknown> | null;
  notificationMatrix?: Partial<StudentNotificationPreferences> | null;
  privacyPreferences?: StudentPrivacyPreferences | null;
  accessibilityPreferences?: Partial<StudentAccessibilityPreferences> | null;
  metadata?: Record<string, unknown> | null;
}

export interface StudentSavedItemDto {
  id: string;
  studentReferenceId: string;
  collectionId?: string | null;
  entityType: StudentSavedItemType;
  entityId: string;
  entitySlug?: string | null;
  displayName?: string | null;
  notes?: string | null;
  metadata?: Record<string, unknown> | null;
  savedAt: Date;
  updatedAt: Date;
}

export interface SaveStudentItemDto {
  studentReferenceId: string;
  collectionId?: string | null;
  entityType: StudentSavedItemType;
  entityId: string;
  entitySlug?: string | null;
  displayName?: string | null;
  notes?: string | null;
  metadata?: Record<string, unknown> | null;
}

export interface StudentSavedCollectionDto {
  id: string;
  studentReferenceId: string;
  name: string;
  description?: string | null;
  type: StudentCollectionType;
  color?: string | null;
  icon?: string | null;
  itemCount: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface StudentTimelineEntryDto {
  id: string;
  studentReferenceId: string;
  eventType: string;
  title: string;
  description?: string | null;
  sourceDomain: string;
  sourceReferenceId?: string | null;
  metadata?: Record<string, unknown> | null;
  occurredAt: Date;
}

export interface StudentRecentActivityDto {
  id: string;
  studentReferenceId: string;
  activityType: string;
  title: string;
  entityType?: string | null;
  entityId?: string | null;
  entitySlug?: string | null;
  metadata?: Record<string, unknown> | null;
  occurredAt: Date;
}

export interface StudentRecentlyViewedDto {
  id: string;
  studentReferenceId: string;
  entityType: StudentSavedItemType;
  entityId: string;
  entitySlug?: string | null;
  viewedAt: Date;
}

export interface StudentWorkspaceSnapshotDto {
  id: string;
  studentReferenceId: string;
  label?: string | null;
  workspaceVersion: number;
  createdAt: Date;
}

export interface StudentWidgetDefinitionDto {
  key: string;
  labelAr: string;
  labelEn: string;
  descriptionAr: string;
  supportedDevices: StudentWorkspaceDevice[];
  defaultVisible: boolean;
  capability?: string;
  minColumnSpan: number;
  maxColumnSpan: number;
}

export interface IStudentWorkspaceDeliveryCache {
  getDashboard(studentReferenceId: string): Promise<StudentDashboardSummaryDto | null>;
  setDashboard(studentReferenceId: string, dashboard: StudentDashboardSummaryDto): Promise<void>;
  invalidate(studentReferenceId: string, reason: string): Promise<void>;
}

export interface StudentCourseProgressDto {
  enrollmentId: string;
  courseId: string;
  courseSlug: string;
  courseName: string;
  status: string;
  progressPercentage: number;
  enrolledAt: Date;
  lastAccessedAt?: Date | null;
  completedAt?: Date | null;
}

export interface StudentCertificateProjectionDto {
  verificationUrl?: string;
  id: string;
  publicId: string;
  serialNumber: string;
  verificationCode: string;
  status: string;
  courseDisplayName: string;
  issuedAt: Date;
  expiresAt?: Date | null;
  certificatePdfAssetId?: string | null;
  previewImageAssetId?: string | null;
}

export interface StudentNotificationProjectionDto {
  id: string;
  category: string;
  title: string;
  message: string;
  actionUrl?: string | null;
  readAt?: Date | null;
  occurredAt: Date;
}

export type { StudentWorkspaceIntegrationEventDto } from './StudentIntegrationEvent';
import type { StudentWorkspaceIntegrationEventDto } from './StudentIntegrationEvent';

export interface StudentQuickActionDto {
  id: string;
  label: string;
  description: string;
  href: string;
  priority: number;
  kind: 'LEARNING' | 'CERTIFICATE' | 'DISCOVERY' | 'PAYMENT' | 'PROFILE';
}

export interface StudentPersonalStatisticsDto {
  savedItems: number;
  activeCourses: number;
  completedCourses: number;
  averageCourseProgress: number;
  certificates: number;
  unreadNotifications: number;
}

export type StudentCapabilityState = 'AVAILABLE' | 'DEGRADED' | 'NOT_CONFIGURED';

export interface StudentDashboardSummaryDto {
  workspace: StudentWorkspaceDto;
  savedItems: StudentSavedItemDto[];
  collections: StudentSavedCollectionDto[];
  timeline: StudentTimelineEntryDto[];
  recentActivity: StudentRecentActivityDto[];
  recentlyViewed: StudentRecentlyViewedDto[];
  widgetRegistry: StudentWidgetDefinitionDto[];
  courseEnrollments: StudentCourseProgressDto[];
  certificates: StudentCertificateProjectionDto[];
  notifications: StudentNotificationProjectionDto[];
  quickActions: StudentQuickActionDto[];
  statistics: StudentPersonalStatisticsDto;
  certificateCount: number;
  activeCourseEnrollmentCount: number;
  completedCourseEnrollmentCount: number;
  capabilityStatus: Record<string, StudentCapabilityState>;
  partialFailures: string[];
}

export interface StudentSupportWorkspaceSummaryDto {
  studentReferenceId: string;
  status: StudentWorkspaceStatus;
  version: number;
  displayName?: string | null;
  preferredLanguage?: string | null;
  timezone?: string | null;
  lastActiveAt?: Date | null;
  updatedAt: Date;
}

export interface StudentSupportWorkspacePageDto {
  total?: number;
  items: StudentSupportWorkspaceSummaryDto[];
  nextCursor: string | null;
  hasMore: boolean;
}

export interface StudentSupportWorkspaceDetailDto extends StudentSupportWorkspaceSummaryDto {
  ownerPages?: Partial<Record<'learning'|'certificates'|'services', {hasMore:boolean;nextCursor:string|null;nextPage?:number|null}>>;
  savedSummary?: Array<{entityType:string;count:number}>;
  activeApplicationCount?: number;
  serviceRequestCount?: number | null;
  recentServiceRequests?: Array<{id:string;publicId:string;status:string;createdAt:Date|string;updatedAt:Date|string}>;
  ownerReadStatus?: {learning:'AVAILABLE'|'DEGRADED'|'RESTRICTED'|'TRUNCATED';certificates:'AVAILABLE'|'DEGRADED'|'RESTRICTED'|'TRUNCATED';services:'AVAILABLE'|'DEGRADED'|'RESTRICTED'};
  ownerReadProvenance?: {
    learning: {source:'P13';queriedAt:string;returned:number;limit:number;complete:boolean;countSource?:'LIVE_OWNER';freshness?:'OWNER_READ';lastSyncedAt?:null} | null;
    certificates: {source:'P14';queriedAt:string;returned:number;limit:number;complete:boolean;countSource?:'LIVE_OWNER';freshness?:'OWNER_READ';lastSyncedAt?:null} | null;
    services: {source:'P20';queriedAt:string;returned:number;limit:number;complete:boolean;countSource?:'LIVE_OWNER';freshness?:'OWNER_READ';lastSyncedAt?:null} | null;
  };
  learning?: StudentCourseProgressDto[];
  certificates?: Array<Pick<StudentCertificateProjectionDto,
      | 'id'|'publicId'|'serialNumber'|'verificationCode'|'status'|'courseDisplayName'|'issuedAt'|'expiresAt'>>;

  provisioningHealth: {
    state: 'HEALTHY' | 'PENDING' | 'FAILED';
    pendingEventCount: number;
    failedEventCount: number;
    lastEventAt?: Date | null;
    lastFailureCode?: string | null;
  };
  consentAudit: {
    hasDecision: boolean;
    lastDecidedAt?: Date | null;
  };
  linkedSummaries: {
    activeCourseCount: number | null;
    certificateCount: number | null;
    unreadNotificationCount: number;
  };
}

export type StudentApplicationTrackerStatus = 'ACTIVE' | 'ARCHIVED';

export interface StudentApplicationChecklistItemDto {
  id: string; trackerId: string; label: string; completed: boolean; position: number; completedAt?: Date | null; createdAt: Date; updatedAt: Date;
}

export interface StudentApplicationTrackerDto {
  cycleReferenceId?: string; ownerSnapshot?: Record<string, unknown> | null;
  id: string; studentReferenceId: string; scholarshipId: string; scholarshipSlug?: string | null;
  stage: string; notes?: string | null; deadlineAt?: Date | null; status: StudentApplicationTrackerStatus; version: number;
  checklist: StudentApplicationChecklistItemDto[]; createdAt: Date; updatedAt: Date; archivedAt?: Date | null;
}

export interface CreateStudentApplicationTrackerDto {
  cycleId?: string; cycleReferenceId?: string; ownerSnapshot?: Record<string, unknown> | null;
  studentReferenceId: string; scholarshipId: string; scholarshipSlug?: string | null; stage?: string; notes?: string | null; deadlineAt?: Date | null; checklistLabels?: string[];
}
export interface UpdateStudentApplicationTrackerDto {
  expectedVersion: number; stage?: string; notes?: string | null; deadlineAt?: Date | null;
}

export interface StudentSupportApplicationTrackerPage {
  items: Array<{
    id: string;
    scholarshipId: string;
    stage: string;
    status: StudentApplicationTrackerStatus;
    deadlineAt: Date | null;
    updatedAt: Date;
  }>;
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
}

export interface StudentSupportTrackerHistoryPage {
  items:Array<{eventType:string;occurredAt:Date;version:number;status:string}>;
  hasMore:boolean;
  nextCursor:string|null;
}

export interface StudentDocumentAttestation {verdict:'VERIFIED'|'REJECTED';reviewedBy:string;reviewedAt:string;assetId:string;checksumSha256:string;ownerVersionId:string;cycleId:string;evidenceReference:string;validUntil:string;}
export interface StudentApplicationDocumentBindingDto {
 reviewConsentGrantedAt?:Date|null;reviewConsentUntil?:Date|null;attestation?:StudentDocumentAttestation|null;
 id: string; trackerId: string; requirementId: string; assetId: string; ownerVersionId: string;
 requirementSnapshot: Record<string, unknown>; consentGrantedAt: Date; expiresAt: Date | null; retentionUntil: Date;
}
export interface IStudentApplicationTrackerRepository {
 setDocumentReviewConsent?(studentReferenceId:string,trackerId:string,requirementId:string,expectedVersion:number,granted:boolean):Promise<void>;
 listPendingDocumentReviews?(after?:string):Promise<{items:Array<{id:string;requirementName:string;consentUntil:Date}>;hasMore:boolean;nextCursor:string|null}>;
 findDocumentReview?(bindingId:string):Promise<{binding:StudentApplicationDocumentBindingDto;tracker:StudentApplicationTrackerDto}|null>;
 recordDocumentReviewAccess?(bindingId:string,expectedVersion:number,actorId:string):Promise<void>;
 saveDocumentAttestation?(bindingId:string,expectedVersion:number,attestation:StudentDocumentAttestation,reason:string):Promise<void>;

 removeDocumentBinding?(studentReferenceId: string, trackerId: string, requirementId: string, expectedVersion: number): Promise<void>;
 purgeExpiredDocumentBindings?(limit: number): Promise<number>;
 listDocumentBindings?(studentReferenceId: string, trackerId: string): Promise<StudentApplicationDocumentBindingDto[]>;
 saveDocumentBinding?(studentReferenceId: string, trackerId: string, expectedVersion: number, binding: Omit<StudentApplicationDocumentBindingDto, 'id' | 'trackerId'>): Promise<StudentApplicationDocumentBindingDto>;

  /** Internal bounded P15 pull reconciliation; never exposed as a public/student list. */
  listOwnerReconciliationPage?(
    cursor?: string,
    limit?: number,
  ): Promise<{
    items: Array<
      Pick<StudentApplicationTrackerDto, 'id' | 'studentReferenceId' | 'scholarshipId' | 'version' | 'cycleReferenceId'>
    >;
    nextCursor: string | null;
  }>;
  reconcileOwnerFacts?(
    studentReferenceId: string,
    trackerId: string,
    expectedVersion: number,
    owner: { scholarshipId: string; slug: string | null; deadlineAt: Date | null },
  ): Promise<boolean>;
  listSupportHistory(studentReferenceId:string,trackerId:string,limit?:number,cursor?:string):Promise<StudentSupportTrackerHistoryPage>;
  listSupportPage(studentReferenceId: string, input: { limit?: number; cursor?: string }): Promise<StudentSupportApplicationTrackerPage>;
  create(data: CreateStudentApplicationTrackerDto): Promise<StudentApplicationTrackerDto>;
  list(studentReferenceId: string): Promise<StudentApplicationTrackerDto[]>;
  findById(studentReferenceId: string, trackerId: string): Promise<StudentApplicationTrackerDto | null>;
  update(studentReferenceId: string, trackerId: string, data: UpdateStudentApplicationTrackerDto): Promise<StudentApplicationTrackerDto>;
  setChecklistItem(studentReferenceId: string, trackerId: string, itemId: string, completed: boolean, expectedVersion: number): Promise<StudentApplicationTrackerDto>;
  archive(studentReferenceId: string, trackerId: string, expectedVersion: number): Promise<StudentApplicationTrackerDto>;
  remove(studentReferenceId: string, trackerId: string): Promise<void>;
}

export interface StudentApplicationScholarshipOwnerDto {
  publicId?:string;ownerRevision?:number;ownerEffectiveAt?:string;
  referenceState?:import('../scholarships/contracts').ScholarshipReferenceState;
  requirements?: Array<{ id: string; displayName: string; required: boolean }>;
  cycleId?: string | null; cycleKey?: string | null; ownerVersionId?: string | null; cycles?: Array<{id: string; cycleKey: string; closesAt: Date | null}>;
  id: string; slug?: string | null; displayName: string; country?: string | null; deadlineAt?: Date | null; lifecycleStatus?: string | null; available: boolean;
}
export interface IStudentApplicationScholarshipGateway { resolve(scholarshipId: string, cycleId?: string): Promise<StudentApplicationScholarshipOwnerDto | null>; }
export interface IStudentApplicationReminderGateway {
  schedule(input: { trackerId: string; trackerVersion: number; studentReferenceId: string; scholarshipId: string; deadlineAt: Date }): Promise<void>;
  cancel(trackerId: string, trackerVersion: number): Promise<void>;
}

export type StudentSupportOwnerDomain = 'learning' | 'certificates' | 'services';
export type StudentSupportTriageKind = 'SYNC_FAILED' | 'SYNC_PENDING' | 'APPLICATION_OVERDUE' | 'OWNER_DEGRADED';
export interface StudentSupportTriageFilters {
  kind: StudentSupportTriageKind;
  status?: StudentWorkspaceStatus;
  from?: Date;
  to?: Date;
  ownerDomain?: StudentSupportOwnerDomain;
  limit?: number;
  cursor?: string;
}
export interface StudentSupportOwnerReadObservation {
  studentReferenceId: string;
  ownerDomain: StudentSupportOwnerDomain;
  status: 'AVAILABLE' | 'DEGRADED';
  checkedAt: Date;
}

export interface StudentSupportTriagePageDto {
  items: Array<{
    studentReferenceId: string;
    status: StudentWorkspaceStatus;
    version: number;
    updatedAt: Date;
    triageKind: StudentSupportTriageKind;
    observedAt?: Date | null;
  }>;
  total: number;
  hasMore: boolean;
  nextCursor: string | null;
  coverage?: 'OBSERVED_OWNER_READS';
  ownerDomain?: StudentSupportOwnerDomain;
}

export interface IStudentWorkspaceRepository {
  savePrivateToolResult?(input: {
    studentReferenceId: string;
    executionId: string;
    toolKey: string;
    result: unknown;
  }): Promise<{ savedReference: string }>;
  inspectPrivateToolResult?(studentReferenceId:string,executionId:string):Promise<{savedReference:string;toolKey:string}|null>;
  readPrivateToolResult?(studentReferenceId: string, savedReference: string): Promise<unknown>;
  /** Only P15-owned inbox/tracker filters; no automatic P13/P14/P20 read. */
  listSupportTriage(input:StudentSupportTriageFilters):Promise<StudentSupportTriagePageDto>;
  recordSupportOwnerReadObservation?(input: StudentSupportOwnerReadObservation): Promise<void>;
  markNotificationRead?(studentReferenceId: string, notificationId: string): Promise<void>;
  findWorkspace(studentReferenceId: string): Promise<StudentWorkspaceDto | null>;
  listSupportWorkspaces(input: { query?: string; status?: StudentWorkspaceStatus; limit?: number; cursor?: string }): Promise<StudentSupportWorkspacePageDto>;
  getSupportWorkspaceDetail(studentReferenceId: string): Promise<StudentSupportWorkspaceDetailDto | null>;
  upsertWorkspace(data: UpsertStudentWorkspaceDto): Promise<StudentWorkspaceDto>;
  updatePrivacyConsent(data: UpdateStudentPrivacyConsentDto): Promise<StudentPrivacyConsentDecisionDto>;
  getDashboardSummary(studentReferenceId: string): Promise<StudentDashboardSummaryDto | null>;
  saveItem(data: SaveStudentItemDto): Promise<StudentSavedItemDto>;
  removeSavedItem(
    studentReferenceId: string,
    entityType: StudentSavedItemType,
    entityId: string,
  ): Promise<void>;
  listSavedItems(studentReferenceId: string): Promise<StudentSavedItemDto[]>;
  createCollection(data: {
    studentReferenceId: string;
    name: string;
    description?: string | null;
    color?: string | null;
    icon?: string | null;
  }): Promise<StudentSavedCollectionDto>;
  listCollections(studentReferenceId: string): Promise<StudentSavedCollectionDto[]>;
  updateCollection(
    studentReferenceId: string,
    collectionId: string,
    data: { name?: string; description?: string | null; color?: string | null; icon?: string | null },
  ): Promise<StudentSavedCollectionDto>;
  deleteCollection(studentReferenceId: string, collectionId: string): Promise<void>;
  moveSavedItem(
    studentReferenceId: string,
    itemId: string,
    collectionId: string | null,
  ): Promise<StudentSavedItemDto>;
  appendActivity(
    data: Omit<StudentRecentActivityDto, 'id' | 'occurredAt'>,
  ): Promise<StudentRecentActivityDto>;
  appendTimeline(
    data: Omit<StudentTimelineEntryDto, 'id' | 'occurredAt'>,
  ): Promise<StudentTimelineEntryDto>;
  recordSearch(studentReferenceId: string, query: string): Promise<void>;
  clearSearchHistory(studentReferenceId: string): Promise<void>;
  recordRecentlyViewed(data: {
    studentReferenceId: string;
    entityType: StudentSavedItemType;
    entityId: string;
    entitySlug?: string | null;
  }): Promise<StudentRecentlyViewedDto | null>;
  listRecentlyViewed(studentReferenceId: string): Promise<StudentRecentlyViewedDto[]>;
  clearRecentlyViewed(studentReferenceId: string): Promise<void>;
  createSnapshot(
    studentReferenceId: string,
    label?: string | null,
  ): Promise<{ id: string; createdAt: Date }>;
  listSnapshots(studentReferenceId: string): Promise<StudentWorkspaceSnapshotDto[]>;
  restoreSnapshot(
    studentReferenceId: string,
    snapshotId: string,
    expectedVersion: number,
  ): Promise<StudentWorkspaceDto>;
  resetLayout(studentReferenceId: string, expectedVersion: number, supportActor?: { actorId: string; reason: string; correlationId?: string }): Promise<StudentWorkspaceDto>;
  ingestIntegrationEvent(event: StudentWorkspaceIntegrationEventDto): Promise<boolean>;
  /** Trusted, bounded recovery of source events parked during Identity suspension. */
  replayParkedEvents(limit?: number): Promise<{ processed: number; failed: number }>;
}

/** P8 cross-domain read contract: Phase 15 stores only references; owner domains hydrate display truth. */
export interface StudentSavedItemOwnerReadModel {
  referenceState?:import('../scholarships/contracts').ScholarshipReferenceState;
  visibility?:'PUBLIC'|'STUDENT_PRIVATE';
  privateReference?:string;
  ownerType: StudentSavedItemType;
  ownerId: string;
  publicId?: string;
  slug?: string;
  displayName?: string;
  lifecycleStatus?: string;
  available: boolean;
}
export interface HydratedStudentSavedItemDto {
  savedItem: StudentSavedItemDto;
  owner: StudentSavedItemOwnerReadModel | null;
}
export interface IStudentSavedItemHydrationGateway {
  supports(entityType: StudentSavedItemType): boolean;
  hydrate(item: StudentSavedItemDto, context?: 'CANONICALIZE_NEW_SAVE'): Promise<StudentSavedItemOwnerReadModel | null>;
}

/** P7/P13 owner-read contracts: P15 composes learning/certificate truth but does not own it. */
export interface StudentOwnerPage<T> { items:T[]; nextCursor:string|null; }
export interface IStudentLearningReadGateway {
  listForStudent(studentReferenceId: string, maxRows?: number): Promise<StudentCourseProgressDto[]>;
  /** Internal owner-only keyset page; cursor never exposed on support HTTP APIs. */
  listPageForStudent?(studentReferenceId:string, limit:number, cursor?:string):Promise<StudentOwnerPage<StudentCourseProgressDto>>;
}

export interface IStudentCertificateReadGateway {
  listForStudent(studentReferenceId: string, maxRows?: number): Promise<StudentCertificateProjectionDto[]>;
  listPageForStudent?(studentReferenceId:string, limit:number, cursor?:string):Promise<StudentOwnerPage<StudentCertificateProjectionDto>>;
}

export * from './StudentIntegrationEventPolicy';
