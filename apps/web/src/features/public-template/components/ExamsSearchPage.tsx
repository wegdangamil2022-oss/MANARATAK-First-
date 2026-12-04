import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import { ApiClient } from '../../../api/client';
import { mapExam } from '../publicLiveDataSource';
import React, { useState, useMemo, useEffect, useRef } from 'react';
import { ChevronLeft, ChevronDown, Award, Search, X, ShieldCheck, Globe2, Sparkles, RotateCcw, BookOpenCheck, Heart } from 'lucide-react';
import { Exam, type FavoriteToggleMeta } from '../types';
import { ExamVectorLogo } from './FeaturedExams';
import {
  getCanonicalExamCardTitle,
  getCanonicalExamMeta,
  getCanonicalExamScoreLabel,
  getCanonicalExamSubtitle,
  getCanonicalExamValidityLabel,
} from './ExamBranding';
import { CatalogLoadingState } from './CatalogLoadingState';
import { PublicCardsPagination, PublicInlineFilterPanel, usePaginatedCatalog } from './DetailUi';
import { cleanFilterLabel, isCleanFilterOption, rankExamFame } from '../filterHygiene';
import {
  markCatalogCardOpened,
  readCatalogViewState,
  restoreCatalogScrollIfPending,
  writeCatalogViewState,
} from '../catalogViewStateCache';

interface ExamsSearchPageProps {
  exams?: Exam[];
  dataMode?:'api'|'prototype';
  locale?:'ar'|'en';
  onBack?: () => void;
  onSelectExam?: (exam: Exam) => void;
  initialQuery?: string;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
}

const CANONICAL_TEST_CATEGORIES = [
  'ENGLISH_LANGUAGE',
  'GENERAL_UNDERGRADUATE_ADMISSION',
  'GRADUATE_ADMISSION',
  'NATIONAL_INTERNATIONAL_ADMISSION',
  'NON_ENGLISH_LANGUAGE',
  'SPECIALIZED_ADMISSION',
  'PROFESSIONAL_LICENSING_CERTIFICATION',
] as const;

const CATEGORY_LABELS: Record<string, string> = {
  ENGLISH_LANGUAGE: 'اللغة الإنجليزية',
  NON_ENGLISH_LANGUAGE: 'لغات أخرى',
  GENERAL_UNDERGRADUATE_ADMISSION: 'قبول البكالوريوس',
  GRADUATE_ADMISSION: 'الدراسات العليا',
  NATIONAL_INTERNATIONAL_ADMISSION: 'قبول وطني ودولي',
  SPECIALIZED_ADMISSION: 'قبول تخصصي',
  PROFESSIONAL_LICENSING_CERTIFICATION: 'ترخيص وشهادات مهنية',
};

const EXAM_TYPE_LABELS: Record<string, string> = {
  ENGLISH_LANGUAGE: 'اختبار اللغة الإنجليزية',
  NON_ENGLISH_LANGUAGE: 'اختبار لغات أخرى',
  GENERAL_UNDERGRADUATE_ADMISSION: 'اختبار قبول بكالوريوس',
  GRADUATE_ADMISSION: 'اختبار دراسات عليا',
  NATIONAL_INTERNATIONAL_ADMISSION: 'اختبار قبول دولي',
  SPECIALIZED_ADMISSION: 'اختبار قبول تخصصي',
  PROFESSIONAL_LICENSING_CERTIFICATION: 'اختبار ترخيص مهني',
  'لغة إنجليزية': 'اختبار اللغة الإنجليزية',
  'اللغة الإنجليزية': 'اختبار اللغة الإنجليزية',
  'لغة صينية': 'اختبار اللغة الصينية',
  'اللغة الصينية': 'اختبار اللغة الصينية',
};

const DEFAULT_EXAM_COUNTRIES = [
  'المملكة المتحدة',
  'الولايات المتحدة',
  'كندا',
  'أستراليا',
  'السعودية',
  'تركيا',
  'ألمانيا',
  'فرنسا',
  'إيطاليا',
  'إسبانيا',
  'الصين',
  'اليابان',
  'كوريا الجنوبية',
  'الهند',
  'باكستان',
  'ماليزيا',
  'سنغافورة',
  'روسيا',
  'هولندا',
  'سويسرا',
  'النمسا',
  'البرتغال',
  'أيرلندا',
  'نيوزيلندا',
  'البرازيل',
  'المكسيك',
  'إندونيسيا',
];

