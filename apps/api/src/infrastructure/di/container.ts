import { captureAuthorizationEvaluator } from '../../presentation/security/AuthorizationReplayScope.js';
import { StaffLifecycleRouter } from '../../presentation/api/router/StaffLifecycleRouter.js';
import { StaffLifecycleUseCases } from '@manaratak/application';
import { PrismaStaffLifecycleRepository } from '@manaratak/infrastructure';
import { CourseAccessService } from '@manaratak/application';
import { StaffWorkspaceUseCases } from '@manaratak/application';
import { PrismaStaffWorkspaceRepository } from '@manaratak/infrastructure';
import { StaffAdminRouter } from '../../presentation/api/router/StaffAdminRouter.js';
import { PrismaUniversityProgramReadPort } from '@manaratak/infrastructure';
import { PrismaCourseBulkPublicationRepository } from '@manaratak/infrastructure';
import { CourseBulkPublicationUseCases } from '@manaratak/application';
import { UniversityStageSourceReader } from '@manaratak/infrastructure';
import { PrismaExecutiveDashboardGateway, PrismaPublicAnalyticsGateway, PrismaManagedApplicationEvidenceGateway, PrismaReviewWorkspaceGateway } from '@manaratak/infrastructure';
import { ExecutiveDashboardUseCases, PublicAnalyticsUseCases, ManagedApplicationEvidenceUseCases, AnalyticsRetentionBackgroundJobHandler, ReviewWorkspaceUseCases, ReviewNotificationRecipientGateway } from '@manaratak/application';
import { ReviewWorkspaceRouter } from '../../presentation/api/router/ReviewWorkspaceRouter.js';
import { ExecutiveDashboardRouter } from '../../presentation/api/router/ExecutiveDashboardRouter.js';
import { ManagedApplicationEvidenceRouter } from '../../presentation/api/router/ManagedApplicationEvidenceRouter.js';
import { createPublicAnalyticsRouter } from '../../presentation/api/router/PublicAnalyticsRouter.js';
import { createHmac } from 'node:crypto';
import { DEVELOPMENT_CSRF_SECRET, isStrongRuntimeSecret } from '@manaratak/config';
import {StudentDocumentUploadUseCases,StudentDocumentReviewUseCases} from '@manaratak/application';
import {StudentDocumentReviewRouter} from '../../presentation/api/router/StudentDocumentReviewRouter.js';
import {AcademicProgramExplorerUseCases} from '@manaratak/application';
import {AcademicProgramExplorerRouter} from '../../presentation/api/router/AcademicProgramExplorerRouter.js';
import {CertificateStudentSavedItemHydrationGateway,StudentToolPrivateSavedItemHydrationGateway} from '@manaratak/infrastructure';
import {CertificateAffiliationReadService} from '@manaratak/application';
import { TestDiscoveryOwnerUseCases } from '@manaratak/application';
import { PrismaStudentToolTestDiscoveryLinkRepository, PrismaServiceTestDiscoveryLinkRepository, StudentToolTestDiscoveryOwnerGateway, ServiceTestDiscoveryOwnerGateway } from '@manaratak/infrastructure';
import { CrossModuleIntegrityUseCase } from '@manaratak/application';
import { CrossModuleIntegrityRouter } from '../../presentation/api/router/CrossModuleIntegrityRouter.js';
import { CertificateVerificationPolicy, VaultTransitCertificateSignatureService, HmacCertificateSignatureService, HttpCertificateAuthorityResolver, CertificateArtifactReadinessProbe, CertificateArtifactRecovery, PrismaCertificateAuthorityDirectory } from '@manaratak/infrastructure';
import { UniversityProgramWorkspaceUseCases } from '@manaratak/application';
import { PrismaUniversityProgramWorkspaceGateway } from '@manaratak/infrastructure';
import { UniversityProgramWorkspaceRouter } from '../../presentation/api/router/UniversityProgramWorkspaceRouter.js';
import {CourseAdmissionRouter} from '../../presentation/api/router/CourseAdmissionRouter.js';
import {CourseAdmissionUseCases} from '@manaratak/application';
import {PrismaCourseAdmissionGateway} from '@manaratak/infrastructure';
import {StudyDestinationPublicEnrichment} from '@manaratak/application';
import { CourseSourceReviewRouter } from '../../presentation/api/router/CourseSourceReviewRouter.js';
import { CourseSourceReviewUseCases } from '@manaratak/application';
import { PrismaCourseSourceReviewGateway } from '@manaratak/infrastructure';
import { SettingsGovernanceUseCases } from '@manaratak/application';
import { PrismaSettingsGovernanceGateway } from '@manaratak/infrastructure';
import { GovernanceApprovalUseCases } from '@manaratak/application';
import { PrismaGovernanceApprovalGateway } from '@manaratak/infrastructure';
import { AuditAdministratorRecipientGateway } from '@manaratak/application';
import { RecoverAssetLifecycleUseCase, AssetLifecycleRecoveryBackgroundJobHandler } from '@manaratak/application';
import { PrismaAssetLifecycleRecoveryGateway } from '@manaratak/infrastructure';
import { AssetGovernanceUseCases } from '@manaratak/application';
import { PrismaAssetGovernanceGateway } from '@manaratak/infrastructure';
import { AuditWorkspaceUseCases, AuditAlertEvaluation, AuditAlertEvaluationBackgroundJobHandler } from '@manaratak/application';
import { PrismaAuditWorkspaceGateway, PrismaConfiguredAuditRetention, PrismaAuditAlertEvaluationGateway } from '@manaratak/infrastructure';
import { AuditWorkspaceRouter } from '../../presentation/api/router/AuditWorkspaceRouter.js';
import { MfaUseCases } from '@manaratak/application';
import { PrismaMfaGateway } from '@manaratak/infrastructure';
import { AuthorizationGovernanceUseCases } from '@manaratak/application';
import { PrismaAuthorizationGovernanceGateway, PrismaDutyGuard } from '@manaratak/infrastructure';
import { WorkerHealthObservation } from '../runtime/WorkerHealthObservation.js';
import {
  PrismaStudentPrivateResultRetentionGateway,
  StudentPrivateResultProtector,
} from '@manaratak/infrastructure';
import { EapCertificateVisualAssetResolver } from '@manaratak/infrastructure';
import { PrismaInternationalTestConsumerReadGateway, PrismaMajorProgramUsageGateway, PrismaMajorScholarshipUsageGateway } from '@manaratak/infrastructure';
import { ImportGovernanceUseCases } from '@manaratak/application';
import {
  sweepOrphanImportSpools,
  PrismaImportGovernanceGateway,
  PrismaImportScreeningReceiptStore,
  PrismaImportSourceObservationGateway,
  PrismaSourceAcquisitionLimiter,
  SignedSourceAccessAuthority,
} from '@manaratak/infrastructure';
import {
  ImportArtifactUseCase,
  ImportSourceControlUseCases,
  ImportParserRegistry,
  CsvImportStreamParser,
  NdjsonImportStreamParser,
  JsonImportStreamParser,
} from '@manaratak/application';
import * as fs from 'node:fs';
import * as path from 'node:path';

import {
  HierarchyValidationService,
  AcademicTaxonomyValidationService,
  ReferenceDataValidationService,
  ConfigurationResolutionService,
  ImportRetryPolicy,
} from '@manaratak/domain';

import {
  createContainer,
  InjectionMode,
  asClass,
  asValue,
  asFunction,
} from '@manaratak-vendor/awilix-core';
import { ConfigurationRegistry } from '@manaratak/config';
import { RuntimeResourceRegistry } from '../runtime/RuntimeResourceRegistry.js';
import {
  createAssetMalwareScannerGatewayForRuntime,
  createAssetSanitizationGatewayForRuntime,
  createAssetStorageGatewayForRuntime,
  createImportRawSnapshotStoreForRuntime,
} from './RuntimeDependencyPolicy.js';

// Repositories & Gateways
import {
  PrismaIdentityRepository,
  InMemoryIdentityRepository,
  InMemoryRoleRepository,
  InMemoryPolicyRepository,
  InMemoryRoleAssignmentRepository,
  DefaultPolicyEvaluator,
  InMemoryEnterpriseEventRepository,
  InMemoryEventPublishingGateway,
  PrismaEnterpriseEventRepository,
  PrismaEventPublishingGateway,
  PrismaScholarshipRepository,
  PrismaUniversityRepository,
  PrismaCourseRepository,
  PrismaCourseRelationshipRepository,
  PrismaCourseCurriculumRepository,
  PrismaCourseProgressRepository,
  PrismaCourseEnrollmentPolicyRepository,
  Phase19CourseFinancialClearanceGateway,
  PrismaLearningPathRepository,
  PrismaCertificateRepository,
  PrismaCertificateWorkspaceReadGateway,
  ProviderNeutralCertificateRenderingService,
  EapCertificateArtifactStore,
  PrismaExternalCourseProviderRepository,
  PrismaCourseImportAnalysisRepository,
  PrismaCourseImportTransferGateway,
  PrismaImportedCourseOperationsRepository,
  SafeImportedCourseLinkChecker,
  PrismaMajorRepository,
  PrismaNewMajorCandidateRepository,
  Phase10CatalogRepository,
  PrismaStudentWorkspaceRepository,
  PrismaStudentApplicationTrackerRepository,
  PrismaStudentOwnerCatchupContinuationQueue,
  ScholarshipStudentApplicationTrackerGateway,
  PrismaStudentToolRegistryRepository,
  Phase17StudentToolsAIConsumerGateway,
  CanonicalUniversityComparisonGateway,
  CanonicalScholarshipRecommendationGateway,
  StudentToolRateLimitGateway,
  Phase15StudentToolSaveGateway,
  Phase15StudentContextGateway,
  EnterpriseStudentToolDependencyHealthGateway,
  EnvironmentStudentToolResultProtector,
  DefaultRateLimiter,
  RedisRateLimiter,
  PrismaCmsRepository,
  MajorStudentSavedItemHydrationGateway,
  UniversityStudentSavedItemHydrationGateway,
  ScholarshipStudentSavedItemHydrationGateway,
  CmsStudentSavedItemHydrationGateway,
  ServiceStudentSavedItemHydrationGateway,
  CourseStudentSavedItemHydrationGateway,
  InternationalTestStudentSavedItemHydrationGateway,
  StudyDestinationStudentSavedItemHydrationGateway,
  CareerStudentSavedItemHydrationGateway,
  CourseStudentDashboardReadGateway,
  CertificateStudentDashboardReadGateway,
  PrismaServicePlatformRepository,
  PrismaServiceOperationsRepository,
  CanonicalServiceReferenceGateway,
  Phase19ServiceFinanceGateway,
  EapServiceDeliveryGateway,
  PrismaCareerRepository,
  PrismaCareerEngagementRepository,
  CanonicalCareerReferenceGateway,
  RedisStudentWorkspaceDeliveryCache,
  RedisCmsDeliveryCache,
  PrismaReferenceDataRepository,
  PrismaReferenceOwnerReviewGateway,
  PrismaStudyDestinationRepository,
  PrismaFinanceRepository,
  PrismaFinanceCurrencyReferenceGateway,
  FinancePaymentGatewayRegistry,
  FinanceBankTransferGatewayRegistry,
  EnvironmentPaymentGatewayAdapter,
  EnvironmentFxRateProviderAdapter,
  EnvironmentBankTransferGatewayAdapter,
  PrismaInternationalTestRepository,
  PrismaImportRepository,
  InMemoryImportQueueGateway,
  PrismaImportQueueGateway,
  PrismaAssetRecordRepository,
  PrismaAssetUsageRegistryGateway,
  PrismaWorkflowRepository,
  PrismaWorkflowExecutionGateway,
  PrismaApiServiceRepository,
  PrismaApiExposureGateway,
  PrismaSharedComponentRepository,
  PrismaComponentRenderingGateway,
  createUnavailableCapability,
  PrismaSettingDefinitionRepository,
  PrismaSettingAssignmentRepository,
  PrismaRoleRepository,
  PrismaPolicyRepository,
  PrismaRoleAssignmentRepository,
  PrismaEmergencyAccessRepository,
  InMemoryEmergencyAccessRepository,
  AdminBootstrapVerifier,
  PrismaAuditRecordRepository,
  PrismaApiIdempotencyStore,
  PrismaSearchRequestRepository,
  PrismaPublicSearchEngineGateway,
  PrismaTransactionalOutboxStore,
  PrismaBackgroundJobRepository,
  PrismaBackgroundJobExecutionGateway,
  InMemoryBackgroundJobRepository,
  InMemoryBackgroundJobExecutionGateway,
  PrismaRetentionDecisionRepository,
  PrismaImportRetentionGateway,
  PrismaAuditRetentionGateway,
  PrismaAssetRetentionGateway,
  PrismaAtomicPersistenceUnitOfWork,
  PrismaAcademicTaxonomyRepository,
  PrismaAcademicTaxonomyImportGateway,
  PrismaMajorImportReviewGateway,
  PrismaCanonicalAcademicUsageGateway,
  DegreeLevelRepository,
  PrismaScholarshipCanonicalLookupGateway,
  VerifiedImportArtifactGateway,
  NodeSafeSourceHttpTransport,
  SourceAcquisitionLimiter,
  StaticHtmlSourceConnector,
  SitemapSourceConnector,
  OfficialFeedSourceConnector,
  OfficialApiSourceConnector,
  ManualUploadSourceConnector,
  InMemorySourceRegistryGateway,
  PrismaSourceRegistryGateway,
  PrismaScholarshipImportVerificationDecisionPort,
  PrismaScholarshipImportCanonicalResolutionDecisionPort,
  InMemoryScholarshipImportVerificationDecisionPort,
  InMemoryScholarshipImportCanonicalResolutionDecisionPort,
  PrismaSessionManager,
  PrismaCredentialVerifier,
  PrismaAIPlatformRepository,
  createDefaultAIProviderRegistry,
  EnvironmentAIAsyncPayloadProtector,
  JwtTokenProvider,
  generateEphemeralJwtKeySet,
  PrismaNotificationIntentRepository,
  PrismaNotificationTemplateRepository,
  PrismaStudentNotificationPreferenceGateway,
  ProviderNotificationDeliveryGateway,
} from '@manaratak/infrastructure';

// UseCases
import {
  ProvisionIdentityUseCase,
  ActivateIdentityUseCase,
  SuspendIdentityUseCase,
  ArchiveIdentityUseCase,
  PurgeIdentityUseCase,
  UpdateProfileUseCase,
  UpdateContactUseCase,
  GetIdentityUseCase,
  ListIdentitiesUseCase,
  IdentityPrincipalAccessValidator,
  ManageRolesUseCase,
  ManagePoliciesUseCase,
  AssignRoleUseCase,
  ManageEmergencyAccessUseCase,
  EvaluateAccessUseCase,
  ManageSettingsUseCase,
  ResolveConfigurationUseCase,
  ManageFilesUseCase,
  ManageSearchUseCase,
  ManageCacheUseCase,
  ManageBackgroundJobsUseCase,
  ManageEnterpriseEventsUseCase,
  ManageWorkflowsUseCase,
  ManageApiServicesUseCase,
  ManageSharedComponentsUseCase,
  AdminScholarshipUseCases,
  PublicScholarshipUseCases,
  ScholarshipCanonicalResolutionService,
  ScholarshipHandoffCanonicalScreeningService,
  ScholarshipImportHandoffService,
  ScholarshipRepositoryDuplicateLookup,
  ImportHandoffDispatcher,
  ReferenceDataScreeningHandoffConsumer,
  AdminUniversityUseCases,
  UniversityImportHandoffService,
  InternationalTestImportHandoffService,
  AdminMajorUseCases,
  CanonicalMajorReferenceService,
  MajorImportStagingUseCase,
  AdminCourseUseCases,
  ImportedCourseAdminUseCases,
  CourseImportArtifactUseCase,
  CourseImportIdentityDiffUseCase,
  CourseImportCoordinator,
  CourseImportOperationsUseCases,
  CourseProviderRegistryUseCases,
  PublicCourseUseCases,
  CourseRelationshipQueryService,
  CourseRelationshipResolutionService,
  CrossDomainGraphReadService,
  CourseCurriculumUseCases,
  CourseProgressUseCases,
  CourseEnrollmentPolicyUseCases,
  LearningPathUseCases,
  CoursePublicationService,
  CourseAdminCommandUseCases,
  bindCourseRepository,
  NativeCourseUseCases,
  CertificateUseCases,
  CertificateArtifactRenderUseCase,
  CertificateArtifactOutboxDeliveryGateway,
  CertificateCompletionEventConsumer,
  CertificateCompletionOutboxDeliveryGateway,
  CertificateCompletionOutboxWorker,
  CertificateReadModelService,
  TransactionalOutboxDispatcher,
  FanoutOutboxDeliveryGateway,
  StudentWorkspaceUseCases,
  StudentApplicationTrackerUseCases,
  StudentApplicationReminderNotificationGateway,
  StudentApplicationReminderOutboxDeliveryGateway,
  StudentApplicationReminderDeliveryPolicy,
  StudentWorkspaceOutboxDeliveryGateway,
  StudentWorkspaceOutboxWorker,
  StudentSavedItemHydrationService,
  StudentDashboardHydrationService,
  AdminCmsUseCases,
  PublicCmsUseCases,
  StudentToolRegistryUseCases,
  StudentToolExecutionUseCases,
  StudentToolAnonymousSessionService,
  GpaCalculatorHandler,
  UniversityComparisonHandler,
  MotivationLetterGeneratorHandler,
  ScholarshipRecommendationHandler,
  ReferenceDataUseCases,
  ReferenceOwnerReviewUseCases,
  StudyDestinationUseCases,
  AtomicAuditedOutboxMutationExecutor,
  AtomicDomainMutationCoordinator,
  ReferenceResolverService,
  DegreeLevelUseCases,
  AdminServiceCatalogUseCases,
  ServiceOperationsUseCases,
  PublicServiceCatalogUseCases,
  StudentServiceRequestUseCases,
  AdminServiceFulfillmentUseCases,
  FinanceAdminUseCases,
  FinancePlatformUseCases,
  FinanceStudentUseCases,
  CareerAdminUseCases,
  CareerEngagementUseCases,
  Phase15CareerStudentOwnershipGateway,
  CareerPublicUseCases,
  InternationalTestAdminUseCases,
  AIExecutionOrchestrator,
  AIPlatformAdminUseCases,
  AIWorkflowUseCases,
  AIEvaluationUseCases,
  AIKnowledgeUseCases,
  CmsAIKnowledgeOwnerGateway,
  ImportAdminUseCases,
  ImportWorkerProtocol,
  IngestAssetUseCase,
  ProcessAssetLifecycleUseCase,
  AssetReferencePolicy,
  AdminAcademicTaxonomyUseCases,
  AcademicTaxonomyOwnerImportUseCases,
  AcademicTaxonomyScreeningConsumer,
  MajorImportScreeningConsumer, MajorOwnerImportUseCases, FellowshipImportScreeningConsumer,
  RetentionSweepUseCase,
  RetentionBackgroundJobHandler,
  RecoverAssetActivationsUseCase,
  AssetActivationRecoveryBackgroundJobHandler,
  CmsScheduledPublishingBackgroundJobHandler,
  ImportQueueBackgroundJobHandler,
  AIAsyncBackgroundJobHandler,
  FinanceReconciliationBackgroundJobHandler,
  ServiceMaintenanceBackgroundJobHandler,
  CareerMaintenanceBackgroundJobHandler,
  NotificationDeliveryBackgroundJobHandler,
  StudentNotificationRecipientGateway,
  EnterpriseEventOutboxProjectionGateway,
  NotificationOutboxDeliveryGateway,
  OwnerDomainOutboxWorker,
  PollingWorkerRuntimeRegistry,
  BackgroundJobHandlerRegistry,
  DurableBackgroundWorker,
  BackgroundWorkerRuntimeState,
} from '@manaratak/application';

