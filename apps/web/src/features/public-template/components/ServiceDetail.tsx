import { useTranslation } from '../../../i18n/I18nProvider';
import React, { useMemo } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BadgeCheck,
  Briefcase,
  Check,
  ChevronLeft,
  Clock3,
  FileCheck2,
  FileText,
  Globe2,
  Heart,
  HelpCircle,
  Info,
  Landmark,
  Layers3,
  ListChecks,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { CategoryType, FavoriteToggleMeta, Service } from '../types';
import { getRelatedUnifiedServices, getSectorMeta } from '../data/services';
import { DetailBackButton, useDetailSearchTarget } from './DetailUi';
import { ServiceIcon } from './serviceIcons';

interface ServiceDetailProps {
  service: Service;
  allServices?: Service[];
  onBack: () => void;
  onSelectService?: (service: Service) => void;
  onOpenContext?: (category: CategoryType) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  onRequestService?: (
    requestParameters: Record<string, unknown>,
    idempotencyKey: string,
  ) => Promise<void> | void;
  onOpenWizard?: (service: Service) => void;
  sourceContext?: {
    kind: 'SCHOLARSHIP' | 'OPPORTUNITY' | 'SERVICE';
    opportunityKind?: 'SCHOLARSHIP' | 'UNIVERSITY_ADMISSION' | 'EXCHANGE' | 'FELLOWSHIP';
    opportunityId?: string;
    slug?: string;
    title?: string;
    cycleId?: string;
  } | null;
  searchAnchor?: string;
  searchTerm?: string;
}

const SECTION_CARD_CLASS =
  'relative w-full bg-white dark:bg-[#10264A] rounded-2xl p-3.5 sm:p-4 md:p-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden mn-panel';

function OfficialSectionHeader({
  id,
  icon: Icon,
  title,
  subtitle,
  dir = 'rtl',
  level = 3,
}: {
  id?: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  subtitle?: string;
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
      <div className="mb-3.5 md:mb-4">
        <div
          id={id}
          className="scroll-mt-28 flex items-center justify-start ps-[12%] sm:ps-[22%] md:ps-[34%]"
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
        {subtitle && (
          <p className="mt-1.5 text-center text-[10px] sm:text-[10.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            {subtitle}
          </p>
        )}
      </div>
    </>
  );
}

