import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  Activity,
  ArrowUpLeft,
  Award,
  BookOpen,
  BookOpenText,
  Bookmark,
  Briefcase,
  Building2,
  Calendar,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coins,
  ExternalLink,
  FileCheck,
  FileText,
  Globe2,
  GraduationCap,
  Info,
  Landmark,
  Languages,
  LayoutGrid,
  MapPin,
  PenTool,
  School,
  Send,
  Share2,
  Shield,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import type { Scholarship, Service, FavoriteToggleMeta } from '../types';
import {
  buildScholarshipDetailViewModel,
  type MajorDegreeTabView,
  type QuickInfoCard,
  type ScholarshipDetailViewModel,
} from './scholarshipDetailViewModel';

const SECTION_CARD_CLASS =
  'relative w-full bg-white dark:bg-[#10264A] rounded-2xl p-3.5 sm:p-4 md:p-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden mn-panel';

const DOC_ICONS = [
  Globe2,
  GraduationCap,
  FileText,
  PenTool,
  Users,
  Building2,
  Activity,
  Shield,
  FileCheck,
];

function OfficialSectionHeader({
  id,
  icon: Icon,
  title,
  dir = 'rtl',
  level = 3,
}: {
  id?: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  dir?: 'rtl' | 'ltr';
  level?: 2 | 3 | 4;
}) {
  const Heading = level === 2 ? 'h2' : level === 3 ? 'h3' : 'h4';
  const underlineGradient =
    dir === 'ltr'
      ? 'bg-[linear-gradient(90deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(90deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]'
      : 'bg-[linear-gradient(270deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]';

  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/32 dark:via-[#DFC276]/35 to-transparent"
      />
      <div
        id={id}
        className="scroll-mt-28 flex items-center justify-start ps-[27%] sm:ps-[28%] md:ps-[38%] mb-3.5 md:mb-4"
      >
        <div className="inline-flex items-center gap-2 md:gap-2.5 min-w-0 max-w-full">
          <span
            aria-hidden="true"
            className="relative overflow-hidden w-6.5 h-6.5 md:w-7.5 md:h-7.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(20,43,95,0.2)]"
          >
            <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 md:w-2.25 md:h-2.25 bg-[#DFC276] rounded-bl-[4px]" />
            <Icon className="w-3.25 h-3.25 md:w-3.75 md:h-3.75 relative z-10 text-[#DFC276]" />
          </span>
          <span className="inline-flex flex-col items-start min-w-0">
            <Heading className="text-[13.5px] sm:text-[14px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug tracking-tight text-start">
              {title}
            </Heading>
            <span
              aria-hidden="true"
              className={`w-full min-w-[68px] h-[1.5px] mt-1 rounded-full ${underlineGradient}`}
            />
          </span>
        </div>
      </div>
    </>
  );
}

function QuickInfoIcon({ id }: { id: QuickInfoCard['id'] }) {
  if (id === 'country') return <Globe2 className="w-4 h-4 md:w-5 md:h-5" />;
  if (id === 'degrees') return <GraduationCap className="w-4 h-4 md:w-5 md:h-5" />;
  if (id === 'deadline' || id === 'academicYear') return <CalendarClock className="w-4 h-4 md:w-5 md:h-5" />;
  if (id === 'fundingType') return <Award className="w-4 h-4 md:w-5 md:h-5" />;
  if (id === 'studyLanguage') return <Languages className="w-4 h-4 md:w-5 md:h-5" />;
  if (id === 'status') return <Info className="w-4 h-4 md:w-5 md:h-5" />;
  return <Landmark className="w-4 h-4 md:w-5 md:h-5" />;
}

function MarkdownProse({ value }: { value: string }) {
  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        table: ({ children }) => (
          <div className="overflow-x-auto">
            <table className="w-full">{children}</table>
          </div>
        ),
        td: ({ children }) => <td className="p-2 border border-[#142B5F]/12 dark:border-[#7EAEE5]/24">{children}</td>,
        th: ({ children }) => (
          <th className="p-2 border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70">
            {children}
          </th>
        ),
        ul: ({ children }) => <ul className="list-disc ps-4 space-y-1">{children}</ul>,
        ol: ({ children }) => <ol className="list-decimal ps-4 space-y-1">{children}</ol>,
        a: ({ href, children }) =>
          href && /^https?:\/\//i.test(href) ? (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="underline text-[#0E7C86] dark:text-[#34BFC9]"
            >
              {children}
            </a>
          ) : (
            <span>{children}</span>
          ),
      }}
    >
      {value}
    </ReactMarkdown>
  );
}

function resolvePreferredDegreeLevelForTab(
  tabId: MajorDegreeTabView['id'] | undefined,
  scholarshipDegrees: string[] = [],
): 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP' | undefined {
  if (tabId === 'bachelor') return 'BACHELOR';
  if (tabId === 'master') return 'MASTER';
  if (tabId === 'phd') return 'DOCTORATE';
  if (tabId === 'fellowship') return 'FELLOWSHIP';
  const joined = scholarshipDegrees.join(' ').toLowerCase();
  if (/بكالوريوس|bachelor/.test(joined)) return 'BACHELOR';
  if (/ماجستير|master/.test(joined)) return 'MASTER';
  if (/دكتوراه|دكتوراة|phd|doctor/.test(joined)) return 'DOCTORATE';
  if (/زمال|fellow/.test(joined)) return 'FELLOWSHIP';
  return undefined;
}

const INITIAL_MAJORS_VISIBLE = 12;

