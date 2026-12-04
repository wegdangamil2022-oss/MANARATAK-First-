import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useEffect } from 'react';
import { prefetchGlobalCoursesCatalog } from './CoursesSearchPage';
import {
  ArrowLeft,
  Award,
  BadgeCheck,
  BookOpen,
  BookOpenCheck,
  Briefcase,
  ChevronLeft,
  CreditCard,
  ExternalLink,
  Globe2,
  GraduationCap,
  Layers3,
  Lock,
  PlayCircle,
  ShieldCheck,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react';

type CourseTrack = 'imported' | 'native' | 'paid';

type PathFeature = {
  label: string;
  icon: React.ElementType;
};

interface CoursesLandingPageProps {
  onBack?: () => void;
  onOpenTrack?: (track: CourseTrack) => void;
  onRestrictedTrack?: () => void;
}

interface CoursePathCardProps {
  title: string;
  eyebrow?: string;
  badge?: string;
  description: string;
  icon: React.ElementType;
  features: PathFeature[];
  footer?: string;
  cta: string;
  isRestricted?: boolean;
  onClick?: () => void;
}

function CoursePathCard({ title, description, icon: Icon, features, cta, isRestricted, onClick }: CoursePathCardProps) {
  const { t: publicT } = usePublicTemplateTranslation();

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onClick?.();
        }
      }}
      onClick={onClick}
      className="bg-white dark:bg-[#10264A] rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 shadow-[0_4px_16px_rgba(20,43,95,0.04)] hover:shadow-[0_8px_24px_rgba(20,43,95,0.09)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.28)] transition-all duration-150 relative overflow-hidden group mn-panel cursor-pointer select-none w-full h-full flex flex-col active:scale-[0.985]"
    >
      {/* Subtle Official Top Hairline */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/32 dark:via-[#DFC276]/38 to-transparent"
      />

      <div className="p-3.5 sm:p-4 md:p-5 space-y-2 flex-1 flex flex-col justify-between">
        <div className="space-y-1.5">
          {/* Inline Horizontal Header: Compact Navy #142B5F Icon Box directly beside Title */}
          <div className="flex items-center justify-between gap-2 w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="relative w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_3px_10px_rgba(20,43,95,0.2)] border border-[#DFC276]/35 overflow-hidden transition-transform duration-200 group-hover:scale-105">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 right-0 w-2 h-2 bg-[#DFC276] rounded-bl-[4px]"
                />
                <Icon className="w-4 h-4 sm:w-[17px] sm:h-[17px] text-[#DFC276] stroke-[2.1] relative z-10" />
              </div>

              <div className="flex flex-col items-start min-w-0">
                <h3 className="text-[13px] sm:text-[14px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif] leading-tight group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] transition-colors text-start">
                  {title}
                </h3>
                <div className="mt-1 h-[1.5px] w-14 rounded-full bg-[linear-gradient(270deg,rgba(14,124,134,0.8)_0%,rgba(20,43,95,0.35)_75%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(223,194,118,0.9)_0%,rgba(223,194,118,0.35)_75%,transparent_100%)]" />
              </div>
            </div>

            {isRestricted && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/15 text-[10px] font-bold text-[#5C707C] dark:text-[#DFC276] shrink-0">
                <Lock className="w-2.5 h-2.5" />
                <span>{publicT('public_unavailable')}</span>
              </span>
            )}
          </div>

          <p className="text-[11px] sm:text-[11.5px] text-[#5C707C] dark:text-[#9BB4C7] font-semibold leading-[1.65] text-start line-clamp-2 font-['Cairo',sans-serif]">
            {description}
          </p>
        </div>

        <div className="space-y-1.5 pt-0.5 text-start">
          {features.map(({ label, icon: FeatureIcon }) => (
            <div
              key={label}
              className="min-w-0 overflow-hidden rounded-lg border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 group-hover:bg-white dark:group-hover:bg-[#142342] px-2.5 py-1.5 flex items-center gap-2 text-[10px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#DCE7F0] font-['Cairo',sans-serif] transition-colors"
            >
              <FeatureIcon className="w-3.5 h-3.5 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" />
              <span className="min-w-0 leading-tight break-words">{label}</span>
            </div>
          ))}
        </div>

        <div className="pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
          <button
            type="button"
            className="w-full bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 text-white border border-transparent dark:border-[#38C6D4]/25 rounded-xl py-2 md:py-2.5 px-3.5 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer shadow-2xs mn-inverse group/btn font-['Cairo',sans-serif]"
            data-mn-design="8bba664dec"
          >
            <span className="text-[11px] sm:text-[12px] font-bold text-white font-['Cairo',sans-serif]">{cta}</span>
            <ChevronLeft className="w-3.5 h-3.5 text-[#DFC276] group-hover/btn:-translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>
    </div>
  );
}