function extractExamCountries(exam: Exam): string[] {
  const result = new Set<string>();

  const meta = getCanonicalExamMeta(exam);
  meta?.countriesAr?.forEach((c) => result.add(c));

  exam.relatedCountries?.forEach((country) => {
    if (country.name?.trim()) result.add(country.name.trim());
  });

  const id = (exam.id || exam.testCode || '').toLowerCase();
  const text = [exam.name, exam.nameEn, exam.description, ...(exam.tags || [])].join(' ');

  if (id.includes('ielts')) {
    ['المملكة المتحدة', 'الولايات المتحدة', 'كندا', 'أستراليا', 'الصين', 'ألمانيا', 'ماليزيا', 'تركيا'].forEach((c) =>
      result.add(c),
    );
  }
  if (id.includes('toefl')) {
    ['الولايات المتحدة', 'كندا', 'المملكة المتحدة', 'أستراليا', 'ألمانيا'].forEach((c) => result.add(c));
  }
  if (id.includes('sat') || id.includes('gre') || id.includes('gmat') || id.includes('usmle') || id.includes('mcat')) {
    ['الولايات المتحدة', 'كندا', 'المملكة المتحدة'].forEach((c) => result.add(c));
  }
  if (id.includes('hsk') || id.includes('csca')) {
    result.add('الصين');
  }

  if (text.includes('أمريكا') || text.includes('الولايات المتحدة')) result.add('الولايات المتحدة');
  if (text.includes('بريطانيا') || text.includes('المملكة المتحدة')) result.add('المملكة المتحدة');
  if (text.includes('كندا')) result.add('كندا');
  if (text.includes('أستراليا')) result.add('أستراليا');
  if (text.includes('الصين')) result.add('الصين');
  if (text.includes('ألمانيا')) result.add('ألمانيا');
  if (text.includes('فرنسا')) result.add('فرنسا');
  if (text.includes('إسبانيا')) result.add('إسبانيا');
  if (text.includes('إيطاليا')) result.add('إيطاليا');
  if (text.includes('اليابان')) result.add('اليابان');
  if (text.includes('كوريا')) result.add('كوريا الجنوبية');
  if (text.includes('روسيا')) result.add('روسيا');
  if (text.includes('هولندا')) result.add('هولندا');
  if (text.includes('البرتغال')) result.add('البرتغال');
  if (text.includes('ماليزيا')) result.add('ماليزيا');
  if (text.includes('تركيا')) result.add('تركيا');

  return Array.from(result);
}

interface ExamsCatalogCacheEntry {
  items: Exam[];
  total: number;
  ts: number;
}

const EXAMS_CATALOG_CACHE_TTL_MS = 10 * 60 * 1000;
const EXAMS_SESSION_CACHE_PREFIX = 'mn_exams_catalog_v1:';
const examsCatalogCache = new Map<string, ExamsCatalogCacheEntry>();

function readExamsCatalogCache(key: string): ExamsCatalogCacheEntry | undefined {
  const mem = examsCatalogCache.get(key);
  if (mem) {
    if (Date.now() - mem.ts <= EXAMS_CATALOG_CACHE_TTL_MS) return mem;
    examsCatalogCache.delete(key);
  }
  if (typeof window === 'undefined' || !window.sessionStorage) return undefined;
  try {
    const raw = window.sessionStorage.getItem(`${EXAMS_SESSION_CACHE_PREFIX}${key}`);
    if (!raw) return undefined;
    const parsed = JSON.parse(raw) as ExamsCatalogCacheEntry;
    if (
      !parsed ||
      !Array.isArray(parsed.items) ||
      typeof parsed.total !== 'number' ||
      typeof parsed.ts !== 'number' ||
      Date.now() - parsed.ts > EXAMS_CATALOG_CACHE_TTL_MS
    ) {
      window.sessionStorage.removeItem(`${EXAMS_SESSION_CACHE_PREFIX}${key}`);
      return undefined;
    }
    examsCatalogCache.set(key, parsed);
    return parsed;
  } catch {
    return undefined;
  }
}

