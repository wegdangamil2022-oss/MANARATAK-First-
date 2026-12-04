import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight, BookOpen, BriefcaseBusiness, Building2, ChevronLeft, FileText, GraduationCap,
  Landmark, Loader2, Search, Sparkles, Stethoscope, Wrench, X,
} from 'lucide-react';
import { ApiClient, type PublicGlobalSearchItem, type PublicGlobalSearchKind } from '../../../api/client';
import type {
  CategoryType, Exam, FavoriteKey, FavoriteKind, FavoriteToggleMeta, ImportedCourse, Major, PublicArticle, Scholarship,
  Service, University, CountryDestination, StudentToolPreview, CareerOpportunityPreview,
} from '../types';
import {
  buildGlobalSearchDocuments, rankGlobalSearchDocuments, type GlobalResultKind,
  type GlobalSearchTarget, type RankedGlobalSearchResult,
} from '../globalSearchIndex';
import { FavoriteButton } from './FavoriteButton';
import { PublicCardsPagination } from './DetailUi';

interface GlobalSearchPageProps {
  query: string;
  onQueryChange?: (nextQuery: string) => void;
  searchMode: 'api' | 'prototype';
  locale?: 'ar' | 'en';
  scholarships: Scholarship[];
  universities: University[];
  majors: Major[];
  countries: CountryDestination[];
  importedCourses: ImportedCourse[];
  exams: Exam[];
  articles: PublicArticle[];
  services: Service[];
  tools: StudentToolPreview[];
  careers: CareerOpportunityPreview[];
  onBack: () => void;
  onOpenSmartSearch: () => void;
  onOpenScholarship: (item: Scholarship, target?: GlobalSearchTarget) => void;
  onOpenUniversity: (item: University, target?: GlobalSearchTarget) => void;
  onOpenMajor: (item: Major, target?: GlobalSearchTarget) => void;
  onOpenExam: (item: Exam, target?: GlobalSearchTarget) => void;
  onOpenCourse: (item: ImportedCourse, target?: GlobalSearchTarget) => void;
  onOpenArticle: (item: PublicArticle, target?: GlobalSearchTarget) => void;
  onOpenService: (item: Service, target?: GlobalSearchTarget) => void;
  onOpenCountry: (countryId: string, target?: GlobalSearchTarget) => void;
  onOpenScholarshipBySlug?: (slug: string) => void;
  onOpenUniversityBySlug?: (slug: string) => void;
  onOpenMajorBySlug?: (slug: string) => void;
  onOpenCourseBySlug?: (slug: string) => void;
  onOpenExamBySlug?: (slug: string) => void;
  onNavigateCategory: (category: CategoryType, targetId?: string, target?: GlobalSearchTarget) => void;
  favoriteKeys?: FavoriteKey[];
  isFavoriteCheck?: (kind: FavoriteKind, id: string) => boolean;
  onToggleFavorite?: (kind: FavoriteKind, id: string, meta?: FavoriteToggleMeta) => void;
}

const CATEGORY_META: Record<GlobalResultKind, { label: string; icon: React.ReactNode }> = {
  scholarships: { label: "public_scholarships", icon: <GraduationCap className="h-4 w-4" /> },
  universities: { label: "public_universities_2", icon: <Building2 className="h-4 w-4" /> },
  majors: { label: "public_majors", icon: <BookOpen className="h-4 w-4" /> },
  countries: { label: "public_countries", icon: <Landmark className="h-4 w-4" /> },
  courses: { label: "public_courses", icon: <BookOpen className="h-4 w-4" /> },
  exams: { label: "public_exams", icon: <FileText className="h-4 w-4" /> },
  articles: { label: "public_content", icon: <FileText className="h-4 w-4" /> },
  services: { label: "public_services_2", icon: <Stethoscope className="h-4 w-4" /> },
  tools: { label: "public_tools_2", icon: <Wrench className="h-4 w-4" /> },
  jobs: { label: "public_jobs_and_internships", icon: <BriefcaseBusiness className="h-4 w-4" /> },
};

