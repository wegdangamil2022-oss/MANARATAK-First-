import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useMemo } from 'react';
import {
  Award,
  BriefcaseBusiness,
  ChevronLeft,
  GraduationCap,
  Layers3,
  Plane,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { FavoriteToggleMeta, Service, ServiceAudience } from '../types';
import {
  SERVICE_DEPARTMENTS,
  SERVICE_SECTORS,
  UNIFIED_SERVICES_CATALOG,
  getDepartmentsBySector,
  getServicesBySector,
} from '../data/services';

interface ServicesLandingPageProps {
  services?: Service[];
  onBack?: () => void;
  onOpenTrack?: (track: ServiceAudience, initialDepartmentId?: string) => void;
  onSelectService?: (service: Service) => void;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
}

type SectorFeature = {
  label: string;
  icon: React.ElementType;
};

interface ServiceSectorCardProps {
  title: string;
  description: string;
  icon: React.ElementType;
  features: SectorFeature[];
  cta: string;
  onClick?: () => void;
}

function ServiceSectorCard({
  title,
  description,
  icon: Icon,
  features,
  cta,
  onClick,
}: ServiceSectorCardProps) {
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

      <div className="p-3.5 sm:p-4 md:p-5 space-y-2.5 flex-1 flex flex-col justify-between">
        <div className="space-y-2">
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
                <h2 className="text-[13px] sm:text-[14px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif] leading-tight group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] transition-colors text-start">
                  {title}
                </h2>
                <div className="mt-1 h-[1.5px] w-14 rounded-full bg-[linear-gradient(270deg,rgba(14,124,134,0.8)_0%,rgba(20,43,95,0.35)_75%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(223,194,118,0.9)_0%,rgba(223,194,118,0.35)_75%,transparent_100%)]" />
              </div>
            </div>
          </div>

          <p className="text-[11px] sm:text-[11.5px] text-[#5C707C] dark:text-[#9BB4C7] font-semibold leading-[1.7] text-start line-clamp-3 font-['Cairo',sans-serif]">
            {description}
          </p>
        </div>

        {/* 3 Clean Feature Boxes (Exact CoursesLandingPage Pattern) */}
        <div className="space-y-1.5 pt-0.5 text-start">
          {features.map(({ label, icon: FeatureIcon }) => (
            <div
              key={label}
              className="min-w-0 overflow-hidden rounded-lg border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 group-hover:bg-white dark:group-hover:bg-[#142342] px-2.5 py-1.5 flex items-center gap-2 text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#DCE7F0] font-['Cairo',sans-serif] transition-colors"
            >
              <FeatureIcon className="w-3.5 h-3.5 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" />
              <span className="min-w-0 leading-tight break-words">{label}</span>
            </div>
          ))}
        </div>

        {/* Full-Width Official CTA Button */}
        <div className="pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
          <button
            type="button"
            className="w-full bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 text-white border border-transparent dark:border-[#38C6D4]/25 rounded-xl py-2 md:py-2.5 px-3.5 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer shadow-2xs mn-inverse group/btn font-['Cairo',sans-serif]"
          >
            <span className="text-[11px] sm:text-[12px] font-bold text-white font-['Cairo',sans-serif]">
              {cta}
            </span>
            <ChevronLeft className="w-3.5 h-3.5 text-[#DFC276] group-hover/btn:-translate-x-0.5 transition-transform" />
          </button>
        </div>
      </div>
    </div>
  );
}

const SECTOR_ICON_MAP: Record<ServiceAudience, React.ElementType> = {
  student: GraduationCap,
  general: BriefcaseBusiness,
  travel: Plane,
};

