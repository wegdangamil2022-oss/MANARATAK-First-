import { useTranslation } from '../../../i18n/I18nProvider';
import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  Compass,
  Layers3,
  RotateCcw,
  Search,
  Send,
  SlidersHorizontal,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import type { FavoriteToggleMeta, Service, ServiceAudience } from '../types';
import {
  SERVICE_SECTORS,
  UNIFIED_SERVICES_CATALOG,
  getDepartmentsBySector,
  getSectorMeta,
  getServicesBySector,
} from '../data/services';
import { FavoriteButton } from './FavoriteButton';
import { PublicCardsPagination, PublicInlineFilterPanel, usePaginatedCatalog } from './DetailUi';
import { ServiceIcon } from './serviceIcons';

interface ServicesDirectoryPageProps {
  services: Service[];
  remote?: boolean;
  audience: ServiceAudience;
  initialDepartmentId?: string;
  onChangeAudience?: (next: ServiceAudience) => void;
  onDepartmentChange?: (nextDeptId: string) => void;
  onBack?: () => void;
  onSelectService?: (service: Service) => void;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
}

type HighlightMode = 'all' | 'popular' | 'bundle';

function splitHighlightedTitle(fullTitle: string): { lead: string; accent: string } {
  const parts = fullTitle.trim().split(/\s+/);
  if (parts.length <= 1) return { lead: fullTitle, accent: '' };
  if (parts.length === 2) return { lead: parts[0], accent: parts[1] };
  const splitIdx = Math.ceil(parts.length / 2);
  return {
    lead: parts.slice(0, splitIdx).join(' '),
    accent: parts.slice(splitIdx).join(' '),
  };
}

