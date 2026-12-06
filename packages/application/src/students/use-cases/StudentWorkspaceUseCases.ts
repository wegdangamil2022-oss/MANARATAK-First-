import { AssetReferencePolicy, assertAssetReferenceUsable } from '../../asset-platform/AssetReferencePolicy';
import {
  AssetSecurityClassification,
  assertStudentIntegrationEvent,
  IStudentWorkspaceDeliveryCache,
  IStudentWorkspaceRepository,
  IStudentSavedItemHydrationGateway,
  SaveStudentItemDto,
  StudentDashboardSummaryDto,
  StudentRecentActivityDto,
  StudentRecentlyViewedDto,
  StudentSavedCollectionDto,
  StudentSavedItemDto,
  StudentSavedItemType,
  StudentTimelineEntryDto,
  StudentPrivacyConsentDecisionDto,
  UpdateStudentPrivacyConsentDto,
  StudentWorkspaceDto,
  StudentWorkspaceIntegrationEventDto,
  StudentSupportWorkspacePageDto,
  StudentSupportTriageFilters,
  StudentSupportOwnerReadObservation,
  StudentSupportTriagePageDto,
  StudentSupportWorkspaceDetailDto,
  StudentWorkspaceSnapshotDto,
  StudentWorkspaceStatus,
  UpsertStudentWorkspaceDto,
} from '@manaratak/domain';

export class StudentWorkspaceUseCases {
  constructor(
    private readonly repository: IStudentWorkspaceRepository,
    private readonly deliveryCache?: IStudentWorkspaceDeliveryCache | null,
    private readonly assetReferences?: AssetReferencePolicy,
    private readonly savedOwners: IStudentSavedItemHydrationGateway[] = [],
  ) {}

  public async upsertWorkspace(data: UpsertStudentWorkspaceDto): Promise<StudentWorkspaceDto> {
    this.ensureStudentReference(data.studentReferenceId);
    await assertAssetReferenceUsable(this.assetReferences, data.avatarAssetId, {
      purpose: 'STUDENT_AVATAR',
      expectedOwnerId: data.studentReferenceId,
      allowedOwnerTypes: ['STUDENT'],
      allowedMimeTypes: ['image/jpeg', 'image/png', 'image/webp'],
      allowedClassifications: [
        AssetSecurityClassification.PUBLIC,
        AssetSecurityClassification.INTERNAL,
      ],
      forbiddenReferencePrefixes: ['STUDENT-DOCUMENT-'],
    });
    const current = await this.requireReadableWorkspace(data.studentReferenceId);
    if (!Number.isSafeInteger(data.expectedVersion) || (data.expectedVersion ?? 0) <= 0) throw new Error('STUDENT_WORKSPACE_VERSION_REQUIRED');
    if (current.status === StudentWorkspaceStatus.SUSPENDED) throw new Error('STUDENT_WORKSPACE_SUSPENDED');
    if (data.status !== undefined && data.status !== current.status) throw new Error('STUDENT_WORKSPACE_LIFECYCLE_EVENT_REQUIRED');
    if (data.privacyPreferences !== undefined) throw new Error('STUDENT_PRIVACY_CONSENT_COMMAND_REQUIRED');
    return this.mutate(data.studentReferenceId, 'workspace-updated', () => this.repository.upsertWorkspace(data));
  }

  /** P15-owned privacy-minimized support read model. It deliberately excludes privacy preferences, metadata and contact data. */
  public async listSupportWorkspaces(input: { query?: string; status?: StudentWorkspaceStatus; limit?: number; cursor?: string }): Promise<StudentSupportWorkspacePageDto> {
    return this.repository.listSupportWorkspaces(input);
  }

  /** Bounded server-side support triage; never discloses event payloads or tracker notes. */
  public listSupportTriage(input:StudentSupportTriageFilters):Promise<StudentSupportTriagePageDto>{
    return this.repository.listSupportTriage(input);
  }

  /** Latest diagnostic status only; never store the owner's response or private error. */
  public async recordSupportOwnerReadObservation(input: StudentSupportOwnerReadObservation): Promise<void> {
    if (!this.repository.recordSupportOwnerReadObservation)
      throw new Error('STUDENT_SUPPORT_OWNER_OBSERVATIONS_NOT_CONFIGURED');
    return this.repository.recordSupportOwnerReadObservation(input);
  }