// These are directly from src instead of index for some reason
import { ManageNotificationTemplatesUseCase } from '@manaratak/application';
import {
  SourceConnectorRegistry,
  AcquireImportSourceUseCase,
  ScholarshipSourceRegistryService,
  ScholarshipAcquisitionPlanner,
  ScholarshipImportNewUseCase,
  ScholarshipImportDecisionUseCases,
} from '@manaratak/application';
import { ManageNotificationIntentsUseCase } from '@manaratak/application';
import { ManageAuditRecordsUseCase } from '@manaratak/application';

// Domain Services
import {
  AuthorizationEvaluatorService,
  ConfigurationValidationService,
  FileIntegrityValidationService,
  StudentToolHandlerRegistry,
  StudentToolActivationReadinessService,
  StudentToolHealthService,
} from '@manaratak/domain';

// Routers
import { IdentityRouter } from '../../presentation/api/router/IdentityRouter.js';
import { AuthRouter } from '../../presentation/api/router/AuthRouter.js';
import {
  AuthService,
  GoogleOAuthUseCase,
  RegisterUserUseCase,
  VerifyEmailUseCase,
  ResendVerificationUseCase,
  ForgotPasswordUseCase,
  ResetPasswordUseCase,
  ChangePasswordUseCase,
  DisablePasswordCredentialUseCase,
} from '@manaratak/application';
import {
  PrismaEmailVerificationTokenRepository,
  PrismaPasswordResetTokenRepository,
  PrismaPasswordCredentialRepository,
  InMemoryPasswordResetTokenRepository,
  InMemoryEmailVerificationTokenRepository,
  CapturedEmailDeliveryGateway,
  SmtpEmailDeliveryGateway,
  ResendEmailDeliveryGateway,
  PasswordHasher,
} from '@manaratak/infrastructure';
import { AuthorizationAdminRouter } from '../../presentation/api/router/AuthorizationAdminRouter.js';
import { AuthorizationRuntimeRouter } from '../../presentation/api/router/AuthorizationRuntimeRouter.js';
import { SettingsAdminRouter } from '../../presentation/api/router/SettingsAdminRouter.js';
import { SettingsRuntimeRouter } from '../../presentation/api/router/SettingsRuntimeRouter.js';
import { FileManagementRouter } from '../../presentation/api/router/FileManagementRouter.js';
import { NotificationRouter } from '../../presentation/api/router/NotificationRouter.js';
import { AuditRouter } from '../../presentation/api/router/AuditRouter.js';
import { SearchRouter } from '../../presentation/api/router/SearchRouter.js';
import { CacheRouter } from '../../presentation/api/router/CacheRouter.js';
import { BackgroundJobRouter } from '../../presentation/api/router/BackgroundJobRouter.js';
import { EnterpriseEventRouter } from '../../presentation/api/router/EnterpriseEventRouter.js';
import { WorkflowRouter } from '../../presentation/api/router/WorkflowRouter.js';
import { ApiFoundationRouter } from '../../presentation/api/router/ApiFoundationRouter.js';
import { SharedComponentRouter } from '../../presentation/api/router/SharedComponentRouter.js';
import { ScholarshipAdminRouter } from '../../presentation/api/router/ScholarshipAdminRouter.js';
import { ImportAdminRouter } from '../../presentation/api/router/ImportAdminRouter.js';
import { CourseProviderRegistryRouter } from '../../presentation/api/router/CourseProviderRegistryRouter.js';
import { CourseImportOperationsRouter } from '../../presentation/api/router/CourseImportOperationsRouter.js';
import { ScholarshipPublicRouter } from '../../presentation/api/router/ScholarshipPublicRouter.js';
import { UniversityAdminRouter } from '../../presentation/api/router/UniversityAdminRouter.js';
import { UniversityPublicRouter } from '../../presentation/api/router/UniversityPublicRouter.js';
import { MajorAdminRouter } from '../../presentation/api/router/MajorAdminRouter.js';
import { MajorPublicRouter } from '../../presentation/api/router/MajorPublicRouter.js';
import { CourseAdminRouter } from '../../presentation/api/router/CourseAdminRouter.js';
import { CourseLearnerRouter } from '../../presentation/api/router/CourseLearnerRouter.js';
import { ImportedCourseAdminRouter } from '../../presentation/api/router/ImportedCourseAdminRouter.js';
import { CoursePublicRouter } from '../../presentation/api/router/CoursePublicRouter.js';
import { CrossDomainReadModelRouter } from '../../presentation/api/router/CrossDomainReadModelRouter.js';
import { CertificateAdminRouter } from '../../presentation/api/router/CertificateAdminRouter.js';
import { CertificatePublicRouter } from '../../presentation/api/router/CertificatePublicRouter.js';
import { StudentWorkspaceRouter } from '../../presentation/api/router/StudentWorkspaceRouter.js';
import { StudentSupportAdminRouter } from '../../presentation/api/router/StudentSupportAdminRouter.js';
import { SupportCaseRouter } from '../../presentation/api/router/SupportCaseRouter.js';
import { SupportCaseUseCases,SupportNotificationGateway } from '@manaratak/application';
import { PrismaSupportCaseRepository } from '@manaratak/infrastructure';
import { CmsAdminRouter } from '../../presentation/api/router/CmsAdminRouter.js';
import { CmsPublicRouter } from '../../presentation/api/router/CmsPublicRouter.js';
import { StudentToolsAdminRouter } from '../../presentation/api/router/StudentToolsAdminRouter.js';
import { StudentToolsPublicRouter } from '../../presentation/api/router/StudentToolsPublicRouter.js';
import { ReferenceDataPublicRouter } from '../../presentation/api/router/ReferenceDataPublicRouter.js';
import { ReferenceDataAdminRouter } from '../../presentation/api/router/ReferenceDataAdminRouter.js';
import { StudyDestinationAdminRouter } from '../../presentation/api/router/StudyDestinationAdminRouter.js';
import { StudyDestinationPublicRouter } from '../../presentation/api/router/StudyDestinationPublicRouter.js';
import { ServiceAdminRouter } from '../../presentation/api/router/ServiceAdminRouter.js';
import { ServicePublicRouter } from '../../presentation/api/router/ServicePublicRouter.js';
import { FinanceAdminRouter } from '../../presentation/api/router/FinanceAdminRouter.js';
import { CareerAdminRouter } from '../../presentation/api/router/CareerAdminRouter.js';
import { CareerPublicRouter } from '../../presentation/api/router/CareerPublicRouter.js';
import { InternationalTestAdminRouter } from '../../presentation/api/router/InternationalTestAdminRouter.js';
import { InternationalTestPublicRouter } from '../../presentation/api/router/InternationalTestPublicRouter.js';
import { AIGatewayRouter } from '../../presentation/api/router/AIGatewayRouter.js';
import { AIAdminRouter } from '../../presentation/api/router/AIAdminRouter.js';
import { AssetPlatformRouter } from '../../presentation/api/router/AssetPlatformRouter.js';
import { AssetOwnerChoices } from '@manaratak/infrastructure';
import { AcademicTaxonomyPublicRouter } from '../../presentation/api/router/AcademicTaxonomyPublicRouter.js';
import { AcademicTaxonomyAdminRouter } from '../../presentation/api/router/AcademicTaxonomyAdminRouter.js';

const container = createContainer({
  injectionMode: InjectionMode.PROXY,
});

// MNT-AUD-0109: the obsolete in-memory Prisma shadow runtime was removed.
// Production composition has one database authority: RuntimeResourceRegistry/PrismaClient.

