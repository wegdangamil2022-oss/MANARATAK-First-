import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowUpLeft,
  Award,
  BookOpen,
  BriefcaseBusiness,
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ClipboardList,
  Clock3,
  Compass,
  Download,
  ExternalLink,
  FileCheck2,
  FileText,
  Folder,
  Gem,
  GraduationCap,
  HelpCircle,
  Heart,
  Layers,
  ListChecks,
  LockKeyhole,
  MessageSquare,
  Plus,
  RefreshCw,
  Route,
  Scale,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Target,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import {
  ApiClient as LiveApiClient,
  type HydratedStudentSavedItemDto,
  type PublicCareerJobDto,
  type PublicCourseDto,
  type PublicInternationalTestDto,
  type PublicScholarshipDto,
  type StudentApplicationTrackerDto,
  type StudentDashboardSummaryDto,
  type StudentFinanceInvoiceDto,
  type StudentOwnedAssetDto,
  type StudentSavedItemDto,
  type StudentServiceRequestDto,
} from '../../api/client';
import { useTranslation } from '../../i18n/I18nProvider';
import { StudentDocumentUpload } from './StudentDocumentUpload';
import { isLiveStudentAccountEnabled } from '../../config/studentAccountMode';
import { PreviewStudentApiClient } from './studentWorkspacePreviewApi';
import {
  computeAcademicProfileCompletion,
  computeNextPriorityStep,
  evaluateScholarshipMatch,
  resolveDocumentStatusDimensions,
  type SmartAcademicProfile,
} from './studentAccountBriefLogic';
import type { StudentWorkspaceTab } from './StudentWorkspaceShell';

function studentStorageKey(studentId: string | undefined, suffix: string): string {
  return `mn_student_${studentId || 'guest'}_${suffix}`;
}

function readStudentJson<T>(studentId: string | undefined, suffix: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(studentStorageKey(studentId, suffix));
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStudentJson<T>(studentId: string | undefined, suffix: string, value: T): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(studentStorageKey(studentId, suffix), JSON.stringify(value));
  } catch {
    // Ignore storage quota / private mode failures cleanly.
  }
}

function localePath(language: string | undefined, path: string): string {
  const locale = language === 'en' ? 'en' : 'ar';
  const normalized = path.startsWith('/') ? path : `/${path}`;
  if (/^\/(?:ar|en)(?:\/|$)/.test(normalized)) return normalized;
  return `/${locale}${normalized}`;
}

export interface AcademicProfileDraft extends SmartAcademicProfile {
  qualification: string;
  gpa: string;
  gpaScale: string;
  englishTest: string;
  targetDegree: string;
}

/**
 * Horizontal swipeable sub-navigation bar with selective Petrol (#0E7C86) scrollbar indicator
 * and official Royal Navy (#142B5F) icons on unselected pills.
 */
export interface SwipeTabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
  icon: LucideIcon;
}

export function HorizontalSwipeTabs<T extends string>({
  items,
  activeId,
  onSelect,
  onChange,
  ariaLabel,
  embedded = false,
}: {
  items: ReadonlyArray<SwipeTabItem<T>>;
  activeId: T;
  onSelect?: (id: T) => void;
  onChange?: (id: T) => void;
  ariaLabel: string;
  embedded?: boolean;
}) {
  const handleSelect = onSelect ?? onChange ?? (() => {});
  const gridColsClass =
    items.length >= 6
      ? 'grid-cols-3 sm:grid-cols-6'
      : items.length === 5
        ? 'grid-cols-3 sm:grid-cols-5'
        : items.length === 4
          ? 'grid-cols-2 sm:grid-cols-4'
          : items.length === 3
            ? 'grid-cols-3'
            : items.length === 2
              ? 'grid-cols-2'
              : 'grid-cols-4';

  const navContent = (
    <nav aria-label={ariaLabel} className={`grid ${gridColsClass} gap-1.5`}>
      {items.map((item) => {
        const Icon = item.icon;
        const active = item.id === activeId;
        return (
          <button
            key={item.id}
            type="button"
            aria-pressed={active}
            onClick={() => handleSelect(item.id)}
            className="mn-student-subtab-btn inline-flex items-center justify-center gap-1 transition-all cursor-pointer truncate"
          >
            <Icon
              className={`h-3 w-3 shrink-0 ${
                active ? 'text-white' : 'text-[#0E7C86] dark:text-[#38C6D4]'
              }`}
              aria-hidden="true"
            />
            <span className="whitespace-nowrap truncate">
              {item.label}
              {typeof item.count === 'number' ? ` (${item.count})` : ''}
            </span>
          </button>
        );
      })}
    </nav>
  );

  if (embedded) {
    return (
      <div className="mt-2.5 pt-2.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 font-['Cairo',sans-serif]">
        {navContent}
      </div>
    );
  }

  return (
    <div className="-mt-px border-x-0 border-t border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/90 px-2.5 py-2 shadow-2xs font-['Cairo',sans-serif]">
      {navContent}
    </div>
  );
}

/**
 * Shared Umbrella Canopy for primary workspace tabs (ملخصي / فرصي / تعلمي / وضع الزائر).
 * Features Manaratak's signature top cap line spanning right-to-left and descending
 * cleanly on both right and left edges to visually embrace all rounded child cards below.
 */
