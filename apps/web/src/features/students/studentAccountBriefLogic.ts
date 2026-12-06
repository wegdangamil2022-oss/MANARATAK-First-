import type {
  StudentApplicationTrackerDto,
  StudentDashboardSummaryDto,
  StudentFinanceInvoiceDto,
  StudentNotificationProjectionDto,
  StudentServiceRequestDto,
} from '../../api/client';

export type NotificationFilterMode = 'ALL' | 'UNREAD' | 'READ';

export function isNotificationRead(
  item: Pick<StudentNotificationProjectionDto, 'id' | 'readAt'>,
  readIds: ReadonlySet<string>,
): boolean {
  return Boolean(item.readAt) || readIds.has(item.id);
}

export function filterStudentNotifications<
  T extends Pick<StudentNotificationProjectionDto, 'id' | 'readAt'>,
>(items: readonly T[], mode: NotificationFilterMode, readIds: ReadonlySet<string>): T[] {
  if (mode === 'UNREAD') {
    return items.filter((item) => !isNotificationRead(item, readIds));
  }
  if (mode === 'READ') {
    return items.filter((item) => isNotificationRead(item, readIds));
  }
  return [...items];
}

export interface NextPriorityStep {
  id: string;
  title: string;
  subtitle: string;
  reason: string;
  dateLabel: string;
  ctaLabel: string;
  targetTab: 'OPPORTUNITIES' | 'LEARNING' | 'SERVICES' | 'MESSAGES' | 'PROFILE';
}

export function computeNextPriorityStep(params: {
  trackers?: readonly StudentApplicationTrackerDto[];
  invoices?: readonly StudentFinanceInvoiceDto[];
  courses?: StudentDashboardSummaryDto['courseEnrollments'];
}): NextPriorityStep {
  const activeTrackers = (params.trackers ?? []).filter((t) => t.status === 'ACTIVE');

  // 1. Check active tracker with an uncompleted checklist task
  for (const tracker of activeTrackers) {
    const nextTask = (tracker.checklist ?? []).find((item) => !item.completed);
    const scholarshipTitle =
      tracker.owner?.displayName ||
      (typeof tracker.ownerSnapshot?.displayName === 'string'
        ? tracker.ownerSnapshot.displayName
        : 'منحة قيد المتابعة');
    if (nextTask) {
      return {
        id: `tracker-task-${tracker.id}`,
        title: nextTask.label,
        subtitle: scholarshipTitle,
        reason: 'متطلب أساسي لرفع جاهزية ملف التقديم قبل الإغلاق',
        dateLabel: tracker.deadlineAt
          ? new Date(tracker.deadlineAt).toLocaleDateString('ar', {
              month: 'short',
              day: 'numeric',
            })
          : 'بدون موعد محدد',
        ctaLabel: 'متابعة المتطلب',
        targetTab: 'OPPORTUNITIES',
      };
    }
  }

  // 2. Check pending/overdue invoice
  const pendingInvoice = (params.invoices ?? []).find((inv) =>
    ['OVERDUE', 'ISSUED', 'PARTIALLY_PAID'].includes(inv.status),
  );
  if (pendingInvoice) {
    return {
      id: `invoice-${pendingInvoice.id}`,
      title: `مراجعة الفاتورة #${pendingInvoice.invoiceNumber}`,
      subtitle: 'طلب خدمة أكاديمية',
      reason: 'بانتظار التأكيد لاستكمال تنفيذ الخدمة المحجوزة',
      dateLabel: pendingInvoice.dueDate
        ? new Date(pendingInvoice.dueDate).toLocaleDateString('ar', {
            month: 'short',
            day: 'numeric',
          })
        : 'مستحقة',
      ctaLabel: 'عرض الفاتورة',
      targetTab: 'SERVICES',
    };
  }

  // 3. Check in-progress course
  const activeCourse = (params.courses ?? []).find(
    (c) => ['ACTIVE', 'ENROLLED', 'IN_PROGRESS'].includes(c.status) && c.progressPercentage < 100,
  );
  if (activeCourse) {
    return {
      id: `course-${activeCourse.courseId}`,
      title: `استكمال دورة ${activeCourse.courseName}`,
      subtitle: `نسبة الإنجاز الحالية ${activeCourse.progressPercentage}%`,
      reason: 'الاستمرار الأسبوعي يقرّبك من إتمام الدورة واستيفاء شروط الشهادة',
      dateLabel: 'متابعة التعلم',
      ctaLabel: 'متابعة التعلم',
      targetTab: 'LEARNING',
    };
  }

  // 4. Fallback for new student
  return {
    id: 'explore-start',
    title: 'تحديد المنحة المستهدفة وفتح ملف تقديم',
    subtitle: 'بداية رحلتك الأكاديمية',
    reason: 'اختر منحة مناسبة لهدفك لتوليد قائمة مهام ومستندات مخصصة',
    dateLabel: 'الآن',
    ctaLabel: 'استكشاف رحلتي الدراسية',
    targetTab: 'OPPORTUNITIES',
  };
}

export interface DocumentStatusDimensions {
  validityLabel: string;
  availabilityLabel: string;
  consentLabel: string;
  verificationLabel: string;
  isExpiringSoon: boolean;
  isExpired: boolean;
}

