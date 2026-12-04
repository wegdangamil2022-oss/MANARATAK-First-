import { useBoundedCatalog } from '../useBoundedCatalog';
import {
  markCatalogCardOpened,
  readCatalogViewState,
  restoreCatalogScrollIfPending,
  writeCatalogViewState,
} from '../catalogViewStateCache';
import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import { loadPublishedMajorFacets, searchPublishedMajors } from '../publicLiveDataSource';
import { stripFacultyPrefix } from '../majorDetailTemplateParser';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  X,
  ChevronLeft,
  ChevronDown,
  Layers,
  GraduationCap,
  RotateCcw,
  Sparkles,
} from 'lucide-react';
import { Major, type FavoriteToggleMeta } from '../types';
import { MajorCard } from './MajorCard';
import { PublicCardsPagination, PublicInlineFilterPanel, usePaginatedCatalog } from './DetailUi';
import { CatalogLoadingState } from './CatalogLoadingState';
import { cleanFilterLabel, isCleanFilterOption, rankAcademicFieldPopularity } from '../filterHygiene';

interface MajorsSearchPageProps {
  locale?: 'ar'|'en';
  favoriteIds?: string[];
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  majors?: Major[];
  initialQuery?: string;
  initialDegree?: string;
  onBack?: () => void;
  onSelectMajor?: (major: Major) => void;
}

const getMajorFaculty = (major: Major) => {
  const candidates = [major.academicField, major.professionalOrResearchField, major.category];
  for (const val of candidates) {
    const cleaned = stripFacultyPrefix(val);
    if (cleaned) return cleaned;
  }
  return 'غير مصنف';
};

