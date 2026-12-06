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
    $executeRawUnsafe: async () => 0,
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
          (u) => !where?.studentReferenceId || u.studentReferenceId === where.studentReferenceId,
        ),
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
    scholarship: { findMany: async () => [] },
    studentApplicationTracker: { findMany: async () => trackers },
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
    serviceRequestSubItemRecord: { findMany: async () => [] },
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

  return { prisma, docs, usages, credentials, quotes, requests, searchHistory, workspaces };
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
});
