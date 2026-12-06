import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  BriefcaseBusiness,
  Calendar,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  Compass,
  FileCheck2,
  FileText,
  FileUp,
  Globe,
  GraduationCap,
  History as HistoryIcon,
  LayoutDashboard,
  MessageSquare,
  Play,
  Receipt,
  Search,
  Sparkles,
  Target,
  X,
} from 'lucide-react';
import {
  ApiClient as LiveApiClient,
  type PublicScholarshipDto,
  type StudentApplicationTrackerDto,
  type StudentDashboardSummaryDto,
  type StudentFinanceInvoiceDto,
  type StudentServiceRequestDto,
} from '../../api/client';
import {
  computeAcademicProfileCompletion,
  computeSmartPriorityActions,
  computeUpcomingDeadlines,
  evaluateScholarshipMatch,
  isGenuinelyNewStudent,
} from './studentAccountBriefLogic';
import {
  SummarySectionCard,
  WorkspaceTabCanopy,
  type AcademicProfileDraft,
} from './StudentExpandedSections';
import type { StudentWorkspaceTab } from './StudentWorkspaceShell';

const SERVICE_STATUS_LABEL_AR: Record<string, string> = {
  REQUESTED: 'تم الاستلام',
  UNDER_REVIEW: 'قيد المراجعة',
  AWAITING_INFO: 'بانتظار بياناتك',
  WAITING_STUDENT: 'بانتظار إجراء منك',
  QUOTED: 'عرض سعر جاهز',
  AWAITING_PAYMENT: 'بانتظار الدفع',
  IN_PROGRESS: 'قيد التنفيذ',
  READY_FOR_DELIVERY: 'جاهز للاستلام',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغى',
};

const TRACKER_STAGE_LABEL_AR: Record<string, { badge: string; hint: string }> = {
  SAVED: { badge: 'محفوظة', hint: 'ابدأ تجهيز المستندات' },
  PREPARING: { badge: 'قيد التجهيز', hint: 'بانتظار استكمال المستندات' },
  DOCUMENTS_READY: { badge: 'المستندات جاهزة', hint: 'جاهز للتقديم الرسمي' },
  SUBMITTED: { badge: 'تم التقديم', hint: 'اكتمل التقديم الرسمي' },
  UNDER_REVIEW: { badge: 'قيد المراجعة', hint: 'بانتظار نتيجة الجهة المانحة' },
  INTERVIEW: { badge: 'مقابلة', hint: 'التحضير للمقابلة الرسمية' },
  ACCEPTED: { badge: 'مقبول', hint: 'تهانينا! تم القبول' },
  WAITLISTED: { badge: 'قائمة الانتظار', hint: 'بانتظار التحديث النهائي' },
};

/** Official MANARATAK inner card surface matching IELTS / Scholarship / Major detail cards. */
const OFFICIAL_INNER_BOX =
  'rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24';

/** Official solid Petrol icon badge used inside inner boxes across MANARATAK. */
const PETROL_ICON_BADGE =
  'grid h-5.5 w-5.5 sm:h-6 sm:w-6 shrink-0 place-items-center rounded-md bg-[#0E7C86] text-white';

function formatArabicRelativeTime(isoDate: string): string {
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return '';
  const diffMinutes = Math.floor((Date.now() - ts) / 60_000);
  if (diffMinutes < 1) return 'الآن';
  if (diffMinutes < 60) return `منذ ${diffMinutes} د`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours === 1) return 'منذ ساعة';
  if (diffHours === 2) return 'منذ ساعتين';
  if (diffHours < 24) return `منذ ${diffHours} ساعات`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'أمس';
  if (diffDays === 2) return 'منذ يومين';
  if (diffDays <= 7) return `منذ ${diffDays} أيام`;
  return new Date(ts).toLocaleDateString('ar', { day: 'numeric', month: 'short' });
}

function splitArabicDayMonth(isoDate: string): { day: string; month: string } {
  const d = new Date(isoDate);
  if (Number.isNaN(d.getTime())) return { day: '—', month: '' };
  return {
    day: String(d.getDate()),
    month: d.toLocaleDateString('ar', { month: 'long' }),
  };
}

function formatArabicCount(count: number, singular: string, plural: string): string {
  if (count === 0) return `0 ${singular}`;
  if (count === 1) return `1 ${singular}`;
  return `${count} ${plural}`;
}

function formatArabicFundingSummary(
  isFullyFunded?: boolean | null,
  fundingTypeCode?: string | null,
): string {
  if (isFullyFunded) return 'تمويل كامل';
  const raw = (fundingTypeCode || '').trim();
  if (!raw) return 'تمويل جزئي';
  const upper = raw.toUpperCase();
  if (upper.includes('FULL')) return 'تمويل كامل';
  if (upper.includes('PARTIAL')) return 'تمويل جزئي';
  if (upper.includes('TUITION')) return 'إعفاء رسوم';
  if (upper.includes('STIPEND')) return 'راتب شهري';
  if (upper.includes('SELF')) return 'تمويل ذاتي';
  return raw;
}

/**
 * V9.0 «ملخصي» Smart Follow-Up Hub — Official MANARATAK RTL Design.
 * Strict 2-surface palette (white card + #F6F8FA inner boxes), solid Petrol (#0E7C86) inner icons,
 * Navy+Gold (#142B5F / #DFC276) section header icons, IELTS-grade Cairo typography, strict CSP.
 */