  public async getSupportWorkspaceDetail(studentReferenceId: string): Promise<StudentSupportWorkspaceDetailDto> {
    this.ensureStudentReference(studentReferenceId);
    const detail = await this.repository.getSupportWorkspaceDetail(studentReferenceId);
    if (!detail) throw new Error('STUDENT_WORKSPACE_NOT_FOUND');
    return detail;
  }

  public async getWorkspace(studentReferenceId: string): Promise<StudentWorkspaceDto> {
    this.ensureStudentReference(studentReferenceId);
    return this.requireReadableWorkspace(studentReferenceId);
  }

  public async getDashboard(studentReferenceId: string): Promise<StudentDashboardSummaryDto> {
    await this.requireReadableWorkspace(studentReferenceId);
    // Until a durable per-student cache generation is available, never serve Redis snapshots.
    // Workspace mutations such as saved items and notifications do not all advance workspace.version;
    // a failed Redis DEL must not expose stale consent or activity to subsequent readers.
    const summary = await this.repository.getDashboardSummary(studentReferenceId);
    if (!summary) {
      throw new Error('Student dashboard could not be loaded');
    }
    try { await this.deliveryCache?.setDashboard(studentReferenceId, summary); }
    catch { /* An optional read cache may not change the result of a canonical read. */ }
    return summary;
  }

  public async markNotificationRead(studentReferenceId: string, notificationId: string): Promise<void> {
    this.ensureStudentReference(studentReferenceId);
    await this.requireReadableWorkspace(studentReferenceId);
    if (!notificationId.trim()) throw new Error('STUDENT_NOTIFICATION_ID_REQUIRED');
    if (!this.repository.markNotificationRead) throw new Error('STUDENT_NOTIFICATION_READ_UNAVAILABLE');
    await this.mutate(studentReferenceId, 'notification-read', () => this.repository.markNotificationRead!(studentReferenceId, notificationId));
  }

  public async updatePrivacyConsent(data: UpdateStudentPrivacyConsentDto): Promise<StudentPrivacyConsentDecisionDto> {
    this.ensureStudentReference(data.studentReferenceId);
    if (data.actorType && data.actorType !== 'USER') throw new Error('STUDENT_PRIVACY_CONSENT_ACTOR_INVALID');
    if (data.actorId !== data.studentReferenceId) throw new Error('STUDENT_PRIVACY_CONSENT_ACTOR_MISMATCH');
    if (!data.purpose.trim()) throw new Error('STUDENT_PRIVACY_CONSENT_PURPOSE_REQUIRED');
    await this.requireReadableWorkspace(data.studentReferenceId);
    return this.mutate(data.studentReferenceId, 'privacy-consent-updated', () => this.repository.updatePrivacyConsent({ ...data, actorType: 'USER', source: data.source ?? 'student-workspace-api' }));
  }

  public async readPrivateToolResult(studentReferenceId: string, savedReference: string) {
    if (!this.repository.readPrivateToolResult)
      throw new Error('STUDENT_PRIVATE_RESULT_NOT_CONFIGURED');
    return this.repository.readPrivateToolResult(studentReferenceId, savedReference);
  }

  public async saveItem(data: SaveStudentItemDto): Promise<StudentSavedItemDto> {
    this.ensureStudentReference(data.studentReferenceId);
    if (!Object.values(StudentSavedItemType).includes(data.entityType)) {
      throw new Error('Unsupported saved item type');
    }
    if (!data.entityId.trim()) throw new Error('entityId is required');
    const workspace = await this.requireReadableWorkspace(data.studentReferenceId);
    if (workspace.status === StudentWorkspaceStatus.SUSPENDED)
      throw new Error('STUDENT_WORKSPACE_SUSPENDED');
    const gateway = this.savedOwners.find((owner) => owner.supports(data.entityType));
    if (!gateway) throw new Error('STUDENT_SAVED_OWNER_NOT_INTEGRATED');
    let owner;
    try {
      owner = await gateway.hydrate({
        ...data,
        id: 'CANONICAL_READ',
        savedAt: new Date(),
        updatedAt: new Date(),
      }, 'CANONICALIZE_NEW_SAVE');
    } catch {
      throw new Error('STUDENT_SAVED_OWNER_UNAVAILABLE');
    }
    if (!owner?.available || !owner.ownerId) throw new Error('STUDENT_SAVED_OWNER_NOT_PUBLIC');
    const canonical = {
      ...data,
      entityId: owner.ownerId,
      entitySlug: owner.slug ?? null,
      displayName: owner.displayName ?? null,
    };
    return this.mutate(data.studentReferenceId, 'saved-item-updated', () => this.repository.saveItem(canonical));
  }