export function WorkspaceTabCanopy({
  title,
  subtitle,
  icon,
  metaLabel,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  icon: LucideIcon;
  metaLabel?: React.ReactNode;
  actions?: React.ReactNode;
  children?: React.ReactNode;
}) {
  return (
    <section
      aria-label={title}
      className="relative overflow-hidden rounded-2xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] shadow-[0_4px_16px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_22px_rgba(0,0,0,0.28)] mn-panel font-['Cairo',sans-serif]"
    >
      {/* Architectural U-Cap: continuous top line curving smoothly over both rounded upper corners and descending gently down the right and left sides */}
      <span
        aria-hidden="true"
        className="mn-workspace-ucap pointer-events-none absolute inset-x-0 top-0 h-14 sm:h-16 z-20 rounded-t-2xl border-t-[2.5px] border-x-[2.5px] border-[#142B5F] dark:border-[#38C6D4]"
      />
      {/* Subtle Petrol gradient sheen along the center of the top cap */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-5 top-0 h-[2.5px] z-20 bg-gradient-to-l from-transparent via-[#0E7C86] dark:via-[#DFC276]/80 to-transparent"
      />

      <div className="px-3.5 py-3 sm:px-5 sm:py-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <SummarySectionIcon icon={icon} size="lg" />
            <div className="inline-flex max-w-full flex-col items-start min-w-0 overflow-hidden">
              <h2 className="max-w-full text-[13px] sm:text-[15px] font-extrabold leading-tight text-[#142B5F] dark:text-[#F1F5F9] truncate font-['Cairo',sans-serif]">
                {title}
              </h2>
              <span
                aria-hidden="true"
                className="w-full min-w-[72px] h-[1.5px] mt-0.5 rounded-full bg-[linear-gradient(270deg,rgba(14,124,134,0.7)_0%,rgba(14,124,134,0.32)_72%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(56,198,212,0.78)_0%,rgba(56,198,212,0.35)_72%,transparent_100%)]"
              />
            </div>
          </div>

          {(metaLabel || actions) && (
            <div className="flex items-center gap-1.5 shrink-0">
              {metaLabel && (
                <span className="text-[10px] sm:text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums whitespace-nowrap">
                  {metaLabel}
                </span>
              )}
              {actions}
            </div>
          )}
        </div>

        {subtitle && (
          <p className="mt-1.5 text-[10px] sm:text-[11.5px] font-semibold leading-snug text-[#5C707C] dark:text-[#9BB4C7] truncate">
            {subtitle}
          </p>
        )}

        {children}
      </div>
    </section>
  );
}

/**
 * Calm section container.
 * By default, NO start-of-box vertical stripe is rendered unless `accentStart = 'navy' | 'petrol'` is explicitly set,
 * honoring the user's instruction: "لاتفعل لكل الاقسام خط بداية المربع يعني فقط في البعض".
 */
export function CalmSectionCard({
  id,
  title,
  icon: Icon,
  badge,
  action,
  accentStart,
  children,
}: {
  id?: string;
  title: string;
  icon: LucideIcon;
  badge?: string;
  action?: React.ReactNode;
  accentStart?: 'navy' | 'petrol';
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={title}
      className="relative -mx-3 sm:-mx-6 w-[calc(100%+1.5rem)] sm:w-[calc(100%+3rem)] overflow-hidden rounded-none border-x-0 border-t border-b border-[var(--mn-border)] dark:border-[#7EAEE5]/24 bg-[var(--mn-surface)] py-3 sm:py-3.5 shadow-2xs mn-panel font-['Cairo',sans-serif]"
    >
      {accentStart && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-y-0 right-0 w-[3.5px] z-10 ${
            accentStart === 'petrol' ? 'bg-[#0E7C86]' : 'bg-[#142B5F]'
          }`}
        />
      )}

      <div className="flex min-w-0 items-center justify-between gap-2 px-3.5 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg border border-[#DFC276]/45 bg-[#142B5F] text-[#DFC276]">
            <Icon className="h-3.5 w-3.5 text-[#DFC276]" aria-hidden="true" />
          </span>
          <h3 className="text-[13px] sm:text-[14px] font-bold leading-snug text-[#1E293B] dark:text-[#F8FAFC] font-['Cairo',sans-serif]">
            {title}
          </h3>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {badge && (
            <span className="rounded-md border border-[#0E7C86]/25 bg-[#0E7C86]/10 px-2 py-0.5 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#55CBC5]">
              {badge}
            </span>
          )}
          {action}
        </div>
      </div>

      <div className="mt-3 pt-0.5 px-3.5 sm:px-5">{children}</div>
    </section>
  );
}

/**
 * Official Manaratak Section Header Icon for Summary (ملخصي):
 * Navy (#142B5F) rounded square + subtle Gold top-right corner (#DFC276) + Light Gold icon (#DFC276).
 */
export function SummarySectionIcon({
  icon: Icon,
  size = 'md',
}: {
  icon: LucideIcon;
  size?: 'md' | 'lg';
}) {
  const boxSize =
    size === 'lg'
      ? 'w-7 h-7 sm:w-8 sm:h-8'
      : 'w-6.5 h-6.5 sm:w-7.5 sm:h-7.5';
  const iconSize = size === 'lg' ? 'h-3.5 w-3.5 sm:h-4 sm:w-4' : 'h-3.5 w-3.5 sm:h-4 sm:w-4';
  return (
    <span
      aria-hidden="true"
      className={`relative overflow-hidden ${boxSize} rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(20,43,95,0.2)]`}
    >
      <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 bg-[#DFC276] rounded-bl-[4px]" />
      <Icon className={`relative z-10 ${iconSize} text-[#DFC276]`} />
    </span>
  );
}

/**
 * Rounded Manaratak Section Card specifically for child blocks inside «ملخصي».
 * Visually subordinate to the full-bleed «ملخصي ونظرة عامة» umbrella canopy above it.
 */
export function SummarySectionCard({
  id,
  title,
  icon,
  metaLabel,
  action,
  children,
}: {
  id?: string;
  title: string;
  icon: LucideIcon;
  metaLabel?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section
      id={id}
      aria-label={title}
      className="relative overflow-hidden rounded-2xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] px-3 py-3 sm:px-4.5 sm:py-4 shadow-[0_2px_10px_rgba(20,43,95,0.035)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.24)] mn-panel font-['Cairo',sans-serif]"
    >
      {/* Delicate approved top hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/28 dark:via-[#DFC276]/35 to-transparent"
      />

      <div className="relative z-10 flex min-w-0 items-center justify-between gap-2 mb-2.5 sm:mb-3">
        <div className="flex min-w-0 flex-1 items-center gap-2">
          <SummarySectionIcon icon={icon} />
          <div className="inline-flex max-w-full flex-col items-start min-w-0 overflow-hidden">
            <h3 className="max-w-full text-[13px] sm:text-[14.5px] font-extrabold leading-tight text-[#142B5F] dark:text-[#F1F5F9] truncate font-['Cairo',sans-serif]">
              {title}
            </h3>
            <span
              aria-hidden="true"
              className="w-full min-w-[60px] h-[1.5px] mt-0.5 rounded-full bg-[linear-gradient(270deg,rgba(14,124,134,0.68)_0%,rgba(14,124,134,0.3)_72%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(56,198,212,0.75)_0%,rgba(56,198,212,0.34)_72%,transparent_100%)]"
            />
          </div>
        </div>

        {(metaLabel || action) && (
          <div className="flex items-center gap-1.5 shrink-0">
            {metaLabel && (
              <span className="text-[10px] sm:text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums whitespace-nowrap">
                {metaLabel}
              </span>
            )}
            {action}
          </div>
        )}
      </div>

      <div className="relative z-10">{children}</div>
    </section>
  );
}

/**
 * 1) خطوتي التالية (Focal Priority Action in ملخصي)
 * Uses selective right start-bar (mn-summary-start-bar) + sole Navy-to-Petrol solid CTA in the viewport.
 */
export function NextStepHeroCard({
  trackers = [],
  invoices = [],
  courses,
  dashboard,
  onNavigateTab,
  onNavigate,
}: {
  trackers?: readonly StudentApplicationTrackerDto[];
  invoices?: readonly StudentFinanceInvoiceDto[];
  courses?: StudentDashboardSummaryDto['courseEnrollments'];
  dashboard?: StudentDashboardSummaryDto;
  onNavigateTab?: (tab: 'OPPORTUNITIES' | 'LEARNING' | 'SERVICES' | 'MESSAGES' | 'PROFILE') => void;
  onNavigate?: (tab: 'OPPORTUNITIES' | 'LEARNING' | 'SERVICES' | 'MESSAGES' | 'PROFILE') => void;
}) {
  const resolvedCourses = courses ?? dashboard?.courseEnrollments ?? [];
  const handleNavigate = onNavigateTab ?? onNavigate ?? (() => {});
  const step = useMemo(
    () => computeNextPriorityStep({ trackers, invoices, courses: resolvedCourses }),
    [trackers, invoices, resolvedCourses],
  );

  return (
    <SummarySectionCard
      title="خطوتي التالية"
      icon={Target}
      metaLabel={
        <span className="inline-flex items-center gap-1">
          <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
          <span>{step.dateLabel}</span>
        </span>
      }
    >
      <div className="relative overflow-hidden rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 pr-3.5 pl-3 py-2.5 sm:py-3 transition-all duration-200">
        {/* Selective start-of-card accent bar: reserved strictly for top priority & active applications */}
        <span aria-hidden="true" className="mn-summary-start-bar" />

        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-[0_2px_8px_rgba(20,43,95,0.16)]">
              <Gem className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="text-[11px] sm:text-[12.5px] font-extrabold leading-snug text-[#142B5F] dark:text-[#F1F5F9] break-words">
                {step.subtitle}
              </h4>
              <p className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-snug break-words">
                {step.title}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleNavigate(step.targetTab)}
            className="mn-summary-cta-primary self-end sm:self-center shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 text-white px-3 py-1.5 text-[10px] sm:text-[11px] font-bold shadow-[0_2px_8px_rgba(20,43,95,0.18)] transition-all active:scale-[0.98] cursor-pointer whitespace-nowrap"
          >
            <span>{step.ctaLabel}</span>
            <ArrowLeft className="h-3 w-3 text-white shrink-0" aria-hidden="true" />
          </button>
        </div>
      </div>
    </SummarySectionCard>
  );
}

/**
 * 2) هذا الأسبوع (Calm Grouped Weekly Schedule in ملخصي — NO vertical start bars)
 */
export function ThisWeekScheduleCard({
  trackers = [],
  courses,
  dashboard,
  onOpenCalendar,
  onNavigate,
}: {
  trackers?: readonly StudentApplicationTrackerDto[];
  courses?: StudentDashboardSummaryDto['courseEnrollments'];
  dashboard?: StudentDashboardSummaryDto;
  onOpenCalendar: () => void;
  onNavigate?: (tab: 'OPPORTUNITIES' | 'LEARNING' | 'SERVICES' | 'PROFILE') => void;
}) {
  const { language } = useTranslation();
  const resolvedCourses = courses ?? dashboard?.courseEnrollments ?? [];
  const items = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      meta: string;
      tag: string;
      kind: 'SCHOLARSHIP' | 'COURSE';
    }> = [];
    (trackers ?? [])
      .filter((t) => t.status === 'ACTIVE')
      .slice(0, 2)
      .forEach((t) => {
        const name =
          t.owner?.displayName ||
          (typeof t.ownerSnapshot?.displayName === 'string'
            ? t.ownerSnapshot.displayName
            : 'ملف منحة');
        list.push({
          id: `wk-tr-${t.id}`,
          title: name,
          meta: t.stage,
          tag: t.deadlineAt
            ? new Date(t.deadlineAt).toLocaleDateString('ar', {
                month: 'short',
                day: 'numeric',
              })
            : 'متجدد',
          kind: 'SCHOLARSHIP',
        });
      });

    const activeCourse = (resolvedCourses ?? []).find((c) => c.progressPercentage < 100);
    if (activeCourse) {
      list.push({
        id: `wk-cr-${activeCourse.courseId}`,
        title: activeCourse.courseName,
        meta: 'مراجعة درس هذا الأسبوع',
        tag: `${activeCourse.progressPercentage}%`,
        kind: 'COURSE',
      });
    }
    return list.slice(0, 3);
  }, [trackers, resolvedCourses]);

  return (
    <SummarySectionCard
      title="هذا الأسبوع"
      icon={CalendarClock}
      action={
        <button
          type="button"
          onClick={onOpenCalendar}
          className="mn-summary-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/55 px-2.5 text-[10px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] transition-colors cursor-pointer whitespace-nowrap"
        >
          <span>التقويم والمهام</span>
          <ChevronLeft className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" aria-hidden="true" />
        </button>
      }
    >
      {items.length === 0 ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-3 text-center">
          <p className="text-[10.5px] sm:text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لا توجد مواعيد أو مهام مجدولة هذا الأسبوع بعد.
          </p>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
            <Link
              to={localePath(language, '/scholarships')}
              className="mn-summary-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/32 dark:border-[#38C6D4]/35 bg-white dark:bg-[#10264A] px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86]"
            >
              <span>استكشف المنح</span>
              <ArrowUpLeft className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
            </Link>
            <Link
              to={localePath(language, '/courses')}
              className="mn-summary-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/32 dark:border-[#38C6D4]/35 bg-white dark:bg-[#10264A] px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86]"
            >
              <span>تصفح الدورات</span>
              <ArrowUpLeft className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
            </Link>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 divide-y divide-[#142B5F]/8 dark:divide-white/8">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onNavigate?.(item.kind === 'COURSE' ? 'LEARNING' : 'OPPORTUNITIES')}
              className="mn-summary-list-row w-full flex items-center justify-between gap-2.5 px-2.5 py-2 sm:px-3 sm:py-2.5 text-right hover:bg-white dark:hover:bg-[#152E56] transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="grid h-6.5 w-6.5 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-[0_2px_6px_rgba(20,43,95,0.14)]">
                  {item.kind === 'COURSE' ? (
                    <BookOpen className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  ) : (
                    <GraduationCap className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <h4 className="text-[10.5px] sm:text-[12px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] truncate">
                    {item.title}
                  </h4>
                  <p className="mt-0.5 text-[9.5px] sm:text-[10.5px] font-medium leading-snug text-[#5C707C] dark:text-[#9BB4C7] truncate">
                    {item.meta}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <span className="text-[10px] sm:text-[11px] font-bold tabular-nums text-[#0E7C86] dark:text-[#38C6D4] whitespace-nowrap">
                  {item.tag}
                </span>
                <ChevronLeft className="h-3.5 w-3.5 text-[#5C707C]/70 dark:text-[#9BB4C7]/70 shrink-0" aria-hidden="true" />
              </div>
            </button>
          ))}
        </div>
      )}
    </SummarySectionCard>
  );
}

/**
 * 5) مناسب لهدفي (Goal-Matched Recommendations in ملخصي — live published catalog matches)
 */
const STUDENT_GOALS = [
  { id: 'MASTERS_SCHOLARSHIP', label: 'منحة دراسية ممولة' },
  { id: 'BACHELOR_ADMISSION', label: 'قبول جامعي وتخصص مناسب' },
  { id: 'IELTS_PREP', label: 'التحضير للاختبارات الدولية واللغة' },
  { id: 'CAREER_INTERNSHIP', label: 'تطوير المهارات وسوق العمل' },
] as const;

interface GoalRecItem {
  id: string;
  title: string;
  reason: string;
  href: string;
  kind: 'SCHOLARSHIP' | 'COURSE' | 'EXAM' | 'TOOL';
}

function mapTargetDegreeFilter(targetDegree?: string): string | undefined {
  const raw = (targetDegree || '').trim().toLowerCase();
  if (!raw) return undefined;
  if (raw.includes('بكالوريوس') || raw.includes('bachelor')) return 'BACHELOR';
  if (raw.includes('ماجستير') || raw.includes('master')) return 'MASTER';
  if (raw.includes('دكتوراه') || raw.includes('phd') || raw.includes('doctor')) return 'PHD';
  if (raw.includes('دبلوم') || raw.includes('diploma')) return 'DIPLOMA';
  if (raw.includes('لغة') || raw.includes('language')) return 'LANGUAGE';
  return undefined;
}

export function GoalMatchedSection({
  studentId,
  academicProfile,
  onNavigate,
}: {
  studentId?: string;
  academicProfile?: Partial<AcademicProfileDraft> | null;
  onNavigate?: (tab: 'OPPORTUNITIES' | 'LEARNING' | 'SERVICES' | 'PROFILE') => void;
} = {}) {
  const { language } = useTranslation();
  const locale = language === 'en' ? 'en' : 'ar';
  const hasAcademicGoal = Boolean(
    academicProfile?.targetDegree?.trim() || academicProfile?.qualification?.trim(),
  );
  const degreeFilter = mapTargetDegreeFilter(academicProfile?.targetDegree);
  const [goalIndex, setGoalIndex] = useState<number>(() => {
    const saved = readStudentJson<number>(studentId, 'goal_index', 0);
    return Number.isInteger(saved) && saved >= 0 && saved < STUDENT_GOALS.length ? saved : 0;
  });
  const [loading, setLoading] = useState(false);
  const [liveItems, setLiveItems] = useState<GoalRecItem[]>([]);

  const currentGoal = STUDENT_GOALS[goalIndex];

  const handleCycleGoal = () => {
    setGoalIndex((prev) => {
      const next = (prev + 1) % STUDENT_GOALS.length;
      writeStudentJson(studentId, 'goal_index', next);
      return next;
    });
  };

  useEffect(() => {
    if (!hasAcademicGoal) {
      setLiveItems([]);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    const loadMatches = async () => {
      const items: GoalRecItem[] = [];
      try {
        if (currentGoal.id === 'MASTERS_SCHOLARSHIP' || currentGoal.id === 'BACHELOR_ADMISSION') {
          const res = await LiveApiClient.getScholarships(
            { limit: 2, ...(degreeFilter ? { degreeLevel: degreeFilter } : {}) },
            locale,
          );
          (res.data || []).slice(0, 2).forEach((s: PublicScholarshipDto) => {
            items.push({
              id: `sch-${s.publicId || s.slug}`,
              title: s.displayName || s.canonicalName,
              reason: `${s.studyCountryLabel || s.providerName || 'منحة منشورة'}${s.isFullyFunded ? ' · تمويل كامل' : ''}`,
              href: localePath(locale, `/scholarships/${encodeURIComponent(s.slug)}`),
              kind: 'SCHOLARSHIP',
            });
          });
        } else if (currentGoal.id === 'IELTS_PREP') {
          const [testsRes, coursesRes] = await Promise.all([
            LiveApiClient.getInternationalTests({ page: 1, pageSize: 1, locale }).catch(() => null),
            LiveApiClient.getCourses({ limit: 1 }, locale).catch(() => null),
          ]);
          const test: PublicInternationalTestDto | undefined = testsRes?.data?.[0];
          if (test) {
            items.push({
              id: `exam-${test.id}`,
              title: test.localizedNameEn || test.displayName || test.canonicalName,
              reason: `اختبار دولي · ${test.providerName || 'دليل الاختبارات الدولية'}`,
              href: localePath(locale, `/international-tests/${encodeURIComponent(test.slug)}`),
              kind: 'EXAM',
            });
          }
          const course: PublicCourseDto | undefined = coursesRes?.data?.[0];
          if (course) {
            items.push({
              id: `course-${course.publicId || course.slug}`,
              title: course.displayName || course.canonicalName,
              reason: `دورة منشورة · ${course.platformName || course.providerName || 'دورات منارتك'}`,
              href: localePath(locale, `/courses/${encodeURIComponent(course.slug)}`),
              kind: 'COURSE',
            });
          }
        } else {
          const [jobsRes, coursesRes] = await Promise.all([
            LiveApiClient.getCareerJobs({ page: 1, limit: 1 }).catch(() => null),
            LiveApiClient.getCourses({ limit: 1 }, locale).catch(() => null),
          ]);
          const job: PublicCareerJobDto | undefined = jobsRes?.data?.[0];
          if (job) {
            items.push({
              id: `job-${job.id}`,
              title: job.title,
              reason: `فرصة مهنية · ${job.country || (job.remoteOption ? 'عن بُعد' : 'المسار المهني')}`,
              href: localePath(locale, `/careers/${encodeURIComponent(job.slug)}`),
              kind: 'TOOL',
            });
          }
          const course: PublicCourseDto | undefined = coursesRes?.data?.[0];
          if (course) {
            items.push({
              id: `course-c-${course.publicId || course.slug}`,
              title: course.displayName || course.canonicalName,
              reason: `دورة تدريبية · ${course.platformName || course.providerName || 'دورات منارتك'}`,
              href: localePath(locale, `/courses/${encodeURIComponent(course.slug)}`),
              kind: 'COURSE',
            });
          }
        }
      } catch {
        // Fallback handled cleanly below.
      }
      if (!cancelled) {
        setLiveItems(items.slice(0, 2));
        setLoading(false);
      }
    };
    void loadMatches();
    return () => {
      cancelled = true;
    };
  }, [currentGoal.id, locale, hasAcademicGoal, degreeFilter]);

  return (
    <SummarySectionCard
      title="مناسب لهدفي"
      icon={Compass}
      action={
        hasAcademicGoal ? (
          <button
            type="button"
            onClick={handleCycleGoal}
            className="mn-summary-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/55 px-2.5 text-[10px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>تغيير المسار</span>
          </button>
        ) : undefined
      }
    >
      {!hasAcademicGoal ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-3">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
              <Target className="h-3.5 w-3.5 text-white" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="text-[11.5px] sm:text-[12.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                لم تحدد هدفك الأكاديمي بعد
              </h4>
              <p className="mt-0.5 text-[10px] sm:text-[11px] font-medium leading-relaxed text-[#5C707C] dark:text-[#9BB4C7]">
                أضف مؤهلك ودرجتك المستهدفة في ملفك الأكاديمي لنرشح لك المنح والفرص المطابقة لملفك بدقة دون توصيات عشوائية.
              </p>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onNavigate?.('PROFILE')}
                  className="mn-summary-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#0B6670] px-3 text-[10.5px] font-bold text-white transition-colors cursor-pointer"
                >
                  <span>إعداد ملفي الأكاديمي</span>
                  <ArrowLeft className="h-3 w-3 text-white shrink-0" aria-hidden="true" />
                </button>
                <Link
                  to={localePath(locale, '/scholarships')}
                  className="mn-summary-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/32 dark:border-[#38C6D4]/35 bg-white dark:bg-[#10264A] px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-[#EDF5F5]"
                >
                  <span>تصفح كل المنح</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <>
          <div className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-[#0E7C86]/20 dark:border-[#38C6D4]/22 bg-[#0E7C86]/[0.05] dark:bg-[#38C6D4]/[0.07] px-3 py-1.5">
            <span className="text-[9.5px] sm:text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] shrink-0">
              هدفي الأكاديمي
            </span>
            <span className="text-[10.5px] sm:text-[11.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] truncate">
              {academicProfile?.targetDegree?.trim() || currentGoal.label}
            </span>
          </div>

          {loading && liveItems.length === 0 ? (
            <div className="grid gap-2 sm:grid-cols-2 min-w-0">
              {[0, 1].map((idx) => (
                <div
                  key={idx}
                  className="h-[58px] animate-pulse rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70"
                />
              ))}
            </div>
          ) : liveItems.length === 0 ? (
            <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-3 text-center">
              <p className="text-[10.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                تصفح دليل المنح والدورات لاكتشاف الفرص المناسبة لمسارك.
              </p>
              <Link
                to={localePath(locale, '/scholarships')}
                className="mn-summary-btn-sm mt-2 inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] px-3 text-[10.5px] font-bold text-white"
              >
                <span>تصفح المنح</span>
              </Link>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 min-w-0">
              {liveItems.map((rec) => {
                const RecIcon =
                  rec.kind === 'TOOL'
                    ? Sparkles
                    : rec.kind === 'COURSE'
                      ? BookOpen
                      : rec.kind === 'EXAM'
                        ? FileCheck2
                        : GraduationCap;
                return (
                  <Link
                    key={rec.id}
                    to={rec.href}
                    className="group min-w-0 w-full max-w-full overflow-hidden flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 px-2.5 py-2.5 sm:px-3 transition-all duration-200"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-[0_2px_6px_rgba(14,124,134,0.2)]">
                        <RecIcon className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-[10.5px] sm:text-[12px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] truncate group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] transition-colors">
                          {rec.title}
                        </h4>
                        <p className="mt-0.5 text-[9.5px] sm:text-[10.5px] font-medium leading-snug text-[#5C707C] dark:text-[#9BB4C7] truncate">
                          {rec.reason}
                        </p>
                      </div>
                    </div>

                    <span className="h-6.5 w-6.5 shrink-0 rounded-full border border-[#0E7C86]/25 dark:border-[#38C6D4]/30 bg-white dark:bg-[#10264A] group-hover:bg-[#0E7C86] group-hover:border-transparent inline-flex items-center justify-center transition-all">
                      <ArrowUpLeft
                        className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4] group-hover:text-white transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5"
                        aria-hidden="true"
                      />
                    </span>
                  </Link>
                );
              })}
            </div>
          )}
        </>
      )}
    </SummarySectionCard>
  );
}

/**
 * Journey Tab 1 — المنح: Explainable V8.0 Scholarship Matching + All Scholarships + Closing Soon
 */