export function registerDependencies(
  runtimeEnvironment: Readonly<Record<string, string | undefined>> = process.env,
  runtimeConfiguration: { getOptional?<T = string>(key: string): T | undefined } | null = ConfigurationRegistry.getOptionalInstance(),
  suppliedRuntimeResources?: RuntimeResourceRegistry,
) {
  const effectiveEnvironment: Record<string, string | undefined> = { ...runtimeEnvironment };
  let url = effectiveEnvironment.DATABASE_URL;
  const { SQL_USER, SQL_ADMIN_USER, SQL_PASSWORD, SQL_ADMIN_PASSWORD, SQL_HOST, SQL_DB_NAME } = effectiveEnvironment;
  if (SQL_HOST && SQL_DB_NAME && (SQL_USER || SQL_ADMIN_USER) && (SQL_PASSWORD || SQL_ADMIN_PASSWORD)) {
    const user = SQL_USER || SQL_ADMIN_USER!;
    const encodedPassword = encodeURIComponent(SQL_PASSWORD || SQL_ADMIN_PASSWORD!);
    const encodedHost = encodeURIComponent(SQL_HOST);
    url = `postgresql://${user}:${encodedPassword}@localhost/${SQL_DB_NAME}?host=${encodedHost}`;
    effectiveEnvironment.DATABASE_URL = url;
  }

  const productionLike = effectiveEnvironment.NODE_ENV === 'production' || effectiveEnvironment.NODE_ENV === 'staging';
  const authProductionLike = productionLike || ['production', 'staging'].includes(effectiveEnvironment.MANARATAK_RUNTIME_PROFILE ?? '');
  const readConfig = <T = string>(key: string): T | undefined =>
    runtimeConfiguration?.getOptional?.<T>(key) ?? (effectiveEnvironment[key] as T | undefined);
  const databaseUrl = readConfig<string>('DATABASE_URL')?.trim();
  const isPrisma = Boolean(databaseUrl);
  const assetProviderRuntimeEnvironment: Record<string, string | undefined> = { ...effectiveEnvironment };
  for (const key of [
    'MANARATAK_ASSET_PROVIDER_BASE_URL',
    'MANARATAK_ASSET_PROVIDER_API_KEY',
    'MANARATAK_ASSET_PROVIDER_SIGNING_SECRET',
    'MANARATAK_ASSET_PROVIDER_TIMEOUT_MS',
    'MANARATAK_ASSET_PROVIDER_MAX_RESPONSE_BYTES',
    'MANARATAK_ASSET_PROVIDER_ALLOW_INSECURE_HTTP',
    'MANARATAK_IMPORT_RAW_RETENTION_DAYS',
  ]) {
    const configured = readConfig<unknown>(key);
    if (configured !== undefined) assetProviderRuntimeEnvironment[key] = String(configured);
  }
  const financeProviderOptions = () => {
    const baseUrl = readConfig<string>('FINANCE_PROVIDER_BASE_URL')?.trim();
    const apiKey = readConfig<string>('FINANCE_PROVIDER_API_KEY')?.trim();
    const signingSecret = readConfig<string>('FINANCE_PROVIDER_SIGNING_SECRET');
    const supplied = Boolean(baseUrl || apiKey || signingSecret);
    if (supplied && !(baseUrl && apiKey && signingSecret)) throw new Error('FINANCE_PROVIDER_CONFIGURATION_INCOMPLETE');
    if (!(baseUrl && apiKey && signingSecret)) return null;
    const timeoutRaw = readConfig<string>('FINANCE_PROVIDER_TIMEOUT_MS')?.trim();
    const attemptsRaw = readConfig<string>('FINANCE_PROVIDER_MAX_ATTEMPTS')?.trim();
    const timeoutMs = timeoutRaw ? Number(timeoutRaw) : 10_000;
    const maxAttempts = attemptsRaw ? Number(attemptsRaw) : 3;
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 120_000) throw new Error('FINANCE_PROVIDER_TIMEOUT_MS_INVALID');
    if (!Number.isSafeInteger(maxAttempts) || maxAttempts < 1 || maxAttempts > 5) throw new Error('FINANCE_PROVIDER_MAX_ATTEMPTS_INVALID');
    return {
      baseUrl,
      apiKey,
      signingSecret,
      timeoutMs,
      maxAttempts,
      merchantReference: readConfig<string>('FINANCE_MERCHANT_REFERENCE')?.trim(),
      runtimeApproved: [true,'true'].includes(readConfig<boolean|string>('FINANCE_RUNTIME_APPROVED') ?? false),
      allowInsecureHttp: !productionLike && readConfig<string>('FINANCE_PROVIDER_ALLOW_INSECURE_HTTP') === 'true',
    };
  };
  const notificationProviderOptions = () => {
    const baseUrl = readConfig<string>('NOTIFICATION_PROVIDER_BASE_URL')?.trim();
    const apiKey = readConfig<string>('NOTIFICATION_PROVIDER_API_KEY')?.trim();
    const signingSecret = readConfig<string>('NOTIFICATION_PROVIDER_SIGNING_SECRET');
    const supplied = Boolean(baseUrl || apiKey || signingSecret);
    if (supplied && !(baseUrl && apiKey && signingSecret)) throw new Error('NOTIFICATION_PROVIDER_CONFIGURATION_INCOMPLETE');
    if (!(baseUrl && apiKey && signingSecret)) return null;
    const timeoutMs = Number(readConfig<string>('NOTIFICATION_PROVIDER_TIMEOUT_MS') ?? 10_000);
    if (!Number.isSafeInteger(timeoutMs) || timeoutMs < 100 || timeoutMs > 120_000) throw new Error('NOTIFICATION_PROVIDER_TIMEOUT_MS_INVALID');
    return { baseUrl, apiKey, signingSecret, timeoutMs, allowInsecureHttp: !productionLike && readConfig<string>('NOTIFICATION_PROVIDER_ALLOW_INSECURE_HTTP') === 'true' };
  };

  const runtimeResources = suppliedRuntimeResources ?? new RuntimeResourceRegistry(effectiveEnvironment, runtimeConfiguration);

  container.register({
    runtimeResourceRegistry: asValue(runtimeResources),
    prisma: asFunction(() => {
      if (!isPrisma) return createUnavailableCapability('database');
      const prisma = runtimeResources.getPrismaClient();
      if (!prisma) throw new Error('DATABASE_URL is required to create the canonical Prisma runtime client.');
      return prisma;
    }).singleton(),
    redisClient: asFunction(() => runtimeResources.getRedisClient()).singleton(),
    // --- Repositories ---
    adminCatalogFilterReadPort: asFunction(({prisma})=>new PrismaAdminCatalogFilterReadPort(prisma)).singleton(),
    adminCatalogFilterRouter: asFunction(cradle=>AdminCatalogFilterRouter.create(cradle)).singleton(),
    universityProgramReadPort: asFunction(({ prisma }) => new PrismaUniversityProgramReadPort(prisma)).singleton(),
    scholarshipRepository: asFunction(({ prisma, universityProgramReadPort }) => new PrismaScholarshipRepository(prisma, false, universityProgramReadPort)).singleton(),
    scholarshipCanonicalLookupGateway: asFunction(({ prisma, universityProgramReadPort }) => new PrismaScholarshipCanonicalLookupGateway(prisma, universityProgramReadPort)).singleton(),
    universityRepository: asFunction(({ prisma }) => new PrismaUniversityRepository(prisma, readConfig<string>('MANARATAK_UNIVERSITY_LEGACY_COUNTRY_FILTERS') === 'true')).singleton(),
    majorRepository: asFunction(({ prisma }) => new PrismaMajorRepository(prisma, readConfig<string>('MANARATAK_MAJOR_LEGACY_OPTIONAL_FILTERS') === 'true')).singleton(),
    newMajorCandidateRepository: asFunction(({ prisma }) => new PrismaNewMajorCandidateRepository(prisma)).singleton(),
    phase10CatalogRepository: asFunction(({ prisma }) => new Phase10CatalogRepository(prisma, { catalogPath: readConfig<string>('MANARATAK_PHASE10_CATALOG_PATH'), productionLike })).singleton(),
    courseRepository: asFunction(({ prisma }) => new PrismaCourseRepository(prisma)).singleton(),
    courseRelationshipRepository: asFunction(({ prisma }) => new PrismaCourseRelationshipRepository(prisma)).singleton(),
    externalCourseProviderRepository: asFunction(({ prisma }) => new PrismaExternalCourseProviderRepository(prisma)).singleton(),
    courseImportAnalysisRepository: asFunction(({ prisma }) => new PrismaCourseImportAnalysisRepository(prisma)).singleton(),
    courseImportTransferGateway: asFunction(({ prisma }) => new PrismaCourseImportTransferGateway(prisma)).singleton(),
    importedCourseOperationsRepository: asFunction(({ prisma }) => new PrismaImportedCourseOperationsRepository(prisma)).singleton(),
    importedCourseLinkChecker: asClass(SafeImportedCourseLinkChecker).singleton(),
    courseCurriculumRepository: asFunction(({ prisma }) => new PrismaCourseCurriculumRepository(prisma)).singleton(),
    courseProgressRepository: asFunction(({ prisma }) => new PrismaCourseProgressRepository(prisma)).singleton(),
    courseEnrollmentPolicyRepository: asFunction(({ prisma }) => new PrismaCourseEnrollmentPolicyRepository(prisma)).singleton(),
    courseFinancialClearanceGateway: asFunction(({ financePlatformUseCases }) => new Phase19CourseFinancialClearanceGateway(financePlatformUseCases)).singleton(),
    learningPathRepository: asFunction(({ prisma }) => new PrismaLearningPathRepository(prisma)).singleton(),
    certificateVerificationPolicy: asFunction(({configurationResolutionService})=>new CertificateVerificationPolicy(configurationResolutionService)).singleton(),
    certificateVerificationRateLimiter: asFunction(({redisClient})=>redisClient ? new RedisRateLimiter(redisClient,'manaratak:certificates:verification:') : null).singleton(),
    certificateVerificationDistributedRequired: asValue(productionLike),
    certificateRepository: asFunction(({ prisma,certificateVerificationPolicy }) => new PrismaCertificateRepository(prisma,certificateVerificationPolicy)).singleton(),
    certificateWorkspaceReadGateway: asFunction(({prisma}) => new PrismaCertificateWorkspaceReadGateway(prisma)).scoped(),
    studentWorkspaceRepository: asFunction(
      ({ prisma }) =>
        new PrismaStudentWorkspaceRepository(
          prisma,
      readConfig<string>('STUDENT_SUPPORT_CURSOR_SECRET') ?? readConfig<string>('JWT_PRIVATE_KEY_PEM'),
          new StudentPrivateResultProtector('STUDENT_PRIVATE_RESULT_KEY', {
            STUDENT_PRIVATE_RESULT_KEY: readConfig<string>('STUDENT_PRIVATE_RESULT_KEY'),
            STUDENT_PRIVATE_RESULT_KEY_PREVIOUS: readConfig<string>(
              'STUDENT_PRIVATE_RESULT_KEY_PREVIOUS',
            ),
          }),
        ),
    ).singleton(),
    studentApplicationTrackerRepository: asFunction(({ prisma }) => new PrismaStudentApplicationTrackerRepository(prisma,
      readConfig<string>('STUDENT_SUPPORT_CURSOR_SECRET') ?? readConfig<string>('JWT_PRIVATE_KEY_PEM'))).scoped(),
    studentApplicationScholarshipGateway: asFunction(({ scholarshipRepository }) => new ScholarshipStudentApplicationTrackerGateway(scholarshipRepository)).scoped(),
    studentWorkspaceDeliveryCache: asFunction(({ redisClient }) =>
      redisClient ? new RedisStudentWorkspaceDeliveryCache(redisClient) : null,
    ).singleton(),
    cmsDeliveryCache: asFunction(({ redisClient }) =>
      redisClient ? new RedisCmsDeliveryCache(redisClient) : null,
    ).singleton(),
    cmsRepository: asFunction(({ prisma, assetRecordRepository }) => new PrismaCmsRepository(prisma, assetRecordRepository)).singleton(),
    studentToolRegistryRepository: asFunction(({ prisma }) => new PrismaStudentToolRegistryRepository(prisma)).singleton(),
    studentToolResultProtector: asFunction(
      () =>
        new EnvironmentStudentToolResultProtector('STUDENT_TOOL_RESULT_KEY', {
          ...effectiveEnvironment,
          STUDENT_TOOL_RESULT_KEY: readConfig<string>('STUDENT_TOOL_RESULT_KEY'),
          STUDENT_TOOL_RESULT_KEY_PREVIOUS: readConfig<string>('STUDENT_TOOL_RESULT_KEY_PREVIOUS'),
        }),
    ).singleton(),
    studentToolAnonymousSessionService: asFunction(() => new StudentToolAnonymousSessionService(readConfig<string>('STUDENT_TOOL_ANONYMOUS_SESSION_SECRET'))).singleton(),
    studentToolsAIConsumerGateway: asFunction(({ aiExecutionUseCases }) => new Phase17StudentToolsAIConsumerGateway(aiExecutionUseCases)).scoped(),
    universityComparisonGateway: asFunction(({ universityRepository }) => new CanonicalUniversityComparisonGateway(universityRepository)).singleton(),
    scholarshipRecommendationGateway: asFunction(({ scholarshipRepository, referenceResolver, degreeLevelRepository }) => new CanonicalScholarshipRecommendationGateway(scholarshipRepository, referenceResolver, degreeLevelRepository)).singleton(),
    studentToolRateLimiter: asFunction(() => {
      const productionLike = effectiveEnvironment.NODE_ENV === 'production' || effectiveEnvironment.NODE_ENV === 'staging';
      if (!productionLike) return new DefaultRateLimiter();
      const redisClient = runtimeResources.getRedisClient();
      if (!redisClient) throw new Error('STUDENT_TOOL_QUOTA_STORE_UNAVAILABLE');
      const namespace = readConfig<string>('REDIS_NAMESPACE')?.trim() || 'manaratak:';
      return new RedisRateLimiter(redisClient, `${namespace}student-tools:quota:`);
    }).singleton(),
    studentToolRateLimitGateway: asFunction(({ studentToolRateLimiter }) => new StudentToolRateLimitGateway(studentToolRateLimiter)).singleton(),
    studentToolSaveGateway: asFunction(({ studentWorkspaceRepository }) => new Phase15StudentToolSaveGateway(studentWorkspaceRepository)).singleton(),
    studentContextGateway: asFunction(({ studentWorkspaceRepository }) => new Phase15StudentContextGateway(studentWorkspaceRepository)).singleton(),
    studentToolDependencyHealthGateway: asFunction(({ aiExecutionUseCases, universityRepository, scholarshipRepository }) => new EnterpriseStudentToolDependencyHealthGateway(aiExecutionUseCases, universityRepository, scholarshipRepository)).scoped(),
    studentToolHandlerRegistry: asFunction(({ universityComparisonGateway, scholarshipRecommendationGateway, studentToolsAIConsumerGateway, studentContextGateway }) => new StudentToolHandlerRegistry([
      new GpaCalculatorHandler(),
      new UniversityComparisonHandler(universityComparisonGateway),
      new MotivationLetterGeneratorHandler(studentToolsAIConsumerGateway),
      new ScholarshipRecommendationHandler(scholarshipRecommendationGateway, studentToolsAIConsumerGateway, studentContextGateway),
    ])).singleton(),
    studentToolActivationReadinessService: asFunction(({ studentToolHandlerRegistry, studentToolDependencyHealthGateway, studentToolResultProtector }) => new StudentToolActivationReadinessService(studentToolHandlerRegistry, studentToolDependencyHealthGateway, studentToolResultProtector)).scoped(),
    studentToolHealthService: asFunction(({ studentToolHandlerRegistry, studentToolDependencyHealthGateway, studentToolResultProtector }) => new StudentToolHealthService(studentToolHandlerRegistry, studentToolDependencyHealthGateway, studentToolResultProtector)).scoped(),
    referenceDataRepository: asFunction(({ prisma }) => new PrismaReferenceDataRepository(prisma)).singleton(),
    studyDestinationRepository: asFunction(({ prisma }) => new PrismaStudyDestinationRepository(prisma)).singleton(),
    serviceOperationsRepository: asFunction(({ prisma }) => new PrismaServiceOperationsRepository(prisma)).scoped(),
    serviceDeliveryGateway: asFunction(({ processAssetLifecycleUseCase }) => new EapServiceDeliveryGateway(processAssetLifecycleUseCase)).scoped(),
    serviceOperationsUseCases: asFunction(({ serviceCatalogRepository, serviceOperationsRepository, assetReferencePolicy, serviceRequestRepository, serviceFinanceGateway, serviceDeliveryGateway, serviceReferenceGateway }) => new ServiceOperationsUseCases(serviceCatalogRepository, serviceOperationsRepository, assetReferencePolicy, serviceRequestRepository, serviceFinanceGateway, serviceDeliveryGateway, serviceReferenceGateway)).scoped(),
    servicePlatformRepository: asFunction(({ prisma }) => new PrismaServicePlatformRepository(prisma)).singleton(),
    serviceCatalogRepository: asFunction(({ servicePlatformRepository }) => servicePlatformRepository).singleton(),
    serviceRequestRepository: asFunction(({ servicePlatformRepository }) => servicePlatformRepository).singleton(),
    financeRepository: asFunction(({ prisma }) => new PrismaFinanceRepository(prisma)).singleton(),
    financeCurrencyReferenceGateway: asFunction(({ prisma }) => new PrismaFinanceCurrencyReferenceGateway(prisma)).singleton(),
    financePaymentGatewayRegistry: asFunction(() => {
      const providerKey = readConfig<string>('FINANCE_PAYMENT_PROVIDER_KEY')?.trim() || 'PRIMARY_PAYMENT';
      return new FinancePaymentGatewayRegistry([
        new EnvironmentPaymentGatewayAdapter(providerKey, financeProviderOptions()),
      ]);
    }).singleton(),
    financeFxRateProvider: asFunction(() => {
      const providerKey = readConfig<string>('FINANCE_FX_PROVIDER_KEY')?.trim() || 'PRIMARY_FX';
      return new EnvironmentFxRateProviderAdapter(providerKey, financeProviderOptions());
    }).singleton(),
    financeBankTransferGatewayRegistry: asFunction(() => {
      const providerKey = readConfig<string>('FINANCE_BANK_PROVIDER_KEY')?.trim() || 'PRIMARY_BANK';
      return new FinanceBankTransferGatewayRegistry([
        new EnvironmentBankTransferGatewayAdapter(providerKey, financeProviderOptions()),
      ]);
    }).singleton(),
    financeTransferFeePolicy: asFunction(() => {
      const raw = readConfig<string>('FINANCE_TRANSFER_FEE_BPS')?.trim();
      const basisPoints = raw ? Number(raw) : 0;
      if (!Number.isInteger(basisPoints) || basisPoints < 0 || basisPoints > 10_000)
        throw new Error('FINANCE_TRANSFER_FEE_BPS must be an integer between 0 and 10000');
      return {
        policyReference: readConfig<string>('FINANCE_TRANSFER_FEE_POLICY_REFERENCE')?.trim() || (basisPoints === 0 ? 'NO_TRANSFER_FEE_V1' : 'CONFIGURED_TRANSFER_FEE_V1'),
        basisPoints,
      };
    }).singleton(),
    careerEngagementRepository: asFunction(({ prisma }) => new PrismaCareerEngagementRepository(prisma)).scoped(),
    careerStudentOwnershipGateway: asFunction(({ studentWorkspaceRepository }) => new Phase15CareerStudentOwnershipGateway(studentWorkspaceRepository)).scoped(),
    careerEngagementUseCases: asFunction(({ careerRepository, careerEngagementRepository, careerStudentOwnershipGateway, assetReferencePolicy }) => new CareerEngagementUseCases(careerRepository, careerEngagementRepository, careerStudentOwnershipGateway, assetReferencePolicy)).scoped(),
    careerRepository: asFunction(({ prisma }) => new PrismaCareerRepository(prisma)).singleton(),
    internationalTestRepository: asFunction(({ prisma }) => new PrismaInternationalTestRepository(prisma)).singleton(),
    aiPlatformRepository: asFunction(({ prisma }) => new PrismaAIPlatformRepository(prisma)).singleton(),
    aiAsyncPayloadProtector: asFunction(() => new EnvironmentAIAsyncPayloadProtector('AI_ASYNC_PAYLOAD_KEY', effectiveEnvironment)).singleton(),
    importRepository: asFunction(({ prisma }) => new PrismaImportRepository(prisma)).singleton(),
    canonicalAcademicUsageGateway: asFunction(({ prisma }) => new PrismaCanonicalAcademicUsageGateway(prisma)).singleton(),
    academicTaxonomyRepository: asFunction(({ prisma }) => new PrismaAcademicTaxonomyRepository(prisma)).singleton(),
    degreeLevelRepository: asFunction(({ prisma }) => new DegreeLevelRepository(prisma)).singleton(),
    canonicalMajorReferenceService: asFunction(({ academicTaxonomyRepository, degreeLevelRepository }) =>
      new CanonicalMajorReferenceService(academicTaxonomyRepository, degreeLevelRepository)).scoped(),
    degreeLevelUseCases: asFunction(({ degreeLevelRepository, atomicDomainMutationCoordinator, canonicalAcademicUsageGateway }) => new DegreeLevelUseCases(degreeLevelRepository, atomicDomainMutationCoordinator, canonicalAcademicUsageGateway)).scoped(),
    academicTaxonomyScreeningConsumer: asClass(AcademicTaxonomyScreeningConsumer).singleton(),
    academicTaxonomyImportGateway: asFunction(({ prisma }) => new PrismaAcademicTaxonomyImportGateway(prisma)).singleton(),
    academicTaxonomyOwnerImportUseCases: asFunction(({ academicTaxonomyRepository, academicTaxonomyImportGateway, atomicDomainMutationCoordinator }) => new AcademicTaxonomyOwnerImportUseCases(academicTaxonomyRepository, academicTaxonomyImportGateway, atomicDomainMutationCoordinator)).scoped(),
    importHandoffDispatcher: asFunction(({ majorImportScreeningConsumer, fellowshipImportScreeningConsumer, academicTaxonomyScreeningConsumer, scholarshipImportHandoffConsumer, universityImportHandoffConsumer, internationalTestImportHandoffConsumer, referenceDataScreeningHandoffConsumer, importScreeningReceiptStore }) => new ImportHandoffDispatcher({
      MAJORS: majorImportScreeningConsumer,
      MAJOR: majorImportScreeningConsumer,
      FELLOWSHIPS: fellowshipImportScreeningConsumer,
      ACADEMIC_TAXONOMY: academicTaxonomyScreeningConsumer,
      TAXONOMY: academicTaxonomyScreeningConsumer,
      SCHOLARSHIPS: scholarshipImportHandoffConsumer,
      SCHOLARSHIP: scholarshipImportHandoffConsumer,
      UNIVERSITIES: universityImportHandoffConsumer,
      UNIVERSITY: universityImportHandoffConsumer,
      TESTS: internationalTestImportHandoffConsumer,
      INTERNATIONAL_TESTS: internationalTestImportHandoffConsumer,
      REFERENCE_DATA: referenceDataScreeningHandoffConsumer,
    }, importScreeningReceiptStore)).scoped(),
    importQueueGateway: asFunction(({ prisma }) => isPrisma
      ? new PrismaImportQueueGateway(prisma)
      : new InMemoryImportQueueGateway()).singleton(),
    importWorkerRetryPolicy: asFunction(() => ImportRetryPolicy.create({
      maxAttempts: 5,
      dlqAfterAttempts: 5,
      backoffStrategy: 'exponential',
      initialDelayMs: 1_000,
      maxDelayMs: 60_000,
      retryableErrorCodes: [
        'SOURCE_REQUEST_TIMEOUT',
        'SOURCE_UPSTREAM_UNAVAILABLE',
        'IMPORT_TRANSIENT_FAILURE',
      ],
    })).singleton(),
    importWorkerProtocol: asFunction(({ importQueueGateway, importWorkerRetryPolicy }) =>
      new ImportWorkerProtocol(importQueueGateway, importWorkerRetryPolicy, 30_000)).singleton(),
    importScreeningReceiptStore: asFunction(({ prisma }) => isPrisma ? new PrismaImportScreeningReceiptStore(prisma) : undefined).singleton(),
    importGovernanceGateway: asFunction(({ prisma }) => new PrismaImportGovernanceGateway(prisma)).singleton(),
    importSourceObservationGateway: asFunction(({ prisma }) => isPrisma ? new PrismaImportSourceObservationGateway(prisma) : undefined).singleton(),
    importGovernanceUseCases: asFunction(
      ({
        importGovernanceGateway,
        atomicDomainMutationCoordinator,
        authEvaluatorService,
        identityRepository,
      }) =>
        isPrisma
          ? new ImportGovernanceUseCases(
              importGovernanceGateway,
              atomicDomainMutationCoordinator,
              async (identityId, ownerDomain) => {
                const identity = await identityRepository.findById(identityId);
                if (!identity || identity.status !== 'ACTIVE' || identity.deletedAt) return false;
        const ownerPermissions: Record<string, string> = { REFERENCE_DATA: 'admin:reference-data:manage', ACADEMIC_TAXONOMY: 'admin:academic-taxonomy:manage', TAXONOMY: 'admin:academic-taxonomy:manage', SCHOLARSHIPS: 'admin:scholarships:manage', UNIVERSITIES: 'admin:universities:manage',
          MAJORS: 'admin:majors:manage', FELLOWSHIPS: 'admin:majors:manage', STUDENT_TOOLS: 'admin:student-tools:manage', GENERIC: 'admin:imports:manage', COURSES: 'admin:courses:manage', TESTS: 'admin:international-tests:manage', CMS: 'admin:cms:manage', SERVICES: 'admin:services:manage' };
                if (!ownerPermissions[ownerDomain]) return false;
        const permissions = ['admin:imports:manage', ...(ownerPermissions[ownerDomain] ? [ownerPermissions[ownerDomain]] : [])];
                const decisions = await Promise.all(
                  permissions.map((permission) => authEvaluatorService.evaluatePermission(identityId, permission, { requestTime: new Date() }),
                  ),
                );
                return decisions.every((decision) => decision.isGranted);
              },
            )
          : undefined,
    ).scoped(),
    sourceAccessAuthority: asFunction(() => {
      const raw = readConfig<string>('IMPORT_SOURCE_SIGNED_APPROVALS');
      const tokens = raw ? JSON.parse(raw) : [];
      if (!Array.isArray(tokens)) throw new Error('SOURCE_AUTHORITY_CONFIGURATION_INVALID');
      return new SignedSourceAccessAuthority(
        readConfig<string>('IMPORT_SOURCE_APPROVAL_PUBLIC_KEY'),
        tokens,
        (binding) => readConfig<string>(binding),
      );
    }).singleton(),
    safeSourceHttpTransport: asFunction(({ sourceAccessAuthority, sourceAcquisitionLimiter }) => new NodeSafeSourceHttpTransport(undefined, undefined, sourceAccessAuthority, sourceAcquisitionLimiter)).singleton(),
    staticHtmlSourceConnector: asFunction(({ safeSourceHttpTransport, sourceAccessAuthority }) => new StaticHtmlSourceConnector(safeSourceHttpTransport, sourceAccessAuthority)).singleton(),
    sitemapSourceConnector: asFunction(({ safeSourceHttpTransport, sourceAccessAuthority }) => new SitemapSourceConnector(safeSourceHttpTransport, sourceAccessAuthority)).singleton(),
    officialFeedSourceConnector: asFunction(({ safeSourceHttpTransport, sourceAccessAuthority }) => new OfficialFeedSourceConnector(safeSourceHttpTransport, sourceAccessAuthority)).singleton(),
    officialApiSourceConnector: asFunction(({ safeSourceHttpTransport, sourceAccessAuthority }) => new OfficialApiSourceConnector(safeSourceHttpTransport, sourceAccessAuthority)).singleton(),
    manualUploadSourceConnector: asClass(ManualUploadSourceConnector).singleton(),
    sourceConnectorRegistry: asFunction(({ staticHtmlSourceConnector, sitemapSourceConnector, officialFeedSourceConnector, officialApiSourceConnector, manualUploadSourceConnector, sourceAccessAuthority }) =>
      new SourceConnectorRegistry([staticHtmlSourceConnector, sitemapSourceConnector, officialFeedSourceConnector, officialApiSourceConnector, manualUploadSourceConnector], sourceAccessAuthority)).singleton(),
    importRawSnapshotStore: asFunction(() => createImportRawSnapshotStoreForRuntime(effectiveEnvironment, readConfig<string>('IMPORT_RAW_SNAPSHOT_DIR'))).singleton(),
    sourceAcquisitionLimiter: asFunction(({ prisma }) => isPrisma ? new PrismaSourceAcquisitionLimiter(prisma) : new SourceAcquisitionLimiter()).singleton(),
    acquireImportSourceUseCase: asFunction(({ sourceConnectorRegistry, importRawSnapshotStore, sourceAcquisitionLimiter, importSourceObservationGateway }) =>
      new AcquireImportSourceUseCase(sourceConnectorRegistry, importRawSnapshotStore, sourceAcquisitionLimiter, undefined, importSourceObservationGateway)).scoped(),
    importParserRegistry: asFunction(() => {
      const registry = new ImportParserRegistry();
      registry.register(new CsvImportStreamParser()); registry.register(new NdjsonImportStreamParser()); registry.register(new JsonImportStreamParser());
      return registry;
    }).singleton(),
    verifiedImportArtifactGateway: asFunction(({ assetStorageGateway }) => new VerifiedImportArtifactGateway(assetStorageGateway)).singleton(),
    importArtifactUseCase: asFunction(({ assetReferencePolicy, verifiedImportArtifactGateway, importParserRegistry, importAdminUseCases, importGovernanceUseCases }) =>
      new ImportArtifactUseCase(assetReferencePolicy, verifiedImportArtifactGateway, importParserRegistry, importAdminUseCases, importGovernanceUseCases)).scoped(),
    importSourceControlUseCases: asFunction(({ sourceRegistryGateway, sourceConnectorRegistry, atomicDomainMutationCoordinator, acquireImportSourceUseCase, importAdminUseCases, importParserRegistry, importGovernanceUseCases, importSourceObservationGateway }) =>
      new ImportSourceControlUseCases(sourceRegistryGateway, sourceConnectorRegistry, atomicDomainMutationCoordinator,
        { acquire: acquireImportSourceUseCase, imports: importAdminUseCases, parsers: importParserRegistry, governance: importGovernanceUseCases, observations: importSourceObservationGateway })).scoped(),
    sourceRegistryGateway: asFunction(({ prisma }) => isPrisma ? new PrismaSourceRegistryGateway(prisma) : new InMemorySourceRegistryGateway()).singleton(),
    scholarshipSourceRegistryService: asFunction(({ sourceRegistryGateway }) => new ScholarshipSourceRegistryService(sourceRegistryGateway)).singleton(),
    scholarshipAcquisitionPlanner: asFunction(({ scholarshipSourceRegistryService }) => new ScholarshipAcquisitionPlanner(scholarshipSourceRegistryService)).singleton(),
    scholarshipImportNewUseCase: asFunction(({ sourceRegistryGateway, scholarshipAcquisitionPlanner, acquireImportSourceUseCase, importAdminUseCases }) =>
      new ScholarshipImportNewUseCase(sourceRegistryGateway, scholarshipAcquisitionPlanner, acquireImportSourceUseCase, importAdminUseCases)).scoped(),
    scholarshipImportVerificationDecisionPort: asFunction(({ prisma }) => isPrisma ? new PrismaScholarshipImportVerificationDecisionPort(prisma) : new InMemoryScholarshipImportVerificationDecisionPort()).singleton(),
    scholarshipImportCanonicalResolutionDecisionPort: asFunction(({ prisma }) => isPrisma ? new PrismaScholarshipImportCanonicalResolutionDecisionPort(prisma) : new InMemoryScholarshipImportCanonicalResolutionDecisionPort()).singleton(),
    scholarshipImportDecisionUseCases: asFunction(({ importRepository, scholarshipImportVerificationDecisionPort, scholarshipImportCanonicalResolutionDecisionPort, scholarshipCanonicalResolutionService }) => new ScholarshipImportDecisionUseCases(importRepository, scholarshipImportVerificationDecisionPort, scholarshipImportCanonicalResolutionDecisionPort, scholarshipCanonicalResolutionService)).scoped(),
    assetRecordRepository: asFunction(({ prisma }) => new PrismaAssetRecordRepository(prisma)).singleton(),
    assetReferencePolicy: asFunction(({ assetRecordRepository }) => new AssetReferencePolicy(assetRecordRepository)).singleton(),
    assetStorageGateway: asFunction(() => createAssetStorageGatewayForRuntime(assetProviderRuntimeEnvironment)).singleton(),
    assetMalwareScannerGateway: asFunction(() => createAssetMalwareScannerGatewayForRuntime(assetProviderRuntimeEnvironment)).singleton(),
    assetSanitizationGateway: asFunction(() => createAssetSanitizationGatewayForRuntime(assetProviderRuntimeEnvironment)).singleton(),
    assetUsageRegistryGateway: asFunction(({ prisma }) => new PrismaAssetUsageRegistryGateway(prisma)).singleton(),
    retentionDecisionRepository: asFunction(({ prisma }) => isPrisma ? new PrismaRetentionDecisionRepository(prisma) : createUnavailableCapability('retentionDecisionPersistence')).singleton(),
    importRetentionGateway: asFunction(({ prisma }) => isPrisma ? new PrismaImportRetentionGateway(prisma) : createUnavailableCapability('importRetentionGateway')).singleton(),
    auditRetentionGateway: asFunction(({ prisma }) => isPrisma ? new PrismaAuditRetentionGateway(prisma, true) : createUnavailableCapability('auditRetentionGateway')).singleton(),

    hierarchyValidationService: asClass(HierarchyValidationService).singleton(),
    referenceDataValidationService: asClass(ReferenceDataValidationService).singleton(),
    academicTaxonomyValidationService: asFunction(({ hierarchyValidationService }) =>
      new AcademicTaxonomyValidationService(hierarchyValidationService)).singleton(),
    configurationResolutionService: asFunction(({ settingDefinitionRepo, settingAssignmentRepo }) => new ConfigurationResolutionService(settingDefinitionRepo, settingAssignmentRepo)).singleton(),

    identityRepository: asFunction((cradle: any) =>
      isPrisma
        ? new PrismaIdentityRepository(cradle.prisma)
        : new InMemoryIdentityRepository(cradle.roleRepository, cradle.roleAssignmentRepository),
    ).singleton(),
    roleRepository: asFunction(({ prisma }) => isPrisma ? new PrismaRoleRepository(prisma) : new InMemoryRoleRepository()).singleton(),
    policyRepository: asFunction(({ prisma, roleRepository }) =>
      isPrisma ? new PrismaPolicyRepository(prisma) : new InMemoryPolicyRepository(roleRepository),
    ).singleton(),
    roleAssignmentRepository: asFunction(({ prisma }) => isPrisma ? new PrismaRoleAssignmentRepository(prisma) : new InMemoryRoleAssignmentRepository()).singleton(),
    emergencyAccessRepository: asFunction(({ prisma }) => isPrisma ? new PrismaEmergencyAccessRepository(prisma) : new InMemoryEmergencyAccessRepository()).singleton(),
    settingDefinitionRepo: asFunction(({ prisma }) => new PrismaSettingDefinitionRepository(prisma)).singleton(),
    settingAssignmentRepo: asFunction(({ prisma }) => new PrismaSettingAssignmentRepository(prisma)).singleton(),
    fileRepo: asFunction(() => createUnavailableCapability('fileRecordPersistence')).singleton(),
    notificationIntentRepo: asFunction(({ prisma, studentWorkspaceDeliveryCache }) => new PrismaNotificationIntentRepository(prisma, studentWorkspaceDeliveryCache, new StudentPrivateResultProtector('NOTIFICATION_PAYLOAD_KEY', { NOTIFICATION_PAYLOAD_KEY: readConfig<string>('NOTIFICATION_PAYLOAD_KEY'), NOTIFICATION_PAYLOAD_KEY_PREVIOUS: readConfig<string>('NOTIFICATION_PAYLOAD_KEY_PREVIOUS') }), Number(readConfig<number>('NOTIFICATION_PAYLOAD_RETENTION_DAYS') ?? 30))).singleton(),
    notificationDeliveryRepo: asFunction(({ notificationIntentRepo }) => notificationIntentRepo).singleton(),
    notificationTemplateRepo: asFunction(({ prisma }) => new PrismaNotificationTemplateRepository(prisma)).singleton(),
    auditRecordRepo: asFunction(({ prisma }) => new PrismaAuditRecordRepository(prisma, new PrismaConfiguredAuditRetention())).singleton(),
    apiIdempotencyStore: asFunction(({ prisma }) => new PrismaApiIdempotencyStore(prisma)).singleton(),
    transactionalOutboxStore: asFunction(({ prisma }) => new PrismaTransactionalOutboxStore(prisma)).singleton(),
    atomicPersistenceUnitOfWork: asFunction(({ prisma }) => new PrismaAtomicPersistenceUnitOfWork(prisma)).singleton(),
    atomicAuditedOutboxMutationExecutor: asFunction(({ atomicPersistenceUnitOfWork, auditRecordRepo, transactionalOutboxStore }) =>
      new AtomicAuditedOutboxMutationExecutor(atomicPersistenceUnitOfWork, auditRecordRepo, transactionalOutboxStore)).singleton(),
    atomicDomainMutationCoordinator: asFunction(({ atomicAuditedOutboxMutationExecutor }) =>
      new AtomicDomainMutationCoordinator(atomicAuditedOutboxMutationExecutor)).singleton(),
    searchRequestRepo: asFunction(({ prisma }) => new PrismaSearchRequestRepository(prisma)).singleton(),
    cacheEntryRepo: asFunction(() => createUnavailableCapability('cachePersistence')).singleton(),
    bgJobRepo: asFunction(({ prisma }) => {
      if (isPrisma) return new PrismaBackgroundJobRepository(prisma);
      if (productionLike) return createUnavailableCapability('backgroundJobPersistence');
      return new InMemoryBackgroundJobRepository();
    }).singleton(),
    enterpriseEventRepo: asFunction(({ prisma }) => {
      if (isPrisma) return new PrismaEnterpriseEventRepository(prisma);
      if (productionLike) return createUnavailableCapability('enterpriseEventPersistence');
      return new InMemoryEnterpriseEventRepository();
    }).singleton(),
    workflowRepo: asFunction(({ prisma }) => new PrismaWorkflowRepository(prisma)).singleton(),
    apiServiceRepo: asFunction(({ prisma }) => new PrismaApiServiceRepository(prisma)).singleton(),
    sharedComponentRepo: asFunction(({ prisma }) => new PrismaSharedComponentRepository(prisma)).singleton(),

    // --- Gateways & Providers ---
    storageGateway: asFunction(() => createUnavailableCapability('fileStorage')).singleton(),
    notificationRecipientGateway: asFunction(({ identityRepository, roleAssignmentRepository, studentWorkspaceRepository, authEvaluatorService, principalAccessValidator }) => new ReviewNotificationRecipientGateway(new AuditAdministratorRecipientGateway(new StudentNotificationRecipientGateway(identityRepository, roleAssignmentRepository, studentWorkspaceRepository), identityRepository, authEvaluatorService, principalAccessValidator),identityRepository,authEvaluatorService,principalAccessValidator)).scoped(),
    notificationPrefGateway: asFunction(({ prisma }) => new PrismaStudentNotificationPreferenceGateway(prisma)).singleton(),
    notificationDeliveryGateway: asFunction(() => {
      const options = notificationProviderOptions();
      return new ProviderNotificationDeliveryGateway(options ?? undefined);
    }).singleton(),
    searchEngineGateway: asFunction(({ prisma }) => new PrismaPublicSearchEngineGateway(prisma)).singleton(),
    cacheExecutionGateway: asFunction(() => createUnavailableCapability('cacheExecution')).singleton(),
    bgJobGateway: asFunction(({ prisma }) => {
      if (isPrisma) return new PrismaBackgroundJobExecutionGateway(prisma);
      if (productionLike) return createUnavailableCapability('backgroundJobExecution');
      return new InMemoryBackgroundJobExecutionGateway();
    }).singleton(),
    durableBackgroundJobQueue: asFunction(({ bgJobGateway }) => {
      if (typeof bgJobGateway?.claimDue !== 'function') return createUnavailableCapability('durableBackgroundJobQueue');
      return bgJobGateway;
    }).singleton(),
    workerHealthObservation: asFunction(({ redisClient }) => new WorkerHealthObservation(redisClient, {
      environment: readConfig<string>('NODE_ENV'), apiOrigin: readConfig<string>('API_BASE_URL'),
      revision: readConfig<string>('HEALTH_DEPLOYMENT_REVISION'),
      namespace: readConfig<string>('REDIS_NAMESPACE'),
    })).singleton(),
    backgroundWorkerRuntimeState: asFunction(({ workerHealthObservation }) => new BackgroundWorkerRuntimeState((snapshot) => workerHealthObservation.publish('background-jobs', snapshot),
    )).singleton(),
    eventPublishingGateway: asFunction(({ prisma }) => {
      if (isPrisma) return new PrismaEventPublishingGateway(prisma);
      if (productionLike) return createUnavailableCapability('enterpriseEventPublishing');
      return new InMemoryEventPublishingGateway();
    }).singleton(),
    workflowExecutionGateway: asFunction(({ prisma }) => new PrismaWorkflowExecutionGateway(prisma)).singleton(),
    apiExposureGateway: asFunction(({ prisma }) => new PrismaApiExposureGateway(prisma)).singleton(),
    renderingGateway: asFunction(({ prisma }) => new PrismaComponentRenderingGateway(prisma)).singleton(),
    aiProviderRegistry: asFunction(() => createDefaultAIProviderRegistry({ readSecret: (reference) => readConfig<string>(reference) })).singleton(),

    // --- Domain Services ---
    policyEvaluator: asClass(DefaultPolicyEvaluator).singleton(),
    authorizationDutyEvaluator: asFunction(({ prisma }) => isPrisma ? new PrismaDutyGuard(prisma) : undefined).singleton(),
    authEvaluatorService: asFunction(({ roleRepository, policyRepository, roleAssignmentRepository, policyEvaluator, emergencyAccessRepository, authorizationDutyEvaluator }) =>
      captureAuthorizationEvaluator(new AuthorizationEvaluatorService(roleRepository, policyRepository, roleAssignmentRepository, policyEvaluator, emergencyAccessRepository, authorizationDutyEvaluator))).singleton(),
    configurationValidationService: asClass(ConfigurationValidationService).singleton(),
    fileIntegrityValidationService: asClass(FileIntegrityValidationService).singleton(),

    // --- UseCases ---
    adminScholarshipUseCases: asFunction(({ scholarshipRepository, atomicDomainMutationCoordinator, scholarshipCanonicalLookupGateway }) =>
      new AdminScholarshipUseCases(scholarshipRepository, atomicDomainMutationCoordinator, scholarshipCanonicalLookupGateway)).scoped(),
    publicScholarshipUseCases: asFunction(({ scholarshipRepository }) => new PublicScholarshipUseCases(scholarshipRepository)).scoped(),
    // WP12-3/4: Phase 12 owns the semantic consumer; Phase 6 supplies only UniversalImportHandoff data.
    scholarshipCanonicalResolutionService: asFunction(({ scholarshipCanonicalLookupGateway }) =>
      new ScholarshipCanonicalResolutionService(scholarshipCanonicalLookupGateway)).singleton(),
    scholarshipHandoffCanonicalScreeningService: asFunction(({ scholarshipCanonicalResolutionService }) =>
      new ScholarshipHandoffCanonicalScreeningService(scholarshipCanonicalResolutionService)).singleton(),
    scholarshipDuplicateLookup: asFunction(({ scholarshipRepository }) =>
      new ScholarshipRepositoryDuplicateLookup(scholarshipRepository)).scoped(),
    scholarshipImportHandoffConsumer: asFunction(({ scholarshipHandoffCanonicalScreeningService, scholarshipDuplicateLookup }) =>
      new ScholarshipImportHandoffService(scholarshipHandoffCanonicalScreeningService, scholarshipDuplicateLookup)).scoped(),
    universityStageEvidenceReader: asFunction(() => new UniversityStageSourceReader()).singleton(),
    adminUniversityUseCases: asFunction(({ universityRepository, atomicDomainMutationCoordinator, assetReferencePolicy, universityStageEvidenceReader }) =>
      new AdminUniversityUseCases(universityRepository, atomicDomainMutationCoordinator, undefined, undefined, assetReferencePolicy, universityStageEvidenceReader)).scoped(),
    universityImportHandoffConsumer: asFunction(({ universityRepository }) =>
      new UniversityImportHandoffService(universityRepository)).scoped(),
    internationalTestImportHandoffConsumer: asFunction(({ internationalTestRepository }) =>
      new InternationalTestImportHandoffService(internationalTestRepository)).scoped(),
    referenceDataScreeningHandoffConsumer: asFunction(() => new ReferenceDataScreeningHandoffConsumer()).scoped(),
    majorImportScreeningConsumer: asClass(MajorImportScreeningConsumer).singleton(),
    fellowshipImportScreeningConsumer: asClass(FellowshipImportScreeningConsumer).singleton(),
    majorImportReviewGateway: asFunction(({prisma,canonicalMajorReferenceService})=>new PrismaMajorImportReviewGateway(prisma,canonicalMajorReferenceService)).singleton(),
    majorOwnerImportUseCases: asFunction(({majorImportReviewGateway,atomicDomainMutationCoordinator})=>new MajorOwnerImportUseCases(majorImportReviewGateway,atomicDomainMutationCoordinator)).scoped(),
    majorProgramUsageGateway: asFunction(({ prisma }) => new PrismaMajorProgramUsageGateway(prisma)).singleton(),
    majorScholarshipUsageGateway: asFunction(({ prisma }) => new PrismaMajorScholarshipUsageGateway(prisma)).singleton(),
    adminMajorUseCases: asFunction(({ majorRepository, phase10CatalogRepository, atomicDomainMutationCoordinator, canonicalMajorReferenceService, newMajorCandidateRepository }) =>
      new AdminMajorUseCases(majorRepository, phase10CatalogRepository, undefined, undefined, atomicDomainMutationCoordinator, canonicalMajorReferenceService, newMajorCandidateRepository)).scoped(),
    coursePublicationService: asFunction(({ courseRepository, importedCourseOperationsRepository, atomicDomainMutationCoordinator, courseRelationshipRepository }) =>
      new CoursePublicationService(courseRepository, importedCourseOperationsRepository, atomicDomainMutationCoordinator, courseRelationshipRepository)).scoped(),
    adminCourseUseCases: asFunction(({ courseRepository, coursePublicationService, assetReferencePolicy }) => new AdminCourseUseCases(courseRepository, coursePublicationService, assetReferencePolicy)).scoped(),
    courseImportArtifactUseCase: asFunction(({ assetRecordRepository, assetStorageGateway, externalCourseProviderRepository, importAdminUseCases }) =>
      new CourseImportArtifactUseCase(assetRecordRepository, assetStorageGateway, externalCourseProviderRepository, importAdminUseCases)).scoped(),
    courseImportIdentityDiffUseCase: asFunction(({ importRepository, externalCourseProviderRepository, courseImportAnalysisRepository }) =>
      new CourseImportIdentityDiffUseCase(importRepository, externalCourseProviderRepository, courseImportAnalysisRepository)).scoped(),
    courseImportCoordinator: asFunction(({ courseImportTransferGateway, courseRepository, atomicDomainMutationCoordinator }) =>
      new CourseImportCoordinator(courseImportTransferGateway, courseRepository, atomicDomainMutationCoordinator)).scoped(),
    importedCourseAdminUseCases: asFunction(({ importedCourseOperationsRepository, externalCourseProviderRepository, adminCourseUseCases, importedCourseLinkChecker }) =>
      new ImportedCourseAdminUseCases(importedCourseOperationsRepository, externalCourseProviderRepository, adminCourseUseCases, importedCourseLinkChecker)).scoped(),
    courseBulkPublicationRepository: asFunction(({ prisma }) => new PrismaCourseBulkPublicationRepository(prisma)).scoped(),
    courseBulkPublicationUseCases: asFunction(({ courseBulkPublicationRepository, adminCourseUseCases, importedCourseAdminUseCases, atomicDomainMutationCoordinator }) =>
      new CourseBulkPublicationUseCases(courseBulkPublicationRepository, adminCourseUseCases, importedCourseAdminUseCases, atomicDomainMutationCoordinator)).scoped(),
    courseProviderRegistryUseCases: asFunction(({ externalCourseProviderRepository, atomicAuditedOutboxMutationExecutor }) => new CourseProviderRegistryUseCases(externalCourseProviderRepository, atomicAuditedOutboxMutationExecutor)).scoped(),
    courseImportOperationsUseCases: asFunction(({ importedCourseOperationsRepository, importRepository, courseImportCoordinator, courseImportIdentityDiffUseCase }) =>
      new CourseImportOperationsUseCases(importedCourseOperationsRepository, importRepository, courseImportCoordinator, courseImportIdentityDiffUseCase)).scoped(),
    publicCourseUseCases: asFunction(({ courseRepository, courseCurriculumRepository }) => new PublicCourseUseCases(courseRepository, courseCurriculumRepository)).scoped(),
    courseRelationshipQueryService: asFunction(({ courseRelationshipRepository }) => new CourseRelationshipQueryService(courseRelationshipRepository)).scoped(),
    courseRelationshipResolutionService: asFunction(({ courseRelationshipRepository }) => new CourseRelationshipResolutionService(courseRelationshipRepository)).scoped(),
    studentToolTestDiscovery: asFunction(({prisma,studentToolRegistryRepository,internationalTestRepository})=>new TestDiscoveryOwnerUseCases(new PrismaStudentToolTestDiscoveryLinkRepository(prisma),new StudentToolTestDiscoveryOwnerGateway(studentToolRegistryRepository),internationalTestRepository)).scoped(),
    serviceTestDiscovery: asFunction(({prisma,serviceCatalogRepository,serviceOperationsRepository,internationalTestRepository})=>new TestDiscoveryOwnerUseCases(new PrismaServiceTestDiscoveryLinkRepository(prisma),new ServiceTestDiscoveryOwnerGateway(serviceCatalogRepository,serviceOperationsRepository),internationalTestRepository)).scoped(),
    academicProgramExplorerUseCases:asFunction(({universityProgramWorkspaceUseCases,scholarshipRepository})=>new AcademicProgramExplorerUseCases(universityProgramWorkspaceUseCases,scholarshipRepository)).scoped(),
    academicProgramExplorerAdminRouter:asFunction(cradle=>AcademicProgramExplorerRouter.create(cradle,true)).scoped(),
    academicProgramExplorerPublicRouter:asFunction(cradle=>AcademicProgramExplorerRouter.create(cradle,false)).scoped(),
    crossModuleIntegrityUseCase: asFunction(({majorRepository,universityRepository,scholarshipRepository,internationalTestRepository,cmsRepository,courseRepository,referenceDataRepository})=>new CrossModuleIntegrityUseCase(majorRepository,universityRepository,scholarshipRepository,internationalTestRepository,cmsRepository,courseRepository,referenceDataRepository)).scoped(),
    crossModuleIntegrityRouter: asFunction((cradle)=>CrossModuleIntegrityRouter.create(cradle)).scoped(),
    crossDomainGraphReadService: asFunction(({ majorRepository, universityRepository, scholarshipRepository, internationalTestRepository, courseRelationshipRepository, referenceDataRepository, cmsRepository, serviceCatalogRepository, careerRepository, studentToolTestDiscovery, serviceTestDiscovery }) =>
      new CrossDomainGraphReadService(majorRepository, universityRepository, scholarshipRepository, internationalTestRepository, courseRelationshipRepository, referenceDataRepository, cmsRepository, serviceCatalogRepository, careerRepository, studentToolTestDiscovery, serviceTestDiscovery)).scoped(),
    courseAdminCommandUseCases: asFunction(
      ({
        courseRepository,
        learningPathRepository,
        courseProgressRepository,
        courseCurriculumRepository,
        courseEnrollmentPolicyRepository,
        courseRelationshipRepository,
        assetRecordRepository,
        assetReferencePolicy,
        importedCourseOperationsRepository,
        externalCourseProviderRepository,
        importedCourseLinkChecker,
        atomicDomainMutationCoordinator,
      }) =>
        new CourseAdminCommandUseCases(
          courseRepository,
          learningPathRepository,
          atomicDomainMutationCoordinator,
          (context) => {
          const courses = bindCourseRepository(courseRepository, context);
          const curriculum = bindCourseRepository(courseCurriculumRepository, context);
          const policy = bindCourseRepository(courseEnrollmentPolicyRepository, context);
          const relationships = bindCourseRepository(courseRelationshipRepository, context);
          const paths = bindCourseRepository(learningPathRepository, context);
          const operations=bindCourseRepository(importedCourseOperationsRepository,context);
          const publication = new CoursePublicationService(courses, operations, atomicDomainMutationCoordinator, relationships);
          const admin = new AdminCourseUseCases(courses,publication,assetReferencePolicy);
          return {
            adminCourseUseCases: admin,
            importedCourseAdminUseCases: new ImportedCourseAdminUseCases(operations,externalCourseProviderRepository,admin,importedCourseLinkChecker),
            nativeCourseUseCases: new NativeCourseUseCases(courses, curriculum, assetRecordRepository, publication, relationships, policy),
            courseCurriculumUseCases: new CourseCurriculumUseCases(courses, curriculum, assetRecordRepository),
            courseEnrollmentPolicyUseCases: new CourseEnrollmentPolicyUseCases(courses, policy),
            courseRelationshipResolutionService: new CourseRelationshipResolutionService(relationships),
            learningPathUseCases: new LearningPathUseCases(paths, courses, courseProgressRepository, atomicDomainMutationCoordinator),
          };
        },
        ),
    ).scoped(),
    courseCurriculumUseCases: asFunction(({ courseRepository, courseCurriculumRepository, assetRecordRepository }) => new CourseCurriculumUseCases(courseRepository, courseCurriculumRepository, assetRecordRepository)).scoped(),
    courseEnrollmentPolicyUseCases: asFunction(({ courseRepository, courseEnrollmentPolicyRepository }) =>
      new CourseEnrollmentPolicyUseCases(courseRepository, courseEnrollmentPolicyRepository)).scoped(),
    courseProgressUseCases: asFunction(({ courseRepository, courseCurriculumRepository, courseProgressRepository, courseEnrollmentPolicyRepository, courseFinancialClearanceGateway, atomicDomainMutationCoordinator }) =>
      new CourseProgressUseCases(courseRepository, courseCurriculumRepository, courseProgressRepository, courseEnrollmentPolicyRepository, courseFinancialClearanceGateway, atomicDomainMutationCoordinator)).scoped(),
    learningPathUseCases: asFunction(({ learningPathRepository, courseRepository, courseProgressRepository, atomicDomainMutationCoordinator }) =>
      new LearningPathUseCases(learningPathRepository, courseRepository, courseProgressRepository, atomicDomainMutationCoordinator)).scoped(),
    nativeCourseUseCases: asFunction(({ courseRepository, courseCurriculumRepository, assetRecordRepository, coursePublicationService, courseRelationshipRepository, courseEnrollmentPolicyRepository }) =>
      new NativeCourseUseCases(courseRepository, courseCurriculumRepository, assetRecordRepository, coursePublicationService, courseRelationshipRepository, courseEnrollmentPolicyRepository)).scoped(),
    certificateSignatureService: asFunction(()=> {
      const baseUrl=readConfig<string>('CERTIFICATE_VAULT_BASE_URL'),token=readConfig<string>('CERTIFICATE_VAULT_TOKEN'),keys=readConfig<string>('CERTIFICATE_VAULT_KEYS_JSON');
      if(baseUrl || token || keys) {
        if(!baseUrl || !token || !keys)throw new Error('CERTIFICATE_KMS_CONFIGURATION_INCOMPLETE');
        return new VaultTransitCertificateSignatureService({baseUrl,token,mount:readConfig<string>('CERTIFICATE_VAULT_TRANSIT_MOUNT'),keys:JSON.parse(keys)});
      }
      const keyRef=readConfig<string>('CERTIFICATE_SIGNING_KEY_REFERENCE')?.trim();
      const secret=readConfig<string>('CERTIFICATE_SIGNING_SECRET')?.trim();
      if(keyRef && secret && secret.length >= 32) {
        return new HmacCertificateSignatureService({ keyReference: keyRef, secret, issuerCode: 'MANARATAK' });
      }
      return null;
    }).singleton(),
    certificateAuthorityDirectory: asFunction(({prisma,assetRecordRepository,universityRepository})=>new PrismaCertificateAuthorityDirectory(prisma,assetRecordRepository,universityRepository)).scoped(),
    certificateAuthorityResolver: asFunction(({universityRepository,certificateAuthorityDirectory})=> {
      const baseUrl=readConfig<string>('CERTIFICATE_AUTHORITY_DIRECTORY_BASE_URL'),token=readConfig<string>('CERTIFICATE_AUTHORITY_DIRECTORY_TOKEN');
      if(!baseUrl && !token)return certificateAuthorityDirectory;
      if(!baseUrl || !token)throw new Error('CERTIFICATE_AUTHORITY_CONFIGURATION_INCOMPLETE');
      return new HttpCertificateAuthorityResolver({baseUrl,token},universityRepository);
    }).scoped(),
    certificateArtifactReadinessProbe: asFunction(({assetRecordRepository,processAssetLifecycleUseCase,pollingWorkerRuntimeRegistry})=>new CertificateArtifactReadinessProbe(assetRecordRepository,processAssetLifecycleUseCase,()=>pollingWorkerRuntimeRegistry.snapshot('certificate-completion'),{assetId:readConfig<string>('CERTIFICATE_ARTIFACT_PROBE_ASSET_ID'),sha256:readConfig<string>('CERTIFICATE_ARTIFACT_PROBE_SHA256')})).scoped(),
    certificateArtifactRecovery: asFunction(({certificateRepository,certificateArtifactStore})=>new CertificateArtifactRecovery(certificateRepository,certificateArtifactStore)).scoped(),
    certificateUseCases: asFunction(
      ({
        certificateSignatureService,
        certificateAuthorityResolver,
        certificateArtifactReadinessProbe,
        certificateRepository,
        courseRepository,
        assetRecordRepository,
        learningPathRepository,
        identityRepository,
        courseCurriculumRepository,
        universityRepository,
        pollingWorkerRuntimeRegistry,
      }) =>
        new CertificateUseCases(
          certificateRepository,
          courseRepository,
          assetRecordRepository, { signatureService: certificateSignatureService ?? undefined, artifactReadinessProbe: () => certificateArtifactReadinessProbe.run(), signingKeyReference: readConfig<string>('CERTIFICATE_SIGNING_KEY_REFERENCE'), signingSecret: readConfig<string>('CERTIFICATE_SIGNING_SECRET'), publicVerificationBaseUrl: readConfig<string>('CERTIFICATE_PUBLIC_VERIFICATION_BASE_URL'), productionLike },
          learningPathRepository,
          identityRepository,
          courseCurriculumRepository,
          certificateAuthorityResolver,
        ),
    ).scoped(),
    certificateRenderingService: asFunction(({assetRecordRepository,processAssetLifecycleUseCase}) => new ProviderNeutralCertificateRenderingService(new EapCertificateVisualAssetResolver(assetRecordRepository,processAssetLifecycleUseCase))).scoped(),
    certificateArtifactStore: asFunction(({ assetRecordRepository, ingestAssetUseCase, processAssetLifecycleUseCase }) => new EapCertificateArtifactStore(assetRecordRepository, ingestAssetUseCase, processAssetLifecycleUseCase)).scoped(),
    certificateArtifactRenderUseCase: asFunction(({ certificateRepository, certificateRenderingService, certificateArtifactStore, certificateUseCases }) => new CertificateArtifactRenderUseCase(certificateRepository, certificateRenderingService, certificateArtifactStore, certificateUseCases)).scoped(),
    certificateCompletionEventConsumer: asFunction(({ certificateUseCases, certificateArtifactRenderUseCase }) => new CertificateCompletionEventConsumer(certificateUseCases, certificateArtifactRenderUseCase)).scoped(),
    certificateCompletionOutboxDeliveryGateway: asFunction(({ certificateCompletionEventConsumer }) => new CertificateCompletionOutboxDeliveryGateway(certificateCompletionEventConsumer)).scoped(),
    enterpriseEventOutboxProjectionGateway: asFunction(({ enterpriseEventRepo }) => new EnterpriseEventOutboxProjectionGateway(enterpriseEventRepo)).scoped(),
    notificationOutboxDeliveryGateway: asFunction(({ intentsUseCase, notificationTemplateRepo }) => new NotificationOutboxDeliveryGateway(intentsUseCase, notificationTemplateRepo)).scoped(),
    certificateCompletionFanoutDeliveryGateway: asFunction(({ certificateCompletionOutboxDeliveryGateway, studentWorkspaceOutboxDeliveryGateway, enterpriseEventOutboxProjectionGateway, notificationOutboxDeliveryGateway }) => new FanoutOutboxDeliveryGateway([certificateCompletionOutboxDeliveryGateway, studentWorkspaceOutboxDeliveryGateway, enterpriseEventOutboxProjectionGateway, notificationOutboxDeliveryGateway])).scoped(),
    certificateCompletionOutboxDispatcher: asFunction(({ transactionalOutboxStore, certificateCompletionFanoutDeliveryGateway }) => new TransactionalOutboxDispatcher(transactionalOutboxStore, certificateCompletionFanoutDeliveryGateway)).scoped(),
    certificateArtifactOutboxDeliveryGateway: asFunction(({certificateArtifactRenderUseCase}) => new CertificateArtifactOutboxDeliveryGateway(certificateArtifactRenderUseCase)).scoped(),
    certificateArtifactOutboxDispatcher: asFunction(({transactionalOutboxStore,certificateArtifactOutboxDeliveryGateway}) => new TransactionalOutboxDispatcher(transactionalOutboxStore,certificateArtifactOutboxDeliveryGateway)).scoped(),
    certificateCompletionOutboxWorker: asFunction(({ certificateCompletionOutboxDispatcher, certificateUseCases,certificateArtifactOutboxDispatcher,certificateArtifactRecovery }) => new CertificateCompletionOutboxWorker(certificateCompletionOutboxDispatcher, {}, certificateUseCases,certificateArtifactOutboxDispatcher,certificateArtifactRecovery)).scoped(),
    certificateAffiliationReadService:asFunction(({certificateRepository,universityRepository,certificateAuthorityDirectory})=>new CertificateAffiliationReadService(certificateRepository,universityRepository,certificateAuthorityDirectory)).scoped(),
    certificateReadModelService: asFunction(({ certificateRepository, certificateUseCases, certificateAffiliationReadService }) => new CertificateReadModelService(certificateRepository, certificateUseCases, certificateAffiliationReadService)).scoped(),
    certificateStudentSavedItemHydrationGateway:asFunction(({certificateRepository})=>new CertificateStudentSavedItemHydrationGateway(certificateRepository)).scoped(),
    studentToolPrivateSavedItemHydrationGateway:asFunction(({studentWorkspaceRepository})=>new StudentToolPrivateSavedItemHydrationGateway(studentWorkspaceRepository)).scoped(),
    studentWorkspaceUseCases: asFunction(({ studentWorkspaceRepository, studentWorkspaceDeliveryCache, assetReferencePolicy, certificateStudentSavedItemHydrationGateway, studentToolPrivateSavedItemHydrationGateway,
        internationalTestStudentSavedItemHydrationGateway,
        majorStudentSavedItemHydrationGateway,
        universityStudentSavedItemHydrationGateway,
        scholarshipStudentSavedItemHydrationGateway,
        cmsStudentSavedItemHydrationGateway,
        serviceStudentSavedItemHydrationGateway,
        courseStudentSavedItemHydrationGateway,
        studyDestinationStudentSavedItemHydrationGateway,
        careerStudentSavedItemHydrationGateway,
      }) => new StudentWorkspaceUseCases(studentWorkspaceRepository, studentWorkspaceDeliveryCache, assetReferencePolicy,
          [
            certificateStudentSavedItemHydrationGateway,
            studentToolPrivateSavedItemHydrationGateway,
            internationalTestStudentSavedItemHydrationGateway,
            majorStudentSavedItemHydrationGateway,
            universityStudentSavedItemHydrationGateway,
            scholarshipStudentSavedItemHydrationGateway,
            cmsStudentSavedItemHydrationGateway,
            serviceStudentSavedItemHydrationGateway,
            courseStudentSavedItemHydrationGateway,
            studyDestinationStudentSavedItemHydrationGateway,
            careerStudentSavedItemHydrationGateway,
          ],
        )).scoped(),
    studentApplicationReminderDeliveryPolicy: asFunction(({studentApplicationTrackerRepository,identityRepository,roleAssignmentRepository,
        studentApplicationScholarshipGateway,
      }) => new StudentApplicationReminderDeliveryPolicy(studentApplicationTrackerRepository,identityRepository,roleAssignmentRepository,
          studentApplicationScholarshipGateway,
        )).scoped(),
    studentApplicationReminderGateway: asFunction(({ intentsUseCase, templatesUseCase }) => new StudentApplicationReminderNotificationGateway(intentsUseCase, templatesUseCase)).scoped(),
    studentApplicationReminderOutboxDeliveryGateway: asFunction(({ studentApplicationReminderGateway, studentApplicationTrackerRepository }) => new StudentApplicationReminderOutboxDeliveryGateway(studentApplicationReminderGateway, studentApplicationTrackerRepository)).scoped(),
    studentApplicationReminderOutboxDispatcher: asFunction(({ transactionalOutboxStore, studentApplicationReminderOutboxDeliveryGateway }) => new TransactionalOutboxDispatcher(transactionalOutboxStore, studentApplicationReminderOutboxDeliveryGateway)).scoped(),
    studentDocumentUploadUseCases:asFunction(({studentWorkspaceRepository,assetRecordRepository,ingestAssetUseCase,processAssetLifecycleUseCase})=>new StudentDocumentUploadUseCases(studentWorkspaceRepository,assetRecordRepository,ingestAssetUseCase,processAssetLifecycleUseCase)).scoped(),
    studentDocumentReviewUseCases:asFunction(({studentApplicationTrackerRepository,studentApplicationScholarshipGateway,assetReferencePolicy,processAssetLifecycleUseCase})=>new StudentDocumentReviewUseCases(studentApplicationTrackerRepository,studentApplicationScholarshipGateway,assetReferencePolicy,processAssetLifecycleUseCase)).scoped(),
    studentDocumentReviewRouter:asFunction(cradle=>StudentDocumentReviewRouter.create(cradle)).scoped(),
    studentApplicationTrackerUseCases: asFunction(({ studentApplicationTrackerRepository, studentApplicationScholarshipGateway, assetReferencePolicy }) => new StudentApplicationTrackerUseCases(studentApplicationTrackerRepository, studentApplicationScholarshipGateway, assetReferencePolicy)).scoped(),
    studentOwnerCatchupContinuationQueue: asFunction(({prisma}) => new PrismaStudentOwnerCatchupContinuationQueue(prisma)).scoped(),
    studentWorkspaceOutboxDeliveryGateway: asFunction(({ studentWorkspaceUseCases, roleAssignmentRepository, identityRepository, courseStudentDashboardReadGateway, certificateStudentDashboardReadGateway, studentOwnerCatchupContinuationQueue }) => new StudentWorkspaceOutboxDeliveryGateway(studentWorkspaceUseCases, roleAssignmentRepository, identityRepository, courseStudentDashboardReadGateway, certificateStudentDashboardReadGateway, studentOwnerCatchupContinuationQueue)).scoped(),
    studentWorkspaceFanoutOutboxDeliveryGateway: asFunction(({ studentWorkspaceOutboxDeliveryGateway, enterpriseEventOutboxProjectionGateway, notificationOutboxDeliveryGateway }) => new FanoutOutboxDeliveryGateway([studentWorkspaceOutboxDeliveryGateway, enterpriseEventOutboxProjectionGateway, notificationOutboxDeliveryGateway])).scoped(),
    studentWorkspaceOutboxDispatcher: asFunction(({ transactionalOutboxStore, studentWorkspaceFanoutOutboxDeliveryGateway }) => new TransactionalOutboxDispatcher(transactionalOutboxStore, studentWorkspaceFanoutOutboxDeliveryGateway)).scoped(),
    studentWorkspaceOutboxWorker: asFunction(({ studentWorkspaceOutboxDispatcher, studentWorkspaceUseCases, studentApplicationReminderOutboxDispatcher,
        studentApplicationTrackerUseCases,
      }) => new StudentWorkspaceOutboxWorker(studentWorkspaceOutboxDispatcher, {}, studentWorkspaceUseCases, studentApplicationReminderOutboxDispatcher,
          studentApplicationTrackerUseCases,
        )).scoped(),
    ownerDomainProjectionDispatcher: asFunction(({ transactionalOutboxStore, enterpriseEventOutboxProjectionGateway, notificationOutboxDeliveryGateway }) => new TransactionalOutboxDispatcher(transactionalOutboxStore, new FanoutOutboxDeliveryGateway([enterpriseEventOutboxProjectionGateway, notificationOutboxDeliveryGateway]))).scoped(),
    ownerDomainServicesDeliveryGateway: asFunction(({ enterpriseEventOutboxProjectionGateway, notificationOutboxDeliveryGateway }) => new FanoutOutboxDeliveryGateway([enterpriseEventOutboxProjectionGateway, notificationOutboxDeliveryGateway])).scoped(),
    ownerDomainServicesDispatcher: asFunction(({ transactionalOutboxStore, ownerDomainServicesDeliveryGateway }) => new TransactionalOutboxDispatcher(transactionalOutboxStore, ownerDomainServicesDeliveryGateway)).scoped(),
    supportNotificationGateway: asFunction(({intentsUseCase,notificationTemplateRepo,prisma,authEvaluatorService,principalAccessValidator, staffLifecycleRepository})=>new SupportNotificationGateway(intentsUseCase,notificationTemplateRepo,async(caseId,audience)=>{
      const row=await prisma.studentSupportCaseRecord.findUnique({where:{id:caseId},select:{studentId:true,assigneeId:true,team:{select:{active:true,members:{where:{active:true},select:{identityId:true},take:100}}}}});
      if(!row)throw Error('SUPPORT_CASE_NOT_FOUND');
      if(audience==='STUDENT')return [row.studentId];
      const candidates=[...(row.assigneeId?[row.assigneeId]:[]),...(row.team?.active?row.team.members.map((m:{identityId:string})=>m.identityId):[])];
      const recipients:string[]=[];for(const id of candidates){if(!(await principalAccessValidator.isAuthenticationAllowed(id))||!(await staffLifecycleRepository.adminAccessAllowed(id)))continue;
        const [view,reply]=await Promise.all(['view','reply'].map(action=>authEvaluatorService.evaluatePermission(id,'admin:students:support:cases:'+action,{requestTime:new Date()})));
        if(view.isGranted&&reply.isGranted){recipients.push(id);if(id===row.assigneeId)break;}
      }return recipients;
    })).scoped(),
    supportNotificationDispatcher: asFunction(({transactionalOutboxStore,supportNotificationGateway})=>new TransactionalOutboxDispatcher(transactionalOutboxStore,supportNotificationGateway)).scoped(),
    ownerDomainOutboxWorker: asFunction(({ ownerDomainProjectionDispatcher, ownerDomainServicesDispatcher,supportNotificationDispatcher }) => new OwnerDomainOutboxWorker(ownerDomainProjectionDispatcher, ownerDomainServicesDispatcher,{},supportNotificationDispatcher)).scoped(),
    pollingWorkerRuntimeRegistry: asFunction(({ workerHealthObservation }) => new PollingWorkerRuntimeRegistry(
      (name, snapshot) => workerHealthObservation.publish(name, snapshot),
    )).singleton(),
    majorStudentSavedItemHydrationGateway: asFunction(({ majorRepository }) => new MajorStudentSavedItemHydrationGateway(majorRepository)).scoped(),
    universityStudentSavedItemHydrationGateway: asFunction(({ universityRepository }) => new UniversityStudentSavedItemHydrationGateway(universityRepository)).scoped(),
    scholarshipStudentSavedItemHydrationGateway: asFunction(({ scholarshipRepository }) => new ScholarshipStudentSavedItemHydrationGateway(scholarshipRepository)).scoped(),
    cmsStudentSavedItemHydrationGateway: asFunction(({ cmsRepository }) => new CmsStudentSavedItemHydrationGateway(cmsRepository)).scoped(),
    serviceStudentSavedItemHydrationGateway: asFunction(({ serviceCatalogRepository }) => new ServiceStudentSavedItemHydrationGateway(serviceCatalogRepository)).scoped(),
    courseStudentSavedItemHydrationGateway: asFunction(({ courseRepository }) => new CourseStudentSavedItemHydrationGateway(courseRepository)).scoped(),
    internationalTestStudentSavedItemHydrationGateway: asFunction(({internationalTestRepository})=>new InternationalTestStudentSavedItemHydrationGateway(internationalTestRepository)).scoped(),
    studyDestinationStudentSavedItemHydrationGateway: asFunction(({ studyDestinationRepository, referenceDataRepository }) => new StudyDestinationStudentSavedItemHydrationGateway(studyDestinationRepository, referenceDataRepository)).scoped(),
    careerStudentSavedItemHydrationGateway: asFunction(({ careerRepository }) => new CareerStudentSavedItemHydrationGateway(careerRepository)).scoped(),
    studentSavedItemHydrationService: asFunction(({ studentWorkspaceRepository, certificateStudentSavedItemHydrationGateway, studentToolPrivateSavedItemHydrationGateway, internationalTestStudentSavedItemHydrationGateway, majorStudentSavedItemHydrationGateway, universityStudentSavedItemHydrationGateway, scholarshipStudentSavedItemHydrationGateway, cmsStudentSavedItemHydrationGateway, serviceStudentSavedItemHydrationGateway, courseStudentSavedItemHydrationGateway, studyDestinationStudentSavedItemHydrationGateway, careerStudentSavedItemHydrationGateway }) => new StudentSavedItemHydrationService(studentWorkspaceRepository, [certificateStudentSavedItemHydrationGateway, studentToolPrivateSavedItemHydrationGateway, internationalTestStudentSavedItemHydrationGateway, majorStudentSavedItemHydrationGateway, universityStudentSavedItemHydrationGateway, scholarshipStudentSavedItemHydrationGateway, cmsStudentSavedItemHydrationGateway, serviceStudentSavedItemHydrationGateway, courseStudentSavedItemHydrationGateway, studyDestinationStudentSavedItemHydrationGateway, careerStudentSavedItemHydrationGateway])).scoped(),
    courseStudentDashboardReadGateway: asFunction(({ courseProgressRepository, courseRepository }) => new CourseStudentDashboardReadGateway(courseProgressRepository, courseRepository)).scoped(),
    certificateStudentDashboardReadGateway: asFunction(({ certificateReadModelService }) => new CertificateStudentDashboardReadGateway(certificateReadModelService)).scoped(),
    studentDashboardHydrationService: asFunction(({ studentWorkspaceUseCases, courseStudentDashboardReadGateway, certificateStudentDashboardReadGateway, studentServiceRequestUseCases }) => new StudentDashboardHydrationService(studentWorkspaceUseCases, courseStudentDashboardReadGateway, certificateStudentDashboardReadGateway, studentServiceRequestUseCases)).scoped(),
    adminCmsUseCases: asFunction(({ cmsRepository, cmsDeliveryCache, assetReferencePolicy }) => new AdminCmsUseCases(cmsRepository, cmsDeliveryCache, assetReferencePolicy)).scoped(),
    publicCmsUseCases: asFunction(({ cmsRepository, cmsDeliveryCache }) => new PublicCmsUseCases(cmsRepository, cmsDeliveryCache)).scoped(),
    studentToolRegistryUseCases: asFunction(({ studentToolRegistryRepository, studentToolActivationReadinessService, studentToolHealthService, studentToolDependencyHealthGateway, assetReferencePolicy }) => new StudentToolRegistryUseCases(studentToolRegistryRepository, studentToolActivationReadinessService, studentToolHealthService, studentToolDependencyHealthGateway, assetReferencePolicy)).scoped(),
    studentToolExecutionUseCases: asFunction(({ studentToolRegistryRepository, studentToolHandlerRegistry, studentToolRateLimitGateway, studentToolDependencyHealthGateway, studentToolResultProtector, studentToolSaveGateway }) => new StudentToolExecutionUseCases(studentToolRegistryRepository, studentToolHandlerRegistry, studentToolRateLimitGateway, studentToolDependencyHealthGateway, studentToolResultProtector, studentToolSaveGateway)).scoped(),
    referenceOwnerReviewGateway: asFunction(({ prisma }) => new PrismaReferenceOwnerReviewGateway(prisma)).singleton(),
    referenceOwnerReviewUseCases: asFunction(({ referenceOwnerReviewGateway, atomicDomainMutationCoordinator }) => new ReferenceOwnerReviewUseCases(referenceOwnerReviewGateway, atomicDomainMutationCoordinator)).scoped(),
    referenceDataUseCases: asFunction(({ referenceDataRepository, atomicAuditedOutboxMutationExecutor, referenceDataValidationService, assetReferencePolicy }) =>
      new ReferenceDataUseCases(referenceDataRepository, undefined, undefined, atomicAuditedOutboxMutationExecutor, referenceDataValidationService, assetReferencePolicy)).scoped(),
    studyDestinationUseCases: asFunction(({ studyDestinationRepository, referenceDataRepository, assetReferencePolicy, atomicDomainMutationCoordinator, processAssetLifecycleUseCase }) =>
      new StudyDestinationUseCases(studyDestinationRepository, referenceDataRepository, referenceDataRepository, undefined, assetReferencePolicy, atomicDomainMutationCoordinator, processAssetLifecycleUseCase)).scoped(),
    referenceResolver: asFunction(({ referenceDataRepository }) => new ReferenceResolverService(referenceDataRepository)).scoped(),
    serviceReferenceGateway: asFunction(({ referenceResolver }) => new CanonicalServiceReferenceGateway(referenceResolver)).scoped(),
    adminServiceCatalogUseCases: asFunction(({ serviceCatalogRepository, serviceReferenceGateway, assetReferencePolicy, serviceOperationsRepository }) => new AdminServiceCatalogUseCases(serviceCatalogRepository, serviceReferenceGateway, assetReferencePolicy, serviceOperationsRepository)).scoped(),
    publicServiceCatalogUseCases: asFunction(({ serviceCatalogRepository }) => new PublicServiceCatalogUseCases(serviceCatalogRepository)).scoped(),
    studentServiceRequestUseCases: asFunction(({ serviceCatalogRepository, serviceRequestRepository, assetReferencePolicy, publishedApplicationResolver }) => new StudentServiceRequestUseCases(serviceCatalogRepository, serviceRequestRepository, assetReferencePolicy, async (id: string) => (await publishedApplicationResolver(id))?.id ?? null)).scoped(),
    financeAdminUseCases: asFunction(({ financeRepository }) => new FinanceAdminUseCases(financeRepository)).scoped(),
    financePlatformUseCases: asFunction(({ financeRepository, financeCurrencyReferenceGateway, financePaymentGatewayRegistry, financeBankTransferGatewayRegistry, financeFxRateProvider, financeTransferFeePolicy, assetReferencePolicy }) =>
      new FinancePlatformUseCases(financeRepository, {
        assetReferencePolicy,
        currencyReference: financeCurrencyReferenceGateway,
        paymentGateways: financePaymentGatewayRegistry,
        bankTransferGateways: financeBankTransferGatewayRegistry,
        fxRateProvider: financeFxRateProvider,
        transferFeePolicy: financeTransferFeePolicy,
      })).scoped(),
    financeStudentUseCases: asFunction(({ financeRepository }) => new FinanceStudentUseCases(financeRepository)).scoped(),
    serviceFinanceGateway: asFunction(({ financePlatformUseCases }) => new Phase19ServiceFinanceGateway(financePlatformUseCases)).scoped(),
    adminServiceFulfillmentUseCases: asFunction(({ serviceCatalogRepository, serviceRequestRepository, serviceFinanceGateway, serviceOperationsRepository }) => new AdminServiceFulfillmentUseCases(serviceCatalogRepository, serviceRequestRepository, serviceFinanceGateway, serviceOperationsRepository)).scoped(),
    careerReferenceGateway: asFunction(({ referenceResolver, referenceDataRepository }) => new CanonicalCareerReferenceGateway(referenceResolver, referenceDataRepository)).scoped(),
    careerAdminUseCases: asFunction(({ careerRepository, careerReferenceGateway, assetReferencePolicy }) => new CareerAdminUseCases(careerRepository, careerReferenceGateway, assetReferencePolicy)).scoped(),
    careerPublicUseCases: asFunction(({ careerRepository, careerReferenceGateway }) => new CareerPublicUseCases(careerRepository, careerReferenceGateway)).scoped(),
    internationalTestConsumerReadGateway: asFunction(({ prisma }) => new PrismaInternationalTestConsumerReadGateway(prisma)).scoped(),
    internationalTestAdminUseCases: asFunction(({ internationalTestRepository, referenceResolver, degreeLevelRepository, academicTaxonomyRepository, atomicDomainMutationCoordinator, assetReferencePolicy }) =>
      new InternationalTestAdminUseCases(
        internationalTestRepository,
        undefined,
        undefined,
        undefined,
        referenceResolver,
        degreeLevelRepository,
        atomicDomainMutationCoordinator,
        academicTaxonomyRepository,
        assetReferencePolicy
      )
    ).scoped(),
    aiExecutionUseCases: asFunction(({ aiPlatformRepository, aiProviderRegistry, aiAsyncPayloadProtector }) => new AIExecutionOrchestrator(aiPlatformRepository, aiProviderRegistry, aiAsyncPayloadProtector)).scoped(),
    aiPlatformAdminUseCases: asFunction(({ aiPlatformRepository, aiProviderRegistry }) => new AIPlatformAdminUseCases(aiPlatformRepository, aiProviderRegistry)).scoped(),
    aiWorkflowUseCases: asFunction(({ aiPlatformRepository, aiExecutionUseCases, aiAsyncPayloadProtector }) => new AIWorkflowUseCases(aiPlatformRepository, aiExecutionUseCases, aiAsyncPayloadProtector)).scoped(),
    aiEvaluationUseCases: asFunction(({ aiPlatformRepository, aiExecutionUseCases, aiWorkflowUseCases }) => new AIEvaluationUseCases(aiPlatformRepository, aiExecutionUseCases, aiWorkflowUseCases)).scoped(),
    aiKnowledgeUseCases: asFunction(({ aiPlatformRepository, aiProviderRegistry, publicCmsUseCases, aiAsyncPayloadProtector }) => new AIKnowledgeUseCases(aiPlatformRepository, aiProviderRegistry, new CmsAIKnowledgeOwnerGateway(publicCmsUseCases), aiAsyncPayloadProtector)).scoped(),
    importAdminUseCases: asFunction(({ importRepository, importQueueGateway, importHandoffDispatcher, importWorkerProtocol }) => new ImportAdminUseCases(importRepository, importQueueGateway, importHandoffDispatcher, importWorkerProtocol, sweepOrphanImportSpools)).scoped(),
    majorImportStagingUseCase: asFunction(({ importAdminUseCases }) => new MajorImportStagingUseCase(importAdminUseCases)).scoped(),
    ingestAssetUseCase: asFunction(({ assetRecordRepository, assetStorageGateway }) => new IngestAssetUseCase(assetRecordRepository, assetStorageGateway)).scoped(),
    assetGovernanceGateway: asFunction(({prisma}) => new PrismaAssetGovernanceGateway(prisma)).scoped(),
    assetGovernanceUseCases: asFunction(({assetGovernanceGateway,assetStorageGateway,atomicDomainMutationCoordinator})=>new AssetGovernanceUseCases(assetGovernanceGateway,assetStorageGateway,atomicDomainMutationCoordinator)).scoped(),
    processAssetLifecycleUseCase: asFunction(({ assetRecordRepository, assetStorageGateway, assetUsageRegistryGateway, assetMalwareScannerGateway, assetSanitizationGateway }) => new ProcessAssetLifecycleUseCase(assetRecordRepository, assetStorageGateway, assetUsageRegistryGateway, assetMalwareScannerGateway, assetSanitizationGateway)).scoped(),
    assetRetentionGateway: asFunction(({ prisma, processAssetLifecycleUseCase }) => isPrisma ? new PrismaAssetRetentionGateway(prisma, processAssetLifecycleUseCase) : createUnavailableCapability('assetRetentionGateway')).scoped(),
    studentPrivateResultRetentionGateway: asFunction(
      ({ prisma }) => new PrismaStudentPrivateResultRetentionGateway(prisma),
    ).singleton(),
    retentionSweepUseCase: asFunction(
      ({
        importRetentionGateway,
        auditRetentionGateway,
        assetRetentionGateway,
        studentPrivateResultRetentionGateway,
        retentionDecisionRepository,
      }) =>
        new RetentionSweepUseCase(
          [
            importRetentionGateway,
            auditRetentionGateway,
            assetRetentionGateway,
            studentPrivateResultRetentionGateway,
          ],
          retentionDecisionRepository,
        ),
    ).scoped(),
    assetLifecycleRecoveryGateway: asFunction(({prisma})=>new PrismaAssetLifecycleRecoveryGateway(prisma)).scoped(),
    recoverAssetLifecycleUseCase: asFunction(({assetLifecycleRecoveryGateway,assetStorageGateway,atomicDomainMutationCoordinator})=>new RecoverAssetLifecycleUseCase(assetLifecycleRecoveryGateway,assetStorageGateway,atomicDomainMutationCoordinator)).scoped(),
    assetLifecycleRecoveryBackgroundJobHandler: asFunction(({recoverAssetLifecycleUseCase})=>new AssetLifecycleRecoveryBackgroundJobHandler(recoverAssetLifecycleUseCase,readConfig<boolean>('ASSET_LIFECYCLE_RECOVERY_ENABLED')===true)).scoped(),
    recoverAssetActivationsUseCase: asFunction(({ assetRecordRepository, processAssetLifecycleUseCase, auditRecordRepo }) =>
      new RecoverAssetActivationsUseCase(assetRecordRepository, processAssetLifecycleUseCase, auditRecordRepo)).scoped(),
    assetActivationRecoveryBackgroundJobHandler: asFunction(({ recoverAssetActivationsUseCase }) =>
      new AssetActivationRecoveryBackgroundJobHandler(recoverAssetActivationsUseCase, readConfig<boolean>('ASSET_ACTIVATION_RECOVERY_ENABLED') === true)).scoped(),
    retentionBackgroundJobHandler: asFunction(({ retentionSweepUseCase }) => new RetentionBackgroundJobHandler(retentionSweepUseCase)).scoped(),
    cmsScheduledPublishingBackgroundJobHandler: asFunction(({ adminCmsUseCases }) => new CmsScheduledPublishingBackgroundJobHandler(adminCmsUseCases)).scoped(),
    importQueueBackgroundJobHandler: asFunction(({ importAdminUseCases }) => new ImportQueueBackgroundJobHandler(importAdminUseCases)).scoped(),
    aiAsyncBackgroundJobHandler: asFunction(({ aiExecutionUseCases }) => new AIAsyncBackgroundJobHandler(aiExecutionUseCases)).scoped(),
    careerMaintenanceBackgroundJobHandler: asFunction(({ careerAdminUseCases }) => new CareerMaintenanceBackgroundJobHandler(careerAdminUseCases, readConfig<boolean>('CAREERS_MAINTENANCE_ENABLED') === true)).scoped(),
    serviceMaintenanceBackgroundJobHandler: asFunction(({ adminServiceFulfillmentUseCases, serviceOperationsUseCases }) => new ServiceMaintenanceBackgroundJobHandler(adminServiceFulfillmentUseCases,serviceOperationsUseCases,readConfig<boolean>('SERVICES_MAINTENANCE_ENABLED') === true)).scoped(),
    financeReconciliationBackgroundJobHandler: asFunction(({ financePlatformUseCases }) => new FinanceReconciliationBackgroundJobHandler(financePlatformUseCases)).scoped(),
    notificationDeliveryBackgroundJobHandler: asFunction(({ notificationDeliveryRepo, notificationDeliveryGateway, notificationPrefGateway, studentApplicationReminderDeliveryPolicy, notificationRecipientGateway }) => new NotificationDeliveryBackgroundJobHandler(notificationDeliveryRepo, notificationDeliveryGateway, notificationPrefGateway, studentApplicationReminderDeliveryPolicy, notificationRecipientGateway)).scoped(),
    analyticsRetentionBackgroundJobHandler: asFunction(({ publicAnalyticsUseCases, managedApplicationEvidenceUseCases }) => new AnalyticsRetentionBackgroundJobHandler(publicAnalyticsUseCases, managedApplicationEvidenceUseCases)).scoped(),
    backgroundJobHandlerRegistry: asFunction(({ analyticsRetentionBackgroundJobHandler, assetLifecycleRecoveryBackgroundJobHandler, auditAlertEvaluationBackgroundJobHandler, careerMaintenanceBackgroundJobHandler, serviceMaintenanceBackgroundJobHandler, assetActivationRecoveryBackgroundJobHandler, retentionBackgroundJobHandler, cmsScheduledPublishingBackgroundJobHandler, importQueueBackgroundJobHandler, aiAsyncBackgroundJobHandler, financeReconciliationBackgroundJobHandler, notificationDeliveryBackgroundJobHandler }) => new BackgroundJobHandlerRegistry([
      analyticsRetentionBackgroundJobHandler,
      assetLifecycleRecoveryBackgroundJobHandler,
      auditAlertEvaluationBackgroundJobHandler,
      assetActivationRecoveryBackgroundJobHandler,
      retentionBackgroundJobHandler,
      cmsScheduledPublishingBackgroundJobHandler,
      importQueueBackgroundJobHandler,
      aiAsyncBackgroundJobHandler,
      financeReconciliationBackgroundJobHandler,
      serviceMaintenanceBackgroundJobHandler,
      careerMaintenanceBackgroundJobHandler,
      notificationDeliveryBackgroundJobHandler,
    ])).scoped(),
    durableBackgroundWorker: asFunction(({ durableBackgroundJobQueue, backgroundJobHandlerRegistry, backgroundWorkerRuntimeState }) =>
      new DurableBackgroundWorker(durableBackgroundJobQueue, backgroundJobHandlerRegistry, backgroundWorkerRuntimeState)).scoped(),
    adminAcademicTaxonomyUseCases: asFunction(({ academicTaxonomyRepository, academicTaxonomyValidationService, atomicDomainMutationCoordinator, canonicalAcademicUsageGateway }) => new AdminAcademicTaxonomyUseCases(academicTaxonomyRepository, academicTaxonomyValidationService, undefined, atomicDomainMutationCoordinator, canonicalAcademicUsageGateway)).scoped(),
    // Identity
    provisionIdentityUseCase: asFunction(({ identityRepository }) => new ProvisionIdentityUseCase(identityRepository)).scoped(),
    activateIdentityUseCase: asFunction(({ identityRepository }) => new ActivateIdentityUseCase(identityRepository)).scoped(),
    suspendIdentityUseCase: asFunction(({ identityRepository, sessionManager }) => new SuspendIdentityUseCase(identityRepository, sessionManager)).scoped(),
    archiveIdentityUseCase: asFunction(({ identityRepository, sessionManager }) => new ArchiveIdentityUseCase(identityRepository, sessionManager)).scoped(),
    purgeIdentityUseCase: asFunction(({ identityRepository, sessionManager }) => new PurgeIdentityUseCase(identityRepository, sessionManager)).scoped(),
    updateProfileUseCase: asFunction(({ identityRepository }) => new UpdateProfileUseCase(identityRepository)).scoped(),
    updateContactUseCase: asFunction(({ identityRepository, passwordResetTokenRepository }) => new UpdateContactUseCase(identityRepository, passwordResetTokenRepository)).scoped(),
    getIdentityUseCase: asFunction(({ identityRepository }) => new GetIdentityUseCase(identityRepository)).scoped(),
    listIdentitiesUseCase: asFunction(
      ({ identityRepository, roleRepository, roleAssignmentRepository, auditRecordRepo }) =>
        new ListIdentitiesUseCase(
          identityRepository,
          roleRepository,
          roleAssignmentRepository,
          auditRecordRepo,
        ),
    ).scoped(),

    // Authorization
    governanceApprovalGateway: asFunction(({prisma})=>new PrismaGovernanceApprovalGateway(prisma)).scoped(),
    governanceApprovalUseCases: asFunction(({governanceApprovalGateway,atomicDomainMutationCoordinator})=>new GovernanceApprovalUseCases(governanceApprovalGateway,atomicDomainMutationCoordinator)).scoped(),
    authorizationGovernanceGateway: asFunction(({ prisma }) => isPrisma ? new PrismaAuthorizationGovernanceGateway(prisma) : createUnavailableCapability('authorizationGovernanceGateway')).scoped(),
    authorizationGovernanceUseCases: asFunction(({ authorizationGovernanceGateway, atomicDomainMutationCoordinator, governanceApprovalGateway }) => new AuthorizationGovernanceUseCases(authorizationGovernanceGateway, atomicDomainMutationCoordinator, governanceApprovalGateway)).scoped(),
    managePoliciesUseCase: asFunction(
      ({ policyRepository, atomicDomainMutationCoordinator }) =>
        new ManagePoliciesUseCase(policyRepository, atomicDomainMutationCoordinator),
    ).scoped(),
    manageRolesUseCase: asFunction(({ roleRepository, atomicDomainMutationCoordinator }) =>
      new ManageRolesUseCase(roleRepository, atomicDomainMutationCoordinator)).scoped(),
    assignRoleUseCase: asFunction(({ roleAssignmentRepository, atomicDomainMutationCoordinator, identityRepository, roleRepository, staffLifecycleRepository }) =>
      new AssignRoleUseCase(roleAssignmentRepository, atomicDomainMutationCoordinator, identityRepository, roleRepository,staffLifecycleRepository)).scoped(),
    manageEmergencyAccessUseCase: asFunction(({ emergencyAccessRepository, atomicDomainMutationCoordinator }) =>
      new ManageEmergencyAccessUseCase(emergencyAccessRepository, atomicDomainMutationCoordinator)).scoped(),
    evaluateAccessUseCase: asFunction(({ authEvaluatorService }) => new EvaluateAccessUseCase(authEvaluatorService)).scoped(),
    adminBootstrapVerifier: asFunction(({ prisma }) => new AdminBootstrapVerifier(prisma)).scoped(),

    // Settings
    settingsGovernanceUseCases: asFunction(({ prisma, atomicDomainMutationCoordinator, identityRepository }) =>
      new SettingsGovernanceUseCases(new PrismaSettingsGovernanceGateway(prisma), atomicDomainMutationCoordinator, identityRepository)).scoped(),
    manageSettingsUseCase: asFunction(({ settingDefinitionRepo, settingAssignmentRepo, configurationValidationService, atomicDomainMutationCoordinator, identityRepository }) => new ManageSettingsUseCase(settingDefinitionRepo, settingAssignmentRepo, configurationValidationService, atomicDomainMutationCoordinator, identityRepository)).scoped(),
    resolveConfigurationUseCase: asFunction(({ configurationResolutionService }) => new ResolveConfigurationUseCase(configurationResolutionService)).scoped(),

    // Files
    manageFilesUseCase: asFunction(({ fileRepo, storageGateway, fileIntegrityValidationService }) => new ManageFilesUseCase(fileRepo, storageGateway, fileIntegrityValidationService)).scoped(),

    // Notification
    templatesUseCase: asFunction(({ notificationTemplateRepo }) => new ManageNotificationTemplatesUseCase(notificationTemplateRepo)).scoped(),
    intentsUseCase: asFunction(({ notificationIntentRepo, notificationPrefGateway, notificationTemplateRepo, notificationRecipientGateway }) => new ManageNotificationIntentsUseCase(notificationIntentRepo, notificationPrefGateway, notificationTemplateRepo, notificationRecipientGateway)).scoped(),

    // Others
    auditWorkspaceGateway: asFunction(({ prisma, notificationRecipientGateway, notificationTemplateRepo,authEvaluatorService,principalAccessValidator , staffLifecycleRepository}) => new PrismaAuditWorkspaceGateway(prisma, async (identityId, templateId) => {
      await notificationRecipientGateway.assertEligible(identityId);
      const { TemplateId } = await import('@manaratak/domain');
      const template = await notificationTemplateRepo.findById(TemplateId.create(templateId));
      if (!template || template.requiredVariables.some((name: string) => !['ruleName','matchedCount','actionUrl'].includes(name))) throw new Error('AUDIT_ALERT_TEMPLATE_INVALID');
    },async id=>(await principalAccessValidator.isAuthenticationAllowed(id))&&(await staffLifecycleRepository.adminAccessAllowed(id))&&(await authEvaluatorService.evaluatePermission(id,'admin:audit:cases:view',{requestTime:new Date()})).isGranted)).scoped(),
    auditWorkspaceChoices:asFunction(({prisma,authEvaluatorService,principalAccessValidator,staffLifecycleRepository})=>async()=>{
      const rows=await prisma.identityRecord.findMany({where:{type:'Human',status:'ACTIVE'},select:{id:true,user:{select:{displayName:true}}},orderBy:{id:'asc'},take:100});
      const agents:Array<{id:string;label:string}>=[];
      for(const row of rows){if(await principalAccessValidator.isAuthenticationAllowed(row.id)&&(await staffLifecycleRepository.adminAccessAllowed(row.id))&&(await authEvaluatorService.evaluatePermission(row.id,'admin:audit:cases:view',{requestTime:new Date()})).isGranted)agents.push({id:row.id,label:row.user?.displayName||row.id});}
      const rowsTemplates=await prisma.notificationTemplateRecord.findMany({where:{active:true},select:{id:true,requiredVariables:true},orderBy:{id:'asc'},take:100});
      const templates=rowsTemplates.filter((row:{requiredVariables:unknown})=>Array.isArray(row.requiredVariables)&&row.requiredVariables.every((v:unknown)=>typeof v==='string'&&['ruleName','matchedCount','actionUrl'].includes(v))).map((row:{id:string})=>({id:row.id,label:row.id}));
      return {agents,templates};
    }).scoped(),
    auditWorkspaceUseCases: asFunction(({ auditWorkspaceGateway, atomicDomainMutationCoordinator }) => new AuditWorkspaceUseCases(auditWorkspaceGateway,atomicDomainMutationCoordinator)).scoped(),
    auditAlertEvaluationGateway: asFunction(({ prisma, auditWorkspaceGateway, intentsUseCase }) => new PrismaAuditAlertEvaluationGateway(prisma,auditWorkspaceGateway,intentsUseCase)).scoped(),
    auditAlertEvaluation: asFunction(({ auditAlertEvaluationGateway }) => new AuditAlertEvaluation(auditAlertEvaluationGateway)).scoped(),
    auditAlertEvaluationBackgroundJobHandler: asFunction(({ auditAlertEvaluation }) => new AuditAlertEvaluationBackgroundJobHandler(auditAlertEvaluation, readConfig<boolean>('AUDIT_ALERTS_ENABLED') === true)).scoped(),
    auditWorkspaceRouter: asFunction(cradle => AuditWorkspaceRouter.create(cradle)).scoped(),
    manageAuditRecordsUseCase: asFunction(({ auditRecordRepo }) => new ManageAuditRecordsUseCase(auditRecordRepo)).scoped(),
    manageSearchUseCase: asFunction(({ searchRequestRepo, searchEngineGateway }) => new ManageSearchUseCase(searchRequestRepo, searchEngineGateway)).scoped(),
    manageCacheUseCase: asFunction(({ cacheEntryRepo, cacheExecutionGateway }) => new ManageCacheUseCase(cacheEntryRepo, cacheExecutionGateway)).scoped(),
    manageBackgroundJobsUseCase: asFunction(({ bgJobRepo, bgJobGateway }) => new ManageBackgroundJobsUseCase(bgJobRepo, bgJobGateway)).scoped(),
    manageEnterpriseEventsUseCase: asFunction(({ enterpriseEventRepo, eventPublishingGateway }) => new ManageEnterpriseEventsUseCase(enterpriseEventRepo, eventPublishingGateway)).scoped(),
    manageWorkflowsUseCase: asFunction(({ workflowRepo, workflowExecutionGateway }) => new ManageWorkflowsUseCase(workflowRepo, workflowExecutionGateway)).scoped(),
    manageApiServicesUseCase: asFunction(({ apiServiceRepo, apiExposureGateway }) => new ManageApiServicesUseCase(apiServiceRepo, apiExposureGateway)).scoped(),
    manageSharedComponentsUseCase: asFunction(({ sharedComponentRepo, renderingGateway }) => new ManageSharedComponentsUseCase(sharedComponentRepo, renderingGateway)).scoped(),

    // --- Routers ---
    scholarshipAdminRouter: asFunction((cradle) => ScholarshipAdminRouter.create(cradle)).singleton(),
    importAdminRouter: asFunction((cradle) => ImportAdminRouter.create(cradle)).singleton(),
    courseProviderRegistryRouter: asFunction((cradle) => CourseProviderRegistryRouter.create(cradle)).singleton(),
    courseImportOperationsRouter: asFunction((cradle) => CourseImportOperationsRouter.create(cradle)).singleton(),
    scholarshipPublicRouter: asFunction((cradle) => ScholarshipPublicRouter.create(cradle)).singleton(),
    universityProgramWorkspaceUseCases:asFunction(({prisma,atomicDomainMutationCoordinator})=>new UniversityProgramWorkspaceUseCases(new PrismaUniversityProgramWorkspaceGateway(prisma),atomicDomainMutationCoordinator)).scoped(),
    universityProgramAdminRouter:asFunction(cradle=>UniversityProgramWorkspaceRouter.create(cradle)).singleton(),
    universityProgramPublicRouter:asFunction(cradle=>UniversityProgramWorkspaceRouter.create(cradle,true)).singleton(),
    universityAdminRouter: asFunction((cradle) => UniversityAdminRouter.create(cradle)).singleton(),
    universityPublicRouter: asFunction((cradle) => UniversityPublicRouter.create(cradle)).singleton(),
    majorAdminRouter: asFunction((cradle) => MajorAdminRouter.create(cradle)).scoped(),
    majorPublicRouter: asFunction((cradle) => MajorPublicRouter.create(cradle)).singleton(),
    courseAccessService: asFunction(({authEvaluatorService,courseRepository,roleAssignmentRepository,roleRepository,policyRepository}) => new CourseAccessService(authEvaluatorService,courseRepository,roleAssignmentRepository,roleRepository,policyRepository)).scoped(),
    courseAdmissionGateway: asFunction(({prisma,courseFinancialClearanceGateway})=>new PrismaCourseAdmissionGateway(prisma,courseFinancialClearanceGateway)).scoped(),
    courseAdmissionUseCases: asFunction(({courseAdmissionGateway,atomicDomainMutationCoordinator})=>new CourseAdmissionUseCases(courseAdmissionGateway,atomicDomainMutationCoordinator)).scoped(),
    courseAdmissionRouter: asFunction(cradle=>CourseAdmissionRouter.create(cradle)).singleton(),
    courseSourceReviewGateway: asFunction(({prisma})=>new PrismaCourseSourceReviewGateway(prisma)).scoped(),
    courseSourceReviewUseCases: asFunction(({courseSourceReviewGateway,atomicDomainMutationCoordinator})=>new CourseSourceReviewUseCases(courseSourceReviewGateway,atomicDomainMutationCoordinator)).scoped(),
    courseSourceReviewRouter: asFunction(cradle=>CourseSourceReviewRouter.create(cradle)).singleton(),
    courseAdminRouter: asFunction((cradle) => CourseAdminRouter.create(cradle)).singleton(),
    courseLearnerRouter: asFunction((cradle) => CourseLearnerRouter.create(cradle)).singleton(),
    importedCourseAdminRouter: asFunction((cradle) => ImportedCourseAdminRouter.create(cradle)).singleton(),
    coursePublicRouter: asFunction((cradle) => CoursePublicRouter.create(cradle)).singleton(),
    crossDomainReadModelRouter: asFunction((cradle) => CrossDomainReadModelRouter.create(cradle)).singleton(),
    certificateAdminRouter: asFunction((cradle) => CertificateAdminRouter.create(cradle)).singleton(),
    certificatePublicRouter: asFunction((cradle) => CertificatePublicRouter.create(cradle)).singleton(),
    studentWorkspaceRouter: asFunction((cradle) => StudentWorkspaceRouter.create(cradle)).singleton(),
    studentSupportAdminRouter: asFunction((cradle) => StudentSupportAdminRouter.create(cradle)).singleton(),
    supportCaseRepository: asFunction(({ prisma, authEvaluatorService, principalAccessValidator , staffLifecycleRepository}) => {
      const secret = readConfig<string>('STUDENT_SUPPORT_CURSOR_SECRET') ?? readConfig<string>('JWT_PRIVATE_KEY_PEM');
      if (!secret) throw new Error('SUPPORT_CURSOR_SECRET_REQUIRED');
      return new PrismaSupportCaseRepository(prisma, secret, async id =>
        (await principalAccessValidator.isAuthenticationAllowed(id)) && (await staffLifecycleRepository.adminAccessAllowed(id)) && (await authEvaluatorService.evaluatePermission(id, 'admin:students:support:cases:view', { requestTime: new Date() })).isGranted && (await authEvaluatorService.evaluatePermission(id, 'admin:students:support:cases:reply', { requestTime: new Date() })).isGranted);
    }).singleton(),
    supportCaseUseCases: asFunction(({supportCaseRepository,atomicDomainMutationCoordinator}) => new SupportCaseUseCases(supportCaseRepository,atomicDomainMutationCoordinator)).singleton(),
    supportAgentChoices: asFunction(({prisma,authEvaluatorService,principalAccessValidator, staffLifecycleRepository}) => async (query: string) => {
      const rows = await prisma.identityRecord.findMany({ where: { status: 'ACTIVE', type: 'Human', ...(query ? { OR: [{ id: { contains: query, mode: 'insensitive' } }, { user: { displayName: { contains: query, mode: 'insensitive' } } }] } : {}) },
        select: { id: true, user: { select: { displayName: true } }, staffMemberships: { select: { status: true, endsAt: true } } }, orderBy: { id: 'asc' }, take: 100 });
      const choices: Array<{id:string;label:string}> = [];
      for (const row of rows) {
        if (row.staffMemberships.length && !row.staffMemberships.some((member: {status:string;endsAt:Date|null}) => member.status === 'ACTIVE' && (!member.endsAt || member.endsAt > new Date()))) continue;
        if (await principalAccessValidator.isAuthenticationAllowed(row.id) && (await staffLifecycleRepository.adminAccessAllowed(row.id)) && (await authEvaluatorService.evaluatePermission(row.id,'admin:students:support:cases:view',{requestTime:new Date()})).isGranted && (await authEvaluatorService.evaluatePermission(row.id,'admin:students:support:cases:reply',{requestTime:new Date()})).isGranted)
          choices.push({id:row.id,label:row.user?.displayName || row.id});
      }
      return choices.slice(0,50);
    }).singleton(),
    supportCaseAdminRouter: asFunction(cradle => SupportCaseRouter.create(cradle)).singleton(),
    supportCaseStudentRouter: asFunction(cradle => SupportCaseRouter.create(cradle,true)).singleton(),
    cmsAdminRouter: asFunction((cradle) => CmsAdminRouter.create(cradle)).singleton(),
    cmsPublicRouter: asFunction((cradle) => CmsPublicRouter.create(cradle)).singleton(),
    studentToolsAdminRouter: asFunction((cradle) => StudentToolsAdminRouter.create(cradle)).singleton(),
    studentToolsPublicRouter: asFunction((cradle) => StudentToolsPublicRouter.create(cradle)).singleton(),
    referenceDataPublicRouter: asFunction((cradle) => ReferenceDataPublicRouter.create(cradle)).singleton(),
    referenceDataAdminRouter: asFunction((cradle) => ReferenceDataAdminRouter.create(cradle)).singleton(),
    studyDestinationAdminRouter: asFunction((cradle) => StudyDestinationAdminRouter.create(cradle)).singleton(),
    studyDestinationPublicRouter: asFunction((cradle) => StudyDestinationPublicRouter.create(cradle)).singleton(),
    serviceAdminRouter: asFunction((cradle) => ServiceAdminRouter.create(cradle)).singleton(),
    servicePublicRouter: asFunction((cradle) => ServicePublicRouter.create(cradle)).singleton(),
    financeAdminRouter: asFunction((cradle) => FinanceAdminRouter.create(cradle)).singleton(),
    careerAdminRouter: asFunction((cradle) => CareerAdminRouter.create(cradle)).singleton(),
    careerPublicRouter: asFunction((cradle) => CareerPublicRouter.create(cradle)).singleton(),
    internationalTestAdminRouter: asFunction((cradle) => InternationalTestAdminRouter.create(cradle)).singleton(),
    internationalTestPublicRouter: asFunction((cradle) => InternationalTestPublicRouter.create(cradle)).singleton(),
    aiGatewayRouter: asFunction((cradle) => AIGatewayRouter.create(cradle)).singleton(),
    aiAdminRouter: asFunction((cradle) => AIAdminRouter.create(cradle)).singleton(),
    assetPlatformRouter: asFunction((cradle) => AssetPlatformRouter.create(cradle)).singleton(),
    assetOwnerChoices: asFunction(({prisma,authEvaluatorService})=>new AssetOwnerChoices(prisma,authEvaluatorService)).singleton(),
    assetRuntimeCapabilities: asFunction(()=>{
      const configured=Boolean(assetProviderRuntimeEnvironment.MANARATAK_ASSET_PROVIDER_BASE_URL&&assetProviderRuntimeEnvironment.MANARATAK_ASSET_PROVIDER_API_KEY&&assetProviderRuntimeEnvironment.MANARATAK_ASSET_PROVIDER_SIGNING_SECRET);
      return {upload:configured,scanner:configured?'CONFIGURED_UNVERIFIED':'UNAVAILABLE',sanitizer:configured?'CONFIGURED_UNVERIFIED':'UNAVAILABLE',delivery:configured,verifiedAt:null};
    }).singleton(),
    identityRouter: asFunction((cradle) => IdentityRouter.create(cradle)).singleton(),
    staffLifecycleRepository: asFunction(({prisma,principalAccessValidator,authEvaluatorService})=>new PrismaStaffLifecycleRepository(prisma,async(id:string)=>(await principalAccessValidator.isAuthenticationAllowed(id))&&(await authEvaluatorService.evaluatePermission(id,'admin:identities:manage',{requestTime:new Date()})).isGranted)).singleton(),
    staffLifecycleUseCases: asFunction(({staffLifecycleRepository,atomicDomainMutationCoordinator})=>new StaffLifecycleUseCases(staffLifecycleRepository,atomicDomainMutationCoordinator,readConfig<string>('JWT_PRIVATE_KEY_PEM'))).singleton(),
    staffLifecycleRouter: asFunction(cradle=>StaffLifecycleRouter.create(cradle)).singleton(),
    staffWorkspaceRepository: asFunction(({prisma})=>new PrismaStaffWorkspaceRepository(prisma)).singleton(),
    staffWorkspaceUseCases: asFunction(({staffWorkspaceRepository,atomicDomainMutationCoordinator})=>new StaffWorkspaceUseCases(staffWorkspaceRepository,atomicDomainMutationCoordinator)).singleton(),
    staffAdminRouter: asFunction((cradle)=>StaffAdminRouter.create(cradle)).singleton(),
    tokenProvider: asFunction(() => {
      const nodeEnv = readConfig<string>('NODE_ENV') || 'development';
      const activeKeyId = readConfig<string>('JWT_ACTIVE_KEY_ID') || 'dev-ephemeral';
      const normalizePem = (value?: string): string | undefined => value?.replace(/\\n/g, '\n').trim() || undefined;
      let privateKeyPem = normalizePem(readConfig<string>('JWT_PRIVATE_KEY_PEM'));
      let publicKeyPem = normalizePem(readConfig<string>('JWT_PUBLIC_KEY_PEM'));
      let publicKeys: Record<string, string> = {};

      const previousKeysRaw = readConfig<string>('JWT_PREVIOUS_PUBLIC_KEYS_JSON');
      if (previousKeysRaw) {
        let parsed: unknown;
        try {
          parsed = JSON.parse(previousKeysRaw);
        } catch {
          throw new Error('JWT_PREVIOUS_PUBLIC_KEYS_JSON must be a JSON object keyed by kid.');
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('JWT_PREVIOUS_PUBLIC_KEYS_JSON must be a JSON object keyed by kid.');
        }
        publicKeys = Object.fromEntries(Object.entries(parsed as Record<string, unknown>).map(([kid, value]) => {
          if (typeof value !== 'string' || !normalizePem(value)) throw new Error(`JWT previous public key '${kid}' is invalid.`);
          return [kid, normalizePem(value)!];
        }));
      }

      if (!privateKeyPem || !publicKeyPem) {
        if (nodeEnv === 'production' || nodeEnv === 'staging') {
          throw new Error('JWT_PRIVATE_KEY_PEM and JWT_PUBLIC_KEY_PEM are required in production/staging.');
        }
        // In local development, persist the generated JWT keys to a file
        // so that restarts/rebuilds of the API server do not log out active sessions.
        const keysDir = path.resolve(process.cwd(), 'storage');
        const keysFile = path.join(keysDir, 'dev-jwt-keys.json');
        
        let stableKeys: any = null;
        try {
          if (!fs.existsSync(keysDir)) {
            fs.mkdirSync(keysDir, { recursive: true });
          }
          if (fs.existsSync(keysFile)) {
            stableKeys = JSON.parse(fs.readFileSync(keysFile, 'utf8'));
          }
        } catch {
          // ignore reading errors
        }
        
        if (stableKeys && stableKeys.privateKeyPem && stableKeys.publicKeyPem) {
          privateKeyPem = stableKeys.privateKeyPem;
          publicKeyPem = stableKeys.publicKeyPem;
        } else {
          const ephemeral = generateEphemeralJwtKeySet(activeKeyId);
          privateKeyPem = ephemeral.privateKeyPem;
          publicKeyPem = ephemeral.publicKeys[activeKeyId];
          try {
            fs.writeFileSync(keysFile, JSON.stringify({
              privateKeyPem,
              publicKeyPem
            }, null, 2), 'utf8');
          } catch {
            // ignore writing errors
          }
        }
      }

      if (!privateKeyPem || !publicKeyPem) {
        throw new Error('JWT private and public keys must be resolved on startup.');
      }

      publicKeys[activeKeyId] = publicKeyPem;
      const accessTokenTtl = Number(readConfig<number | string>('ACCESS_TOKEN_TTL_SECONDS') ?? 900);
      return new JwtTokenProvider({ activeKeyId, privateKeyPem, publicKeys }, {
        accessTokenTtl,
        issuer: readConfig<string>('JWT_ISSUER') || 'manaratak-api',
        audience: readConfig<string>('JWT_AUDIENCE') || 'manaratak-browser',
      });
    }).singleton(),
    sessionManager: asFunction(({ prisma }) => {
      const ttl = Number(readConfig<number | string>('SESSION_TTL_SECONDS') ?? 604800);
      return new PrismaSessionManager(prisma, ttl);
    }).singleton(),
    principalAccessValidator: asFunction(({ identityRepository, passwordCredentialRepository }) => new IdentityPrincipalAccessValidator(identityRepository, passwordCredentialRepository)).singleton(),
    mfaGateway: asFunction(({ prisma }) => isPrisma ? new PrismaMfaGateway(prisma, readConfig<string>('MANARATAK_MFA_ENCRYPTION_KEY')) : createUnavailableCapability('mfaGateway')).scoped(),
    mfaUseCases: asFunction(({ mfaGateway, credentialVerifier, atomicDomainMutationCoordinator, sessionManager, governanceApprovalGateway }) => {
      const requestedLocalMfaBypass = String(effectiveEnvironment.ALLOW_LOCAL_MFA_BYPASS ?? '').trim().toLowerCase() === 'true';
      const runtimeNodeEnv = String(readConfig<string>('NODE_ENV') ?? effectiveEnvironment.NODE_ENV ?? '').trim().toLowerCase();
      if (requestedLocalMfaBypass && runtimeNodeEnv !== 'development') {
        throw new Error('ALLOW_LOCAL_MFA_BYPASS is strictly forbidden outside NODE_ENV=development');
      }
      const allowLocalDevelopmentBypass = requestedLocalMfaBypass && runtimeNodeEnv === 'development';
      return new MfaUseCases(
        mfaGateway,
        credentialVerifier,
        atomicDomainMutationCoordinator,
        sessionManager,
        governanceApprovalGateway,
        { allowLocalDevelopmentBypass },
      );
    }).scoped(),
    authService: asFunction(({ tokenProvider, sessionManager, credentialVerifier, principalAccessValidator, mfaUseCases }) => new AuthService(tokenProvider, sessionManager, principalAccessValidator, credentialVerifier, mfaUseCases)).singleton(),
    credentialVerifier: asFunction(({ prisma }) => new PrismaCredentialVerifier(prisma)).singleton(),
    emailVerificationTokenRepository: asFunction(({ prisma }) => {
      if (!prisma && authProductionLike) throw new Error('AUTH_PERSISTENCE_REQUIRED');
      return prisma ? new PrismaEmailVerificationTokenRepository(prisma) : new InMemoryEmailVerificationTokenRepository();
    }).singleton(),
    emailDeliveryGateway: asFunction(() => {
      const provider = (readConfig<string>('EMAIL_DELIVERY_PROVIDER') || (authProductionLike ? '' : 'captured')).trim().toLowerCase();
      const runtimeNodeEnv = String(readConfig<string>('NODE_ENV') ?? effectiveEnvironment.NODE_ENV ?? '').trim().toLowerCase();
      if (provider === 'captured' && !authProductionLike) {
        return new CapturedEmailDeliveryGateway({ logToConsole: runtimeNodeEnv === 'development' });
      }
      if (provider === 'smtp') {
        const port = Number(readConfig<string | number>('SMTP_PORT') || 0);
        const secure = String(readConfig<string | boolean>('SMTP_SECURE') || 'false') === 'true';
        const starttls = String(readConfig<string | boolean>('SMTP_STARTTLS') || '') === 'true' || (!secure && port === 587);
        return new SmtpEmailDeliveryGateway({
          host: readConfig<string>('SMTP_HOST') || '',
          port,
          secure,
          starttls,
          from: readConfig<string>('SMTP_FROM') || '',
          username: readConfig<string>('SMTP_USERNAME'),
          password: readConfig<string>('SMTP_PASSWORD'),
          publicWebUrl: readConfig<string>('PUBLIC_WEB_URL'),
        });
      }
      if (provider === 'resend') {
        return new ResendEmailDeliveryGateway({
          apiKey: readConfig<string>('RESEND_API_KEY') || '',
          from: readConfig<string>('EMAIL_FROM') || readConfig<string>('SMTP_FROM') || '',
          publicWebUrl: readConfig<string>('PUBLIC_WEB_URL'),
        });
      }
      if ((readConfig<string>('MANARATAK_LAUNCH_PROFILE') || effectiveEnvironment.MANARATAK_LAUNCH_PROFILE) === 'core') {
        return {
          capabilityStatus: 'NOT_CONFIGURED',
          async sendVerificationEmail() {
            throw new Error('EMAIL_DELIVERY_NOT_CONFIGURED');
          },
          async sendPasswordResetEmail() {
            throw new Error('EMAIL_DELIVERY_NOT_CONFIGURED');
          },
        };
      }
      throw new Error('Email delivery provider is not configured for this runtime');
    }).singleton(),
    registerUserUseCase: asFunction(({ identityRepository, emailVerificationTokenRepository, emailDeliveryGateway, roleAssignmentRepository, prisma }) => {
      return new RegisterUserUseCase({
        identityRepository,
        tokenRepository: emailVerificationTokenRepository,
        emailDeliveryGateway,
        roleAssignmentRepository,
        passwordHasher: {
          hash: (pw: string) => PasswordHasher.hash(pw),
        },
        prismaClient: prisma,
      });
    }).singleton(),
    verifyEmailUseCase: asFunction(({ identityRepository, emailVerificationTokenRepository }) => {
      return new VerifyEmailUseCase(identityRepository, emailVerificationTokenRepository);
    }).singleton(),
    resendVerificationUseCase: asFunction(({ identityRepository, emailVerificationTokenRepository, emailDeliveryGateway }) => {
      return new ResendVerificationUseCase(identityRepository, emailVerificationTokenRepository, emailDeliveryGateway);
    }).singleton(),
    authRateLimitKey: asFunction(() => {
      const secret = readConfig<string>('CSRF_SECRET') || (!authProductionLike ? DEVELOPMENT_CSRF_SECRET : '');
      if (!secret || (authProductionLike && !isStrongRuntimeSecret(secret))) throw new Error('AUTH_RATE_LIMIT_SECRET_REQUIRED');
      return (value: string) => createHmac('sha256', secret).update('auth-rate:v1\0').update(value).digest('hex');
    }).singleton(),
    passwordResetTokenRepository: asFunction(({ prisma }) => {
      if (!prisma && authProductionLike) throw new Error('AUTH_PERSISTENCE_REQUIRED');
      return prisma ? new PrismaPasswordResetTokenRepository(prisma) : new InMemoryPasswordResetTokenRepository();
    }).singleton(),
    forgotPasswordUseCase: asFunction(({ identityRepository, passwordResetTokenRepository, emailDeliveryGateway }) => new ForgotPasswordUseCase({
      identityRepository, tokenRepository: passwordResetTokenRepository, emailDeliveryGateway,
    })).singleton(),
    resetPasswordUseCase: asFunction(({ identityRepository, passwordResetTokenRepository, sessionManager, prisma }) => new ResetPasswordUseCase({
      identityRepository, tokenRepository: passwordResetTokenRepository, sessionManager,
      passwordHasher: { hash: (pw: string) => PasswordHasher.hash(pw) }, prismaClient: prisma,
    })).singleton(),
    passwordCredentialRepository: asFunction(({ prisma }) => new PrismaPasswordCredentialRepository(prisma)).singleton(),
    disablePasswordCredentialUseCase: asFunction(({ passwordCredentialRepository, principalAccessValidator, authEvaluatorService }) => new DisablePasswordCredentialUseCase(
      passwordCredentialRepository, principalAccessValidator, authEvaluatorService,
    )).singleton(),
    changePasswordUseCase: asFunction(({ passwordCredentialRepository, principalAccessValidator }) => new ChangePasswordUseCase(
      passwordCredentialRepository, principalAccessValidator, PasswordHasher,
    )).singleton(),
    googleOAuthUseCase: asFunction(({ identityRepository, roleAssignmentRepository, prisma }) => new GoogleOAuthUseCase({
      identityRepository,
      roleAssignmentRepository,
      prismaClient: prisma,
    })).singleton(),
    googleOAuthConfig: asFunction(() => {
      const clientId = (readConfig<string>('GOOGLE_CLIENT_ID') || effectiveEnvironment.GOOGLE_CLIENT_ID || '').trim();
      const clientSecret = (readConfig<string>('GOOGLE_CLIENT_SECRET') || effectiveEnvironment.GOOGLE_CLIENT_SECRET || '').trim();
      const apiBaseUrl = (readConfig<string>('API_BASE_URL') || effectiveEnvironment.API_BASE_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const publicWebUrl = (readConfig<string>('PUBLIC_WEB_URL') || effectiveEnvironment.PUBLIC_WEB_URL || 'http://localhost:3000').replace(/\/+$/, '');
      const redirectUri = (readConfig<string>('GOOGLE_REDIRECT_URI') || effectiveEnvironment.GOOGLE_REDIRECT_URI || `${apiBaseUrl}/api/v1/auth/google/callback`).trim();
      const stateSigningSecret = readConfig<string>('CSRF_SECRET') || (!authProductionLike ? DEVELOPMENT_CSRF_SECRET : '');
      const secureCookie = authProductionLike || String(readConfig<string | boolean>('SECURE_COOKIE') || effectiveEnvironment.SECURE_COOKIE || '') === 'true';
      return {
        clientId,
        clientSecret,
        redirectUri,
        publicWebUrl,
        stateSigningSecret,
        secureCookie,
      };
    }).singleton(),
    authRouter: asFunction((cradle) => AuthRouter.create(cradle)).singleton(),
    authorizationAdminRouter: asFunction((cradle) => AuthorizationAdminRouter.create(cradle)).singleton(),
    authorizationRuntimeRouter: asFunction((cradle) => AuthorizationRuntimeRouter.create(cradle)).singleton(),
    settingsAdminRouter: asFunction((cradle) => SettingsAdminRouter.create(cradle)).singleton(),
    settingsRuntimeRouter: asFunction((cradle) => SettingsRuntimeRouter.create(cradle)).singleton(),
    fileManagementRouter: asFunction((cradle) => FileManagementRouter.create(cradle)).singleton(),
    notificationRouter: asFunction((cradle) => NotificationRouter.create(cradle)).singleton(),
    auditRouter: asFunction((cradle) => AuditRouter.create(cradle)).singleton(),
    publishedApplicationResolver: asFunction(({ scholarshipRepository, publicScholarshipUseCases }) => async (id: string) => {
      const owner = /^[a-f0-9-]{36}$/i.test(id) ? await scholarshipRepository.findById(id) : await scholarshipRepository.findBySlug(id);
      if (!owner) return null;
      try { const published = await publicScholarshipUseCases.getScholarship(owner.slug, 'ar'); return { id: owner.id, applicationUrl: published.applicationUrl }; }
      catch { return null; }
    }).scoped(),
    executiveDashboardGateway: asFunction(({ prisma }) => new PrismaExecutiveDashboardGateway(prisma)).scoped(),
    reviewWorkspaceGateway: asFunction(({ prisma }) => new PrismaReviewWorkspaceGateway(prisma)).scoped(),
    reviewWorkspaceUseCases: asFunction(({ reviewWorkspaceGateway, authEvaluatorService }) => new ReviewWorkspaceUseCases(reviewWorkspaceGateway, authEvaluatorService)).scoped(),
    reviewWorkspaceRouter: asFunction(({ reviewWorkspaceUseCases }) => ReviewWorkspaceRouter.create(reviewWorkspaceUseCases)).singleton(),
    publicAnalyticsGateway: asFunction(({ prisma, publishedApplicationResolver }) => new PrismaPublicAnalyticsGateway(prisma, publishedApplicationResolver)).scoped(),
    executiveDashboardUseCases: asFunction(({ executiveDashboardGateway }) => new ExecutiveDashboardUseCases(executiveDashboardGateway, readConfig<boolean>('PUBLIC_ANALYTICS_ENABLED') === true)).scoped(),
    publicAnalyticsUseCases: asFunction(({ publicAnalyticsGateway }) => new PublicAnalyticsUseCases(publicAnalyticsGateway, readConfig<boolean>('PUBLIC_ANALYTICS_ENABLED') === true)).scoped(),
    managedApplicationEvidenceGateway: asFunction(({ prisma, publishedApplicationResolver }) => new PrismaManagedApplicationEvidenceGateway(prisma, publishedApplicationResolver)).scoped(),
    managedApplicationEvidenceUseCases: asFunction(({ managedApplicationEvidenceGateway, serviceRequestRepository, assetReferencePolicy, serviceFinanceGateway }) => new ManagedApplicationEvidenceUseCases(managedApplicationEvidenceGateway, serviceRequestRepository, assetReferencePolicy, serviceFinanceGateway)).scoped(),
    executiveDashboardRouter: asFunction((cradle) => ExecutiveDashboardRouter.create(cradle.executiveDashboardUseCases, cradle.authEvaluatorService, {
      universities: () => cradle.adminUniversityUseCases.listUniversities({page:1,pageSize:1,countOnly:true}),
      scholarships: () => cradle.adminScholarshipUseCases.listScholarships({page:1,pageSize:1,countOnly:true}),
      majors: () => cradle.adminMajorUseCases.listMajors({page:1,pageSize:1,countOnly:true,catalog:'false'}),
      courses: () => cradle.adminCourseUseCases.listCourses({page:1,pageSize:1}),
      tests: () => cradle.internationalTestAdminUseCases.list({page:1,pageSize:1,countOnly:true}),
      careers: () => cradle.careerAdminUseCases.listJobs({page:1,pageSize:1,countOnly:true}),
      cms: () => cradle.adminCmsUseCases.listContent({page:1,pageSize:1,countOnly:true}),
    })).singleton(),
    publicAnalyticsRouter: asFunction(({ publicAnalyticsUseCases }) => createPublicAnalyticsRouter(publicAnalyticsUseCases)).singleton(),
    managedApplicationEvidenceRouter: asFunction(({ managedApplicationEvidenceUseCases, authEvaluatorService, serviceRequestRepository }) => ManagedApplicationEvidenceRouter.create(managedApplicationEvidenceUseCases, authEvaluatorService, serviceRequestRepository)).singleton(),
    searchRouter: asFunction((cradle) => SearchRouter.create(cradle)).singleton(),
    cacheRouter: asFunction((cradle) => CacheRouter.create(cradle)).singleton(),
    backgroundJobRouter: asFunction((cradle) => BackgroundJobRouter.create(cradle)).singleton(),
    enterpriseEventRouter: asFunction((cradle) => EnterpriseEventRouter.create(cradle)).singleton(),
    workflowRouter: asFunction((cradle) => WorkflowRouter.create(cradle)).singleton(),
    apiFoundationRouter: asFunction((cradle) => ApiFoundationRouter.create(cradle)).singleton(),
    sharedComponentRouter: asFunction((cradle) => SharedComponentRouter.create(cradle)).singleton(),
    academicTaxonomyAdminRouter: asFunction((cradle) => AcademicTaxonomyAdminRouter.create(cradle)).singleton(),
    academicTaxonomyPublicRouter: asFunction((cradle) => AcademicTaxonomyPublicRouter.create(cradle)).singleton(),
  });
}

export { container };
import {PrismaAdminCatalogFilterReadPort} from '@manaratak/infrastructure';
import {AdminCatalogFilterRouter} from '../../presentation/api/router/AdminCatalogFilterRouter.js';
