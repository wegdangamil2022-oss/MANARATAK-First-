import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  filterStudentNotifications,
  computeNextPriorityStep,
  resolveDocumentStatusDimensions,
  computeAcademicProfileCompletion,
  evaluateScholarshipMatch,
  computeSmartPriorityActions,
  computeUpcomingDeadlines,
  isGenuinelyNewStudent,
} from './studentAccountBriefLogic';

describe('studentAccountBriefLogic', () => {
  it('separates ALL, UNREAD, and READ notifications accurately without turning READ into ALL', () => {
    const items = [
      { id: 'n1', readAt: null },
      { id: 'n2', readAt: '2026-10-20T10:00:00.000Z' },
      { id: 'n3', readAt: null },
    ];
    const localReadIds = new Set(['n3']);

    const all = filterStudentNotifications(items, 'ALL', localReadIds);
    const unread = filterStudentNotifications(items, 'UNREAD', localReadIds);
    const read = filterStudentNotifications(items, 'READ', localReadIds);

    assert.equal(all.length, 3);
    assert.deepEqual(unread.map((i) => i.id), ['n1']);
    assert.deepEqual(read.map((i) => i.id), ['n2', 'n3']);
  });

  it('computes the top next priority step from active tracker tasks first', () => {
    const step = computeNextPriorityStep({
      trackers: [
        {
          id: 't1',
          studentReferenceId: 's1',
          scholarshipId: 'csc',
          stage: 'تجهيز المستندات',
          status: 'ACTIVE',
          version: 1,
          createdAt: '2026-10-01T00:00:00Z',
          updatedAt: '2026-10-01T00:00:00Z',
          owner: {
            id: 'csc',
            slug: 'csc',
            displayName: 'منحة الحكومة الصينية',
            available: true,
          },
          checklist: [
            {
              id: 'c1',
              trackerId: 't1',
              label: 'تجهيز جواز السفر',
              completed: true,
              position: 0,
              createdAt: '',
              updatedAt: '',
            },
            {
              id: 'c2',
              trackerId: 't1',
              label: 'ترجمة السجل الأكاديمي',
              completed: false,
              position: 1,
              createdAt: '',
              updatedAt: '',
            },
          ],
        },
      ],
      invoices: [],
      courses: [],
    });

    assert.equal(step.title, 'ترجمة السجل الأكاديمي');
    assert.equal(step.subtitle, 'منحة الحكومة الصينية');
    assert.equal(step.targetTab, 'OPPORTUNITIES');
  });

  it('resolves the 4 independent document status dimensions clearly', () => {
    const dimensions = resolveDocumentStatusDimensions({
      expiresAt: '2029-01-01T00:00:00Z',
      available: true,
      consentGranted: false,
      verification: 'NOT_ATTESTED',
    });

    assert.equal(dimensions.validityLabel, 'ساري الصلاحية');
    assert.equal(dimensions.availabilityLabel, 'الأصل متاح');
    assert.equal(dimensions.consentLabel, 'موافقة المراجعة غير مفعلة');
    assert.equal(dimensions.verificationLabel, 'غير مصدّق بعد');
  });

  it('does not treat unknown document expiry dates as expired (V8.0 Section 51)', () => {
    const dimensions = resolveDocumentStatusDimensions({
      expiresAt: null,
      available: true,
      consentGranted: true,
      verification: 'VERIFIED',
    });
    assert.equal(dimensions.isExpired, false);
    assert.equal(dimensions.isExpiringSoon, false);
    assert.equal(dimensions.validityLabel, 'لا يوجد تاريخ انتهاء مسجل');
  });

  it('computes real academic profile completion and missing key fields accurately', () => {
    const empty = computeAcademicProfileCompletion({});
    assert.equal(empty.percentage, 0);
    assert.equal(empty.missingKeyFields.length, 8);

    const partial = computeAcademicProfileCompletion({
      nationality: 'اليمن',
      qualification: 'بكالوريوس هندسة برمجيات',
      gpa: '3.85',
      targetDegree: 'ماجستير',
    });
    assert.equal(partial.percentage, 50);
    assert.equal(partial.filledCount, 4);
  });

  it('enforces V8.0 3-dimension scholarship matching where mandatory blockers cannot be overridden by fit score', () => {
    const match = evaluateScholarshipMatch(
      {
        title: 'منحة ماجستير الصين',
        country: 'الصين',
        degreeLevels: ['ماجستير'],
        fundingType: 'تمويل كامل',
        minGpaPercent: 85,
      },
      {
        nationality: 'اليمن',
        gpa: '2.5',
        gpaScale: '4.00', // 63% < 85%
        targetDegree: 'ماجستير',
        preferredCountries: 'الصين',
        fundingPreference: 'تمويل كامل',
      },
      { fulfilledCount: 3, totalRequired: 5 },
    );

    assert.equal(match.eligibility, 'INELIGIBLE');
    assert.equal(match.fitScore, 100);
    assert.equal(match.readinessScore, 60);
    assert.ok(match.blockers.length >= 1);
    assert.equal(match.disclaimer, 'نسبة الملاءمة ليست احتمال القبول.');
  });

  it('orders V9 priority actions by real urgency and separates staff-in-progress services from student actions', () => {
    const nowMs = new Date('2026-12-01T00:00:00Z').getTime();
    const result = computeSmartPriorityActions({
      nowMs,
      trackers: [
        {
          id: 'tr-urgent',
          studentReferenceId: 's1',
          scholarshipId: 'csc',
          stage: 'تجهيز المستندات',
          status: 'ACTIVE',
          version: 1,
          deadlineAt: '2026-12-05T00:00:00Z', // 4 days left -> URGENT
          createdAt: '2026-11-01T00:00:00Z',
          updatedAt: '2026-11-01T00:00:00Z',
          owner: { id: 'csc', slug: 'csc', displayName: 'منحة الصين', available: true },
          checklist: [
            {
              id: 'chk-1',
              trackerId: 'tr-urgent',
              label: 'رفع خطاب التوصية',
              completed: false,
              position: 0,
              createdAt: '',
              updatedAt: '',
            },
          ],
        },
      ],
      serviceRequests: [
        {
          id: 'srv-staff',
          publicId: 'MN-01',
          studentReferenceId: 's1',
          serviceId: 'translation',
          status: 'IN_PROGRESS', // waiting on staff -> MUST NOT appear as student action!
          requestParameters: { serviceTitle: 'ترجمة شهادة' },
          createdAt: '2026-11-20T00:00:00Z',
          updatedAt: '2026-11-20T00:00:00Z',
          version: 1,
        },
        {
          id: 'srv-student',
          publicId: 'MN-02',
          studentReferenceId: 's1',
          serviceId: 'sop',
          status: 'READY_FOR_DELIVERY',
          requestParameters: { serviceTitle: 'مراجعة خطاب الدافع' },
          createdAt: '2026-11-25T00:00:00Z',
          updatedAt: '2026-11-25T00:00:00Z',
          version: 1,
        },
      ],
      invoices: [
        {
          id: 'inv-1',
          publicId: 'INV-1',
          invoiceNumber: 'INV-1',
          originDomain: 'STUDENT_SERVICES',
          originReferenceId: 'srv-other',
          studentReferenceId: 's1',
          status: 'ISSUED',
          dueDate: '2026-12-20T00:00:00Z', // later than tracker deadline
          totalAmount: { amountMinorUnits: '1000', currencyCode: 'USD', scale: 2 },
          amountDue: { amountMinorUnits: '1000', currencyCode: 'USD', scale: 2 },
          lineItems: [],
          updatedAt: '2026-11-25T00:00:00Z',
        },
      ],
      unreadMessagesCount: 5,
      academicProfile: {
        nationality: 'اليمن',
        qualification: 'بكالوريوس',
        gpa: '3.9',
        targetDegree: 'ماجستير',
        preferredMajors: 'ذكاء اصطناعي',
        preferredCountries: 'الصين',
        englishTest: 'IELTS 7',
        fundingPreference: 'تمويل كامل',
      },
    });

    assert.equal(result.primary?.id, 'tracker-task-tr-urgent-chk-1');
    assert.equal(result.primary?.level, 'URGENT');
    // Staff-side IN_PROGRESS service MUST NOT appear as a student action
    assert.equal(
      result.actions.some((a) => a.id.includes('srv-staff')),
      false,
    );
    // Student-side READY_FOR_DELIVERY service MUST appear
    assert.equal(
      result.actions.some((a) => a.id.includes('srv-student')),
      true,
    );
    // 5 unread messages aggregate into ONE follow-up item
    assert.equal(
      result.actions.filter((a) => a.id === 'unread-unified-messages').length,
      1,
    );
  });

  it('computes upcoming confirmed deadlines chronologically and never misclassifies active-service students as new', () => {
    const deadlines = computeUpcomingDeadlines({
      nowMs: new Date('2026-12-01T00:00:00Z').getTime(),
      trackers: [
        {
          id: 't1',
          studentReferenceId: 's1',
          scholarshipId: 'sc1',
          stage: 'تجهيز',
          status: 'ACTIVE',
          version: 1,
          deadlineAt: '2026-12-12T00:00:00Z',
          createdAt: '',
          updatedAt: '',
          owner: { id: 'sc1', slug: 'sc1', displayName: 'منحة 1', available: true },
          checklist: [],
        },
      ],
      serviceRequests: [
        {
          id: 'r1',
          publicId: 'MN-99',
          studentReferenceId: 's1',
          serviceId: 'consult',
          status: 'IN_PROGRESS',
          dueAt: '2026-12-04T00:00:00Z',
          requestParameters: { serviceTitle: 'جلسة استشارية' },
          createdAt: '',
          updatedAt: '',
          version: 1,
        },
      ],
    });
    assert.equal(deadlines.length, 2);
    assert.equal(deadlines[0].id, 'dl-service-r1');
    assert.equal(deadlines[1].id, 'dl-tracker-t1');

    // Existing student with only 1 service request is NOT new!
    assert.equal(
      isGenuinelyNewStudent({
        trackersCount: 0,
        serviceRequestsCount: 1,
        coursesCount: 0,
        certificatesCount: 0,
        savedItemsCount: 0,
      }),
      false,
    );
    // Brand-new student with zero activity across all domains IS new
    assert.equal(
      isGenuinelyNewStudent({
        trackersCount: 0,
        serviceRequestsCount: 0,
        coursesCount: 0,
        certificatesCount: 0,
        savedItemsCount: 0,
      }),
      true,
    );
  });

  it('deduplicates AWAITING_PAYMENT service request with its linked unpaid invoice and flags expired smart documents', () => {
    const nowMs = new Date('2026-12-01T00:00:00Z').getTime();
    const res = computeSmartPriorityActions({
      nowMs,
      serviceRequests: [
        {
          id: 'req-pay-1',
          publicId: 'SRV-77',
          studentReferenceId: 's1',
          serviceId: 'svc-1',
          status: 'AWAITING_PAYMENT',
          requestParameters: { serviceTitle: 'ترجمة معتمدة' },
          createdAt: '',
          updatedAt: '',
          version: 1,
        },
      ],
      invoices: [
        {
          id: 'inv-1',
          publicId: 'INV-77',
          invoiceNumber: 'INV-77',
          originReferenceId: 'req-pay-1',
          status: 'OVERDUE',
          dueDate: '2026-11-30T00:00:00Z',
          totalAmount: { amountMinorUnits: '5000', currencyCode: 'USD', scale: 2 },
          paidAmount: { amountMinorUnits: '0', currencyCode: 'USD', scale: 2 },
          balanceAmount: { amountMinorUnits: '5000', currencyCode: 'USD', scale: 2 },
          updatedAt: '',
        } as any,
      ],
      smartDocuments: [
        {
          id: 'doc-exp-1',
          title: 'جواز السفر',
          validityStatus: 'EXPIRED',
          expiresAt: '2026-10-01T00:00:00Z',
          verificationStatus: 'NOT_ATTESTED',
        },
      ],
    });

    const paymentItems = res.actions.filter((a) => a.dedupeKey === 'payment:req-pay-1');
    assert.equal(paymentItems.length, 1);
    assert.equal(paymentItems[0].id, 'invoice-inv-1'); // keeps higher-priority URGENT invoice
    assert.ok(res.actions.some((a) => a.id === 'doc-urgent-doc-exp-1' && a.level === 'URGENT'));
  });

  it('supports multi-record SmartAcademicProfile arrays for completion and 3D matching', () => {
    const profile = {
      nationalities: ['اليمن', 'الأردن'],
      qualifications: [{ degree: 'بكالوريوس هندسة', gpa: '3.9', gpaScale: '4.00' }],
      targets: [{ degree: 'ماجستير', major: 'ذكاء اصطناعي', country: 'ألمانيا' }],
      languageRecords: [{ language: 'English', testName: 'IELTS', score: '7.0' }],
      fundingPreference: 'تمويل كامل',
    };
    const comp = computeAcademicProfileCompletion(profile);
    assert.equal(comp.percentage, 100);

    const match = evaluateScholarshipMatch(
      {
        title: 'DAAD Master Scholarship',
        country: 'ألمانيا',
        degreeLevels: ['ماجستير'],
        fundingType: 'تمويل كامل',
        eligibleNationalities: ['اليمن'],
        minGpaPercent: 85,
        languageRequired: 'IELTS 6.5',
      },
      profile,
      { fulfilledCount: 4, totalRequired: 4 },
    );
    assert.equal(match.eligibility, 'ELIGIBLE');
    assert.equal(match.fitScore, 100);
    assert.equal(match.readinessScore, 100);
  });
});