export function OpportunitiesDiscoverPanel({
  academicProfile,
  onConfigureProfile,
  onRequestManagedService,
}: {
  academicProfile?: Partial<AcademicProfileDraft> | null;
  onConfigureProfile?: () => void;
  onRequestManagedService?: (context: { title: string; slug?: string; kind: 'SCHOLARSHIP' | 'OPPORTUNITY' }) => void;
} = {}) {
  const { language } = useTranslation();
  const locale = language === 'en' ? 'en' : 'ar';
  const [filterView, setFilterView] = useState<'MATCHED' | 'ALL' | 'CLOSING_SOON'>('MATCHED');
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const degreeFilter =
    filterView === 'MATCHED' ? mapTargetDegreeFilter(academicProfile?.targetDegree) : undefined;
  const completion = useMemo(
    () => computeAcademicProfileCompletion(academicProfile),
    [academicProfile],
  );
  const hasAcademicGoal = completion.filledCount > 0;
  const [items, setItems] = useState<PublicScholarshipDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    LiveApiClient.getScholarships(
      { limit: 12, ...(degreeFilter ? { degreeLevel: degreeFilter } : {}) },
      locale,
    )
      .then((res) => {
        if (!cancelled) setItems(res.data || []);
      })
      .catch(() => {
        if (!cancelled) {
          setItems([]);
          setLoadError('تعذر تحميل قائمة المنح حالياً. حاول مرة أخرى أو تصفح دليل المنح.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [locale, degreeFilter]);

  const evaluatedItems = useMemo(() => {
    const mapped = items.map((item) => {
      const evalResult = evaluateScholarshipMatch(
        {
          id: item.publicId || item.slug,
          title: item.displayName || item.canonicalName,
          country: item.studyCountryLabel || item.providerName,
          degreeLevels: item.degreeLevel ? [String(item.degreeLevel)] : undefined,
          fundingType: item.isFullyFunded ? 'تمويل كامل' : 'تمويل جزئي',
          deadlineAt: (item as { deadlineAt?: string | null }).deadlineAt ?? null,
        },
        academicProfile,
      );
      return { item, match: evalResult };
    });

    if (filterView === 'CLOSING_SOON') {
      return [...mapped].sort((a, b) => {
        const aText = a.item.deadlineText || '';
        const bText = b.item.deadlineText || '';
        if (aText && !bText) return -1;
        if (!aText && bText) return 1;
        return aText.localeCompare(bText);
      });
    }
    if (filterView === 'MATCHED') {
      return [...mapped].sort((a, b) => {
        const order = { ELIGIBLE: 0, NEEDS_VERIFICATION: 1, INELIGIBLE: 2 };
        const diff = order[a.match.eligibility] - order[b.match.eligibility];
        if (diff !== 0) return diff;
        return (b.match.fitScore ?? -1) - (a.match.fitScore ?? -1);
      });
    }
    return mapped;
  }, [items, academicProfile, filterView]);

  return (
    <SummarySectionCard
      title="المنح الدراسية والمطابقة الذكية"
      icon={GraduationCap}
      metaLabel={loading ? 'جارٍ التحميل...' : `${evaluatedItems.length} منحة`}
      action={
        <Link
          to={localePath(locale, '/scholarships')}
          className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/55 px-2.5 text-[10px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] transition-colors whitespace-nowrap"
        >
          <span>دليل المنح</span>
          <ChevronLeft className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" aria-hidden="true" />
        </Link>
      }
    >
      {/* 3 Canonical Sub-filters: Matched | All | Closing Soon */}
      <div className="mb-2.5 grid grid-cols-3 gap-1 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-1">
        {[
          { id: 'MATCHED' as const, label: 'مطابقة لملفك' },
          { id: 'ALL' as const, label: 'جميع المنح' },
          { id: 'CLOSING_SOON' as const, label: 'قريبة الإغلاق' },
        ].map((f) => {
          const active = filterView === f.id;
          return (
            <button
              key={f.id}
              type="button"
              onClick={() => setFilterView(f.id)}
              className={`mn-workspace-btn-sm rounded-lg px-2 text-[10px] sm:text-[11px] font-bold cursor-pointer transition-all truncate ${
                active
                  ? 'bg-[#142B5F] text-white shadow-2xs'
                  : 'text-[#142B5F] dark:text-[#DCE7F0] hover:bg-white dark:hover:bg-[#152E56]'
              }`}
            >
              {f.label}
            </button>
          );
        })}
      </div>

      {!hasAcademicGoal && onConfigureProfile && (
        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#DFC276]/45 bg-[#FCFAF3] dark:bg-[#10264A] dark:border-[#DFC276]/30 px-3 py-2">
          <p className="min-w-0 flex-1 text-[10px] sm:text-[11px] font-semibold text-[#142B5F] dark:text-[#E2EDF5]">
            ملفك الأكاديمي لم يكتمل بعد؛ يمكنك استعراض جميع المنح أدناه أو استكمال ملفك لتفعيل المطابقة المفسّرة.
          </p>
          <button
            type="button"
            onClick={onConfigureProfile}
            className="mn-workspace-btn-sm shrink-0 rounded-lg bg-[#0E7C86] hover:bg-[#0B6670] px-2.5 text-[10px] font-bold text-white cursor-pointer transition-colors"
          >
            استكمال ملفي
          </button>
        </div>
      )}

      {loadError ? (
        <div role="alert" className="rounded-xl border border-[#142B5F]/12 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-bold text-[#142B5F] dark:text-white">{loadError}</p>
        </div>
      ) : loading ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 min-w-0">
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-[132px] animate-pulse rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70"
            />
          ))}
        </div>
      ) : evaluatedItems.length === 0 ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            يمكنك استعراض كافة المنح الدراسية المنشورة في دليل المنح.
          </p>
          <Link
            to={localePath(locale, '/scholarships')}
            className="mn-workspace-btn-sm mt-2.5 inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] px-3 text-[10.5px] font-bold text-white"
          >
            <span>تصفح دليل المنح</span>
            <ArrowLeft className="h-3 w-3 text-white" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 min-w-0 w-full">
            {evaluatedItems.slice(0, 8).map(({ item, match }) => {
              const cardKey = item.publicId || item.slug;
              const countryLabel = item.studyCountryLabel || item.providerName || 'منحة دولية';
              const fundingLabel = item.isFullyFunded ? 'تمويل كامل' : 'تمويل جزئي';
              const deadlineLabel = item.deadlineText || item.academicYear || '';
              const expanded = expandedMatchId === cardKey;
              return (
                <article
                  key={cardKey}
                  className="group min-w-0 w-full max-w-full overflow-hidden flex flex-col justify-between rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 p-3 transition-all duration-200"
                >
                  <div className="min-w-0">
                    <div className="flex items-start gap-2.5 min-w-0">
                      <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-[0_2px_6px_rgba(14,124,134,0.2)]">
                        <GraduationCap className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-[11.5px] sm:text-[12.5px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] line-clamp-2 break-words">
                          {item.displayName || item.canonicalName}
                        </h4>
                        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] sm:text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                          <span className="truncate max-w-full">{countryLabel}</span>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#0E7C86] dark:text-[#38C6D4] font-bold">{fundingLabel}</span>
                        </div>
                      </div>
                    </div>

                    {/* V8.0 Three Independent Dimensions: Eligibility | Preference Fit | Document Readiness */}
                    <div className="mt-2 grid grid-cols-3 gap-1">
                      <div className="rounded-lg border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 bg-white dark:bg-[#10264A] px-2 py-1">
                        <span className="block text-[8.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">الأهلية</span>
                        <span
                          className={`block text-[9.5px] font-bold truncate ${
                            match.eligibility === 'ELIGIBLE'
                              ? 'text-[#0E7C86] dark:text-[#38C6D4]'
                              : match.eligibility === 'INELIGIBLE'
                                ? 'text-rose-700 dark:text-rose-300'
                                : 'text-[#142B5F] dark:text-[#DFC276]'
                          }`}
                        >
                          {match.eligibilityLabel}
                        </span>
                      </div>
                      <div className="rounded-lg border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 bg-white dark:bg-[#10264A] px-2 py-1">
                        <span className="block text-[8.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">الملاءمة</span>
                        <span className="block text-[9.5px] font-bold text-[#142B5F] dark:text-white tabular-nums truncate">
                          {match.fitScore !== null ? `${match.fitScore}%` : 'تحتاج بيانات'}
                        </span>
                      </div>
                      <div className="rounded-lg border border-[#142B5F]/8 dark:border-[#7EAEE5]/20 bg-white dark:bg-[#10264A] px-2 py-1">
                        <span className="block text-[8.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">المستندات</span>
                        <span className="block text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] truncate">
                          {match.readinessScore !== null ? `${match.readinessScore}%` : 'حسب الدورة'}
                        </span>
                      </div>
                    </div>

                    {expanded && (
                      <div className="mt-2 rounded-lg border border-[#DFC276]/40 bg-[#FCFAF3] dark:bg-[#0B1529] dark:border-[#DFC276]/25 p-2 space-y-1 text-[9.5px]">
                        {match.matchedPoints.map((pt, i) => (
                          <p key={`m-${i}`} className="font-semibold text-[#0E7C86] dark:text-[#38C6D4]">
                            ✓ {pt}
                          </p>
                        ))}
                        {match.blockers.map((bl, i) => (
                          <p key={`b-${i}`} className="font-bold text-rose-700 dark:text-rose-300">
                            ✕ {bl}
                          </p>
                        ))}
                        {match.missingData.map((md, i) => (
                          <p key={`u-${i}`} className="font-semibold text-[#142B5F] dark:text-[#DFC276]">
                            ! {md}
                          </p>
                        ))}
                        <p className="pt-1 border-t border-[#142B5F]/8 text-[9px] text-[#5C707C] dark:text-[#9BB4C7]">
                          {match.disclaimer}
                        </p>
                      </div>
                    )}

                    {deadlineLabel && (
                      <p className="mt-1.5 text-[9.5px] sm:text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] line-clamp-1 break-words">
                        الموعد: <span className="text-[#142B5F] dark:text-[#DCE7F0]">{deadlineLabel}</span>
                      </p>
                    )}
                  </div>

                  <div className="mt-2.5 pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex flex-wrap items-center justify-between gap-1.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setExpandedMatchId(expanded ? null : cardKey)}
                      className="text-[9.5px] sm:text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
                    >
                      {expanded ? 'إخفاء الأسباب' : 'أسباب المطابقة'}
                    </button>
                    <div className="flex items-center gap-1.5">
                      {onRequestManagedService && (
                        <button
                          type="button"
                          onClick={() =>
                            onRequestManagedService({
                              title: item.displayName || item.canonicalName,
                              slug: item.slug,
                              kind: 'SCHOLARSHIP',
                            })
                          }
                          className="mn-workspace-btn-sm rounded-lg border border-[#0E7C86]/32 dark:border-[#38C6D4]/35 bg-white dark:bg-[#10264A] px-2 text-[9.5px] sm:text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:bg-[#0E7C86] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                        >
                          تقديم بمنارتك
                        </button>
                      )}
                      <Link
                        to={localePath(locale, `/scholarships/${encodeURIComponent(item.slug)}`)}
                        className="mn-workspace-btn-sm shrink-0 inline-flex items-center justify-center gap-1 rounded-lg bg-[#142B5F] hover:bg-[#0E7C86] px-2.5 text-[9.5px] sm:text-[10.5px] font-bold text-white transition-colors whitespace-nowrap"
                      >
                        <span>التفاصيل</span>
                        <ArrowLeft className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
          <p className="mt-2 text-[9.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] text-center">
            ملاحظة: نسبة الملاءمة مؤشر تفسيري لتوافق التفضيلات فقط وليست احتمال القبول.
          </p>
        </>
      )}
    </SummarySectionCard>
  );
}

/**
 * Journey Tab 2 — الفرص: University Admission, Student Exchange, Fellowships & Research
 */
export function JourneyAcademicOpportunitiesPanel({
  savedItems = [],
  hydratedSavedItems = [],
  onRequestManagedService,
}: {
  savedItems?: readonly StudentSavedItemDto[];
  hydratedSavedItems?: readonly HydratedStudentSavedItemDto[];
  onRequestManagedService?: (context: { title: string; slug?: string; kind: 'SCHOLARSHIP' | 'OPPORTUNITY' }) => void;
}) {
  const { language } = useTranslation();
  const locale = language === 'en' ? 'en' : 'ar';
  const [category, setCategory] = useState<'ADMISSION' | 'EXCHANGE' | 'FELLOWSHIPS'>('ADMISSION');

  const tracks = [
    {
      id: 'ADMISSION' as const,
      label: 'القبول الجامعي',
      desc: 'برامج البكالوريوس والماجستير والدكتوراه المباشرة في الجامعات المعتمدة حول العالم.',
      ctaLabel: 'تصفح دليل الجامعات',
      ctaHref: localePath(locale, '/universities'),
      serviceTitle: 'طلب خدمة القبول الجامعي المباشر',
      highlights: [
        'مقارنة التخصصات المعتمدة وشروط القبول لكل جامعة',
        'استخدام ملفك الأكاديمي ومستنداتك المحفوظة مرة واحدة',
        'إمكانية التقديم الذاتي أو طلب التنفيذ عبر فريق منارتك',
      ],
    },
    {
      id: 'EXCHANGE' as const,
      label: 'التبادل الطلابي',
      desc: 'برامج التبادل الفصلي والمدارس الصيفية والمخيمات الأكاديمية الدولية لطلاب الجامعات.',
      ctaLabel: 'استكشف برامج التبادل والمنح القصيرة',
      ctaHref: localePath(locale, '/scholarships'),
      serviceTitle: 'طلب خدمة التقديم على برنامج تبادل طلابي',
      highlights: [
        'برامج قصيرة المدة (فصل دراسي أو تدريب صيفي)',
        'تتطلب عادةً خطاب تعريف جامعي وسجل درجات محدث',
        'مناسبة لتعزيز السيرة الذاتية الأكاديمية قبل الماجستير',
      ],
    },
    {
      id: 'FELLOWSHIPS' as const,
      label: 'الزمالات والبحث',
      desc: 'الزمالات المهنية والبحثية وفرص الباحث الزائر ومساعدي البحث في المختبرات والمراكز الدولية.',
      ctaLabel: 'استكشف الزمالات والفرص البحثية',
      ctaHref: localePath(locale, '/careers'),
      serviceTitle: 'طلب خدمة تجهيز ملف زمالة أو فرصة بحثية',
      highlights: [
        'التركيز على مقترح البحث والسيرة الأكاديمية ورسائل التوصية',
        'متابعة مخرجات التجهيز والمراسلات داخل حسابك الموحد',
        'الربط مع فرص التدريب البحثي والمهني المنشورة في منارتك',
      ],
    },
  ];

  const activeTrack = tracks.find((t) => t.id === category) ?? tracks[0];
  const savedOpportunities = useMemo(
    () =>
      (savedItems ?? []).filter((item) =>
        ['UNIVERSITY', 'MAJOR', 'SCHOLARSHIP'].includes(item.entityType),
      ),
    [savedItems],
  );
  const hydratedMap = useMemo(
    () => new Map(hydratedSavedItems.map((h) => [h.savedItem.id, h.owner])),
    [hydratedSavedItems],
  );

  return (
    <div className="space-y-2.5 sm:space-y-3">
      <SummarySectionCard
        title="الفرص الأكاديمية الدولية"
        icon={Compass}
        metaLabel="قبول · تبادل · زمالات"
      >
        <div className="mb-3 grid grid-cols-3 gap-1 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-1">
          {tracks.map((t) => {
            const active = category === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setCategory(t.id)}
                className={`mn-workspace-btn-sm rounded-lg px-2 text-[10px] sm:text-[11px] font-bold cursor-pointer transition-all truncate ${
                  active
                    ? 'bg-[#142B5F] text-white shadow-2xs'
                    : 'text-[#142B5F] dark:text-[#DCE7F0] hover:bg-white dark:hover:bg-[#152E56]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-2.5">
          <div className="flex items-start gap-2.5">
            <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
              <Compass className="h-4 w-4 text-white" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="text-[12px] sm:text-[13px] font-bold text-[#142B5F] dark:text-white">
                {activeTrack.label}
              </h4>
              <p className="mt-0.5 text-[10.5px] sm:text-[11.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                {activeTrack.desc}
              </p>
            </div>
          </div>

          <ul className="space-y-1 pr-1">
            {activeTrack.highlights.map((hl, idx) => (
              <li
                key={idx}
                className="flex items-start gap-1.5 text-[10px] sm:text-[11px] font-semibold text-[#142B5F] dark:text-[#DCE7F0]"
              >
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" />
                <span>{hl}</span>
              </li>
            ))}
          </ul>

          <div className="pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/22 flex flex-wrap items-center gap-2">
            <Link
              to={activeTrack.ctaHref}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#142B5F] hover:bg-[#0E7C86] px-3 text-[10.5px] font-bold text-white transition-colors"
            >
              <span>{activeTrack.ctaLabel}</span>
              <ArrowUpLeft className="h-3 w-3 text-white" aria-hidden="true" />
            </Link>
            {onRequestManagedService && (
              <button
                type="button"
                onClick={() =>
                  onRequestManagedService({
                    title: activeTrack.serviceTitle,
                    kind: 'OPPORTUNITY',
                  })
                }
                className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/35 dark:border-[#38C6D4]/35 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:bg-[#0E7C86] hover:text-white transition-colors cursor-pointer"
              >
                <BriefcaseBusiness className="h-3 w-3" aria-hidden="true" />
                <span>اطلب مساعدة منارتك</span>
              </button>
            )}
          </div>
        </div>
      </SummarySectionCard>

      {savedOpportunities.length > 0 && (
        <SummarySectionCard
          title="الفرص والجامعات المحفوظة للمتابعة"
          icon={Star}
          metaLabel={`${savedOpportunities.length} عنصر`}
        >
          <div className="grid gap-2 sm:grid-cols-2">
            {savedOpportunities.slice(0, 6).map((item) => {
              const owner = hydratedMap.get(item.id);
              const title = owner?.displayName || item.displayName || item.entityId;
              const slug = owner?.slug || item.entitySlug || item.entityId;
              const baseRoute =
                item.entityType === 'UNIVERSITY'
                  ? '/universities/'
                  : item.entityType === 'MAJOR'
                    ? '/majors/'
                    : '/scholarships/';
              return (
                <Link
                  key={item.id}
                  to={localePath(locale, `${baseRoute}${encodeURIComponent(slug)}`)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] px-3 py-2 transition-colors"
                >
                  <span className="text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                    {title}
                  </span>
                  <ArrowUpLeft className="h-3.5 w-3.5 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" />
                </Link>
              );
            })}
          </div>
        </SummarySectionCard>
      )}
    </div>
  );
}

/**
 * Opportunities Sub-View: قائمتي المختصرة (Shortlist from Saved Scholarships/Universities/Majors)
 */
export function OpportunitiesShortlistPanel({
  savedItems = [],
  hydratedSavedItems = [],
  onSwitchToVault,
  onSwitchToActive,
}: {
  savedItems?: readonly StudentSavedItemDto[];
  hydratedSavedItems?: readonly HydratedStudentSavedItemDto[];
  trackers?: readonly StudentApplicationTrackerDto[];
  onSwitchToVault?: () => void;
  onSwitchToActive?: () => void;
}) {
  const { language } = useTranslation();
  const hydratedMap = useMemo(
    () => new Map(hydratedSavedItems.map((h) => [h.savedItem.id, h.owner])),
    [hydratedSavedItems],
  );
  const shortlist = useMemo(
    () =>
      (savedItems ?? []).filter((item) =>
        ['SCHOLARSHIP', 'UNIVERSITY', 'MAJOR'].includes(item.entityType),
      ),
    [savedItems],
  );
  const handleAction = onSwitchToVault ?? onSwitchToActive;

  return (
    <SummarySectionCard
      title="قائمتي المختصرة للفرص"
      icon={Star}
      metaLabel={`${shortlist.length} عنصر`}
      action={
        handleAction ? (
          <button
            type="button"
            onClick={handleAction}
            className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/55 px-2.5 text-[10px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] transition-colors cursor-pointer whitespace-nowrap"
          >
            <span>إدارة التقديمات</span>
            <ChevronLeft className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" aria-hidden="true" />
          </button>
        ) : undefined
      }
    >
      {shortlist.length === 0 ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لم تحفظ منحًا أو جامعات أو تخصصات في قائمتك المختصرة بعد.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            <Link
              to={localePath(language, '/scholarships')}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3 text-[10.5px] font-bold text-white"
            >
              <span>تصفح المنح</span>
            </Link>
            <Link
              to={localePath(language, '/universities')}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/32 dark:border-[#38C6D4]/35 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5]"
            >
              <span>دليل الجامعات</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 divide-y divide-[#142B5F]/8 dark:divide-white/8">
          {shortlist.map((item) => {
            const owner = hydratedMap.get(item.id);
            const slug = owner?.slug || item.entitySlug || item.entityId;
            const title = owner?.displayName || item.displayName || item.entityId;
            const targetHref =
              item.entityType === 'SCHOLARSHIP'
                ? localePath(language, `/scholarships/${encodeURIComponent(slug)}`)
                : item.entityType === 'MAJOR'
                  ? localePath(language, `/majors/${encodeURIComponent(slug)}`)
                  : localePath(language, `/universities/${encodeURIComponent(slug)}`);
            const subtitle =
              item.entityType === 'SCHOLARSHIP'
                ? 'منحة محفوظة للمقارنة والتقديم'
                : item.entityType === 'MAJOR'
                  ? 'تخصص جامعي محفوظ'
                  : 'جامعة محفوظة';
            return (
              <Link
                key={item.id}
                to={targetHref}
                className="group flex items-center justify-between gap-2.5 px-3 py-2.5 hover:bg-white dark:hover:bg-[#152E56] transition-colors"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="grid h-6.5 w-6.5 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-[0_2px_6px_rgba(20,43,95,0.14)]">
                    <GraduationCap className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-[10.5px] sm:text-[12px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] truncate group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] transition-colors">
                      {title}
                    </h4>
                    <p className="mt-0.5 text-[9.5px] sm:text-[10.5px] font-medium leading-snug text-[#5C707C] dark:text-[#9BB4C7] truncate">
                      {subtitle}
                    </p>
                  </div>
                </div>

                <span className="h-6.5 w-6.5 shrink-0 rounded-full border border-[#0E7C86]/25 dark:border-[#38C6D4]/30 bg-white dark:bg-[#10264A] group-hover:bg-gradient-to-l group-hover:from-[#142B5F] group-hover:to-[#0E7C86] group-hover:border-transparent inline-flex items-center justify-center transition-all">
                  <ArrowUpLeft
                    className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4] group-hover:text-white transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            );
          })}
        </div>
      )}
    </SummarySectionCard>
  );
}

/**
 * Opportunities Sub-View: النتائج والعروض + خطواتي بعد القبول (Offers & Post-Acceptance Checklist)
 */
const DEFAULT_POST_ACCEPTANCE_STEPS = [
  { id: 'pa-1', label: 'تأكيد قبول العرض الرسمي في بوابة المنحة/الجامعة', done: false },
  { id: 'pa-2', label: 'التحقق من صلاحية جواز السفر (أكثر من 18 شهرًا)', done: false },
  { id: 'pa-3', label: 'تجهيز ملف الفيزا الدراسية وحجز موعد السفارة', done: false },
  { id: 'pa-4', label: 'تأكيد السكن الجامعي واستلام خطاب الإقامة', done: false },
  { id: 'pa-5', label: 'إجراء الفحص الطبي وحجز تذكرة السفر', done: false },
  { id: 'pa-6', label: 'التسجيل النهائي عند الوصول للجامعة', done: false },
];

export function OpportunitiesOffersPanel({
  trackers,
  studentId,
}: {
  trackers: readonly StudentApplicationTrackerDto[];
  studentId?: string;
}) {
  const { language } = useTranslation();
  const [showPostAcceptance, setShowPostAcceptance] = useState(trackers.length > 0);
  const [steps, setSteps] = useState(() => {
    const savedDoneIds = readStudentJson<string[]>(studentId, 'post_acceptance_done', []);
    const doneSet = new Set(Array.isArray(savedDoneIds) ? savedDoneIds : []);
    return DEFAULT_POST_ACCEPTANCE_STEPS.map((step) => ({ ...step, done: doneSet.has(step.id) }));
  });
  const completedCount = steps.filter((s) => s.done).length;
  const progress = Math.round((completedCount / steps.length) * 100);

  const toggleStep = (id: string) => {
    setSteps((prev) => {
      const next = prev.map((s) => (s.id === id ? { ...s, done: !s.done } : s));
      writeStudentJson(
        studentId,
        'post_acceptance_done',
        next.filter((s) => s.done).map((s) => s.id),
      );
      return next;
    });
  };

  return (
    <div className="space-y-2.5 sm:space-y-3.5">
      <SummarySectionCard
        title="النتائج وعروض القبول"
        icon={Award}
        metaLabel={`${trackers.length} ملف`}
      >
        {trackers.length === 0 ? (
          <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3.5 py-3.5 text-center">
            <p className="text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
              لا توجد نتائج قبول مسجلة بعد
            </p>
            <p className="mt-1 text-[10px] sm:text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
              تظهر هنا قرارات القبول والمنح الرسمية تلقائياً فور فتح ملف تقديم وتحديث مرحلته.
            </p>
            <Link
              to={localePath(language, '/scholarships')}
              className="mn-workspace-btn-sm mt-2.5 inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] px-3 text-[10.5px] font-bold text-white"
            >
              <span>استكشف المنح الدراسية</span>
              <ArrowUpLeft className="h-3 w-3 text-white" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          <div className="space-y-2">
            {trackers.map((t) => {
              const name =
                t.owner?.displayName ||
                (typeof t.ownerSnapshot?.displayName === 'string'
                  ? t.ownerSnapshot.displayName
                  : 'منحة مسجلة');
              const isAccepted = t.stage.includes('قبول');
              return (
                <div
                  key={t.id}
                  className="relative overflow-hidden flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 pr-3.5 pl-3 py-2.5 transition-all"
                >
                  <span aria-hidden="true" className="mn-summary-start-bar" />
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="grid h-6.5 w-6.5 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-[0_2px_6px_rgba(14,124,134,0.2)]">
                      <Award className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-[10.5px] sm:text-[12px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] truncate">
                        {name}
                      </h4>
                      <p className="mt-0.5 text-[9.5px] sm:text-[10.5px] font-medium leading-snug text-[#5C707C] dark:text-[#9BB4C7] truncate">
                        المرحلة الحالية: {t.stage}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`shrink-0 text-[10px] sm:text-[10.5px] font-extrabold whitespace-nowrap ${
                      isAccepted
                        ? 'text-[#142B5F] dark:text-[#DFC276]'
                        : 'text-[#0E7C86] dark:text-[#38C6D4]'
                    }`}
                  >
                    {isAccepted ? 'عرض قبول' : 'قيد المتابعة'}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </SummarySectionCard>

      <SummarySectionCard
        title="دليل خطوات ما بعد القبول"
        icon={ListChecks}
        metaLabel={`${progress}%`}
        action={
          <button
            type="button"
            onClick={() => setShowPostAcceptance((prev) => !prev)}
            className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-[#EDF5F5] cursor-pointer"
          >
            <span>{showPostAcceptance ? 'إخفاء القائمة' : 'عرض 6 خطوات'}</span>
            <ChevronDown
              className={`h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4] transition-transform ${showPostAcceptance ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
        }
      >
        {!showPostAcceptance ? (
          <p className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
            قائمة استرشادية لخطوات الفيزا والسفر والسكن الجامعي بعد استلام خطاب القبول الرسمي ({completedCount} من {steps.length} مكتملة).
          </p>
        ) : (
          <>
            <div className="mb-2.5 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2.5">
              <div className="flex items-center justify-between text-[10px] sm:text-[11px] mb-2">
                <span className="font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                  جاهزية السفر والالتحاق الجامعي
                </span>
                <span className="font-extrabold tabular-nums text-[#0E7C86] dark:text-[#38C6D4]">
                  {completedCount} من {steps.length}
                </span>
              </div>
              <progress
                dir="rtl"
                value={progress}
                max={100}
                aria-label="تقدم قائمة ما بعد القبول"
                className="mn-workspace-progress"
              />
            </div>

            <div className="overflow-hidden rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 divide-y divide-[#142B5F]/8 dark:divide-white/8">
              {steps.map((step) => (
                <label
                  key={step.id}
                  className="flex items-center gap-2.5 px-3 py-2 text-[10.5px] sm:text-[11.5px] hover:bg-white dark:hover:bg-[#152E56] transition-colors cursor-pointer"
                >
                  <input
                    type="checkbox"
                    checked={step.done}
                    onChange={() => toggleStep(step.id)}
                    className="h-3.5 w-3.5 shrink-0 rounded accent-[#0E7C86]"
                  />
                  <span
                    className={`font-semibold leading-snug ${
                      step.done
                        ? 'line-through text-[#5C707C] dark:text-[#9BB4C7] opacity-75'
                        : 'text-[#142B5F] dark:text-[#F1F5F9]'
                    }`}
                  >
                    {step.label}
                  </span>
                </label>
              ))}
            </div>
          </>
        )}
      </SummarySectionCard>
    </div>
  );
}

/**
 * Section 10 of Brief: مستنداتي (Real Student Document Library synced with Active Assets)
 */
interface PersonalDocItem {
  id: string;
  title: string;
  version: string;
  expiresAt: string | null;
  available: boolean;
  consentGranted: boolean;
  verification: 'VERIFIED' | 'NOT_ATTESTED' | 'STALE';
  linkedTo: string[];
}

export function StudentDocumentsLibraryPanel({
  trackers = [],
  serviceRequests = [],
  studentId,
  onDocumentsChanged,
}: {
  trackers?: readonly StudentApplicationTrackerDto[];
  serviceRequests?: readonly StudentServiceRequestDto[];
  studentId?: string;
  onDocumentsChanged?: () => void;
} = {}) {
  const StudentAssetsApi = isLiveStudentAccountEnabled() ? LiveApiClient : PreviewStudentApiClient;
  const [subFilter, setSubFilter] = useState<'LIBRARY' | 'ATTENTION' | 'SHARES'>('LIBRARY');
  const [assets, setAssets] = useState<StudentOwnedAssetDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [openingId, setOpeningId] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const [consentMap, setConsentMap] = useState<Record<string, boolean>>(() =>
    readStudentJson<Record<string, boolean>>(studentId, 'doc_consents', {}),
  );

  const loadAssets = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      // Load BOTH PDF documents AND images so academic PDFs are never hidden!
      const [pdfRes, imgRes] = await Promise.allSettled([
        StudentAssetsApi.listMyActiveStudentAssets('application/pdf'),
        StudentAssetsApi.listMyActiveStudentAssets('image/'),
      ]);
      const combined: StudentOwnedAssetDto[] = [];
      const seen = new Set<string>();
      if (pdfRes.status === 'fulfilled') {
        for (const item of pdfRes.value.items || []) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            combined.push(item);
          }
        }
      }
      if (imgRes.status === 'fulfilled') {
        for (const item of imgRes.value.items || []) {
          if (!seen.has(item.id)) {
            seen.add(item.id);
            combined.push(item);
          }
        }
      }
      if (pdfRes.status === 'rejected' && imgRes.status === 'rejected') {
        setLoadError('تعذر تحميل مكتبة مستنداتك حالياً. حاول مرة أخرى.');
      }
      setAssets(combined);
    } catch {
      setAssets([]);
      setLoadError('تعذر تحميل مكتبة مستنداتك حالياً. حاول مرة أخرى.');
    } finally {
      setLoading(false);
    }
  }, [StudentAssetsApi]);

  useEffect(() => {
    void loadAssets();
  }, [loadAssets]);

  const docs = useMemo<PersonalDocItem[]>(() => {
    return assets.map((asset) => {
      const linkedNames: string[] = [];
      (trackers ?? []).forEach((tracker) => {
        const trackerDocs = (tracker as { documents?: Array<{ assetId?: string }> }).documents || [];
        if (trackerDocs.some((d) => d.assetId === asset.id)) {
          const tName =
            tracker.owner?.displayName ||
            (typeof tracker.ownerSnapshot?.displayName === 'string'
              ? tracker.ownerSnapshot.displayName
              : 'ملف تقديم');
          linkedNames.push(`تقديم: ${tName}`);
        }
      });
      (serviceRequests ?? []).forEach((req) => {
        const paramsJson = JSON.stringify(req.requestParameters ?? {});
        if (paramsJson.includes(asset.id)) {
          linkedNames.push(`طلب #${req.publicId}`);
        }
      });
      return {
        id: asset.id,
        title: asset.metadata?.originalFilename || asset.reference || `مستند (${asset.id.slice(0, 8)})`,
        version: 'v1',
        expiresAt: null,
        available: (asset.lifecycleState || 'ACTIVE') === 'ACTIVE',
        consentGranted: Boolean(consentMap[asset.id]) || linkedNames.length > 0,
        verification: 'NOT_ATTESTED',
        linkedTo: linkedNames,
      };
    });
  }, [assets, trackers, serviceRequests, consentMap]);

  const visibleDocs = useMemo(() => {
    if (subFilter === 'ATTENTION') {
      return docs.filter((d) => d.verification === 'STALE' || !d.consentGranted);
    }
    if (subFilter === 'SHARES') {
      return docs.filter((d) => d.consentGranted || d.linkedTo.length > 0);
    }
    return docs;
  }, [docs, subFilter]);

  const toggleConsent = (id: string) => {
    setConsentMap((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      writeStudentJson(studentId, 'doc_consents', next);
      return next;
    });
  };

  const openDocument = async (id: string) => {
    setOpeningId(id);
    setOpenError(null);
    try {
      const grant = await StudentAssetsApi.getMyStudentAssetDeliveryGrant(id);
      if (grant?.url) {
        window.open(grant.url, '_blank', 'noopener,noreferrer');
      }
    } catch (err) {
      setOpenError(err instanceof Error ? err.message : 'تعذر فتح المستند حالياً.');
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <SummarySectionCard
      title="مكتبة مستنداتي الخاصة"
      icon={FileCheck2}
      metaLabel={loading ? 'جارٍ التحميل...' : `${docs.length} مستند`}
    >
      {/* Clean segmented filter bar */}
      <div className="mb-3 grid grid-cols-3 gap-1.5 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-1">
        {[
          { id: 'LIBRARY' as const, label: `مكتبتي (${docs.length})` },
          {
            id: 'ATTENTION' as const,
            label: `تحتاج انتباه (${docs.filter((d) => d.verification === 'STALE' || !d.consentGranted).length})`,
          },
          {
            id: 'SHARES' as const,
            label: `المشاركات (${docs.filter((d) => d.consentGranted || d.linkedTo.length > 0).length})`,
          },
        ].map((tab) => {
          const active = subFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubFilter(tab.id)}
              className={`mn-workspace-btn-sm rounded-lg px-2 text-[10px] sm:text-[11px] font-bold cursor-pointer transition-all truncate ${
                active
                  ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-[0_2px_6px_rgba(20,43,95,0.16)]'
                  : 'bg-transparent text-[#142B5F] dark:text-[#DCE7F0] hover:bg-white dark:hover:bg-[#152E56]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Upload new document */}
      <div className="mb-3">
        <StudentDocumentUpload
          onUploaded={(uploaded) => {
            setAssets((prev) => [uploaded, ...prev.filter((item) => item.id !== uploaded.id)]);
            onDocumentsChanged?.();
          }}
        />
      </div>

      {(loadError || openError) && (
        <div role="alert" className="mb-2.5 flex items-center justify-between gap-2 rounded-xl border border-rose-300/60 bg-rose-50/70 dark:bg-rose-950/30 px-3 py-2 text-[10.5px] font-bold text-rose-800 dark:text-rose-200">
          <span>{loadError || openError}</span>
          {loadError && (
            <button
              type="button"
              onClick={() => void loadAssets()}
              className="rounded-lg bg-[#142B5F] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
            >
              إعادة المحاولة
            </button>
          )}
        </div>
      )}

      {/* Documents List with 4 clear status dimensions */}
      {loading ? (
        <div className="h-24 animate-pulse rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70" />
      ) : visibleDocs.length === 0 && !loadError ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            {docs.length === 0
              ? 'لا توجد مستندات مرفوعة في مكتبتك بعد. ارفع جواز السفر أو كشف الدرجات من الأعلى لحفظها بأمان.'
              : 'لا توجد مستندات مطابقة لهذا التصنيف حالياً.'}
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visibleDocs.map((doc) => {
            const dims = resolveDocumentStatusDimensions({
              expiresAt: doc.expiresAt,
              available: doc.available,
              consentGranted: doc.consentGranted,
              verification: doc.verification,
            });

            return (
              <article
                key={doc.id}
                className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 p-3 space-y-2.5 transition-all"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0 flex-1">
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-[0_2px_6px_rgba(20,43,95,0.14)]">
                      <FileText className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-[10.5px] sm:text-[12px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] break-words">
                        {doc.title}
                      </h4>
                      <span className="mt-0.5 block text-[9.5px] sm:text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                        الإصدار النشط: {doc.version}
                        {doc.linkedTo.length > 0 ? ` · مرتبط بـ: ${doc.linkedTo.join('، ')}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={openingId === doc.id}
                      onClick={() => void openDocument(doc.id)}
                      className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/15 dark:border-white/15 bg-white dark:bg-[#10264A] px-2 text-[9.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86] cursor-pointer disabled:opacity-50"
                      title="فتح المستند"
                    >
                      <Download className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleConsent(doc.id)}
                      className="mn-workspace-btn-sm shrink-0 rounded-lg border border-[#0E7C86]/32 dark:border-[#38C6D4]/35 bg-white hover:bg-gradient-to-l hover:from-[#142B5F] hover:via-[#133A6A] hover:to-[#0E7C86] hover:border-transparent dark:bg-[#10264A] px-2.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#142B5F] hover:text-white dark:text-[#EDF5F5] transition-all cursor-pointer whitespace-nowrap"
                    >
                      {doc.consentGranted ? 'إيقاف المراجعة' : 'تفعيل المراجعة'}
                    </button>
                  </div>
                </div>

                {/* 4 Independent Status Dimensions Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                  <div className="rounded-lg border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 bg-white dark:bg-[#10264A] px-2.5 py-1.5">
                    <span className="block text-[9px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">صلاحية الوثيقة</span>
                    <span className="mt-0.5 block text-[10px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                      {dims.validityLabel}
                    </span>
                  </div>
                  <div className="rounded-lg border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 bg-white dark:bg-[#10264A] px-2.5 py-1.5">
                    <span className="block text-[9px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">حالة الأصل</span>
                    <span className="mt-0.5 block text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                      {dims.availabilityLabel}
                    </span>
                  </div>
                  <div className="rounded-lg border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 bg-white dark:bg-[#10264A] px-2.5 py-1.5">
                    <span className="block text-[9px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">موافقة المراجعة</span>
                    <span className="mt-0.5 block text-[10px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                      {doc.consentGranted ? 'مفعلة' : 'غير مفعلة'}
                    </span>
                  </div>
                  <div className="rounded-lg border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 bg-white dark:bg-[#10264A] px-2.5 py-1.5">
                    <span className="block text-[9px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">التدقيق الأكاديمي</span>
                    <span className="mt-0.5 block text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                      {dims.verificationLabel}
                    </span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </SummarySectionCard>
  );
}

/**
 * Section 8 of Brief: تعلمي -> خطتي (Structured Weekly Study Plan) & الاختبارات والتحضير (IELTS/TOEFL)
 */
export function LearningStudyPlanPanel({
  courses,
  dashboard,
  savedItems,
  hydratedSavedItems = [],
}: {
  courses?: StudentDashboardSummaryDto['courseEnrollments'];
  dashboard?: StudentDashboardSummaryDto;
  savedItems?: readonly StudentSavedItemDto[];
  hydratedSavedItems?: readonly HydratedStudentSavedItemDto[];
}) {
  const { language } = useTranslation();
  const resolvedCourses = courses ?? dashboard?.courseEnrollments ?? [];
  const resolvedSaved = savedItems ?? dashboard?.savedItems ?? [];
  const hydratedMap = useMemo(
    () => new Map(hydratedSavedItems.map((h) => [h.savedItem.id, h.owner])),
    [hydratedSavedItems],
  );

  const milestones = useMemo(() => {
    const list: Array<{
      id: string;
      stageLabel: string;
      title: string;
      progress: number;
      status: string;
      active: boolean;
      href: string;
    }> = [];

    resolvedCourses.forEach((course, idx) => {
      const pct = Math.min(100, Math.max(0, course.progressPercentage));
      const completed = course.status === 'COMPLETED' || pct >= 100;
      list.push({
        id: `course-plan-${course.enrollmentId || course.courseId}`,
        stageLabel: `المرحلة ${idx + 1}`,
        title: course.courseName,
        progress: pct,
        status: completed ? 'مكتمل' : 'قيد التنفيذ',
        active: !completed && idx === 0,
        href: localePath(language, `/student/courses/${encodeURIComponent(course.courseId)}`),
      });
    });

    resolvedSaved
      .filter((item) => item.entityType === 'INTERNATIONAL_TEST')
      .slice(0, 3)
      .forEach((item, idx) => {
        const owner = hydratedMap.get(item.id);
        const slug = owner?.slug || item.entitySlug || '';
        list.push({
          id: `exam-plan-${item.id}`,
          stageLabel: `اختبار ${idx + 1}`,
          title: owner?.displayName || item.displayName || 'اختبار دولي محفوظ',
          progress: 0,
          status: 'محفوظ للتحضير',
          active: false,
          href: slug
            ? localePath(language, `/international-tests/${encodeURIComponent(slug)}`)
            : localePath(language, '/international-tests'),
        });
      });

    return list;
  }, [resolvedCourses, resolvedSaved, hydratedMap, language]);

  return (
    <SummarySectionCard
      title="خطتي التعليمية الأسبوعية"
      icon={Target}
      metaLabel={`${milestones.length} مراحل`}
    >
      {milestones.length === 0 ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لم تُبنَ خطتك الأسبوعية بعد. سجّل في دورة أو احفظ اختباراً دولياً لتظهر مراحل خطتك تلقائياً هنا.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            <Link
              to={localePath(language, '/courses')}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3 text-[10.5px] font-bold text-white"
            >
              <span>تصفح الدورات</span>
            </Link>
            <Link
              to={localePath(language, '/international-tests')}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/32 dark:border-[#38C6D4]/35 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5]"
            >
              <span>الاختبارات الدولية</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-2">
          {milestones.map((m) => (
            <Link
              key={m.id}
              to={m.href}
              className={`block relative overflow-hidden rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 py-2.5 transition-all ${
                m.active ? 'pr-3.5 pl-3' : 'px-3'
              }`}
            >
              {m.active && <span aria-hidden="true" className="mn-summary-start-bar" />}

              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
                    {m.progress >= 100 ? (
                      <Check className="h-3 w-3 text-white" aria-hidden="true" />
                    ) : (
                      <Target className="h-3 w-3 text-white" aria-hidden="true" />
                    )}
                  </span>
                  <span className="text-[9.5px] sm:text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] truncate">
                    {m.stageLabel} · {m.status}
                  </span>
                </div>
                <span
                  className="shrink-0 text-[10.5px] sm:text-[11.5px] font-extrabold tabular-nums text-[#142B5F] dark:text-[#DFC276]"
                  dir="ltr"
                >
                  {m.progress}%
                </span>
              </div>

              <h4 className="mt-1.5 text-[10.5px] sm:text-[12px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9]">
                {m.title}
              </h4>

              <progress
                dir="rtl"
                value={m.progress}
                max={100}
                aria-label={m.title}
                className="mn-workspace-progress mt-2"
              />
            </Link>
          ))}
        </div>
      )}
    </SummarySectionCard>
  );
}

interface RecordedExamScore {
  examName: string;
  score: string;
  validUntil: string;
}

export function LearningTestPrepPanel({
  studentId,
  savedItems = [],
  hydratedSavedItems = [],
}: {
  studentId?: string;
  savedItems?: readonly StudentSavedItemDto[];
  hydratedSavedItems?: readonly HydratedStudentSavedItemDto[];
} = {}) {
  const { language } = useTranslation();
  const hydratedMap = useMemo(
    () => new Map(hydratedSavedItems.map((h) => [h.savedItem.id, h.owner])),
    [hydratedSavedItems],
  );
  const savedExams = useMemo(
    () => savedItems.filter((item) => item.entityType === 'INTERNATIONAL_TEST'),
    [savedItems],
  );
  const [officialScore, setOfficialScore] = useState<RecordedExamScore | null>(() =>
    readStudentJson<RecordedExamScore | null>(studentId, 'official_exam_score', null),
  );
  const [editingScore, setEditingScore] = useState(false);
  const [examDraft, setExamDraft] = useState(officialScore?.examName || '');
  const [scoreDraft, setScoreDraft] = useState(officialScore?.score || '');
  const [validDraft, setValidDraft] = useState(officialScore?.validUntil || '');

  const saveOfficialScore = (e: React.FormEvent) => {
    e.preventDefault();
    if (!examDraft.trim() || !scoreDraft.trim()) return;
    const record: RecordedExamScore = {
      examName: examDraft.trim(),
      score: scoreDraft.trim(),
      validUntil: validDraft.trim(),
    };
    setOfficialScore(record);
    writeStudentJson(studentId, 'official_exam_score', record);
    setEditingScore(false);
  };

  return (
    <SummarySectionCard
      title="سجل التدريب والتحضير للاختبارات الدولية"
      icon={ClipboardList}
      metaLabel={`${savedExams.length} محفوظ`}
    >
      <div className="grid gap-2.5 sm:grid-cols-2">
        <div className="relative overflow-hidden rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 pr-3.5 pl-3 py-3 flex flex-col justify-between transition-all">
          <span aria-hidden="true" className="mn-summary-start-bar" />
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="grid h-6.5 w-6.5 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
                  <ClipboardList className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                </span>
                <h4 className="text-[10.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                  الاختبارات المحفوظة للتحضير
                </h4>
              </div>
              <span className="shrink-0 text-[10px] font-extrabold tabular-nums text-[#0E7C86] dark:text-[#38C6D4]">
                {savedExams.length} اختبار
              </span>
            </div>

            {savedExams.length === 0 ? (
              <p className="mt-2 text-[10px] sm:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                احفظ الاختبارات الدولية التي تستعد لها (مثل IELTS أو TOEFL أو GRE) من دليل الاختبارات لتظهر هنا مباشرة.
              </p>
            ) : (
              <div className="mt-2 space-y-1.5">
                {savedExams.slice(0, 3).map((item) => {
                  const owner = hydratedMap.get(item.id);
                  const slug = owner?.slug || item.entitySlug || '';
                  return (
                    <Link
                      key={item.id}
                      to={
                        slug
                          ? localePath(language, `/international-tests/${encodeURIComponent(slug)}`)
                          : localePath(language, '/international-tests')
                      }
                      className="flex items-center justify-between gap-2 rounded-lg border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] px-2.5 py-1.5 hover:border-[#0E7C86]"
                    >
                      <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-white truncate">
                        {owner?.displayName || item.displayName || item.entityId}
                      </span>
                      <ArrowUpLeft className="h-3 w-3 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          <div className="mt-2.5 pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-center justify-between gap-2">
            <span className="text-[9.5px] sm:text-[10.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] truncate">
              دليل شامل لأكثر من 230 اختباراً دولياً
            </span>
            <Link
              to={localePath(language, '/international-tests')}
              className="shrink-0 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline whitespace-nowrap"
            >
              <span>تصفح الاختبارات</span>
              <ArrowLeft className="h-3 w-3 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>

        <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 p-3 flex flex-col justify-between transition-all">
          <div>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="grid h-6.5 w-6.5 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
                  <ShieldCheck className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                </span>
                <h4 className="text-[10.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                  الدرجة الرسمية الموثقة
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setEditingScore((v) => !v)}
                className="mn-workspace-btn-sm shrink-0 rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-white dark:bg-[#10264A] px-2 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer"
              >
                {editingScore ? 'إلغاء' : officialScore ? 'تعديل' : '+ تسجيل درجة'}
              </button>
            </div>

            {editingScore ? (
              <form onSubmit={saveOfficialScore} className="mt-2 space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    required
                    value={examDraft}
                    onChange={(e) => setExamDraft(e.target.value)}
                    placeholder="الاختبار (مثل IELTS)"
                    className="h-8 rounded-lg border border-[#142B5F]/15 dark:border-white/15 bg-white dark:bg-[#10264A] px-2 text-[10.5px] text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                  />
                  <input
                    type="text"
                    required
                    value={scoreDraft}
                    onChange={(e) => setScoreDraft(e.target.value)}
                    placeholder="الدرجة (مثل 6.5)"
                    className="h-8 rounded-lg border border-[#142B5F]/15 dark:border-white/15 bg-white dark:bg-[#10264A] px-2 text-[10.5px] text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={validDraft}
                    onChange={(e) => setValidDraft(e.target.value)}
                    placeholder="صالح حتى (اختياري)"
                    className="flex-1 h-8 rounded-lg border border-[#142B5F]/15 dark:border-white/15 bg-white dark:bg-[#10264A] px-2 text-[10.5px] text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                  />
                  <button
                    type="submit"
                    className="mn-workspace-btn-sm rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3 text-[10px] font-bold text-white cursor-pointer"
                  >
                    حفظ
                  </button>
                </div>
              </form>
            ) : (
              <p className="mt-2 text-[10px] sm:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                الدرجة الرسمية المعتمدة في ملف التقديم منفصلة عن محاولات التدريب، ويمكنك إرفاق شهادتها في «مستنداتي».
              </p>
            )}
          </div>
          <div className="mt-2.5 pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-center justify-between gap-2">
            <span className="text-[10px] sm:text-[10.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] truncate tabular-nums">
              {officialScore
                ? `${officialScore.examName} · ${officialScore.score}${officialScore.validUntil ? ` (${officialScore.validUntil})` : ''}`
                : 'لم تسجل درجة رسمية بعد'}
            </span>
            <Link
              to={localePath(language, '/international-tests')}
              className="shrink-0 inline-flex items-center gap-1 text-[10px] sm:text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline whitespace-nowrap"
            >
              <span>دليل الاختبارات</span>
              <ArrowLeft className="h-3 w-3 shrink-0" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    </SummarySectionCard>
  );
}

/**
 * Section 9 of Brief: محفوظاتي -> المقارنات والقرارات (Real Saved Items Side-by-Side Comparison) & نتائج الأدوات
 */
const ENTITY_ARABIC_LABEL: Record<string, string> = {
  SCHOLARSHIP: 'منحة دراسية',
  UNIVERSITY: 'جامعة عالمية',
  MAJOR: 'تخصص جامعي',
  COURSE: 'دورة تدريبية',
  INTERNATIONAL_TEST: 'اختبار دولي',
  STUDENT_TOOL: 'أداة طالب',
};

export function VaultComparisonsPanel({
  savedItems = [],
  hydratedSavedItems = [],
  studentId,
}: {
  savedItems?: readonly StudentSavedItemDto[];
  hydratedSavedItems?: readonly HydratedStudentSavedItemDto[];
  studentId?: string;
  onOpenApplications?: () => void;
} = {}) {
  const { language } = useTranslation();
  const hydratedMap = useMemo(
    () => new Map(hydratedSavedItems.map((h) => [h.savedItem.id, h.owner])),
    [hydratedSavedItems],
  );
  const comparableItems = useMemo(
    () =>
      (savedItems ?? []).filter((item) =>
        ['SCHOLARSHIP', 'UNIVERSITY', 'MAJOR'].includes(item.entityType),
      ),
    [savedItems],
  );

  const [leftId, setLeftId] = useState<string>('');
  const [rightId, setRightId] = useState<string>('');
  const [preferredId, setPreferredId] = useState<string>(() =>
    readStudentJson<string>(studentId, 'preferred_compare_id', ''),
  );

  const itemA =
    comparableItems.find((item) => item.id === leftId) || comparableItems[0] || null;
  const itemB =
    comparableItems.find((item) => item.id === rightId && item.id !== itemA?.id) ||
    comparableItems.find((item) => item.id !== itemA?.id) ||
    null;

  const describeItem = (item: StudentSavedItemDto) => {
    const owner = hydratedMap.get(item.id);
    const title = owner?.displayName || item.displayName || item.entityId;
    const slug = owner?.slug || item.entitySlug || '';
    const country =
      (typeof item.metadata?.country === 'string' && item.metadata.country) ||
      (owner && 'country' in owner && typeof (owner as { country?: string }).country === 'string'
        ? (owner as { country?: string }).country
        : '—');
    const pathBase =
      item.entityType === 'SCHOLARSHIP'
        ? 'scholarships'
        : item.entityType === 'MAJOR'
          ? 'majors'
          : 'universities';
    return {
      id: item.id,
      title,
      typeLabel: ENTITY_ARABIC_LABEL[item.entityType] || item.entityType,
      country: country || '—',
      availability: owner?.available === false ? 'غير متاحة حالياً' : 'منشورة ونشطة',
      href: slug ? localePath(language, `/${pathBase}/${encodeURIComponent(slug)}`) : localePath(language, `/${pathBase}`),
    };
  };

  const selectPreferred = (id: string) => {
    setPreferredId(id);
    writeStudentJson(studentId, 'preferred_compare_id', id);
  };

  return (
    <SummarySectionCard
      title="مقارنة الفرص وقراري"
      icon={Scale}
      metaLabel="مقارنة ثنائية"
      action={
        <Link
          to={localePath(language, '/compare')}
          className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-white hover:border-[#0E7C86]"
        >
          <span>أداة المقارنة</span>
          <ArrowUpLeft className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
        </Link>
      }
    >
      {!itemA || !itemB ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
            احفظ فرصتين على الأقل (منح دراسية أو جامعات أو تخصصات) في محفوظاتك لمقارنتهما هنا جنباً إلى جنب وتحديد أولويتك.
          </p>
          <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
            <Link
              to={localePath(language, '/scholarships')}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3 text-[10.5px] font-bold text-white"
            >
              <span>تصفح المنح</span>
            </Link>
            <Link
              to={localePath(language, '/universities')}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/32 dark:border-[#38C6D4]/35 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5]"
            >
              <span>تصفح الجامعات</span>
            </Link>
          </div>
        </div>
      ) : (
        (() => {
          const a = describeItem(itemA);
          const b = describeItem(itemB);
          const rows = [
            { label: 'النوع', a: a.typeLabel, b: b.typeLabel },
            { label: 'الدولة والوجهة', a: a.country, b: b.country },
            { label: 'الحالة في المنصة', a: a.availability, b: b.availability },
          ];
          return (
            <>
              {comparableItems.length > 2 && (
                <div className="mb-2.5 grid grid-cols-2 gap-2">
                  <select
                    aria-label="الفرصة الأولى للمقارنة"
                    value={a.id}
                    onChange={(e) => setLeftId(e.target.value)}
                    className="mn-workspace-select-sm rounded-lg border border-[#142B5F]/15 dark:border-white/15 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2 font-bold text-[#142B5F] dark:text-white"
                  >
                    {comparableItems.map((it) => (
                      <option key={it.id} value={it.id}>
                        {hydratedMap.get(it.id)?.displayName || it.displayName || it.entityId}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="الفرصة الثانية للمقارنة"
                    value={b.id}
                    onChange={(e) => setRightId(e.target.value)}
                    className="mn-workspace-select-sm rounded-lg border border-[#142B5F]/15 dark:border-white/15 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2 font-bold text-[#142B5F] dark:text-white"
                  >
                    {comparableItems.map((it) => (
                      <option key={it.id} value={it.id}>
                        {hydratedMap.get(it.id)?.displayName || it.displayName || it.entityId}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24">
                <table className="w-full text-right text-[10.5px] sm:text-[11.5px] font-['Cairo',sans-serif] border-collapse">
                  <thead>
                    <tr className="bg-[#142B5F] text-white">
                      <th className="p-2 sm:p-2.5 font-bold text-[#DFC276] w-[28%] border-l border-white/10">
                        المعيار
                      </th>
                      <th className="p-2 sm:p-2.5 font-bold w-[36%] border-l border-white/10">
                        {a.title}
                      </th>
                      <th className="p-2 sm:p-2.5 font-bold w-[36%]">{b.title}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#142B5F]/10 dark:divide-white/10 bg-white dark:bg-[#0B1529]/70">
                    {rows.map((r) => (
                      <tr key={r.label}>
                        <td className="p-2 sm:p-2.5 font-bold text-[#142B5F] dark:text-white bg-[#F6F8FA] dark:bg-[#10264A] border-l border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                          {r.label}
                        </td>
                        <td className="p-2 sm:p-2.5 font-medium text-[#142B5F]/85 dark:text-[#E2EDF5] border-l border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                          {r.a}
                        </td>
                        <td className="p-2 sm:p-2.5 font-medium text-[#142B5F]/85 dark:text-[#E2EDF5]">
                          {r.b}
                        </td>
                      </tr>
                    ))}
                    <tr>
                      <td className="p-2 sm:p-2.5 font-bold text-[#142B5F] dark:text-white bg-[#F6F8FA] dark:bg-[#10264A] border-l border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                        الصفحة الرسمية
                      </td>
                      <td className="p-2 sm:p-2.5 border-l border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                        <Link to={a.href} className="font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline">
                          عرض التفاصيل
                        </Link>
                      </td>
                      <td className="p-2 sm:p-2.5">
                        <Link to={b.href} className="font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline">
                          عرض التفاصيل
                        </Link>
                      </td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-2.5">
                <span className="text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-white">
                  الخيار المفضل للتقديم الأول:
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[a, b].map((choice) => {
                    const selected = preferredId === choice.id;
                    return (
                      <button
                        key={choice.id}
                        type="button"
                        onClick={() => selectPreferred(choice.id)}
                        className={`mn-workspace-btn-sm rounded-lg border px-2.5 text-[10px] sm:text-[10.5px] font-bold cursor-pointer transition-all max-w-[180px] truncate ${
                          selected
                            ? 'border-transparent bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-2xs'
                            : 'border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-white dark:bg-[#10264A] text-[#142B5F] dark:text-white hover:border-[#0E7C86]'
                        }`}
                      >
                        {choice.title} {selected ? '✓' : ''}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          );
        })()
      )}
    </SummarySectionCard>
  );
}

const KNOWN_TOOL_TITLES: Record<string, string> = {
  'gpa-calculator': 'حاسبة المعدل التراكمي (GPA)',
  'scholarship-recommendation': 'تقييم أهلية المنح الدراسية',
  'motivation-letter-generator': 'مولّد خطاب الدافع الأكاديمي',
  'university-comparison': 'مقارنة الجامعات العالمية',
};

export function VaultToolsResultsPanel({
  savedItems = [],
  hydratedSavedItems = [],
}: {
  savedItems?: readonly StudentSavedItemDto[];
  hydratedSavedItems?: readonly HydratedStudentSavedItemDto[];
} = {}) {
  const { language } = useTranslation();
  const hydratedMap = useMemo(
    () => new Map(hydratedSavedItems.map((h) => [h.savedItem.id, h.owner])),
    [hydratedSavedItems],
  );
  const savedTools = useMemo(
    () => (savedItems ?? []).filter((item) => item.entityType === 'STUDENT_TOOL'),
    [savedItems],
  );

  return (
    <SummarySectionCard
      title="نتائج أدواتي المحفوظة"
      icon={Sparkles}
      metaLabel={`${savedTools.length} نتائج`}
    >
      {savedTools.length === 0 ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
            لم تحفظ نتائج من أدوات منارتك بعد. استخدم حاسبة المعدل أو أداة تقييم الأهلية أو خطاب الدافع واحفظ نتيجتك لتظهر هنا.
          </p>
          <Link
            to={localePath(language, '/tools')}
            className="mn-workspace-btn-sm mt-2.5 inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3.5 text-[10.5px] font-bold text-white"
          >
            <span>فتح أدوات منارتك</span>
            <ArrowUpLeft className="h-3 w-3 text-white" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {savedTools.map((item) => {
            const owner = hydratedMap.get(item.id);
            const slug = owner?.slug || item.entitySlug || '';
            const title =
              owner?.displayName ||
              item.displayName ||
              (slug ? KNOWN_TOOL_TITLES[slug] : undefined) ||
              'نتيجة أداة محفوظة';
            const summary =
              (typeof item.metadata?.summary === 'string' && item.metadata.summary) ||
              'نتيجة خاصة محفوظة داخل حسابك ويمكنك الرجوع إليها في أي وقت.';
            const href = slug
              ? localePath(language, `/tools/${encodeURIComponent(slug)}`)
              : localePath(language, '/tools');
            return (
              <article
                key={item.id}
                className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/35 dark:hover:border-[#38C6D4]/40 p-2.5 sm:p-3 flex flex-col justify-between transition-all"
              >
                <div className="flex items-start gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                        محفوظة في حسابك
                      </span>
                      <LockKeyhole className="h-3 w-3 shrink-0 text-[#5C707C] dark:text-[#9BB4C7]" aria-hidden="true" />
                    </div>
                    <h4 className="mt-0.5 text-[10.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-white leading-snug">
                      {title}
                    </h4>
                    <p className="mt-0.5 text-[10px] sm:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                      {summary}
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex justify-end">
                  <Link
                    to={href}
                    className="inline-flex items-center gap-1 text-[10px] sm:text-[10.5px] font-bold text-[#142B5F] dark:text-white hover:text-[#0E7C86] dark:hover:text-[#38C6D4] transition-colors"
                  >
                    <span>فتح الأداة</span>
                    <ArrowUpLeft className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </SummarySectionCard>
  );
}

/**
 * Section 11 of Brief: خدماتي -> الملفات المستلمة (Strictly derived from real student service requests)
 */
export function ServiceDeliverablesPanel({
  requests,
}: {
  requests: readonly StudentServiceRequestDto[];
}) {
  const { language } = useTranslation();
  const deliverables = useMemo(() => {
    return requests.map((req) => {
      const normalizedStatus = (req.status || '').toUpperCase();
      const ready = ['COMPLETED', 'FULFILLED', 'RESOLVED'].includes(normalizedStatus);
      const serviceName =
        (typeof req.requestParameters?.serviceCategory === 'string' && req.requestParameters.serviceCategory) ||
        (typeof req.fulfillmentMetadata?.deliverableTitle === 'string' && req.fulfillmentMetadata.deliverableTitle) ||
        `مخرجات طلب الخدمة #${req.publicId}`;
      return {
        id: req.id,
        title: serviceName,
        requestCode: req.publicId,
        version: ready ? 'مخرج معتمد' : 'قيد التجهيز',
        status: ready ? 'جاهز للاستلام' : 'بانتظار إتمام التنفيذ',
        ready,
      };
    });
  }, [requests]);

  return (
    <SummarySectionCard
      title="الملفات والمخرجات المستلمة"
      icon={FileCheck2}
      metaLabel={`${deliverables.length} ملف`}
    >
      {deliverables.length === 0 ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لا توجد ملفات أو مخرجات مستلمة بعد. ستظهر هنا التقارير والملفات المنجَزة لطلبات خدماتك فور جاهزيتها.
          </p>
          <Link
            to={localePath(language, '/services')}
            className="mn-workspace-btn-sm mt-2.5 inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3 text-[10.5px] font-bold text-white"
          >
            <span>استكشف دليل الخدمات</span>
            <ArrowUpLeft className="h-3 w-3 text-white" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {deliverables.map((item) => (
            <article
              key={item.id}
              className={`relative overflow-hidden flex flex-col sm:flex-row sm:items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/35 dark:hover:border-[#38C6D4]/40 p-2.5 sm:p-3 transition-all ${
                item.ready ? 'mn-summary-start-bar' : ''
              }`}
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
                  <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums">
                    <span>طلب #{item.requestCode}</span>
                    <span className="text-[#5C707C]/50">·</span>
                    <span>{item.version}</span>
                  </div>
                  <h4 className="mt-0.5 text-[10.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-white leading-snug">
                    {item.title}
                  </h4>
                </div>
              </div>
              <span
                className={`shrink-0 self-end sm:self-center text-[9.5px] sm:text-[10px] font-bold ${
                  item.ready
                    ? 'text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'text-[#5C707C] dark:text-[#9BB4C7]'
                }`}
              >
                {item.status}
              </span>
            </article>
          ))}
        </div>
      )}
    </SummarySectionCard>
  );
}

/**
 * Section 12 of Brief: مساري المهني -> فرص العمل والتدريب (Live Catalog) + تطوير مهاراتي
 */
export function CareerJobsExplorePanel({
  onSelectJob,
}: {
  onSelectJob: (job: { id: string; title: string }) => void;
}) {
  const { language } = useTranslation();
  const [jobs, setJobs] = useState<PublicCareerJobDto[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    LiveApiClient.getCareerJobs({ page: 1, limit: 6 })
      .then((res) => {
        if (!cancelled) setJobs(res.data || []);
      })
      .catch(() => {
        if (!cancelled) setJobs([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <SummarySectionCard
      title="فرص العمل والتدريب المتاحة"
      icon={BriefcaseBusiness}
      metaLabel={loading ? 'جارٍ التحميل...' : `${jobs.length} فرص`}
    >
      {loading ? (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70"
            />
          ))}
        </div>
      ) : jobs.length === 0 ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لا توجد فرص مهنية منشورة حالياً. يمكنك تصفح دليل المسار المهني واستكمال ملفك للاستعداد للفرص القادمة.
          </p>
          <Link
            to={localePath(language, '/careers')}
            className="mn-workspace-btn-sm mt-2.5 inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3 text-[10.5px] font-bold text-white"
          >
            <span>تصفح دليل الوظائف</span>
            <ArrowUpLeft className="h-3 w-3 text-white" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="grid gap-2.5 sm:grid-cols-2">
          {jobs.map((item) => {
            const employerName =
              (item.employer as { displayName?: string; name?: string } | undefined)?.displayName ||
              (item.employer as { name?: string } | undefined)?.name ||
              item.country ||
              'جهة معتمدة';
            const modeLabel = item.remoteOption ? 'عن بُعد / مرن' : item.employmentType || item.opportunityType;
            return (
              <article
                key={item.id}
                className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/35 dark:hover:border-[#38C6D4]/40 p-2.5 sm:p-3 flex flex-col justify-between transition-all"
              >
                <div className="flex items-start gap-2.5">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
                    <BriefcaseBusiness className="h-3.5 w-3.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <span className="text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                      {modeLabel}
                    </span>
                    <h4 className="mt-0.5 text-[10.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-white leading-snug">
                      {item.title}
                    </h4>
                    <p className="mt-0.5 text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                      {employerName}
                    </p>
                  </div>
                </div>
                <div className="mt-2.5 pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onSelectJob({ id: item.id, title: item.title })}
                    className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 px-2.5 text-[10px] sm:text-[10.5px] font-bold text-white cursor-pointer shadow-2xs transition-opacity"
                  >
                    <span>التقديم بملفي المهني</span>
                    <ArrowLeft className="h-3 w-3 text-white" aria-hidden="true" />
                  </button>
                  <Link
                    to={localePath(language, `/careers/${encodeURIComponent(item.slug)}`)}
                    className="inline-flex items-center gap-0.5 text-[10px] sm:text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline"
                  >
                    <span>التفاصيل</span>
                    <ArrowUpLeft className="h-3 w-3" aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </SummarySectionCard>
  );
}

export function CareerSkillDevelopmentPanel({
  skillsCount,
}: {
  skillsCount: number;
}) {
  const { language } = useTranslation();
  const tracks = [
    {
      id: 'sk-1',
      title: 'صياغة السيرة الذاتية الأكاديمية والمهنية (ATS-Ready)',
      status: skillsCount > 0 ? `${skillsCount} مهارات مسجلة` : 'مقترح للبدء',
      href: localePath(language, '/tools'),
    },
    {
      id: 'sk-2',
      title: 'تطوير المهارات والدورات العالمية المجانية',
      status: 'دليل الدورات المنشورة',
      href: localePath(language, '/courses'),
    },
  ];

  return (
    <SummarySectionCard title="تطوير مهاراتي المهنية" icon={Sparkles} metaLabel="جاهزية المسار">
      <div className="grid gap-2.5 sm:grid-cols-2">
        {tracks.map((t) => (
          <article
            key={t.id}
            className="flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/35 dark:hover:border-[#38C6D4]/40 p-2.5 sm:p-3 transition-all"
          >
            <div className="flex min-w-0 flex-1 items-start gap-2.5">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white shadow-2xs">
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                  {t.status}
                </span>
                <h4 className="mt-0.5 text-[10.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-white leading-snug">
                  {t.title}
                </h4>
              </div>
            </div>
            <Link
              to={t.href}
              className="mn-workspace-btn-sm shrink-0 inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-white dark:bg-[#10264A] px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-white hover:bg-gradient-to-l hover:from-[#142B5F] hover:via-[#133A6A] hover:to-[#0E7C86] hover:text-white hover:border-transparent transition-all"
            >
              <span>فتح</span>
              <ArrowUpLeft className="h-3 w-3" aria-hidden="true" />
            </Link>
          </article>
        ))}
      </div>
    </SummarySectionCard>
  );
}

/**
 * V8.0 / V9.0 Smart Academic Profile Card — placed at the TOP of رحلتي الدراسية
 * Shows real completion %, core summary, and expandable progressive editor with real error handling.
 */
export function AcademicProfileSummaryCard({
  studentId,
  initialProfile,
  onSaveProfile,
  saving = false,
  defaultExpanded = false,
}: {
  studentId?: string;
  initialProfile?: Partial<AcademicProfileDraft> | null;
  onSaveProfile?: (profile: AcademicProfileDraft) => Promise<void> | void;
  saving?: boolean;
  defaultExpanded?: boolean;
} = {}) {
  const storedFallback = useMemo(
    () =>
      readStudentJson<AcademicProfileDraft>(studentId, 'academic_profile', {
        qualification: '',
        gpa: '',
        gpaScale: '4.00',
        englishTest: '',
        targetDegree: '',
        nationality: '',
        residenceCountry: '',
        preferredMajors: '',
        preferredCountries: '',
        fundingPreference: '',
        languages: '',
      }),
    [studentId],
  );

  const [expanded, setExpanded] = useState(defaultExpanded);
  const [qualification, setQualification] = useState(
    initialProfile?.qualification ?? storedFallback.qualification ?? '',
  );
  const [gpa, setGpa] = useState(initialProfile?.gpa ?? storedFallback.gpa ?? '');
  const [gpaScale, setGpaScale] = useState(initialProfile?.gpaScale ?? storedFallback.gpaScale ?? '4.00');
  const [englishTest, setEnglishTest] = useState(
    initialProfile?.englishTest ?? storedFallback.englishTest ?? '',
  );
  const [targetDegree, setTargetDegree] = useState(
    initialProfile?.targetDegree ?? storedFallback.targetDegree ?? '',
  );
  const [nationality, setNationality] = useState(
    initialProfile?.nationality ?? storedFallback.nationality ?? '',
  );
  const [preferredMajors, setPreferredMajors] = useState(
    initialProfile?.preferredMajors ?? storedFallback.preferredMajors ?? '',
  );
  const [preferredCountries, setPreferredCountries] = useState(
    initialProfile?.preferredCountries ?? storedFallback.preferredCountries ?? '',
  );
  const [fundingPreference, setFundingPreference] = useState(
    initialProfile?.fundingPreference ?? storedFallback.fundingPreference ?? '',
  );
  const [languages, setLanguages] = useState(
    initialProfile?.languages ?? storedFallback.languages ?? '',
  );
  const [savedNotice, setSavedNotice] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const currentDraft: AcademicProfileDraft = useMemo(
    () => ({
      qualification: qualification.trim(),
      gpa: gpa.trim(),
      gpaScale: gpaScale || '4.00',
      englishTest: englishTest.trim(),
      targetDegree: targetDegree.trim(),
      nationality: nationality.trim(),
      preferredMajors: preferredMajors.trim(),
      preferredCountries: preferredCountries.trim(),
      fundingPreference: fundingPreference.trim(),
      languages: languages.trim(),
    }),
    [
      qualification,
      gpa,
      gpaScale,
      englishTest,
      targetDegree,
      nationality,
      preferredMajors,
      preferredCountries,
      fundingPreference,
      languages,
    ],
  );

  const completion = useMemo(
    () => computeAcademicProfileCompletion(currentDraft),
    [currentDraft],
  );

  const inputClass =
    'w-full rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-1.5 text-[11px] sm:text-[12px] font-medium text-[#142B5F] dark:text-white placeholder:text-[#5C707C]/70 dark:placeholder:text-[#9BB4C7]/70 outline-none focus:border-[#0E7C86] dark:focus:border-[#38C6D4] focus:bg-white dark:focus:bg-[#111E38] transition-colors';

  const handleSave = async () => {
    setSaveError(null);
    setSavedNotice(false);
    writeStudentJson(studentId, 'academic_profile', currentDraft);
    try {
      await onSaveProfile?.(currentDraft);
      setSavedNotice(true);
    } catch (err) {
      setSaveError(
        err instanceof Error
          ? err.message
          : 'تعذر حفظ الملف الأكاديمي على الخادم. تم الاحتفاظ بمسودتك محلياً، حاول مجدداً.',
      );
    }
  };

  return (
    <SummarySectionCard
      title="ملفي الأكاديمي"
      icon={GraduationCap}
      metaLabel={`اكتمال ${completion.percentage}%`}
      action={
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#142B5F] hover:bg-[#0E7C86] px-2.5 text-[10px] sm:text-[11px] font-bold text-white cursor-pointer transition-colors whitespace-nowrap"
        >
          <span>{expanded ? 'إخفاء التعديل' : 'عرض وتحديث ملفي الأكاديمي'}</span>
          <ChevronDown
            className={`h-3.5 w-3.5 text-white transition-transform ${expanded ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>
      }
    >
      {/* Compact Overview Bar */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] sm:text-[11px]">
          <span className="font-bold text-[#142B5F] dark:text-[#EDF5F5]">
            {completion.filledCount} من {completion.totalCount} بيانات أساسية مكتملة
          </span>
          {completion.missingKeyFields[0] ? (
            <span className="font-semibold text-[#0E7C86] dark:text-[#38C6D4]">
              ينقصك: {completion.missingKeyFields[0].label}
            </span>
          ) : (
            <span className="font-bold text-[#0E7C86] dark:text-[#38C6D4]">✓ الملف الأساسي مكتمل</span>
          )}
        </div>

        {/* Summary Chips */}
        <div className="flex flex-wrap gap-1.5">
          {[
            { label: 'الجنسية', value: currentDraft.nationality },
            { label: 'المؤهل', value: currentDraft.qualification },
            {
              label: 'المعدل',
              value: currentDraft.gpa ? `${currentDraft.gpa} / ${currentDraft.gpaScale}` : '',
            },
            { label: 'الهدف', value: currentDraft.targetDegree },
            { label: 'الدول', value: currentDraft.preferredCountries },
            { label: 'اللغة', value: currentDraft.englishTest },
          ]
            .filter((chip) => Boolean(chip.value))
            .map((chip) => (
              <span
                key={chip.label}
                className="inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2 py-0.5 text-[10px] font-bold text-[#142B5F] dark:text-[#EDF5F5]"
              >
                <span className="text-[#5C707C] dark:text-[#9BB4C7] font-semibold">{chip.label}:</span>
                <span>{chip.value}</span>
              </span>
            ))}
          {completion.filledCount === 0 && (
            <p className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
              أضف مؤهلك ومعدلك والدول والتخصصات المفضلة لتفعيل مطابقة المنح والفرص وإعادة استخدام بياناتك تلقائياً في الخدمات.
            </p>
          )}
        </div>
      </div>

      {/* Expandable Progressive Form */}
      {expanded && (
        <div className="mt-3 pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 space-y-2.5">
          <div className="grid gap-2.5 sm:grid-cols-2">
            <label className="block">
              <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                الجنسية
              </span>
              <input
                type="text"
                value={nationality}
                placeholder="مثال: اليمن / مصر / الأردن"
                onChange={(e) => {
                  setNationality(e.target.value);
                  setSavedNotice(false);
                }}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                المؤهل الأكاديمي والتخصص الحالي
              </span>
              <input
                type="text"
                value={qualification}
                placeholder="مثال: بكالوريوس علوم الحاسوب أو ثانوية عامة"
                onChange={(e) => {
                  setQualification(e.target.value);
                  setSavedNotice(false);
                }}
                className={inputClass}
              />
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block">
                <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  المعدل التراكمي
                </span>
                <input
                  type="text"
                  value={gpa}
                  placeholder="مثال: 3.75"
                  onChange={(e) => {
                    setGpa(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={`${inputClass} font-bold tabular-nums`}
                />
              </label>
              <label className="block">
                <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  مقياس المعدل
                </span>
                <select
                  value={gpaScale}
                  onChange={(e) => {
                    setGpaScale(e.target.value);
                    setSavedNotice(false);
                  }}
                  className={`${inputClass} font-semibold cursor-pointer`}
                >
                  <option value="4.00">من 4.00</option>
                  <option value="5.00">من 5.00</option>
                  <option value="100">من 100%</option>
                </select>
              </label>
            </div>

            <label className="block">
              <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                المرحلة الدراسية المطلوبة
              </span>
              <input
                type="text"
                value={targetDegree}
                placeholder="مثال: بكالوريوس / ماجستير / دكتوراه"
                onChange={(e) => {
                  setTargetDegree(e.target.value);
                  setSavedNotice(false);
                }}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                التخصصات المفضلة
              </span>
              <input
                type="text"
                value={preferredMajors}
                placeholder="مثال: الذكاء الاصطناعي، الهندسة المدنية، الطب"
                onChange={(e) => {
                  setPreferredMajors(e.target.value);
                  setSavedNotice(false);
                }}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                الدول المفضلة للدراسة
              </span>
              <input
                type="text"
                value={preferredCountries}
                placeholder="مثال: الصين، ألمانيا، بريطانيا، تركيا"
                onChange={(e) => {
                  setPreferredCountries(e.target.value);
                  setSavedNotice(false);
                }}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                مستوى اللغة والاختبارات المعتمدة
              </span>
              <input
                type="text"
                value={englishTest}
                placeholder="مثال: IELTS 6.5 أو TOEFL 90 أو قيد التحضير"
                onChange={(e) => {
                  setEnglishTest(e.target.value);
                  setSavedNotice(false);
                }}
                className={inputClass}
              />
            </label>

            <label className="block">
              <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                تفضيل التمويل
              </span>
              <select
                value={fundingPreference}
                onChange={(e) => {
                  setFundingPreference(e.target.value);
                  setSavedNotice(false);
                }}
                className={`${inputClass} font-semibold cursor-pointer`}
              >
                <option value="">اختر تفضيل التمويل</option>
                <option value="تمويل كامل">تمويل كامل فقط</option>
                <option value="تمويل كامل أو جزئي">تمويل كامل أو جزئي</option>
                <option value="أي تمويل / قبول ذاتي">أي خيار متاح</option>
              </select>
            </label>
          </div>

          <label className="block">
            <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
              لغات إضافية أو ملاحظات أكاديمية (اختياري)
            </span>
            <input
              type="text"
              value={languages}
              placeholder="مثال: العربية (أم)، الإنجليزية (جيد جداً)، الصينية (HSK 3)"
              onChange={(e) => {
                setLanguages(e.target.value);
                setSavedNotice(false);
              }}
              className={inputClass}
            />
          </label>

          {saveError && (
            <div role="alert" className="rounded-lg border border-rose-300/60 bg-rose-50/80 dark:bg-rose-950/30 px-3 py-2 text-[10.5px] font-bold text-rose-800 dark:text-rose-200">
              {saveError}
            </div>
          )}

          <div className="pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex flex-wrap items-center justify-between gap-2">
            <span
              className={`text-[10px] sm:text-[10.5px] font-semibold ${
                savedNotice
                  ? 'text-[#0E7C86] dark:text-[#38C6D4]'
                  : 'text-[#5C707C] dark:text-[#9BB4C7]'
              }`}
            >
              {savedNotice
                ? '✓ تم حفظ بيانات ملفك الأكاديمي وتحديث المطابقة'
                : 'يُستخدم هذا الملف لترشيح المنح وإعادة تعبئة طلبات الخدمات دون تكرار.'}
            </span>
            <button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-3 text-[10.5px] font-bold text-white cursor-pointer shadow-2xs transition-colors disabled:opacity-50"
            >
              {saving && <RefreshCw className="h-3 w-3 animate-spin text-white" aria-hidden="true" />}
              <span>حفظ الملف الأكاديمي</span>
            </button>
          </div>
        </div>
      )}
    </SummarySectionCard>
  );
}

/**
 * Section 15 of Brief: التقويم والمهام (Real Tracker Deadlines + Per-Student Custom Tasks)
 */
interface StudentCustomTask {
  id: string;
  title: string;
  date: string;
  done: boolean;
}

export function StudentCalendarTasksPanel({
  trackers,
  studentId,
}: {
  trackers: readonly StudentApplicationTrackerDto[];
  studentId?: string;
}) {
  const { language } = useTranslation();
  const [customTasks, setCustomTasks] = useState<StudentCustomTask[]>(() =>
    readStudentJson<StudentCustomTask[]>(studentId, 'calendar_tasks', []),
  );
  const [newTaskTitle, setNewTaskTitle] = useState('');

  const persistTasks = (updater: (prev: StudentCustomTask[]) => StudentCustomTask[]) => {
    setCustomTasks((prev) => {
      const next = updater(prev);
      writeStudentJson(studentId, 'calendar_tasks', next);
      return next;
    });
  };

  const addTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    persistTasks((prev) => [
      { id: `cal-${Date.now()}`, title: newTaskTitle.trim(), date: 'تذكير شخصي', done: false },
      ...prev,
    ]);
    setNewTaskTitle('');
  };

  return (
    <SummarySectionCard title="التقويم والمواعيد والمهام" icon={CalendarClock} metaLabel="مواعيدي">
      <form onSubmit={addTask} className="mb-3 flex items-center gap-2">
        <input
          type="text"
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
          placeholder="أضف تذكيرًا أو مهمة شخصية جديدة..."
          className="flex-1 h-8 sm:h-9 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 text-[11px] sm:text-[11.5px] font-medium text-[#142B5F] dark:text-white placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] outline-none focus:border-[#0E7C86] dark:focus:border-[#38C6D4] focus:bg-white dark:focus:bg-[#111E38] transition-colors"
        />
        <button
          type="submit"
          className="mn-workspace-btn-sm shrink-0 inline-flex items-center gap-1 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 px-3 text-[10.5px] font-bold text-white cursor-pointer shadow-2xs transition-opacity"
        >
          <Plus className="h-3.5 w-3.5 text-white" aria-hidden="true" />
          <span>إضافة</span>
        </button>
      </form>

      {trackers.length === 0 && customTasks.length === 0 ? (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لا توجد مواعيد أو مهام مسجلة حالياً. أضف مهمتك الأولى من الأعلى أو ابدأ متابعة منحة لتظهر مواعيدها هنا تلقائياً.
          </p>
          <Link
            to={localePath(language, '/scholarships')}
            className="mn-workspace-btn-sm mt-2.5 inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/32 dark:border-[#38C6D4]/35 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5]"
          >
            <span>استكشف المنح</span>
            <ArrowUpLeft className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
          </Link>
        </div>
      ) : (
        <div className="space-y-2">
          {trackers.map((t) => (
            <div
              key={t.id}
              className="mn-summary-start-bar relative overflow-hidden flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2"
            >
              <div className="min-w-0">
                <span className="text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                  موعد منحة
                </span>
                <h4 className="text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-white truncate">
                  {t.owner?.displayName || 'ملف تقديم منحة'}
                </h4>
              </div>
              <span className="shrink-0 text-[9.5px] sm:text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums">
                {t.deadlineAt
                  ? new Date(t.deadlineAt).toLocaleDateString('ar', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })
                  : 'متجدد'}
              </span>
            </div>
          ))}

          {customTasks.map((task) => (
            <label
              key={task.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/30 px-3 py-2 cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2 min-w-0">
                <input
                  type="checkbox"
                  checked={task.done}
                  onChange={() =>
                    persistTasks((prev) =>
                      prev.map((item) =>
                        item.id === task.id ? { ...item, done: !item.done } : item,
                      ),
                    )
                  }
                  className="h-3.5 w-3.5 rounded accent-[#0E7C86] cursor-pointer shrink-0"
                />
                <span
                  className={`text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-white ${
                    task.done ? 'line-through opacity-55' : ''
                  }`}
                >
                  {task.title}
                </span>
              </div>
              <span className="shrink-0 text-[9.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] tabular-nums">
                {task.date}
              </span>
            </label>
          ))}
        </div>
      )}
    </SummarySectionCard>
  );
}

/**
 * Section 17 of Brief: الدعم والمساعدة (مركز المساعدة + تذاكري الخاصة بحساب الطالب)
 */
interface SupportTicketItem {
  id: string;
  subject: string;
  category: string;
  status: string;
  updatedAt: string;
}

export function StudentSupportCenterPanel({ studentId }: { studentId?: string } = {}) {
  const [subTab, setSubTab] = useState<'FAQ' | 'TICKETS'>('FAQ');
  const [tickets, setTickets] = useState<SupportTicketItem[]>(() =>
    readStudentJson<SupportTicketItem[]>(studentId, 'support_tickets', []),
  );
  const [subject, setSubject] = useState('');

  const faqs = [
    {
      q: 'ما الفرق بين حفظ المنحة في «محفوظاتي» وفتح «ملف تقديم» في فرصي؟',
      a: 'المحفوظات للاطلاع السريع والمقارنة، بينما ملف التقديم ينشئ لك قائمة مهام وربط مستندات ومواعيد نهائية مخصصة.',
    },
    {
      q: 'هل تُرسل مستنداتي تلقائياً للجامعات عند رفعها؟',
      a: 'لا، مستنداتك خاصة بك تماماً داخل حسابك ولا تُفعل للمراجعة الأكاديمية إلا بموافقتك الصريحة.',
    },
    {
      q: 'كيف أؤكد الحجز المؤقت للاستشارة الأكاديمية؟',
      a: 'من قسم «طلباتي» اختر الطلب ثم راجع الفاتورة المرتبطة لإتمام التأكيد قبل انتهاء مهلة الحجز المؤقت.',
    },
  ];

  const handleCreateTicket = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;
    setTickets((prev) => {
      const next: SupportTicketItem[] = [
        {
          id: `TCK-${101 + prev.length}`,
          subject: subject.trim(),
          category: 'استفسار أكاديمي',
          status: 'تم الاستلام',
          updatedAt: 'الآن',
        },
        ...prev,
      ];
      writeStudentJson(studentId, 'support_tickets', next);
      return next;
    });
    setSubject('');
  };

  return (
    <SummarySectionCard
      title="الدعم والمساعدة الطلابية"
      icon={HelpCircle}
      metaLabel="خدمة الطلاب"
    >
      <div className="mb-2.5 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          aria-pressed={subTab === 'FAQ'}
          onClick={() => setSubTab('FAQ')}
          className="mn-student-subtab-btn inline-flex items-center justify-center gap-1 transition-all cursor-pointer"
        >
          <HelpCircle
            className={`h-3 w-3 shrink-0 ${subTab === 'FAQ' ? 'text-white' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`}
            aria-hidden="true"
          />
          <span>مركز المساعدة</span>
        </button>
        <button
          type="button"
          aria-pressed={subTab === 'TICKETS'}
          onClick={() => setSubTab('TICKETS')}
          className="mn-student-subtab-btn inline-flex items-center justify-center gap-1 transition-all cursor-pointer tabular-nums"
        >
          <MessageSquare
            className={`h-3 w-3 shrink-0 ${subTab === 'TICKETS' ? 'text-white' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`}
            aria-hidden="true"
          />
          <span>تذاكري ({tickets.length})</span>
        </button>
      </div>

      {subTab === 'FAQ' ? (
        <div className="space-y-2">
          {faqs.map((item) => (
            <article
              key={item.q}
              className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-2.5 sm:p-3"
            >
              <h4 className="text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-white leading-snug">
                {item.q}
              </h4>
              <p className="mt-1 text-[10px] sm:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                {item.a}
              </p>
            </article>
          ))}
        </div>
      ) : (
        <div className="space-y-2.5">
          <form onSubmit={handleCreateTicket} className="flex items-center gap-2">
            <input
              type="text"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="اكتب عنوان استفسارك أو المشكلة..."
              className="flex-1 h-8 sm:h-9 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 text-[11px] sm:text-[11.5px] font-medium text-[#142B5F] dark:text-white placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] outline-none focus:border-[#0E7C86] dark:focus:border-[#38C6D4] focus:bg-white dark:focus:bg-[#111E38] transition-colors"
            />
            <button
              type="submit"
              className="mn-workspace-btn-sm shrink-0 inline-flex items-center gap-1 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 px-3 text-[10.5px] font-bold text-white cursor-pointer shadow-2xs transition-opacity"
            >
              <Send className="h-3 w-3 text-white" aria-hidden="true" />
              <span>إرسال</span>
            </button>
          </form>

          {tickets.length === 0 ? (
            <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
              <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                لا توجد تذاكر دعم مفتوحة حالياً. يمكنك إرسال استفسارك من الحقل أعلاه.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {tickets.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-2.5 sm:p-3"
                >
                  <div className="min-w-0 flex-1">
                    <span className="text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums">
                      #{t.id} · {t.category} · {t.updatedAt}
                    </span>
                    <h4 className="mt-0.5 text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-white">
                      {t.subject}
                    </h4>
                  </div>
                  <span className="shrink-0 text-[9.5px] sm:text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </SummarySectionCard>
  );
}

function normalizeArabicSearch(text: string): string {
  return text
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u0652]/g, '')
    .trim();
}

/**
 * V8.0 Unified Account Search Modal (Section 52)
 */
export function AccountQuickSearchModal({
  open,
  onClose,
  dashboard,
  trackers = [],
  savedItems,
  courses,
  requests = [],
  onSelectTab,
  onNavigateTab,
  onOpenRequest,
}: {
  open: boolean;
  onClose: () => void;
  dashboard?: StudentDashboardSummaryDto;
  trackers?: readonly StudentApplicationTrackerDto[];
  savedItems?: readonly StudentSavedItemDto[];
  courses?: StudentDashboardSummaryDto['courseEnrollments'];
  requests?: readonly StudentServiceRequestDto[];
  onSelectTab?: (tab: StudentWorkspaceTab) => void;
  onNavigateTab?: (tab: StudentWorkspaceTab) => void;
  onOpenRequest?: (requestId: string) => void;
}) {
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'ALL' | 'JOURNEY' | 'SERVICES' | 'LEARNING' | 'VAULT'>('ALL');

  if (!open) return null;

  const resolvedSaved = savedItems ?? dashboard?.savedItems ?? [];
  const resolvedCourses = courses ?? dashboard?.courseEnrollments ?? [];
  const resolvedCertificates = dashboard?.certificates ?? [];
  const handleSelectTab = onSelectTab ?? onNavigateTab ?? (() => {});

  const q = normalizeArabicSearch(query);
  const matches = (value?: string | null) =>
    !q || normalizeArabicSearch(value || '').includes(q);

  const matchedTrackers =
    scope === 'ALL' || scope === 'JOURNEY'
      ? (trackers ?? []).filter(
          (t) =>
            matches(t.owner?.displayName) ||
            matches(typeof t.ownerSnapshot?.displayName === 'string' ? t.ownerSnapshot.displayName : '') ||
            matches(t.stage),
        )
      : [];
  const matchedRequests =
    scope === 'ALL' || scope === 'SERVICES'
      ? (requests ?? []).filter(
          (r) =>
            matches(r.publicId) ||
            matches(r.serviceId) ||
            matches(typeof r.requestParameters?.serviceTitle === 'string' ? r.requestParameters.serviceTitle : ''),
        )
      : [];
  const matchedCourses =
    scope === 'ALL' || scope === 'LEARNING'
      ? (resolvedCourses ?? []).filter((c) => matches(c.courseName))
      : [];
  const matchedCertificates =
    scope === 'ALL' || scope === 'LEARNING'
      ? resolvedCertificates.filter(
          (c) => matches(c.courseDisplayName) || matches(c.serialNumber) || matches(c.publicId),
        )
      : [];
  const matchedSaved =
    scope === 'ALL' || scope === 'VAULT'
      ? (resolvedSaved ?? []).filter((s) => matches(s.displayName) || matches(s.entityId))
      : [];

  const totalMatches =
    matchedTrackers.length +
    matchedRequests.length +
    matchedCourses.length +
    matchedCertificates.length +
    matchedSaved.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="البحث الموحد داخل حسابي"
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/55 p-3 pt-12 backdrop-blur-xs font-['Cairo',sans-serif]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 bg-white dark:bg-[#10264A] p-3.5 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
          <div className="flex items-center gap-2">
            <SummarySectionIcon icon={Search} />
            <h3 className="text-[13px] font-bold text-[#142B5F] dark:text-white">
              البحث الموحد في حسابي
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق البحث"
            className="mn-workspace-btn-sm grid h-7 w-7 place-items-center rounded-lg text-[#5C707C] dark:text-[#9BB4C7] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-2.5 relative">
          <input
            type="search"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="ابحث بالاسم أو الرقم المرجعي في تقديماتك وطلباتك ودوراتك ومحفوظاتك..."
            className="w-full h-9 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 pr-8 pl-3 text-[11.5px] font-medium text-[#142B5F] dark:text-white placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] outline-none focus:border-[#0E7C86] dark:focus:border-[#38C6D4]"
          />
          <Search className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" />
        </div>

        <div className="mt-2 flex flex-wrap gap-1">
          {[
            { id: 'ALL' as const, label: 'الكل' },
            { id: 'JOURNEY' as const, label: 'رحلتي' },
            { id: 'SERVICES' as const, label: 'خدماتي' },
            { id: 'LEARNING' as const, label: 'تعلمي' },
            { id: 'VAULT' as const, label: 'محفوظاتي' },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setScope(pill.id)}
              className={`rounded-lg px-2 py-1 text-[10px] font-bold cursor-pointer transition-colors ${
                scope === pill.id
                  ? 'bg-[#142B5F] text-white'
                  : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#DCE7F0]'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="mt-3 max-h-72 overflow-y-auto space-y-1.5">
          {totalMatches === 0 ? (
            <p className="py-6 text-center text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
              لا توجد نتائج مطابقة داخل حسابك لهذه العبارة.
            </p>
          ) : (
            <>
              {matchedTrackers.slice(0, 4).map((t) => (
                <button
                  key={`tr-${t.id}`}
                  type="button"
                  onClick={() => {
                    handleSelectTab('OPPORTUNITIES');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-right hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/40 cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                    {t.owner?.displayName || 'ملف تقديم منحة'}
                  </span>
                  <span className="shrink-0 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">رحلتي الدراسية</span>
                </button>
              ))}
              {matchedRequests.slice(0, 4).map((r) => (
                <button
                  key={`rq-${r.id}`}
                  type="button"
                  onClick={() => {
                    if (onOpenRequest) onOpenRequest(r.id);
                    else handleSelectTab('SERVICES');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-right hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/40 cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                    {typeof r.requestParameters?.serviceTitle === 'string'
                      ? `${r.requestParameters.serviceTitle} · ${r.publicId}`
                      : `طلب خدمة #${r.publicId}`}
                  </span>
                  <span className="shrink-0 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">خدماتي</span>
                </button>
              ))}
              {matchedCourses.slice(0, 4).map((c) => (
                <button
                  key={`cr-${c.courseId}`}
                  type="button"
                  onClick={() => {
                    handleSelectTab('LEARNING');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-right hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/40 cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                    {c.courseName}
                  </span>
                  <span className="shrink-0 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">تعلمي</span>
                </button>
              ))}
              {matchedCertificates.slice(0, 3).map((cert) => (
                <button
                  key={`ct-${cert.id}`}
                  type="button"
                  onClick={() => {
                    handleSelectTab('LEARNING');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-right hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/40 cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                    شهادة: {cert.courseDisplayName}
                  </span>
                  <span className="shrink-0 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">شهاداتي</span>
                </button>
              ))}
              {matchedSaved.slice(0, 4).map((s) => (
                <button
                  key={`sv-${s.id}`}
                  type="button"
                  onClick={() => {
                    handleSelectTab('VAULT');
                    onClose();
                  }}
                  className="w-full flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-right hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/40 cursor-pointer transition-colors"
                >
                  <span className="text-[11px] font-bold text-[#142B5F] dark:text-white truncate">
                    {s.displayName || s.entityId}
                  </span>
                  <span className="shrink-0 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">محفوظاتي</span>
                </button>
              ))}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
