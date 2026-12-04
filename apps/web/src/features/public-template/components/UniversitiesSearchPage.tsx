import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  X,
  ChevronLeft,
  ChevronDown,
  Globe2,
  MapPin,
  Building2,
  RotateCcw,
  Landmark,
  Heart,
  History,
  Briefcase,
  Sparkles,
} from 'lucide-react';
import { ApiClient, type PublicUniversityFacetsDto } from '../../../api/client';
import { mapPublicUniversityDto } from '../publicLiveDataSource';
import {
  markCatalogCardOpened,
  readCatalogViewState,
  restoreCatalogScrollIfPending,
  writeCatalogViewState,
} from '../catalogViewStateCache';
import { University, type FavoriteToggleMeta } from '../types';
import { PublicCardsPagination, PublicInlineFilterPanel, usePaginatedCatalog } from './DetailUi';
import { cleanFilterLabel, isCleanFilterOption } from '../filterHygiene';
import { CatalogLoadingState } from './CatalogLoadingState';
import { CountryFlagImage } from './CountryFlagImage';

interface UniversitiesSearchPageProps {
  dataMode?: 'api' | 'prototype';
  universities?: University[];
  initialMajor?: string;
  initialCountry?: string;
  onBack?: () => void;
  onSelectUniversity?: (university: University) => void;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
}

const REGION_AR_MAP: Record<string, string> = {
  asia: 'آسيا',
  europe: 'أوروبا',
  africa: 'أفريقيا',
  'north america': 'أمريكا الشمالية',
  'south america': 'أمريكا الجنوبية',
  americas: 'الأمريكتان',
  oceania: 'أوقيانوسيا',
};

const UNIVERSITIES_PAGE_SIZE = 20;
const pageCache = new Map<string, { rows: University[]; total: number; totalPages: number }>();
let cachedFacets: PublicUniversityFacetsDto | null = null;