function writeExamsCatalogCache(key: string, items: Exam[], total: number): void {
  const entry: ExamsCatalogCacheEntry = { items, total, ts: Date.now() };
  examsCatalogCache.set(key, entry);
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(`${EXAMS_SESSION_CACHE_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota or private mode restrictions.
  }
}

export const ExamsSearchPage: React.FC<ExamsSearchPageProps> = ({
  exams: initialExams = [], dataMode='prototype',locale='ar',
  onBack,
  onSelectExam,
  initialQuery = '',
  favoriteIds = [],
  onToggleFavorite,
}) => {
  const { t: publicT, dir: publicDir } = usePublicTemplateTranslation();

  const [searchQuery, setSearchQuery] = useState(initialQuery);
  const [selectedCategory, setSelectedCategory] = useState('الكل');
  const [selectedCountry, setSelectedCountry] = useState('الكل');
  const [activeFilterModal, setActiveFilterModal] = useState<'exam' | 'category' | 'country' | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const initialCacheKey = `${locale}|${initialQuery.trim()}|الكل`;
  const initialCached = dataMode === 'api' ? readExamsCatalogCache(initialCacheKey) : undefined;
  const [remote, setRemote] = useState<Exam[]>(() => initialCached?.items ?? []);
  const [serverTotal, setServerTotal] = useState<number | null>(() => initialCached?.total ?? null);
  const [reloadTick, setReloadTick] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(() => dataMode === 'api' && !initialCached);
  const exams = dataMode === 'api' ? remote : initialExams;
  useEffect(() => {
    if (dataMode !== 'api') return;
    const trimmedQuery = searchQuery.trim();
    const cacheKey = `${locale}|${trimmedQuery}|${selectedCategory}`;
    const cached = reloadTick === 0 ? readExamsCatalogCache(cacheKey) : undefined;
    if (cached) {
      setRemote(cached.items);
      setServerTotal(cached.total);
      setError('');
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    setError('');
    const debounceMs = trimmedQuery ? 150 : 0;
    const timer = setTimeout(() => {
      const baseParams = {
        locale,
        pageSize: 250,
        summary: true,
        searchQuery: trimmedQuery || undefined,
        testCategory: selectedCategory === 'الكل' ? undefined : selectedCategory,
      };
      ApiClient.getInternationalTests({ ...baseParams, page: 1 })
        .then(async (first) => {
          if (!active) return;
          const totalCount = typeof first.total === 'number' ? first.total : first.data.length;
          const firstMapped = first.data.map(mapExam);
          setRemote(firstMapped);
          setServerTotal(totalCount);
          setLoading(false);

          const effectivePageSize = first.data.length || 250;
          if (totalCount <= first.data.length) {
            writeExamsCatalogCache(cacheKey, firstMapped, totalCount);
            return;
          }

          const totalPagesNeeded = Math.min(6, Math.ceil(totalCount / effectivePageSize));
          if (totalPagesNeeded > 1) {
            const pageNumbers = Array.from({ length: totalPagesNeeded - 1 }, (_, idx) => idx + 2);
            const settled = await Promise.allSettled(
              pageNumbers.map((page) => ApiClient.getInternationalTests({ ...baseParams, page })),
            );
            if (!active) return;
            const accumulated = [...first.data];
            const seenIds = new Set(accumulated.map((item) => item.id));
            for (const res of settled) {
              if (res.status === 'fulfilled') {
                for (const item of res.value.data) {
                  if (!seenIds.has(item.id)) {
                    seenIds.add(item.id);
                    accumulated.push(item);
                  }
                }
              }
            }
            const allMapped = accumulated.map(mapExam);
            setRemote(allMapped);
            writeExamsCatalogCache(cacheKey, allMapped, totalCount);
          }
        })
        .catch((err) => {
          if (active) {
            setError(err instanceof Error ? err.message : 'Failed to load exams');
            setLoading(false);
          }
        });
    }, debounceMs);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [dataMode, locale, reloadTick, searchQuery, selectedCategory]);
  // Derive categories ordered by global student demand (hide 0-row categories once catalog loads)
  const categories = useMemo(() => {
    const cats = new Set<string>();
    exams.forEach((exam) => {
      if (exam.category) cats.add(exam.category);
    });
    const canonical =
      cats.size > 0
        ? CANONICAL_TEST_CATEGORIES.filter((category) => cats.has(category))
        : CANONICAL_TEST_CATEGORIES.slice(0, 5);
    const additional = Array.from(cats).filter(
      (category) =>
        !CANONICAL_TEST_CATEGORIES.includes(category as (typeof CANONICAL_TEST_CATEGORIES)[number]) &&
        isCleanFilterOption(category, 44),
    );
    return ['الكل', ...canonical, ...additional];
  }, [exams]);

  // Derive clean countries (zero garbage/numeric/URL values)
  const countries = useMemo(() => {
    const set = new Set<string>(DEFAULT_EXAM_COUNTRIES);
    exams.forEach((exam) => {
      extractExamCountries(exam).forEach((country) => {
        const cleaned = cleanFilterLabel(country);
        if (isCleanFilterOption(cleaned, 44)) set.add(cleaned);
      });
    });
    return ['الكل', ...Array.from(set)];
  }, [exams]);

  // Fame-ordered exam picker options (IELTS -> TOEFL iBT -> Duolingo -> SAT -> GRE -> GMAT...)
  const famousExamFilterOptions = useMemo(() => {
    const sorted = [...exams].sort((a, b) => {
      const aRank = rankExamFame(a.slug || a.id, getCanonicalExamCardTitle(a));
      const bRank = rankExamFame(b.slug || b.id, getCanonicalExamCardTitle(b));
      return aRank - bRank || getCanonicalExamCardTitle(a).localeCompare(getCanonicalExamCardTitle(b));
    });
    const seen = new Set<string>();
    const options: Array<{ value: string; label: string }> = [{ value: 'الكل', label: 'جميع الاختبارات' }];
    for (const exam of sorted) {
      const title = cleanFilterLabel(getCanonicalExamCardTitle(exam));
      if (!isCleanFilterOption(title, 48)) continue;
      const dedupeKey = title.toLowerCase();
      if (seen.has(dedupeKey)) continue;
      seen.add(dedupeKey);
      options.push({ value: exam.id, label: title });
    }
    return options;
  }, [exams]);

  const filteredExams = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const baseList = exams.filter((exam) => {
      const examCountries = extractExamCountries(exam);
      const matchesCountry = selectedCountry === 'الكل' || examCountries.includes(selectedCountry);
      if (dataMode === 'api') return matchesCountry;

      const searchable = [
        exam.name,
        exam.nameEn,
        getCanonicalExamCardTitle(exam),
        exam.description,
        exam.providerName || '',
        exam.testCode || '',
        exam.scoreRange || '',
        exam.language || '',
        ...examCountries,
        ...exam.tags,
      ]
        .join(' ')
        .toLowerCase();
      const matchesQuery = !q || searchable.includes(q);
      const matchesCategory = selectedCategory === 'الكل' || exam.category === selectedCategory;
      return matchesQuery && matchesCategory && matchesCountry;
    });

    return [...baseList].sort((a, b) => {
      const aRank = rankExamFame(a.slug || a.id, getCanonicalExamCardTitle(a));
      const bRank = rankExamFame(b.slug || b.id, getCanonicalExamCardTitle(b));
      return aRank - bRank || getCanonicalExamCardTitle(a).localeCompare(getCanonicalExamCardTitle(b));
    });
  }, [exams, searchQuery, selectedCategory, selectedCountry, dataMode]);

  const savedExamView = useMemo(
    () =>
      readCatalogViewState<{
        searchQuery?: string;
        selectedCategory?: string;
        selectedCountry?: string;
      }>('exams'),
    [],
  );
  const {
    currentPage,
    setCurrentPage,
    totalPages,
    pageItems: paginatedExams,
  } = usePaginatedCatalog(
    filteredExams,
    `${searchQuery}|${selectedCategory}|${selectedCountry}`,
    20,
    null,
    savedExamView?.page ?? 1,
  );

  useEffect(() => {
    const prev = readCatalogViewState('exams');
    writeCatalogViewState('exams', {
      filters: { searchQuery, selectedCategory, selectedCountry },
      page: currentPage,
      scrollY: prev?.scrollY ?? 0,
      lastCardId: prev?.lastCardId,
      shouldRestoreScroll: prev?.shouldRestoreScroll,
    });
  }, [searchQuery, selectedCategory, selectedCountry, currentPage]);

  useEffect(() => {
    if (paginatedExams.length > 0) {
      restoreCatalogScrollIfPending('exams');
    }
  }, [paginatedExams.length, currentPage]);

  const activeFiltersCount =
    (selectedCategory !== 'الكل' ? 1 : 0) +
    (selectedCountry !== 'الكل' ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedCategory('الكل');
    setSelectedCountry('الكل');
  };

  return (
    <div
      className="min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] text-[#203442] dark:text-[#EDF5F5] pb-24 font-['Cairo',sans-serif] select-none mn-panel dark:[--mn-border:rgba(126,174,229,0.28)]"
      dir={locale==='en'?'ltr':'rtl'}
    >
      {/* ========================================================================= */}
      {/* HERO SECTION - COMPACT MANARATAK DESIGN (MATCHING SCHOLARSHIPS & MAJORS)  */}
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

        {/* Background Decorative Gold Waves, Dot Grid & Architectural Silhouettes */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <div className="absolute top-3 left-5 grid grid-cols-5 gap-1.5 opacity-20">
            {Array.from({ length: 20 }).map((_, i) => (
              <div key={i} className="w-1 h-1 rounded-full bg-[#DFC276]" />
            ))}
          </div>

          <div className="absolute -top-12 -left-12 w-56 h-56 rounded-full border border-[#DFC276]/20 pointer-events-none" />
          <div className="absolute -top-6 -left-6 w-72 h-72 rounded-full border border-[#34BFC9]/15 pointer-events-none" />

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
            className="absolute bottom-0 inset-x-0 w-full h-10 opacity-25"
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

        {/* Content */}
        <div className="max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto text-center relative z-10 space-y-1.5 sm:space-y-2 md:space-y-3 pt-0.5 md:pt-2">
          <div className="flex justify-center">
            <Sparkles className="h-4.5 w-4.5 sm:h-5 sm:w-5 md:h-6 md:w-6 text-[#DFC276] drop-shadow-[0_0_8px_rgba(223,194,118,0.75)]" aria-hidden="true" />
          </div>

          <div className="space-y-0.5 md:space-y-1">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white font-['Cairo',sans-serif] tracking-tight leading-tight">
              {publicT('public_exam_directory')}{' '}
              <span className="text-[#DFC276]">{publicT('public_international')}</span>
            </h1>

            <div className="flex justify-center pt-0.5 pb-0.5 md:pt-1.5">
              <div className="w-10 md:w-14 h-0.5 bg-gradient-to-r from-[#C6A44E] via-[#DFC276] to-[#DFC276] rounded-full" />
            </div>

            <p className="text-[12px] sm:text-[13.5px] md:text-[15px] text-[#DDEFF2] font-medium font-['Cairo',sans-serif] leading-relaxed max-w-md md:max-w-2xl mx-auto px-2 line-clamp-2">
              {publicT('public_your_trusted_gateway_to_international_admission_prepare_for')}
            </p>
          </div>

          {/* Integrated Clean Search Bar in Hero */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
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
                placeholder={publicT('public_search_for_an_exam_e_g_ielts_toefl')}
                className="flex-1 min-w-0 py-[4.5px] sm:py-1.5 px-1 bg-transparent text-[#203442] dark:text-[#EDF5F5] text-[11.5px] md:text-[13px] font-semibold placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] placeholder:text-[11px] md:placeholder:text-[12.5px] placeholder:font-medium placeholder:font-['Cairo',sans-serif] focus:outline-none focus-visible:!outline-none text-start font-['Cairo',sans-serif]"
                data-mn-design="cd18739893"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="p-1 text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white cursor-pointer shrink-0"
                  title="مسح البحث"
                  aria-label="مسح البحث"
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

        {/* Reset Filter Button if active */}
        {activeFiltersCount > 0 && (
          <div className="flex justify-center mt-1.5 md:mt-2.5 relative z-10">
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-[10px] md:text-xs font-bold text-[#142B5F] dark:text-[#DFC276] bg-white/95 dark:bg-[#10264A]/95 border border-[#142B5F]/15 dark:border-[#DFC276]/30 px-2.5 md:px-3.5 py-0.5 md:py-1 rounded-full shadow-xs transition-colors flex items-center gap-1 cursor-pointer font-['Cairo',sans-serif] mn-panel"
            >
              <RotateCcw className="w-3 h-3 text-[#0E7C86] dark:text-[#34BFC9]" />
              <span>إعادة تعيين الفلاتر ({activeFiltersCount})</span>
            </button>
          </div>
        )}

        {/* ========================================================================= */}
        {/* 3 BALANCED FILTER TILES INSIDE HERO (Exam by Fame + Category + Country)   */}
        {/* ========================================================================= */}
        <div className="max-w-md md:max-w-2xl mx-auto mt-2 sm:mt-2.5 md:mt-3.5 relative z-20 pb-0 md:pb-1">
          <div className="grid grid-cols-3 gap-1.5 sm:gap-2.5 md:gap-3">
            {/* Tile 1: اختر الاختبار (مرتبة حسب الشهرة) */}
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveFilterModal((prev) => (prev === 'exam' ? null : 'exam'));
                }
              }}
              onClick={() => setActiveFilterModal((prev) => (prev === 'exam' ? null : 'exam'))}
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterModal === 'exam'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif]`}
              title="اختر الاختبار حسب الشهرة"
            >
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10px] sm:text-xs md:text-[13px] leading-tight font-['Cairo',sans-serif] w-full">
                <BookOpenCheck className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">الاختبارات</span>
              </div>
              <ChevronDown className={`w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${activeFilterModal === 'exam' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </div>

            {/* Tile 2: تصنيف الاختبار */}
            <div
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setActiveFilterModal((prev) => (prev === 'category' ? null : 'category'));
                }
              }}
              onClick={() => setActiveFilterModal((prev) => (prev === 'category' ? null : 'category'))}
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                activeFilterModal === 'category'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : selectedCategory !== 'الكل'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif]`}
              title="اختر تصنيف الاختبار"
            >
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10px] sm:text-xs md:text-[13px] leading-tight font-['Cairo',sans-serif] w-full">
                <Award className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">
                  {selectedCategory === 'الكل' ? 'التصنيف' : (CATEGORY_LABELS[selectedCategory] ?? selectedCategory)}
                </span>
              </div>
              <ChevronDown className={`w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${activeFilterModal === 'category' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </div>

            {/* Tile 3: الفلتر حسب الدولة */}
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
              title="اختر الدولة"
            >
              <div className="min-w-0 flex items-center justify-center gap-1 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10px] sm:text-xs md:text-[13px] leading-tight font-['Cairo',sans-serif] w-full">
                <Globe2 className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">
                  {selectedCountry === 'الكل' ? 'الدولة' : selectedCountry}
                </span>
              </div>
              <ChevronDown className={`w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${activeFilterModal === 'country' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </div>
          </div>
        </div>
      </div>

      {/* Gold Divider Ribbon Line */}
      <div className="w-full h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45 dark:from-[#C6A44E]/30 dark:via-[#DFC276]/65 dark:to-[#DFC276]/30 mb-3 md:mb-5" />

      {/* Inline Attached Filter Panels */}
      <PublicInlineFilterPanel
        isOpen={activeFilterModal === 'exam'}
        title="اختر الاختبار (الأشهر عالمياً أولاً)"
        icon={BookOpenCheck}
        dir={publicDir}
        selectedValue="الكل"
        onSelect={(val) => {
          if (val === 'الكل') {
            setSearchQuery('');
            return;
          }
          const picked = exams.find((item) => item.id === val);
          if (picked && onSelectExam) {
            onSelectExam(picked);
          } else if (picked) {
            setSearchQuery(getCanonicalExamCardTitle(picked));
          }
        }}
        onClose={() => setActiveFilterModal(null)}
        options={famousExamFilterOptions}
      />

      <PublicInlineFilterPanel
        isOpen={activeFilterModal === 'category'}
        title="اختر تصنيف الاختبار"
        icon={Award}
        dir={publicDir}
        selectedValue={selectedCategory}
        onSelect={(val) => setSelectedCategory(val)}
        onClose={() => setActiveFilterModal(null)}
        options={categories.map((cat) => ({
          value: cat,
          label: cat === 'الكل' ? 'جميع التصنيفات' : (CATEGORY_LABELS[cat] ?? cat),
        }))}
      />

      <PublicInlineFilterPanel
        isOpen={activeFilterModal === 'country'}
        title="اختر الدولة"
        icon={Globe2}
        dir={publicDir}
        selectedValue={selectedCountry}
        onSelect={(val) => setSelectedCountry(val)}
        onClose={() => setActiveFilterModal(null)}
        options={countries.map((country) => ({
          value: country,
          label: country === 'الكل' ? 'جميع الدول' : country,
        }))}
      />

      {/* ========================================================================= */}
      {/* EXAMS DIRECTORY RESULTS GRID                                              */}
      {/* ========================================================================= */}
      <div ref={resultsRef} className="max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1 sm:px-2 md:px-4 pt-1 space-y-3 md:space-y-4 font-['Cairo',sans-serif]">
        {/* Results Counter Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[11.5px] sm:text-[13px] md:text-sm">
            <Award className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#0E7C86] dark:text-[#34BFC9]" />
            <span>
              عرض{' '}
              {dataMode === 'api' && selectedCountry === 'الكل' && serverTotal !== null
                ? serverTotal
                : filteredExams.length}{' '}
              اختبار دولي معتمد
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {selectedCategory !== 'الكل' && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0E7C86] dark:text-[#34BFC9] bg-[#DDEFF2]/80 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/20 dark:border-[#34BFC9]/30 px-2.5 py-0.5 rounded-full">
                التصنيف: {CATEGORY_LABELS[selectedCategory] ?? selectedCategory}
              </span>
            )}
            {selectedCountry !== 'الكل' && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#0E7C86] dark:text-[#34BFC9] bg-[#DDEFF2]/80 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/20 dark:border-[#34BFC9]/30 px-2.5 py-0.5 rounded-full">
                الدولة: {selectedCountry}
              </span>
            )}
          </div>
        </div>

        {loading && paginatedExams.length === 0 ? (
          <CatalogLoadingState
            label={locale === 'en' ? 'Loading international exams...' : 'جارٍ تحميل الاختبارات الدولية...'}
            count={6}
          />
        ) : error && paginatedExams.length === 0 ? (
          <div className="bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 rounded-2xl p-6 text-center space-y-2 mn-panel">
            <p role="alert" className="text-xs font-bold text-[#142B5F] dark:text-[#EDF5F5]">
              {locale === 'en' ? 'Could not load exams right now.' : 'تعذر تحميل الاختبارات حالياً.'}
            </p>
            <button
              type="button"
              onClick={() => setReloadTick((n) => n + 1)}
              className="px-4 py-1.5 rounded-xl bg-[#142B5F] hover:bg-[#0E7C86] text-white text-xs font-bold cursor-pointer"
            >
              {locale === 'en' ? 'Retry' : 'إعادة المحاولة'}
            </button>
          </div>
        ) : (
        <div className="flex flex-col gap-2.5 sm:gap-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 items-stretch w-full pb-2">
          {paginatedExams.map((exam) => {
            const isFav = favoriteIds.includes(exam.id);
            const cardEnglishTitle = getCanonicalExamCardTitle(exam);
            const cardSubtitle = getCanonicalExamSubtitle(exam);
            const cardMeta = getCanonicalExamMeta(exam);
            const cardTypeLabel =
              cardMeta?.languageLabelAr ??
              EXAM_TYPE_LABELS[exam.category] ??
              CATEGORY_LABELS[exam.category] ??
              exam.category;
            const cardScoreLabel = getCanonicalExamScoreLabel(exam);
            const cardValidityLabel = getCanonicalExamValidityLabel(exam);
            return (
              <div
                key={exam.id}
                data-catalog-card-id={exam.id}
                role="button"
                tabIndex={0}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault();
                    markCatalogCardOpened('exams', exam.id);
                    onSelectExam?.(exam);
                  }
                }}
                onClick={() => {
                  markCatalogCardOpened('exams', exam.id);
                  onSelectExam?.(exam);
                }}
                className="bg-white dark:bg-[#10264A] rounded-r-[4px] rounded-l-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 border-r-3 border-r-[#142B5F] dark:border-r-[#DFC276] hover:border-[#142B5F]/28 dark:hover:border-[#38C6D4]/75 shadow-[0_4px_16px_rgba(20,43,95,0.04)] hover:shadow-[0_8px_24px_rgba(20,43,95,0.08)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.28)] transition-all duration-150 active:scale-[0.985] p-2.5 sm:p-3 md:p-4 relative overflow-hidden group cursor-pointer flex flex-col justify-between gap-2 sm:gap-2.5 h-full select-none mn-panel"
              >
                {/* Top Row: Natural Circular Exam Logo + Famous English Test Name | Favorite Button */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 sm:gap-2.5 text-start min-w-0 flex-1">
                    {/* Natural Circular Exam Logo (Untinted) */}
                    <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden border border-[#142B5F]/18 dark:border-white/15 shadow-2xs shrink-0 flex items-center justify-center bg-white">
                      <ExamVectorLogo name={`${cardEnglishTitle} ${exam.slug || ''} ${exam.abbreviation || ''}`} className="w-full h-full object-cover" />
                    </div>

                    <div className="flex flex-col items-start text-start min-w-0 flex-1">
                      <h3
                        dir="ltr"
                        className="text-[12.5px] sm:text-[13.5px] md:text-[14px] font-extrabold text-[#142B5F] dark:text-[#EDF5F5] group-hover:text-[#0E7C86] dark:group-hover:text-[#DFC276] transition-colors font-['Cairo',sans-serif] leading-snug truncate w-full text-right"
                      >
                        {cardEnglishTitle}
                      </h3>
                      <span
                        dir="ltr"
                        className="text-[9.5px] sm:text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif] truncate w-full text-right"
                      >
                        {cardSubtitle}
                      </span>
                    </div>
                  </div>

                  {/* Favorite Button */}
                  {onToggleFavorite && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleFavorite(exam.id, {
                          title: exam.name,
                          subtitle: exam.nameEn || exam.category,
                          meta: exam.category,
                          slug: exam.slug || exam.id,
                        });
                      }}
                      className="w-8 h-8 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-[#DDEFF2]/70 dark:hover:bg-[#152E56] border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-2xs shrink-0 mn-panel"
                      title={publicT('public_add_to_favorites')}
                    >
                      <Heart
                        className={`w-4 h-4 ${isFav ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#38C6D4] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`}
                      />
                    </button>
                  )}
                </div>

                {/* Bottom Row: 4 Boxes in 2x2 Grid (Exam Type • Score Scale • Validity • CTA View Details) */}
                <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                  {/* Box 1 (Highest Priority): نوع الاختبار */}
                  <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel">
                    <BookOpenCheck className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                    <span className="min-w-0 leading-tight line-clamp-2 break-words">{cardTypeLabel}</span>
                  </div>

                  {/* Box 2: درجة الاختبار / المقياس */}
                  <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel">
                    <Award className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                    <span className="min-w-0 leading-tight line-clamp-2 break-words">{cardScoreLabel}</span>
                  </div>

                  {/* Box 3: صلاحية الشهادة */}
                  <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                    <span className="min-w-0 leading-tight line-clamp-2 break-words">{cardValidityLabel}</span>
                  </div>

                  {/* Box 4: عرض التفاصيل */}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectExam?.(exam);
                    }}
                    className="min-w-0 overflow-hidden bg-[#142B5F] hover:bg-[#0E7C86] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] dark:hover:opacity-95 text-white dark:text-white border border-transparent dark:border-[#38C6D4]/35 rounded-lg px-2 py-1.5 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-2xs dark:shadow-[0_2px_10px_rgba(14,124,134,0.28)] mn-inverse"
                  >
                    <span className="text-[10px] sm:text-[11px] font-bold text-center leading-tight text-white dark:text-white truncate">
                      {publicT('public_view_details')}
                    </span>
                    <ChevronLeft className="w-3.5 h-3.5 rotate-180 text-[#DFC276] dark:text-[#DFC276] shrink-0" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        )}

        {!loading && filteredExams.length > 0 && totalPages > 1 && (
          <PublicCardsPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={(nextPage) => {
              setCurrentPage(nextPage);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            dir={locale === 'en' ? 'ltr' : 'rtl'}
          />
        )}
        {!loading && !error && filteredExams.length === 0 && (
          <div className="bg-white dark:bg-[#10264A] border border-dashed border-[#142B5F]/18 dark:border-white/14 rounded-2xl p-6 text-center text-xs font-bold text-[#5C707C] dark:text-[#9BB4C7] mn-panel">{publicT('public_no_exams_match_this_search')}</div>
        )}
      </div>

    </div>
  );
};