export function resolveDocumentStatusDimensions(input: {
  expiresAt?: string | null;
  available: boolean;
  consentGranted: boolean;
  verification?: 'VERIFIED' | 'REJECTED' | 'STALE' | 'NOT_ATTESTED' | string;
}): DocumentStatusDimensions {
  let validityLabel = 'لا يوجد تاريخ انتهاء مسجل';
  let isExpiringSoon = false;
  let isExpired = false;
  if (input.expiresAt) {
    const diffMs = new Date(input.expiresAt).getTime() - Date.now();
    if (Number.isFinite(diffMs)) {
      if (diffMs < 0) {
        validityLabel = 'منتهي الصلاحية';
        isExpired = true;
      } else if (diffMs < 60 * 24 * 60 * 60 * 1000) {
        validityLabel = 'يقترب انتهاؤه';
        isExpiringSoon = true;
      } else {
        validityLabel = 'ساري الصلاحية';
      }
    }
  }

  const availabilityLabel = input.available ? 'الأصل متاح' : 'الأصل غير متاح';
  const consentLabel = input.consentGranted ? 'موافقة المراجعة مفعلة' : 'موافقة المراجعة غير مفعلة';

  const verificationMap: Record<string, string> = {
    VERIFIED: 'تم التدقيق الأكاديمي',
    REJECTED: 'مرفوض (يلزم الاستبدال)',
    STALE: 'بحاجة لتحديث',
    NOT_ATTESTED: 'غير مصدّق بعد',
  };
  const verificationLabel =
    verificationMap[input.verification || 'NOT_ATTESTED'] || 'غير مصدّق بعد';

  return {
    validityLabel,
    availabilityLabel,
    consentLabel,
    verificationLabel,
    isExpiringSoon,
    isExpired,
  };
}

// --- V8.0 Smart Academic Profile & Explainable Matching ---

export interface AcademicQualificationEntry {
  degree: string;
  major?: string;
  institution?: string;
  graduationYear?: string;
  gpa?: string;
  gpaScale?: string;
}

export interface AcademicTargetEntry {
  degree: string;
  major?: string;
  country?: string;
  intake?: string;
}

export interface AcademicLanguageEntry {
  language: string;
  level?: string;
  testName?: string;
  score?: string;
  expiresAt?: string;
}

export interface SmartAcademicProfile {
  qualification?: string;
  gpa?: string;
  gpaScale?: string;
  englishTest?: string;
  targetDegree?: string;
  nationality?: string;
  nationalities?: string[];
  residenceCountry?: string;
  birthYear?: string;
  major?: string;
  institution?: string;
  graduationYear?: string;
  preferredMajors?: string;
  preferredCountries?: string;
  languages?: string;
  fundingPreference?: string;
  budgetRange?: string;
  experienceSummary?: string;
  extraQualifications?: string;
  qualifications?: AcademicQualificationEntry[];
  targets?: AcademicTargetEntry[];
  languageRecords?: AcademicLanguageEntry[];
}

function resolveProfileNationalities(profile: SmartAcademicProfile): string[] {
  const fromArray = (profile.nationalities ?? []).map((v) => v.trim()).filter(Boolean);
  if (fromArray.length > 0) return fromArray;
  return (profile.nationality ?? '')
    .split(/[،,]/)
    .map((v) => v.trim())
    .filter(Boolean);
}

function resolveProfilePrimaryQualification(profile: SmartAcademicProfile): {
  qualification: string;
  gpa: string;
  gpaScale: string;
} {
  const first = profile.qualifications?.[0];
  return {
    qualification: (first?.degree || profile.qualification || '').trim(),
    gpa: (first?.gpa || profile.gpa || '').trim(),
    gpaScale: (first?.gpaScale || profile.gpaScale || '').trim(),
  };
}

function resolveProfileTargets(profile: SmartAcademicProfile): {
  degrees: string[];
  majors: string[];
  countries: string[];
} {
  const degrees = new Set<string>();
  const majors = new Set<string>();
  const countries = new Set<string>();
  for (const t of profile.targets ?? []) {
    if (t.degree?.trim()) degrees.add(t.degree.trim());
    if (t.major?.trim()) majors.add(t.major.trim());
    if (t.country?.trim()) countries.add(t.country.trim());
  }
  if (profile.targetDegree?.trim()) degrees.add(profile.targetDegree.trim());
  for (const m of (profile.preferredMajors ?? '').split(/[،,]/)) {
    if (m.trim()) majors.add(m.trim());
  }
  for (const c of (profile.preferredCountries ?? '').split(/[،,]/)) {
    if (c.trim()) countries.add(c.trim());
  }
  return { degrees: [...degrees], majors: [...majors], countries: [...countries] };
}

function hasLanguageProfileData(profile: SmartAcademicProfile): boolean {
  if (profile.englishTest?.trim() || profile.languages?.trim()) return true;
  return (profile.languageRecords ?? []).some(
    (r) => Boolean(r.language?.trim() || r.testName?.trim() || r.score?.trim() || r.level?.trim()),
  );
}

export interface AcademicProfileCompletionResult {
  percentage: number;
  filledCount: number;
  totalCount: number;
  missingKeyFields: Array<{ key: keyof SmartAcademicProfile; label: string }>;
}