const UnifiedUniversitiesSearchPage: React.FC<UniversitiesSearchPageProps> = ({
  dataMode = 'api',
  universities: initialUniversities = [],
  initialMajor,
  initialCountry,
  onBack,
  onSelectUniversity,
  favoriteIds,
  onToggleFavorite,
}) => {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  const locale = language === 'en' ? 'en' : 'ar';
  const isLiveApi = dataMode !== 'prototype';

  const savedView = useMemo(
    () =>
      readCatalogViewState<{
        searchQuery?: string;
        selectedContinent?: string;
        selectedCountry?: string;
        selectedCity?: string;
      }>('universities'),
    [],
  );

  const [searchQuery, setSearchQuery] = useState(savedView?.filters.searchQuery ?? '');
  const [debouncedSearch, setDebouncedSearch] = useState((savedView?.filters.searchQuery ?? '').trim());
  const [activeMajorContext, setActiveMajorContext] = useState(initialMajor?.trim() || '');
  const [selectedContinent, setSelectedContinent] = useState(savedView?.filters.selectedContinent ?? 'الكل');
  const [selectedCountry, setSelectedCountry] = useState(
    initialCountry?.trim() || savedView?.filters.selectedCountry || 'الكل',
  );
  useEffect(() => {
    if (initialCountry?.trim()) setSelectedCountry(initialCountry.trim());
  }, [initialCountry]);
  const [selectedCity, setSelectedCity] = useState(savedView?.filters.selectedCity ?? 'الكل');
  const [activeFilterModal, setActiveFilterModal] = useState<'continent' | 'country' | 'city' | null>(null);

  // Debounce search input for smooth server-side search
  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Live API Facets (Continents, Countries, Cities across ALL 8,247 universities)
  const [facets, setFacets] = useState<PublicUniversityFacetsDto | null>(cachedFacets);
  useEffect(() => {
    if (!isLiveApi || cachedFacets) return;
    const controller = new AbortController();
    void ApiClient.getUniversityFacets(controller.signal)
      .then((res) => {
        cachedFacets = res;
        setFacets(res);
      })
      .catch(() => {});
    return () => controller.abort();
  }, [isLiveApi]);

  // Live API Server-Side Pagination
  const [livePage, setLivePage] = useState<number>(() => Math.max(1, savedView?.page ?? 1));
  const filterIdentity = `${locale}|${debouncedSearch}|${selectedContinent}|${selectedCountry}|${selectedCity}`;
  const prevFilterIdentityRef = useRef(filterIdentity);
  useEffect(() => {
    if (prevFilterIdentityRef.current !== filterIdentity) {
      prevFilterIdentityRef.current = filterIdentity;
      setLivePage(1);
    }
  }, [filterIdentity]);

  const pageRequestKey = `${filterIdentity}|p=${livePage}`;
  const initialCachedPage = isLiveApi ? pageCache.get(pageRequestKey) : undefined;
  const [liveRows, setLiveRows] = useState<University[]>(() => initialCachedPage?.rows ?? []);
  const [liveTotal, setLiveTotal] = useState<number>(() => initialCachedPage?.total ?? 0);
  const [liveTotalPages, setLiveTotalPages] = useState<number>(() => initialCachedPage?.totalPages ?? 1);
  const [liveBusy, setLiveBusy] = useState<boolean>(() => isLiveApi && !initialCachedPage);
  const [liveError, setLiveError] = useState<string>('');
  const [liveRetryTick, setLiveRetryTick] = useState<number>(0);

  useEffect(() => {
    if (!isLiveApi) return;
    const cached = liveRetryTick === 0 ? pageCache.get(pageRequestKey) : undefined;
    if (cached) {
      setLiveRows(cached.rows);
      setLiveTotal(cached.total);
      setLiveTotalPages(cached.totalPages);
      setLiveBusy(false);
      setLiveError('');
      return;
    }

    const controller = new AbortController();
    setLiveBusy(true);
    setLiveError('');

    void ApiClient.getUniversities(
      {
        locale,
        page: livePage,
        limit: UNIVERSITIES_PAGE_SIZE,
        summary: true,
        search: debouncedSearch || undefined,
        continent: selectedContinent !== 'الكل' ? selectedContinent : undefined,
        countryName: selectedCountry !== 'الكل' ? selectedCountry : undefined,
        cityName: selectedCity !== 'الكل' ? selectedCity : undefined,
      },
      controller.signal,
    )
      .then((res) => {
        if (controller.signal.aborted) return;
        const mapped = res.data.map((dto) => mapPublicUniversityDto(dto));
        const totalCount = typeof res.total === 'number' ? res.total : mapped.length;
        const pages =
          typeof res.totalPages === 'number' && res.totalPages >= 1
            ? res.totalPages
            : Math.max(1, Math.ceil(totalCount / UNIVERSITIES_PAGE_SIZE));
        pageCache.set(pageRequestKey, { rows: mapped, total: totalCount, totalPages: pages });
        setLiveRows(mapped);
        setLiveTotal(totalCount);
        setLiveTotalPages(pages);
        setLiveBusy(false);
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        if (err?.name === 'AbortError') return;
        setLiveError('CATALOG_UNAVAILABLE');
        setLiveBusy(false);
      });

    return () => controller.abort();
  }, [
    isLiveApi,
    locale,
    livePage,
    debouncedSearch,
    selectedContinent,
    selectedCountry,
    selectedCity,
    pageRequestKey,
    liveRetryTick,
  ]);

  const resultsRef = useRef<HTMLDivElement>(null);
  const [localSavedUniversities, setLocalSavedUniversities] = useState<string[]>([]);
  const savedUniversities = favoriteIds ?? localSavedUniversities;

  const toggleSave = (e: React.MouseEvent, uni: University) => {
    e.stopPropagation();
    if (onToggleFavorite) {
      onToggleFavorite(uni.id, {
        title: uni.name,
        subtitle: [uni.city, uni.country].filter(Boolean).join(' · '),
        meta: uni.type,
        slug: uni.slug || uni.id,
      });
      return;
    }
    setLocalSavedUniversities((prev) =>
      prev.includes(uni.id) ? prev.filter((uid) => uid !== uni.id) : [...prev, uni.id],
    );
  };

  // Prototype mode local filtering + client pagination
  const prototypeFiltered = useMemo(() => {
    if (isLiveApi) return [];
    const query = searchQuery.trim().toLocaleLowerCase();
    return initialUniversities.filter((university) => {
      if (
        query &&
        ![
          university.name,
          university.nameEn,
          university.country,
          university.city,
          university.continent,
          university.description,
        ].some((value) => String(value ?? '').toLocaleLowerCase().includes(query))
      )
        return false;
      if (selectedContinent !== 'الكل' && university.continent !== selectedContinent) return false;
      if (selectedCountry !== 'الكل' && university.country !== selectedCountry) return false;
      if (selectedCity !== 'الكل' && university.city !== selectedCity) return false;
      return true;
    });
  }, [isLiveApi, initialUniversities, searchQuery, selectedContinent, selectedCountry, selectedCity]);

  const protoPagination = usePaginatedCatalog(
    prototypeFiltered,
    `${searchQuery}|${selectedContinent}|${selectedCountry}|${selectedCity}`,
    UNIVERSITIES_PAGE_SIZE,
    null,
    savedView?.page ?? 1,
  );

  const effectivePage = isLiveApi ? livePage : protoPagination.currentPage;
  const effectiveTotalPages = isLiveApi ? liveTotalPages : protoPagination.totalPages;
  const effectiveTotalCount = isLiveApi ? liveTotal : prototypeFiltered.length;
  const paginatedUniversities = isLiveApi ? liveRows : protoPagination.pageItems;
  const isLiveLoading = isLiveApi && liveBusy && liveRows.length === 0;
  const isLiveError = isLiveApi && Boolean(liveError) && liveRows.length === 0;

  useEffect(() => {
    const prev = readCatalogViewState('universities');
    writeCatalogViewState('universities', {
      filters: { searchQuery, selectedContinent, selectedCountry, selectedCity },
      page: effectivePage,
      scrollY: prev?.scrollY ?? 0,
      lastCardId: prev?.lastCardId,
      shouldRestoreScroll: prev?.shouldRestoreScroll,
    });
  }, [searchQuery, selectedContinent, selectedCountry, selectedCity, effectivePage]);

  useEffect(() => {
    if (paginatedUniversities.length > 0) {
      restoreCatalogScrollIfPending('universities');
    }
  }, [paginatedUniversities.length, effectivePage]);

  const continents = useMemo(() => {
    if (isLiveApi && facets?.continents.length) {
      const mapped = facets.continents.map((reg) =>
        locale === 'en' ? reg : REGION_AR_MAP[reg.trim().toLowerCase()] || reg,
      );
      return ['الكل', ...Array.from(new Set(mapped))];
    }
    const values = new Set(
      initialUniversities.map((u) => u.continent).filter((v): v is string => Boolean(v)),
    );
    ['آسيا', 'أوروبا', 'أمريكا الشمالية', 'أوقيانوسيا', 'أفريقيا'].forEach((c) => values.add(c));
    return ['الكل', ...Array.from(values)];
  }, [isLiveApi, facets, locale, initialUniversities]);

  const countries = useMemo(() => {
    if (isLiveApi && facets?.countries.length) {
      const filtered = facets.countries.filter((c) => {
        if (selectedContinent === 'الكل') return true;
        const regLabel = c.region
          ? locale === 'en'
            ? c.region
            : REGION_AR_MAP[c.region.trim().toLowerCase()] || c.region
          : '';
        return regLabel === selectedContinent || c.region === selectedContinent;
      });
      const labels = filtered.map((c) => (locale === 'en' ? c.nameEn : c.nameAr));
      return ['الكل', ...Array.from(new Set(labels))];
    }
    const values = new Set(
      initialUniversities
        .filter((u) => selectedContinent === 'الكل' || u.continent === selectedContinent)
        .map((u) => u.country)
        .filter(Boolean),
    );
    return ['الكل', ...Array.from(values)];
  }, [isLiveApi, facets, selectedContinent, locale, initialUniversities]);

  const cities = useMemo(() => {
    if (isLiveApi && facets?.citiesByCountry) {
      if (selectedCountry !== 'الكل') {
        const direct = facets.citiesByCountry[selectedCountry];
        if (direct?.length) return ['الكل', ...direct.map(cleanFilterLabel).filter((c) => isCleanFilterOption(c, 44))];
        const countryEntry = facets.countries.find(
          (c) =>
            c.nameAr.toLowerCase() === selectedCountry.toLowerCase() ||
            c.nameEn.toLowerCase() === selectedCountry.toLowerCase(),
        );
        const byAr = countryEntry ? facets.citiesByCountry[countryEntry.nameAr] : undefined;
        return ['الكل', ...(byAr ?? []).map(cleanFilterLabel).filter((c) => isCleanFilterOption(c, 44))];
      }
      const allCities = new Set<string>();
      for (const c of facets.countries) {
        if (selectedContinent !== 'الكل') {
          const regLabel = c.region
            ? locale === 'en'
              ? c.region
              : REGION_AR_MAP[c.region.trim().toLowerCase()] || c.region
            : '';
          if (regLabel !== selectedContinent && c.region !== selectedContinent) continue;
        }
        const list = facets.citiesByCountry[c.nameAr] ?? [];
        for (const city of list) {
          const cleaned = cleanFilterLabel(city);
          if (!isCleanFilterOption(cleaned, 44)) continue;
          allCities.add(cleaned);
          if (allCities.size >= 150) break;
        }
        if (allCities.size >= 150) break;
      }
      return ['الكل', ...Array.from(allCities)];
    }
    const values = new Set(
      initialUniversities
        .filter(
          (u) =>
            (selectedContinent === 'الكل' || u.continent === selectedContinent) &&
            (selectedCountry === 'الكل' || u.country === selectedCountry),
        )
        .map((u) => cleanFilterLabel(u.city))
        .filter((v): v is string => isCleanFilterOption(v, 44)),
    );
    return ['الكل', ...Array.from(values)];
  }, [isLiveApi, facets, selectedContinent, selectedCountry, locale, initialUniversities]);

  const handleContinentChange = (continent: string) => {
    setSelectedContinent(continent);
    setSelectedCountry('الكل');
    setSelectedCity('الكل');
  };

  const handleCountryChange = (country: string) => {
    setSelectedCountry(country);
    setSelectedCity('الكل');
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedContinent('الكل');
    setSelectedCountry('الكل');
    setSelectedCity('الكل');
  };

  const handlePageChange = (page: number) => {
    if (isLiveApi) {
      setLivePage(page);
    } else {
      protoPagination.setCurrentPage(page);
    }
    resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const activeFiltersCount =
    (selectedContinent !== 'الكل' ? 1 : 0) +
    (selectedCountry !== 'الكل' ? 1 : 0) +
    (selectedCity !== 'الكل' ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0);

  return (
    <div
      className="min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] text-[#203442] dark:text-[#EDF5F5] pb-24 font-['Cairo',sans-serif] select-none mn-panel dark:[--mn-border:rgba(126,174,229,0.28)]"
      dir={publicDir}
    >
      {/* ========================================================================= */}
      {/* HERO BANNER - COMPACT BALANCED ARABIC DESIGN MATCHING SCHOLARSHIPS/MAJORS */}
      {/* ========================================================================= */}
      <div className="relative mn-search-hero mn-section-hero-unified text-white px-3 sm:px-4 pt-2.5 pb-2.5 sm:pt-4 sm:pb-3 overflow-hidden shadow-xs mn-inverse">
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
            <path
              d="M-20,70 Q250,-20 520,70"
              stroke="#DFC276"
              strokeWidth="2"
              fill="none"
            />
          </svg>
        </div>

        <div className="max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto text-center relative z-10 space-y-1.5 sm:space-y-2 md:space-y-3 pt-0.5 md:pt-2">
          <div className="flex justify-center">
            <Sparkles className="h-4.5 w-4.5 sm:h-5 sm:w-5 md:h-6 md:w-6 text-[#DFC276] drop-shadow-[0_0_8px_rgba(223,194,118,0.75)]" aria-hidden="true" />
          </div>

          <div className="space-y-0.5 md:space-y-1">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white font-['Cairo',sans-serif] tracking-tight leading-tight whitespace-nowrap truncate">
              {publicT('public_your_first_step_toward')}{' '}
              <span className="text-[#DFC276]">{publicT('public_the_right_university')}</span>
            </h1>

            <div className="flex justify-center pt-0.5 pb-0.5">
              <div className="w-10 md:w-14 h-0.5 bg-gradient-to-r from-[#C6A44E] via-[#DFC276] to-[#DFC276] rounded-full" />
            </div>

            <p className="text-[12px] sm:text-[13.5px] md:text-[15px] text-[#DDEFF2] font-medium font-['Cairo',sans-serif] leading-relaxed max-w-md md:max-w-2xl mx-auto px-2 line-clamp-2">
              {publicT('public_discover_leading_universities_worldwide_with_clear_admission_requirements')}
            </p>
          </div>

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
                placeholder={publicT('public_search_by_university_country_or_major')}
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

        {/* 3 BALANCED FLOATING FILTER TILES (القارة • الدولة • المدينة) */}
        <div className="max-w-md md:max-w-2xl mx-auto mn-inline-gutter mt-2 sm:mt-2.5 md:mt-3.5 relative z-20 pb-0 md:pb-1">
          <div className="grid grid-cols-3 gap-2 md:gap-3.5">
            {/* Tile 1: القارة */}
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveFilterModal((prev) => (prev === 'continent' ? null : 'continent'));
                }
              }}
              onClick={() => setActiveFilterModal((prev) => (prev === 'continent' ? null : 'continent'))}
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterModal === 'continent'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : selectedContinent !== 'الكل'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif]`}
              title={publicT('public_choose_continent')}
            >
              <div className="min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <Globe2
                  className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${
                    selectedContinent !== 'الكل'
                      ? 'text-[#DFC276] dark:text-[#DFC276]'
                      : 'text-[#0E7C86] dark:text-[#34BFC9]'
                  }`}
                />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">
                  {selectedContinent === 'الكل' ? publicT('public_continent') : selectedContinent}
                </span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${activeFilterModal === 'continent' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </div>

            {/* Tile 2: الدولة */}
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveFilterModal((prev) => (prev === 'country' ? null : 'country'));
                }
              }}
              onClick={() => setActiveFilterModal((prev) => (prev === 'country' ? null : 'country'))}
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterModal === 'country'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : selectedCountry !== 'الكل'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif]`}
              title={publicT('public_choose_country')}
            >
              <div className="min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <MapPin
                  className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${
                    selectedCountry !== 'الكل'
                      ? 'text-[#DFC276] dark:text-[#DFC276]'
                      : 'text-[#0E7C86] dark:text-[#34BFC9]'
                  }`}
                />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">
                  {selectedCountry === 'الكل' ? publicT('public_country') : selectedCountry}
                </span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${activeFilterModal === 'country' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </div>

            {/* Tile 3: المدينة */}
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveFilterModal((prev) => (prev === 'city' ? null : 'city'));
                }
              }}
              onClick={() => setActiveFilterModal((prev) => (prev === 'city' ? null : 'city'))}
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterModal === 'city'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : selectedCity !== 'الكل'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif]`}
              title={publicT('public_choose_city')}
            >
              <div className="min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <Building2
                  className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${
                    selectedCity !== 'الكل'
                      ? 'text-[#DFC276] dark:text-[#DFC276]'
                      : 'text-[#0E7C86] dark:text-[#34BFC9]'
                  }`}
                />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">{selectedCity === 'الكل' ? publicT('public_city') : selectedCity}</span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${activeFilterModal === 'city' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </div>
          </div>
        </div>
      </div>

      {/* Official Gold Divider Ribbon */}
      <div className="w-full h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45 dark:from-[#C6A44E]/30 dark:via-[#DFC276]/65 dark:to-[#DFC276]/30 mb-3 md:mb-5" />

      {/* Inline Attached Filter Panels */}
      <PublicInlineFilterPanel
        isOpen={activeFilterModal === 'continent'}
        title={publicT('public_choose_continent')}
        icon={Globe2}
        selectedValue={selectedContinent}
        onSelect={(val) => handleContinentChange(val)}
        onClose={() => setActiveFilterModal(null)}
        dir={publicDir}
        options={continents.map((c) => ({
          value: c,
          label: c === 'الكل' ? publicT('public_all_continents') : c,
        }))}
      />

      <PublicInlineFilterPanel
        isOpen={activeFilterModal === 'country'}
        title={publicT('public_choose_country')}
        icon={MapPin}
        selectedValue={selectedCountry}
        onSelect={(val) => handleCountryChange(val)}
        onClose={() => setActiveFilterModal(null)}
        dir={publicDir}
        options={countries.map((cnt) => ({
          value: cnt,
          label: cnt === 'الكل' ? publicT('public_all_countries_2') : cnt,
        }))}
      />

      <PublicInlineFilterPanel
        isOpen={activeFilterModal === 'city'}
        title={publicT('public_choose_city')}
        icon={Building2}
        selectedValue={selectedCity}
        onSelect={(val) => setSelectedCity(val)}
        onClose={() => setActiveFilterModal(null)}
        dir={publicDir}
        options={cities.map((cty) => ({
          value: cty,
          label: cty === 'الكل' ? publicT('public_all_cities') : cty,
        }))}
      />

      {/* ========================================================================= */}
      {/* RESULTS LIST SECTION                                                      */}
      {/* ========================================================================= */}
      <div ref={resultsRef} className="w-full max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1 sm:px-2 md:px-4 pt-1 space-y-3 md:space-y-4">
        {activeMajorContext && (
          <div className="flex items-center justify-between gap-2 rounded-xl border border-[#0E7C86]/30 bg-[#DDEFF2]/65 dark:bg-[#0E7C86]/15 px-3 py-2 text-[11px] sm:text-xs font-bold text-[#142B5F] dark:text-[#EDF5F5]">
            <div className="flex items-center gap-2 min-w-0">
              <Building2 className="w-4 h-4 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
              <span className="truncate">
                {locale === 'en'
                  ? `Showing universities directory for major: ${activeMajorContext}`
                  : `استعراض الجامعات المرتبطة بتخصص: ${activeMajorContext}`}
              </span>
            </div>
            <button
              type="button"
              onClick={() => setActiveMajorContext('')}
              className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/15 px-2 py-1 text-[10px] font-bold text-[#142B5F] dark:text-[#DDEFF2] hover:border-[#0E7C86] cursor-pointer shrink-0"
            >
              <X className="w-3 h-3" />
              <span>{locale === 'en' ? 'Clear' : 'إزالة'}</span>
            </button>
          </div>
        )}

        {/* Section Header */}
        <div className="flex items-center justify-between px-1">
          <div className="flex items-center gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-semibold text-xs sm:text-sm md:text-base font-['Cairo',sans-serif]">
            <Landmark className="w-3.5 h-3.5 md:w-4.5 md:h-4.5 text-[#0E7C86] dark:text-[#34BFC9]" />
            <span>
              {publicT('public_international_university_directory')} ({effectiveTotalCount.toLocaleString('en-US')})
            </span>
          </div>
          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] md:text-xs font-bold text-[#0E7C86] dark:text-[#7FD4DE] bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 px-2.5 md:px-3 py-0.5 md:py-1 rounded-full border border-[#0E7C86]/20 dark:border-[#34BFC9]/25 font-['Cairo',sans-serif]">
            <RotateCcw className="w-2.5 h-2.5 md:w-3 md:h-3 text-[#0E7C86] dark:text-[#34BFC9]" />
            <span>{publicT('public_updated_regularly')}</span>
          </div>
        </div>

        {/* Cards Container */}
        <div className="flex flex-col gap-2.5 sm:gap-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 items-stretch w-full pb-4">
          {paginatedUniversities.length === 0 ? (
            isLiveLoading ? (
              <div className="md:col-span-2 lg:col-span-3">
                <CatalogLoadingState
                  label={locale === 'ar' ? 'جارٍ تحميل الجامعات...' : 'Loading universities...'}
                  count={6}
                />
              </div>
            ) : (
              <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 rounded-2xl p-6 text-center flex flex-col items-center justify-center gap-2 shadow-2xs mn-panel md:col-span-2 lg:col-span-3">
                <div className="w-10 h-10 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 flex items-center justify-center text-[#0E7C86] dark:text-[#34BFC9] mn-panel ">
                  <Search className="w-5 h-5" />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-[#142B5F] dark:text-[#EDF5F5] font-['Cairo',sans-serif]">
                  {isLiveError
                    ? (locale === 'ar' ? 'تعذر تحميل الجامعات حالياً' : 'Could not load universities')
                    : publicT('public_no_matching_universities_found')}
                </h3>
                <p className="text-[11px] sm:text-xs text-[#5C707C] dark:text-[#9BB4C7] max-w-xs font-['Cairo',sans-serif]">
                  {isLiveError
                    ? (locale === 'ar' ? 'يرجى المحاولة مرة أخرى بعد لحظات.' : 'Please try again in a moment.')
                    : publicT('public_try_changing_the_filters_or_searching_for_another')}
                </p>
                {isLiveError ? (
                  <button
                    type="button"
                    onClick={() => setLiveRetryTick((v) => v + 1)}
                    className="mt-1.5 text-xs font-bold text-white bg-[#142B5F] hover:bg-[#0E7C86] px-4 py-1.5 rounded-xl transition-colors font-['Cairo',sans-serif] cursor-pointer"
                  >
                    {locale === 'ar' ? 'إعادة المحاولة' : 'Retry'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-1.5 text-xs font-bold text-white bg-[#142B5F] hover:bg-[#0E7C86] px-4 py-1.5 rounded-xl transition-colors font-['Cairo',sans-serif] cursor-pointer"
                  >
                    {publicT('public_clear_all_filters')}
                  </button>
                )}
              </div>
            )
          ) : (
            paginatedUniversities.map((univ) => {
              const isSaved = savedUniversities.includes(univ.id);
              const canOpenDetails = !isLiveApi || univ.hasFullDetails === true;
              return (
                <div
                  key={univ.id}
                  data-catalog-card-id={univ.id}
                  role={canOpenDetails ? 'button' : undefined}
                  tabIndex={canOpenDetails ? 0 : undefined}
                  onKeyDown={
                    canOpenDetails
                      ? function (event) {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault();
                            markCatalogCardOpened('universities', univ.id);
                            onSelectUniversity?.(univ);
                          }
                        }
                      : undefined
                  }
                  onClick={
                    canOpenDetails
                      ? () => {
                          markCatalogCardOpened('universities', univ.id);
                          onSelectUniversity?.(univ);
                        }
                      : undefined
                  }
                  className={`bg-white dark:bg-[#10264A] rounded-r-[4px] rounded-l-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 border-r-3 border-r-[#142B5F] dark:border-r-[#DFC276] hover:border-[#142B5F]/28 dark:hover:border-[#38C6D4]/75 shadow-[0_4px_16px_rgba(20,43,95,0.04)] hover:shadow-[0_8px_24px_rgba(20,43,95,0.08)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.28)] transition-all duration-150 p-2.5 sm:p-3 md:p-4 h-full relative overflow-hidden group flex flex-col justify-between gap-2 sm:gap-2.5 select-none mn-panel ${
                    canOpenDetails ? 'cursor-pointer active:scale-[0.985]' : ''
                  }`}
                >
                  {/* Top Row: Flag Emblem & Names + Save Action */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 sm:gap-2.5 text-start min-w-0 flex-1">
                      <div className="w-9.5 h-9.5 sm:w-10.5 sm:h-10.5 rounded-full p-0.5 bg-gradient-to-br from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#21A7B4] shadow-xs shrink-0 flex items-center justify-center mn-inverse ">
                        <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-[#10264A] border border-white/80 dark:border-white/15 flex items-center justify-center text-lg sm:text-xl shadow-inner mn-panel ">
                          <CountryFlagImage
                            countryName={univ.country}
                            flagEmoji={univ.countryFlag}
                            iso2Code={univ.countryIso2Code}
                            className="w-full h-full object-cover rounded-full"
                          />
                        </div>
                      </div>

                      <div className="flex flex-col items-start text-start min-w-0 flex-1">
                        <h3 className="text-[11.5px] sm:text-[12.5px] md:text-[14px] font-bold text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif] leading-snug line-clamp-2 break-words w-full">
                          {univ.name}
                        </h3>
                        <span
                          dir="ltr"
                          className="text-[10px] sm:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif] truncate w-full text-start"
                        >
                          {univ.nameEn}
                        </span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => toggleSave(e, univ)}
                      className="w-8 h-8 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-[#DDEFF2]/75 dark:hover:bg-[#152E56] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-2xs shrink-0 mn-panel "
                      title={publicT('public_save_to_favorites')}
                    >
                      <Heart
                        className={`w-4 h-4 ${isSaved ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#34BFC9] dark:text-[#34BFC9]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`}
                      />
                    </button>
                  </div>

                  {/* Bottom Row: Exact Oxford 2x2 Grid */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                    {/* 1. Ownership / Type */}
                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel ">
                      <Briefcase className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words">
                        {univ.ownership || univ.type || publicT('public_government')}
                      </span>
                    </div>

                    {/* 2. Location */}
                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel ">
                      <MapPin className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words">
                        {univ.country}
                        {univ.city ? publicT('public_city_suffix', { v0: univ.city }) : ''}
                      </span>
                    </div>

                    {/* 3. Foundation Year */}
                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel ">
                      <History className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words">
                        {univ.foundationYear
                          ? publicT('public_founded_year', { v0: univ.foundationYear })
                          : publicT('public_accredited_university')}
                      </span>
                    </div>

                    {/* 4. View Details Button (No-op for card-only universities; opens modal only for Oxford, Tsinghua, Peking) */}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!canOpenDetails) return;
                        markCatalogCardOpened('universities', univ.id);
                        onSelectUniversity?.(univ);
                      }}
                      className="min-w-0 overflow-hidden bg-[#142B5F] hover:bg-[#0E7C86] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] dark:hover:opacity-95 text-white dark:text-white border border-transparent dark:border-[#38C6D4]/35 rounded-lg px-2 py-1.5 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-2xs dark:shadow-[0_2px_10px_rgba(14,124,134,0.28)] mn-inverse "
                      data-mn-design="26ecd1db9e"
                    >
                      <span className="text-[10px] sm:text-[11px] font-extrabold text-center leading-tight text-white dark:text-white truncate">
                        {publicT('public_view_details')}
                      </span>
                      <ChevronLeft className="w-3.5 h-3.5 rotate-180 text-[#DFC276] dark:text-[#DFC276] shrink-0" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {(paginatedUniversities.length > 0 || effectiveTotalPages > 1) && (
          <PublicCardsPagination
            currentPage={effectivePage}
            totalPages={effectiveTotalPages}
            onPageChange={handlePageChange}
            dir={publicDir}
          />
        )}
      </div>
    </div>
  );
};

export function UniversitiesSearchPage(props: UniversitiesSearchPageProps) {
  return <UnifiedUniversitiesSearchPage {...props} />;
}