const favoriteKindForResult = (kind: GlobalResultKind): FavoriteKind => {
  if (kind === 'scholarships') return 'scholarship';
  if (kind === 'universities') return 'university';
  if (kind === 'majors') return 'major';
  if (kind === 'countries') return 'country';
  if (kind === 'courses') return 'course';
  if (kind === 'exams') return 'exam';
  if (kind === 'articles') return 'article';
  if (kind === 'services') return 'service';
  if (kind === 'tools') return 'tool';
  return 'career';
};

const kindToCategory = (kind: GlobalResultKind): CategoryType => kind === 'exams' ? 'exams' : kind === 'jobs' ? 'jobs' : kind as CategoryType;

export const GlobalSearchPage: React.FC<GlobalSearchPageProps> = ({
  query, onQueryChange, searchMode, locale = 'ar', scholarships, universities, majors, countries, importedCourses,
  exams, articles, services, tools, careers, onBack, onOpenSmartSearch, onOpenScholarship,
  onOpenUniversity, onOpenMajor, onOpenExam, onOpenCourse, onOpenArticle, onOpenService,
  onOpenCountry, onOpenScholarshipBySlug, onOpenUniversityBySlug, onOpenMajorBySlug, onOpenCourseBySlug, onOpenExamBySlug,
  onNavigateCategory, favoriteKeys = [], isFavoriteCheck, onToggleFavorite,
}) => {
  const { t: publicT } = usePublicTemplateTranslation();
  const [draftQuery, setDraftQuery] = useState(query);
  useEffect(() => {
    setDraftQuery(query);
  }, [query]);
  const activeQuery = (onQueryChange ? query : draftQuery).trim();
  const QUICK_SUGGESTIONS = locale === 'en'
    ? ['China', 'Oxford', 'Engineering', 'IELTS', 'Python', 'Scholarship']
    : ['الصين', 'أكسفورد', 'هندسة', 'IELTS', 'Python', 'منحة'];

  const PAGE_SIZE = 20;
  const generation = useRef(0);
  const abort = useRef<AbortController | null>(null);
  const resultsTopRef = useRef<HTMLDivElement | null>(null);
  const [selectedKind, setSelectedKind] = useState<'all' | GlobalResultKind>('all');
  const [currentPage, setCurrentPage] = useState(1);
  const [serverItems, setServerItems] = useState<PublicGlobalSearchItem[]>([]);
  const [serverTotal, setServerTotal] = useState(0);
  const [serverAllTotal, setServerAllTotal] = useState(0);
  const [serverTotalPages, setServerTotalPages] = useState(1);
  const [serverCountsByKind, setServerCountsByKind] = useState<Partial<Record<GlobalResultKind, number>>>({});
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState('');

  const documents = useMemo(
    () => buildGlobalSearchDocuments({ scholarships, universities, majors, countries, importedCourses, exams, articles, services, tools, careers }),
    [scholarships, universities, majors, countries, importedCourses, exams, articles, services, tools, careers],
  );
  const prototypeResults = useMemo(() => rankGlobalSearchDocuments(documents, query), [documents, query]);

  const executeServerSearch = async (targetPage = currentPage) => {
    if (!query.trim() || searchMode !== 'api') return;
    const current = generation.current;
    const signal = abort.current?.signal;
    setLoading(true);
    setSearchError('');
    try {
      const page = await ApiClient.searchPublicCatalog({
        q: query.trim(),
        locale,
        limit: PAGE_SIZE,
        page: targetPage,
        signal,
        kinds: selectedKind === 'all' ? undefined : [selectedKind as PublicGlobalSearchKind],
      });
      if (current !== generation.current || signal?.aborted) return;
      setServerItems(page.items);
      const exactTotal = typeof page.total === 'number' ? page.total : page.items.length;
      setServerTotal(exactTotal);
      setServerAllTotal(typeof page.allTotal === 'number' ? page.allTotal : exactTotal);
      setServerTotalPages(
        typeof page.totalPages === 'number'
          ? Math.max(1, page.totalPages)
          : Math.max(1, Math.ceil(exactTotal / PAGE_SIZE)),
      );
      if (page.countsByKind) {
        setServerCountsByKind(page.countsByKind as Partial<Record<GlobalResultKind, number>>);
      }
    } catch (error) {
      if (current !== generation.current || signal?.aborted) return;
      setServerItems([]);
      setSearchError(error instanceof Error ? error.message : 'تعذر تنفيذ البحث العام');
    } finally {
      if (current === generation.current) setLoading(false);
    }
  };

  useEffect(() => {
    setCurrentPage(1);
  }, [query, selectedKind, locale]);

  useEffect(() => {
    const current = ++generation.current;
    abort.current?.abort();
    const controller = new AbortController(); abort.current = controller;
    if (searchMode !== 'api') return;
    setLoading(false);
    setSearchError('');
    if (!query.trim()) {
      setServerItems([]);
      setServerTotal(0);
      setServerAllTotal(0);
      setServerTotalPages(1);
      setServerCountsByKind({});
      return;
    }
    const timer = window.setTimeout(() => { void executeServerSearch(currentPage); }, currentPage === 1 ? 180 : 0);
    return () => { window.clearTimeout(timer); generation.current = current + 1; controller.abort(); };
    // query/kind/page/mode/locale define a new result set; executeServerSearch intentionally not a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, selectedKind, currentPage, searchMode, locale]);

  const counts = useMemo(() => {
    const value = Object.keys(CATEGORY_META).reduce((acc, kind) => { acc[kind as GlobalResultKind] = 0; return acc; }, {} as Record<GlobalResultKind, number>);
    if (searchMode === 'api') {
      (Object.keys(CATEGORY_META) as GlobalResultKind[]).forEach((k) => {
        value[k] = Number(serverCountsByKind[k] ?? 0);
      });
      return value;
    }
    prototypeResults.forEach((result: any) => { if (result.kind in value) value[result.kind as GlobalResultKind] += 1; });
    return value;
  }, [prototypeResults, searchMode, serverCountsByKind]);

  const openPrototypeResult = (result: RankedGlobalSearchResult) => {
    const target = { anchor: result.anchor, searchTerm: query };
    if (result.kind === 'scholarships') return onOpenScholarship(result.raw as Scholarship, target);
    if (result.kind === 'universities') return onOpenUniversity(result.raw as University, target);
    if (result.kind === 'majors') return onOpenMajor(result.raw as Major, target);
    if (result.kind === 'exams') return onOpenExam(result.raw as Exam, target);
    if (result.kind === 'courses') return onOpenCourse(result.raw as ImportedCourse, target);
    if (result.kind === 'articles') return onOpenArticle(result.raw as PublicArticle, target);
    if (result.kind === 'services') return onOpenService(result.raw as Service, target);
    if (result.kind === 'countries') return onOpenCountry(result.targetId, target);
    return onNavigateCategory(kindToCategory(result.kind), result.targetId, target);
  };

  const handleResultClick = (result: PublicGlobalSearchItem) => {
    const path = result.url.replace(/^\/(?:ar|en)/, '');
    const segments = path.split('/').filter(Boolean);
    const target = { anchor: (result as any).anchor || '', searchTerm: query };
    const kind = result.kind as GlobalResultKind;
    const rawSlug = result.slug || (segments.length >= 2 ? decodeURIComponent(segments[1]) : result.id);

    if (kind === 'scholarships') {
      const item = scholarships.find((s) => s.slug === rawSlug || s.id === rawSlug || s.id === result.id);
      if (item) return onOpenScholarship(item, target);
      if (onOpenScholarshipBySlug) return onOpenScholarshipBySlug(rawSlug);
    }
    if (kind === 'universities') {
      const item = universities.find((u) => u.slug === rawSlug || u.id === rawSlug || u.id === result.id);
      if (item) return onOpenUniversity(item, target);
      if (onOpenUniversityBySlug) return onOpenUniversityBySlug(rawSlug);
    }
    if (kind === 'majors') {
      const item = majors.find((m) => m.slug === rawSlug || m.id === rawSlug || m.id === result.id);
      if (item) return onOpenMajor(item, target);
      if (onOpenMajorBySlug) return onOpenMajorBySlug(rawSlug);
    }
    if (kind === 'courses') {
      const item = importedCourses.find((c) => c.slug === rawSlug || c.id === rawSlug || c.id === result.id);
      if (item) return onOpenCourse(item, target);
      if (onOpenCourseBySlug) return onOpenCourseBySlug(rawSlug);
    }
    if (kind === 'exams') {
      const item = exams.find((e) => e.slug === rawSlug || e.id === rawSlug || e.ownerId === result.id);
      if (item) return onOpenExam(item, target);
      if (onOpenExamBySlug) return onOpenExamBySlug(result.id || rawSlug);
    }
    if (kind === 'articles') {
      const item = articles.find((a) => a.slug === rawSlug || a.id === result.id);
      if (item) return onOpenArticle(item, target);
    }
    if (kind === 'services') {
      const item = services.find((s) => s.slug === rawSlug || s.id === result.id);
      if (item) return onOpenService(item, target);
    }
    if (kind === 'countries') {
      return onOpenCountry(rawSlug || result.id, target);
    }

    return onNavigateCategory(kindToCategory(kind), rawSlug || result.id, target);
  };

  const visiblePrototype = selectedKind === 'all' ? prototypeResults : prototypeResults.filter((item) => item.kind === selectedKind);
  const prototypeTotalPages = Math.max(1, Math.ceil(visiblePrototype.length / PAGE_SIZE));
  const paginatedPrototype = visiblePrototype.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const totalAllCount = searchMode === 'api' ? serverAllTotal : prototypeResults.length;
  const activeTotalCount = searchMode === 'api' ? serverTotal : visiblePrototype.length;
  const activeTotalPages = searchMode === 'api' ? serverTotalPages : prototypeTotalPages;

  return (
    <div className="mn-page-shell pb-24" dir={locale === 'en' ? 'ltr' : 'rtl'}>
      {/* ========================================================================= */}
      {/* HERO BANNER - UNIFIED PLATFORM HERO DESIGN                                */}
      {/* ========================================================================= */}
      <div className="relative mn-search-hero mn-section-hero-unified text-white px-3 sm:px-4 pt-2.5 pb-2.5 sm:pt-4 sm:pb-3 overflow-hidden shadow-xs mn-inverse ">
        {/* Back Button */}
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

        {/* Background Decorative Gold Waves & Dot Patterns */}
        <div className="absolute inset-0 pointer-events-none opacity-20">
          <svg
            className="w-full h-full"
            viewBox="0 0 400 200"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              d="M-50,50 Q100,-20 250,60 T550,40"
              stroke="var(--mn-accent)"
              strokeWidth="1.5"
              fill="none"
            />
            <path
              d="M-20,120 Q150,40 300,140 T600,100"
              stroke="var(--mn-accent)"
              strokeWidth="1"
              fill="none"
            />
            <circle cx="30" cy="30" r="1" fill="var(--mn-accent)" />
            <circle cx="45" cy="30" r="1" fill="var(--mn-accent)" />
            <circle cx="60" cy="30" r="1" fill="var(--mn-accent)" />
            <circle cx="30" cy="45" r="1" fill="var(--mn-accent)" />
            <circle cx="45" cy="45" r="1" fill="var(--mn-accent)" />
            <circle cx="60" cy="45" r="1" fill="var(--mn-accent)" />
          </svg>
        </div>

        <div className="max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto text-center relative z-10 space-y-2 pt-1">
          {/* Top 4-pointed Gold Sparkle Star */}
          <div className="flex justify-center">
            <Sparkles className="h-5 w-5 text-[var(--mn-accent-text)] drop-shadow-[0_0_8px_rgba(223,194,118,0.8)]" aria-hidden="true" />
          </div>

          {/* Main Title */}
          <div className="space-y-0.5">
            <h1 className="text-xl sm:text-2xl font-bold text-white font-['Cairo',sans-serif] tracking-tight leading-tight">
              {publicT('public_results')}{' '}
              <span className="text-[var(--mn-accent-text)]">{publicT('public_global_search')}</span>
            </h1>

            {/* Small Gold Horizontal Divider */}
            <div className="flex justify-center pt-1 pb-0.5">
              <div className="w-10 h-0.5 bg-[var(--mn-accent)] rounded-full mn-gold " />
            </div>

            {/* Subtitle */}
            <p className="text-[12px] sm:text-[13.5px] md:text-[15px] text-[#DDEFF2] font-medium font-['Cairo',sans-serif] leading-relaxed max-w-md md:max-w-2xl mx-auto px-2 line-clamp-2">
              {publicT('public_search_across_published_public_scholarship_university_and_major')}
            </p>
          </div>

          {/* Interactive Global Search Bar directly inside the Search Hero */}
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const nextVal = draftQuery.trim();
              onQueryChange?.(nextVal);
              if (nextVal && nextVal === query.trim() && searchMode === 'api') {
                void executeServerSearch();
              }
            }}
            className="pt-1 max-w-md md:max-w-xl mx-auto px-1"
          >
            <div className="relative flex items-center bg-white dark:bg-[#10264A] rounded-full shadow-md border border-[#142B5F]/15 dark:border-[#7EAEE5]/30 focus-within:border-[#0E7C86] dark:focus-within:border-[#34BFC9] overflow-hidden mn-panel">
              <Search className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-[#0E7C86] dark:text-[#34BFC9] shrink-0 mr-3 ml-1" />
              <input
                type="text"
                value={draftQuery}
                onChange={(e) => {
                  setDraftQuery(e.target.value);
                  onQueryChange?.(e.target.value);
                }}
                placeholder={locale === 'en' ? 'Search scholarships, universities, majors, courses...' : 'ابحث عن منحة، جامعة، تخصص، دورة، دولة أو اختبار...'}
                className="min-w-0 flex-1 py-2 px-1.5 bg-transparent text-[#142B5F] dark:text-[#EDF5F5] text-[11.5px] sm:text-[13px] font-semibold placeholder:text-[10.5px] sm:placeholder:text-[12px] placeholder:font-medium placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] focus:outline-none font-['Cairo',sans-serif]"
              />
              {draftQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setDraftQuery('');
                    onQueryChange?.('');
                  }}
                  className="!min-h-[30px] h-[30px] px-1.5 text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white cursor-pointer flex items-center justify-center"
                  aria-label={locale === 'en' ? 'Clear search' : 'مسح البحث'}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="submit"
                className="shrink-0 !min-h-[36px] h-[36px] sm:!min-h-[40px] sm:h-[40px] px-3.5 sm:px-4 bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 text-white text-[11px] sm:text-xs font-bold cursor-pointer transition-opacity font-['Cairo',sans-serif]"
              >
                {locale === 'en' ? 'Search' : 'بحث'}
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Gold Divider Ribbon Line */}
      <div className="w-full h-0.5 bg-gradient-to-r from-[var(--mn-accent-text)] via-[var(--mn-accent-soft)] to-[var(--mn-accent-text)] shadow-xs mb-1" />

      <div className="mn-public-container space-y-4 py-4">
        {/* Try Smart Search Button with Fine Rotating Gold Spark Line and Smooth Indigo-Turquoise Gradient */}
        <button
          type="button"
          onClick={onOpenSmartSearch}
          className="group relative flex w-full items-center justify-between gap-3 overflow-hidden rounded-2xl p-[1px] transition-all duration-300 hover:shadow-md cursor-pointer"
        >
          {/* A very fine, thin gold spark line rotating smoothly without being flashing or annoying */}
          <div className="animate-button-orbit absolute inset-[-150%] bg-[conic-gradient(from_0deg,transparent_80%,#DFC276_95%,transparent_100%)]" />

          {/* Inner button container with smooth Indigo-Turquoise gradient matching the top hero */}
          <div
            data-mn-design="543c901a7d"
            className="relative flex w-full items-center justify-between gap-3 rounded-[14px] bg-gradient-to-r from-[#142B5F] to-[#0E7C86] px-5 py-3 text-start"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[13px] sm:text-[14px] mn-font-emphasis text-white">
                <Sparkles className="h-4 w-4 animate-pulse text-[var(--mn-accent-text)]" />
                <span>{publicT('public_try_smart_search')}</span>
              </div>
              <div className="mt-1 text-[10px] sm:text-[11px] text-white/95 font-medium">{publicT('public_for_more_complex_exploration_using_ai_and_natural')}</div>
            </div>
            <ChevronLeft className="h-5 w-5 shrink-0 text-white transition-transform group-hover:-translate-x-1" />
          </div>
        </button>

        <div ref={resultsTopRef} className="flex gap-1.5 overflow-x-auto pb-1 hide-scrollbar">
          <button type="button" onClick={() => setSelectedKind('all')} aria-pressed={selectedKind === 'all'} className={`mn-filter-chip whitespace-nowrap ${selectedKind === 'all' ? 'is-selected' : ''}`}>{publicT('public_all')}{totalAllCount ? ` · ${totalAllCount}` : ''}</button>
          {(Object.keys(CATEGORY_META) as GlobalResultKind[]).map((kind) => (
            <button type="button" key={kind} onClick={() => setSelectedKind(kind)} aria-pressed={selectedKind === kind} className={`mn-filter-chip flex items-center gap-1.5 whitespace-nowrap ${selectedKind === kind ? 'is-selected' : ''}`}>
              {CATEGORY_META[kind].icon}{publicT(CATEGORY_META[kind].label)}{counts[kind] ? ` · ${counts[kind]}` : ''}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div key={idx} className="h-[108px] rounded-2xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] animate-pulse p-3.5 flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#0E7C86]/20 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-4 w-4/5 rounded bg-[#142B5F]/12 dark:bg-white/15" />
                  <div className="h-3 w-2/3 rounded bg-[#142B5F]/8 dark:bg-white/10" />
                </div>
              </div>
            ))}
          </div>
        ) : null}
        {!loading && searchError ? <div className="mn-card border-red-200 py-10 text-center"><div className="text-xs font-semibold">{publicT('public_could_not_load_search_results')}</div><div className="mt-1 text-[10px] text-[var(--mn-text-muted)]">{searchError}</div><button type="button" onClick={() => void executeServerSearch(currentPage)} className="mt-3 mn-filter-chip is-selected">{publicT('public_try_again')}</button></div> : null}

        {!loading && !searchError && activeQuery && searchMode === 'api' && serverItems.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#142B5F] dark:text-[#EDF5F5] font-['Cairo',sans-serif]">
                <Search className="w-4 h-4 text-[#0E7C86] dark:text-[#34BFC9]" />
                <span>
                  {locale === 'en'
                    ? `Results for "${activeQuery}" (${activeTotalCount})`
                    : `نتائج البحث عن «${activeQuery}» (${activeTotalCount})`}
                </span>
              </div>
              {activeTotalPages > 1 && (
                <span className="text-[10.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] tabular-nums font-['Cairo',sans-serif]">
                  {locale === 'en'
                    ? `Page ${currentPage} of ${activeTotalPages}`
                    : `صفحة ${currentPage} من ${activeTotalPages}`}
                </span>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch">
              {serverItems.map((result) => {
                const kind = result.kind as GlobalResultKind;
                const favoriteKind = favoriteKindForResult(kind);
                const favId = result.slug || result.id;
                const isFav = isFavoriteCheck
                  ? (isFavoriteCheck(favoriteKind, result.id) || isFavoriteCheck(favoriteKind, favId))
                  : favoriteKeys.includes(`${favoriteKind}:${result.id}` as FavoriteKey);
                return (
                  <article
                    key={`${result.kind}:${result.id}`}
                    role="link"
                    tabIndex={0}
                    aria-label={publicT('public_open_title', { v0: result.title })}
                    onClick={() => handleResultClick(result)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); handleResultClick(result); } }}
                    className="group min-w-0 relative overflow-hidden rounded-r-[4px] rounded-l-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 border-r-[3px] border-r-[#142B5F] dark:border-r-[#DFC276] bg-white dark:bg-[#10264A] hover:border-[#142B5F]/28 dark:hover:border-[#38C6D4]/75 shadow-[0_3px_14px_rgba(20,43,95,0.04)] hover:shadow-[0_8px_22px_rgba(20,43,95,0.09)] p-3 sm:p-3.5 flex flex-col justify-between gap-2.5 text-start cursor-pointer transition-all active:scale-[0.99] mn-panel font-['Cairo',sans-serif]"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#0E7C86] text-white flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(14,124,134,0.2)] mn-inverse">
                        {CATEGORY_META[kind].icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-[12.5px] sm:text-[13.5px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] line-clamp-2 break-words transition-colors font-['Cairo',sans-serif]">
                          {result.title}
                        </h2>
                        {result.subtitle && (
                          <p className="mt-1 line-clamp-2 text-[11px] sm:text-[11.5px] leading-5 text-[#4A606E] dark:text-[#B5CBD9] font-medium">
                            {result.subtitle}
                          </p>
                        )}
                      </div>
                      {onToggleFavorite && (
                        <FavoriteButton
                          active={isFav}
                          onToggle={(event) => {
                            event.stopPropagation();
                            onToggleFavorite(favoriteKind, favId, {
                              title: result.title,
                              subtitle: result.subtitle,
                              slug: result.slug || favId,
                            });
                          }}
                        />
                      )}
                    </div>
                    <div className="pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] truncate">
                        {publicT(CATEGORY_META[kind].label)}
                      </span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#142B5F] group-hover:bg-[#0E7C86] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] dark:border dark:border-[#38C6D4]/30 px-2.5 py-1 text-[10.5px] font-bold text-white shrink-0 transition-colors">
                        <span>{locale === 'en' ? 'View details' : 'عرض التفاصيل'}</span>
                        <ChevronLeft className="w-3.5 h-3.5 text-[#DFC276]" />
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
            {activeTotalPages > 1 && (
              <PublicCardsPagination
                currentPage={currentPage}
                totalPages={activeTotalPages}
                onPageChange={(nextPage) => {
                  setCurrentPage(nextPage);
                  resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                dir={locale === 'en' ? 'ltr' : 'rtl'}
              />
            )}
          </div>
        ) : null}

        {!loading && !searchError && activeQuery && searchMode === 'prototype' && visiblePrototype.length > 0 ? (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#142B5F] dark:text-[#EDF5F5] font-['Cairo',sans-serif]">
                <Search className="w-4 h-4 text-[#0E7C86] dark:text-[#34BFC9]" />
                <span>
                  {locale === 'en'
                    ? `Results for "${activeQuery}" (${visiblePrototype.length})`
                    : `نتائج البحث عن «${activeQuery}» (${visiblePrototype.length})`}
                </span>
              </div>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 items-stretch">
              {paginatedPrototype.map((result) => {
                const favoriteKind = favoriteKindForResult(result.kind); const favoriteKey = `${favoriteKind}:${result.targetId}` as FavoriteKey;
                return (
                  <article
                    key={`${result.key}:${result.anchor || 'top'}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => openPrototypeResult(result)}
                    onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openPrototypeResult(result); } }}
                    className="group min-w-0 relative overflow-hidden rounded-r-[4px] rounded-l-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 border-r-[3px] border-r-[#142B5F] dark:border-r-[#DFC276] bg-white dark:bg-[#10264A] hover:border-[#142B5F]/28 dark:hover:border-[#38C6D4]/75 p-3 sm:p-3.5 flex flex-col justify-between gap-2.5 text-start cursor-pointer transition-all mn-panel font-['Cairo',sans-serif]"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#0E7C86] text-white flex items-center justify-center shrink-0 mn-inverse">
                        {CATEGORY_META[result.kind].icon}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h2 className="text-[12.5px] sm:text-[13.5px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] line-clamp-2 break-words">{result.title}</h2>
                        {(result.excerpt || result.subtitle) && (
                          <p className="mt-1 line-clamp-2 text-[11px] sm:text-[11.5px] leading-5 text-[#4A606E] dark:text-[#B5CBD9] font-medium">{result.excerpt || result.subtitle}</p>
                        )}
                      </div>
                      {onToggleFavorite && <FavoriteButton active={favoriteKeys.includes(favoriteKey)} onToggle={(event) => { event.stopPropagation(); onToggleFavorite(favoriteKind, result.targetId, { title: result.title, subtitle: result.excerpt || result.subtitle, meta: result.category, slug: result.targetId }); }} />}
                    </div>
                    <div className="pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-center justify-between gap-2">
                      <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] truncate">{result.category}</span>
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#142B5F] group-hover:bg-[#0E7C86] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] dark:border dark:border-[#38C6D4]/35 px-2.5 py-1 text-[10.5px] font-bold text-white shrink-0">
                        <span>{locale === 'en' ? 'View details' : 'عرض التفاصيل'}</span>
                        <ChevronLeft className="w-3.5 h-3.5 text-[#DFC276]" />
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
            {prototypeTotalPages > 1 && (
              <PublicCardsPagination
                currentPage={currentPage}
                totalPages={prototypeTotalPages}
                onPageChange={(nextPage) => {
                  setCurrentPage(nextPage);
                  resultsTopRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                dir={locale === 'en' ? 'ltr' : 'rtl'}
              />
            )}
          </div>
        ) : null}

        {!loading && !searchError && activeQuery && ((searchMode === 'api' && serverItems.length === 0) || (searchMode === 'prototype' && visiblePrototype.length === 0)) ? <div className="mn-card py-14 text-center border-dashed"><Search className="mx-auto h-9 w-9 text-[var(--mn-text-muted)]" /><div className="mt-2 text-xs font-semibold text-[var(--mn-heading)]">{publicT('public_no_published_results_match_this_phrase')}</div><button type="button" onClick={onOpenSmartSearch} className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[var(--mn-primary)] px-4 py-2 text-[11px] font-semibold text-white mn-inverse cursor-pointer"><Sparkles className="h-3.5 w-3.5 text-[var(--mn-accent-soft)]" />{publicT('public_try_smart_search')}</button></div> : null}
        {!activeQuery ? (
          <div className="mn-card py-10 px-4 text-center border-dashed space-y-3">
            <Search className="mx-auto h-9 w-9 text-[#0E7C86] dark:text-[#38C6D4]" />
            <div className="text-xs sm:text-sm font-bold text-[#142B5F] dark:text-white">{publicT('public_start_with_a_scholarship_university_major_course_exam')}</div>
            <div className="text-[11px] text-[#5C707C] dark:text-[#9BB4C7]">{publicT('public_the_index_searches_published_public_fields_only')}</div>
            <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
              {QUICK_SUGGESTIONS.map((term) => (
                <button
                  key={term}
                  type="button"
                  onClick={() => {
                    setDraftQuery(term);
                    onQueryChange?.(term);
                  }}
                  className="px-3 py-1.5 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-gradient-to-l hover:from-[#142B5F] hover:to-[#0E7C86] hover:text-white border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] transition-all cursor-pointer"
                >
                  {term}
                </button>
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
};
