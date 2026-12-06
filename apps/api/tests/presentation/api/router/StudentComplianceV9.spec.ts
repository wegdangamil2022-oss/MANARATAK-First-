import { describe, expect, it } from 'vitest';
import {
  normalizeArabicSearchText,
  upsertSmartStudentDocument,
  replaceSmartStudentDocument,
  listSmartStudentDocuments,
  searchStudentAccountUnified,
  unlinkGoogleLoginMethod,
  proposeServiceRequestQuote,
  decideServiceRequestQuote,
  attachV9ExtensionsOnRequestCreated,
  reviewServiceRequestRequirement,
  getServiceRequestV9Extensions,
  upsertSubServiceItem,
  isScholarshipCycleOpen,
} from '@manaratak/infrastructure';

function createInMemoryV9Prisma() {
  const docs: any[] = [];
  const usages: any[] = [];
  const bindings: any[] = [];
  const assets: any[] = [
    {
      id: 'asset-1',
      ownerId: 'stu-1',
      ownerType: 'STUDENT',
      deletedAt: null,
      reference: 'STUDENT-DOCUMENT-001',
      metadata: { originalFilename: 'passport_v1.pdf', mimeType: 'application/pdf', byteSize: 120000 },
      lifecycleState: 'ACTIVE',
      createdAt: new Date('2026-01-01T00:00:00Z'),
    },
    {
      id: 'asset-2',
      ownerId: 'stu-1',
      ownerType: 'STUDENT',
      deletedAt: null,
      reference: 'STUDENT-DOCUMENT-002',
      metadata: { originalFilename: 'passport_v2.pdf', mimeType: 'application/pdf', byteSize: 140000 },
      lifecycleState: 'ACTIVE',
      createdAt: new Date('2026-06-01T00:00:00Z'),
    },
  ];
  const credentials: any[] = [
    { id: 'cred-g', identityId: 'stu-1', type: 'google', disabled: false },
  ];
  const quotes: any[] = [];
  const requests: any[] = [
    {
      id: 'req-1',
      publicId: 'SRV-1001',
      studentReferenceId: 'stu-1',
      serviceId: 'svc-csc',
      status: 'UNDER_REVIEW',
      service: { displayName: 'التقديم على منحة الحكومة الصينية' },
      requestParameters: { serviceTitle: 'التقديم على منحة الحكومة الصينية' },
      updatedAt: new Date('2026-10-01T00:00:00Z'),
    },
  ];
  const trackers: any[] = [
    {
      id: 'trk-1',
      studentReferenceId: 'stu-1',
      scholarshipId: 'sch-csc',
      scholarshipSlug: 'csc-2026',
      stage: 'PREPARING',
      notes: 'تجهيز ملف منحة الصين',
      status: 'ACTIVE',
      ownerSnapshot: { displayName: 'منحة الحكومة الصينية CSC' },
      updatedAt: new Date('2026-10-01T00:00:00Z'),
    },
  ];
  const searchHistory: any[] = [];
  const notifications: any[] = [];
  const subItems: any[] = [];
  const applicationLinks: any[] = [];
  const requirementReviews: any[] = [];
  const scholarships: any[] = [
    {
      id: 'sch-csc',
      slug: 'csc-2026',
      displayName: 'منحة الحكومة الصينية CSC',
      applicationDeadline: new Date('2027-03-31T00:00:00Z'),
    },
    {
      id: 'sch-other',
      slug: 'other-scholarship',
      displayName: 'منحة أخرى',
      applicationDeadline: new Date('2027-06-30T00:00:00Z'),
    },
  ];
  const universities: any[] = [
    {
      id: 'uni-tsinghua',
      slug: 'tsinghua-university',
      displayName: 'جامعة تسينغهوا',
    },
  ];
  const scholarshipCycles: any[] = [
    {
      id: 'cycle-2025-closed',
      scholarshipId: 'sch-csc',
      status: 'PUBLISHED',
      opensAt: new Date('2024-11-01T00:00:00Z'),
      closesAt: new Date('2025-03-01T00:00:00Z'),
    },
    {
      id: 'cycle-2027',
      scholarshipId: 'sch-csc',
      status: 'PUBLISHED',
      opensAt: new Date('2026-01-01T00:00:00Z'),
      closesAt: new Date('2027-03-31T00:00:00Z'),
    },
    {
      id: 'cycle-other-sch',
      scholarshipId: 'sch-other',
      status: 'PUBLISHED',
      opensAt: new Date('2026-01-01T00:00:00Z'),
      closesAt: new Date('2027-06-30T00:00:00Z'),
    },
  ];
  const supportMessages: any[] = [
    {
      id: 'msg-pub',
      caseId: 'case-1',
      visibility: 'PUBLIC',
      body: 'أهلاً بك، تم استلام طلب منحة الصين بنجاح',
      createdAt: new Date('2026-10-02T00:00:00Z'),
    },
    {
      id: 'msg-int',
      caseId: 'case-1',
      visibility: 'INTERNAL',
      body: 'ملاحظة داخلية سرية للموظفين حول منحة الصين',
      createdAt: new Date('2026-10-02T01:00:00Z'),
    },
  ];
  const workspaces: any[] = [
    {
      studentReferenceId: 'stu-1',
      privacyPreferences: { retainSearchHistory: false },
      metadata: {},
    },
  ];

  const prisma: any = {
    $executeRaw: async () => 0,
    $executeRawUnsafe: async () => 0,
    $queryRaw: async () => [],
    $queryRawUnsafe: async () => [],
    $transaction: async (fn: (tx: any) => Promise<any>) => fn(prisma),
    assetRecord: {
      findFirst: async ({ where }: any) =>
        assets.find(
          (a) =>
            (!where?.id || a.id === where.id) &&
            (!where?.ownerId || a.ownerId === where.ownerId) &&
            (!where?.ownerType || a.ownerType === where.ownerType),
        ) ?? null,
      findMany: async ({ where }: any) =>
        assets.filter((a) => !where?.ownerId || a.ownerId === where.ownerId),
    },
    studentDocumentRecord: {
      findMany: async ({ where }: any) =>
        docs.filter(
          (d) =>
            (!where?.studentReferenceId || d.studentReferenceId === where.studentReferenceId) &&
            (where?.isActiveVersion === undefined || d.isActiveVersion === where.isActiveVersion),
        ),
      findFirst: async ({ where }: any) =>
        docs.find(
          (d) =>
            (!where?.id || d.id === where.id) &&
            (!where?.studentReferenceId || d.studentReferenceId === where.studentReferenceId),
        ) ?? null,
      create: async ({ data }: any) => {
        const rec = {
          id: data.id || `doc-${docs.length + 1}`,
          version: 1,
          isActiveVersion: true,
          scanStatus: 'CLEAN',
          verificationStatus: 'NOT_ATTESTED',
          archivedAt: null,
          createdAt: new Date(),
          updatedAt: new Date(),
          ...data,
        };
        docs.push(rec);
        return rec;
      },
      update: async ({ where, data }: any) => {
        const idx = docs.findIndex((d) => d.id === where.id);
        docs[idx] = { ...docs[idx], ...data, updatedAt: new Date() };
        return docs[idx];
      },
    },
    studentDocumentUsageRecord: {
      findMany: async ({ where }: any) =>
        usages.filter(
          (u) =>
            (!where?.studentReferenceId || u.studentReferenceId === where.studentReferenceId) &&
            (!where?.targetKind || u.targetKind === where.targetKind) &&
            (!where?.targetId || u.targetId === where.targetId),
        ),
      findFirst: async ({ where }: any) =>
        usages.find(
          (u) =>
            (!where?.documentId || u.documentId === where.documentId) &&
            (!where?.studentReferenceId || u.studentReferenceId === where.studentReferenceId) &&
            (!where?.targetKind || u.targetKind === where.targetKind) &&
            (!where?.targetId || u.targetId === where.targetId) &&
            (where?.requirementKey === undefined || u.requirementKey === where.requirementKey),
        ) ?? null,
      create: async ({ data }: any) => {
        const rec = { consentGrantedAt: new Date(), consentRevokedAt: null, reviewStatus: 'PENDING', ...data };
        usages.push(rec);
        return rec;
      },
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (let i = 0; i < usages.length; i++) {
          if (
            (!where?.studentReferenceId || usages[i].studentReferenceId === where.studentReferenceId) &&
            (!where?.targetKind || usages[i].targetKind === where.targetKind) &&
            (!where?.targetId || usages[i].targetId === where.targetId) &&
            (!where?.requirementKey || usages[i].requirementKey === where.requirementKey)
          ) {
            usages[i] = { ...usages[i], ...data };
            count++;
          }
        }
        return { count };
      },
    },
    studentApplicationDocumentBinding: {
      findMany: async () => bindings,
    },
    credentialRecord: {
      findMany: async ({ where }: any) =>
        credentials.filter(
          (c) =>
            c.identityId === where.identityId &&
            c.disabled === false &&
            (!where.type?.in || where.type.in.includes(c.type)),
        ),
      updateMany: async ({ where, data }: any) => {
        let count = 0;
        for (let i = 0; i < credentials.length; i++) {
          if (credentials[i].identityId === where.identityId && credentials[i].type === where.type) {
            credentials[i] = { ...credentials[i], ...data };
            count++;
          }
        }
        return { count };
      },
    },
    studentWorkspace: {
      findUnique: async ({ where }: any) =>
        workspaces.find((w) => w.studentReferenceId === where.studentReferenceId) ?? null,
    },
    studentWorkspaceStatistics: {
      upsert: async () => ({}),
    },
    studentSearchHistory: {
      create: async ({ data }: any) => {
        searchHistory.push(data);
        return data;
      },
    },
    scholarship: {
      findMany: async () => scholarships,
      findFirst: async ({ where }: any) =>
        scholarships.find(
          (s) =>
            where?.OR?.some((c: any) => (c.id && s.id === c.id) || (c.slug && s.slug === c.slug)) ||
            (where?.id && s.id === where.id),
        ) ?? null,
      findUnique: async ({ where }: any) => scholarships.find((s) => s.id === where.id) ?? null,
    },
    scholarshipApplicationCycle: {
      findMany: async ({ where }: any) =>
        scholarshipCycles
          .filter((c) => !where?.scholarshipId || c.scholarshipId === where.scholarshipId)
          .sort((a, b) => new Date(a.closesAt).getTime() - new Date(b.closesAt).getTime()),
      findFirst: async ({ where }: any) =>
        scholarshipCycles.find(
          (c) =>
            (!where?.id || c.id === where.id) &&
            (!where?.scholarshipId || c.scholarshipId === where.scholarshipId),
        ) ?? null,
    },
    university: {
      findFirst: async ({ where }: any) =>
        universities.find(
          (u) =>
            where?.OR?.some((c: any) => (c.id && u.id === c.id) || (c.slug && u.slug === c.slug)) ||
            (where?.id && u.id === where.id),
        ) ?? null,
    },
    studentApplicationTracker: {
      findMany: async () => trackers,
      findUnique: async ({ where }: any) => trackers.find((t) => t.id === where.id) ?? null,
      findFirst: async ({ where }: any) =>
        trackers.find(
          (t) =>
            (!where?.studentReferenceId || t.studentReferenceId === where.studentReferenceId) &&
            (!where?.scholarshipId || t.scholarshipId === where.scholarshipId) &&
            (!where?.cycleReferenceId || t.cycleReferenceId === where.cycleReferenceId) &&
            (!where?.opportunityKind || (t.opportunityKind || 'SCHOLARSHIP') === where.opportunityKind) &&
            (!where?.status || t.status === where.status),
        ) ?? null,
      create: async ({ data }: any) => {
        const rec = {
          id: data.id || `trk-${trackers.length + 1}`,
          opportunityKind: 'SCHOLARSHIP',
          updatedAt: new Date(),
          ...data,
        };
        trackers.push(rec);
        return rec;
      },
    },
    serviceRequestRecord: {
      findMany: async () => requests,
      findFirst: async ({ where }: any) => requests.find((r) => r.id === where.id) ?? null,
    },
    serviceRequestQuoteRecord: {
      findMany: async ({ where }: any) => quotes.filter((q) => q.requestId === where.requestId),
      findFirst: async ({ where }: any) =>
        quotes
          .filter(
            (q) =>
              (!where?.id || q.id === where.id) &&
              (!where?.requestId || q.requestId === where.requestId) &&
              (!where?.status || q.status === where.status),
          )
          .sort((a, b) => b.version - a.version)[0] ?? null,
      create: async ({ data }: any) => {
        const rec = { id: data.id || `quote-${quotes.length + 1}`, proposedAt: new Date(), ...data };
        quotes.push(rec);
        return rec;
      },
      update: async ({ where, data }: any) => {
        const idx = quotes.findIndex((q) => q.id === where.id);
        quotes[idx] = { ...quotes[idx], ...data };
        return quotes[idx];
      },
      updateMany: async ({ where, data }: any) => {
        for (let i = 0; i < quotes.length; i++) {
          if (quotes[i].requestId === where.requestId && quotes[i].status === where.status) {
            quotes[i] = { ...quotes[i], ...data };
          }
        }
        return { count: 1 };
      },
    },
    invoiceRecord: { findMany: async () => [] },
    serviceRequestSubItemRecord: {
      findMany: async ({ where }: any) =>
        subItems.filter(
          (s) =>
            (!where?.parentRequestId || s.parentRequestId === where.parentRequestId) &&
            (!where?.studentReferenceId || s.studentReferenceId === where.studentReferenceId),
        ),
      findFirst: async ({ where }: any) =>
        subItems.find(
          (s) =>
            (!where?.id || s.id === where.id) &&
            (!where?.parentRequestId || s.parentRequestId === where.parentRequestId) &&
            (!where?.studentReferenceId || s.studentReferenceId === where.studentReferenceId) &&
            (!where?.serviceId || s.serviceId === where.serviceId) &&
            (where?.requirementKeyNormalized === undefined ||
              (s.requirementKeyNormalized ?? '') === where.requirementKeyNormalized) &&
            (where?.requirementKey === undefined || s.requirementKey === where.requirementKey),
        ) ?? null,
      upsert: async ({ where, create }: any) => {
        const key = where.parentRequestId_serviceId_requirementKeyNormalized;
        const existing = subItems.find(
          (s) =>
            s.parentRequestId === key.parentRequestId &&
            s.serviceId === key.serviceId &&
            (s.requirementKeyNormalized ?? '') === key.requirementKeyNormalized,
        );
        if (existing) return existing;
        const rec = { createdAt: new Date(), updatedAt: new Date(), ...create };
        subItems.push(rec);
        return rec;
      },
      create: async ({ data }: any) => {
        const norm = data.requirementKeyNormalized ?? (data.requirementKey?.trim() || '');
        const dup = subItems.find(
          (s) =>
            s.parentRequestId === data.parentRequestId &&
            s.serviceId === data.serviceId &&
            (s.requirementKeyNormalized ?? '') === norm,
        );
        if (dup) {
          const err: any = new Error('Unique constraint failed on ServiceRequestSubItemRecord_parent_service_req_key');
          err.code = 'P2002';
          throw err;
        }
        const rec = { createdAt: new Date(), updatedAt: new Date(), requirementKeyNormalized: norm, ...data };
        subItems.push(rec);
        return rec;
      },
    },
    serviceRequestApplicationLinkRecord: {
      findUnique: async ({ where }: any) =>
        applicationLinks.find((l) => l.serviceRequestId === where.serviceRequestId) ?? null,
      upsert: async ({ where, update, create }: any) => {
        const idx = applicationLinks.findIndex((l) => l.serviceRequestId === where.serviceRequestId);
        if (idx >= 0) {
          applicationLinks[idx] = { ...applicationLinks[idx], ...update };
          return applicationLinks[idx];
        }
        applicationLinks.push(create);
        return create;
      },
    },
    serviceRequestRequirementReviewRecord: {
      findMany: async ({ where }: any) =>
        requirementReviews.filter((r) => !where?.requestId || r.requestId === where.requestId),
      upsert: async ({ where, update, create }: any) => {
        const key = where.requestId_requirementKey;
        const idx = requirementReviews.findIndex(
          (r) => r.requestId === key.requestId && r.requirementKey === key.requirementKey,
        );
        if (idx >= 0) {
          requirementReviews[idx] = { ...requirementReviews[idx], ...update };
          return requirementReviews[idx];
        }
        requirementReviews.push(create);
        return create;
      },
    },
    studentSavedCollection: { findMany: async () => [] },
    studentSupportCaseRecord: { findMany: async () => [{ id: 'case-1', studentReferenceId: 'stu-1' }] },
    studentSupportMessageRecord: {
      findMany: async ({ where }: any) =>
        supportMessages.filter(
          (m) =>
            (!where?.caseId?.in || where.caseId.in.includes(m.caseId)) &&
            (!where?.visibility || m.visibility === where.visibility),
        ),
    },
    studentPermanentThreadRecord: {
      findUnique: async () => ({ studentId: 'stu-1', permanentCaseId: 'case-1' }),
    },
    supportCaseMessageRecord: {
      findMany: async ({ where }: any) =>
        supportMessages.filter(
          (m) =>
            m.caseId === where.caseId &&
            (!where.visibility || m.visibility === where.visibility),
        ),
    },
    studentLearningProjection: { findMany: async () => [] },
    studentCertificateReadProjection: { findMany: async () => [] },
    studentSavedItem: { findMany: async () => [] },
    studentNotificationProjection: {
      findMany: async () => notifications,
      count: async () => notifications.filter((n) => !n.readAt).length,
      create: async ({ data }: any) => {
        notifications.push(data);
        return data;
      },
    },
  };

  return {
    prisma,
    docs,
    usages,
    credentials,
    quotes,
    requests,
    trackers,
    subItems,
    applicationLinks,
    requirementReviews,
    scholarshipCycles,
    searchHistory,
    workspaces,
  };
}

