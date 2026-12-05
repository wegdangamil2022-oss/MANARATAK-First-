import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  BookOpen,
  BriefcaseBusiness,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock3,
  Compass,
  GraduationCap,
  History as HistoryIcon,
  LayoutDashboard,
  MessageSquare,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  StudentApplicationTrackerDto,
  StudentDashboardSummaryDto,
  StudentFinanceInvoiceDto,
  StudentServiceRequestDto,
} from '../../api/client';
import {
  computeAcademicProfileCompletion,
  computeSmartPriorityActions,
  computeUpcomingDeadlines,
  isGenuinelyNewStudent,
} from './studentAccountBriefLogic';
import {
  GoalMatchedSection,
  SummarySectionCard,
  type AcademicProfileDraft,
} from './StudentExpandedSections';
import type { StudentWorkspaceTab } from './StudentWorkspaceShell';

const SERVICE_STATUS_LABEL_AR: Record<string, string> = {
  REQUESTED: 'تم الاستلام',
  UNDER_REVIEW: 'قيد المراجعة',
  AWAITING_INFO: 'بانتظار استكمال بياناتك',
  WAITING_STUDENT: 'بانتظار إجراء منك',
  QUOTED: 'عرض سعر جاهز',
  AWAITING_PAYMENT: 'بانتظار الدفع',
  IN_PROGRESS: 'قيد التنفيذ لدى منارتك',
  READY_FOR_DELIVERY: 'مخرج جاهز للاستلام',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغى',
};