export const CoursesLandingPage: React.FC<CoursesLandingPageProps> = ({ onBack, onOpenTrack }) => {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();

  useEffect(() => {
    if (import.meta.env.VITE_PUBLIC_TEMPLATE_DATA_MODE !== 'prototype') {
      prefetchGlobalCoursesCatalog(language === 'en' ? 'en' : 'ar');
    }
  }, [language]);

  return (
    <div
      className="min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] text-[#203442] dark:text-[#EDF5F5] pb-24 font-['Cairo',sans-serif] select-none mn-panel dark:[--mn-border:rgba(126,174,229,0.28)]"
      dir={publicDir}
    >
      <div className="relative mn-search-hero mn-section-hero-unified text-white px-3 sm:px-4 pt-2.5 pb-2.5 sm:pt-4 sm:pb-3 overflow-hidden shadow-xs mn-inverse w-full">
        {onBack && (
          <button
            onClick={onBack}
            className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-8 h-8 bg-black/25 hover:bg-black/40 border border-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-all z-30 cursor-pointer text-white shadow-xs active:scale-95"
            title={publicT('public_back')}
            aria-label={publicT('public_back')}
          >
            <ChevronLeft className="w-4 h-4 rotate-180 text-white" />
          </button>
        )}

        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-3 left-5 grid grid-cols-5 gap-1.5 opacity-20">
            {Array.from({ length: 20 }).map((_, i) => (
              <div key={i} className="w-1 h-1 rounded-full bg-[#DFC276]" />
            ))}
          </div>

          <div className="absolute -top-12 -left-12 w-56 h-56 rounded-full border border-[#DFC276]/20 pointer-events-none" />
          <div className="absolute -top-6 -left-6 w-72 h-72 rounded-full border border-[#DFC276]/12 pointer-events-none" />

          <svg
            className="absolute -right-4 bottom-0 h-36 w-36 text-white/10 pointer-events-none"
            viewBox="0 0 200 200"
            fill="currentColor"
          >
            <rect x="140" y="50" width="16" height="150" />
            <polygon points="148,25 138,50 158,50" />
            <circle cx="148" cy="20" r="3" />
            <path d="M 80,130 Q 115,70 150,130 Z" />
            <circle cx="115" cy="65" r="4" />
            <rect x="70" y="80" width="12" height="120" />
            <polygon points="76,60 68,80 84,80" />
          </svg>

          <svg
            className="absolute bottom-0 inset-x-0 w-full h-12 opacity-25"
            viewBox="0 0 500 80"
            fill="none"
            preserveAspectRatio="none"
          >
            <path d="M-20,70 Q250,-20 520,70" stroke="#DFC276" strokeWidth="2" fill="none" />
          </svg>
        </div>

        <div className="max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto text-center relative z-10 space-y-1.5 sm:space-y-2 md:space-y-3 pt-1 md:pt-3 my-auto w-full">
          <div className="flex justify-center">
            <Sparkles className="h-4.5 w-4.5 sm:h-5 sm:w-5 md:h-6 md:w-6 text-[#DFC276] drop-shadow-[0_0_8px_rgba(223,194,118,0.75)]" aria-hidden="true" />
          </div>

          <div className="space-y-0.5 md:space-y-1.5">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white leading-tight font-['Cairo',sans-serif] tracking-tight">
              {publicDir === 'rtl' ? (
                <>
                  <span className="text-white">دليل الدورات</span>{' '}
                  <span className="text-[#DFC276]">والبرامج التدريبية</span>
                </>
              ) : (
                <>
                  <span className="text-white">{publicT('public_directory_of')}</span>{' '}
                  <span className="text-[#DFC276]">{publicT('public_courses_and_training_programs')}</span>
                </>
              )}
            </h1>

            <div className="flex justify-center pt-0.5 pb-0.5">
              <div className="w-10 md:w-14 h-0.5 bg-gradient-to-r from-[#C6A44E] via-[#DFC276] to-[#DFC276] rounded-full" />
            </div>

            <p className="text-[12px] sm:text-[13.5px] md:text-[15px] text-[#DDEFF2] font-medium font-['Cairo',sans-serif] leading-relaxed max-w-md md:max-w-2xl mx-auto px-2 line-clamp-2">
              {publicT('public_choose_a_training_path_that_fits_your_goals')}
            </p>
          </div>
        </div>

        <div className="w-full max-w-md md:max-w-2xl mx-auto mn-inline-gutter mt-2.5 sm:mt-3 md:mt-4 relative z-20 pb-0 md:pb-1">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 md:gap-3.5">
            <div className="min-w-0 overflow-hidden bg-white dark:bg-[#10264A] border-1.5 border-[#142B5F]/18 dark:border-white/14 rounded-xl sm:rounded-2xl px-1 py-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] h-[48px] sm:h-[62px] md:h-[70px] mn-panel">
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[9.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <Globe2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                <span className="min-w-0 leading-tight break-words">{publicT('public_global_platforms')}</span>
              </div>
            </div>

            <div className="min-w-0 overflow-hidden bg-white dark:bg-[#10264A] border-1.5 border-[#142B5F]/18 dark:border-white/14 rounded-xl sm:rounded-2xl px-1 py-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] h-[48px] sm:h-[62px] md:h-[70px] mn-panel">
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[9.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <Award className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                <span className="min-w-0 leading-tight break-words">{publicT('public_accredited_certificates')}</span>
              </div>
            </div>

            <div className="min-w-0 overflow-hidden bg-white dark:bg-[#10264A] border-1.5 border-[#142B5F]/18 dark:border-white/14 rounded-xl sm:rounded-2xl px-1 py-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] h-[48px] sm:h-[62px] md:h-[70px] mn-panel">
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[9.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <TrendingUp className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                <span className="min-w-0 leading-tight break-words">{publicT('public_progress_tracking')}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Official Gold Divider Ribbon */}
      <div className="w-full h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45 dark:from-[#C6A44E]/30 dark:via-[#DFC276]/65 dark:to-[#DFC276]/30 mb-3 md:mb-5" />

      <div className="max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1 sm:px-2 md:px-4 pt-1 space-y-3">
        <div className="flex flex-col gap-2.5 sm:gap-3 md:grid md:grid-cols-3 md:gap-4 items-stretch">
          <CoursePathCard
            title={publicT('public_global_courses')}
            description="استكشف مئات الدورات والبرامج المعتمدة التي تجمعها لك منصة منارتك من كبرى الجامعات والمنصات التعليمية العالمية، مع توجيهك المباشر للتسجيل والدراسة من المصدر الرسمي بكل موثوقية."
            icon={Globe2}
            isRestricted={false}
            features={[
              { label: publicT('public_global_platforms'), icon: Layers3 },
              { label: publicT('public_accredited_certificates'), icon: BadgeCheck },
              { label: publicT('public_official_source_2'), icon: ExternalLink },
            ]}
            cta="استكشف الدورات"
            onClick={() => onOpenTrack?.('imported')}
          />

          <CoursePathCard
            title={publicT('public_manaratak_courses')}
            description="برامج تعليمية ودورات تدريبية متكاملة مصممة ومبنية حصرياً داخل منصة منارتك، مقسمة إلى وحدات وفصول تفاعلية مع حفظ تقدمك الأكاديمي أولاً بأول وتوفير شهادات إتمام رقمية."
            icon={GraduationCap}
            features={[
              { label: publicT('public_interactive_modules'), icon: BookOpenCheck },
              { label: publicT('public_save_progress'), icon: TrendingUp },
              { label: publicT('public_completion_certificate'), icon: Award },
            ]}
            cta="استكشف الدورات"
            onClick={() => onOpenTrack?.('native')}
          />

          <CoursePathCard
            title={publicT('public_paid_courses')}
            description="مسار مخصص للبرامج التدريبية الاحترافية والماستر كلاس المتقدم، يقدم لك تفاصيل شفافة لرسوم الاشتراك والمميزات الحصرية وإمكانية معاينة محاور الدورة ونبذة المدربين قبل الانضمام."
            icon={CreditCard}
            isRestricted={false}
            features={[
              { label: publicT('public_clear_pricing'), icon: Tag },
              { label: publicT('public_advanced_level'), icon: Sparkles },
              { label: publicT('public_access_guarantee'), icon: ShieldCheck },
            ]}
            cta="استكشف الدورات"
            onClick={() => onOpenTrack?.('paid')}
          />
        </div>
      </div>
    </div>
  );
}