export const ServiceDetail: React.FC<ServiceDetailProps> = ({
  service,
  allServices,
  onBack,
  onSelectService,
  onOpenContext,
  isFavorite = false,
  onToggleFavorite,
  onRequestService,
  onOpenWizard,
  sourceContext,
  searchAnchor,
  searchTerm,
}) => {
  const { language, dir } = useTranslation();
  const isAr = language !== 'en';
  const publicDir: 'rtl' | 'ltr' = dir === 'ltr' ? 'ltr' : 'rtl';
  useDetailSearchTarget(searchAnchor, searchTerm);

  const handleRequestServiceClick = () => {
    if (onOpenWizard) {
      onOpenWizard(service);
      return;
    }
    if (onRequestService) {
      const idemKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `svc-${Date.now()}`;
      void onRequestService(
        {
          serviceId: service.ownerId || service.slug || service.id,
          serviceKey: service.slug || service.code || service.id,
          serviceTitle: service.title,
        },
        idemKey,
      );
      return;
    }
    const locale = language === 'en' ? 'en' : 'ar';
    const qs = new URLSearchParams({
      tab: 'services',
      action: 'request',
      serviceKey: service.slug || service.code || service.id,
      sourceType: sourceContext?.kind || 'SERVICE',
      sourceId: sourceContext?.opportunityId || service.id,
    });
    if (sourceContext?.opportunityKind) qs.set('opportunityKind', sourceContext.opportunityKind);
    if (sourceContext?.opportunityId) qs.set('opportunityId', sourceContext.opportunityId);
    if (sourceContext?.slug) qs.set('sourceSlug', sourceContext.slug);
    if (sourceContext?.title) qs.set('sourceTitle', sourceContext.title);
    if (sourceContext?.cycleId) qs.set('cycleId', sourceContext.cycleId);
    if (typeof window !== 'undefined') {
      window.location.assign(`/${locale}/student?${qs.toString()}`);
    }
  };

  const sectorMeta = getSectorMeta(service.audience);
  const relatedServices = useMemo(
    () => getRelatedUnifiedServices(service, allServices),
    [service, allServices],
  );

  const handleSaveClick = () => {
    onToggleFavorite?.(service.id, {
      title: service.title,
      subtitle: service.shortDescription,
      meta: service.category,
      slug: service.slug || service.id,
    });
  };

  const quickInfoCards = [
    {
      id: 'price',
      label: isAr ? 'سعر الخدمة' : 'Service Price',
      value: isAr ? 'يُحدد لاحقاً' : 'TBD Later',
      icon: Wallet,
      highlight: true,
    },
    {
      id: 'turnaround',
      label: isAr ? 'مدة التنفيذ' : 'Turnaround',
      value: service.turnaround,
      icon: Clock3,
      highlight: false,
    },
    {
      id: 'delivery',
      label: isAr ? 'آلية التنفيذ' : 'Delivery Mode',
      value: service.deliveryMode,
      icon: Layers3,
      highlight: false,
    },
    {
      id: 'department',
      label: isAr ? 'القسم التخصصي' : 'Department',
      value: service.category,
      icon: Briefcase,
      highlight: false,
    },
  ];

  return (
    <div
      className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto pt-0 pb-24 text-start font-['Cairo',sans-serif] animate-in fade-in duration-200 bg-[#F6F8FA] dark:bg-[#09152F] min-h-screen mn-panel"
      dir={publicDir}
    >
      {/* 1. TOP CURVED HERO CONTAINER (Matches ScholarshipDetailModal: Navy Right -> Petrol Left + Glass Emblem + Muted Champagne Arc) */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute top-2.5 left-2.5 md:top-3.5 md:left-4 z-30 flex flex-col md:flex-row items-center gap-1.5 md:gap-2 scale-85 md:scale-100 origin-top-left">
          <DetailBackButton onBack={onBack} mode="back" />
          {onToggleFavorite && (
            <button
              type="button"
              onClick={handleSaveClick}
              className="mn-detail-close transition-all active:scale-95 cursor-pointer"
              aria-label={
                isFavorite
                  ? isAr
                    ? 'إزالة من المفضلة'
                    : 'Remove from favorites'
                  : isAr
                    ? 'إضافة إلى المفضلة'
                    : 'Add to favorites'
              }
              title={
                isFavorite
                  ? isAr
                    ? 'إزالة من المفضلة'
                    : 'Remove from favorites'
                  : isAr
                    ? 'إضافة إلى المفضلة'
                    : 'Add to favorites'
              }
            >
              <Heart
                className={`h-3.5 w-3.5 md:h-4 md:w-4 ${
                  isFavorite
                    ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#34BFC9] dark:text-[#34BFC9]'
                    : 'text-[#142B5F] dark:text-[#EDF5F5]'
                }`}
              />
            </button>
          )}
        </div>

        {/* SVG Curved Hero Background: Navy (#142B5F) on Right -> Petrol (#0E7C86) on Left */}
        <div className="relative w-full h-[116px] sm:h-[124px] md:h-[146px]">
          <svg
            viewBox="0 0 500 116"
            preserveAspectRatio="none"
            className="w-full h-full absolute inset-0 block"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="serviceHeroNavyRight" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#142B5F" />
                <stop offset="52%" stopColor="#153B75" />
                <stop offset="100%" stopColor="#0E7C86" />
              </linearGradient>
            </defs>

            <path d="M 0,0 L 500,0 L 500,92 Q 250,112 0,92 Z" fill="url(#serviceHeroNavyRight)" />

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

          {/* Hero Content: Clean Glass Emblem + Service Title + Single Clean Subtitle */}
          <div
            className="absolute inset-0 flex items-center gap-3 md:gap-4 px-4 sm:px-6 md:px-8 pt-1 pb-4 z-10"
            dir={publicDir}
          >
            <div className="w-11 h-11 md:w-14 md:h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-[#DFC276]/45 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.18)] shrink-0">
              <ServiceIcon
                name={service.iconName}
                audience={service.audience}
                className="w-6 h-6 md:w-7 md:h-7 text-[#DFC276]"
              />
            </div>

            <div className="flex flex-col text-start min-w-0 flex-1 pl-8 sm:pl-9 md:pl-16">
              <h1 className="text-[13.5px] sm:text-[14.5px] md:text-lg lg:text-xl font-bold text-white leading-snug line-clamp-2 break-words drop-shadow-2xs">
                {service.title}
              </h1>
              <p className="text-[9.5px] sm:text-[10.5px] md:text-xs font-semibold text-[#DDEFF2] font-['Cairo',sans-serif] mt-0.5 truncate">
                {service.shortDescription}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 2. FLOATING BODY (-mt-3) MATCHING PublishedScholarshipDetails */}
      <div className="px-2.5 sm:px-3 md:px-4 space-y-3.5 md:space-y-4.5 z-20 relative -mt-3">
        {/* Compact Department & Sector Card (Matches donorCard style + «يُحدد لاحقاً» Pill) */}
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
            <h2 className="text-[10.5px] sm:text-xs md:text-[14.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug line-clamp-1 font-['Cairo',sans-serif]">
              {service.category}
            </h2>
            <p className="text-[9px] sm:text-[9.5px] md:text-[11.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif] truncate">
              {isAr ? sectorMeta.title : sectorMeta.titleEn}
            </p>
          </div>
          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/15 dark:border-[#34BFC9]/25 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#7FD4DE] shrink-0">
            {isAr ? 'يُحدد لاحقاً' : 'TBD Later'}
          </span>
        </div>

        {/* Clean 2x2 Quick Info Grid (Soft Knowledge Mist Square Icons) */}
        <div className="grid grid-cols-2 gap-2 md:gap-3" dir={publicDir}>
          {quickInfoCards.map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.id}
                className="bg-white dark:bg-[#10264A] rounded-2xl p-2.5 md:p-3.5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_10px_rgba(20,43,95,0.035)] flex items-center gap-2.5 md:gap-3 min-w-0 mn-panel"
              >
                <div className="w-8.5 h-8.5 md:w-10 md:h-10 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4 md:w-5 md:h-5" />
                </div>
                <div className="flex flex-col min-w-0 text-start">
                  <span className="text-[10px] sm:text-[10.5px] md:text-xs font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-tight truncate">
                    {card.label}
                  </span>
                  <span
                    className={`text-[10.5px] sm:text-[11px] md:text-sm font-bold font-['Cairo',sans-serif] leading-tight truncate mt-0.5 ${
                      card.highlight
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

        {/* ABOUT & TARGET AUDIENCE SECTION */}
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            id="service-about"
            icon={FileText}
            title={isAr ? 'عن الخدمة ونطاق العمل' : 'About This Service'}
            dir={publicDir}
          />
          <div className="space-y-2.5">
            <div className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 pl-3.5 pr-4 py-3 md:p-4">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 right-0 bottom-2.5 w-[3px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]"
              />
              <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#203442] dark:text-[#DCE7F0] leading-[1.9] text-start pr-1">
                {service.description}
              </p>
            </div>

            {service.targetAudience && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#DDEFF2]/85 dark:bg-[#142B5F] text-[#0E7C86] dark:text-[#DFC276]">
                  <Users className="w-3.5 h-3.5" />
                </span>
                <div className="text-[10.5px] sm:text-[11px] leading-relaxed">
                  <span className="font-extrabold text-[#142B5F] dark:text-[#DFC276]">
                    {isAr ? 'الفئة المستهدفة: ' : 'Who is it for: '}
                  </span>
                  <span className="font-semibold text-[#334B57] dark:text-[#DCE7F0]">
                    {service.targetAudience}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* INCLUDES & EXCLUDES SECTIONS */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 md:gap-4 items-stretch">
          <section className={`${SECTION_CARD_CLASS} h-full`} dir={publicDir}>
            <OfficialSectionHeader
              id="service-includes"
              icon={BadgeCheck}
              title={isAr ? 'ما الذي تشمله الخدمة؟' : 'What Is Included'}
              dir={publicDir}
            />
            <ul className="space-y-2">
              {service.includes.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 text-[10.5px] sm:text-[11px] font-bold leading-snug text-[#203442] dark:text-[#E2ECF4]"
                >
                  <span className="mt-0.5 w-4 h-4 rounded-full bg-[#0E7C86] text-white flex items-center justify-center shrink-0">
                    <Check className="w-2.5 h-2.5 stroke-[3]" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>

          <section className={`${SECTION_CARD_CLASS} h-full`} dir={publicDir}>
            <OfficialSectionHeader
              id="service-excludes"
              icon={AlertCircle}
              title={isAr ? 'ما الذي لا تشمله الخدمة؟' : 'What Is Excluded'}
              dir={publicDir}
            />
            <ul className="space-y-2">
              {service.excludes.map((item) => (
                <li
                  key={item}
                  className="flex items-start gap-2 px-3 py-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 text-[10.5px] sm:text-[11px] font-semibold leading-snug text-[#4A606E] dark:text-[#B5CBD9]"
                >
                  <span className="mt-0.5 w-4 h-4 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
                    <X className="w-2.5 h-2.5 stroke-[2.8]" />
                  </span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

        {/* DELIVERABLES & EXECUTION STEPS */}
        {(service.deliverables?.length || service.steps?.length) ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 md:gap-4 items-stretch">
            {service.deliverables?.length ? (
              <section className={`${SECTION_CARD_CLASS} h-full`} dir={publicDir}>
                <OfficialSectionHeader
                  id="service-deliverables"
                  icon={FileCheck2}
                  title={isAr ? 'المخرجات النهائية التي تستلمها' : 'Final Deliverables'}
                  dir={publicDir}
                />
                <ul className="space-y-2">
                  {service.deliverables.map((item) => (
                    <li
                      key={item}
                      className="relative overflow-hidden rounded-xl border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 pl-3 pr-3.5 py-2.5 text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-relaxed"
                    >
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-2 bottom-2 right-0 w-[2.5px] rounded-l-full bg-[#0E7C86] dark:bg-[#38C6D4]"
                      />
                      {item}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {service.steps?.length ? (
              <section className={`${SECTION_CARD_CLASS} h-full`} dir={publicDir}>
                <OfficialSectionHeader
                  id="service-steps"
                  icon={ListChecks}
                  title={isAr ? 'مراحل تنفيذ الخدمة' : 'Execution Steps'}
                  dir={publicDir}
                />
                <ol className="space-y-2">
                  {service.steps.map((step, index) => (
                    <li
                      key={step}
                      className="flex items-start gap-2.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 px-3 py-2.5 text-[10.5px] sm:text-[11px] font-bold text-[#203442] dark:text-[#E2ECF4] leading-relaxed"
                    >
                      <span className="flex h-5.5 w-5.5 shrink-0 items-center justify-center rounded-lg bg-[#142B5F] dark:bg-[#DFC276] text-[10px] font-extrabold text-[#DFC276] dark:text-[#142B5F] tabular-nums">
                        {index + 1}
                      </span>
                      <span className="pt-0.5">{step}</span>
                    </li>
                  ))}
                </ol>
              </section>
            ) : null}
          </div>
        ) : null}

        {/* REQUIREMENTS SECTION (Matches PublishedScholarshipDetails Eligibility Grid) */}
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            id="service-requirements"
            icon={ShieldCheck}
            title={isAr ? 'المستندات والمتطلبات الأساسية' : 'What We Need From You'}
            dir={publicDir}
          />
          <ul className="flex flex-col gap-2 md:grid md:grid-cols-2 md:gap-3 items-stretch">
            {service.requirements.map((item) => (
              <li
                key={item}
                className="h-full flex items-start gap-2.5 px-3.5 py-2.5 md:px-4 md:py-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22"
              >
                <span className="inline-flex items-center gap-1 shrink-0 mt-0.5">
                  <span className="w-1 h-4 rounded-full bg-[#142B5F] dark:bg-[#0E7C86]" />
                  <span className="w-1 h-2.5 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
                </span>
                <span className="text-[10.5px] sm:text-[11px] font-bold text-[#203442] dark:text-[#E2ECF4] leading-relaxed">
                  {item}
                </span>
              </li>
            ))}
          </ul>
        </section>

        {/* FAQs SECTION */}
        {service.faqs.length > 0 && (
          <section className={SECTION_CARD_CLASS} dir={publicDir}>
            <OfficialSectionHeader
              id="service-faq"
              icon={HelpCircle}
              title={isAr ? 'الأسئلة الشائعة حول الخدمة' : 'Frequently Asked Questions'}
              dir={publicDir}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3 items-stretch">
              {service.faqs.map((faq) => (
                <div
                  key={faq.question}
                  className="rounded-xl border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 md:p-3.5 h-full"
                >
                  <h4 className="text-[11px] sm:text-xs font-extrabold text-[#142B5F] dark:text-[#DFC276] leading-snug">
                    {faq.question}
                  </h4>
                  <p className="mt-1.5 text-[10.5px] sm:text-[11px] font-semibold leading-relaxed text-[#4A606E] dark:text-[#B5CBD9]">
                    {faq.answer}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* RELATED SERVICES SECTION */}
        {relatedServices.length > 0 && onSelectService && (
          <section className={SECTION_CARD_CLASS} dir={publicDir}>
            <OfficialSectionHeader
              id="service-related"
              icon={Sparkles}
              title={isAr ? 'خدمات مرتبطة ومكملة قد تهمك' : 'Related Services'}
              subtitle={
                isAr
                  ? 'اقتراحات اختيارية مكملة — لا تُضاف للتكلفة تلقائياً'
                  : 'Optional complementary services — never bundled automatically'
              }
              dir={publicDir}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 md:gap-3">
              {relatedServices.map((rel) => (
                <button
                  key={rel.id}
                  type="button"
                  onClick={() => onSelectService(rel)}
                  className="group flex items-center gap-2.5 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/50 dark:hover:border-[#DFC276]/55 p-2.5 md:p-3 text-start transition-all cursor-pointer"
                >
                  <span className="relative overflow-hidden w-8.5 h-8.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_6px_rgba(20,43,95,0.16)]">
                    <span className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 bg-[#DFC276] rounded-bl-[3px]" />
                    <ServiceIcon
                      name={rel.iconName}
                      audience={rel.audience}
                      className="w-4 h-4 text-[#DFC276] relative z-10"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] sm:text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#DFC276] truncate">
                      {rel.title}
                    </div>
                    <div className="text-[9.5px] sm:text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] line-clamp-1 mt-0.5">
                      {rel.shortDescription}
                    </div>
                  </div>
                  <ChevronLeft className="w-4 h-4 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* EXPLORE MORE ON MANARATAK */}
        {service.contextualLinks.length > 0 && onOpenContext && (
          <section className={SECTION_CARD_CLASS} dir={publicDir}>
            <OfficialSectionHeader
              id="service-context"
              icon={Globe2}
              title={isAr ? 'استكشف أقسام منارتك المرتبطة' : 'Explore MANARATAK'}
              dir={publicDir}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-2.5">
              {service.contextualLinks.map((link) => (
                <button
                  key={`${link.category}-${link.label}`}
                  type="button"
                  onClick={() => onOpenContext(link.category)}
                  className="group flex min-h-12 items-center justify-between gap-2 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] px-3 py-2.5 text-start transition hover:border-[#0E7C86] active:scale-[0.99] cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="block text-[11px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                      {link.label}
                    </span>
                    <span className="mt-0.5 block text-[9.5px] font-semibold leading-4 text-[#5C707C] dark:text-[#9BB4C7]">
                      {link.description}
                    </span>
                  </div>
                  <ArrowLeft className="h-4 w-4 shrink-0 text-[#0E7C86] dark:text-[#DFC276] transition-transform group-hover:-translate-x-0.5" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* TRANSPARENCY & CANCELLATION POLICY (Calm Unified Gold Note Style Matching PublishedScholarshipDetails) */}
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            id="service-cancellation"
            icon={Info}
            title={isAr ? 'ضوابط التوفر والشفافية والإلغاء' : 'Transparency & Cancellation Policy'}
            dir={publicDir}
          />
          <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2 md:gap-3.5 items-stretch">
            {service.availabilityNote && (
              <div className="h-full relative overflow-hidden flex items-start gap-2.5 bg-[#F7EED5] dark:bg-[#242B3A] rounded-xl py-3 pl-3.5 pr-4 md:p-4 border border-[#DFC276]/60 dark:border-[#DFC276]/42">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-3 right-0 bottom-3 w-[3px] rounded-l-full bg-gradient-to-b from-[#DFC276] via-[#D2B05B] to-[#C6A44E] dark:from-[#DFC276] dark:to-[#C6A44E]"
                />
                <Info className="w-4 h-4 text-[#A87F24] dark:text-[#DFC276] shrink-0 mt-0.5 stroke-[2.2]" />
                <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#203442] dark:text-[#E2ECF4] leading-[1.85] font-['Cairo',sans-serif]">
                  <span className="text-[#142B5F] dark:text-[#DFC276] font-extrabold">
                    {isAr ? 'التوفر والتسعير: ' : 'Availability & Pricing: '}
                  </span>
                  {service.availabilityNote}
                </p>
              </div>
            )}

            <div
              className={`h-full relative overflow-hidden flex items-start gap-2.5 bg-[#F7EED5] dark:bg-[#242B3A] rounded-xl py-3 pl-3.5 pr-4 md:p-4 border border-[#DFC276]/60 dark:border-[#DFC276]/42 ${
                service.availabilityNote ? '' : 'md:col-span-2'
              }`}
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-3 right-0 bottom-3 w-[3px] rounded-l-full bg-gradient-to-b from-[#DFC276] via-[#D2B05B] to-[#C6A44E] dark:from-[#DFC276] dark:to-[#C6A44E]"
              />
              <Info className="w-4 h-4 text-[#A87F24] dark:text-[#DFC276] shrink-0 mt-0.5 stroke-[2.2]" />
              <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#203442] dark:text-[#E2ECF4] leading-[1.85] font-['Cairo',sans-serif]">
                <span className="text-[#142B5F] dark:text-[#DFC276] font-extrabold">
                  {isAr ? 'سياسة الإلغاء: ' : 'Cancellation Policy: '}
                </span>
                {service.cancellationPolicy}
              </p>
            </div>
          </div>
        </section>

        {/* FINAL BOTTOM ACTION CARD: Active «طلب الخدمة» Card */}
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          <OfficialSectionHeader
            id="service-request"
            icon={Send}
            title={isAr ? 'طلب الخدمة' : 'Request Service'}
            dir={publicDir}
          />
          <div className="space-y-3">
            <div className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 py-3 pl-3.5 pr-4 flex items-center justify-between gap-2.5">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 right-0 bottom-2.5 w-[3px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#DFC276] dark:to-[#0E7C86]"
              />
              <div className="min-w-0">
                <h4 className="text-[12px] sm:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                  {service.title}
                </h4>
                <p className="mt-0.5 text-[10px] sm:text-[10.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                  {isAr
                    ? 'سعر الخدمة: يُحدد لاحقاً بعد مراجعة تفاصيل الطلب'
                    : 'Service Price: Determined later upon review'}
                </p>
              </div>
              <span className="shrink-0 rounded-full bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/15 dark:border-[#34BFC9]/25 px-3 py-1 text-[10px] font-extrabold text-[#0E7C86] dark:text-[#7FD4DE]">
                {isAr ? 'يُحدد لاحقاً' : 'TBD'}
              </span>
            </div>

            <button
              type="button"
              onClick={handleRequestServiceClick}
              className="w-full min-h-11 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 border border-transparent dark:border-[#38C6D4]/35 px-4 py-2.5 flex items-center justify-center gap-2 text-[12px] sm:text-[13px] font-extrabold text-white shadow-xs cursor-pointer transition-opacity mn-inverse"
            >
              <Send className="h-4 w-4 text-[#DFC276]" />
              <span>{isAr ? 'طلب الخدمة' : 'Request Service'}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