describe('MANARATAK V9 Final Compliance Store', () => {
  it('normalizes Arabic text accurately and excludes INTERNAL staff notes from unified student search', async () => {
    expect(normalizeArabicSearchText('إِشْعَارُ مَنْحَةِ الصِّينِ')).toBe('اشعار منحه الصين');

    const { prisma, searchHistory, workspaces } = createInMemoryV9Prisma();
    const result = await searchStudentAccountUnified(prisma, 'stu-1', {
      q: 'الصين',
      page: 1,
      pageSize: 20,
    });

    expect(result.total).toBeGreaterThanOrEqual(3); // tracker + service request + public message
    expect(result.items.some((i) => i.scope === 'messages' && i.title.includes('تم استلام'))).toBe(true);
    expect(result.items.some((i) => i.title.includes('سرية') || i.subtitle.includes('سرية'))).toBe(false);
    // Privacy: retainSearchHistory is false -> nothing written
    expect(searchHistory.length).toBe(0);

    // Enable retainSearchHistory -> persists search history
    workspaces[0].privacyPreferences.retainSearchHistory = true;
    await searchStudentAccountUnified(prisma, 'stu-1', { q: 'منحة الصين' });
    expect(searchHistory.length).toBe(1);
  });

  it('supports versioned Smart Documents with safe replacement preserving historical snapshots', async () => {
    const { prisma, usages } = createInMemoryV9Prisma();
    const soonDate = new Date(Date.now() + 20 * 86_400_000);
    const v1 = await upsertSmartStudentDocument(prisma, 'stu-1', {
      assetId: 'asset-1',
      documentType: 'PASSPORT',
      title: 'جواز السفر',
      relationType: 'ORIGINAL',
      language: 'en',
      issuingAuthority: 'مصلحة الجوازات',
      expiresAt: soonDate,
    });
    expect(v1).not.toBeNull();
    if (!v1) throw new Error('Expected v1 document');
    expect(v1.version).toBe(1);

    // Attach historical usage to v1
    usages.push({
      id: 'use-old',
      documentId: v1.id,
      studentReferenceId: 'stu-1',
      targetKind: 'APPLICATION',
      targetId: 'trk-1',
      targetLabel: 'منحة CSC',
      documentVersion: 1,
      reviewStatus: 'SUBMITTED',
      consentGrantedAt: new Date(),
      consentRevokedAt: null,
    });

    const v2 = await replaceSmartStudentDocument(prisma, 'stu-1', v1.id, {
      newAssetId: 'asset-2',
      title: 'جواز السفر المجدد',
      expiresAt: new Date(Date.now() + 365 * 86_400_000),
    });
    expect(v2.version).toBe(2);
    expect(v2.replacesDocumentId).toBe(v1.id);

    const listed = await listSmartStudentDocuments(prisma, 'stu-1');
    const activeDoc = listed.find((d) => d.id === v2.id);
    const oldDoc = listed.find((d) => d.id === v1.id);
    expect(activeDoc?.validityStatus).toBe('VALID');
    expect(activeDoc?.scanStatus).toBe('CLEAN');
    expect(oldDoc?.isActiveVersion).toBe(false);
    expect(oldDoc?.validityStatus).toBe('EXPIRING_SOON');
    expect(oldDoc?.usages[0]?.documentVersion).toBe(1);
  });

  it('blocks unlinking Google when it is the student only sign-in method', async () => {
    const { prisma, credentials } = createInMemoryV9Prisma();
    await expect(unlinkGoogleLoginMethod(prisma, 'stu-1')).rejects.toThrow('CANNOT_REMOVE_LAST_LOGIN_METHOD');

    // Add password credential -> unlink now succeeds
    credentials.push({ id: 'cred-p', identityId: 'stu-1', type: 'password', disabled: false });
    const res = await unlinkGoogleLoginMethod(prisma, 'stu-1');
    expect(res.unlinked).toBe(true);
  });

  it('creates transparent Manaratak/external quotes and records student acceptance cleanly', async () => {
    const { prisma } = createInMemoryV9Prisma();
    const quote = await proposeServiceRequestQuote(prisma, {
      requestId: 'req-1',
      requestPublicId: 'SRV-1001',
      serviceTitle: 'التقديم على منحة الحكومة الصينية',
      studentId: 'stu-1',
      staffId: 'staff-1',
      currencyCode: 'USD',
      manaratakFeeMinor: 15000,
      externalFeeMinor: 5000,
      lineItems: [
        { label: 'رسوم التجهيز والتقديم', kind: 'MANARATAK_FEE', amountMinor: 15000 },
        { label: 'رسوم الجامعة', kind: 'EXTERNAL_FEE', amountMinor: 5000 },
      ],
    });
    expect(quote.totalMinor).toBe(20000);
    expect(quote.version).toBe(1);

    const decided = await decideServiceRequestQuote(prisma, {
      studentId: 'stu-1',
      requestId: 'req-1',
      quoteId: quote.id,
      decision: 'ACCEPTED',
    });
    expect(decided.status).toBe('ACCEPTED');
  });

  it('idempotently creates sub-services, binds exact scholarship cycle without cross-cycle leaks, and syncs requirement reviews to document usages', async () => {
    const { prisma, trackers, subItems, usages } = createInMemoryV9Prisma();
    // Seed existing tracker on an older cycle
    trackers[0].cycleReferenceId = 'cycle-2026';
    trackers[0].stage = 'SUBMITTED';

    const passportDoc = await upsertSmartStudentDocument(prisma, 'stu-1', {
      assetId: 'asset-1',
      documentType: 'PASSPORT',
      title: 'جواز السفر الرسمي',
      relationType: 'ORIGINAL',
    });
    expect(passportDoc).not.toBeNull();

    const payload = {
      requestId: 'req-1',
      requestPublicId: 'SRV-1001',
      studentId: 'stu-1',
      serviceId: 'svc-csc',
      serviceTitle: 'التقديم على منحة الحكومة الصينية',
      applicationOpportunityId: 'csc-2026',
      cycleId: 'cycle-2027',
      opportunityKind: 'SCHOLARSHIP' as const,
      addOnServices: [
        {
          serviceId: 'svc-translate',
          serviceTitle: 'ترجمة أكاديمية معتمدة',
          manaratakFeeMinor: 3500,
          externalFeeMinor: 0,
          currencyCode: 'USD',
          pricingMode: 'FIXED' as const,
        },
      ],
      requirements: [
        {
          key: 'req_passport',
          label: 'نسخة جواز السفر',
          source: 'OFFICIAL_SOURCE' as const,
          required: true,
          documentId: passportDoc!.id,
          assetId: 'asset-1',
        },
      ],
      linkedAssetIds: ['asset-1'],
    };

    const first = await attachV9ExtensionsOnRequestCreated(prisma, payload);
    // Retry with identical payload must NOT duplicate sub-items or document usages!
    const retry = await attachV9ExtensionsOnRequestCreated(prisma, payload);

    expect(subItems.length).toBe(1);
    expect(retry.subItems.length).toBe(1);
    expect(usages.length).toBe(1);
    expect(usages[0].requirementKey).toBe('req_passport');

    // Exact cycle-2027 tracker created WITHOUT mutating existing cycle-2026 SUBMITTED tracker
    expect(trackers.length).toBe(2);
    expect(trackers[0].cycleReferenceId).toBe('cycle-2026');
    expect(trackers[0].stage).toBe('SUBMITTED');
    expect(first.applicationLink?.cycleId).toBe('cycle-2027');
    expect(first.applicationLink?.opportunityId).toBe('sch-csc');

    // Admin requirement review syncs back to StudentDocumentUsageRecord
    await reviewServiceRequestRequirement(prisma, {
      requestId: 'req-1',
      requestPublicId: 'SRV-1001',
      serviceTitle: 'التقديم على منحة الحكومة الصينية',
      studentId: 'stu-1',
      staffId: 'staff-1',
      requirementKey: 'req_passport',
      requirementLabel: 'نسخة جواز السفر',
      status: 'APPROVED',
      notifyStudentInChat: false,
    });
    expect(usages[0].reviewStatus).toBe('APPROVED');

    // Extended V9 details return enriched document metadata
    const details = await getServiceRequestV9Extensions(prisma, 'req-1', 'stu-1');
    expect(details.requirementReviews[0]?.documentTitle).toBe('جواز السفر الرسمي');
    expect(details.requirementReviews[0]?.sharingRevoked).toBe(false);
  });

  it('rejects linking a translated document to another student document (cross-student isolation)', async () => {
    const { prisma, docs } = createInMemoryV9Prisma();
    docs.push({
      id: 'other-student-doc',
      studentReferenceId: 'stu-other',
      assetId: 'asset-other',
      documentType: 'PASSPORT',
      title: 'مستند طالب آخر',
      archivedAt: null,
      version: 1,
      isActiveVersion: true,
    });

    await expect(
      upsertSmartStudentDocument(prisma, 'stu-1', {
        assetId: 'asset-1',
        documentType: 'PASSPORT',
        title: 'ترجمة جواز',
        relationType: 'TRANSLATED',
        relatedDocumentId: 'other-student-doc',
      }),
    ).rejects.toThrow('STUDENT_RELATED_DOCUMENT_NOT_FOUND');
  });

  it('enforces scholarship cycle ownership and open status, rejecting closed/mismatched/missing cycles and auto-picking only open cycles', async () => {
    const { prisma, scholarshipCycles } = createInMemoryV9Prisma();

    expect(isScholarshipCycleOpen(scholarshipCycles[0])).toBe(false); // closed 2025
    expect(isScholarshipCycleOpen(scholarshipCycles[1])).toBe(true); // open 2027

    // 1. Reject closed cycle
    await expect(
      attachV9ExtensionsOnRequestCreated(prisma, {
        requestId: 'req-closed',
        requestPublicId: 'SRV-2001',
        studentId: 'stu-1',
        serviceId: 'svc-csc',
        serviceTitle: 'تقديم منحة',
        applicationOpportunityId: 'sch-csc',
        cycleId: 'cycle-2025-closed',
        opportunityKind: 'SCHOLARSHIP',
      }),
    ).rejects.toThrow('SCHOLARSHIP_CYCLE_CLOSED');

    // 2. Reject cycle belonging to a different scholarship
    await expect(
      attachV9ExtensionsOnRequestCreated(prisma, {
        requestId: 'req-mismatch',
        requestPublicId: 'SRV-2002',
        studentId: 'stu-1',
        serviceId: 'svc-csc',
        serviceTitle: 'تقديم منحة',
        applicationOpportunityId: 'sch-csc',
        cycleId: 'cycle-other-sch',
        opportunityKind: 'SCHOLARSHIP',
      }),
    ).rejects.toThrow('SCHOLARSHIP_CYCLE_MISMATCH');

    // 3. Reject unknown explicit cycle
    await expect(
      attachV9ExtensionsOnRequestCreated(prisma, {
        requestId: 'req-missing',
        requestPublicId: 'SRV-2003',
        studentId: 'stu-1',
        serviceId: 'svc-csc',
        serviceTitle: 'تقديم منحة',
        applicationOpportunityId: 'sch-csc',
        cycleId: 'cycle-nonexistent',
        opportunityKind: 'SCHOLARSHIP',
      }),
    ).rejects.toThrow('SCHOLARSHIP_CYCLE_NOT_FOUND');

    // 4. Auto-select ONLY the open cycle (skips older closed 2025 cycle!)
    const autoLinked = await attachV9ExtensionsOnRequestCreated(prisma, {
      requestId: 'req-auto',
      requestPublicId: 'SRV-2004',
      studentId: 'stu-1',
      serviceId: 'svc-csc',
      serviceTitle: 'تقديم منحة',
      applicationOpportunityId: 'sch-csc',
      opportunityKind: 'SCHOLARSHIP',
    });
    expect(autoLinked.applicationLink?.cycleId).toBe('cycle-2027');

    // 5. Reject when ALL cycles of the scholarship are closed
    scholarshipCycles[1].status = 'CLOSED';
    await expect(
      attachV9ExtensionsOnRequestCreated(prisma, {
        requestId: 'req-no-open',
        requestPublicId: 'SRV-2005',
        studentId: 'stu-1',
        serviceId: 'svc-csc',
        serviceTitle: 'تقديم منحة',
        applicationOpportunityId: 'sch-csc',
        opportunityKind: 'SCHOLARSHIP',
      }),
    ).rejects.toThrow('SCHOLARSHIP_NO_OPEN_CYCLE');
  });

  it('prevents duplicate sub-service records under concurrent requests and P2002 unique constraint races', async () => {
    const { prisma, subItems } = createInMemoryV9Prisma();
    // Simulate a race where upsert throws P2002 on concurrent insert while findFirst/create enforces DB unique constraint
    const origUpsert = prisma.serviceRequestSubItemRecord.upsert;
    prisma.serviceRequestSubItemRecord.upsert = undefined;

    const [a, b, c] = await Promise.all([
      upsertSubServiceItem(prisma, {
        parentRequestId: 'req-1',
        studentId: 'stu-1',
        serviceId: 'svc-translate',
        serviceTitle: 'ترجمة معتمدة',
        requirementKey: null,
      }),
      upsertSubServiceItem(prisma, {
        parentRequestId: 'req-1',
        studentId: 'stu-1',
        serviceId: 'svc-translate',
        serviceTitle: 'ترجمة معتمدة',
        requirementKey: null,
      }),
      upsertSubServiceItem(prisma, {
        parentRequestId: 'req-1',
        studentId: 'stu-1',
        serviceId: 'svc-translate',
        serviceTitle: 'ترجمة معتمدة',
        requirementKey: '',
      }),
    ]);

    expect(subItems.length).toBe(1);
    expect(a.id).toBe(b.id);
    expect(b.id).toBe(c.id);

    // Restore upsert and verify atomic upsert path also never duplicates
    prisma.serviceRequestSubItemRecord.upsert = origUpsert;
    const d = await upsertSubServiceItem(prisma, {
      parentRequestId: 'req-1',
      studentId: 'stu-1',
      serviceId: 'svc-translate',
      serviceTitle: 'ترجمة معتمدة',
      requirementKey: null,
    });
    expect(subItems.length).toBe(1);
    expect(d.id).toBe(a.id);
  });

  it('separates UNIVERSITY_ADMISSION, EXCHANGE, and FELLOWSHIP applications cleanly from SCHOLARSHIP records', async () => {
    const { prisma, trackers } = createInMemoryV9Prisma();

    // 1. UNIVERSITY_ADMISSION resolves from University (NOT Scholarship, no scholarship cycle required!)
    const uniRes = await attachV9ExtensionsOnRequestCreated(prisma, {
      requestId: 'req-uni',
      requestPublicId: 'SRV-3001',
      studentId: 'stu-1',
      serviceId: 'svc-uni-apply',
      serviceTitle: 'تقديم قبول جامعي',
      applicationOpportunityId: 'tsinghua-university',
      opportunityKind: 'UNIVERSITY_ADMISSION',
      opportunityTitle: 'جامعة تسينغهوا',
    });
    expect(uniRes.applicationLink?.opportunityKind).toBe('UNIVERSITY_ADMISSION');
    expect(uniRes.applicationLink?.opportunityId).toBe('uni-tsinghua');
    expect(uniRes.applicationLink?.opportunityTitle).toBe('جامعة تسينغهوا');
    expect(uniRes.applicationLink?.cycleId).toBeNull();

    // 2. EXCHANGE creates independent EXCHANGE tracker
    const exRes = await attachV9ExtensionsOnRequestCreated(prisma, {
      requestId: 'req-ex',
      requestPublicId: 'SRV-3002',
      studentId: 'stu-1',
      serviceId: 'svc-exchange',
      serviceTitle: 'برنامج تبادل أكاديمي',
      applicationOpportunityId: 'erasmus-2027',
      opportunityKind: 'EXCHANGE',
      opportunityTitle: 'تبادل إراسموس 2027',
    });
    expect(exRes.applicationLink?.opportunityKind).toBe('EXCHANGE');
    expect(exRes.applicationLink?.opportunityTitle).toBe('تبادل إراسموس 2027');

    // 3. FELLOWSHIP creates independent FELLOWSHIP tracker
    const felRes = await attachV9ExtensionsOnRequestCreated(prisma, {
      requestId: 'req-fel',
      requestPublicId: 'SRV-3003',
      studentId: 'stu-1',
      serviceId: 'svc-fellowship',
      serviceTitle: 'تقديم زمالة بحثية',
      applicationOpportunityId: 'fellowship-ai-2027',
      opportunityKind: 'FELLOWSHIP',
      opportunityTitle: 'زمالة أبحاث الذكاء الاصطناعي',
    });
    expect(felRes.applicationLink?.opportunityKind).toBe('FELLOWSHIP');

    // Verify all 3 trackers stored distinct opportunityKind and never overwrote scholarship trackers
    const uniTracker = trackers.find((t) => t.id === uniRes.applicationLink?.trackerId);
    const exTracker = trackers.find((t) => t.id === exRes.applicationLink?.trackerId);
    const felTracker = trackers.find((t) => t.id === felRes.applicationLink?.trackerId);
    expect(uniTracker?.opportunityKind).toBe('UNIVERSITY_ADMISSION');
    expect(exTracker?.opportunityKind).toBe('EXCHANGE');
    expect(felTracker?.opportunityKind).toBe('FELLOWSHIP');

    // Unified search labels UNIVERSITY_ADMISSION accurately (not as a scholarship)
    const search = await searchStudentAccountUnified(prisma, 'stu-1', { q: 'تسينغهوا' });
    expect(search.items.some((i) => i.scope === 'applications' && i.subtitle.includes('قبول جامعي'))).toBe(true);
  });
});