const DEGREE_CODES:Record<string,string>={'بكالوريوس':'BACHELOR','ماجستير':'MASTER','دكتوراه':'DOCTORATE','زمالة أبحاث':'FELLOWSHIP'};
const DEGREE_CODE_TO_LABEL: Record<string, string> = {
  BACHELOR: 'بكالوريوس',
  MASTER: 'ماجستير',
  DOCTORATE: 'دكتوراه',
  FELLOWSHIP: 'زمالة أبحاث',
};
export const MajorsSearchPage: React.FC<MajorsSearchPageProps> = ({
  majors = [],
  locale = 'ar',
  initialQuery = '',
  initialDegree = '',
  onBack,
  onSelectMajor,
  favoriteIds = [],
  onToggleFavorite,
}) => {
  const { t: publicT, dir: publicDir } = usePublicTemplateTranslation();

  const savedView = useMemo(
    () =>
      readCatalogViewState<{
        searchQuery?: string;
        selectedFaculty?: string;
        selectedDegree?: string;
      }>('majors'),
    [],
  );

  // Search & Filter State (preserved across detail-view navigation)
  const [searchQuery, setSearchQuery] = useState(initialQuery || savedView?.filters.searchQuery || '');
  const [debouncedSearch, setDebouncedSearch] = useState((initialQuery || savedView?.filters.searchQuery || '').trim());
  const [selectedFaculty, setSelectedFaculty] = useState(savedView?.filters.selectedFaculty ?? 'الكل');
  const [selectedDegree, setSelectedDegree] = useState(
    () =>
      (initialDegree && (DEGREE_CODE_TO_LABEL[initialDegree.toUpperCase()] || (DEGREE_CODES[initialDegree] ? initialDegree : ''))) ||
      savedView?.filters.selectedDegree ||
      'الكل',
  );

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (initialQuery) {
      setSearchQuery(initialQuery);
      setDebouncedSearch(initialQuery.trim());
    }
  }, [initialQuery]);

  useEffect(() => {
    if (!initialDegree) return;
    const mapped = DEGREE_CODE_TO_LABEL[initialDegree.toUpperCase()] || (DEGREE_CODES[initialDegree] ? initialDegree : '');
    if (mapped) setSelectedDegree(mapped);
  }, [initialDegree]);
  const [activeFilterModal, setActiveFilterModal] = useState<'faculty' | 'degree' | null>(null);
  const [designStyle] = useState<'classic' | 'bento' | 'minimalist'>('minimalist');

  const resultsRef = useRef<HTMLDivElement>(null);

  const degreeLevels=['الكل',...Object.keys(DEGREE_CODES)];

  // The published catalog remains API-owned. Only the explicitly selected
  // non-production design preview searches its bundled example records.
  const prototypePreview = import.meta.env.VITE_PUBLIC_TEMPLATE_DATA_MODE === 'prototype';
  const catalog = useBoundedCatalog<Major>(
    JSON.stringify([debouncedSearch, selectedFaculty, selectedDegree, locale, prototypePreview ? majors.map((item) => item.id) : null]),
    async (cursor, signal) => {
      if (prototypePreview) {
        const query = debouncedSearch.toLowerCase();
        const faculty = selectedFaculty.trim().toLowerCase();
        const filtered = majors.filter((major) => {
          const academicField = getMajorFaculty(major);
          const searchable = [major.name, major.nameEn, academicField, major.description];
          return (!query || searchable.some((value) => value.toLowerCase().includes(query))) &&
            (selectedFaculty === 'الكل' || academicField.toLowerCase().includes(faculty)) &&
            (selectedDegree === 'الكل' || major.degreeLevels?.some((degree) => degree === selectedDegree));
        });
        const offset = cursor === undefined ? 0 : Number(cursor);
        if (!Number.isSafeInteger(offset) || offset < 0) throw new Error('INVALID_PREVIEW_CURSOR');
        const page = filtered.slice(offset, offset + 30);
        const nextOffset = offset + page.length;
        return { data: page, total: filtered.length, nextCursor: nextOffset < filtered.length ? String(nextOffset) : null };
      }
      return searchPublishedMajors({ search: debouncedSearch || undefined, degreeLevel: DEGREE_CODES[selectedDegree], academicFieldOrDiscipline: selectedFaculty === 'الكل' ? undefined : selectedFaculty, cursor }, locale, signal);
    },
  );
  const { rows: filteredMajors, total, cursor: nextCursor, busy: loading, error } = catalog;
  const [facetFields, setFacetFields] = useState<Array<{ value: string; count: number }>>([]);

  useEffect(() => {
    if (prototypePreview) return;
    const controller = new AbortController();
    void loadPublishedMajorFacets(DEGREE_CODES[selectedDegree], locale, controller.signal)
      .then((facets) => {
        if (!controller.signal.aborted && Array.isArray(facets.academicFields)) {
          setFacetFields(facets.academicFields);
        }
      })
      .catch(() => {});
    return () => controller.abort();
  }, [prototypePreview, selectedDegree, locale]);

  // Extract all available academic fields across all published majors, scrubbed and ordered by student demand/faculty prestige.
  const faculties = useMemo(() => {
    const map = new Map<string, number>();
    for (const f of facetFields) {
      const cleaned = cleanFilterLabel(stripFacultyPrefix(f.value));
      if (cleaned && isCleanFilterOption(cleaned, 56)) {
        map.set(cleaned, (map.get(cleaned) ?? 0) + f.count);
      }
    }
    [...majors, ...filteredMajors].forEach((major) => {
      const f = cleanFilterLabel(getMajorFaculty(major));
      if (f && f !== 'غير مصنف' && f !== 'تخصص أكاديمي' && isCleanFilterOption(f, 56) && !map.has(f)) {
        map.set(f, 0);
      }
    });
    if (prototypePreview || map.size === 0) {
      [
        'العلوم الطبية والصحية',
        'علوم الحاسوب والذكاء الاصطناعي',
        'الهندسة والتكنولوجيا',
        'إدارة الأعمال والاقتصاد',
        'العلوم الأساسية والطبيعية',
        'العلوم الإنسانية والاجتماعية',
      ].forEach((f) => {
        if (!map.has(f)) map.set(f, 0);
      });
    }
    if (selectedFaculty !== 'الكل' && !map.has(selectedFaculty)) {
      map.set(selectedFaculty, 0);
    }
    const entries = Array.from(map.entries())
      .map(([value, count]) => ({ value, count }))
      .sort(
        (a, b) =>
          rankAcademicFieldPopularity(a.value) - rankAcademicFieldPopularity(b.value) ||
          b.count - a.count ||
          a.value.localeCompare(b.value, 'ar'),
      );
    return [{ value: 'الكل', count: 0 }, ...entries];
  }, [facetFields, majors, filteredMajors, prototypePreview, selectedFaculty]);

  const MAJORS_PAGE_SIZE = 20;
  const {
    currentPage,
    setCurrentPage,
    totalPages,
    pageItems: paginatedMajors,
  } = usePaginatedCatalog(
    filteredMajors,
    `${searchQuery}|${selectedFaculty}|${selectedDegree}`,
    MAJORS_PAGE_SIZE,
    total,
    savedView?.page ?? 1,
  );

  useEffect(() => {
    const prev = readCatalogViewState('majors');
    writeCatalogViewState('majors', {
      filters: { searchQuery, selectedFaculty, selectedDegree },
      page: currentPage,
      scrollY: prev?.scrollY ?? 0,
      lastCardId: prev?.lastCardId,
      shouldRestoreScroll: prev?.shouldRestoreScroll,
    });
  }, [searchQuery, selectedFaculty, selectedDegree, currentPage]);

  useEffect(() => {
    if (paginatedMajors.length > 0) {
      restoreCatalogScrollIfPending('majors');
    }
  }, [paginatedMajors.length, currentPage]);

  useEffect(() => {
    catalog.ensureLoaded(currentPage * MAJORS_PAGE_SIZE);
  }, [currentPage, catalog.ensureLoaded]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedFaculty('الكل');
    setSelectedDegree('الكل');
  };

  const activeFiltersCount =
    (selectedFaculty !== 'الكل' ? 1 : 0) +
    (selectedDegree !== 'الكل' ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0);

  return (
    <div
      className="min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] text-[#203442] dark:text-[#EDF5F5] pb-24 font-['Cairo',sans-serif] select-none mn-panel dark:[--mn-border:rgba(126,174,229,0.28)]"
      dir={publicDir}
    >
      {/* ========================================================================= */}
      {/* HERO BANNER - NAVY TO PETROL WITH OFFICIAL MANARATAK GOLD ACCENTS         */}
      {/* ========================================================================= */}
      <div className="relative mn-search-hero mn-section-hero-unified text-white px-3 sm:px-4 pt-2.5 pb-2.5 sm:pt-4 sm:pb-3 overflow-hidden shadow-xs mn-inverse">
        {/* Top-Right Circular Back Button */}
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

        {/* Background Decorative Silhouettes, Dot Grid & Subtle Official Gold Arcs */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          {/* Top-left dot grid */}
          <div className="absolute top-3 left-5 grid grid-cols-5 gap-1.5 opacity-20">
            {Array.from({ length: 20 }).map((_, i) => (
              <div key={i} className="w-1 h-1 rounded-full bg-[#DFC276]" />
            ))}
          </div>

          {/* Thin gold curved orbital lines on left */}
          <div className="absolute -top-12 -left-12 w-56 h-56 rounded-full border border-[#DFC276]/20 pointer-events-none" />
          <div className="absolute -top-6 -left-6 w-72 h-72 rounded-full border border-[#DFC276]/12 pointer-events-none" />

          {/* Architectural silhouette on right in subtle translucent white */}
          <svg
            className="absolute -right-4 bottom-0 h-40 w-40 text-white/10 pointer-events-none"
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

          {/* Lower Curved Gold Swirl */}
          <svg
            className="absolute bottom-0 inset-x-0 w-full h-12 opacity-22"
            viewBox="0 0 500 80"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              d="M-20,70 Q250,-20 520,70"
              stroke="#DFC276"
              strokeWidth="1.8"
              fill="none"
            />
          </svg>
        </div>

        <div className="max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto text-center relative z-10 space-y-1.5 sm:space-y-2 md:space-y-3 pt-0.5 md:pt-2">
          {/* Top 4-pointed Official Gold Sparkle Star */}
          <div className="flex justify-center">
            <Sparkles className="h-4.5 w-4.5 sm:h-5 sm:w-5 md:h-6 md:w-6 text-[#DFC276] drop-shadow-[0_0_8px_rgba(223,194,118,0.75)]" aria-hidden="true" />
          </div>

          {/* Main Title */}
          <div className="space-y-0.5 md:space-y-1">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white font-['Cairo',sans-serif] tracking-tight leading-tight">
              {publicT('public_find')}{' '}
              <span className="text-[#DFC276]">{publicT('public_your_academic_major')}</span>
            </h1>

            {/* Small Official Gold Horizontal Divider */}
            <div className="flex justify-center pt-0.5 pb-0.5">
              <div className="w-10 md:w-14 h-0.5 bg-gradient-to-r from-[#C6A44E] via-[#DFC276] to-[#DFC276] rounded-full" />
            </div>

            {/* Subtitle */}
            <p className="text-[12px] sm:text-[13.5px] md:text-[15px] text-[#DDEFF2] font-medium font-['Cairo',sans-serif] leading-relaxed max-w-md md:max-w-2xl mx-auto px-2 line-clamp-2">
              {publicT('public_browse_available_majors_and_discover_faculties_and_degrees')}
            </p>
          </div>

          {/* Integrated Clean Search Bar in Hero */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setDebouncedSearch(searchQuery.trim());
              resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            className="pt-0.5 sm:pt-1 w-full max-w-[366px] sm:max-w-[436px] md:max-w-[556px] mx-auto px-1"
          >
            <div className="relative flex items-center bg-white dark:bg-[#10264A] rounded-full shadow-sm border border-[#142B5F]/12 dark:border-white/14 focus-within:border-[#0E7C86] dark:focus-within:border-[#34BFC9] transition-all p-[3px] sm:p-1 mn-panel">
              <Search className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#34BFC9] mr-2.5 sm:mr-3 ml-1.5 shrink-0 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={publicT('public_search_by_major_faculty_or_job')}
                className="flex-1 min-w-0 py-[4.5px] sm:py-1.5 px-1 bg-transparent text-[#203442] dark:text-[#EDF5F5] text-[11.5px] md:text-[13px] font-semibold placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] placeholder:text-[11px] md:placeholder:text-[12.5px] placeholder:font-medium placeholder:font-['Cairo',sans-serif] focus:outline-none text-start font-['Cairo',sans-serif]"
                data-mn-design="cd18739893"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDebouncedSearch('');
                  }}
                  aria-label="مسح البحث"
                  className="p-1 text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="px-3 sm:px-4 py-[4.5px] sm:py-1.5 rounded-full bg-gradient-to-l from-[#142B5F] to-[#0E7C86] hover:from-[#0E7C86] hover:to-[#142B5F] text-white text-[10.5px] sm:text-[11.5px] font-bold shadow-xs transition-all cursor-pointer active:scale-95 shrink-0 font-['Cairo',sans-serif]"
              >
                {locale === 'en' ? 'Search' : 'بحث'}
              </button>
            </div>
          </form>
        </div>

        {activeFiltersCount > 0 && (
          <div className="flex justify-center mt-2 relative z-10">
            <button
              onClick={handleResetFilters}
              className="text-[10px] md:text-xs font-bold text-[#142B5F] dark:text-[#DFC276] bg-white/95 dark:bg-[#10264A]/95 hover:bg-white dark:hover:bg-[#152E56] border border-[#142B5F]/15 dark:border-[#DFC276]/30 px-2.5 md:px-3.5 py-0.5 md:py-1 rounded-full shadow-xs transition-colors flex items-center gap-1 cursor-pointer font-['Cairo',sans-serif]"
            >
              <RotateCcw className="w-3 h-3 text-[#0E7C86] dark:text-[#34BFC9]" />
              <span>{publicT('public_reset_filters')}{activeFiltersCount})</span>
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 2 BALANCED FLOATING FILTER TILES (الكلية • الدرجة) MATCHING SCHOLARSHIPS  */}
        {/* ========================================================================= */}
        <div className="max-w-md md:max-w-2xl mx-auto mn-inline-gutter mt-2 sm:mt-2.5 md:mt-3.5 relative z-20 pb-0 md:pb-1">
          <div className="grid grid-cols-2 gap-2 md:gap-3.5 max-w-[320px] sm:max-w-[380px] md:max-w-[460px] mx-auto">
            {/* Tile 1: المجال الأكاديمي */}
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveFilterModal((prev) => (prev === 'faculty' ? null : 'faculty'));
                }
              }}
              onClick={() => setActiveFilterModal((prev) => (prev === 'faculty' ? null : 'faculty'))}
              className={`relative bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterModal === 'faculty'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : selectedFaculty !== 'الكل'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif] min-w-0 overflow-hidden`}
              title={locale === 'en' ? 'Academic Field' : 'المجال الأكاديمي'}
            >
              <div className="flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full min-w-0 overflow-hidden px-0.5">
                <Layers
                  className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${
                    selectedFaculty !== 'الكل'
                      ? 'text-[#DFC276] dark:text-[#DFC276]'
                      : 'text-[#0E7C86] dark:text-[#34BFC9]'
                  }`}
                />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">
                  {selectedFaculty === 'الكل'
                    ? locale === 'en'
                      ? 'Academic Field'
                      : 'المجال الأكاديمي'
                    : selectedFaculty}
                </span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${activeFilterModal === 'faculty' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </div>

            {/* Tile 2: الدرجة العلمية */}
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveFilterModal((prev) => (prev === 'degree' ? null : 'degree'));
                }
              }}
              onClick={() => setActiveFilterModal((prev) => (prev === 'degree' ? null : 'degree'))}
              className={`relative bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterModal === 'degree'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : selectedDegree !== 'الكل'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif] min-w-0 overflow-hidden`}
              title={publicT('public_choose_degree')}
            >
              <div className="flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full min-w-0 overflow-hidden px-0.5">
                <GraduationCap
                  className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${
                    selectedDegree !== 'الكل'
                      ? 'text-[#DFC276] dark:text-[#DFC276]'
                      : 'text-[#0E7C86] dark:text-[#34BFC9]'
                  }`}
                />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">
                  {selectedDegree === 'الكل'
                    ? publicT('public_degree_2')
                    : selectedDegree === 'زمالة أبحاث'
                      ? 'الزمالة'
                      : selectedDegree}
                </span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${activeFilterModal === 'degree' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </div>
          </div>
        </div>
      </div>

      {/* Official Gold Divider Ribbon Line */}
      <div className="w-full h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45 dark:from-[#C6A44E]/30 dark:via-[#DFC276]/65 dark:to-[#DFC276]/30 mb-3 md:mb-5" />

      {/* Inline Attached Filter Panels */}
      <PublicInlineFilterPanel
        isOpen={activeFilterModal === 'faculty'}
        title={locale === 'en' ? 'Academic Field' : 'المجال الأكاديمي'}
        icon={Layers}
        selectedValue={selectedFaculty}
        onSelect={(val) => setSelectedFaculty(val)}
        onClose={() => setActiveFilterModal(null)}
        dir={publicDir}
        options={faculties.map((faculty) => ({
          value: faculty.value,
          label:
            faculty.value === 'الكل'
              ? locale === 'en'
                ? 'All Academic Fields'
                : 'جميع المجالات الأكاديمية'
              : faculty.count > 0
                ? `${faculty.value} (${faculty.count})`
                : faculty.value,
        }))}
      />

      <PublicInlineFilterPanel
        isOpen={activeFilterModal === 'degree'}
        title={publicT('public_choose_degree')}
        icon={GraduationCap}
        selectedValue={selectedDegree}
        onSelect={(val) => setSelectedDegree(val)}
        onClose={() => setActiveFilterModal(null)}
        dir={publicDir}
        options={degreeLevels.map((lvl) => ({
          value: lvl,
          label: lvl === 'الكل' ? publicT('public_all_degrees') : lvl === 'زمالة أبحاث' ? 'الزمالة' : lvl,
        }))}
      />

      {/* ========================================================================= */}
      {/* RESULTS LIST SECTION                                                      */}
      {/* ========================================================================= */}
      <div ref={resultsRef} className="w-full max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1 sm:px-2 md:px-4 pt-1 space-y-3 md:space-y-4">
        {/* Section Header: التخصصات المتاحة (N) • شارة ضباب المعرفة */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-semibold text-xs sm:text-sm md:text-base font-['Cairo',sans-serif]">
            <GraduationCap className="w-3.5 h-3.5 md:w-4.5 md:h-4.5 text-[#0E7C86] dark:text-[#34BFC9]" />
            <span>
              {publicT('public_available_majors')}
              {error ? publicT('public_unknown') : loading ? '…' : total})
            </span>
          </div>

          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] md:text-xs font-bold text-[#0E7C86] dark:text-[#7FD4DE] bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 px-2.5 md:px-3 py-0.5 md:py-1 rounded-full border border-[#0E7C86]/20 dark:border-[#34BFC9]/25 font-['Cairo',sans-serif]">
            <RotateCcw className="w-2.5 h-2.5 md:w-3 md:h-3 text-[#0E7C86] dark:text-[#34BFC9]" />
            <span>{publicT('public_updated_regularly')}</span>
          </div>
        </div>

        {/* Cards Stack on Mobile, 2/3-Column Equal-Height Grid on Desktop */}
        <div className="flex flex-col gap-2.5 sm:gap-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 items-stretch w-full">
          {loading && filteredMajors.length === 0 && (
            <div className="md:col-span-2 lg:col-span-3">
              <CatalogLoadingState
                label={locale === 'ar' ? 'جارٍ تحميل التخصصات...' : 'Loading majors...'}
                count={6}
              />
            </div>
          )}
          {error && (
            <div className="md:col-span-2 lg:col-span-3 bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 rounded-3xl p-6 text-center flex flex-col items-center gap-2">
              <p role="alert" className="text-xs sm:text-sm font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                {error}
              </p>
              <button
                type="button"
                onClick={() => catalog.retry()}
                className="px-4 py-1.5 bg-[#142B5F] hover:bg-[#0E7C86] text-white rounded-xl text-xs font-bold cursor-pointer transition-colors"
              >
                {locale === 'ar' ? publicT('public_try_again') : 'Retry'}
              </button>
            </div>
          )}
          {filteredMajors.length === 0 && (loading || error) ? null : filteredMajors.length === 0 ? (
            <div className="md:col-span-2 lg:col-span-3 bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 rounded-3xl p-8 text-center flex flex-col items-center justify-center gap-2 shadow-2xs mn-panel ">
              <div className="w-12 h-12 rounded-full bg-[#DDEFF2]/70 dark:bg-[#0B1529]/70 flex items-center justify-center text-[#0E7C86] dark:text-[#34BFC9]">
                <Search className="w-6 h-6" />
              </div>
              <h3 className="text-sm md:text-base font-bold text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif]">
                {publicT('public_no_matching_majors_found')}
              </h3>
              <p className="text-xs md:text-sm text-[#5C707C] dark:text-[#9BB4C7] max-w-xs md:max-w-md font-['Cairo',sans-serif]">
                {publicT('public_try_changing_the_filters_or_searching_for_another_2')}
              </p>
              <button
                onClick={handleResetFilters}
                className="mt-2 px-4 py-1.5 bg-[#142B5F] hover:bg-[#0E7C86] text-white rounded-xl text-xs md:text-sm font-bold cursor-pointer transition-colors font-['Cairo',sans-serif]"
              >
                {publicT('public_clear_filters_and_view_all')}
              </button>
            </div>
          ) : paginatedMajors.length === 0 && (loading || nextCursor) ? (
            <div className="md:col-span-2 lg:col-span-3">
              <CatalogLoadingState
                label={locale === 'ar' ? 'جارٍ تحميل الصفحة...' : 'Loading page...'}
                count={4}
              />
            </div>
          ) : (
            paginatedMajors.map((major) => (
              <div key={major.id} data-catalog-card-id={major.id}>
                <MajorCard
                  major={major}
                  isFavorited={favoriteIds.includes(major.id)}
                  onToggleFavorite={onToggleFavorite}
                  onSelectMajor={(m) => {
                    markCatalogCardOpened('majors', m.id);
                    onSelectMajor?.(m);
                  }}
                  designStyle={designStyle}
                />
              </div>
            ))
          )}
        </div>

        {filteredMajors.length > 0 && (
          <PublicCardsPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={(page) => {
              setCurrentPage(page);
              catalog.ensureLoaded(page * MAJORS_PAGE_SIZE);
              resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            dir={publicDir}
          />
        )}
      </div>

    </div>
  );
};
