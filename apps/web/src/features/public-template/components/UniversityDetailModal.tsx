import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import {
  ArrowUpLeft,
  Award,
  Banknote,
  BookOpen,
  BookOpenCheck,
  BookOpenText,
  Bookmark,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  Coins,
  Compass,
  ExternalLink,
  FileCheck,
  Globe,
  GraduationCap,
  Heart,
  History,
  Home,
  Landmark,
  Languages,
  MapPin,
  Medal,
  Phone,
  School,
  ScrollText,
  Send,
  Share2,
  ShieldCheck,
  Trophy,
  UserCheck,
  Users,
  Wallet,
} from 'lucide-react';
import { PublishedUniversityDetails } from './PublishedUniversityDetails';
import { Service, University } from '../types';
import { DetailBackButton, useDetailSearchTarget } from './DetailUi';
import { HOME_INNER_CARD_CLASS, HOME_INNER_ICON_CLASS } from './HomeSectionPrimitives';
import {
  MAJOR_NAVY_PETROL_BAR_CLASS,
  MAJOR_TABLE_BODY_ROW_CLASS,
  MAJOR_TABLE_HEADER_ROW_CLASS,
  MAJOR_TABLE_WRAPPER_CLASS,
  MajorDualBarMarker,
  MajorImportantNoteBox,
  normalizeMajorSectionTitle,
} from './modal/MajorDetailPrimitives';

interface UniversityDetailModalProps {
  university: University;
  onClose: () => void;
  isSaved?: boolean;
  onToggleSave?: (e: React.MouseEvent) => void;
  onOpenCountry?: (countryId: string) => void;
  onOpenMajor?: (majorId: string) => void;
  onOpenScholarship?: (scholarshipId: string) => void;
  onOpenExam?: (examId: string) => void;
  onOpenArticle?: (articleId: string) => void;
  contextualServices?: Service[];
  onOpenService?: (service: Service) => void;
  searchAnchor?: string;
  searchTerm?: string;
}

const UNI_CONTENT_WRAPPER_CLASS =
  "px-2.5 sm:px-3 md:px-4 space-y-3.5 md:space-y-4.5 z-20 relative -mt-3 font-['Cairo',sans-serif]";

const UNI_SECTION_CARD_CLASS =
  "relative w-full bg-white dark:bg-[#10264A] rounded-2xl p-3.5 sm:p-4 md:p-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden mn-panel font-['Cairo',sans-serif]";

const UNI_TOP_CARD_SURFACE_CLASS =
  'bg-white dark:bg-[#10264A] rounded-2xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] mn-panel';

const UNI_TOP_FACT_ICON_CLASS =
  'w-8.5 h-8.5 md:w-10 md:h-10 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#0E7C86]/20 text-[#0E7C86] dark:text-[#34BFC9] flex items-center justify-center shrink-0';

const UNI_INNER_BOX_CLASS =
  'bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 rounded-xl overflow-hidden';

const UNI_INNER_INTERACTIVE_CLASS =
  'hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/40 dark:hover:border-[#34BFC9]/45 active:scale-[0.99] transition-all duration-200 cursor-pointer';

const UNI_COMPACT_PETROL_ICON_CLASS =
  'w-6.5 h-6.5 md:w-7 md:h-7 rounded-lg bg-[#0E7C86] border border-[#0E7C86]/25 dark:border-[#34BFC9]/35 text-white shadow-[0_2px_6px_rgba(14,124,134,0.2)] flex items-center justify-center shrink-0';

