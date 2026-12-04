import { describe, expect, it, vi } from 'vitest';
import {
  ServiceStatus,
  StudentSavedItemType,
  StudentWorkspaceStatus,
  type IServiceCatalogRepository,
  type IStudentWorkspaceRepository,
} from '@manaratak/domain';
import { StudentWorkspaceUseCases } from '@manaratak/application';
import { ServiceStudentSavedItemHydrationGateway } from '../../src/students/StudentSavedItemHydrationGateways';

describe('ServiceStudentSavedItemHydrationGateway (166 V5.0 catalog + DB precedence)', () => {
  const createEmptyServiceRepo = (): IServiceCatalogRepository =>
    ({
      findById: vi.fn().mockResolvedValue(null),
      findBySlug: vi.fn().mockResolvedValue(null),
    }) as unknown as IServiceCatalogRepository;

  it('hydrates and canonicalizes V5.0 unified catalog services (including monthly bundles) when not yet in DB', async () => {
    const repo = createEmptyServiceRepo();
    const gateway = new ServiceStudentSavedItemHydrationGateway(repo);

    const hydrated = await gateway.hydrate(
      {
        id: 'CANONICAL_READ',
        studentReferenceId: 'student-1',
        entityType: StudentSavedItemType.SERVICE,
        entityId: 'monthly-scholarship-subscription',
        entitySlug: 'monthly-scholarship-subscription',
        displayName: 'الاشتراك الشهري في خدمات المنح',
        savedAt: new Date(),
        updatedAt: new Date(),
      },
      'CANONICALIZE_NEW_SAVE',
    );

    expect(hydrated).toEqual({
      ownerType: StudentSavedItemType.SERVICE,
      ownerId: 'monthly-scholarship-subscription',
      publicId: 'SCH-04',
      slug: 'monthly-scholarship-subscription',
      displayName: 'الاشتراك الشهري في خدمات المنح',
      lifecycleStatus: ServiceStatus.PUBLISHED,
      available: true,
    });

    const marketingBundle = await gateway.hydrate(
      {
        id: 'saved-2',
        studentReferenceId: 'student-1',
        entityType: StudentSavedItemType.SERVICE,
        entityId: 'monthly-digital-marketing-bundle',
        entitySlug: 'monthly-digital-marketing-bundle',
        savedAt: new Date(),
        updatedAt: new Date(),
      },
    );
    expect(marketingBundle.available).toBe(true);
    expect(marketingBundle.ownerId).toBe('monthly-digital-marketing-bundle');
    expect(marketingBundle.slug).toBe('monthly-digital-marketing-bundle');
  });

  it('allows StudentWorkspaceUseCases.saveItem to persist unified catalog services and still rejects unknown IDs', async () => {
    const serviceRepo = createEmptyServiceRepo();
    const gateway = new ServiceStudentSavedItemHydrationGateway(serviceRepo);

    const workspaceRepo: IStudentWorkspaceRepository = {
      upsertWorkspace: vi.fn(),
      findWorkspace: vi.fn().mockResolvedValue({
        id: 'ws-1',
        studentReferenceId: 'student-1',
        status: StudentWorkspaceStatus.ACTIVE,
        version: 1,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      updatePrivacyConsent: vi.fn(),
      saveItem: vi.fn().mockImplementation((data) =>
        Promise.resolve({
          id: 'saved-service-1',
          ...data,
          savedAt: new Date(),
          updatedAt: new Date(),
        }),
      ),
      removeSavedItem: vi.fn(),
      listSavedItems: vi.fn().mockResolvedValue([]),
      getDashboardSummary: vi.fn(),
    };

    const useCases = new StudentWorkspaceUseCases(workspaceRepo, undefined, undefined, [gateway]);

    const saved = await useCases.saveItem({
      studentReferenceId: 'student-1',
      entityType: StudentSavedItemType.SERVICE,
      entityId: 'monthly-scholarship-subscription',
      entitySlug: 'monthly-scholarship-subscription',
      displayName: 'Client supplied label',
    });

    expect(saved.entityId).toBe('monthly-scholarship-subscription');
    expect(saved.entitySlug).toBe('monthly-scholarship-subscription');
    expect(saved.displayName).toBe('الاشتراك الشهري في خدمات المنح');
    expect(workspaceRepo.saveItem).toHaveBeenCalledTimes(1);

    await expect(
      useCases.saveItem({
        studentReferenceId: 'student-1',
        entityType: StudentSavedItemType.SERVICE,
        entityId: 'nonexistent-fake-service-xyz',
      }),
    ).rejects.toThrow('STUDENT_SAVED_OWNER_NOT_PUBLIC');
  });

  it('preserves strict DB precedence so unpublished/draft DB services stay private even if slug matches catalog', async () => {
    const repo = {
      findById: vi.fn().mockResolvedValue(null),
      findBySlug: vi.fn().mockResolvedValue({
        id: 'db-svc-1',
        publicId: 'SVC-DB-1',
        slug: 'monthly-scholarship-subscription',
        displayName: 'Draft Internal Service',
        status: ServiceStatus.DRAFT,
      }),
    } as unknown as IServiceCatalogRepository;

    const gateway = new ServiceStudentSavedItemHydrationGateway(repo);
    const hydrated = await gateway.hydrate(
      {
        id: 'CANONICAL_READ',
        studentReferenceId: 'student-1',
        entityType: StudentSavedItemType.SERVICE,
        entityId: 'monthly-scholarship-subscription',
        entitySlug: 'monthly-scholarship-subscription',
        savedAt: new Date(),
        updatedAt: new Date(),
      },
      'CANONICALIZE_NEW_SAVE',
    );

    expect(hydrated.available).toBe(false);
    expect(hydrated.ownerId).toBe('db-svc-1');
  });
});