  public async removeSavedItem(
    studentReferenceId: string,
    entityType: StudentSavedItemType,
    entityId: string,
  ): Promise<void> {
    this.ensureStudentReference(studentReferenceId);
    await this.mutate(studentReferenceId, 'saved-item-removed', () => this.repository.removeSavedItem(studentReferenceId, entityType, entityId));
  }

  public async listSavedItems(studentReferenceId: string): Promise<StudentSavedItemDto[]> {
    this.ensureStudentReference(studentReferenceId);
    await this.requireReadableWorkspace(studentReferenceId);
    return this.repository.listSavedItems(studentReferenceId);
  }

  public async createCollection(data: {
    studentReferenceId: string;
    name: string;
    description?: string | null;
    color?: string | null;
    icon?: string | null;
  }): Promise<StudentSavedCollectionDto> {
    this.ensureStudentReference(data.studentReferenceId);
    if (!data.name.trim()) throw new Error('Collection name is required');
    return this.mutate(data.studentReferenceId, 'collection-created', () => this.repository.createCollection({ ...data, name: data.name.trim() }));
  }

  public async listCollections(studentReferenceId: string): Promise<StudentSavedCollectionDto[]> {
    this.ensureStudentReference(studentReferenceId);
    await this.requireReadableWorkspace(studentReferenceId);
    return this.repository.listCollections(studentReferenceId);
  }

  public async updateCollection(
    studentReferenceId: string,
    collectionId: string,
    data: { name?: string; description?: string | null; color?: string | null; icon?: string | null },
  ): Promise<StudentSavedCollectionDto> {
    this.ensureStudentReference(studentReferenceId);
    if (data.name !== undefined && !data.name.trim()) throw new Error('Collection name is required');
    return this.mutate(studentReferenceId, 'collection-updated', () => this.repository.updateCollection(studentReferenceId, collectionId, {
      ...data,
      name: data.name?.trim(),
    }));
  }

  public async deleteCollection(studentReferenceId: string, collectionId: string): Promise<void> {
    this.ensureStudentReference(studentReferenceId);
    await this.mutate(studentReferenceId, 'collection-deleted', () => this.repository.deleteCollection(studentReferenceId, collectionId));
  }

  public async moveSavedItem(
    studentReferenceId: string,
    itemId: string,
    collectionId: string | null,
  ): Promise<StudentSavedItemDto> {
    this.ensureStudentReference(studentReferenceId);
    return this.mutate(studentReferenceId, 'saved-item-moved', () => this.repository.moveSavedItem(studentReferenceId, itemId, collectionId));
  }

  public async recordActivity(
    data: Omit<StudentRecentActivityDto, 'id' | 'occurredAt'>,
  ): Promise<StudentRecentActivityDto> {
    this.ensureStudentReference(data.studentReferenceId);
    if (!data.title.trim()) throw new Error('Activity title is required');
    return this.mutate(data.studentReferenceId, 'activity-recorded', () => this.repository.appendActivity(data));
  }

  public async appendTimeline(
    data: Omit<StudentTimelineEntryDto, 'id' | 'occurredAt'>,
  ): Promise<StudentTimelineEntryDto> {
    this.ensureStudentReference(data.studentReferenceId);
    return this.mutate(data.studentReferenceId, 'timeline-updated', () => this.repository.appendTimeline(data));
  }

  public async recordSearch(studentReferenceId: string, query: string): Promise<void> {
    this.ensureStudentReference(studentReferenceId);
    const normalized = query.trim().slice(0, 160);
    if (!normalized) return;
    await this.mutate(studentReferenceId, 'search-recorded', () => this.repository.recordSearch(studentReferenceId, normalized));
  }

  public async clearSearchHistory(studentReferenceId: string): Promise<void> {
    this.ensureStudentReference(studentReferenceId);
    await this.mutate(studentReferenceId, 'search-cleared', () => this.repository.clearSearchHistory(studentReferenceId));
  }