export const UniversityDetailModal: React.FC<UniversityDetailModalProps> = ({
  university,
  onClose,
  isSaved = false,
  onToggleSave,
  onOpenCountry,
  onOpenMajor,
  onOpenScholarship,
  onOpenExam,
  onOpenArticle,
  contextualServices = [],
  onOpenService,
  searchAnchor,
  searchTerm,
}) => {
  const { t: publicT, dir: publicDir } = usePublicTemplateTranslation();
  const [actionToast, setActionToast] = React.useState<string | null>(null);

  const showToast = (msg: string) => {
    setActionToast(msg);
    window.setTimeout(() => setActionToast(null), 2400);
  };

  useDetailSearchTarget(searchAnchor, searchTerm);

  const tuitionRows = [
    university.tuitionFees?.undergradTuition && {
      label: publicT('public_undergraduate_fees'),
      value: university.tuitionFees.undergradTuition,
    },
    university.tuitionFees?.medicineTuition && {
      label: publicT('public_medical_school_fees'),
      value: university.tuitionFees.medicineTuition,
    },
    university.tuitionFees?.engineeringTuition && {
      label: publicT('public_engineering_faculty_fees'),
      value: university.tuitionFees.engineeringTuition,
    },
    university.tuitionFees?.postgradTuition && {
      label: publicT('public_postgraduate_fees'),
      value: university.tuitionFees.postgradTuition,
    },
  ].filter((row): row is { label: string; value: string } => Boolean(row));

  return (
    <div
      className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto pt-0 pb-12 text-start font-['Cairo',sans-serif] animate-in fade-in duration-200 bg-[#F6F8FA] dark:bg-[#09152F] min-h-screen relative overflow-x-hidden mn-panel mn-university-detail"
      dir={publicDir}
    >
      {/* 1. TOP HERO BANNER (Exact CSC Scholarship Navy -> Petrol Architectural Identity) */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute top-2.5 left-2.5 md:top-3.5 md:left-4 z-30 flex flex-col md:flex-row items-center gap-1.5 md:gap-2 scale-85 md:scale-100 origin-top-left">
          <DetailBackButton onBack={onClose} mode="back" />
          <button
            type="button"
            onClick={(e) => {
              onToggleSave?.(e);
              showToast(isSaved ? 'تمت إزالة الجامعة من المفضلة' : 'تم حفظ الجامعة في المفضلة');
            }}
            className="mn-detail-close transition-all active:scale-95 cursor-pointer"
            aria-label={isSaved ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            title={isSaved ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          >
            <Heart
              className={`h-3.5 w-3.5 md:h-4 md:w-4 ${
                isSaved
                  ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#38C6D4] dark:text-[#38C6D4]'
                  : 'text-[#142B5F] dark:text-[#EDF5F5]'
              }`}
            />
          </button>
        </div>

        {/* SVG Hero Background: Navy (#142B5F) Right -> Petrol (#0E7C86) Left */}
        <div className="relative w-full h-[116px] sm:h-[124px] md:h-[146px]">
          <svg
            viewBox="0 0 500 116"
            preserveAspectRatio="none"
            className="w-full h-full absolute inset-0 block"
          >
            <defs>
              <linearGradient id="uniHeroNavyRight" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#142B5F" />
                <stop offset="52%" stopColor="#133A6A" />
                <stop offset="100%" stopColor="#0E7C86" />
              </linearGradient>
            </defs>

            <path d="M 0,0 L 500,0 L 500,92 Q 250,112 0,92 Z" fill="url(#uniHeroNavyRight)" />

            <g opacity="0.18">
              <path
                d="M -50,30 Q 120,-10 260,35 T 550,20"
                stroke="#DFC276"
                strokeWidth="1.25"
                fill="none"
              />
              <path
                d="M -30,62 Q 150,22 320,56 T 560,36"
                stroke="#DFC276"
                strokeWidth="0.9"
                fill="none"
              />
              <circle cx="40" cy="24" r="1.4" fill="#DFC276" />
              <circle cx="56" cy="18" r="1" fill="#DFC276" />
              <circle cx="448" cy="22" r="1.4" fill="#DFC276" />
              <circle cx="462" cy="36" r="1" fill="#DFC276" />
            </g>

            <path
              d="M 0,92 Q 250,112 500,92"
              fill="none"
              stroke="#DFC276"
              strokeOpacity="0.65"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>

          {/* Hero Content: Glassmorphic Emblem + University Title */}
          <div
            className="absolute inset-0 flex items-center gap-3 md:gap-4 px-4 sm:px-6 md:px-8 pt-1 pb-4 z-10"
            dir={publicDir}
          >
            <div className="w-11 h-11 md:w-14 md:h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-[#DFC276]/45 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.18)] shrink-0">
              <Landmark className="w-5.5 h-5.5 md:w-7 md:h-7 text-[#DFC276]" strokeWidth={1.85} />
            </div>

            <div className="flex flex-col text-start min-w-0 flex-1 pl-8 sm:pl-9 md:pl-16">
              <h1
                className="text-[13.5px] sm:text-[14.5px] md:text-lg lg:text-xl font-extrabold text-white leading-snug line-clamp-2 break-words drop-shadow-2xs"
                data-mn-design="827f35e03a"
              >
                {university.name}
              </h1>
              <p className="text-[9.5px] sm:text-[10.5px] md:text-xs font-semibold text-[#DDEFF2] font-['Cairo',sans-serif] mt-0.5 tracking-wide truncate">
                {university.nameEn}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* MAIN CONTENT WRAPPER (Unified Rhythm with PublishedScholarshipDetails) */}
      <div className={UNI_CONTENT_WRAPPER_CLASS} dir={publicDir}>
        {/* 2. TOP ANCHOR PORTAL + 2x2 QUICK FACTS STRIP */}
        <div className="space-y-2 md:space-y-2.5" dir={publicDir}>
          {/* Official University Website Anchor Card (Inline URL on the Right Side + Soft Petrol Icon) */}
          {university.websiteUrl ? (
            <a
              href={university.websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={`relative w-full py-2.5 md:py-3.5 px-3 sm:px-4 md:px-5 ${UNI_TOP_CARD_SURFACE_CLASS} hover:border-[#0E7C86]/45 dark:hover:border-[#34BFC9]/45 hover:shadow-[0_4px_14px_rgba(20,43,95,0.07)] active:scale-[0.99] transition-all flex items-center justify-between gap-2.5 group overflow-hidden cursor-pointer`}
            >
              <span aria-hidden="true" className={MAJOR_NAVY_PETROL_BAR_CLASS} />

              <div className="flex items-center gap-2.5 md:gap-3 min-w-0 flex-1 pr-1">
                <span
                  className={`${UNI_TOP_FACT_ICON_CLASS} group-hover:bg-[#142B5F] group-hover:text-white transition-colors`}
                >
                  <Globe className="w-4 h-4 md:w-4.5 md:h-4.5" strokeWidth={1.9} />
                </span>

                <div className="w-px h-6 md:h-7 bg-[#142B5F]/10 dark:bg-white/12 shrink-0" />

                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug shrink-0">
                    {publicT('public_official_university_website')}
                  </span>
                  <span
                    dir="ltr"
                    className="px-2 py-0.5 rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 text-[10px] sm:text-[10.5px] md:text-[11px] font-bold text-[#0E7C86] dark:text-[#34BFC9] truncate"
                  >
                    {getUrlDisplayHost(university.websiteUrl)}
                  </span>
                </div>
              </div>

              <span className="w-6.5 h-6.5 md:w-7.5 md:h-7.5 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] group-hover:bg-[#142B5F] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
                <ExternalLink className="w-3.25 h-3.25 md:w-3.5 md:h-3.5 stroke-[2.2]" />
              </span>
            </a>
          ) : (
            <div
              className={`relative w-full py-2.5 md:py-3.5 px-3 sm:px-4 md:px-5 ${UNI_TOP_CARD_SURFACE_CLASS} flex items-center gap-2.5 opacity-85`}
            >
              <span className={UNI_TOP_FACT_ICON_CLASS}>
                <Globe className="w-4 h-4 md:w-4.5 md:h-4.5" strokeWidth={1.9} />
              </span>
              <span className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#5C707C] dark:text-[#9BB4C7] leading-snug">
                {publicT('public_official_website_unavailable')}
              </span>
            </div>
          )}

          {/* 2x2 Quick Info Grid (Exact Soft Knowledge-Mist Petrol Icons Matching Scholarship Details) */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-2.5" dir={publicDir}>
            {/* 1. دولة ومدينة الدراسة */}
            <button
              type="button"
              onClick={() =>
                (university.countryReferenceId || university.country) &&
                onOpenCountry?.(university.countryReferenceId || university.country)
              }
              className={`p-2.5 md:p-3.5 ${UNI_TOP_CARD_SURFACE_CLASS} flex items-center gap-2.5 md:gap-3 min-w-0 hover:border-[#0E7C86]/45 dark:hover:border-[#34BFC9]/45 hover:shadow-[0_4px_14px_rgba(20,43,95,0.07)] active:scale-[0.99] transition-all text-start group cursor-pointer`}
              title={publicT('public_explore_study_country', { v0: university.country })}
            >
              <span
                className={`${UNI_TOP_FACT_ICON_CLASS} group-hover:bg-[#142B5F] group-hover:text-white transition-colors`}
              >
                <MapPin className="w-4 h-4 md:w-4.5 md:h-4.5" strokeWidth={1.9} />
              </span>
              <div className="flex flex-col min-w-0 text-start flex-1">
                <span className="text-[10px] sm:text-[10.5px] md:text-xs font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate">
                  {publicT('public_study_country')}
                </span>
                <span className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug mt-0.5 line-clamp-2">
                  {university.country}
                  {university.city ? publicT('public_city_suffix', { v0: university.city }) : ''}
                </span>
              </div>
              <span className="w-6 h-6 md:w-6.5 md:h-6.5 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] group-hover:bg-[#142B5F] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
                <ArrowUpLeft className="w-3.25 h-3.25 md:w-3.5 md:h-3.5 stroke-[2.4]" />
              </span>
            </button>

            {/* 2. ملكية الجامعة */}
            <HeroFactTile
              icon={Building2}
              label="ملكية الجامعة"
              value={university.ownership || publicT('public_not_specified_2')}
            />

            {/* 3. نوع المؤسسة */}
            <HeroFactTile
              icon={School}
              label="نوع المؤسسة"
              value={university.type || publicT('public_not_specified_2')}
            />

            {/* 4. سنة التأسيس */}
            <HeroFactTile
              icon={History}
              label="سنة التأسيس"
              value={university.foundationYear || publicT('public_not_specified_2')}
              tabular
            />
          </div>
        </div>

        {/* 3. DETAIL SECTIONS */}
        {university.publishedData && !university.publishedData.publicProfile ? (
          <PublishedUniversityDetails
            university={university}
            onOpenMajor={onOpenMajor}
            onOpenExam={onOpenExam}
          />
        ) : (
          <>
            {/* القسم الأول: نبذة عن الجامعة */}
            <section
              className={UNI_SECTION_CARD_CLASS}
              dir={publicDir}
              aria-labelledby="university-about"
            >
              <UniversitySectionHeader
                id="university-about"
                icon={BookOpen}
                title={publicT('public_1_university_overview')}
              />

              <UniversityProseBox text={university.description} />
            </section>

            {/* القسم الثاني: التصنيفات العالمية والاعتمادات الأكاديمية */}
            {university.rankings && university.rankings.length > 0 && (
              <section
                className={UNI_SECTION_CARD_CLASS}
                dir={publicDir}
                aria-labelledby="university-rankings"
              >
                <UniversitySectionHeader
                  id="university-rankings"
                  icon={Trophy}
                  title={publicT('public_2_international_rankings_and_academic_accreditations')}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-2.5 items-stretch font-['Cairo',sans-serif]">
                  {university.rankings.map((ranking, idx) => {
                    const rankNum = ranking.rank.replace('#', '').replace('عالميًا', '').trim();
                    const Wrapper = ranking.link ? 'a' : 'div';
                    const wrapperProps = ranking.link
                      ? {
                          href: ranking.link,
                          target: '_blank',
                          rel: 'noopener noreferrer',
                          title: publicT('public_visit_ranking_page'),
                        }
                      : {};

                    return (
                      <Wrapper
                        key={idx}
                        {...wrapperProps}
                        className={`relative overflow-hidden px-2.5 py-2.5 md:p-3 flex items-center justify-between gap-2.5 group ${UNI_INNER_BOX_CLASS} ${
                          ranking.link ? UNI_INNER_INTERACTIVE_CLASS : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <span className={UNI_COMPACT_PETROL_ICON_CLASS}>
                            <Medal
                              className="w-3.25 h-3.25 md:w-3.5 md:h-3.5"
                              strokeWidth={2}
                            />
                          </span>

                          <div className="flex flex-col items-start text-start min-w-0 flex-1">
                            <div className="flex items-start gap-1 max-w-full">
                              <h4
                                dir="ltr"
                                className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug line-clamp-2 text-right"
                              >
                                {ranking.name === 'Academic Ranking of World Universities (ARWU)' ? (
                                  <>
                                    <span className="sm:hidden">Academic Ranking (ARWU)</span>
                                    <span className="hidden sm:inline">{ranking.name}</span>
                                  </>
                                ) : (
                                  ranking.name
                                )}
                              </h4>
                              {ranking.link && (
                                <ArrowUpLeft className="w-3 h-3 mt-0.5 text-[#0E7C86] dark:text-[#DFC276] stroke-[2.4] shrink-0 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                              )}
                            </div>
                            <span className="text-[9.5px] sm:text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] mt-0.5 leading-snug tabular-nums">
                              {publicT('public_edition')} {ranking.year}
                            </span>
                          </div>
                        </div>

                        {/* Clean Navy Rank Pill */}
                        <div className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#142B5F] dark:bg-[#1B3A78] text-white shadow-[0_2px_6px_rgba(20,43,95,0.16)]">
                          <span className="text-[10px] sm:text-[10.5px] font-extrabold text-[#DFC276] tabular-nums leading-none">
                            #{rankNum}
                          </span>
                          <span className="text-[9.5px] sm:text-[10px] font-bold leading-none whitespace-nowrap">
                            {publicT('public_worldwide_2')}
                          </span>
                        </div>
                      </Wrapper>
                    );
                  })}
                </div>
              </section>
            )}

            {/* القسم الثالث: الدراسة والتخصصات والبرامج الأكاديمية */}
            {university.studyPrograms && (
              <section
                className={UNI_SECTION_CARD_CLASS}
                dir={publicDir}
                aria-labelledby="university-programs"
              >
                <UniversitySectionHeader
                  id="university-programs"
                  icon={GraduationCap}
                  title={publicT('public_3_study_majors_and_academic_programs')}
                />

                <div className="space-y-3.5 md:space-y-4 font-['Cairo',sans-serif]">
                  {/* 1. لغات التدريس وأنماط الدراسة */}
                  <div className="space-y-2">
                    <SubSectionHeading
                      title={publicT('public_teaching_languages_and_study_arrangements')}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {university.studyPrograms.teachingLanguages &&
                        university.studyPrograms.teachingLanguages.length > 0 && (
                          <div
                            className={`${UNI_INNER_BOX_CLASS} px-3 py-2.5 flex flex-wrap items-center justify-between gap-2`}
                          >
                            <span className="inline-flex items-center gap-2 text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] shrink-0">
                              <UniversityDoubleCircleMarker />
                              <span>{publicT('public_teaching_languages')}</span>
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {university.studyPrograms.teachingLanguages.map((lang) => (
                                <span
                                  key={lang}
                                  className="bg-white dark:bg-[#10264A] border border-[#0E7C86]/25 dark:border-[#38C6D4]/30 text-[#142B5F] dark:text-[#E2ECF4] px-2.5 py-0.5 rounded-lg text-[10px] sm:text-[10.5px] md:text-[11px] font-bold inline-flex items-center"
                                >
                                  {lang}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                      {university.studyPrograms.studyModes &&
                        university.studyPrograms.studyModes.length > 0 && (
                          <div
                            className={`${UNI_INNER_BOX_CLASS} px-3 py-2.5 flex flex-wrap items-center justify-between gap-2`}
                          >
                            <span className="inline-flex items-center gap-2 text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] shrink-0">
                              <UniversityDoubleCircleMarker />
                              <span>{publicT('public_attendance_arrangements')}</span>
                            </span>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {university.studyPrograms.studyModes.map((mode) => (
                                <span
                                  key={mode}
                                  className="bg-white dark:bg-[#10264A] border border-[#0E7C86]/25 dark:border-[#38C6D4]/30 text-[#142B5F] dark:text-[#E2ECF4] px-2.5 py-0.5 rounded-lg text-[10px] sm:text-[10.5px] md:text-[11px] font-bold inline-flex items-center"
                                >
                                  {mode}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}
                    </div>
                  </div>

                  {/* 2. الدرجات التعليمية المتاحة */}
                  <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                    <SubSectionHeading
                      title={publicT('public_degrees_available_for_admission_and_study')}
                    />

                    <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
                      {(university.studyPrograms.degrees ?? []).map((degree) => (
                        <div
                          key={degree}
                          className={`${UNI_INNER_BOX_CLASS} text-[#142B5F] dark:text-[#F1F5F9] px-2.5 py-2 text-[10.5px] sm:text-[11px] md:text-xs font-bold flex items-start gap-2 min-w-0 w-full`}
                        >
                          <span className="mt-1.5 shrink-0 flex"><UniversityPetrolDiamond /></span>
                          <span className="min-w-0 flex-1 leading-snug break-words text-start">{degree}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 3. الكليات والأقسام الأكاديمية الرئيسية (متجاوبة بالكامل على الهاتف دون خروج أي نص) */}
                  <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                    <SubSectionHeading
                      title={publicT('public_main_faculties_and_academic_departments')}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                      {(university.studyPrograms.faculties ?? []).map((faculty, index) => (
                        <div
                          key={index}
                          className={`${UNI_INNER_BOX_CLASS} text-[#142B5F] dark:text-[#F1F5F9] px-3 py-2.5 text-[11px] sm:text-[11.5px] md:text-xs font-bold flex items-start gap-2 min-w-0 w-full`}
                        >
                          <span className="mt-1.5 shrink-0 flex"><UniversityPetrolDiamond /></span>
                          <span className="min-w-0 flex-1 leading-snug break-words text-start">{faculty}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* 4. أهم التخصصات الرائدة بالجامعة (تفاعلي — متجاوب بدون قص أو خروج نص) */}
                  <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                    <SubSectionHeading
                      title={publicT('public_leading_academic_majors_at_the_university')}
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                      {(() => {
                        const majorLinks = university.studyPrograms.majorLinks ?? [];
                        const idByIndex = new Map<string, string>();
                        for (const entry of majorLinks) {
                          if (entry.majorId) idByIndex.set(entry.label, entry.majorId);
                        }
                        return university.studyPrograms.topKeyMajors?.length
                          ? university.studyPrograms.topKeyMajors.map((label) => ({
                              label,
                              majorId: idByIndex.get(label),
                            }))
                          : majorLinks.map((m) => ({
                              label: m.label,
                              majorId: m.majorId,
                            }));
                      })().map((major, idx) => {
                        const { label: majorName, majorId } = major;

                        return (
                          <button
                            key={majorId || `${majorName}-${idx}`}
                            type="button"
                            onClick={() => onOpenMajor?.(majorId || majorName)}
                            aria-label={publicT('public_open_major_manaratak', { v0: majorName })}
                            title={publicT('public_open_major_manaratak', { v0: majorName })}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 text-[#142B5F] dark:text-[#F1F5F9] text-[11px] sm:text-[11.5px] md:text-xs font-bold group min-w-0 text-start ${UNI_INNER_BOX_CLASS} ${UNI_INNER_INTERACTIVE_CLASS}`}
                          >
                            <span className="flex items-start gap-2 min-w-0 flex-1">
                              <span className="mt-1.5 shrink-0 flex"><UniversityPetrolDiamond /></span>
                              <span className="min-w-0 flex-1 leading-snug break-words">{majorName}</span>
                            </span>
                            <span className="w-5 h-5 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] group-hover:bg-[#142B5F] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
                              <ArrowUpLeft className="w-3 h-3 stroke-[2.4] group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* 5. زر الدليل الرسمي المباشر للبرامج والتخصصات */}
                  {(university.studyPrograms.undergradDirectoryUrl ||
                    university.studyPrograms.postgradDirectoryUrl) && (
                    <OfficialGuideButton
                      href={
                        university.studyPrograms.undergradDirectoryUrl ||
                        university.studyPrograms.postgradDirectoryUrl
                      }
                      label={publicT(
                        'public_explore_the_universitys_official_program_and_major_directory'
                      )}
                    />
                  )}
                </div>
              </section>
            )}

            {/* القسم الرابع: القبول الجامعي والتسجيل للطلاب الدوليين */}
            {university.internationalAdmissions && (
              <section
                className={UNI_SECTION_CARD_CLASS}
                dir={publicDir}
                aria-labelledby="university-admissions"
              >
                <UniversitySectionHeader
                  id="university-admissions"
                  icon={UserCheck}
                  title={publicT('public_4_international_student_admission_and_registration')}
                />

                <div className="space-y-3.5 md:space-y-4 font-['Cairo',sans-serif]">
                  {/* 1. هل تقبل الجامعة طلابًا دوليين؟ (نفس مربع وخط نبذة عن المنحة) */}
                  <div className="space-y-2">
                    <SubSectionHeading
                      title={publicT('public_does_the_university_accept_international_students')}
                      trailing={
                        university.internationalAdmissions.acceptsInternationalStudents === true ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/18 dark:border-[#34BFC9]/25 text-[9.5px] sm:text-[10px] font-bold text-[#0E7C86] dark:text-[#34BFC9]">
                            <CheckCircle2 className="w-3 h-3 shrink-0" />
                            <span>{publicT('public_yes')}</span>
                          </span>
                        ) : undefined
                      }
                    />

                    <UniversityProseBox
                      text={
                        university.internationalAdmissions.acceptsDescription ||
                        (university.internationalAdmissions.acceptsInternationalStudents === true
                          ? publicT('public_international_admission_yes', { v0: university.name })
                          : university.internationalAdmissions.acceptsInternationalStudents ===
                              false
                            ? publicT('public_international_admission_no', {
                                v0: university.name,
                              })
                            : publicT(
                                'public_international_student_admission_status_is_not_specified_in'
                              ))
                      }
                    />
                  </div>

                  {/* 2. روابط وبوابات التقديم الرسمية المعتمدة */}
                  <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                    <SubSectionHeading
                      title={publicT('public_official_admission_links_and_portals')}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {university.internationalAdmissions.undergradAdmissionUrl && (
                        <AdmissionPortalCard
                          href={university.internationalAdmissions.undergradAdmissionUrl}
                          title={publicT('public_undergraduate_admission')}
                          subtitle={publicT('public_degree_requirements')}
                          icon={BookOpenCheck}
                        />
                      )}

                      {university.internationalAdmissions.postgradAdmissionUrl && (
                        <AdmissionPortalCard
                          href={university.internationalAdmissions.postgradAdmissionUrl}
                          title={publicT('public_postgraduate_admission')}
                          subtitle={publicT('public_masters_and_doctorate')}
                          icon={ScrollText}
                        />
                      )}

                      {university.internationalAdmissions.internationalStudentsUrl && (
                        <AdmissionPortalCard
                          href={university.internationalAdmissions.internationalStudentsUrl}
                          title={publicT('public_international_student_and_visa_guide')}
                          subtitle={publicT('public_international_student_office')}
                          icon={Compass}
                        />
                      )}

                      {university.internationalAdmissions.applicationPortalUrl && (
                        <AdmissionPortalCard
                          href={university.internationalAdmissions.applicationPortalUrl}
                          title={publicT('public_main_online_application_portal')}
                          subtitle={publicT(
                            'public_university_registration_and_student_account_platform'
                          )}
                          icon={Send}
                        />
                      )}
                    </div>

                    <div className="flex items-center justify-center gap-1.5 pt-1 text-[9.5px] sm:text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                      <ShieldCheck className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                      <span>
                        {publicT('public_all_portals_take_you_directly_to_the_universitys')}
                      </span>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* القسم الخامس: الرسوم الدراسية وتكاليف الدراسة */}
            {university.tuitionFees && (
              <section
                className={UNI_SECTION_CARD_CLASS}
                dir={publicDir}
                aria-labelledby="university-tuition"
              >
                <UniversitySectionHeader
                  id="university-tuition"
                  icon={Coins}
                  title={publicT('public_5_tuition_and_study_costs')}
                />

                <div className="space-y-3.5 md:space-y-4 font-['Cairo',sans-serif]">
                  {/* 1. متوسط الرسوم السنوية العامة والعملة */}
                  <div className="space-y-2">
                    <SubSectionHeading
                      title={publicT('public_average_annual_tuition')}
                      trailing={
                        university.tuitionFees.currency ? (
                          <span className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                            <span>
                              {publicT('public_currency')} {university.tuitionFees.currency}
                            </span>
                          </span>
                        ) : undefined
                      }
                    />

                    {university.tuitionFees.annualAverageTuition && (
                      <div
                        className={`relative overflow-hidden pl-3 pr-4 py-2.5 md:py-3 ${UNI_INNER_BOX_CLASS} flex items-center gap-2.5`}
                      >
                        <span aria-hidden="true" className={MAJOR_NAVY_PETROL_BAR_CLASS} />
                        <span className={UNI_COMPACT_PETROL_ICON_CLASS}>
                          <Coins className="w-3.25 h-3.25 md:w-3.5 md:h-3.5" strokeWidth={2} />
                        </span>
                        <div className="text-[11px] sm:text-[11.5px] md:text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9] tabular-nums leading-snug">
                          {university.tuitionFees.annualAverageTuition}
                        </div>
                      </div>
                    )}

                    {university.tuitionFees.generalDescription && (
                      <MajorImportantNoteBox
                        label="ملاحظة حول الرسوم"
                        text={university.tuitionFees.generalDescription}
                      />
                    )}
                  </div>

                  {/* 2. تفصيل الرسوم حسب الكلية والمرحلة الدراسية (جدول موحّد بهوية التخصصات) */}
                  {tuitionRows.length > 0 && (
                    <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                      <SubSectionHeading
                        title={publicT('public_fee_breakdown_by_faculty_and_level')}
                      />

                      <div className={MAJOR_TABLE_WRAPPER_CLASS}>
                        <div className={`grid grid-cols-12 ${MAJOR_TABLE_HEADER_ROW_CLASS}`}>
                          <div className="col-span-6 py-2 px-3 text-[10px] sm:text-[11px] font-extrabold text-white text-start">
                            الكلية / المرحلة
                          </div>
                          <div className="col-span-6 py-2 px-3 text-[10px] sm:text-[11px] font-extrabold text-white text-center">
                            الرسوم التقديرية
                          </div>
                        </div>

                        <div className="divide-y divide-[#142B5F]/8 dark:divide-white/8">
                          {tuitionRows.map((row) => (
                            <div
                              key={row.label}
                              className={`grid grid-cols-12 items-center ${MAJOR_TABLE_BODY_ROW_CLASS}`}
                            >
                              <div className="col-span-6 py-2.5 px-3 border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-center gap-2 min-w-0">
                                <UniversityPetrolDiamond />
                                <span className="text-[10.5px] sm:text-[11px] md:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                                  {row.label}
                                </span>
                              </div>
                              <div className="col-span-6 py-2.5 px-3 flex items-center justify-center text-center">
                                <span className="text-[10.5px] sm:text-[11px] md:text-[12px] font-extrabold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums leading-snug">
                                  {row.value}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}

                  {/* 3. زر جدول الرسوم والتكاليف الرسمي بالجامعة */}
                  {university.tuitionFees.officialTuitionUrl && (
                    <OfficialGuideButton
                      href={university.tuitionFees.officialTuitionUrl}
                      label={publicT('public_universitys_official_tuition_and_fees_schedule')}
                    />
                  )}
                </div>
              </section>
            )}

            {/* القسم السادس: المنح الدراسية المتاحة (بطاقات ثلجية هادئة معتمدة كما هي) */}
            {university.scholarships && university.scholarships.length > 0 && (
              <section
                className={UNI_SECTION_CARD_CLASS}
                dir={publicDir}
                aria-labelledby="university-scholarships"
              >
                <UniversitySectionHeader
                  id="university-scholarships"
                  icon={Award}
                  title={publicT('public_6_available_scholarships')}
                />

                <div className="flex items-stretch gap-2.5 overflow-x-auto mn-similar-scroll pb-2 pt-0.5 snap-x snap-mandatory md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-3 md:overflow-visible md:pb-0">
                  {university.scholarships.map((scholarship) => (
                    <article
                      key={scholarship.id}
                      onClick={() =>
                        scholarship.platformScholarshipId &&
                        onOpenScholarship?.(scholarship.platformScholarshipId)
                      }
                      className={`relative overflow-hidden w-[268px] sm:w-[292px] md:w-full h-full shrink-0 rounded-2xl pl-3 pr-3.5 py-3 flex flex-col justify-between gap-2.5 snap-center mn-panel group ${HOME_INNER_CARD_CLASS} ${
                        scholarship.platformScholarshipId ? 'cursor-pointer active:scale-[0.99]' : ''
                      }`}
                    >
                      <span aria-hidden="true" className={MAJOR_NAVY_PETROL_BAR_CLASS} />

                      {/* 1. Calm Card Header */}
                      <div className="flex items-start gap-2.5 min-w-0">
                        <span
                          className={`w-7.5 h-7.5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${HOME_INNER_ICON_CLASS}`}
                        >
                          <GraduationCap className="w-4 h-4 text-white" strokeWidth={1.9} />
                        </span>
                        <div className="flex flex-col items-start text-start min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-1.5 w-full">
                            <h4 className="text-[10.5px] sm:text-[11px] md:text-[12px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug line-clamp-2">
                              {scholarship.name}
                            </h4>
                            {scholarship.platformScholarshipId && (
                              <ArrowUpLeft className="w-3.25 h-3.25 text-[#0E7C86] dark:text-[#DFC276] stroke-[2.4] shrink-0 mt-0.5 transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
                            )}
                          </div>
                          {scholarship.nameEn && (
                            <span
                              dir="ltr"
                              className="text-[9px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight mt-0.5 block text-start truncate max-w-full"
                            >
                              {scholarship.nameEn}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 2. Compact White Fact Chips */}
                      <div className="space-y-1.5">
                        <div className="grid grid-cols-2 gap-1.5">
                          <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                            <MapPin className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                            <span className="text-[9px] sm:text-[9.5px] font-bold text-[#142B5F] dark:text-[#DCE7F0] truncate">
                              {university.country}
                            </span>
                          </div>

                          {scholarship.type && (
                            <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                              <Coins className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                              <span className="text-[9px] sm:text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] truncate">
                                {scholarship.type}
                              </span>
                            </div>
                          )}
                        </div>

                        {scholarship.audience && (
                          <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center gap-1.5 min-w-0">
                            <Users className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                            <p className="text-[9px] sm:text-[9.5px] leading-snug text-[#5C707C] dark:text-[#9BB4C7] font-semibold truncate min-w-0 flex-1">
                              <span className="font-bold text-[#142B5F] dark:text-[#F1F5F9] ml-1">
                                {publicT('public_target_applicants')}
                              </span>
                              <span>{scholarship.audience}</span>
                            </p>
                          </div>
                        )}
                      </div>

                      {/* 3. Calm Official Source Action */}
                      <div className="mt-auto pt-0.5">
                        <a
                          href={scholarship.officialUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(event) => event.stopPropagation()}
                          className="group/link w-full inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-[#10264A] border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 hover:bg-gradient-to-l hover:from-[#142B5F] hover:via-[#133A6A] hover:to-[#0E7C86] hover:border-transparent text-[#142B5F] dark:text-[#F1F5F9] hover:text-white text-[10px] font-extrabold transition-all"
                        >
                          <span>{publicT('public_official_source')}</span>
                          <ExternalLink className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4] group-hover/link:text-[#DFC276] shrink-0 transition-colors" />
                        </a>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {/* الأقسام 7 إلى 11: اللغة، المستندات، السكن، المعيشة، التواصل */}
            <UniversityDecisionSections university={university} onOpenExam={onOpenExam} />

            {/* القسم 12: خدمات تساعدك بالتقديم */}
            {contextualServices.length > 0 && (
              <section className={UNI_SECTION_CARD_CLASS} dir={publicDir}>
                <UniversitySectionHeader
                  icon={Briefcase}
                  title={publicT('public_services_that_may_help_during_your_application')}
                />

                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 md:gap-2.5 items-stretch">
                  {contextualServices.map((service) => (
                    <button
                      key={service.id}
                      type="button"
                      onClick={() => onOpenService?.(service)}
                      className={`h-full relative overflow-hidden group flex items-center justify-between gap-2.5 pl-2.5 pr-3.5 py-2.5 md:p-3 text-start ${UNI_INNER_BOX_CLASS} ${UNI_INNER_INTERACTIVE_CLASS}`}
                    >
                      <span aria-hidden="true" className={MAJOR_NAVY_PETROL_BAR_CLASS} />
                      <span className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`w-6.5 h-6.5 md:w-7 md:h-7 rounded-lg flex items-center justify-center shrink-0 ${HOME_INNER_ICON_CLASS}`}
                        >
                          <Briefcase className="w-3.25 h-3.25 text-white" strokeWidth={1.9} />
                        </span>

                        <span className="min-w-0 flex-1">
                          <span className="block text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                            {service.title}
                          </span>
                          <span className="mt-0.5 block text-[9.5px] sm:text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                            {service.category}
                          </span>
                        </span>
                      </span>

                      <span className="w-6 h-6 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] group-hover:bg-[#142B5F] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
                        <ArrowUpLeft className="h-3.25 w-3.25 stroke-[2.3]" />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* القسم 13: مقالات وأدلة مرتبطة */}
            {university.relatedArticles && university.relatedArticles.length > 0 && (
              <section className={UNI_SECTION_CARD_CLASS} dir={publicDir}>
                <UniversitySectionHeader
                  icon={BookOpenText}
                  title={publicT('public_related_articles_and_guides')}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-2.5 items-stretch">
                  {university.relatedArticles.map((article) => (
                    <button
                      key={article.id}
                      type="button"
                      onClick={() => onOpenArticle?.(article.id)}
                      disabled={!onOpenArticle}
                      className={`h-full relative overflow-hidden group flex items-center justify-between gap-2.5 p-2.5 md:p-3 text-start ${UNI_INNER_BOX_CLASS} ${
                        onOpenArticle ? UNI_INNER_INTERACTIVE_CLASS : ''
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <span
                          className={`w-6.5 h-6.5 md:w-7 md:h-7 rounded-lg flex items-center justify-center shrink-0 ${HOME_INNER_ICON_CLASS}`}
                        >
                          <BookOpenText className="h-3.25 w-3.25 text-white" strokeWidth={1.9} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] mb-0.5">
                            <span>{article.typeLabel || publicT('public_article')}</span>
                            {article.category && (
                              <span className="text-[#5C707C] dark:text-[#9BB4C7]">
                                · {article.category}
                              </span>
                            )}
                          </div>
                          <p className="text-[10.5px] sm:text-[11px] md:text-xs font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] line-clamp-2">
                            {article.title}
                          </p>
                          {article.meta && (
                            <p className="mt-0.5 line-clamp-1 text-[9.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                              {article.meta}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="w-6 h-6 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] group-hover:bg-[#142B5F] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
                        <ArrowUpLeft className="h-3.25 w-3.25 stroke-[2.3]" />
                      </span>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* القسم 14: أزرار الإجراءات السفلية (مشاركة وحفظ الجامعة — مطابقة لـ MajorDetailFooterActions) */}
            <div className="px-0.5 pt-1 pb-2 flex justify-center gap-2.5 w-full">
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== 'undefined' && navigator.clipboard) {
                    navigator.clipboard.writeText(window.location.href).catch(() => {});
                  }
                  showToast('تم نسخ رابط الجامعة للمشاركة');
                }}
                className="py-2.5 md:py-3 px-4 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-[0_2px_8px_rgba(20,43,95,0.05)] active:scale-95 cursor-pointer bg-white dark:bg-[#10264A] text-[#142B5F] dark:text-[#F1F5F9] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 hover:border-[#0E7C86]/45 flex-1 max-w-[175px] mn-panel text-[11px] md:text-[12.5px] font-bold"
              >
                <span>مشاركة الجامعة</span>
                <Share2 className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#38C6D4]" />
              </button>

              <button
                type="button"
                onClick={(e) => {
                  onToggleSave?.(e);
                  showToast(isSaved ? 'تمت إزالة الجامعة من المفضلة' : 'تم حفظ الجامعة في المفضلة');
                }}
                className="py-2.5 md:py-3 px-4 rounded-2xl flex items-center justify-center gap-2 transition-all shadow-[0_6px_16px_rgba(20,43,95,0.2)] active:scale-95 cursor-pointer flex-1 max-w-[175px] bg-[#142B5F] hover:bg-[#133A6A] text-white mn-inverse text-[11px] md:text-[12.5px] font-bold"
              >
                <span>{isSaved ? 'محفوظة بالمفضلة' : 'حفظ الجامعة'}</span>
                <Bookmark
                  className={`w-3.5 h-3.5 md:w-4 md:h-4 ${
                    isSaved ? 'fill-[#38C6D4] text-[#38C6D4]' : 'text-[#38C6D4]'
                  }`}
                />
              </button>
            </div>
          </>
        )}
      </div>

      {/* Action Notification Toast */}
      {actionToast && (
        <div className="fixed bottom-6 inset-x-4 max-w-xs mx-auto bg-[#142B5F] border border-[#0E7C86]/50 text-white px-4 py-2.5 rounded-full shadow-2xl z-50 flex items-center justify-center gap-2 text-[11px] font-bold animate-in fade-in slide-in-from-bottom-2">
          <Check className="w-3.5 h-3.5 text-[#38C6D4]" />
          <span>{actionToast}</span>
        </div>
      )}
    </div>
  );
};

/* ============================================================================
   UNIFIED CLEAN HELPER COMPONENTS (MANARATAK OFFICIAL IDENTITY)
   ============================================================================ */

/* Centered Main Section Header (Exact Match to PublishedScholarshipDetails OfficialSectionHeader) */
function UniversitySectionHeader({
  id,
  icon: Icon,
  title,
}: {
  id?: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
}) {
  const { dir: publicDir } = usePublicTemplateTranslation();
  const displayTitle = normalizeMajorSectionTitle(title);
  const underlineGradient =
    publicDir === 'ltr'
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
        className="scroll-mt-28 flex items-center justify-center mb-3.5 md:mb-4 font-['Cairo',sans-serif]"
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
            <h2 className="text-[13.5px] sm:text-[14px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug tracking-tight text-start font-['Cairo',sans-serif]">
              {displayTitle}
            </h2>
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

/* Unified Prose Box (100% Identical to «نبذة عن المنحة» in PublishedScholarshipDetails) */
function UniversityProseBox({ text }: { text?: string }) {
  return (
    <div
      className={`relative overflow-hidden ${UNI_INNER_BOX_CLASS} pl-3.5 pr-4 py-3 md:p-4 text-start`}
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-2.5 right-0 bottom-2.5 w-[3px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]"
      />
      <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#203442] dark:text-[#DCE7F0] leading-[1.9] text-start font-['Cairo',sans-serif] pr-1 whitespace-pre-line">
        {text}
      </p>
    </div>
  );
}

/* Slightly Enlarged Double-Circle Marker for Teaching Languages & Study Arrangements */
function UniversityDoubleCircleMarker() {
  return (
    <span
      aria-hidden="true"
      className="w-3 h-3 md:w-3.5 md:h-3.5 rounded-full bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/25 border-[1.5px] border-[#0E7C86] dark:border-[#34BFC9] flex items-center justify-center shrink-0"
    >
      <span className="w-1.25 h-1.25 md:w-1.5 md:h-1.5 rounded-full bg-[#142B5F] dark:bg-[#34BFC9]" />
    </span>
  );
}

/* Vertically Centered Petrol Diamond ("جوهرة") for Degrees, Faculties, Majors, and Tuition Rows */
function UniversityPetrolDiamond() {
  return (
    <span
      aria-hidden="true"
      className="w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#34BFC9] shrink-0"
    />
  );
}

/* Compact Petrol Checkmark Badge for Accepted Language Exams & Required Documents */
function UniversityPetrolCheckMarker({ alignTop = false }: { alignTop?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`w-3.5 h-3.5 rounded-full bg-[#0E7C86] dark:bg-[#34BFC9] text-white dark:text-[#0A1326] flex items-center justify-center shrink-0 ${
        alignTop ? 'mt-0.5' : ''
      }`}
    >
      <Check className="w-2.25 h-2.25 stroke-[3]" />
    </span>
  );
}

function HeroFactTile({
  icon: Icon,
  label,
  value,
  tabular = false,
}: {
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  label: string;
  value: string | number;
  tabular?: boolean;
}) {
  return (
    <div className={`p-2.5 md:p-3.5 ${UNI_TOP_CARD_SURFACE_CLASS} flex items-center gap-2.5 md:gap-3 min-w-0`}>
      <span className={UNI_TOP_FACT_ICON_CLASS}>
        <Icon className="w-4 h-4 md:w-4.5 md:h-4.5" strokeWidth={1.9} />
      </span>
      <div className="flex flex-col min-w-0 text-start flex-1">
        <span className="text-[10px] sm:text-[10.5px] md:text-xs font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate">
          {label}
        </span>
        <span
          className={`text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug mt-0.5 truncate ${
            tabular ? 'tabular-nums' : ''
          }`}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

/* Tier 2 Sub-Section Heading: Minimal Navy+Petrol Dual Vertical Bars (Clean, Zero Icon Box Noise) */
function SubSectionHeading({
  title,
  trailing,
}: {
  title: string;
  trailing?: React.ReactNode;
}) {
  return (
    <div className="flex items-center justify-between gap-2 flex-wrap">
      <div className="inline-flex items-center gap-2 min-w-0">
        <MajorDualBarMarker />
        <h3 className="text-[11px] sm:text-[11.5px] md:text-[12.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
          {title}
        </h3>
      </div>
      {trailing && <div className="shrink-0">{trailing}</div>}
    </div>
  );
}

/* Interactive Admission Portal Card (Unified Inner Box + Compact Soft-Petrol Icon) */
function AdmissionPortalCard({
  href,
  title,
  subtitle,
  icon: Icon,
}: {
  href: string;
  title: string;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className={`group relative overflow-hidden px-2.5 py-2.5 md:p-3 flex items-center justify-between gap-2.5 text-start min-w-0 ${UNI_INNER_BOX_CLASS} ${UNI_INNER_INTERACTIVE_CLASS}`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span className={UNI_COMPACT_PETROL_ICON_CLASS}>
          <Icon className="w-3.25 h-3.25 md:w-3.5 md:h-3.5" strokeWidth={2} />
        </span>
        <div className="flex flex-col min-w-0 flex-1">
          <span className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug truncate">
            {title}
          </span>
          {subtitle && (
            <span className="text-[9.5px] sm:text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-snug truncate mt-0.5">
              {subtitle}
            </span>
          )}
        </div>
      </div>

      <span className="w-6 h-6 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] group-hover:bg-[#142B5F] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
        <ExternalLink className="w-3 h-3 stroke-[2.2]" />
      </span>
    </a>
  );
}

function UniversityDecisionSections({
  university,
  onOpenExam,
}: {
  university: University;
  onOpenExam?: (examId: string) => void;
}) {
  const { t: publicT, dir: publicDir } = usePublicTemplateTranslation();

  const language = university.languageRequirements;
  const documents = university.documentRequirements;
  const housing = university.housing;
  const livingCosts = university.livingCosts;
  const contacts = university.officialContacts;
  const dataTrust = university.dataTrust;

  return (
    <>
      {/* 7. متطلبات اللغة */}
      {language && (
        <section
          className={UNI_SECTION_CARD_CLASS}
          dir={publicDir}
          aria-labelledby="language-requirements"
        >
          <UniversitySectionHeader
            id="language-requirements"
            icon={Languages}
            title={publicT('public_7_language_requirements')}
          />

          <div className="space-y-3.5">
            <div className="grid grid-cols-2 gap-2 md:gap-2.5">
              <CompactFact
                label={publicT('public_are_there_language_requirements')}
                value={language.required ? publicT('public_yes') : publicT('public_no')}
                icon={CheckCircle2}
                accentValue={language.required}
              />
              <CompactFact
                label={publicT('public_required_language')}
                value={language.languages.join('، ')}
                icon={Languages}
              />
            </div>

            <div className="space-y-2 pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
              <SubSectionHeading title={publicT('public_accepted_exams')} />

              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2">
                {(() => {
                  const examIdByKey = new Map<string, string>();
                  for (const link of language.acceptedTestLinks ?? []) {
                    if (link.examId) examIdByKey.set(link.label, link.examId);
                  }
                  return language.acceptedTests.map((label) => {
                  const examId = examIdByKey.get(label) || '';

                  return examId ? (
                    <button
                      type="button"
                      key={label}
                      onClick={() => onOpenExam?.(examId)}
                      className={`px-2.5 py-2 flex items-center justify-between gap-2 text-start group min-w-0 ${UNI_INNER_BOX_CLASS} ${UNI_INNER_INTERACTIVE_CLASS}`}
                      title={publicT('public_open_page_title', { v0: label })}
                    >
                      <span className="flex items-center gap-2 min-w-0">
                        <UniversityPetrolCheckMarker />
                        <span
                          className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug break-words"
                          dir="ltr"
                        >
                          {label}
                        </span>
                      </span>
                      <span className="w-5 h-5 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] group-hover:bg-[#142B5F] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
                        <ArrowUpLeft className="w-3 h-3 stroke-[2.3]" />
                      </span>
                    </button>
                  ) : (
                    <div
                      key={label}
                      className={`${UNI_INNER_BOX_CLASS} px-2.5 py-2 flex items-center gap-2 min-w-0`}
                    >
                      <UniversityPetrolCheckMarker />
                      <span
                        className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug break-words"
                        dir="ltr"
                      >
                        {label}
                      </span>
                    </div>
                  );
                });
                })()}
              </div>
            </div>

            <OfficialGuideButton
              href={language.officialUrl}
              label={publicT('public_official_language_requirements')}
            />
          </div>
        </section>
      )}

      {/* 8. المستندات المطلوبة للتقديم */}
      {documents && (
        <section
          className={UNI_SECTION_CARD_CLASS}
          dir={publicDir}
          aria-labelledby="required-documents-title"
        >
          <UniversitySectionHeader
            id="required-documents-title"
            icon={FileCheck}
            title={publicT('public_8_required_documents')}
          />

          <div className="space-y-3.5">
            <DocumentList
              title={publicT('public_general_required_documents')}
              items={documents.generalDocuments}
            />

            {documents.graduateAdditionalDocuments.length > 0 && (
              <div className="pt-3 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                <DocumentList
                  title={publicT('public_additional_postgraduate_requirements')}
                  items={documents.graduateAdditionalDocuments}
                />
              </div>
            )}

            <OfficialGuideButton
              href={documents.officialUrl}
              label={publicT('public_official_required_documents_guide')}
            />
          </div>
        </section>
      )}

      {/* 9. السكن الجامعي */}
      {housing && (
        <section
          className={UNI_SECTION_CARD_CLASS}
          dir={publicDir}
          aria-labelledby="university-housing"
        >
          <UniversitySectionHeader
            id="university-housing"
            icon={Home}
            title={publicT('public_9_university_accommodation')}
          />

          <div className="space-y-3">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-2.5">
              <CompactFact
                label={publicT('public_is_accommodation_available')}
                value={housing.available ? publicT('public_yes') : publicT('public_no')}
                icon={Home}
                accentValue={housing.available}
              />
              <CompactFact
                label={publicT('public_international_students')}
                value={
                  housing.internationalStudentsEligible
                    ? publicT('public_eligible')
                    : publicT('public_ineligible')
                }
                icon={Users}
                accentValue={housing.internationalStudentsEligible}
              />
              <CompactFact
                label={publicT('public_typical_cost')}
                value={housing.typicalCost}
                icon={Coins}
              />
              <CompactFact
                label={publicT('public_currency_2')}
                value={housing.currency}
                icon={Banknote}
              />
            </div>

            {housing.officialUrl && (
              <OfficialGuideButton
                href={housing.officialUrl}
                label={publicT('public_official_university_accommodation_guide')}
              />
            )}
          </div>
        </section>
      )}

      {/* 10. تكاليف المعيشة */}
      {livingCosts && (
        <section
          className={UNI_SECTION_CARD_CLASS}
          dir={publicDir}
          aria-labelledby="university-living-costs-title"
        >
          <UniversitySectionHeader
            id="university-living-costs-title"
            icon={Wallet}
            title={publicT('public_10_living_costs')}
          />

          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2 md:gap-2.5">
              <CompactFact
                label={publicT('public_estimated_monthly_cost')}
                value={livingCosts.monthlyEstimate}
                icon={Coins}
              />
              <CompactFact
                label={publicT('public_currency_2')}
                value={livingCosts.currency}
                icon={Banknote}
              />
            </div>

            {livingCosts.variationNote && (
              <MajorImportantNoteBox
                label="ملاحظة حول تكاليف المعيشة"
                text={livingCosts.variationNote}
              />
            )}

            {livingCosts.officialUrl && (
              <OfficialGuideButton
                href={livingCosts.officialUrl}
                label={publicT('public_official_living_cost_information_and_guide')}
              />
            )}
          </div>
        </section>
      )}

      {/* 11. بيانات التواصل والروابط الرسمية */}
      {contacts && (
        <section
          className={UNI_SECTION_CARD_CLASS}
          dir={publicDir}
          aria-labelledby="university-contacts"
        >
          <UniversitySectionHeader
            id="university-contacts"
            icon={Phone}
            title={publicT('public_11_contact_details_and_official_links')}
          />

          <div className="flex flex-col gap-3">
            <div className="space-y-2">
              <SubSectionHeading title="قنوات التواصل والجهات الرسمية" />

              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {contacts.phone && (
                  <ReferenceLink
                    href={`tel:${contacts.phone.replace(/\s/g, '')}`}
                    label={publicT('public_official_phone_number')}
                    value={contacts.phone}
                    icon={Phone}
                    ltrValue
                  />
                )}
                <ReferenceLink
                  href={contacts.officialWebsite}
                  label={publicT('public_official_website')}
                  value={getUrlDisplayHost(contacts.officialWebsite)}
                  icon={Globe}
                  ltrValue
                />
                {contacts.mainSocial && (
                  <ReferenceLink
                    href={contacts.mainSocial.url}
                    label={publicT('public_social_media')}
                    value={contacts.mainSocial.label}
                    icon={Share2}
                  />
                )}
                {contacts.governmentRegister && (
                  <ReferenceLink
                    href={contacts.governmentRegister.url}
                    label={publicT('public_official_organization')}
                    value={contacts.governmentRegister.label}
                    icon={ShieldCheck}
                  />
                )}
              </div>
            </div>

            {contacts.usefulLinks && contacts.usefulLinks.length > 0 && (
              <div className="flex flex-col gap-2">
                {contacts.usefulLinks.map((link) => (
                  <OfficialGuideButton key={link.url} href={link.url} label={link.label} />
                ))}
              </div>
            )}

            {dataTrust && (
              <div
                className={`flex flex-wrap items-center justify-between gap-2 ${UNI_INNER_BOX_CLASS} px-3 py-2.5 text-[9.5px] sm:text-[10px] font-bold`}
              >
                <span className="flex items-center gap-2 text-[#142B5F] dark:text-[#F1F5F9]">
                  <ShieldCheck className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                  <span>
                    {publicT('public_last_information_verification')}{' '}
                    <span className="text-[#5C707C] dark:text-[#9BB4C7] font-semibold">
                      {dataTrust.lastVerified}
                    </span>
                  </span>
                </span>
                <a
                  href={dataTrust.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#0E7C86] dark:text-[#38C6D4] hover:text-[#142B5F] dark:hover:text-[#DFC276] transition-colors"
                >
                  <span>
                    {publicT('public_source')} {dataTrust.sourceLabel}
                  </span>
                  <ArrowUpLeft className="h-3.25 w-3.25 shrink-0" />
                </a>
              </div>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function getUrlDisplayHost(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

/* Official Contact Link Card (Keeps Existing Navy->Petrol Gradient Icon Color, Smaller Icon Size) */
function ReferenceLink({
  href,
  label,
  value,
  icon: Icon = Globe,
  ltrValue = false,
}: {
  href: string;
  label: string;
  value: string;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  ltrValue?: boolean;
}) {
  return (
    <a
      href={href}
      target={href.startsWith('tel:') ? undefined : '_blank'}
      rel={href.startsWith('tel:') ? undefined : 'noopener noreferrer'}
      className={`group relative overflow-hidden flex items-center justify-between gap-2.5 px-2.5 py-2.5 md:p-3 min-w-0 ${UNI_INNER_BOX_CLASS} ${UNI_INNER_INTERACTIVE_CLASS}`}
    >
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <span
          className={`w-6.5 h-6.5 md:w-7 md:h-7 rounded-lg flex items-center justify-center shrink-0 ${HOME_INNER_ICON_CLASS}`}
        >
          <Icon className="w-3.25 h-3.25 text-white" strokeWidth={1.9} />
        </span>
        <div className="flex flex-col items-start min-w-0 flex-1 text-start">
          <span className="text-[9.5px] sm:text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate max-w-full">
            {label}
          </span>
          <span
            dir={ltrValue ? 'ltr' : undefined}
            className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug truncate mt-0.5 max-w-full"
          >
            {value}
          </span>
        </div>
      </div>

      <span className="w-6 h-6 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] group-hover:bg-[#142B5F] group-hover:text-[#DFC276] flex items-center justify-center shrink-0 transition-all">
        <ArrowUpLeft className="h-3.25 w-3.25 stroke-[2.3]" />
      </span>
    </a>
  );
}

/* Unified Fact Box for Language Requirements, Accommodation, and Living Costs (Compact Soft-Petrol Icon) */
function CompactFact({
  label,
  value,
  icon: Icon,
  accentValue = false,
}: {
  label: string;
  value: string;
  icon?: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  accentValue?: boolean;
}) {
  return (
    <div className={`p-2.5 md:p-3 ${UNI_INNER_BOX_CLASS} flex items-center gap-2.5 min-w-0`}>
      {Icon && (
        <span className={UNI_COMPACT_PETROL_ICON_CLASS}>
          <Icon className="w-3.25 h-3.25 md:w-3.5 md:h-3.5" strokeWidth={2} />
        </span>
      )}
      <div className="flex flex-col min-w-0 flex-1 text-start">
        <span className="text-[9.5px] sm:text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate">
          {label}
        </span>
        <span
          className={`text-[10.5px] sm:text-[11px] md:text-xs font-bold leading-snug mt-0.5 tabular-nums truncate ${
            accentValue
              ? 'text-[#0E7C86] dark:text-[#34BFC9]'
              : 'text-[#142B5F] dark:text-[#F1F5F9]'
          }`}
        >
          {value}
        </span>
      </div>
    </div>
  );
}

function DocumentList({
  title,
  items,
}: {
  title: string;
  items: string[];
}) {
  return (
    <div className="space-y-2">
      <SubSectionHeading title={title} />

      <ul className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
        {items.map((item) => (
          <li
            key={item}
            className={`${UNI_INNER_BOX_CLASS} px-2.5 py-2 flex items-start gap-2 min-w-0`}
          >
            <UniversityPetrolCheckMarker alignTop />
            <span className="text-[10.5px] sm:text-[11px] md:text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
              {item}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/* Official External Guide CTA (Exact Match to HomeSectionCta Approved Button Style) */
function OfficialGuideButton({
  href,
  label,
}: {
  href?: string;
  label: string;
}) {
  if (!href) return null;
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="group relative w-full overflow-hidden rounded-xl px-3.5 py-2 sm:py-2.5 bg-[#F6F8FA] hover:bg-gradient-to-l hover:from-[#142B5F] hover:via-[#133A6A] hover:to-[#0E7C86] dark:bg-[#0B1529]/70 dark:hover:from-[#0E7C86] dark:hover:to-[#142B5F] border border-[#0E7C86]/28 hover:border-transparent dark:border-[#38C6D4]/30 flex items-center justify-center gap-2 transition-all duration-200 active:scale-[0.99] font-['Cairo',sans-serif] cursor-pointer"
    >
      <span className="text-[10.5px] sm:text-[11.5px] md:text-[12.5px] font-extrabold text-[#142B5F] group-hover:text-white dark:text-[#EDF5F5] text-center leading-snug truncate transition-colors">
        {label}
      </span>
      <span className="w-5 h-5 sm:w-5.5 sm:h-5.5 rounded-full bg-[#0E7C86]/12 group-hover:bg-white/20 dark:bg-[#142B5F] dark:border dark:border-[#DFC276]/45 inline-flex items-center justify-center shrink-0 transition-colors">
        <ArrowUpLeft className="w-3.25 h-3.25 text-[#0E7C86] group-hover:text-[#DFC276] dark:text-[#DFC276] stroke-[2.5] transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
      </span>
    </a>
  );
}