export function StudentSummaryV9View({
  dashboard,
  studentDisplayName,
  academicProfile,
  applicationTrackers,
  serviceRequests,
  invoices,
  unreadMessagesCount,
  sectionFailures,
  onNavigateTab,
  onOpenServiceRequest,
  onOpenSearch,
  onDismissOnboarding,
  onRestoreOnboarding,
}: {
  dashboard: StudentDashboardSummaryDto;
  studentDisplayName?: string;
  academicProfile?: Partial<AcademicProfileDraft> | null;
  applicationTrackers: StudentApplicationTrackerDto[];
  serviceRequests: StudentServiceRequestDto[];
  invoices: StudentFinanceInvoiceDto[];
  unreadMessagesCount: number;
  sectionFailures: string[];
  onNavigateTab: (tab: StudentWorkspaceTab) => void;
  onOpenServiceRequest: (requestId: string) => void;
  onOpenSearch: () => void;
  onDismissOnboarding: () => Promise<void> | void;
  onRestoreOnboarding?: () => Promise<void> | void;
}) {
  const [showAllActions, setShowAllActions] = useState(false);
  const [showAllDeadlines, setShowAllDeadlines] = useState(false);
  const [showAllActivities, setShowAllActivities] = useState(false);
  const [candidateScholarships, setCandidateScholarships] = useState<PublicScholarshipDto[]>([]);
  const [matchesLoading, setMatchesLoading] = useState(false);

  useEffect(() => {
    let active = true;
    setMatchesLoading(true);
    void LiveApiClient.getScholarships({ limit: 8 }, 'ar')
      .then((res) => {
        if (!active) return;
        const rows = Array.isArray(res) ? res : (res?.data ?? []);
        setCandidateScholarships(rows);
      })
      .catch(() => {
        if (active) setCandidateScholarships([]);
      })
      .finally(() => {
        if (active) setMatchesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const activeTrackers = useMemo(
    () => applicationTrackers.filter((t) => t.status === 'ACTIVE'),
    [applicationTrackers],
  );
  const activeServices = useMemo(
    () => serviceRequests.filter((r) => !['COMPLETED', 'CANCELLED'].includes(r.status)),
    [serviceRequests],
  );
  const displayedServices = useMemo(() => {
    const nonCancelled = serviceRequests.filter((r) => r.status !== 'CANCELLED');
    const ordered = [
      ...nonCancelled.filter((r) => r.status !== 'COMPLETED'),
      ...nonCancelled.filter((r) => r.status === 'COMPLETED'),
    ];
    return ordered.slice(0, 3);
  }, [serviceRequests]);
  const allEnrollments = useMemo(
    () => dashboard.courseEnrollments ?? [],
    [dashboard.courseEnrollments],
  );
  const inProgressCourses = useMemo(
    () =>
      allEnrollments.filter(
        (c) => ['ACTIVE', 'ENROLLED', 'IN_PROGRESS'].includes(c.status) && c.progressPercentage < 100,
      ),
    [allEnrollments],
  );
  const enrolledCoursesCount = inProgressCourses.length;
  const issuedCertificatesCount = useMemo(
    () =>
      (dashboard.certificates ?? []).filter((c) => c.status === 'ISSUED').length ||
      dashboard.statistics.certificates ||
      0,
    [dashboard.certificates, dashboard.statistics.certificates],
  );

  const profileCompletion = useMemo(
    () => computeAcademicProfileCompletion(academicProfile),
    [academicProfile],
  );

  const priorityResult = useMemo(
    () =>
      computeSmartPriorityActions({
        trackers: applicationTrackers,
        serviceRequests,
        invoices,
        courses: dashboard.courseEnrollments,
        unreadMessagesCount,
        academicProfile,
      }),
    [
      applicationTrackers,
      serviceRequests,
      invoices,
      dashboard.courseEnrollments,
      unreadMessagesCount,
      academicProfile,
    ],
  );

  const upcomingDeadlines = useMemo(
    () =>
      computeUpcomingDeadlines({
        trackers: applicationTrackers,
        serviceRequests,
        invoices,
      }),
    [applicationTrackers, serviceRequests, invoices],
  );

  const onboardingDismissed = Boolean(dashboard.workspace.metadata?.onboardingDismissed);
  const showNewStudentOnboarding = useMemo(
    () =>
      isGenuinelyNewStudent({
        trackersCount: applicationTrackers.length,
        serviceRequestsCount: serviceRequests.length,
        coursesCount: dashboard.courseEnrollments.length,
        certificatesCount: issuedCertificatesCount,
        savedItemsCount: dashboard.savedItems.length,
        onboardingDismissed,
      }),
    [
      applicationTrackers.length,
      serviceRequests.length,
      dashboard.courseEnrollments.length,
      issuedCertificatesCount,
      dashboard.savedItems.length,
      onboardingDismissed,
    ],
  );

  const recentActivities = useMemo(() => {
    const merged = [...(dashboard.timeline ?? []), ...(dashboard.recentActivity ?? [])];
    const seenIds = new Set<string>();
    const seenSemantic = new Set<string>();
    const unique: Array<{ id: string; title: string; occurredAt: string; entityType?: string }> = [];
    for (const item of merged) {
      const normalizedTitle = item.title.trim().replace(/\s+/g, ' ').toLowerCase();
      const entityKey = `${item.entityType || ''}|${item.entityId || ''}|${normalizedTitle}`;
      if (seenIds.has(item.id) || seenSemantic.has(entityKey)) continue;
      seenIds.add(item.id);
      seenSemantic.add(entityKey);
      unique.push({
        id: item.id,
        title: item.title,
        occurredAt: item.occurredAt,
        entityType: item.entityType ?? undefined,
      });
    }
    return unique.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [dashboard.timeline, dashboard.recentActivity]);

  const matchedOpportunities = useMemo(() => {
    const now = Date.now();
    return candidateScholarships
      .map((s) => {
        const deadlineRaw =
          (s as { applicationDeadline?: string | null; deadlineAt?: string | null }).applicationDeadline ??
          (s as { deadlineAt?: string | null }).deadlineAt ??
          null;
        const closedByStatus = Boolean(
          s.applicationStatusLabel && /مغلق|منتهي|closed/i.test(s.applicationStatusLabel),
        );
        const closed =
          closedByStatus || Boolean(deadlineRaw && new Date(deadlineRaw).getTime() < now);
        const degreeLevels = (s.degreeTargets ?? [])
          .map((d) => d.degreeLevel?.nameAr || d.sourceLabel || '')
          .filter(Boolean);
        const eligibleNationalities = (s.eligibilityItems ?? [])
          .filter((e) => /NAT|COUNTR/i.test(e.itemTypeCode))
          .map((e) => e.countryLabel || e.valueText || '')
          .filter(Boolean);
        const gpaItem = (s.eligibilityItems ?? []).find((e) => /GPA|GRADE/i.test(e.itemTypeCode));
        const minGpaRaw = gpaItem?.minimumValue ? Number(gpaItem.minimumValue) : null;
        const minGpaPercent =
          minGpaRaw && Number.isFinite(minGpaRaw)
            ? minGpaRaw <= 4
              ? Math.round((minGpaRaw / 4) * 100)
              : minGpaRaw <= 5
                ? Math.round((minGpaRaw / 5) * 100)
                : Math.round(minGpaRaw)
            : null;
        const langItem = (s.eligibilityItems ?? []).find((e) => /LANG|IELTS|TOEFL/i.test(e.itemTypeCode));
        const evalResult = evaluateScholarshipMatch(
          {
            id: s.publicId || s.slug,
            title: s.displayName || s.canonicalName,
            country: s.studyCountryLabel || s.countrySourceLabel || null,
            degreeLevels: degreeLevels.length > 0 ? degreeLevels : undefined,
            fundingType: s.isFullyFunded ? 'تمويل كامل' : (s.fundingTypeCode || 'تمويل جزئي'),
            eligibleNationalities: eligibleNationalities.length > 0 ? eligibleNationalities : undefined,
            minGpaPercent,
            languageRequired: langItem?.valueText || null,
            deadlineAt: deadlineRaw,
            isClosed: closed,
          },
          academicProfile,
        );
        return {
          scholarship: s,
          countrySummary: s.studyCountryLabel || s.countrySourceLabel || 'دولي',
          degreeSummary: degreeLevels[0] || 'متعدد الدرجات',
          fundingSummary: formatArabicFundingSummary(s.isFullyFunded, s.fundingTypeCode),
          evaluation: evalResult,
        };
      })
      .filter((row) => row.evaluation.eligibility !== 'INELIGIBLE')
      .sort((a, b) => (b.evaluation.fitScore ?? -1) - (a.evaluation.fitScore ?? -1))
      .slice(0, 3);
  }, [candidateScholarships, academicProfile]);

  const hasDataFailure = sectionFailures.length > 0 || dashboard.partialFailures.length > 0;
  const trackersFailed = sectionFailures.some((f) => /tracker|تقديم|application/i.test(f));
  const servicesFailed = sectionFailures.some((f) => /service|خدم/i.test(f));
  const coursesFailed =
    sectionFailures.some((f) => /course|دور|تعلم/i.test(f)) ||
    dashboard.partialFailures.some((f) => /course|learning/i.test(f));
  const certsFailed =
    sectionFailures.some((f) => /cert|شهاد/i.test(f)) ||
    dashboard.partialFailures.some((f) => /cert/i.test(f));

  // Card 1 KPI Tiles: compact solid Petrol icons, "خدمات نشطة"
  const overviewKpis: Array<{
    id: string;
    label: string;
    value: string | number;
    failed: boolean;
    icon: typeof Compass;
    tab: StudentWorkspaceTab;
  }> = [
    {
      id: 'active-trackers',
      label: 'تقديمات نشطة',
      value: trackersFailed ? '—' : activeTrackers.length,
      failed: trackersFailed,
      icon: Compass,
      tab: 'OPPORTUNITIES',
    },
    {
      id: 'active-services',
      label: 'خدمات نشطة',
      value: servicesFailed ? '—' : activeServices.length,
      failed: servicesFailed,
      icon: BriefcaseBusiness,
      tab: 'SERVICES',
    },
    {
      id: 'active-courses',
      label: 'دورات جارية',
      value: coursesFailed ? '—' : enrolledCoursesCount,
      failed: coursesFailed,
      icon: BookOpen,
      tab: 'LEARNING',
    },
    {
      id: 'issued-certificates',
      label: 'شهادات صادرة',
      value: certsFailed ? '—' : issuedCertificatesCount,
      failed: certsFailed,
      icon: Award,
      tab: 'LEARNING',
    },
  ];

  const handleActionClick = (action: NonNullable<typeof priorityResult.primary>) => {
    if (action.targetTab === 'SERVICES' && action.targetEntityId && !action.id.startsWith('invoice-')) {
      onOpenServiceRequest(action.targetEntityId);
      return;
    }
    onNavigateTab(action.targetTab);
  };

  const visibleSecondaryActions = showAllActions
    ? priorityResult.actions.slice(1)
    : priorityResult.actions.slice(1, 3);

  const renderActionRowIcon = (actionId: string) => {
    if (actionId.startsWith('invoice-') || actionId.includes('quote')) {
      return <Receipt className="h-3 w-3 text-white" aria-hidden="true" />;
    }
    if (actionId.startsWith('messages')) {
      return <MessageSquare className="h-3 w-3 text-white" aria-hidden="true" />;
    }
    if (actionId.includes('doc') || actionId.startsWith('tracker-')) {
      return <FileUp className="h-3 w-3 text-white" aria-hidden="true" />;
    }
    if (actionId.includes('profile')) {
      return <GraduationCap className="h-3 w-3 text-white" aria-hidden="true" />;
    }
    return <FileCheck2 className="h-3 w-3 text-white" aria-hidden="true" />;
  };

  const coursesForCard = inProgressCourses.length > 0 ? inProgressCourses : allEnrollments;

  return (
    <div dir="rtl" className="mn-student-summary-v9 mt-0 space-y-2.5 sm:space-y-3 font-['Cairo',sans-serif] text-right">
      {/* V8.0 New Student Onboarding Card (Only when genuinely new across all domains) */}
      {showNewStudentOnboarding && (
        <section
          aria-label="تهيئة الطالب الجديد"
          className="rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] p-3.5 space-y-2.5 shadow-2xs"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span className={PETROL_ICON_BADGE}>
                <Sparkles className="h-3 w-3 text-white" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#142B5F] dark:text-white">
                  أهلاً بك{studentDisplayName ? `، ${studentDisplayName}` : ''} في حسابك بمنارتك
                </h2>
                <p className="mt-0.5 text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                  خطوات اختيارية سريعة لتفعيل تجربتك الأكاديمية دون أي إلزام أو رسوم:
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onDismissOnboarding()}
              aria-label="تجاوز التهيئة"
              title="تجاوز وإخفاء التهيئة"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold text-[#5C707C] hover:text-[#142B5F] cursor-pointer"
            >
              <span>تجاوز</span>
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {[
              { label: 'إنشاء الحساب', done: true, onClick: undefined },
              {
                label: 'أساسيات ملفي الأكاديمي',
                done: profileCompletion.filledCount >= 3,
                onClick: () => onNavigateTab('OPPORTUNITIES'),
              },
              {
                label: 'استكشاف المنح',
                done: applicationTrackers.length > 0,
                onClick: () => onNavigateTab('OPPORTUNITIES'),
              },
              {
                label: 'حفظ أول فرصة',
                done: dashboard.savedItems.length > 0,
                onClick: () => onNavigateTab('VAULT'),
              },
            ].map((step) => (
              <button
                key={step.label}
                type="button"
                disabled={!step.onClick}
                onClick={step.onClick}
                className={`rounded-xl border px-2.5 py-2 text-right flex items-center gap-1.5 text-[10.5px] font-bold transition-colors ${
                  step.done
                    ? 'border-[#0E7C86]/35 bg-[#0E7C86]/10 text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'border-[#142B5F]/12 bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer'
                }`}
              >
                <CheckCircle2
                  className={`h-3.5 w-3.5 shrink-0 ${step.done ? 'text-[#0E7C86]' : 'text-[#5C707C]/45'}`}
                />
                <span className="truncate">{step.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {onboardingDismissed &&
        onRestoreOnboarding &&
        applicationTrackers.length === 0 &&
        serviceRequests.length === 0 &&
        dashboard.courseEnrollments.length === 0 && (
          <div className={`flex items-center justify-between gap-2 ${OFFICIAL_INNER_BOX} px-3 py-2 text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]`}>
            <span>تم إخفاء دليل البداية السريعة.</span>
            <button
              type="button"
              onClick={() => void onRestoreOnboarding()}
              className="font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
            >
              إظهار دليل البداية
            </button>
          </div>
        )}

      {/* CARD 1: نظرة عامة — Signature U-Cap Top-to-Sides Line Matching All Primary Sections */}
      <WorkspaceTabCanopy
        title="نظرة عامة"
        icon={LayoutDashboard}
        actions={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSearch}
              className="inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 py-1 text-[10.5px] font-bold text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer"
            >
              <Search className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
              <span>بحث</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('MESSAGES')}
              className="inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 py-1 text-[10.5px] font-bold text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer"
            >
              <MessageSquare className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
              <span>مراسلاتي</span>
            </button>
          </div>
        }
      >
        <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:gap-2">
          {overviewKpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <button
                key={kpi.id}
                type="button"
                onClick={() => onNavigateTab(kpi.tab)}
                className={`${OFFICIAL_INNER_BOX} hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 px-2.5 py-2 flex items-center justify-between gap-1.5 text-right transition-all cursor-pointer`}
              >
                <span className="flex items-center gap-1.5 min-w-0">
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#0E7C86] text-white">
                    <Icon className="h-2.5 w-2.5 text-white" aria-hidden="true" />
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                    {kpi.label}
                  </span>
                </span>
                <strong
                  title={kpi.failed ? 'تعذر تحميل هذا المصدر حالياً' : undefined}
                  className="shrink-0 text-[12px] sm:text-[13.5px] font-extrabold tabular-nums text-[#142B5F] dark:text-white"
                >
                  {kpi.value}
                </strong>
              </button>
            );
          })}
        </div>
      </WorkspaceTabCanopy>

      {/* CARD 2: يتطلب انتباهك — Compact, Low-Profile Official #F6F8FA Box */}
      <SummarySectionCard
        title="يتطلب انتباهك"
        icon={AlertTriangle}
        metaLabel={
          priorityResult.actions.length > 0
            ? formatArabicCount(priorityResult.actions.length, 'إجراء', 'إجراءات')
            : hasDataFailure
              ? 'بيانات غير مكتملة'
              : 'الوضع مستقر'
        }
      >
        {priorityResult.primary ? (
          <div className="space-y-1.5">
            <article className={`${OFFICIAL_INNER_BOX} px-3 py-2 space-y-1`}>
              <div className="flex items-center gap-2 min-w-0">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#0E7C86] text-white">
                  {renderActionRowIcon(priorityResult.primary.id)}
                </span>
                <h4 className="min-w-0 flex-1 text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-white leading-snug truncate">
                  {priorityResult.primary.title}
                </h4>
                {priorityResult.primary.level === 'DEVELOPMENT' && (
                  <span className="shrink-0 text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                    اختياري
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 pr-7">
                <p className="text-[10.5px] sm:text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-snug">
                  {priorityResult.primary.subtitle}
                </p>
                <button
                  type="button"
                  onClick={() => handleActionClick(priorityResult.primary!)}
                  className="shrink-0 inline-flex items-center gap-1 text-[10.5px] sm:text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:text-[#142B5F] cursor-pointer transition-colors"
                >
                  <span>{priorityResult.primary.ctaLabel}</span>
                  <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                </button>
              </div>
            </article>

            {visibleSecondaryActions.length > 0 && (
              <div className="space-y-1.5">
                {visibleSecondaryActions.map((act) => (
                  <div
                    key={act.id}
                    className={`${OFFICIAL_INNER_BOX} flex items-center justify-between gap-2.5 px-3 py-2.5`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className={PETROL_ICON_BADGE}>{renderActionRowIcon(act.id)}</span>
                      <div className="min-w-0">
                        <p className="text-[12px] font-bold text-[#142B5F] dark:text-white truncate">
                          {act.title}
                        </p>
                        <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] truncate">
                          {act.subtitle}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleActionClick(act)}
                      className="shrink-0 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
                    >
                      {act.ctaLabel}
                    </button>
                  </div>
                ))}
              </div>
            )}

            {priorityResult.actions.length > 3 && (
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAllActions((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
                >
                  <span>
                    {showAllActions
                      ? 'عرض أقل'
                      : `عرض جميع الإجراءات (+${priorityResult.actions.length - 3})`}
                  </span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 transition-transform ${showAllActions ? 'rotate-180' : ''}`}
                  />
                </button>
              </div>
            )}
          </div>
        ) : hasDataFailure ? (
          <p className={`${OFFICIAL_INNER_BOX} p-3 text-[11px] font-bold text-amber-900 dark:text-amber-200`}>
            تعذر تحميل بعض المصادر؛ لا يمكن التأكد من خلو حسابك من الإجراءات حتى اكتمال التحميل.
          </p>
        ) : (
          <div className={`${OFFICIAL_INNER_BOX} px-3 py-2.5 flex items-center gap-2.5`}>
            <span className={PETROL_ICON_BADGE}>
              <CheckCircle2 className="h-3 w-3 text-white" aria-hidden="true" />
            </span>
            <p className="text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
              لا توجد إجراءات مطلوبة منك حالياً — جميع ملفاتك وطلباتك في حالة مستقرة.
            </p>
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 3: مواعيدي القادمة — Official #F6F8FA Box + Solid Petrol Icons */}
      <SummarySectionCard
        title="مواعيدي القادمة"
        icon={CalendarClock}
        metaLabel={
          upcomingDeadlines.length === 0
            ? '0 موعد مؤكد'
            : formatArabicCount(upcomingDeadlines.length, 'موعد', 'مواعيد')
        }
      >
        {upcomingDeadlines.length === 0 ? (
          <div className={`${OFFICIAL_INNER_BOX} px-3 py-2.5 flex items-center gap-2.5`}>
            <span className={PETROL_ICON_BADGE}>
              <Calendar className="h-3 w-3 text-white" aria-hidden="true" />
            </span>
            <span className="text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
              لا توجد مواعيد قادمة حالياً.
            </span>
          </div>
        ) : (
          <div className="space-y-2">
            {(showAllDeadlines ? upcomingDeadlines : upcomingDeadlines.slice(0, 3)).map((dl) => {
              const { day, month } = splitArabicDayMonth(dl.dateIso);
              return (
                <button
                  key={dl.id}
                  type="button"
                  onClick={() =>
                    dl.targetTab === 'SERVICES' && dl.kind === 'SERVICE_DUE'
                      ? onOpenServiceRequest(dl.targetEntityId)
                      : onNavigateTab(dl.targetTab)
                  }
                  className={`w-full ${OFFICIAL_INNER_BOX} hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 flex items-center justify-between gap-2.5 px-3 py-2.5 text-right cursor-pointer transition-colors`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-11 shrink-0 rounded-lg bg-[#0E7C86] py-1.5 px-1 text-center text-white">
                      <strong className="block text-[13px] font-extrabold tabular-nums leading-none">
                        {day}
                      </strong>
                      <span className="block text-[9.5px] font-bold text-white/90 mt-0.5 truncate">
                        {month}
                      </span>
                    </span>
                    <div className="min-w-0">
                      <span className="block text-[12px] font-bold text-[#142B5F] dark:text-white truncate">
                        {dl.title}
                      </span>
                      <span className="block text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] mt-0.5">
                        {dl.kindLabel}
                        {dl.timezoneLabel ? ` · ${dl.timezoneLabel}` : ''}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums">
                    {dl.daysRemaining <= 0 ? 'اليوم' : `بعد ${dl.daysRemaining} يوم`}
                  </span>
                </button>
              );
            })}
            {upcomingDeadlines.length > 3 && (
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowAllDeadlines((v) => !v)}
                  className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
                >
                  <span>{showAllDeadlines ? 'عرض أقل' : 'عرض الكل'}</span>
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            )}
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 4: ملفي الأكاديمي — Understated Compact CTA + Solid Petrol Icon */}
      <SummarySectionCard
        title="ملفي الأكاديمي"
        icon={GraduationCap}
        metaLabel={
          <span className="text-[13.5px] sm:text-[14.5px] font-extrabold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums">
            {profileCompletion.percentage}%
          </span>
        }
      >
        <div className="space-y-2.5">
          <progress
            dir="rtl"
            value={profileCompletion.percentage}
            max={100}
            aria-label={`اكتمال ملفي الأكاديمي ${profileCompletion.percentage}%`}
            className="mn-workspace-progress mn-workspace-progress--frost"
          />

          <p className="text-[11px] sm:text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            {profileCompletion.filledCount} من {profileCompletion.totalCount} بيانات أساسية مكتملة
          </p>

          <div className={`${OFFICIAL_INNER_BOX} px-3 py-2.5 flex items-center justify-between gap-2.5`}>
            <div className="flex items-center gap-2 min-w-0">
              <span className={PETROL_ICON_BADGE}>
                {profileCompletion.missingKeyFields[0] ? (
                  <Globe className="h-3 w-3 text-white" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="h-3 w-3 text-white" aria-hidden="true" />
                )}
              </span>
              <div className="min-w-0">
                {profileCompletion.missingKeyFields[0] ? (
                  <>
                    <span className="block text-[10.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                      الحقل المقترح استكماله
                    </span>
                    <span className="block text-[12px] font-bold text-[#142B5F] dark:text-white truncate">
                      {profileCompletion.missingKeyFields[0].label}
                    </span>
                  </>
                ) : (
                  <span className="block text-[11.5px] font-bold text-[#142B5F] dark:text-white">
                    ملفك الأكاديمي مكتمل ويغذي مطابقة الفرص
                  </span>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('OPPORTUNITIES')}
              className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/35 bg-white dark:bg-[#10264A] hover:bg-[#0E7C86] text-[#0E7C86] dark:text-[#38C6D4] hover:text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors"
            >
              <span>{profileCompletion.percentage < 100 ? 'استكمال الملف' : 'عرض الملف'}</span>
              <ArrowLeft className="h-3 w-3" aria-hidden="true" />
            </button>
          </div>
        </div>
      </SummarySectionCard>

      {/* CARD 5: تقديماتي */}
      <SummarySectionCard
        title="تقديماتي"
        icon={Compass}
        metaLabel={
          activeTrackers.length === 0
            ? '0 نشط'
            : formatArabicCount(activeTrackers.length, 'تقديم', 'تقديمات')
        }
      >
        {activeTrackers.length === 0 ? (
          <div className="space-y-2.5">
            <div className={`${OFFICIAL_INNER_BOX} px-3 py-2.5 flex items-center gap-2.5`}>
              <span className={PETROL_ICON_BADGE}>
                <Compass className="h-3 w-3 text-white" aria-hidden="true" />
              </span>
              <p className="text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                لا توجد تقديمات نشطة حالياً.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onNavigateTab('OPPORTUNITIES')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
              >
                <span>عرض الكل</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {activeTrackers.slice(0, 3).map((tracker) => {
              const stageMeta = TRACKER_STAGE_LABEL_AR[tracker.stage] ?? {
                badge: tracker.stage,
                hint: 'ملف تقديم نشط',
              };
              const totalTasks = tracker.checklist?.length ?? 0;
              const doneTasks = (tracker.checklist ?? []).filter((c) => c.completed).length;
              const subtitle =
                totalTasks > 0
                  ? `${stageMeta.hint} (${doneTasks}/${totalTasks})`
                  : stageMeta.hint;
              return (
                <button
                  key={tracker.id}
                  type="button"
                  onClick={() => onNavigateTab('OPPORTUNITIES')}
                  className={`w-full ${OFFICIAL_INNER_BOX} hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 flex items-center justify-between gap-2.5 px-3 py-2.5 text-right cursor-pointer transition-colors`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={PETROL_ICON_BADGE}>
                      {tracker.stage === 'SUBMITTED' || tracker.stage === 'ACCEPTED' ? (
                        <GraduationCap className="h-3 w-3 text-white" aria-hidden="true" />
                      ) : (
                        <FileText className="h-3 w-3 text-white" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold text-[#142B5F] dark:text-white truncate">
                        {tracker.owner?.displayName || 'ملف تقديم منحة'}
                      </p>
                      <span className="block text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] truncate">
                        {subtitle}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                    {stageMeta.badge}
                  </span>
                </button>
              );
            })}
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => onNavigateTab('OPPORTUNITIES')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
              >
                <span>جميع تقديماتي</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 6: خدماتي */}
      <SummarySectionCard
        title="خدماتي"
        icon={BriefcaseBusiness}
        metaLabel={
          displayedServices.length === 0
            ? '0 جارٍ'
            : formatArabicCount(activeServices.length || displayedServices.length, 'طلب', 'طلبات')
        }
      >
        {displayedServices.length === 0 ? (
          <div className="space-y-2.5">
            <div className={`${OFFICIAL_INNER_BOX} px-3 py-2.5 flex items-center gap-2.5`}>
              <span className={PETROL_ICON_BADGE}>
                <BriefcaseBusiness className="h-3 w-3 text-white" aria-hidden="true" />
              </span>
              <p className="text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                لا توجد طلبات خدمات جارية.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onNavigateTab('SERVICES')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
              >
                <span>جميع طلباتي</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            {displayedServices.map((req) => {
              const isDeliverableReady =
                req.status === 'READY_FOR_DELIVERY' || req.status === 'COMPLETED';
              const subtitle = isDeliverableReady
                ? 'المخرج جاهز للاستلام'
                : `طلب رقم ${req.publicId}`;
              return (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => onOpenServiceRequest(req.id)}
                  className={`w-full ${OFFICIAL_INNER_BOX} hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 flex items-center justify-between gap-2.5 px-3 py-2.5 text-right cursor-pointer transition-colors`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={PETROL_ICON_BADGE}>
                      {isDeliverableReady ? (
                        <FileCheck2 className="h-3 w-3 text-white" aria-hidden="true" />
                      ) : (
                        <BriefcaseBusiness className="h-3 w-3 text-white" aria-hidden="true" />
                      )}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[12px] font-bold text-[#142B5F] dark:text-white truncate">
                        {typeof req.requestParameters?.serviceTitle === 'string'
                          ? req.requestParameters.serviceTitle
                          : `طلب خدمة #${req.publicId}`}
                      </p>
                      <span className="block text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] truncate">
                        {subtitle}
                      </span>
                    </div>
                  </div>
                  <span className="shrink-0 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                    {SERVICE_STATUS_LABEL_AR[req.status] || req.status}
                  </span>
                </button>
              );
            })}
            <div className="pt-1 flex justify-end">
              <button
                type="button"
                onClick={() => onNavigateTab('SERVICES')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
              >
                <span>جميع طلباتي</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 7: تعلمي */}
      <SummarySectionCard
        title="تعلمي"
        icon={BookOpen}
        metaLabel={formatArabicCount(allEnrollments.length, 'دورة', 'دورات')}
      >
        {coursesForCard.length === 0 ? (
          <div className="space-y-2.5">
            <div className={`${OFFICIAL_INNER_BOX} px-3 py-2.5 flex items-center gap-2.5`}>
              <span className={PETROL_ICON_BADGE}>
                <BookOpen className="h-3 w-3 text-white" aria-hidden="true" />
              </span>
              <p className="text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                لا توجد دورات مسجلة حالياً.
              </p>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => onNavigateTab('LEARNING')}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
              >
                <span>تصفح الدورات</span>
                <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
              <span className="grid h-4.5 w-4.5 place-items-center rounded-md bg-[#0E7C86] text-white">
                <Play className="h-2.5 w-2.5 fill-current" aria-hidden="true" />
              </span>
              <span>متابعة التعلم</span>
            </div>

            <div className="space-y-2">
              {coursesForCard.slice(0, 2).map((course) => {
                const pct = Math.min(100, Math.max(0, Math.round(course.progressPercentage)));
                return (
                  <div
                    key={course.enrollmentId || course.courseId}
                    className={`${OFFICIAL_INNER_BOX} p-3 space-y-2`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span className={PETROL_ICON_BADGE}>
                          <BookOpen className="h-3 w-3 text-white" aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <h4 className="text-[12px] font-bold text-[#142B5F] dark:text-white leading-snug line-clamp-2">
                            {course.courseName}
                          </h4>
                          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                            {pct >= 100 ? 'مكتملة' : `التقدم الحالي ${pct}%`}
                          </p>
                        </div>
                      </div>
                      <span className="shrink-0 text-[11.5px] font-extrabold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums">
                        {pct}%
                      </span>
                    </div>

                    <progress
                      dir="rtl"
                      value={pct}
                      max={100}
                      aria-label={`تقدم دورة ${course.courseName}`}
                      className="mn-workspace-progress"
                    />

                    <div className="flex justify-end">
                      <Link
                        to={`../student/courses/${encodeURIComponent(course.courseId)}`}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline"
                      >
                        <span>متابعة الدورة</span>
                        <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className={`${OFFICIAL_INNER_BOX} px-3 py-2 flex items-center justify-between gap-2`}>
              <span className="inline-flex items-center gap-2 text-[11px] font-bold text-[#142B5F] dark:text-white">
                <span className={PETROL_ICON_BADGE}>
                  <Award className="h-3 w-3 text-white" aria-hidden="true" />
                </span>
                <span>
                  {issuedCertificatesCount === 0
                    ? 'لا توجد شهادات مكتسبة بعد'
                    : issuedCertificatesCount === 1
                      ? 'شهادة واحدة مكتسبة'
                      : issuedCertificatesCount === 2
                        ? 'شهادتان مكتسبتان'
                        : `${issuedCertificatesCount} شهادات مكتسبة`}
                </span>
              </span>
              <button
                type="button"
                onClick={() => onNavigateTab('LEARNING')}
                className="shrink-0 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
              >
                عرض الشهادات
              </button>
            </div>
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 8: فرص مناسبة لك — White Opportunity Card + Official #F6F8FA Boxes for Country, Degree, Funding & View Details */}
      <SummarySectionCard
        title="فرص مناسبة لك"
        icon={Target}
        metaLabel={
          matchedOpportunities.length > 0
            ? formatArabicCount(matchedOpportunities.length, 'فرصة', 'فرص')
            : 'محرك المطابقة'
        }
      >
        {matchesLoading ? (
          <div className={`${OFFICIAL_INNER_BOX} px-3 py-2.5 flex items-center gap-2.5`}>
            <span className={PETROL_ICON_BADGE}>
              <Target className="h-3 w-3 text-white" aria-hidden="true" />
            </span>
            <p className="text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
              جارٍ تقييم ملاءمة المنح والفرص لملفك الأكاديمي...
            </p>
          </div>
        ) : matchedOpportunities.length === 0 ? (
          <div className={`${OFFICIAL_INNER_BOX} p-3 flex items-center justify-between gap-2.5`}>
            <div className="flex items-center gap-2.5 min-w-0">
              <span className={PETROL_ICON_BADGE}>
                <Target className="h-3 w-3 text-white" aria-hidden="true" />
              </span>
              <p className="text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                أكمل بياناتك الأساسية لعرض فرص ومنح مطابقة لملفك.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('OPPORTUNITIES')}
              className="shrink-0 rounded-lg border border-[#0E7C86]/35 bg-white dark:bg-[#10264A] hover:bg-[#0E7C86] text-[#0E7C86] dark:text-[#38C6D4] hover:text-white px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors"
            >
              استكشاف
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {matchedOpportunities.map(
              ({ scholarship, countrySummary, degreeSummary, fundingSummary, evaluation }) => (
                <article
                  key={scholarship.publicId || scholarship.slug}
                  className="rounded-xl bg-white dark:bg-[#0E2244] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 p-2.5 sm:p-3 space-y-2 shadow-[0_1px_5px_rgba(20,43,95,0.045)] overflow-hidden"
                >
                  {/* Row 1: Solid Petrol icon + Clean Title + Compact Match Pill */}
                  <div className="flex items-start justify-between gap-2 min-w-0">
                    <div className="flex items-start gap-2 min-w-0 flex-1">
                      <span className="mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-md bg-[#0E7C86] text-white">
                        <Globe className="h-2.5 w-2.5 text-white" aria-hidden="true" />
                      </span>
                      <Link
                        to={`/scholarships/${encodeURIComponent(scholarship.slug || scholarship.publicId)}`}
                        className="min-w-0 flex-1 text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-white hover:text-[#0E7C86] leading-snug line-clamp-2 break-words"
                      >
                        {scholarship.displayName || scholarship.canonicalName}
                      </Link>
                    </div>
                    <span className="shrink-0 rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/80 border border-[#0E7C86]/25 px-2 py-0.5 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums whitespace-nowrap">
                      {evaluation.fitScore !== null
                        ? `مطابقة ${evaluation.fitScore}%`
                        : evaluation.eligibilityLabel}
                    </span>
                  </div>

                  {/* Row 2: Distributed Official #F6F8FA Mini-Boxes (الدولة · الدرجة · التمويل) */}
                  <div className="grid grid-cols-3 gap-1.5">
                    <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/80 border border-[#142B5F]/10 dark:border-[#7EAEE5]/20 px-2 py-1.5 text-center min-w-0">
                      <span className="block text-[9px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                        الدولة
                      </span>
                      <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white truncate">
                        {countrySummary}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/80 border border-[#142B5F]/10 dark:border-[#7EAEE5]/20 px-2 py-1.5 text-center min-w-0">
                      <span className="block text-[9px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                        الدرجة
                      </span>
                      <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white truncate">
                        {degreeSummary}
                      </span>
                    </div>
                    <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/80 border border-[#142B5F]/10 dark:border-[#7EAEE5]/20 px-2 py-1.5 text-center min-w-0">
                      <span className="block text-[9px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                        التمويل
                      </span>
                      <span className="block text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] truncate">
                        {fundingSummary}
                      </span>
                    </div>
                  </div>

                  {/* Row 3: Official #F6F8FA Details Action Box (no target-degree clutter) */}
                  <div className="flex items-center justify-end">
                    <Link
                      to={`/scholarships/${encodeURIComponent(scholarship.slug || scholarship.publicId)}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/80 border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86] hover:bg-[#0E7C86] text-[#0E7C86] dark:text-[#38C6D4] hover:text-white px-3 py-1 text-[10.5px] font-bold transition-colors whitespace-nowrap"
                    >
                      <span>عرض التفاصيل</span>
                      <ArrowLeft className="h-3 w-3" aria-hidden="true" />
                    </Link>
                  </div>
                </article>
              ),
            )}
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 9: نشاطي الأخير — Official #F6F8FA Boxes + Light Double-Circle Bullet (No Icons) + Natural Font Size */}
      <SummarySectionCard
        title="نشاطي الأخير"
        icon={HistoryIcon}
        action={
          recentActivities.length > 4 ? (
            <button
              type="button"
              onClick={() => setShowAllActivities((v) => !v)}
              className="text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
            >
              {showAllActivities ? 'عرض أقل' : 'عرض المزيد'}
            </button>
          ) : undefined
        }
      >
        {recentActivities.length === 0 ? (
          <div className={`${OFFICIAL_INNER_BOX} px-3 py-2 flex items-center gap-2.5`}>
            <span
              aria-hidden="true"
              className="inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#0E7C86]/65 dark:border-[#38C6D4]/75 bg-[#0E7C86]/10 dark:bg-[#38C6D4]/15"
            >
              <span className="h-1 w-1 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
            </span>
            <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
              ستظهر هنا أحدث نشاطاتك وتحديثات ملفك وطلباتك.
            </p>
          </div>
        ) : (
          <ul className="space-y-1.5">
            {(showAllActivities ? recentActivities : recentActivities.slice(0, 4)).map((act) => (
              <li
                key={act.id}
                className={`${OFFICIAL_INNER_BOX} flex items-center justify-between gap-2.5 px-3 py-2`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <span
                    aria-hidden="true"
                    className="inline-flex h-3 w-3 shrink-0 items-center justify-center rounded-full border-[1.5px] border-[#0E7C86]/65 dark:border-[#38C6D4]/75 bg-[#0E7C86]/10 dark:bg-[#38C6D4]/15"
                  >
                    <span className="h-1 w-1 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
                  </span>
                  <span className="text-[11px] font-semibold text-[#142B5F] dark:text-[#F1F5F9] leading-snug line-clamp-2">
                    {act.title}
                  </span>
                </span>
                <time className="shrink-0 text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7] tabular-nums whitespace-nowrap">
                  {formatArabicRelativeTime(act.occurredAt)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </SummarySectionCard>
    </div>
  );
}