/**
 * V9.0 Part 8 — «ملخصي» Smart Follow-Up Hub (8th & LAST Tab).
 * Implements all 9 dynamic cards + V8.0 onboarding card while strictly preserving
 * Manaratak's visual identity (Royal Navy #142B5F, solid Petrol #0E7C86 KPI icons, Cairo 11px mobile).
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
}) {
  const [showAllActions, setShowAllActions] = useState(false);
  const [showAllDeadlines, setShowAllDeadlines] = useState(false);
  const [showAllActivities, setShowAllActivities] = useState(false);

  const activeTrackers = useMemo(
    () => applicationTrackers.filter((t) => t.status === 'ACTIVE'),
    [applicationTrackers],
  );
  const activeServices = useMemo(
    () => serviceRequests.filter((r) => !['COMPLETED', 'CANCELLED'].includes(r.status)),
    [serviceRequests],
  );
  const inProgressCourses = useMemo(
    () =>
      (dashboard.courseEnrollments ?? []).filter(
        (c) => ['ACTIVE', 'ENROLLED', 'IN_PROGRESS'].includes(c.status) && c.progressPercentage < 100,
      ),
    [dashboard.courseEnrollments],
  );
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

  // Deduplicated activity stream (timeline + recentActivity without duplicating same event)
  const recentActivities = useMemo(() => {
    const merged = [...(dashboard.timeline ?? []), ...(dashboard.recentActivity ?? [])];
    const seen = new Set<string>();
    const unique: Array<{ id: string; title: string; occurredAt: string }> = [];
    for (const item of merged) {
      const key = `${item.id}|${item.title.trim()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      unique.push({ id: item.id, title: item.title, occurredAt: item.occurredAt });
    }
    return unique.sort((a, b) => b.occurredAt.localeCompare(a.occurredAt));
  }, [dashboard.timeline, dashboard.recentActivity]);

  const hasDataFailure = sectionFailures.length > 0 || dashboard.partialFailures.length > 0;
  const resumableCourse = inProgressCourses[0] ?? null;

  // Card 1 KPI Tiles (exact Manaratak solid Petrol icons & 11px mobile typography!)
  const overviewKpis: Array<{
    id: string;
    label: string;
    value: number;
    icon: typeof Compass;
    tab: StudentWorkspaceTab;
  }> = [
    {
      id: 'active-trackers',
      label: 'تقديمات نشطة',
      value: activeTrackers.length,
      icon: Compass,
      tab: 'OPPORTUNITIES',
    },
    {
      id: 'active-services',
      label: 'طلبات خدمات نشطة',
      value: activeServices.length,
      icon: BriefcaseBusiness,
      tab: 'SERVICES',
    },
    {
      id: 'active-courses',
      label: 'دورات جارية',
      value: inProgressCourses.length,
      icon: BookOpen,
      tab: 'LEARNING',
    },
    {
      id: 'issued-certificates',
      label: 'شهادات صادرة',
      value: issuedCertificatesCount,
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

  return (
    <div className="mn-student-summary-v9 mt-0 space-y-2.5 sm:space-y-3.5 font-['Cairo',sans-serif]">
      {/* V8.0 New Student Onboarding Card (Only when genuinely new across all domains) */}
      {showNewStudentOnboarding && (
        <section
          aria-label="تهيئة الطالب الجديد"
          className="rounded-2xl border border-[#DFC276]/55 bg-[#FCFAF3] dark:bg-[#10264A] dark:border-[#DFC276]/35 p-3.5 space-y-2.5 shadow-2xs"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-start gap-2.5">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#0E7C86] text-white">
                <Sparkles className="h-4 w-4 text-white" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#142B5F] dark:text-white">
                  أهلاً بك{studentDisplayName ? `، ${studentDisplayName}` : ''} في حسابك بمنارتك
                </h2>
                <p className="mt-0.5 text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                  خطوات اختيارية سريعة لتفعيل تجربتك الأكاديمية دون أي إلزام أو رسوم:
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void onDismissOnboarding()}
              aria-label="تجاوز التهيئة"
              title="تجاوز وإخفاء التهيئة"
              className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold text-[#5C707C] hover:text-[#142B5F] cursor-pointer"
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
                className={`rounded-xl border px-2.5 py-2 text-right flex items-center gap-1.5 text-[10px] font-bold transition-colors ${
                  step.done
                    ? 'border-[#0E7C86]/35 bg-[#0E7C86]/10 text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'border-[#142B5F]/12 bg-white dark:bg-[#0B1529] text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer'
                }`}
              >
                <CheckCircle2 className={`h-3.5 w-3.5 shrink-0 ${step.done ? 'text-[#0E7C86]' : 'text-[#5C707C]/45'}`} />
                <span className="truncate">{step.label}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* CARD 1: نظرة عامة (4 Solid-Petrol KPI Tiles) */}
      <SummarySectionCard
        title="نظرة عامة"
        icon={LayoutDashboard}
        metaLabel="متابعة حسابك الآن"
        action={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSearch}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer"
            >
              <Search className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
              <span>بحث</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('MESSAGES')}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer"
            >
              <MessageSquare className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
              <span>مراسلاتي</span>
            </button>
          </div>
        }
      >
        <div className="grid grid-cols-2 gap-2">
          {overviewKpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <button
                key={kpi.id}
                type="button"
                onClick={() => onNavigateTab(kpi.tab)}
                className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 px-2.5 py-2.5 flex items-center justify-between gap-2 text-right transition-all cursor-pointer"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
                    <Icon className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  </span>
                  <span className="text-[11px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                    {kpi.label}
                  </span>
                </span>
                <strong className="shrink-0 text-[13px] sm:text-[15px] font-extrabold tabular-nums text-[#142B5F] dark:text-white">
                  {kpi.value}
                </strong>
              </button>
            );
          })}
        </div>
      </SummarySectionCard>

      {/* CARD 2: يتطلب انتباهك (V9.0 Smart Priority Engine) */}
      <SummarySectionCard
        title="يتطلب انتباهك"
        icon={AlertTriangle}
        metaLabel={
          priorityResult.actions.length > 0
            ? `${priorityResult.actions.length} إجراء`
            : hasDataFailure
              ? 'بيانات غير مكتملة'
              : 'الوضع مستقر'
        }
      >
        {priorityResult.primary ? (
          <div className="space-y-2">
            {/* Primary Top Priority Action */}
            <article className="relative overflow-hidden rounded-xl border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/80 pr-3.5 pl-3 py-3 space-y-2">
              <span aria-hidden="true" className="mn-summary-start-bar" />
              <div className="flex flex-wrap items-center justify-between gap-1.5 text-[9.5px] font-bold">
                <span
                  className={`rounded-full px-2 py-0.5 ${
                    priorityResult.primary.level === 'URGENT'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-200'
                      : priorityResult.primary.level === 'ACTION_REQUIRED'
                        ? 'bg-[#142B5F] text-white'
                        : 'bg-[#0E7C86]/15 text-[#0E7C86] dark:text-[#38C6D4]'
                  }`}
                >
                  {priorityResult.primary.levelLabel} · {priorityResult.primary.sourceLabel}
                </span>
                <span className="text-[#5C707C] dark:text-[#9BB4C7] tabular-nums">
                  {priorityResult.primary.dateLabel}
                </span>
              </div>

              <div>
                <h4 className="text-[12px] sm:text-[13px] font-bold text-[#142B5F] dark:text-white leading-snug">
                  {priorityResult.primary.title}
                </h4>
                <p className="mt-0.5 text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                  {priorityResult.primary.subtitle} — {priorityResult.primary.reason}
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleActionClick(priorityResult.primary!)}
                  className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg bg-[#142B5F] hover:bg-[#0E7C86] px-3.5 text-[10.5px] font-bold text-white cursor-pointer transition-colors"
                >
                  <span>{priorityResult.primary.ctaLabel}</span>
                  <ArrowLeft className="h-3 w-3 text-white" aria-hidden="true" />
                </button>

                {priorityResult.actions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setShowAllActions((v) => !v)}
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
                  >
                    <span>
                      {showAllActions
                        ? 'إخفاء بقية الإجراءات'
                        : `عرض جميع الإجراءات (+${priorityResult.actions.length - 1})`}
                    </span>
                    <ChevronDown
                      className={`h-3.5 w-3.5 transition-transform ${showAllActions ? 'rotate-180' : ''}`}
                    />
                  </button>
                )}
              </div>
            </article>

            {showAllActions && priorityResult.actions.length > 1 && (
              <div className="space-y-1.5">
                {priorityResult.actions.slice(1).map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-white dark:bg-[#10264A] px-3 py-2"
                  >
                    <div className="min-w-0">
                      <span className="text-[9px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                        {act.levelLabel} · {act.sourceLabel}
                      </span>
                      <p className="text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                        {act.title}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleActionClick(act)}
                      className="shrink-0 rounded-lg border border-[#0E7C86]/35 px-2.5 py-1 text-[10px] font-bold text-[#142B5F] dark:text-white hover:bg-[#0E7C86] hover:text-white cursor-pointer transition-colors"
                    >
                      {act.ctaLabel}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : hasDataFailure ? (
          <p className="rounded-xl border border-amber-300/60 bg-amber-50/70 dark:bg-amber-950/30 p-3 text-[11px] font-bold text-amber-900 dark:text-amber-200">
            تعذر تحميل بعض المصادر؛ لا يمكن التأكد من خلو حسابك من الإجراءات حتى اكتمال التحميل.
          </p>
        ) : (
          <div className="rounded-xl border border-[#0E7C86]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3.5 flex items-center gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-[#0E7C86] text-white">
              <CheckCircle2 className="h-4 w-4 text-white" aria-hidden="true" />
            </span>
            <div>
              <p className="text-[11.5px] font-bold text-[#142B5F] dark:text-white">
                لا توجد إجراءات مطلوبة منك حالياً
              </p>
              <p className="text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                جميع ملفاتك وطلباتك في حالة مستقرة. يمكنك استكشاف فرص جديدة أو متابعة تعلمك.
              </p>
            </div>
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 3: مواعيدي القادمة (Confirmed Deadlines Only — Replaces Settings Calendar) */}
      <SummarySectionCard
        title="مواعيدي القادمة"
        icon={CalendarClock}
        metaLabel={`${upcomingDeadlines.length} موعد مؤكد`}
        action={
          upcomingDeadlines.length > 3 ? (
            <button
              type="button"
              onClick={() => setShowAllDeadlines((v) => !v)}
              className="text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
            >
              {showAllDeadlines ? 'عرض أقل' : 'عرض الكل'}
            </button>
          ) : undefined
        }
      >
        {upcomingDeadlines.length === 0 ? (
          <p className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 text-center text-[10.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لا توجد مواعيد إغلاق أو خدمات مؤكدة مسجلة حالياً. تظهر هنا تلقائياً مواعيد المنح والخدمات عند إضافتها.
          </p>
        ) : (
          <div className="space-y-1.5">
            {(showAllDeadlines ? upcomingDeadlines : upcomingDeadlines.slice(0, 3)).map((dl) => (
              <button
                key={dl.id}
                type="button"
                onClick={() =>
                  dl.targetTab === 'SERVICES' && dl.kind === 'SERVICE_DUE'
                    ? onOpenServiceRequest(dl.targetEntityId)
                    : onNavigateTab(dl.targetTab)
                }
                className="w-full flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] px-3 py-2 text-right cursor-pointer transition-colors"
              >
                <div className="min-w-0">
                  <span className="block text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                    {dl.kindLabel}
                  </span>
                  <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                    {dl.title}
                  </span>
                </div>
                <span className="shrink-0 text-left">
                  <strong className="block text-[11px] font-extrabold text-[#142B5F] dark:text-white tabular-nums">
                    {dl.dateLabel}
                  </strong>
                  <span className="block text-[9px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] tabular-nums">
                    {dl.daysRemaining <= 0 ? 'اليوم' : `بعد ${dl.daysRemaining} يوم`}
                  </span>
                </span>
              </button>
            ))}
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 4: ملفي الأكاديمي */}
      <SummarySectionCard
        title="ملفي الأكاديمي"
        icon={GraduationCap}
        metaLabel={`اكتمال ${profileCompletion.percentage}%`}
        action={
          <button
            type="button"
            onClick={() => onNavigateTab('OPPORTUNITIES')}
            className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-2.5 text-[10px] font-bold text-white cursor-pointer"
          >
            <span>{profileCompletion.percentage < 100 ? 'استكمال الملف' : 'عرض الملف'}</span>
            <ChevronLeft className="h-3 w-3 text-white" aria-hidden="true" />
          </button>
        }
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
          <span className="font-bold text-[#142B5F] dark:text-white">
            {profileCompletion.filledCount} من {profileCompletion.totalCount} بيانات أساسية مكتملة
          </span>
          <span className="font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            {profileCompletion.missingKeyFields[0]
              ? `الحقل المقترح استكماله: ${profileCompletion.missingKeyFields[0].label}`
              : 'ملفك الأكاديمي مكتمل ويغذي مطابقة المنح والخدمات.'}
          </span>
        </div>
      </SummarySectionCard>

      {/* CARD 5: تقديماتي */}
      <SummarySectionCard
        title="تقديماتي"
        icon={Compass}
        metaLabel={`${activeTrackers.length} نشط`}
        action={
          <button
            type="button"
            onClick={() => onNavigateTab('OPPORTUNITIES')}
            className="text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
          >
            عرض الكل
          </button>
        }
      >
        {activeTrackers.length === 0 ? (
          <p className="text-[10.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لا توجد تقديمات نشطة حالياً. يمكنك فتح ملف تقديم لأي منحة من قسم «رحلتي الدراسية».
          </p>
        ) : (
          <div className="space-y-1.5">
            {activeTrackers.slice(0, 3).map((tracker) => {
              const totalTasks = tracker.checklist?.length ?? 0;
              const doneTasks = (tracker.checklist ?? []).filter((c) => c.completed).length;
              const pct = totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : null;
              return (
                <button
                  key={tracker.id}
                  type="button"
                  onClick={() => onNavigateTab('OPPORTUNITIES')}
                  className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 px-3 py-2 text-right cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                      {tracker.owner?.displayName || 'ملف تقديم منحة'}
                    </p>
                    <span className="text-[9.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                      المرحلة: {tracker.stage}
                      {pct !== null ? ` · جاهزية المهام ${pct}%` : ''}
                    </span>
                  </div>
                  <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-[#0E7C86]" />
                </button>
              );
            })}
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 6: خدماتي */}
      <SummarySectionCard
        title="خدماتي"
        icon={BriefcaseBusiness}
        metaLabel={`${activeServices.length} جارٍ`}
        action={
          <button
            type="button"
            onClick={() => onNavigateTab('SERVICES')}
            className="text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
          >
            جميع طلباتي
          </button>
        }
      >
        {activeServices.length === 0 ? (
          <p className="text-[10.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لا توجد طلبات خدمات جارية حالياً. يمكنك طلب أي خدمة من الكتالوج الموحد داخل «خدماتي».
          </p>
        ) : (
          <div className="space-y-1.5">
            {activeServices.slice(0, 3).map((req) => (
              <button
                key={req.id}
                type="button"
                onClick={() => onOpenServiceRequest(req.id)}
                className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 px-3 py-2 text-right cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                    {typeof req.requestParameters?.serviceTitle === 'string'
                      ? req.requestParameters.serviceTitle
                      : `طلب خدمة #${req.publicId}`}
                  </p>
                  <span className="text-[9.5px] font-semibold text-[#0E7C86] dark:text-[#38C6D4]">
                    #{req.publicId} · {SERVICE_STATUS_LABEL_AR[req.status] || req.status}
                  </span>
                </div>
                <ChevronLeft className="h-3.5 w-3.5 shrink-0 text-[#0E7C86]" />
              </button>
            ))}
          </div>
        )}
      </SummarySectionCard>

      {/* CARD 7: متابعة التعلم (Only shown when a resumable course exists!) */}
      {resumableCourse && (
        <SummarySectionCard
          title="متابعة التعلم"
          icon={BookOpen}
          metaLabel={`${Math.min(100, Math.max(0, resumableCourse.progressPercentage))}%`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3">
            <div className="min-w-0 flex-1">
              <h4 className="text-[11.5px] sm:text-[12.5px] font-bold text-[#142B5F] dark:text-white truncate">
                {resumableCourse.courseName}
              </h4>
              <progress
                dir="rtl"
                value={Math.min(100, Math.max(0, resumableCourse.progressPercentage))}
                max={100}
                aria-label={`تقدم دورة ${resumableCourse.courseName}`}
                className="mn-workspace-progress mt-2"
              />
            </div>
            <Link
              to={`../student/courses/${encodeURIComponent(resumableCourse.courseId)}`}
              className="mn-workspace-btn-sm shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-3 text-[10.5px] font-bold text-white"
            >
              <span>متابعة آخر درس</span>
              <ArrowLeft className="h-3 w-3 text-white" aria-hidden="true" />
            </Link>
          </div>
        </SummarySectionCard>
      )}

      {/* CARD 8: فرص مناسبة لك (V8.0 Explainable Match Preview) */}
      <GoalMatchedSection
        academicProfile={academicProfile}
        onNavigate={() => onNavigateTab('OPPORTUNITIES')}
      />

      {/* CARD 9: آخر النشاطات (Deduplicated Feed) */}
      <SummarySectionCard
        title="آخر النشاطات"
        icon={HistoryIcon}
        metaLabel={`${recentActivities.length} تحديث`}
        action={
          recentActivities.length > 4 ? (
            <button
              type="button"
              onClick={() => setShowAllActivities((v) => !v)}
              className="text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
            >
              {showAllActivities ? 'عرض أقل' : 'عرض المزيد'}
            </button>
          ) : undefined
        }
      >
        {recentActivities.length === 0 ? (
          <p className="text-[10.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            ستظهر هنا أحدث نشاطاتك وتحديثات ملفك وطلباتك.
          </p>
        ) : (
          <ul className="space-y-1.5">
            {(showAllActivities ? recentActivities : recentActivities.slice(0, 4)).map((act) => (
              <li
                key={act.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Clock3 className="h-3.5 w-3.5 shrink-0 text-[#0E7C86]" aria-hidden="true" />
                  <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                    {act.title}
                  </span>
                </span>
                <time className="shrink-0 text-[9.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] tabular-nums">
                  {new Date(act.occurredAt).toLocaleDateString('ar', {
                    day: 'numeric',
                    month: 'short',
                  })}
                </time>
              </li>
            ))}
          </ul>
        )}
      </SummarySectionCard>
    </div>
  );
}