export const ServicesLandingPage: React.FC<ServicesLandingPageProps> = ({
  services,
  onBack,
  onOpenTrack,
}) => {
  const { dir: publicDir, language } = usePublicTemplateTranslation();
  const isAr = language !== 'en';
  const catalog = services && services.length > 0 ? services : UNIFIED_SERVICES_CATALOG;

  const sectorCards = useMemo(() => {
    return SERVICE_SECTORS.map((sector) => {
      const departments = getDepartmentsBySector(sector.id);
      const sectorServices = getServicesBySector(sector.id, catalog);
      const deptWord =
        departments.length >= 11 ? 'قسماً متخصصاً' : 'أقسام متخصصة';

      const scopeSummaryAr =
        sector.id === 'student'
          ? 'منح دراسية، قبولات، وثائق وتأشيرات'
          : sector.id === 'general'
            ? 'إدارة أعمال، تسويق، برمجة واستيراد'
            : 'تأشيرات، طيران، عمرة وسياحة علاجية';

      const scopeSummaryEn =
        sector.id === 'student'
          ? 'Scholarships, admissions, docs & visas'
          : sector.id === 'general'
            ? 'Business, marketing, dev & trade'
            : 'Visas, flights, Hajj & medical tourism';

      return {
        id: sector.id,
        title: isAr ? sector.title : sector.titleEn,
        description: sector.description,
        icon: SECTOR_ICON_MAP[sector.id],
        features: [
          {
            label: isAr
              ? `${sectorServices.length} خدمة وباقة متخصصة`
              : `${sectorServices.length} specialized services & bundles`,
            icon: Sparkles,
          },
          {
            label: isAr
              ? `${departments.length} ${deptWord}`
              : `${departments.length} specialized departments`,
            icon: Layers3,
          },
          {
            label: isAr ? scopeSummaryAr : scopeSummaryEn,
            icon: ShieldCheck,
          },
        ],
        cta: isAr ? 'عرض الأقسام' : 'Browse Departments',
      };
    });
  }, [catalog, isAr]);

  return (
    <div
      className="min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] text-[#203442] dark:text-[#EDF5F5] pb-24 font-['Cairo',sans-serif] select-none mn-panel dark:[--mn-border:rgba(126,174,229,0.28)]"
      dir={publicDir}
    >
      {/* Top Hero — Exact CoursesLandingPage Architecture & Proportions */}
      <div className="relative mn-search-hero mn-section-hero-unified text-white px-3 sm:px-4 pt-2.5 pb-2.5 sm:pt-4 sm:pb-3 overflow-hidden shadow-xs mn-inverse w-full">
        {onBack && (
          <button
            type="button"
            onClick={onBack}
            className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-8 h-8 bg-black/25 hover:bg-black/40 border border-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-all z-30 cursor-pointer text-white shadow-xs active:scale-95"
            title={isAr ? 'العودة' : 'Back'}
            aria-label={isAr ? 'العودة' : 'Back'}
          >
            <ChevronLeft className="w-4 h-4 rotate-180 text-white" />
          </button>
        )}

        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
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
            <Sparkles
              className="h-4.5 w-4.5 sm:h-5 sm:w-5 md:h-6 md:w-6 text-[#DFC276] drop-shadow-[0_0_8px_rgba(223,194,118,0.75)]"
              aria-hidden="true"
            />
          </div>

          <div className="space-y-0.5 md:space-y-1.5">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white leading-tight font-['Cairo',sans-serif] tracking-tight">
              {isAr ? (
                <>
                  <span className="text-white">دليل خدمات</span>{' '}
                  <span className="text-[#DFC276]">منارتك المتكاملة</span>
                </>
              ) : (
                <>
                  <span className="text-white">MANARATAK</span>{' '}
                  <span className="text-[#DFC276]">Services Directory</span>
                </>
              )}
            </h1>

            <div className="flex justify-center pt-0.5 pb-0.5">
              <div className="w-10 md:w-14 h-0.5 bg-gradient-to-r from-[#C6A44E] via-[#DFC276] to-[#DFC276] rounded-full" />
            </div>

            <p className="text-[12px] sm:text-[13.5px] md:text-[15px] text-[#DDEFF2] font-medium font-['Cairo',sans-serif] leading-relaxed max-w-md md:max-w-2xl mx-auto px-2 line-clamp-2">
              {isAr
                ? 'اختر القطاع المناسب لاحتياجاتك بين الخدمات الطلابية والأكاديمية، وإدارة الأعمال، والسفر والسياحة.'
                : 'Choose the right sector across Student Services, General & Business Solutions, and Travel & Tourism.'}
            </p>
          </div>
        </div>

        {/* 3 White Value Boxes Inside Hero (Exact CoursesLandingPage Style) */}
        <div className="w-full max-w-md md:max-w-2xl mx-auto mn-inline-gutter mt-2.5 sm:mt-3 md:mt-4 relative z-20 pb-0 md:pb-1">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 md:gap-3.5">
            <div className="min-w-0 overflow-hidden bg-white dark:bg-[#10264A] border-1.5 border-[#142B5F]/18 dark:border-white/14 rounded-xl sm:rounded-2xl px-1 py-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] h-[48px] sm:h-[62px] md:h-[70px] mn-panel">
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[9.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <Layers3 className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                <span className="min-w-0 leading-tight break-words">
                  {isAr ? '3 قطاعات رئيسية' : '3 Pillars'}
                </span>
              </div>
            </div>

            <div className="min-w-0 overflow-hidden bg-white dark:bg-[#10264A] border-1.5 border-[#142B5F]/18 dark:border-white/14 rounded-xl sm:rounded-2xl px-1 py-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] h-[48px] sm:h-[62px] md:h-[70px] mn-panel">
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[9.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <Award className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                <span className="min-w-0 leading-tight break-words">
                  {isAr ? `${SERVICE_DEPARTMENTS.length} قسماً متخصصاً` : `${SERVICE_DEPARTMENTS.length} Depts`}
                </span>
              </div>
            </div>

            <div className="min-w-0 overflow-hidden bg-white dark:bg-[#10264A] border-1.5 border-[#142B5F]/18 dark:border-white/14 rounded-xl sm:rounded-2xl px-1 py-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] h-[48px] sm:h-[62px] md:h-[70px] mn-panel">
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[9.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <ShieldCheck className="w-3 h-3 sm:w-3.5 sm:h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                <span className="min-w-0 leading-tight break-words">
                  {isAr ? `${catalog.length} خدمة وباقة` : `${catalog.length} Services`}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Official Gold Divider Ribbon */}
      <div className="w-full h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45 dark:from-[#C6A44E]/30 dark:via-[#DFC276]/65 dark:to-[#DFC276]/30 mb-3 md:mb-5" />

      {/* 3 Main Sector Cards (Exact CoursesLandingPage Card Grid) */}
      <div className="max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1.5 sm:px-2.5 md:px-4 pt-1 space-y-3">
        <div className="flex flex-col gap-2.5 sm:gap-3 md:grid md:grid-cols-3 md:gap-4 items-stretch">
          {sectorCards.map((card) => (
            <ServiceSectorCard
              key={card.id}
              title={card.title}
              description={card.description}
              icon={card.icon}
              features={card.features}
              cta={card.cta}
              onClick={() => onOpenTrack?.(card.id, 'all')}
            />
          ))}
        </div>
      </div>
    </div>
  );
};