const CORE_ACADEMIC_FIELDS: Array<{ key: keyof SmartAcademicProfile; label: string }> = [
  { key: 'nationality', label: 'الجنسية' },
  { key: 'qualification', label: 'المؤهل الحالي' },
  { key: 'gpa', label: 'المعدل التراكمي' },
  { key: 'targetDegree', label: 'المرحلة الدراسية المطلوبة' },
  { key: 'preferredMajors', label: 'التخصصات المفضلة' },
  { key: 'preferredCountries', label: 'الدول المستهدفة' },
  { key: 'englishTest', label: 'مستوى اللغة / اختبار اللغة' },
  { key: 'fundingPreference', label: 'تفضيل التمويل' },
];

export function computeAcademicProfileCompletion(
  profile?: SmartAcademicProfile | null,
): AcademicProfileCompletionResult {
  const safe = profile ?? {};
  const missingKeyFields: Array<{ key: keyof SmartAcademicProfile; label: string }> = [];
  let filledCount = 0;

  const nats = resolveProfileNationalities(safe);
  const qual = resolveProfilePrimaryQualification(safe);
  const targets = resolveProfileTargets(safe);

  for (const field of CORE_ACADEMIC_FIELDS) {
    let hasValue = false;
    switch (field.key) {
      case 'nationality':
        hasValue = nats.length > 0;
        break;
      case 'qualification':
        hasValue = qual.qualification.length > 0;
        break;
      case 'gpa':
        hasValue = qual.gpa.length > 0;
        break;
      case 'targetDegree':
        hasValue = targets.degrees.length > 0;
        break;
      case 'preferredMajors':
        hasValue = targets.majors.length > 0;
        break;
      case 'preferredCountries':
        hasValue = targets.countries.length > 0;
        break;
      case 'englishTest':
        hasValue = hasLanguageProfileData(safe);
        break;
      default: {
        const val = safe[field.key];
        hasValue = typeof val === 'string' && val.trim().length > 0;
      }
    }
    if (hasValue) {
      filledCount += 1;
    } else {
      missingKeyFields.push(field);
    }
  }

  const totalCount = CORE_ACADEMIC_FIELDS.length;
  const percentage = Math.round((filledCount / totalCount) * 100);
  return { percentage, filledCount, totalCount, missingKeyFields };
}

export type EligibilityStatus = 'ELIGIBLE' | 'INELIGIBLE' | 'NEEDS_VERIFICATION';

export interface ScholarshipMatchEvaluation {
  eligibility: EligibilityStatus;
  eligibilityLabel: string;
  fitScore: number | null;
  readinessScore: number | null;
  readinessLabel: string;
  matchedPoints: string[];
  blockers: string[];
  missingData: string[];
  disclaimer: string;
}

export interface MatchableScholarshipInput {
  id?: string;
  title: string;
  country?: string | null;
  degreeLevels?: readonly string[];
  fundingType?: string | null;
  minGpaPercent?: number | null;
  languageRequired?: string | null;
  eligibleNationalities?: readonly string[];
  deadlineAt?: string | null;
  isClosed?: boolean;
}