export const ServicesDirectoryPage: React.FC<ServicesDirectoryPageProps> = ({
  services,
  audience,
  initialDepartmentId = 'all',
  onChangeAudience,
  onDepartmentChange,
  onBack,
  onSelectService,
  favoriteIds = [],
  onToggleFavorite,
}) => {
  const { language, dir } = useTranslation();
  const isAr = language !== 'en';

  const catalog = services && services.length > 0 ? services : UNIFIED_SERVICES_CATALOG;
  const sectorMeta = getSectorMeta(audience);
  const departments = useMemo(() => getDepartmentsBySector(audience), [audience]);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>(
    initialDepartmentId || 'all',
  );
  const [highlightMode, setHighlightMode] = useState<HighlightMode>('all');
  const [activeFilterPanel, setActiveFilterPanel] = useState<
    'sector' | 'department' | 'type' | null
  >(null);

  useEffect(() => {
    setSelectedDepartmentId(initialDepartmentId || 'all');
    setHighlightMode('all');
    setSearchQuery('');
    setActiveFilterPanel(null);
  }, [audience, initialDepartmentId]);

  const applyDepartment = (deptId: string) => {
    setSelectedDepartmentId(deptId);
    setHighlightMode('all');
    setSearchQuery('');
    setActiveFilterPanel(null);
    onDepartmentChange?.(deptId);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const handleBackPress = () => {
    if (selectedDepartmentId !== 'all') {
      applyDepartment('all');
      return;
    }
    onBack?.();
  };

  const sectorServices = useMemo(
    () => getServicesBySector(audience, catalog),
    [audience, catalog],
  );

  const departmentCounts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const item of sectorServices) {
      const key = item.departmentId || item.category;
      map[key] = (map[key] || 0) + 1;
    }
    return map;
  }, [sectorServices]);

  const selectedDeptObj = useMemo(
    () => departments.find((dept) => dept.id === selectedDepartmentId) ?? null,
    [departments, selectedDepartmentId],
  );

  // Level 2 = Departments Grid when no specific department is opened and no service search/type filter is active
  const isDepartmentServicesView =
    selectedDepartmentId !== 'all' ||
    searchQuery.trim().length > 0 ||
    highlightMode !== 'all';

  const filteredServices = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sectorServices.filter((service) => {
      const matchesDept =
        selectedDepartmentId === 'all' ||
        service.departmentId === selectedDepartmentId ||
        service.category === selectedDepartmentId;
      const matchesHighlight =
        highlightMode === 'all' ||
        (highlightMode === 'popular' && Boolean(service.isPopular)) ||
        (highlightMode === 'bundle' && Boolean(service.isBundle));
      const matchesSearch =
        !q ||
        service.title.toLowerCase().includes(q) ||
        service.shortDescription.toLowerCase().includes(q) ||
        service.category.toLowerCase().includes(q) ||
        (service.code ?? '').toLowerCase().includes(q) ||
        (service.targetAudience ?? '').toLowerCase().includes(q);
      return matchesDept && matchesHighlight && matchesSearch;
    });
  }, [sectorServices, selectedDepartmentId, highlightMode, searchQuery]);

  const {
    currentPage,
    totalPages,
    paginatedItems: paginatedServices,
    goToPage,
  } = usePaginatedCatalog(
    filteredServices,
    `${audience}|${selectedDepartmentId}|${highlightMode}|${searchQuery}`,
    24,
  );

  const activeFiltersCount =
    (highlightMode !== 'all' ? 1 : 0) + (searchQuery.trim() !== '' ? 1 : 0);

  const sectorShortLabel =
    audience === 'student'
      ? isAr
        ? 'الطلابية'
        : 'Student'
      : audience === 'general'
        ? isAr
          ? 'العامة والأعمال'
          : 'Business'
        : isAr
          ? 'السفر والسياحة'
          : 'Travel';

  const highlightLabel =
    highlightMode === 'popular'
      ? isAr
        ? 'الأكثر طلباً'
        : 'Popular'
      : highlightMode === 'bundle'
        ? isAr
          ? 'باقات متكاملة'
          : 'Bundles'
        : isAr
          ? 'النوع'
          : 'Type';

  const formatDepartmentServicesHeading = (deptTitle: string): { lead: string; accent: string } => {
    const trimmed = deptTitle.trim();
    if (!isAr) {
      return { lead: 'Services:', accent: trimmed };
    }
    if (/^(?:ال)?خدمات\s+/u.test(trimmed)) {
      const rest = trimmed.replace(/^(?:ال)?خدمات\s+/u, '').trim();
      return { lead: 'خدمات', accent: rest || trimmed };
    }
    return { lead: 'خدمات', accent: trimmed };
  };

  const heroSplit = selectedDeptObj
    ? formatDepartmentServicesHeading(isAr ? selectedDeptObj.title : selectedDeptObj.titleEn)
    : splitHighlightedTitle(isAr ? sectorMeta.title : sectorMeta.titleEn);

  const subheaderTitle = selectedDeptObj
    ? isAr
      ? /^(?:ال)?خدمات\s+/u.test(selectedDeptObj.title.trim())
        ? selectedDeptObj.title
        : `خدمات ${selectedDeptObj.title}`
      : selectedDeptObj.titleEn
    : isAr
      ? `نتائج البحث في ${sectorMeta.title}`
      : `Results in ${sectorMeta.titleEn}`;

  const heroSubtitleText = selectedDeptObj
    ? selectedDeptObj.shortDesc
    : isAr
      ? `${sectorMeta.eyebrow} — ${sectorMeta.tagline}`
      : sectorMeta.description;

  const deptCountWord = (count: number) => {
    if (!isAr) return `${count} specialized services & bundles`;
    if (count === 1) return 'خدمة واحدة متخصصة';
    if (count === 2) return 'خدمتان متخصصتان';
    if (count >= 3 && count <= 10) return `${count} خدمات وباقات متخصصة`;
    return `${count} خدمة وباقة متخصصة`;
  };

  return (
    <div
      className="min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] pb-24 text-[#203442] dark:text-[#EDF5F5] font-['Cairo',sans-serif] select-none mn-panel dark:[--mn-border:rgba(126,174,229,0.28)]"
      dir={dir}
    >
      {/* Hero Banner — Exact CoursesSearchPage ("الدورات العالمية") Visual Architecture */}
      <div className="relative mn-search-hero mn-section-hero-unified text-white px-3 sm:px-4 pt-2.5 pb-2.5 sm:pt-4 sm:pb-3 overflow-hidden shadow-xs mn-inverse">
        <div className="absolute inset-0 pointer-events-none overflow-hidden" aria-hidden="true">
          <div className="absolute top-3 left-5 grid grid-cols-5 gap-1.5 opacity-20">
            {Array.from({ length: 20 }).map((_, i) => (
              <div key={i} className="w-1 h-1 rounded-full bg-[#DFC276]" />
            ))}
          </div>

          <div className="absolute -top-12 -left-12 w-56 h-56 rounded-full border border-[#DFC276]/20 pointer-events-none" />
          <div className="absolute -top-6 -left-6 w-72 h-72 rounded-full border border-[#DFC276]/12 pointer-events-none" />

          <svg
            className="absolute bottom-0 inset-x-0 w-full h-12 opacity-25"
            viewBox="0 0 500 80"
            fill="none"
            preserveAspectRatio="none"
          >
            <path d="M-20,70 Q250,-20 520,70" stroke="#DFC276" strokeWidth="2" fill="none" />
          </svg>
        </div>

        {(onBack || selectedDepartmentId !== 'all') && (
          <button
            type="button"
            onClick={handleBackPress}
            className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 w-8 h-8 bg-black/25 hover:bg-black/40 border border-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-all z-30 cursor-pointer text-white shadow-xs active:scale-95"
            title={isAr ? 'العودة' : 'Back'}
            aria-label={isAr ? 'العودة' : 'Back'}
          >
            <ChevronLeft className="w-4 h-4 rotate-180 text-white" />
          </button>
        )}

        <div className="max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto text-center relative z-10 space-y-1.5 sm:space-y-2 md:space-y-2.5 pt-0.5 md:pt-2">
          <div className="flex justify-center">
            <Sparkles
              className="h-4.5 w-4.5 sm:h-5 sm:w-5 md:h-6 md:w-6 text-[#DFC276] drop-shadow-[0_0_8px_rgba(223,194,118,0.75)]"
              aria-hidden="true"
            />
          </div>

          <div className="space-y-0.5 md:space-y-1">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white font-['Cairo',sans-serif] tracking-tight leading-tight px-6">
              <span>{heroSplit.lead}</span>
              {heroSplit.accent && (
                <>
                  {' '}
                  <span className="text-[#DFC276]">{heroSplit.accent}</span>
                </>
              )}
            </h1>

            <div className="flex justify-center pt-0.5 pb-0.5">
              <div className="w-10 md:w-14 h-0.5 bg-gradient-to-r from-[#C6A44E] via-[#DFC276] to-[#DFC276] rounded-full" />
            </div>

            <p className="text-[12px] sm:text-[13.5px] md:text-[15px] text-[#DDEFF2] font-medium font-['Cairo',sans-serif] leading-relaxed max-w-md md:max-w-2xl mx-auto px-2 line-clamp-2">
              {heroSubtitleText}
            </p>
          </div>

          {/* Rounded Pill Search Bar Inside Hero (Exact CoursesSearchPage Style) */}
          <form
            onSubmit={(event) => event.preventDefault()}
            className="pt-0.5 sm:pt-1 w-full max-w-[366px] sm:max-w-[436px] md:max-w-[556px] mx-auto px-1"
          >
            <div className="relative flex items-center bg-white dark:bg-[#10264A] rounded-full shadow-sm border border-[#142B5F]/12 dark:border-white/14 focus-within:border-[#0E7C86] dark:focus-within:border-[#34BFC9] transition-all p-[3px] sm:p-1 mn-panel">
              <Search className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#34BFC9] mr-2.5 sm:mr-3 ml-1.5 shrink-0 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={
                  selectedDeptObj
                    ? isAr
                      ? `ابحث داخل ${selectedDeptObj.title}...`
                      : `Search inside ${selectedDeptObj.titleEn}...`
                    : isAr
                      ? `ابحث عن قسم أو خدمة داخل ${sectorMeta.title}...`
                      : `Search inside ${sectorMeta.titleEn}...`
                }
                className="flex-1 min-w-0 py-[4.5px] sm:py-1.5 px-1 bg-transparent text-[#203442] dark:text-[#EDF5F5] text-[11.5px] md:text-[13px] font-semibold placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] placeholder:text-[11px] md:placeholder:text-[12.5px] placeholder:font-medium placeholder:font-['Cairo',sans-serif] focus:outline-none text-start font-['Cairo',sans-serif]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white cursor-pointer shrink-0"
                  title={isAr ? 'مسح البحث' : 'Clear search'}
                  aria-label={isAr ? 'مسح البحث' : 'Clear search'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="px-3 sm:px-4 py-[4.5px] sm:py-1.5 rounded-full bg-gradient-to-l from-[#142B5F] to-[#0E7C86] hover:from-[#0E7C86] hover:to-[#142B5F] text-white text-[10.5px] sm:text-[11.5px] font-bold shadow-xs transition-all cursor-pointer active:scale-95 shrink-0 font-['Cairo',sans-serif]"
              >
                {isAr ? 'بحث' : 'Search'}
              </button>
            </div>
          </form>
        </div>

        {activeFiltersCount > 0 && (
          <div className="flex justify-center mt-2 relative z-10">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setHighlightMode('all');
              }}
              className="text-[10px] md:text-xs font-bold text-[#142B5F] dark:text-[#DFC276] bg-white/95 dark:bg-[#10264A]/95 border border-[#142B5F]/15 dark:border-[#DFC276]/30 px-2.5 md:px-3.5 py-0.5 md:py-1 rounded-full shadow-xs transition-colors flex items-center gap-1 cursor-pointer font-['Cairo',sans-serif]"
            >
              <RotateCcw className="w-3 h-3 text-[#0E7C86] dark:text-[#34BFC9]" />
              <span>
                {isAr ? `إعادة التعيين (${activeFiltersCount})` : `Reset (${activeFiltersCount})`}
              </span>
            </button>
          </div>
        )}

        {/* 3 Balanced White Filter Tiles Inside Hero (Exact CoursesSearchPage Pattern) */}
        <div className="max-w-md md:max-w-2xl mx-auto mn-inline-gutter mt-2 sm:mt-2.5 md:mt-3.5 relative z-20 pb-0 md:pb-1">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2 md:gap-3.5">
            {/* 1. القطاع */}
            <button
              type="button"
              onClick={() =>
                setActiveFilterPanel((prev) => (prev === 'sector' ? null : 'sector'))
              }
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterPanel === 'sector'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25'
                  : 'border-[#142B5F]/18 dark:border-white/14'
              } rounded-xl sm:rounded-2xl px-1.5 py-1.5 sm:p-2 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[58px] cursor-pointer mn-panel`}
            >
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[9.5px] sm:text-xs w-full">
                <Compass className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                <span className="min-w-0 truncate">{sectorShortLabel}</span>
              </div>
              <ChevronDown
                className={`w-3 h-3 mt-0.5 shrink-0 transition-transform duration-200 ${
                  activeFilterPanel === 'sector'
                    ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'text-[#5C707C] dark:text-[#9BB4C7]'
                }`}
              />
            </button>

            {/* 2. القسم */}
            <button
              type="button"
              onClick={() =>
                setActiveFilterPanel((prev) => (prev === 'department' ? null : 'department'))
              }
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterPanel === 'department'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25'
                  : selectedDepartmentId !== 'all'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/80 ring-1 ring-[#DFC276]/25'
                    : 'border-[#142B5F]/18 dark:border-white/14'
              } rounded-xl sm:rounded-2xl px-1.5 py-1.5 sm:p-2 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[58px] cursor-pointer mn-panel`}
            >
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[9.5px] sm:text-xs w-full">
                <Layers3 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                <span className="min-w-0 truncate">
                  {selectedDeptObj
                    ? selectedDeptObj.title
                    : isAr
                      ? 'الأقسام'
                      : 'Departments'}
                </span>
              </div>
              <ChevronDown
                className={`w-3 h-3 mt-0.5 shrink-0 transition-transform duration-200 ${
                  activeFilterPanel === 'department'
                    ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'text-[#5C707C] dark:text-[#9BB4C7]'
                }`}
              />
            </button>

            {/* 3. النوع */}
            <button
              type="button"
              onClick={() =>
                setActiveFilterPanel((prev) => (prev === 'type' ? null : 'type'))
              }
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterPanel === 'type'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25'
                  : highlightMode !== 'all'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/80 ring-1 ring-[#DFC276]/25'
                    : 'border-[#142B5F]/18 dark:border-white/14'
              } rounded-xl sm:rounded-2xl px-1.5 py-1.5 sm:p-2 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[58px] cursor-pointer mn-panel`}
            >
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[9.5px] sm:text-xs w-full">
                <SlidersHorizontal className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                <span className="min-w-0 truncate">{highlightLabel}</span>
              </div>
              <ChevronDown
                className={`w-3 h-3 mt-0.5 shrink-0 transition-transform duration-200 ${
                  activeFilterPanel === 'type'
                    ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'text-[#5C707C] dark:text-[#9BB4C7]'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* Gold Divider Ribbon */}
      <div className="w-full h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45 dark:from-[#C6A44E]/30 dark:via-[#DFC276]/65 dark:to-[#DFC276]/30 mb-3" />

      {/* Unified 2-Column Inline Filter Panels */}
      <PublicInlineFilterPanel
        isOpen={activeFilterPanel === 'sector'}
        title={isAr ? 'اختر القطاع الرئيسي' : 'Select Main Sector'}
        icon={Compass}
        selectedValue={audience}
        onSelect={(val) => {
          setActiveFilterPanel(null);
          if (val !== audience) {
            onChangeAudience?.(val as ServiceAudience);
          }
        }}
        onClose={() => setActiveFilterPanel(null)}
        dir={dir}
        options={SERVICE_SECTORS.map((sec) => ({
          value: sec.id,
          label: isAr ? sec.title : sec.titleEn,
        }))}
      />

      <PublicInlineFilterPanel
        isOpen={activeFilterPanel === 'department'}
        title={isAr ? 'اختر القسم التخصصي' : 'Select Department'}
        icon={Layers3}
        selectedValue={selectedDepartmentId}
        onSelect={(val) => applyDepartment(val)}
        onClose={() => setActiveFilterPanel(null)}
        dir={dir}
        options={[
          {
            value: 'all',
            label: isAr
              ? `عرض جميع الأقسام (${departments.length})`
              : `All Departments (${departments.length})`,
          },
          ...departments.map((dept) => ({
            value: dept.id,
            label: `${isAr ? dept.title : dept.titleEn} (${departmentCounts[dept.id] ?? 0})`,
          })),
        ]}
      />

      <PublicInlineFilterPanel
        isOpen={activeFilterPanel === 'type'}
        title={isAr ? 'تصفية حسب نوع الخدمة' : 'Filter by Offer Type'}
        icon={SlidersHorizontal}
        selectedValue={highlightMode}
        onSelect={(val) => setHighlightMode(val as HighlightMode)}
        onClose={() => setActiveFilterPanel(null)}
        dir={dir}
        options={[
          { value: 'all', label: isAr ? 'جميع الخدمات والأقسام' : 'All Services' },
          { value: 'popular', label: isAr ? 'الخدمات الأكثر طلباً' : 'Most Requested' },
          { value: 'bundle', label: isAr ? 'الباقات المتكاملة الشاملة' : 'All-in-One Bundles' },
        ]}
      />

      {/* Main Content Body */}
      <div className="relative z-20 mx-auto max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] px-2 sm:px-3 md:px-4 pb-24 space-y-3">
        {!isDepartmentServicesView ? (
          /* =================================================================
             LEVEL 2: SECTOR DEPARTMENTS VIEW (e.g. 11 Student Department Cards)
             ================================================================= */
          <>
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <h2 className="text-[11px] sm:text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9] truncate leading-snug">
                  {isAr ? `أقسام ${sectorMeta.title}` : `${sectorMeta.titleEn} Departments`}
                </h2>
                <p className="text-[9.5px] sm:text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                  {isAr
                    ? 'اختر القسم المناسب لاستعراض كافة الخدمات والباقات المتوفرة داخله'
                    : 'Choose a specialized department to view all available services & bundles'}
                </p>
              </div>
              <span className="shrink-0 rounded-full border border-[#0E7C86]/22 dark:border-[#38C6D4]/30 bg-[#DDEFF2]/80 dark:bg-[#0E7C86]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums">
                {departments.length}{' '}
                {isAr ? (departments.length >= 11 ? 'قسماً' : 'أقسام') : 'depts'}
              </span>
            </div>

            <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-3.5 items-stretch">
              {departments.map((dept) => {
                const count = departmentCounts[dept.id] ?? 0;
                return (
                  <article
                    key={dept.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => applyDepartment(dept.id)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        applyDepartment(dept.id);
                      }
                    }}
                    className="relative overflow-hidden bg-white dark:bg-[#10264A] rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/55 shadow-[0_2px_12px_rgba(20,43,95,0.04)] hover:shadow-[0_6px_20px_rgba(20,43,95,0.08)] transition-all duration-150 active:scale-[0.99] cursor-pointer mn-panel flex flex-col justify-between p-3.5 space-y-2.5 group"
                  >
                    {/* Official Navy-to-Petrol Right Accent Bar */}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2.5 bottom-2.5 right-0 w-[3px] rounded-l-full bg-[linear-gradient(180deg,#142B5F_0%,#0E7C86_100%)] dark:bg-[linear-gradient(180deg,#DFC276_0%,#0E7C86_100%)]"
                    />

                    <div className="space-y-2 pr-1.5">
                      {/* Header: Navy-Gold Corner Emblem + Department Title */}
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="relative overflow-hidden w-8.5 h-8.5 rounded-lg bg-[#142B5F] dark:bg-[#163464] border border-[#142B5F] dark:border-[#DFC276]/40 text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_6px_rgba(20,43,95,0.16)] group-hover:scale-105 transition-transform"
                        >
                          <span className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 bg-[#DFC276] rounded-bl-[3px]" />
                          <ServiceIcon
                            name={dept.iconName}
                            audience={audience}
                            className="w-4 h-4 text-[#DFC276] relative z-10"
                          />
                        </span>

                        <div className="min-w-0 flex-1">
                          <h3 className="text-[13px] sm:text-[14px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] leading-snug transition-colors">
                            {isAr ? dept.title : dept.titleEn}
                          </h3>
                          <div className="mt-1 h-[1.5px] w-12 rounded-full bg-[linear-gradient(270deg,rgba(14,124,134,0.8)_0%,rgba(20,43,95,0.35)_75%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(223,194,118,0.9)_0%,rgba(223,194,118,0.35)_75%,transparent_100%)]" />
                        </div>
                      </div>

                      {/* Warm Inviting Department Description */}
                      <p className="text-[11px] sm:text-[11.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-[1.7] line-clamp-2">
                        {dept.shortDesc}
                      </p>
                    </div>

                    <div className="space-y-2 pr-1.5">
                      {/* Services Count Row */}
                      <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/75 border border-[#142B5F]/10 dark:border-white/12 px-3 py-1.5 flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[10.5px] sm:text-[11px] font-extrabold text-[#142B5F] dark:text-[#DCE7F0]">
                          <Layers3 className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                          <span>{deptCountWord(count)}</span>
                        </span>
                        {dept.highlight && (
                          <span className="inline-flex items-center gap-1 rounded-md bg-white dark:bg-[#10264A] border border-[#0E7C86]/25 dark:border-[#38C6D4]/30 px-2 py-0.5 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] shrink-0">
                            <Sparkles className="w-2.5 h-2.5" />
                            <span>{isAr ? 'مميز' : 'Featured'}</span>
                          </span>
                        )}
                      </div>

                      {/* CTA Button: «عرض التفاصيل» */}
                      <button
                        type="button"
                        onClick={(event) => {
                          event.stopPropagation();
                          applyDepartment(dept.id);
                        }}
                        className="w-full bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 text-white border border-transparent dark:border-[#38C6D4]/30 rounded-xl py-2 px-3.5 flex items-center justify-center gap-1.5 transition-all active:scale-[0.98] cursor-pointer shadow-2xs mn-inverse group/btn"
                      >
                        <span className="text-[11px] sm:text-[11.5px] font-bold text-white">
                          {isAr ? 'عرض التفاصيل' : 'View Services'}
                        </span>
                        <ChevronLeft className="w-3.5 h-3.5 text-[#DFC276] group-hover/btn:-translate-x-0.5 transition-transform stroke-[2.4]" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          /* =================================================================
             LEVEL 3: DEPARTMENT SERVICES LIST (e.g. All Scholarship Services)
             ================================================================= */
          <>
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="min-w-0">
                <h2 className="text-[11px] sm:text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9] truncate leading-snug">
                  {subheaderTitle}
                </h2>
                <p className="text-[9.5px] sm:text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                  {isAr
                    ? `${filteredServices.length} خدمة وباقة متخصصة جاهزة للاستعراض`
                    : `${filteredServices.length} services & bundles available`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => applyDepartment('all')}
                className="shrink-0 inline-flex items-center gap-1 rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/14 dark:border-[#7EAEE5]/26 hover:border-[#0E7C86]/45 px-2.5 py-1.5 text-[10px] font-bold text-[#142B5F] dark:text-[#DFC276] cursor-pointer shadow-2xs transition-colors"
              >
                <Layers3 className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4]" />
                <span>{isAr ? 'كل الأقسام' : 'All Depts'}</span>
              </button>
            </div>

            {filteredServices.length === 0 ? (
              <div className="rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] p-8 text-center mn-panel">
                <Search className="w-8 h-8 mx-auto text-[#0E7C86] dark:text-[#38C6D4]" />
                <p className="mt-2 text-xs sm:text-sm font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                  {isAr ? 'لا توجد خدمات مطابقة لمعايير التصفية' : 'No matching services found'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setHighlightMode('all');
                  }}
                  className="mt-3 px-4 py-1.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white text-[10.5px] font-bold cursor-pointer"
                >
                  {isAr ? 'إعادة ضبط التصفية' : 'Reset Filters'}
                </button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-2.5 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-3.5 items-stretch">
                  {paginatedServices.map((service) => {
                    const isServiceFav =
                      favoriteIds.includes(service.id) ||
                      (Boolean(service.slug) && favoriteIds.includes(service.slug));

                    return (
                      <article
                        key={service.id}
                        onClick={() => onSelectService?.(service)}
                        className="relative overflow-hidden bg-white dark:bg-[#10264A] rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/55 shadow-[0_2px_10px_rgba(20,43,95,0.04)] hover:shadow-md transition-all cursor-pointer mn-panel flex flex-col justify-between p-3 space-y-2.5"
                      >
                        {/* Official Navy-to-Petrol Right Accent Bar */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute top-2 bottom-2 right-0 w-[3px] rounded-l-full bg-[linear-gradient(180deg,#142B5F_0%,#0E7C86_100%)] dark:bg-[linear-gradient(180deg,#DFC276_0%,#0E7C86_100%)]"
                        />

                        <div className="space-y-2 pr-1.5">
                          {/* Row 1: Solid Petrol Icon + Service Title (Scholarship Card Scale) + Favorite Heart */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span
                                aria-hidden="true"
                                className="w-8.5 h-8.5 rounded-lg bg-[#0E7C86] text-white flex items-center justify-center shrink-0 shadow-[0_2px_6px_rgba(14,124,134,0.22)]"
                              >
                                <ServiceIcon
                                  name={service.iconName}
                                  audience={service.audience}
                                  className="w-4 h-4 text-white"
                                />
                              </span>

                              <h3 className="flex-1 min-w-0 text-[11.5px] sm:text-[12.5px] md:text-[14px] font-bold text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif] leading-snug line-clamp-2 break-words">
                                {service.title}
                              </h3>
                            </div>

                            {onToggleFavorite && (
                              <FavoriteButton
                                active={isServiceFav}
                                className="w-7! h-7! shrink-0"
                                onToggle={(event) => {
                                  event.stopPropagation();
                                  onToggleFavorite(service.id, {
                                    title: service.title,
                                    subtitle: service.shortDescription,
                                    meta: service.category,
                                    slug: service.slug || service.id,
                                  });
                                }}
                              />
                            )}
                          </div>

                          {/* Brief Service Summary */}
                          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-[1.65] line-clamp-3">
                            {service.shortDescription}
                          </p>
                        </div>

                        <div className="space-y-2 pr-1.5">
                          {/* Price Row: «سعر الخدمة: يُحدد لاحقاً» */}
                          <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/75 border border-[#142B5F]/10 dark:border-white/12 px-3 py-2 flex items-center justify-between gap-2">
                            <span className="inline-flex items-center gap-1.5 text-[10.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                              <Wallet className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                              <span>{isAr ? 'سعر الخدمة' : 'Service Price'}</span>
                            </span>
                            <span className="text-[11px] font-extrabold text-[#142B5F] dark:text-[#DFC276]">
                              {isAr ? 'يُحدد لاحقاً' : 'TBD Later'}
                            </span>
                          </div>

                          {/* Two Action Buttons: «طلب الخدمة» + «عرض التفاصيل» */}
                          <div className="grid grid-cols-2 gap-2 pt-0.5">
                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                const locale = isAr ? 'ar' : 'en';
                                const key = encodeURIComponent(service.slug || service.code || service.id);
                                const srcId = encodeURIComponent(service.id);
                                const srcTitle = encodeURIComponent(service.title);
                                if (typeof window !== 'undefined') {
                                  window.location.assign(
                                    `/${locale}/student?tab=services&action=request&serviceKey=${key}&sourceType=SERVICE&sourceId=${srcId}&sourceTitle=${srcTitle}`,
                                  );
                                }
                              }}
                              className="rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 border border-transparent dark:border-[#38C6D4]/30 py-2 px-2.5 flex items-center justify-center gap-1.5 text-[10.5px] sm:text-[11px] font-bold text-white shadow-2xs cursor-pointer transition-opacity mn-inverse"
                            >
                              <Send className="w-3.5 h-3.5 text-[#DFC276] shrink-0" />
                              <span>{isAr ? 'طلب الخدمة' : 'Request'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={(event) => {
                                event.stopPropagation();
                                onSelectService?.(service);
                              }}
                              className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529] hover:bg-[#DDEFF2]/45 dark:hover:bg-[#152E56] border border-[#142B5F]/14 dark:border-[#DFC276]/40 py-2 px-2.5 flex items-center justify-center gap-1 text-[10.5px] sm:text-[11px] font-extrabold text-[#142B5F] dark:text-[#DFC276] transition-colors cursor-pointer active:scale-95"
                            >
                              <span>{isAr ? 'عرض التفاصيل' : 'Details'}</span>
                              <ChevronLeft className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] stroke-[2.4] shrink-0" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>

                <PublicCardsPagination
                  currentPage={currentPage}
                  totalPages={totalPages}
                  totalItems={filteredServices.length}
                  pageSize={24}
                  onPageChange={goToPage}
                  dir={dir}
                />
              </>
            )}
          </>
        )}
      </div>
    </div>
  );
};