function ScholarshipMajorsSection({
  majors,
  scholarshipKey,
  scholarshipDegrees,
  title,
  dir,
  onOpenMajor,
  openMajorAriaLabel,
}: {
  majors: NonNullable<ScholarshipDetailViewModel['majors']>;
  scholarshipKey: string;
  scholarshipDegrees?: string[];
  title: string;
  dir: 'rtl' | 'ltr';
  onOpenMajor?: (majorId: string, preferredDegreeLevel?: string) => void;
  openMajorAriaLabel: (label: string) => string;
}) {
  const [activeTab, setActiveTab] = useState<MajorDegreeTabView['id']>(majors.tabs[0]?.id ?? 'general');
  const [expandedGroups, setExpandedGroups] = useState<Record<string, boolean>>({});
  const isRtl = dir === 'rtl';

  useEffect(() => {
    setActiveTab(majors.tabs[0]?.id ?? 'general');
    setExpandedGroups({});
  }, [scholarshipKey, majors.tabs]);

  const currentTab = majors.tabs.find((tab) => tab.id === activeTab) ?? majors.tabs[0];
  const preferredDegreeLevel = resolvePreferredDegreeLevelForTab(currentTab?.id, scholarshipDegrees);

  return (
    <div className={SECTION_CARD_CLASS} dir={dir}>
      <OfficialSectionHeader id="scholarship-majors" icon={BookOpen} title={title} dir={dir} />

      {majors.showDegreeTabs && (
        <div className="flex gap-1.5 md:gap-2 mb-3.5 md:mb-4 overflow-x-auto hide-scrollbar pb-0.5">
          {majors.tabs.map((tab) => {
            const isActive = currentTab.id === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  setExpandedGroups({});
                }}
                className={`px-3.5 md:px-5 py-1.5 md:py-2 text-[10.5px] sm:text-[11px] font-bold rounded-xl transition-all whitespace-nowrap border cursor-pointer font-['Cairo',sans-serif] ${
                  isActive
                    ? 'bg-[#142B5F] dark:bg-gradient-to-l dark:from-[#0E7C86] dark:to-[#18A5B2] text-white border-[#142B5F] dark:border-[#38C6D4]/70 shadow-[0_3px_10px_rgba(20,43,95,0.18)] dark:shadow-[0_3px_12px_rgba(14,124,134,0.35)]'
                    : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#5C707C] dark:text-[#9BB4C7] border-[#142B5F]/10 dark:border-[#38C6D4]/30 hover:border-[#0E7C86]/40 dark:hover:border-[#38C6D4]/65 hover:text-[#142B5F] dark:hover:text-[#38C6D4]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      )}

      {currentTab && (
      <div className="space-y-3.5 md:space-y-4">
        {currentTab.groups.map((langGroup, groupIdx) => {
          const groupKey = `${currentTab.id}:${langGroup.id}`;
          const isExpanded = Boolean(expandedGroups[groupKey]);
          const hasOverflow = langGroup.majors.length > INITIAL_MAJORS_VISIBLE;
          const visibleMajors =
            hasOverflow && !isExpanded
              ? langGroup.majors.slice(0, INITIAL_MAJORS_VISIBLE)
              : langGroup.majors;
          const remainingCount = langGroup.majors.length - INITIAL_MAJORS_VISIBLE;

          return (
            <div
              key={langGroup.id}
              className={groupIdx > 0 ? 'pt-3 md:pt-3.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22' : ''}
            >
              {langGroup.showHeader && (
                <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-5.5 h-5.5 rounded-md bg-[#142B5F] text-white flex items-center justify-center shrink-0 shadow-[0_2px_6px_rgba(20,43,95,0.16)]">
                      <Languages className="w-3 h-3 text-white" />
                    </span>
                    <h4 className="text-[11px] sm:text-xs md:text-[13px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug font-['Cairo',sans-serif]">
                      {langGroup.languageLabel}
                    </h4>
                  </div>
                  {langGroup.badge && (
                    <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/15 dark:border-[#34BFC9]/25 text-[9px] sm:text-[9.5px] font-bold text-[#0E7C86] dark:text-[#7FD4DE]">
                      {langGroup.badge}
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap gap-1.5 sm:gap-2 md:gap-2.5">
                {visibleMajors.map((major) => (
                  <button
                    key={`${langGroup.id}-${major.majorId || major.label}`}
                    type="button"
                    onClick={() => major.majorId && onOpenMajor?.(major.majorId, preferredDegreeLevel)}
                    aria-label={major.majorId ? openMajorAriaLabel(major.label) : undefined}
                    className={`inline-flex items-center gap-1.5 px-3 md:px-3.5 py-1.5 md:py-2 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[#203442] dark:text-[#E2ECF4] text-[10.5px] sm:text-[11px] font-bold rounded-xl transition-all group font-['Cairo',sans-serif] ${
                      major.majorId
                        ? 'hover:bg-[#DDEFF2]/45 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 hover:text-[#142B5F] dark:hover:text-white active:scale-95 cursor-pointer'
                        : 'cursor-default'
                    }`}
                  >
                    <span>{major.label}</span>
                    {major.majorId && (
                      <ArrowUpLeft className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-transform duration-200 -mr-0.5" />
                    )}
                  </button>
                ))}
              </div>

              {hasOverflow && (
                <div className="mt-3 flex justify-center">
                  <button
                    type="button"
                    onClick={() =>
                      setExpandedGroups((prev) => ({ ...prev, [groupKey]: !isExpanded }))
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-[#DDEFF2]/55 dark:hover:bg-[#152E56] border border-[#0E7C86]/30 dark:border-[#7EAEE5]/30 text-[#142B5F] dark:text-[#DFC276] text-[11px] sm:text-xs font-extrabold transition-all active:scale-95 cursor-pointer font-['Cairo',sans-serif]"
                  >
                    <span>
                      {isExpanded
                        ? isRtl
                          ? 'عرض أقل'
                          : 'Show less'
                        : isRtl
                          ? `عرض المزيد (+${remainingCount} تخصص)`
                          : `Show more (+${remainingCount})`}
                    </span>
                    {isExpanded ? (
                      <ChevronUp className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276]" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276]" />
                    )}
                  </button>
                </div>
              )}
            </div>
          );
        })}
      </div>
      )}

      {majors.notes && majors.notes.length > 0 && (
        <div className="mt-3.5 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 space-y-2">
          {majors.notes.map((note, idx) => (
            <div
              key={idx}
              className="relative overflow-hidden flex items-start gap-2 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 py-2.5 pl-3 pr-3.5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 right-0 bottom-2 w-[3px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]"
              />
              <Info className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0 mt-0.5" />
              <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#203442] dark:text-[#E2ECF4] leading-[1.8] font-['Cairo',sans-serif]">
                {String(note || '').replace(/\*\*/g, '')}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function ParticipatingUniversitiesSection({
  universities,
  country,
  title,
  dir,
  separator,
  onOpenUniversity,
}: {
  universities: NonNullable<ScholarshipDetailViewModel['participatingUniversities']>;
  country: string;
  title: string;
  dir: 'rtl' | 'ltr';
  separator: string;
  onOpenUniversity?: (universityId: string) => void;
}) {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [progress, setProgress] = useState({ ratio: 0.35, offset: 0 });

  const handleScroll = () => {
    const el = scrollRef.current;
    if (!el) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) {
      setProgress({ ratio: 1, offset: 0 });
      return;
    }
    const currentScroll = Math.abs(el.scrollLeft);
    const visibleRatio = Math.max(0.2, Math.min(1, el.clientWidth / el.scrollWidth));
    const offsetRatio = Math.max(
      0,
      Math.min(1 - visibleRatio, (currentScroll / maxScroll) * (1 - visibleRatio)),
    );
    setProgress({ ratio: visibleRatio, offset: offsetRatio });
  };

  return (
    <div className={SECTION_CARD_CLASS} dir={dir}>
      <OfficialSectionHeader
        id="scholarship-universities"
        icon={Landmark}
        title={title}
        dir={dir}
      />

      <div
        ref={scrollRef}
        onScroll={handleScroll}
        className="grid grid-rows-2 grid-flow-col auto-cols-[66%] sm:auto-cols-[198px] md:grid-rows-none md:grid-flow-row md:auto-cols-auto md:grid-cols-3 lg:grid-cols-4 gap-2 md:gap-3 overflow-x-auto md:overflow-visible pb-1.5 pt-0.5 scrollbar-none snap-x snap-mandatory items-stretch"
        data-mn-design="9856d4f1a6"
      >
        {universities.map((university) => (
          <button
            key={university.id}
            type="button"
            onClick={() => onOpenUniversity?.(university.id)}
            className="w-full h-full snap-start flex flex-col justify-between gap-2 md:gap-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/40 hover:shadow-[0_4px_12px_rgba(20,43,95,0.06)] p-2.5 md:p-3.5 text-start transition-all group cursor-pointer"
          >
            <div className="flex items-center gap-2 md:gap-2.5 min-w-0">
              <div className="w-6.5 h-6.5 md:w-7 md:h-7 rounded-full bg-gradient-to-br from-[#142B5F] via-[#134E76] to-[#0E7C86] text-white shadow-[0_2px_7px_rgba(20,43,95,0.18)] group-hover:from-[#0E7C86] group-hover:to-[#21A7B4] flex items-center justify-center shrink-0 transition-all">
                <School className="w-3.25 h-3.25 md:w-3.5 md:h-3.5 stroke-[2] text-white" />
              </div>

              <div className="flex-1 min-w-0">
                <div className="text-[10.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-tight truncate">
                  {university.name}
                </div>
                {university.nameEn && university.nameEn !== university.name && (
                  <div className="text-[8.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif] truncate mt-0.5">
                    {university.nameEn}
                  </div>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-1.5 pt-1.5 md:pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
              {university.city ? (
                <div className="inline-flex items-center gap-1 min-w-0 text-[8.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] truncate">
                  <MapPin className="w-2.5 h-2.5 md:w-3 md:h-3 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                  <span className="truncate">
                    {university.city}
                    {country ? `${separator} ${country}` : ''}
                  </span>
                </div>
              ) : (
                <span />
              )}

              <span className="px-2.5 py-0.5 rounded-full bg-[#DDEFF2]/90 dark:bg-[#0E7C86]/25 text-[#0E7C86] dark:text-[#7FD4DE] group-hover:bg-[#142B5F] group-hover:text-white text-[8.5px] font-bold inline-flex items-center gap-0.5 shrink-0 transition-colors">
                <span>{dir === 'ltr' ? 'Open' : 'فتح'}</span>
                <ArrowUpLeft className="w-2.5 h-2.5 md:w-3 md:h-3" />
              </span>
            </div>
          </button>
        ))}
      </div>

      <div className="pt-2 px-1 md:hidden">
        <progress
          value={Math.min(100, Math.max(0, Math.round((progress.offset + progress.ratio) * 100)))}
          max={100}
          aria-label={dir === 'ltr' ? 'Scroll progress' : 'تقدم التمرير'}
          className="mn-workspace-progress w-full h-[4px]"
        />
      </div>
    </div>
  );
}

export interface OfficialScholarshipSectionsProps {
  scholarship: Scholarship;
  allScholarships?: Scholarship[];
  contextualServices?: Service[];
  isFavorite?: boolean;
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  onOpenUniversity?: (id: string) => void;
  onOpenMajor?: (id: string, preferredDegreeLevel?: string) => void;
  onOpenCountry?: (countryId: string) => void;
  onOpenExam?: (id: string) => void;
  onOpenScholarship?: (scholarshipId: string) => void;
  onOpenArticle?: (articleId: string) => void;
  onOpenService?: (service: Service) => void;
  onApplyThroughManaratak?: (scholarship: Scholarship, activeCycleId?: string | null) => void;
  onShare?: () => void;
  isLoadingDetails?: boolean;
  showActionButtons?: boolean;
}

/**
 * Renders the unified official CSC conditional sections cleanly for any scholarship
 * (both live published DB records and prototype records), hiding absent sections.
 * Keeps no React hooks directly in its own body so tests that invoke PublishedScholarshipDetails
 * directly as a function receive an expanded React element tree.
 */
export function renderOfficialScholarshipSections(
  {
    scholarship,
    allScholarships = [],
    contextualServices = [],
    isFavorite = false,
    onToggleFavorite,
    onOpenUniversity,
    onOpenMajor,
    onOpenCountry,
    onOpenExam,
    onOpenScholarship,
    onOpenArticle,
    onOpenService,
    onApplyThroughManaratak,
    onShare,
    isLoadingDetails = false,
    showActionButtons = false,
  }: OfficialScholarshipSectionsProps,
  publicT: (key: string, params?: Record<string, string | number>) => string,
  publicDir: 'rtl' | 'ltr',
  language: 'ar' | 'en',
) {
  const vm = buildScholarshipDetailViewModel(scholarship, allScholarships, language, publicT);
  const similarLabelFallback = (val: string, emptyEn: string, emptyAr: string) =>
    val || (language === 'en' ? emptyEn : emptyAr);

  return (
    <div className="px-2.5 sm:px-3 md:px-4 space-y-3.5 md:space-y-4.5 z-20 relative -mt-3">
      {vm.hasUnavailableRequirements && (
        <p
          role="status"
          dir={publicDir}
          className="rounded-2xl border border-[#DFC276]/60 dark:border-[#DFC276]/42 bg-[#F7EED5] dark:bg-[#242B3A] p-3 text-xs font-bold text-[#142B5F] dark:text-[#DFC276]"
        >
          {publicT('public_requirements_partial')}
        </p>
      )}

      {/* DONOR AUTHORITY CARD (MANARATAK22: Compact Navy Landmark Icon + Knowledge Mist Pill) */}
      {vm.donorCard && (
        <div
          className="relative w-full bg-white dark:bg-[#10264A] rounded-2xl py-2.5 md:py-3.5 pl-3 pr-2.5 sm:px-4 md:px-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_4px_16px_rgba(20,43,95,0.06)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.28)] flex items-center gap-2 md:gap-3.5 overflow-hidden mn-panel"
          dir={publicDir}
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 right-0 bottom-2.5 w-[3px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]"
          />
          <div className="w-7.5 h-7.5 md:w-9.5 md:h-9.5 rounded-lg md:rounded-xl bg-[#142B5F] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(20,43,95,0.18)]">
            <Landmark className="w-3.75 h-3.75 md:w-4.5 md:h-4.5 text-[#DFC276]" />
          </div>
          <div className="w-px h-6 md:h-8 bg-[#142B5F]/12 dark:bg-white/12 shrink-0" />
          <div className="space-y-0.5 min-w-0 flex-1 text-start">
            <h2 className="text-[10.5px] sm:text-xs md:text-[14.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug line-clamp-2 font-['Cairo',sans-serif]">
              {vm.donorCard.name}
            </h2>
            {vm.donorCard.nameEn && (
              <p className="text-[9px] sm:text-[9.5px] md:text-[11.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif] truncate">
                {vm.donorCard.nameEn}
              </p>
            )}
          </div>
          <span className="hidden sm:inline-flex items-center px-2.5 py-1 rounded-full bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/15 dark:border-[#34BFC9]/25 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#7FD4DE] shrink-0">
            {vm.donorCard.officialLabel}
          </span>
        </div>
      )}

      {/* CLEAN 2x3 QUICK INFO GRID (MANARATAK22: Soft Knowledge Mist Square Icons, No Yellow Diamonds) */}
      {vm.quickInfoCards.length > 0 && (
        <div className="grid grid-cols-2 gap-2 md:gap-3" dir={publicDir}>
          {vm.quickInfoCards.map((card, index) => {
            const isOddLastCard =
              vm.quickInfoCards.length % 2 === 1 && index === vm.quickInfoCards.length - 1;
            const spanClass = isOddLastCard ? 'col-span-2' : '';

            if (card.id === 'country' && card.clickableCountryId && onOpenCountry) {
              return (
                <button
                  key={card.id}
                  type="button"
                  onClick={() => onOpenCountry(card.clickableCountryId!)}
                  className={`${spanClass} bg-white dark:bg-[#10264A] rounded-2xl p-2.5 md:p-3.5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_10px_rgba(20,43,95,0.035)] flex items-center gap-2.5 md:gap-3 min-w-0 hover:border-[#0E7C86]/45 dark:hover:border-[#34BFC9]/45 hover:shadow-[0_4px_14px_rgba(20,43,95,0.07)] active:scale-[0.99] transition-all text-start group cursor-pointer mn-panel`}
                  title={publicT('public_explore_country_name', { v0: card.value })}
                >
                  <div className="w-8.5 h-8.5 md:w-10 md:h-10 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0 group-hover:bg-[#142B5F] group-hover:text-white dark:group-hover:border-[#DFC276]/55 transition-colors">
                    <QuickInfoIcon id={card.id} />
                  </div>
                  <div className="flex flex-col min-w-0 text-start flex-1">
                    <span className="text-[10px] sm:text-[10.5px] md:text-xs font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate">
                      {card.label}
                    </span>
                    <span className="text-[11px] sm:text-[11.5px] md:text-sm font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-tight truncate mt-0.5">
                      {card.value}
                    </span>
                  </div>
                  <span className="w-6 h-6 md:w-6.5 md:h-6.5 rounded-full bg-[#142B5F] dark:bg-[#142B5F] dark:border dark:border-[#DFC276]/45 text-[#DFC276] dark:text-[#DFC276] shadow-[0_2px_8px_rgba(20,43,95,0.22)] group-hover:bg-[#0E7C86] group-hover:text-white group-hover:scale-105 flex items-center justify-center shrink-0 transition-all">
                    <ArrowUpLeft className="w-3.25 h-3.25 md:w-3.5 md:h-3.5 stroke-[2.4]" />
                  </span>
                </button>
              );
            }

            return (
              <div
                key={card.id}
                className={`${spanClass} bg-white dark:bg-[#10264A] rounded-2xl p-2.5 md:p-3.5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_10px_rgba(20,43,95,0.035)] flex items-center gap-2.5 md:gap-3 min-w-0 mn-panel`}
              >
                <div className="w-8.5 h-8.5 md:w-10 md:h-10 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0">
                  <QuickInfoIcon id={card.id} />
                </div>
                <div className="flex flex-col min-w-0 text-start">
                  <span className="text-[10px] sm:text-[10.5px] md:text-xs font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate">
                    {card.label}
                  </span>
                  <span
                    className={`text-[10.5px] sm:text-[11px] md:text-sm font-bold font-['Cairo',sans-serif] leading-tight truncate mt-0.5 ${
                      card.id === 'fundingType'
                        ? 'font-extrabold text-[#0E7C86] dark:text-[#34BFC9]'
                        : 'text-[#142B5F] dark:text-[#F1F5F9]'
                    }`}
                  >
                    {card.value}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* LOADING SKELETON FOR DETAIL SECTIONS — PREVENTS JUMPING STRAIGHT TO MAJORS BEFORE OVERVIEW ARRIVES */}
      {isLoadingDetails ? (
        <div className="space-y-3.5 md:space-y-4.5 animate-pulse" dir={publicDir} aria-busy="true">
          <div className={SECTION_CARD_CLASS}>
            <div className="flex items-center justify-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-[#142B5F]/15 dark:bg-white/10" />
              <div className="h-4 w-32 rounded-md bg-[#142B5F]/15 dark:bg-white/10" />
            </div>
            <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-4 space-y-2.5">
              <div className="h-3 w-full rounded bg-[#142B5F]/10 dark:bg-white/10" />
              <div className="h-3 w-11/12 rounded bg-[#142B5F]/10 dark:bg-white/10" />
              <div className="h-3 w-4/5 rounded bg-[#142B5F]/10 dark:bg-white/10" />
            </div>
          </div>
          <div className={SECTION_CARD_CLASS}>
            <div className="flex items-center justify-center gap-2 mb-3">
              <div className="w-7 h-7 rounded-lg bg-[#142B5F]/15 dark:bg-white/10" />
              <div className="h-4 w-36 rounded-md bg-[#142B5F]/15 dark:bg-white/10" />
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              <div className="h-11 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22" />
              <div className="h-11 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22" />
              <div className="h-11 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22" />
              <div className="h-11 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22" />
            </div>
          </div>
        </div>
      ) : (
        <>
      {/* OVERVIEW SECTION */}
      {vm.overview && (
        <div className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            id="scholarship-about"
            icon={FileText}
            title={publicT('public_scholarship_overview')}
            dir={publicDir}
          />
          <div className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 pl-3.5 pr-4 py-3 md:p-4">
            <div className="absolute top-2.5 right-0 bottom-2.5 w-[3px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]" />
            <div className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#203442] dark:text-[#DCE7F0] leading-[1.9] text-start font-['Cairo',sans-serif] pr-1">
              <MarkdownProse value={vm.overview} />
            </div>
          </div>
        </div>
      )}

      {/* BENEFITS & FUNDING SECTION */}
      {vm.benefits && (
        <div className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            id="scholarship-funding"
            icon={Award}
            title={publicT('public_benefits_and_funding')}
            dir={publicDir}
          />

          {vm.benefits.mode === 'grouped' ? (
            <div className="space-y-3.5 md:space-y-4">
              {vm.benefits.groups.map((group, groupIdx) => (
                <div
                  key={group.id}
                  className={
                    groupIdx > 0 ? 'pt-3 md:pt-3.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22' : ''
                  }
                >
                  <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-5.5 h-5.5 rounded-md bg-[#142B5F] text-white flex items-center justify-center shrink-0 shadow-[0_2px_6px_rgba(20,43,95,0.16)]">
                        <Coins className="w-3 h-3 text-white" />
                      </span>
                      <h4 className="text-[11px] sm:text-xs md:text-[13px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug font-['Cairo',sans-serif]">
                        {group.title}
                      </h4>
                    </div>
                    {group.badge && (
                      <span className="shrink-0 px-2.5 py-0.5 rounded-full bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/15 dark:border-[#34BFC9]/25 text-[9px] sm:text-[9.5px] font-bold text-[#0E7C86] dark:text-[#7FD4DE]">
                        {group.badge}
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-2.5 items-stretch">
                    {group.items.map((label, idx) => (
                      <div
                        key={idx}
                        className="h-full flex items-center gap-2 px-3 py-2.5 md:px-3.5 md:py-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 transition-colors"
                      >
                        <span className="w-4 h-4 rounded-full bg-[#0E7C86] text-white flex items-center justify-center shrink-0">
                          <Check className="w-2.5 h-2.5 stroke-[3]" />
                        </span>
                        <span className="text-[10.5px] sm:text-[11px] font-bold leading-snug text-[#203442] dark:text-[#E2ECF4] font-['Cairo',sans-serif]">
                          {label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="space-y-2.5">
              {vm.benefits.items.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-2.5 items-stretch">
                  {vm.benefits.items.map((label, idx) => (
                    <div
                      key={idx}
                      className="h-full flex items-center gap-2 px-3 py-2.5 md:px-3.5 md:py-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 transition-colors"
                    >
                      <span className="w-4 h-4 rounded-full bg-[#0E7C86] text-white flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </span>
                      <span className="text-[10.5px] sm:text-[11px] font-bold leading-snug text-[#203442] dark:text-[#E2ECF4] font-['Cairo',sans-serif]">
                        {label}
                      </span>
                    </div>
                  ))}
                </div>
              )}
              {vm.benefits.prose && (
                <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-3 text-[10.5px] sm:text-[11px] font-bold text-[#203442] dark:text-[#E2ECF4] font-['Cairo',sans-serif]">
                  <MarkdownProse value={vm.benefits.prose} />
                </div>
              )}
            </div>
          )}

          {vm.benefits.extras.length > 0 && (
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              {vm.benefits.extras.map((extra, idx) => (
                <span
                  key={idx}
                  className="px-2.5 py-1 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#0E7C86]/25 text-[10px] font-bold text-[#0E7C86] dark:text-[#7FD4DE]"
                >
                  {extra}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MAJORS SECTION (STRICTLY CONDITIONAL) */}
      {vm.majors && (
        <ScholarshipMajorsSection
          majors={vm.majors}
          scholarshipKey={scholarship.id}
          scholarshipDegrees={scholarship.degreeLevel}
          title={publicT('public_available_majors_2')}
          dir={publicDir}
          onOpenMajor={onOpenMajor}
          openMajorAriaLabel={(label) => publicT('public_open_major_page', { v0: label })}
        />
      )}

      {/* PARTICIPATING UNIVERSITIES SECTION (STRICTLY CONDITIONAL) */}
      {vm.participatingUniversities && (
        <ParticipatingUniversitiesSection
          universities={vm.participatingUniversities}
          country={scholarship.country}
          title={publicT('public_participating_universities')}
          dir={publicDir}
          separator={publicT('public_separator')}
          onOpenUniversity={onOpenUniversity}
        />
      )}

      {/* ELIGIBILITY & REQUIREMENTS SECTION (STRICTLY CONDITIONAL) */}
      {vm.requirements && (
        <div className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            id="scholarship-requirements"
            icon={ShieldCheck}
            title={publicT('public_application_requirements_and_criteria')}
            dir={publicDir}
          />
          <div className="flex flex-col gap-2 md:grid md:grid-cols-2 md:gap-3 items-stretch">
            {vm.requirements.map((condition) => (
              <div
                key={condition.key}
                className="h-full flex flex-col justify-between gap-2 px-3.5 py-2.5 md:px-4 md:py-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 transition-colors"
              >
                <div className="flex items-start gap-2.5">
                  <span className="inline-flex items-center gap-1 shrink-0 mt-0.5">
                    <span className="w-1 h-4 rounded-full bg-[#142B5F] dark:bg-[#0E7C86]" />
                    <span className="w-1 h-2.5 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
                  </span>
                  <span className="text-[10.5px] sm:text-[11px] font-bold text-[#203442] dark:text-[#E2ECF4] leading-relaxed font-['Cairo',sans-serif]">
                    {condition.text}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* REQUIRED DOCUMENTS & LANGUAGE EXAMS SECTION (STRICTLY CONDITIONAL) */}
      {vm.documentsAndExams && (
        <div className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            id="scholarship-documents"
            icon={FileCheck}
            title={publicT('public_required_documents')}
            dir={publicDir}
          />
          <div className="flex flex-wrap gap-2 md:grid md:grid-cols-3 lg:grid-cols-4 md:gap-2.5 items-stretch">
            {vm.documentsAndExams.documents.map((doc, idx) => {
              const Icon = DOC_ICONS[idx % DOC_ICONS.length];
              return (
                <div
                  key={doc.key}
                  className="flex flex-col justify-between gap-2 px-3 py-2 md:px-3.5 md:py-2.5 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-xl hover:border-[#0E7C86]/35 transition-all text-start w-fit md:w-full h-full"
                >
                  <div className="flex items-center gap-2">
                    <Icon className="w-3.75 h-3.75 text-[#0E7C86] dark:text-[#34BFC9] shrink-0 stroke-[2]" />
                    <span className="text-[10.5px] font-bold text-[#203442] dark:text-[#E2ECF4] leading-tight font-['Cairo',sans-serif]">
                      {doc.name}
                    </span>
                  </div>
                </div>
              );
            })}

            <span id="scholarship-exams" className="scroll-mt-28 hidden" aria-hidden="true" />
            {onOpenExam && vm.documentsAndExams.exams.map((exam) => (
              <button
                key={exam.id}
                type="button"
                onClick={() => onOpenExam?.(exam.id)}
                className="flex items-center justify-between gap-2.5 px-3 py-2 md:px-3.5 md:py-2.5 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 rounded-xl hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/50 hover:shadow-[0_3px_10px_rgba(20,43,95,0.06)] active:scale-95 transition-all group cursor-pointer text-start w-fit md:w-full h-full"
                title={publicT('public_open_title', { v0: exam.name })}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Languages className="w-3.75 h-3.75 text-[#0E7C86] dark:text-[#34BFC9] shrink-0 stroke-[2]" />
                  <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-tight truncate font-['Cairo',sans-serif]">
                    {publicT('public_language_evidence')} {exam.nameEn || exam.name}
                  </span>
                </span>
                <span className="w-5.5 h-5.5 rounded-full bg-[#DDEFF2]/85 dark:bg-gradient-to-br dark:from-[#C6A44E] dark:to-[#DFC276] border border-[#142B5F]/18 dark:border-[#DFC276] text-[#142B5F] dark:text-[#142B5F] group-hover:bg-[#142B5F] group-hover:text-white group-hover:border-[#142B5F] shadow-2xs dark:shadow-[0_2px_8px_rgba(223,194,118,0.3)] flex items-center justify-center shrink-0 transition-all">
                  <ArrowUpLeft className="w-3 h-3 stroke-[2.35]" />
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* IMPORTANT NOTES SECTION (STRICTLY CONDITIONAL) */}
      {vm.importantNotes && (
        <div className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader icon={Info} title={publicT('public_important_note')} dir={publicDir} />
          <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2 md:gap-3.5 items-stretch">
            {vm.importantNotes.map((note, idx) => (
              <div
                key={idx}
                className="h-full relative overflow-hidden flex items-start gap-2.5 bg-[#F7EED5] dark:bg-[#242B3A] rounded-xl py-3 pl-3.5 pr-4 md:p-4 border border-[#DFC276]/60 dark:border-[#DFC276]/42 transition-all"
              >
                <div className="absolute top-3 right-0 bottom-3 w-[3px] rounded-l-full bg-gradient-to-b from-[#DFC276] via-[#D2B05B] to-[#C6A44E] dark:from-[#DFC276] dark:to-[#C6A44E]" />
                <Info className="w-4 h-4 text-[#A87F24] dark:text-[#DFC276] shrink-0 mt-0.5 stroke-[2.2]" />
                <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#203442] dark:text-[#E2ECF4] leading-[1.85] font-['Cairo',sans-serif]">
                  {note.label && (
                    <span className="text-[#142B5F] dark:text-[#DFC276] font-extrabold">{note.label} </span>
                  )}
                  {String(note.text || '').replace(/\*\*/g, '')}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CONTEXTUAL SERVICES SECTION */}
      {contextualServices && contextualServices.length > 0 && (
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            icon={Briefcase}
            title={publicT('public_services_that_may_help_during_your_application')}
            dir={publicDir}
          />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 md:gap-3 items-stretch">
            {contextualServices.map((service) => (
              <button
                key={service.id}
                type="button"
                onClick={() => onOpenService?.(service)}
                className="h-full relative overflow-hidden group flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 pl-3 pr-3.5 py-2.5 md:p-3.5 text-start transition-all hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/40 hover:shadow-[0_4px_12px_rgba(20,43,95,0.06)] active:scale-[0.99] cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2.5 right-0 bottom-2.5 w-[3px] rounded-l-full bg-[#0E7C86] dark:bg-[#34BFC9]"
                />
                <span className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-8 h-8 rounded-lg bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 text-[#0E7C86] dark:text-[#34BFC9] group-hover:bg-[#142B5F] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                    <Briefcase className="w-3.5 h-3.5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                      {service.title}
                    </span>
                    <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 px-2 py-0.5 text-[8.5px] font-bold text-[#0E7C86] dark:text-[#7FD4DE]">
                      <span>{service.category}</span>
                    </span>
                  </span>
                </span>
                <span className="w-6 h-6 rounded-full bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[#0E7C86] dark:text-[#34BFC9] group-hover:bg-[#142B5F] group-hover:text-white group-hover:border-[#142B5F] flex items-center justify-center shrink-0 transition-all">
                  <ArrowUpLeft className="h-3.5 w-3.5 stroke-[2.25]" />
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* RELATED ARTICLES SECTION (STRICTLY CONDITIONAL) */}
      {vm.relatedArticles && (
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            icon={BookOpenText}
            title={publicT('public_related_articles_and_guides')}
            dir={publicDir}
          />
          <div className="flex flex-col gap-2 md:gap-2.5">
            {vm.relatedArticles.map((article) => (
              <button
                key={article.id}
                type="button"
                onClick={() => onOpenArticle?.(article.id)}
                className="w-full relative overflow-hidden group flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-2.5 md:px-3.5 md:py-3 text-start transition-all hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/40 hover:shadow-[0_4px_12px_rgba(20,43,95,0.06)] active:scale-[0.99] cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <div className="w-7 h-7 md:w-7.5 md:h-7.5 rounded-lg bg-[#142B5F] text-white group-hover:bg-[#0E7C86] flex items-center justify-center shrink-0 shadow-[0_2px_7px_rgba(20,43,95,0.18)] transition-colors">
                    <BookOpenText className="h-3.5 w-3.5 text-white" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[10.5px] sm:text-[11px] md:text-xs font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] line-clamp-2 font-['Cairo',sans-serif]">
                      {article.title}
                    </p>
                  </div>
                </div>
                <div className="w-6 h-6 rounded-full bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 text-[#0E7C86] dark:text-[#34BFC9] group-hover:bg-[#142B5F] group-hover:text-white group-hover:border-[#142B5F] flex items-center justify-center shrink-0 transition-all">
                  <ArrowUpLeft className="h-3.5 w-3.5 stroke-[2.25]" />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* APPLICATION LINKS SECTION */}
      {(vm.application.officialUrl || vm.application.applicationMethod || vm.application.isPublishedLive) && (
        <div className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            id="scholarship-application"
            icon={Send}
            title={publicT('public_how_to_apply')}
            dir={publicDir}
          />

          {vm.application.applicationMethod && (
            <div className="mb-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 text-[10.5px] font-bold text-[#203442] dark:text-[#E2ECF4]">
              <MarkdownProse value={vm.application.applicationMethod} />
            </div>
          )}

          <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2 md:gap-3.5 items-stretch">
            <button
              type="button"
              onClick={() => {
                const rawCycles = (
                  scholarship.publishedData as
                    | {
                        applicationCycles?: Array<{
                          id?: string;
                          status?: string;
                          opensAt?: string | null;
                          closesAt?: string | null;
                        }>;
                      }
                    | undefined
                )?.applicationCycles;
                const nowMs = Date.now();
                const openCycle = rawCycles?.find((c) => {
                  const st = String(c?.status ?? '').toUpperCase();
                  if (!['PUBLISHED', 'OPEN', 'ACTIVE'].includes(st)) return false;
                  if (c?.opensAt && new Date(c.opensAt).getTime() > nowMs) return false;
                  if (c?.closesAt && new Date(c.closesAt).getTime() <= nowMs) return false;
                  return Boolean(c?.id);
                });
                const activeCycleId = openCycle?.id ?? null;
                if (onApplyThroughManaratak) {
                  onApplyThroughManaratak(scholarship, activeCycleId);
                  return;
                }
                if (typeof window !== 'undefined') {
                  const locale = language === 'en' ? 'en' : 'ar';
                  const qs = new URLSearchParams({
                    tab: 'services',
                    action: 'request',
                    serviceKey: 'SCH-01',
                    sourceType: 'SCHOLARSHIP',
                    opportunityKind: 'SCHOLARSHIP',
                    opportunityId: scholarship.ownerId || scholarship.id,
                    sourceSlug: scholarship.slug || scholarship.id,
                    sourceTitle: scholarship.title,
                  });
                  if (activeCycleId) qs.set('cycleId', activeCycleId);
                  window.location.assign(`/${locale}/student?${qs.toString()}`);
                }
              }}
              className="h-full relative overflow-hidden inline-flex items-center justify-between gap-3 rounded-2xl px-4 py-3 md:py-3.5 bg-[#FCFAF3] dark:bg-[#10264A] hover:bg-white dark:hover:bg-[#152E56] border border-[#0E7C86]/35 dark:border-[#34BFC9]/40 shadow-[0_4px_14px_rgba(14,124,134,0.1)] active:scale-[0.99] transition-all group cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-7.5 h-7.5 md:w-8 md:h-8 rounded-xl bg-[#0E7C86] text-white flex items-center justify-center shrink-0 shadow-2xs">
                  <Send className="w-3.75 h-3.75 md:w-4 md:h-4" />
                </span>
                <div className="flex flex-col text-start min-w-0">
                  <span className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-tight truncate font-['Cairo',sans-serif]">
                    {publicT('public_apply_through_manaratak')}
                  </span>
                  <span className="text-[9.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] mt-0.5 truncate font-['Cairo',sans-serif]">
                    {publicDir === 'ltr' ? 'Guided application service' : 'خدمة التقديم المباشر عبر المنصة'}
                  </span>
                </div>
              </div>
              <span className="w-7 h-7 rounded-full bg-[#0E7C86]/12 dark:bg-[#34BFC9]/15 group-hover:bg-[#142B5F] text-[#0E7C86] dark:text-[#34BFC9] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
                <ArrowUpLeft className="w-3.5 h-3.5 stroke-[2.25]" />
              </span>
            </button>

            {vm.application.officialUrl && (
              <a
                href={vm.application.officialUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 md:mt-0 h-full relative overflow-hidden inline-flex items-center justify-between gap-3 rounded-2xl px-4 py-3 md:py-3.5 bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] hover:brightness-105 text-white shadow-[0_6px_18px_rgba(20,43,95,0.18)] active:scale-[0.99] transition-all group cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="w-7.5 h-7.5 md:w-8 md:h-8 rounded-xl bg-white/14 border border-white/15 text-[#DFC276] flex items-center justify-center shrink-0">
                    <ExternalLink className="w-3.75 h-3.75 md:w-4 md:h-4 stroke-[2.15]" />
                  </span>
                  <div className="flex flex-col text-start min-w-0">
                    <span className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-white leading-tight truncate font-['Cairo',sans-serif]">
                      {publicT('public_apply_through_the_official_scholarship_website')}
                    </span>
                    <span className="text-[9.5px] font-medium text-[#DDEFF2] mt-0.5 truncate font-['Cairo',sans-serif]">
                      {publicDir === 'ltr' ? 'Direct official portal' : 'البوابة الرسمية المباشرة للتقديم'}
                    </span>
                  </div>
                </div>
                <span className="w-7 h-7 rounded-full bg-white/14 group-hover:bg-white/22 text-[#DFC276] flex items-center justify-center shrink-0 transition-transform group-hover:-translate-x-0.5">
                  <ArrowUpLeft className="w-3.5 h-3.5 stroke-[2.25]" />
                </span>
              </a>
            )}
          </div>

          {vm.application.officialSourceUrl && (
            <div className="mt-2.5">
              <a
                href={vm.application.officialSourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3.5 py-2 text-[10.5px] font-bold text-[#142B5F] dark:text-[#E2ECF4] hover:border-[#0E7C86]/45 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276]" />
                <span>{language === 'en' ? 'Official Source' : 'المصدر الرسمي'}</span>
              </a>
            </div>
          )}
        </div>
      )}

      {/* SIMILAR SCHOLARSHIPS SECTION (STRICTLY CONDITIONAL FROM REAL AVAILABLE DATA) */}
      {vm.similarScholarships && (
        <div className={`${SECTION_CARD_CLASS} mb-1`} dir={publicDir}>
          <OfficialSectionHeader
            icon={LayoutGrid}
            title={publicT('public_similar_scholarships_you_may_like')}
            dir={publicDir}
          />
          <div className="flex gap-2.5 overflow-x-auto mn-similar-scroll pb-2 pt-0.5 snap-x snap-mandatory md:grid md:grid-cols-3 md:gap-4 md:overflow-visible md:pb-0 items-stretch">
            {vm.similarScholarships.map((item) => (
              <button
                type="button"
                key={item.id}
                onClick={() => onOpenScholarship?.(item.id)}
                className="relative overflow-hidden w-[246px] sm:w-[260px] md:w-full h-full shrink-0 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 rounded-2xl p-3 md:p-3.5 flex flex-col justify-between gap-2.5 snap-center transition-all hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/35 hover:shadow-[0_6px_16px_rgba(20,43,95,0.07)] cursor-pointer text-start active:scale-[0.99] group"
              >
                <div className="rounded-xl px-2.5 py-2 md:px-3 md:py-2.5 bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] text-white shadow-2xs flex items-center gap-2 min-w-0">
                  <div className="w-7 h-7 md:w-8 md:h-8 rounded-full bg-white/14 ring-1 ring-white/30 flex items-center justify-center shrink-0 text-sm">
                    {item.countryFlag ? (
                      <span aria-hidden="true">{item.countryFlag}</span>
                    ) : (
                      <GraduationCap className="w-4 h-4 text-[#DFC276]" />
                    )}
                  </div>
                  <h4 className="text-[10.5px] font-bold text-white leading-snug line-clamp-2 break-words flex-1 font-['Cairo',sans-serif]">
                    {item.title}
                  </h4>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                    <MapPin className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                    <span className="text-[9.5px] font-bold text-[#203442] dark:text-[#DCE7F0] truncate">
                      {similarLabelFallback(item.country, 'Global', 'دولي')}
                    </span>
                  </div>

                  {item.fundingLabel && (
                    <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                      <Coins className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                      <span className="text-[9.5px] font-bold text-[#203442] dark:text-[#DCE7F0] truncate">
                        {item.fundingLabel}
                      </span>
                    </div>
                  )}

                  {item.degreesLabel && (
                    <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                      <GraduationCap className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                      <span className="text-[9px] font-bold text-[#203442] dark:text-[#DCE7F0] truncate">
                        {item.degreesLabel}
                      </span>
                    </div>
                  )}

                  {item.deadline && (
                    <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                      <Calendar className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                      <span className="text-[9px] font-bold text-[#203442] dark:text-[#DCE7F0] truncate">
                        {item.deadline}
                      </span>
                    </div>
                  )}
                </div>

                <div className="pt-0.5 mt-auto">
                  <div className="w-full rounded-xl py-1.5 md:py-2 px-3 bg-[#142B5F] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] border border-transparent dark:border-[#38C6D4]/35 group-hover:bg-[#0E7C86] text-[10px] font-extrabold text-white flex items-center justify-center gap-1 shadow-2xs transition-colors font-['Cairo',sans-serif]">
                    <span>{publicT('public_view_details')}</span>
                    <ArrowUpLeft className="w-3 h-3 text-[#0E7C86] dark:text-[#142B5F] group-hover:text-[#DFC276] transition-colors" />
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* SHARE & SAVE BUTTONS */}
      {showActionButtons && onToggleFavorite && (
        <div className="px-1 pt-2 pb-2 flex justify-center gap-3 md:gap-4 w-full">
          <button
            type="button"
            onClick={onShare}
            data-mn-design="efc9da21fc"
            className="py-2.5 md:py-3 px-5 md:px-8 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-[0_2px_10px_rgba(20,43,95,0.04)] active:scale-95 cursor-pointer bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#F1F5F9] text-xs font-bold border border-[#142B5F]/15 dark:border-[#7EAEE5]/28 hover:border-[#0E7C86]/45 flex-1 max-w-[175px] md:max-w-[240px]"
          >
            <span>{publicT('public_share_scholarship')}</span>
            <Share2 className="w-4 h-4 text-[#0E7C86] dark:text-[#34BFC9]" />
          </button>

          <button
            type="button"
            onClick={() =>
              onToggleFavorite(scholarship.id, {
                title: scholarship.title,
                subtitle: [scholarship.countryFlag ? `${scholarship.countryFlag} ${scholarship.country}` : scholarship.country, scholarship.university].filter(Boolean).join(' · '),
                meta: scholarship.fundingType,
                slug: scholarship.slug || scholarship.id,
              })
            }
            data-mn-design="efc9da21fc"
            className="py-2.5 md:py-3 px-5 md:px-8 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-[0_6px_16px_rgba(20,43,95,0.18)] active:scale-95 cursor-pointer flex-1 max-w-[175px] md:max-w-[240px] bg-[#142B5F] hover:bg-[#0E7C86] text-white text-xs font-bold"
          >
            <span>{isFavorite ? publicT('public_saved_3') : publicT('public_save_scholarship')}</span>
            <Bookmark
              className={`w-4 h-4 ${isFavorite ? 'fill-[#38C6D4] text-[#38C6D4]' : 'text-[#38C6D4]'}`}
            />
          </button>
        </div>
      )}
        </>
      )}
    </div>
  );
}

export function PublishedScholarshipDetails({
  scholarship,
  allScholarships,
  onOpenUniversity,
  onOpenMajor,
  onOpenCountry,
  onOpenExam,
  onOpenScholarship,
}: {
  scholarship: Scholarship;
  allScholarships?: Scholarship[];
  onOpenUniversity?: (id: string) => void;
  onOpenMajor?: (id: string, preferredDegreeLevel?: string) => void;
  onOpenCountry?: (countryId: string) => void;
  onOpenExam?: (id: string) => void;
  onOpenScholarship?: (scholarshipId: string) => void;
}) {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  return renderOfficialScholarshipSections(
    {
      scholarship,
      allScholarships,
      onOpenUniversity,
      onOpenMajor,
      onOpenCountry,
      onOpenExam,
      onOpenScholarship,
      showActionButtons: false,
    },
    publicT,
    publicDir,
    language,
  );
}