  public async recordRecentlyViewed(data: {
    studentReferenceId: string;
    entityType: StudentSavedItemType;
    entityId: string;
    entitySlug?: string | null;
  }): Promise<StudentRecentlyViewedDto | null> {
    this.ensureStudentReference(data.studentReferenceId);
    if (!data.entityId.trim()) throw new Error('entityId is required');
    return this.mutate(data.studentReferenceId, 'recently-viewed-updated', () => this.repository.recordRecentlyViewed(data));
  }

  public async listRecentlyViewed(studentReferenceId: string): Promise<StudentRecentlyViewedDto[]> {
    this.ensureStudentReference(studentReferenceId);
    await this.requireReadableWorkspace(studentReferenceId);
    return this.repository.listRecentlyViewed(studentReferenceId);
  }

  public async clearRecentlyViewed(studentReferenceId: string): Promise<void> {
    this.ensureStudentReference(studentReferenceId);
    await this.mutate(studentReferenceId, 'recently-viewed-cleared', () => this.repository.clearRecentlyViewed(studentReferenceId));
  }

  public async createSnapshot(
    studentReferenceId: string,
    label?: string | null,
  ): Promise<{ id: string; createdAt: Date }> {
    this.ensureStudentReference(studentReferenceId);
    return this.repository.createSnapshot(studentReferenceId, label?.trim().slice(0, 80));
  }

  public async listSnapshots(studentReferenceId: string): Promise<StudentWorkspaceSnapshotDto[]> {
    this.ensureStudentReference(studentReferenceId);
    await this.requireReadableWorkspace(studentReferenceId);
    return this.repository.listSnapshots(studentReferenceId);
  }

  public async restoreSnapshot(
    studentReferenceId: string,
    snapshotId: string,
    expectedVersion: number,
  ): Promise<StudentWorkspaceDto> {
    this.ensureStudentReference(studentReferenceId);
    return this.mutate(studentReferenceId, 'snapshot-restored', () => this.repository.restoreSnapshot(studentReferenceId, snapshotId, expectedVersion));
  }

  public async resetLayout(
    studentReferenceId: string,
    expectedVersion: number,
    supportActor?: { actorId: string; reason: string; correlationId?: string },
  ): Promise<StudentWorkspaceDto> {
    this.ensureStudentReference(studentReferenceId);
    if (supportActor && (!supportActor.actorId.trim() || supportActor.reason.trim().length < 6)) throw new Error('STUDENT_SUPPORT_ACTOR_REQUIRED');
    return this.mutate(studentReferenceId, 'layout-reset', () => this.repository.resetLayout(studentReferenceId, expectedVersion, supportActor));
  }

  public async consumeIntegrationEvent(
    event: StudentWorkspaceIntegrationEventDto,
  ): Promise<boolean> {
    assertStudentIntegrationEvent(event);
    if (event.eventVersion !== '1.0') throw new Error('STUDENT_EVENT_VERSION_REQUIRED');
    return this.mutate(event.studentReferenceId, 'integration-event-projected', () => this.repository.ingestIntegrationEvent(event));
  }

  /** Internal worker only. No public/student route exposes unscoped replay. */
  public replayParkedEvents(limit?:number):Promise<{processed:number;failed:number}> {
    return this.repository.replayParkedEvents(limit);
  }

  private ensureStudentReference(studentReferenceId: string): void {
    if (!studentReferenceId.trim()) {
      throw new Error('studentReferenceId is required');
    }
  }

  private async mutate<T>(studentReferenceId: string, reason: string, operation: () => Promise<T>): Promise<T> {
    const result = await operation();
    // Cache is a derived projection. A cache outage must never turn a committed mutation into an HTTP failure.
    try {
      await this.deliveryCache?.invalidate(studentReferenceId, reason);
    } catch {
      console.warn('STUDENT_WORKSPACE_CACHE_INVALIDATION_DEFERRED');
    }
    return result;
  }

  private async requireReadableWorkspace(studentReferenceId: string): Promise<StudentWorkspaceDto> {
    const workspace = await this.repository.findWorkspace(studentReferenceId);
    if (!workspace) throw new Error('STUDENT_WORKSPACE_PROVISIONING_PENDING');
    if (workspace.status === StudentWorkspaceStatus.INITIALIZING) throw new Error('STUDENT_WORKSPACE_INITIALIZING');
    if (workspace.status === StudentWorkspaceStatus.ARCHIVED) throw new Error('STUDENT_WORKSPACE_ARCHIVED');
    return workspace;
  }
}