function normalizeGpaToPercent(gpaRaw?: string, scaleRaw?: string): number | null {
  if (!gpaRaw) return null;
  const numeric = Number.parseFloat(gpaRaw.replace(/[^\d.]/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  const scale = Number.parseFloat((scaleRaw ?? '').replace(/[^\d.]/g, ''));
  if (Number.isFinite(scale) && scale > 0) {
    return Math.min(100, Math.round((numeric / scale) * 100));
  }
  if (numeric <= 4) return Math.min(100, Math.round((numeric / 4) * 100));
  if (numeric <= 5) return Math.min(100, Math.round((numeric / 5) * 100));
  return Math.min(100, Math.round(numeric));
}

export function evaluateScholarshipMatch(
  scholarship: MatchableScholarshipInput,
  profile?: SmartAcademicProfile | null,
  documentReadiness?: { fulfilledCount: number; totalRequired: number } | null,
): ScholarshipMatchEvaluation {
  const safe = profile ?? {};
  const matchedPoints: string[] = [];
  const blockers: string[] = [];
  const missingData: string[] = [];

  const nats = resolveProfileNationalities(safe);
  const qual = resolveProfilePrimaryQualification(safe);
  const targets = resolveProfileTargets(safe);

  // 1. Mandatory Eligibility Checks (cannot be overridden by preference fit)
  if (scholarship.isClosed || (scholarship.deadlineAt && new Date(scholarship.deadlineAt).getTime() < Date.now())) {
    blockers.push('انتهت مهلة التقديم لهذه الدورة');
  }

  if (scholarship.eligibleNationalities && scholarship.eligibleNationalities.length > 0) {
    if (nats.length === 0) {
      missingData.push('الجنسية غير محددة في ملفك الأكاديمي');
    } else {
      const ok = scholarship.eligibleNationalities.some((n) => {
        const nl = n.toLowerCase();
        return nats.some((sn) => {
          const snl = sn.toLowerCase();
          return nl.includes(snl) || snl.includes(nl) || nl === 'all' || nl.includes('جميع');
        });
      });
      if (ok) matchedPoints.push('الجنسية مطابقة لنطاق المنحة');
      else blockers.push('الجنسية خارج قائمة الدول المؤهلة المسجلة');
    }
  }

  if (scholarship.degreeLevels && scholarship.degreeLevels.length > 0) {
    if (targets.degrees.length === 0) {
      missingData.push('المرحلة الدراسية المستهدفة غير محددة');
    } else {
      const matchedDegree = targets.degrees.find((target) => {
        const tl = target.toLowerCase();
        return scholarship.degreeLevels!.some(
          (d) => d.toLowerCase().includes(tl) || tl.includes(d.toLowerCase()),
        );
      });
      if (matchedDegree) matchedPoints.push(`المرحلة الدراسية (${matchedDegree}) متوافقة`);
      else blockers.push('المرحلة الدراسية المطلوبة تختلف عن هدفك المسجل');
    }
  }

  if (typeof scholarship.minGpaPercent === 'number' && scholarship.minGpaPercent > 0) {
    const gpaPct = normalizeGpaToPercent(qual.gpa, qual.gpaScale);
    if (gpaPct === null) {
      missingData.push('المعدل التراكمي غير مسجل للتحقق من الشرط');
    } else if (gpaPct >= scholarship.minGpaPercent) {
      matchedPoints.push('المعدل التراكمي يستوفي الحد الأدنى المسجل');
    } else {
      blockers.push(`المعدل المسجل أقل من الحد الأدنى المطلوب (${scholarship.minGpaPercent}%)`);
    }
  }

  if (scholarship.languageRequired && scholarship.languageRequired.trim()) {
    if (!hasLanguageProfileData(safe)) {
      missingData.push(`شرط اللغة (${scholarship.languageRequired}) يحتاج إلى تحقق`);
    } else {
      matchedPoints.push('بيانات اللغة متوفرة للمراجعة');
    }
  }

  let eligibility: EligibilityStatus = 'ELIGIBLE';
  if (blockers.length > 0) eligibility = 'INELIGIBLE';
  else if (missingData.length > 0) eligibility = 'NEEDS_VERIFICATION';

  const eligibilityLabel =
    eligibility === 'ELIGIBLE'
      ? 'مستوفٍ مبدئيًا'
      : eligibility === 'INELIGIBLE'
        ? 'غير مستوفٍ'
        : 'يحتاج إلى تحقق';

  // 2. Preference Fit Score (only computed when sufficient preference fields exist)
  let fitPoints = 0;
  let fitMax = 0;

  if (targets.countries.length > 0 && scholarship.country?.trim()) {
    fitMax += 35;
    const scC = scholarship.country.toLowerCase();
    if (targets.countries.some((c) => c.toLowerCase().includes(scC) || scC.includes(c.toLowerCase()))) {
      fitPoints += 35;
      matchedPoints.push(`الدولة (${scholarship.country}) ضمن دولك المفضلة`);
    }
  }

  if (targets.degrees.length > 0 && scholarship.degreeLevels?.length) {
    fitMax += 35;
    if (
      targets.degrees.some((td) =>
        scholarship.degreeLevels!.some(
          (d) =>
            d.toLowerCase().includes(td.toLowerCase()) ||
            td.toLowerCase().includes(d.toLowerCase()),
        ),
      )
    ) {
      fitPoints += 35;
    }
  }

  if (safe.fundingPreference?.trim() && scholarship.fundingType?.trim()) {
    fitMax += 30;
    const pf = safe.fundingPreference.toLowerCase();
    const sf = scholarship.fundingType.toLowerCase();
    if (pf.includes('كامل') && (sf.includes('كامل') || sf.includes('full'))) {
      fitPoints += 30;
      matchedPoints.push('نوع التمويل يطابق تفضيلك');
    } else if (pf.includes('جزئي') || pf.includes('أي')) {
      fitPoints += 25;
    }
  }

  const fitScore = fitMax >= 35 ? Math.round((fitPoints / fitMax) * 100) : null;

  // 3. Independent Document Readiness Score
  let readinessScore: number | null = null;
  let readinessLabel = 'غير محددة بعد (يعتمد على متطلبات الدورة)';
  if (documentReadiness && documentReadiness.totalRequired > 0) {
    readinessScore = Math.min(
      100,
      Math.round((documentReadiness.fulfilledCount / documentReadiness.totalRequired) * 100),
    );
    readinessLabel = `${documentReadiness.fulfilledCount} من ${documentReadiness.totalRequired} متطلبات متوفرة`;
  }

  return {
    eligibility,
    eligibilityLabel,
    fitScore,
    readinessScore,
    readinessLabel,
    matchedPoints,
    blockers,
    missingData,
    disclaimer: 'نسبة الملاءمة ليست احتمال القبول.',
  };
}

// --- V9.0 Smart Priority Engine & Upcoming Deadlines ---

export type SmartPriorityLevel = 'URGENT' | 'ACTION_REQUIRED' | 'FOLLOW_UP' | 'DEVELOPMENT';

export interface SmartPriorityAction {
  id: string;
  dedupeKey: string;
  level: SmartPriorityLevel;
  levelLabel: string;
  title: string;
  subtitle: string;
  reason: string;
  sourceLabel: string;
  dueAt: string | null;
  dateLabel: string;
  ctaLabel: string;
  targetTab: 'OPPORTUNITIES' | 'SERVICES' | 'MESSAGES' | 'LEARNING' | 'PROFILE';
  targetEntityId?: string;
}

const LEVEL_RANK: Record<SmartPriorityLevel, number> = {
  URGENT: 0,
  ACTION_REQUIRED: 1,
  FOLLOW_UP: 2,
  DEVELOPMENT: 3,
};

const LEVEL_LABELS: Record<SmartPriorityLevel, string> = {
  URGENT: 'عاجل',
  ACTION_REQUIRED: 'يتطلب إجراءً',
  FOLLOW_UP: 'متابعة',
  DEVELOPMENT: 'تطوير واستكشاف',
};

const STUDENT_WAITING_SERVICE_STATUSES = new Set([
  'WAITING_STUDENT',
  'AWAITING_INFO',
  'AWAITING_PAYMENT',
  'QUOTED',
  'READY_FOR_DELIVERY',
]);

export function computeSmartPriorityActions(input: {
  trackers?: readonly StudentApplicationTrackerDto[];
  serviceRequests?: readonly StudentServiceRequestDto[];
  invoices?: readonly StudentFinanceInvoiceDto[];
  courses?: StudentDashboardSummaryDto['courseEnrollments'];
  smartDocuments?: ReadonlyArray<{
    id: string;
    title: string;
    validityStatus: 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | 'NO_EXPIRY' | string;
    expiresAt?: string | null;
    daysUntilExpiry?: number | null;
    verificationStatus?: string;
    usageCount?: number;
  }>;
  unreadMessagesCount?: number;
  academicProfile?: SmartAcademicProfile | null;
  nowMs?: number;
}): {
  primary: SmartPriorityAction | null;
  actions: SmartPriorityAction[];
  hasUrgentOrRequired: boolean;
} {
  const nowMs = input.nowMs ?? Date.now();
  const candidates: SmartPriorityAction[] = [];

  // 1. Active Trackers (deadlines & uncompleted requirements)
  const activeTrackers = (input.trackers ?? []).filter((t) => t.status === 'ACTIVE');
  for (const tracker of activeTrackers) {
    const title =
      tracker.owner?.displayName ||
      (typeof tracker.ownerSnapshot?.displayName === 'string'
        ? tracker.ownerSnapshot.displayName
        : 'ملف تقديم نشط');
    const nextTask = (tracker.checklist ?? []).find((c) => !c.completed);
    const deadlineMs = tracker.deadlineAt ? new Date(tracker.deadlineAt).getTime() : NaN;
    const daysRemaining = Number.isFinite(deadlineMs)
      ? Math.ceil((deadlineMs - nowMs) / 86_400_000)
      : null;

    if (nextTask) {
      const isUrgent = daysRemaining !== null && daysRemaining <= 14;
      candidates.push({
        id: `tracker-task-${tracker.id}-${nextTask.id}`,
        dedupeKey: `tracker:${tracker.id}:task:${nextTask.label.trim().toLowerCase()}`,
        level: isUrgent ? 'URGENT' : 'ACTION_REQUIRED',
        levelLabel: isUrgent ? LEVEL_LABELS.URGENT : LEVEL_LABELS.ACTION_REQUIRED,
        title: nextTask.label,
        subtitle: title,
        reason:
          isUrgent && daysRemaining !== null
            ? daysRemaining <= 0
              ? 'موعد التقديم المؤكد اليوم أو متأخر — يلزم التحقق فورًا'
              : `متبقي ${daysRemaining} يومًا على موعد الإغلاق المؤكد`
            : 'متطلب غير مكتمل في ملف التقديم النشط',
        sourceLabel: 'تقديماتي',
        dueAt: tracker.deadlineAt ?? null,
        dateLabel:
          Number.isFinite(deadlineMs) && tracker.deadlineAt
            ? new Date(tracker.deadlineAt).toLocaleDateString('ar', {
                month: 'short',
                day: 'numeric',
              })
            : 'دون موعد محدد',
        ctaLabel: 'استكمال المتطلب',
        targetTab: 'OPPORTUNITIES',
        targetEntityId: tracker.id,
      });
    } else if (daysRemaining !== null && daysRemaining >= 0 && daysRemaining <= 14) {
      candidates.push({
        id: `tracker-deadline-${tracker.id}`,
        dedupeKey: `tracker:${tracker.id}:deadline`,
        level: 'URGENT',
        levelLabel: LEVEL_LABELS.URGENT,
        title: `موعد إغلاق ${title}`,
        subtitle: tracker.stage || 'تقديم نشط',
        reason: `متبقي ${daysRemaining} يومًا على موعد الإغلاق المؤكد`,
        sourceLabel: 'تقديماتي',
        dueAt: tracker.deadlineAt ?? null,
        dateLabel: new Date(tracker.deadlineAt!).toLocaleDateString('ar', {
          month: 'short',
          day: 'numeric',
        }),
        ctaLabel: 'مراجعة التقديم',
        targetTab: 'OPPORTUNITIES',
        targetEntityId: tracker.id,
      });
    }
  }

  // 2. Unpaid / Overdue Invoices (Financial source of truth — shares dedupe key with AWAITING_PAYMENT service request)
  for (const inv of input.invoices ?? []) {
    if (!['OVERDUE', 'ISSUED', 'PARTIALLY_PAID'].includes(inv.status)) continue;
    const dueMs = inv.dueDate ? new Date(inv.dueDate).getTime() : NaN;
    const isUrgent =
      inv.status === 'OVERDUE' || (Number.isFinite(dueMs) && dueMs - nowMs <= 5 * 86_400_000);
    const linkedRef = inv.originReferenceId || inv.id;
    candidates.push({
      id: `invoice-${inv.id}`,
      dedupeKey: `payment:${linkedRef}`,
      level: isUrgent ? 'URGENT' : 'ACTION_REQUIRED',
      levelLabel: isUrgent ? LEVEL_LABELS.URGENT : LEVEL_LABELS.ACTION_REQUIRED,
      title: `فاتورة مستحقة #${inv.invoiceNumber}`,
      subtitle:
        inv.status === 'OVERDUE' ? 'متأخرة عن تاريخ الاستحقاق' : 'بانتظار السداد أو المراجعة',
      reason: 'السجل المالي يشير إلى وجود مبلغ مستحق مرتبط بطلب خدمتك',
      sourceLabel: 'خدماتي ← الفواتير',
      dueAt: inv.dueDate ?? null,
      dateLabel:
        Number.isFinite(dueMs) && inv.dueDate
          ? new Date(inv.dueDate).toLocaleDateString('ar', { month: 'short', day: 'numeric' })
          : 'مستحقة',
      ctaLabel: 'عرض الفاتورة',
      targetTab: 'SERVICES',
      targetEntityId: linkedRef,
    });
  }

  // 3. Service Requests — strictly separate student actions from staff-in-progress!
  for (const req of input.serviceRequests ?? []) {
    if (['COMPLETED', 'CANCELLED'].includes(req.status)) continue;
    if (!STUDENT_WAITING_SERVICE_STATUSES.has(req.status)) continue;
    const svcName =
      typeof req.requestParameters?.serviceTitle === 'string' &&
      req.requestParameters.serviceTitle.trim()
        ? req.requestParameters.serviceTitle.trim()
        : req.publicId;
    const isPaymentWait = req.status === 'AWAITING_PAYMENT';
    candidates.push({
      id: `service-action-${req.id}`,
      dedupeKey: isPaymentWait ? `payment:${req.id}` : `service:${req.id}`,
      level: 'ACTION_REQUIRED',
      levelLabel: LEVEL_LABELS.ACTION_REQUIRED,
      title:
        req.status === 'READY_FOR_DELIVERY'
          ? `مخرج جاهز للاستلام — ${svcName}`
          : req.status === 'QUOTED'
            ? `عرض سعر بانتظار موافقتك — ${svcName}`
            : `إجراء مطلوب على طلب ${svcName}`,
      subtitle: `رقم الطلب ${req.publicId}`,
      reason:
        req.status === 'READY_FOR_DELIVERY'
          ? 'تم نشر مخرج الخدمة وهو جاهز للمراجعة وتأكيد الاستلام'
          : req.status === 'QUOTED'
            ? 'أرسل فريق منارتك عرض سعر مفصلاً وبانتظار قرارك للبدء'
            : 'الطلب بانتظار استكمال بيانات أو تأكيد منك لمتابعة التنفيذ',
      sourceLabel: 'خدماتي',
      dueAt: req.dueAt ?? null,
      dateLabel: req.dueAt
        ? new Date(req.dueAt).toLocaleDateString('ar', { month: 'short', day: 'numeric' })
        : 'بانتظارك',
      ctaLabel:
        req.status === 'READY_FOR_DELIVERY'
          ? 'استلام الخدمة'
          : req.status === 'QUOTED'
            ? 'مراجعة عرض السعر'
            : 'فتح الطلب',
      targetTab: 'SERVICES',
      targetEntityId: req.id,
    });
  }

  // 3b. Expired / Expiring / Rejected Smart Documents
  for (const doc of input.smartDocuments ?? []) {
    if (doc.verificationStatus === 'REJECTED' || doc.validityStatus === 'EXPIRED') {
      candidates.push({
        id: `doc-urgent-${doc.id}`,
        dedupeKey: `document:${doc.id}`,
        level: 'URGENT',
        levelLabel: LEVEL_LABELS.URGENT,
        title:
          doc.verificationStatus === 'REJECTED'
            ? `مستند مرفوض يلزم استبداله: ${doc.title}`
            : `مستند منتهي الصلاحية: ${doc.title}`,
        subtitle: 'مستنداتي',
        reason:
          doc.verificationStatus === 'REJECTED'
            ? 'يرجى رفع إصدار محدّث ومطابق في مركز المستندات'
            : 'انتهت صلاحية المستند وقد يعيق قبول طلبات التقديم أو الخدمات',
        sourceLabel: 'رحلتي الدراسية ← مستنداتي',
        dueAt: doc.expiresAt ?? null,
        dateLabel: doc.expiresAt
          ? new Date(doc.expiresAt).toLocaleDateString('ar', { month: 'short', day: 'numeric' })
          : 'فوري',
        ctaLabel: 'تحديث المستند',
        targetTab: 'OPPORTUNITIES',
        targetEntityId: doc.id,
      });
    } else if (doc.validityStatus === 'EXPIRING_SOON') {
      candidates.push({
        id: `doc-expiring-${doc.id}`,
        dedupeKey: `document:${doc.id}`,
        level: 'ACTION_REQUIRED',
        levelLabel: LEVEL_LABELS.ACTION_REQUIRED,
        title: `مستند يقترب انتهاؤه: ${doc.title}`,
        subtitle:
          typeof doc.daysUntilExpiry === 'number'
            ? `متبقي ${Math.max(0, doc.daysUntilExpiry)} يومًا على الانتهاء`
            : 'يقترب انتهاء الصلاحية',
        reason: 'بادر بتجديده ورفع إصدار جديد قبل تقديم طلباتك القادمة',
        sourceLabel: 'رحلتي الدراسية ← مستنداتي',
        dueAt: doc.expiresAt ?? null,
        dateLabel: doc.expiresAt
          ? new Date(doc.expiresAt).toLocaleDateString('ar', { month: 'short', day: 'numeric' })
          : 'قريبًا',
        ctaLabel: 'مراجعة المستند',
        targetTab: 'OPPORTUNITIES',
        targetEntityId: doc.id,
      });
    }
  }

  // 4. Unread Unified Messages (Aggregated follow-up, NOT separate item per message)
  const unreadMsgs = Math.max(0, Math.round(input.unreadMessagesCount ?? 0));
  if (unreadMsgs > 0) {
    candidates.push({
      id: 'unread-unified-messages',
      dedupeKey: 'messages:unread-aggregated',
      level: 'FOLLOW_UP',
      levelLabel: LEVEL_LABELS.FOLLOW_UP,
      title:
        unreadMsgs === 1
          ? 'رسالة جديدة غير مقروءة من فريق منارتك'
          : `لديك ${unreadMsgs} رسائل غير مقروءة من فريق منارتك`,
      subtitle: 'محادثتك الموحدة',
      reason: 'راجع ردود الفريق وتحديثات طلباتك في محادثة واحدة',
      sourceLabel: 'مراسلاتي',
      dueAt: null,
      dateLabel: 'الآن',
      ctaLabel: 'فتح مراسلاتي',
      targetTab: 'MESSAGES',
    });
  }

  // 5. Resumable Course (Development — only when real progress > 0 and < 100)
  const activeCourse = (input.courses ?? []).find(
    (c) =>
      ['ACTIVE', 'ENROLLED', 'IN_PROGRESS'].includes(c.status) &&
      c.progressPercentage > 0 &&
      c.progressPercentage < 100,
  );
  if (activeCourse) {
    candidates.push({
      id: `course-resume-${activeCourse.courseId}`,
      dedupeKey: `course:${activeCourse.courseId}`,
      level: 'DEVELOPMENT',
      levelLabel: LEVEL_LABELS.DEVELOPMENT,
      title: `متابعة دورة ${activeCourse.courseName}`,
      subtitle: `نسبة الإنجاز المسجلة ${activeCourse.progressPercentage}%`,
      reason: 'استكمل دروسك المسجلة من حيث توقفت',
      sourceLabel: 'تعلمي',
      dueAt: null,
      dateLabel: 'تطوير ذاتي',
      ctaLabel: 'متابعة التعلم',
      targetTab: 'LEARNING',
      targetEntityId: activeCourse.courseSlug,
    });
  }

  // 6. Academic Profile Completion (Development)
  const completion = computeAcademicProfileCompletion(input.academicProfile);
  if (completion.percentage < 100 && completion.missingKeyFields[0]) {
    candidates.push({
      id: 'academic-profile-complete',
      dedupeKey: 'profile:academic-completion',
      level: 'DEVELOPMENT',
      levelLabel: LEVEL_LABELS.DEVELOPMENT,
      title: `استكمال ملفي الأكاديمي (${completion.percentage}%)`,
      subtitle: `ينقصك: ${completion.missingKeyFields[0].label}`,
      reason: 'تعبئة بياناتك الأساسية تحسّن دقة ترشيح المنح والفرص لك',
      sourceLabel: 'رحلتي الدراسية',
      dueAt: null,
      dateLabel: 'اختياري',
      ctaLabel: 'تحديث ملفي الأكاديمي',
      targetTab: 'OPPORTUNITIES',
    });
  }

  // Deduplicate keeping highest priority entry per dedupeKey
  const byKey = new Map<string, SmartPriorityAction>();
  for (const item of candidates) {
    const existing = byKey.get(item.dedupeKey);
    if (!existing || LEVEL_RANK[item.level] < LEVEL_RANK[existing.level]) {
      byKey.set(item.dedupeKey, item);
    }
  }

  const sorted = [...byKey.values()].sort((a, b) => {
    const rankDiff = LEVEL_RANK[a.level] - LEVEL_RANK[b.level];
    if (rankDiff !== 0) return rankDiff;
    const aDue = a.dueAt ? new Date(a.dueAt).getTime() : Number.POSITIVE_INFINITY;
    const bDue = b.dueAt ? new Date(b.dueAt).getTime() : Number.POSITIVE_INFINITY;
    if (aDue !== bDue) return aDue - bDue;
    return a.id.localeCompare(b.id);
  });

  return {
    primary: sorted[0] ?? null,
    actions: sorted,
    hasUrgentOrRequired: sorted.some(
      (a) => a.level === 'URGENT' || a.level === 'ACTION_REQUIRED',
    ),
  };
}

export interface UpcomingDeadlineItem {
  id: string;
  kind: 'SCHOLARSHIP_DEADLINE' | 'SERVICE_DUE' | 'INVOICE_DUE';
  certainty: 'OFFICIAL_DEADLINE' | 'CONFIRMED_BOOKING' | 'PROPOSED_DATE';
  kindLabel: string;
  title: string;
  dateIso: string;
  dateLabel: string;
  timezoneLabel?: string | null;
  daysRemaining: number;
  targetTab: 'OPPORTUNITIES' | 'SERVICES';
  targetEntityId: string;
}

export function computeUpcomingDeadlines(input: {
  trackers?: readonly StudentApplicationTrackerDto[];
  serviceRequests?: readonly StudentServiceRequestDto[];
  invoices?: readonly StudentFinanceInvoiceDto[];
  nowMs?: number;
}): UpcomingDeadlineItem[] {
  const nowMs = input.nowMs ?? Date.now();
  const items: UpcomingDeadlineItem[] = [];

  for (const t of input.trackers ?? []) {
    if (t.status !== 'ACTIVE' || !t.deadlineAt) continue;
    const ms = new Date(t.deadlineAt).getTime();
    if (!Number.isFinite(ms)) continue;
    const days = Math.ceil((ms - nowMs) / 86_400_000);
    if (days < -1) continue;
    const title =
      t.owner?.displayName ||
      (typeof t.ownerSnapshot?.displayName === 'string'
        ? t.ownerSnapshot.displayName
        : 'منحة قيد التقديم');
    items.push({
      id: `dl-tracker-${t.id}`,
      kind: 'SCHOLARSHIP_DEADLINE',
      certainty: 'OFFICIAL_DEADLINE',
      kindLabel: 'موعد إغلاق رسمي مؤكد',
      title,
      dateIso: t.deadlineAt,
      dateLabel: new Date(t.deadlineAt).toLocaleDateString('ar', {
        day: 'numeric',
        month: 'short',
      }),
      timezoneLabel:
        typeof t.ownerSnapshot?.deadlineTimezone === 'string'
          ? t.ownerSnapshot.deadlineTimezone
          : null,
      daysRemaining: days,
      targetTab: 'OPPORTUNITIES',
      targetEntityId: t.id,
    });
  }

  for (const req of input.serviceRequests ?? []) {
    if (['COMPLETED', 'CANCELLED'].includes(req.status) || !req.dueAt) continue;
    const ms = new Date(req.dueAt).getTime();
    if (!Number.isFinite(ms)) continue;
    const days = Math.ceil((ms - nowMs) / 86_400_000);
    if (days < -1) continue;
    const title =
      typeof req.requestParameters?.serviceTitle === 'string' &&
      req.requestParameters.serviceTitle.trim()
        ? req.requestParameters.serviceTitle.trim()
        : `طلب خدمة ${req.publicId}`;
    const isConfirmedService = ['IN_PROGRESS', 'READY_FOR_DELIVERY', 'AWAITING_PAYMENT'].includes(
      req.status,
    );
    items.push({
      id: `dl-service-${req.id}`,
      kind: 'SERVICE_DUE',
      certainty: isConfirmedService ? 'CONFIRMED_BOOKING' : 'PROPOSED_DATE',
      kindLabel: isConfirmedService ? 'موعد خدمة مؤكد' : 'موعد خدمة مقترح',
      title,
      dateIso: req.dueAt,
      dateLabel: new Date(req.dueAt).toLocaleDateString('ar', {
        day: 'numeric',
        month: 'short',
      }),
      timezoneLabel:
        typeof req.requestParameters?.timezone === 'string' ? req.requestParameters.timezone : null,
      daysRemaining: days,
      targetTab: 'SERVICES',
      targetEntityId: req.id,
    });
  }

  for (const inv of input.invoices ?? []) {
    if (!['ISSUED', 'PARTIALLY_PAID', 'OVERDUE'].includes(inv.status) || !inv.dueDate) continue;
    const ms = new Date(inv.dueDate).getTime();
    if (!Number.isFinite(ms)) continue;
    const days = Math.ceil((ms - nowMs) / 86_400_000);
    items.push({
      id: `dl-invoice-${inv.id}`,
      kind: 'INVOICE_DUE',
      certainty: 'OFFICIAL_DEADLINE',
      kindLabel: 'استحقاق فاتورة رسمي',
      title: `فاتورة #${inv.invoiceNumber}`,
      dateIso: inv.dueDate,
      dateLabel: new Date(inv.dueDate).toLocaleDateString('ar', {
        day: 'numeric',
        month: 'short',
      }),
      timezoneLabel: null,
      daysRemaining: days,
      targetTab: 'SERVICES',
      targetEntityId: inv.originReferenceId || inv.id,
    });
  }

  return items.sort((a, b) => new Date(a.dateIso).getTime() - new Date(b.dateIso).getTime());
}

export function isGenuinelyNewStudent(input: {
  trackersCount: number;
  serviceRequestsCount: number;
  coursesCount: number;
  certificatesCount: number;
  savedItemsCount: number;
  onboardingDismissed?: boolean;
}): boolean {
  if (input.onboardingDismissed) return false;
  return (
    input.trackersCount === 0 &&
    input.serviceRequestsCount === 0 &&
    input.coursesCount === 0 &&
    input.certificatesCount === 0 &&
    input.savedItemsCount === 0
  );
}
