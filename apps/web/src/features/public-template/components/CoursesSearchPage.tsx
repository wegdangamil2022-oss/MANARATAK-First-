import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  ArrowLeft,
  BadgeCheck,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  Briefcase,
  ChevronDown,
  ChevronLeft,
  Clock3,
  Globe2,
  GraduationCap,
  Layers3,
  Languages,
  PlayCircle,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import { ApiClient, type PublicCourseFacetsDto } from '../../../api/client';
import { loadPublishedCourseFacets, mapCourse } from '../publicLiveDataSource';
import { useBoundedCatalog } from '../useBoundedCatalog';
import { Course, ImportedCourse, type FavoriteToggleMeta } from '../types';
import { FavoriteButton } from './FavoriteButton';
import { CatalogLoadingState } from './CatalogLoadingState';
import { CourseProviderLogo } from './CourseProviderLogo';
import { PublicCardsPagination, PublicInlineFilterPanel } from './DetailUi';
import {
  cleanFilterLabel,
  isCleanFilterOption,
  rankAcademicFieldPopularity,
  rankCoursePlatformPrestige,
  rankMajorPopularity,
} from '../filterHygiene';

export { CourseProviderLogo };

export function shortenCourseCardTitle(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return '';
  const hasArabic = /[\u0600-\u06FF]/.test(trimmed);
  const colonIdx = trimmed.search(/[:：]/);
  if (colonIdx > 0) {
    const prefix = trimmed.slice(0, colonIdx).trim();
    const suffix = trimmed.slice(colonIdx + 1).trim();
    if (hasArabic) {
      const prefixArabicChars = (prefix.match(/[\u0600-\u06FF]/g) || []).length;
      // Only remove a genuine explanatory subtitle after `:` when the prefix itself is a complete Arabic title
      // (preserves `BUS200: أخلاقيات الأعمال`, `White & Case — ...`, and normal titles without cutting).
      if (prefixArabicChars >= 10 && suffix.length >= 18) {
        return prefix;
      }
    } else {
      const prefixLatinChars = (prefix.match(/[A-Za-z]/g) || []).length;
      if (prefixLatinChars >= 12 && suffix.length >= 18) {
        return prefix;
      }
    }
  }
  return trimmed;
}

const KNOWN_EN_TO_AR_TITLES: Record<string, string> = {
  'introduction to python': 'مقدمة في برمجة بايثون',
  'cs105: introduction to python': 'مقدمة في برمجة بايثون',
  'ai literacy for everybody': 'أساسيات الذكاء الاصطناعي للجميع',
  'google ads measurement certification': 'شهادة قياس إعلانات جوجل الاحترافية',
  'net zero 101: what, why and how': 'مدخل إلى الحياد الكربوني وصافي الانبعاثات الصفري',
  'cs50: introduction to computer science': 'مقدمة في علوم الحاسوب CS50',
  'elements of ai': 'مبادئ الذكاء الاصطناعي',
  'machine learning specialization': 'تخصص تعلم الآلة التطبيقي',
  'responsive web design': 'تصميم المواقع المتجاوبة وتطوير الواجهات',
  'data analysis with python': 'تحليل البيانات باستخدام بايثون',
  'foundations of cybersecurity': 'أساسيات الأمن السيبراني وحماية الأنظمة',
  'project management principles': 'مبادئ إدارة المشاريع الاحترافية',
};

const KNOWN_AR_TO_EN_TITLES: Record<string, string> = {
  'مقدمة في برمجة بايثون': 'CS105: Introduction to Python',
  'أساسيات الذكاء الاصطناعي للجميع': 'AI Literacy for Everybody',
  'شهادة قياس إعلانات جوجل الاحترافية': 'Google Ads Measurement Certification',
  'مدخل إلى الحياد الكربوني وصافي الانبعاثات الصفري': 'Net Zero 101: What, Why and How',
};

const HAS_ARABIC_REGEX = /[\u0600-\u06FF]/;

export function resolveCourseBilingualTitle(course: ImportedCourse): { titleAr: string; titleEn: string } {
  const rawTitle = (course.title || '').trim();
  const explicitAr = (course.titleAr || '').trim();
  const explicitEn = (course.titleEn || '').trim();

  if (explicitAr && explicitEn) {
    return { titleAr: explicitAr, titleEn: explicitEn };
  }

  if (HAS_ARABIC_REGEX.test(rawTitle)) {
    const enFallback = explicitEn || KNOWN_AR_TO_EN_TITLES[rawTitle] || '';
    return { titleAr: rawTitle, titleEn: enFallback };
  }

  const normalizedEn = rawTitle.toLowerCase();
  const mappedAr =
    explicitAr ||
    KNOWN_EN_TO_AR_TITLES[normalizedEn] ||
    (course.field ? `دورة ${course.field}` : 'دورة تدريبية دولية');

  return {
    titleAr: mappedAr,
    titleEn: explicitEn || rawTitle || `${course.provider} Course`,
  };
}

export interface CourseInitialMajorFilter {
  nameAr: string;
  nameEn?: string;
  fieldName?: string;
}

interface CoursesSearchPageProps {
  dataMode?: 'api' | 'prototype';
  courses?: Course[];
  onBack?: () => void;
  onSelectCourse?: (course: ImportedCourse) => void;
  importedCourses?: ImportedCourse[];
  initialQuery?: string;
  initialField?: string;
  initialMajor?: CourseInitialMajorFilter | null;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
}

type FreeCourseMode = 'all' | 'free-with-certificate' | 'free-only';

const FREE_COURSE_OPTIONS: Array<{ value: FreeCourseMode; label: string }> = [
  { value: 'all', label: "public_all_free_courses" },
  { value: 'free-with-certificate', label: "public_free_course_free_certificate" },
  { value: 'free-only', label: "public_free_course_only" },
];

const formatCourseLanguageLabel = (raw: string, locale: 'ar' | 'en'): string => {
  const norm = raw.trim().toLowerCase();
  if (locale === 'en') return raw;
  if (norm === 'arabic' || norm === 'العربية') return 'العربية';
  if (norm === 'english' || norm === 'الإنجليزية') return 'الإنجليزية';
  if (norm === 'french' || norm === 'الفرنسية') return 'الفرنسية';
  if (norm === 'german' || norm === 'الألمانية') return 'الألمانية';
  if (norm === 'spanish' || norm === 'الإسبانية') return 'الإسبانية';
  if (norm.includes('arabic') && norm.includes('english')) return 'العربية والإنجليزية';
  if (norm.includes('multilingual') && norm.includes('arabic')) return 'متعددة اللغات (منها العربية)';
  if (norm.includes('multilingual')) return 'متعددة اللغات';
  return raw;
};

const formatCourseLevelLabel = (raw: string, locale: 'ar' | 'en'): string => {
  const norm = raw.trim().toLowerCase();
  if (locale === 'en') return raw;
  if (/beginner|مبتدئ/.test(norm)) return 'مبتدئ';
  if (/intermediate|متوسط/.test(norm)) return 'متوسط';
  if (/advanced|متقدم/.test(norm)) return 'متقدم';
  if (/all|جميع/.test(norm)) return 'جميع المستويات';
  return raw;
};

const COURSES_PAGE_SIZE = 20;
const COURSES_VIEW_STATE_KEY = 'mn_courses_catalog_view_state_v1';
const COURSES_CACHE_TTL_MS = 10 * 60 * 1000;
const COURSES_PAGE_SESSION_PREFIX = 'mn_courses_page_cache_v1:';
const COURSES_FACETS_SESSION_PREFIX = 'mn_courses_facets_cache_v1:';

const coursesPageCache = new Map<string, { rows: ImportedCourse[]; total: number; ts: number }>();
const coursesFacetsCache = new Map<string, { facets: PublicCourseFacetsDto; ts: number }>();

function getFreshCachedPage(key: string): { rows: ImportedCourse[]; total: number } | null {
  const hit = coursesPageCache.get(key);
  if (hit) {
    if (Date.now() - hit.ts <= COURSES_CACHE_TTL_MS) {
      return { rows: hit.rows, total: hit.total };
    }
    coursesPageCache.delete(key);
  }
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(`${COURSES_PAGE_SESSION_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { rows: ImportedCourse[]; total: number; ts: number };
    if (!parsed || !Array.isArray(parsed.rows) || Date.now() - parsed.ts > COURSES_CACHE_TTL_MS) {
      window.sessionStorage.removeItem(`${COURSES_PAGE_SESSION_PREFIX}${key}`);
      return null;
    }
    coursesPageCache.set(key, parsed);
    return { rows: parsed.rows, total: parsed.total };
  } catch {
    return null;
  }
}

function setCachedPage(key: string, rows: ImportedCourse[], total: number): void {
  const entry = { rows, total, ts: Date.now() };
  coursesPageCache.set(key, entry);
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(`${COURSES_PAGE_SESSION_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

function getFreshCachedFacets(key: string): PublicCourseFacetsDto | null {
  const hit = coursesFacetsCache.get(key);
  if (hit) {
    if (Date.now() - hit.ts <= COURSES_CACHE_TTL_MS) return hit.facets;
    coursesFacetsCache.delete(key);
  }
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(`${COURSES_FACETS_SESSION_PREFIX}${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { facets: PublicCourseFacetsDto; ts: number };
    if (!parsed?.facets || Date.now() - parsed.ts > COURSES_CACHE_TTL_MS) {
      window.sessionStorage.removeItem(`${COURSES_FACETS_SESSION_PREFIX}${key}`);
      return null;
    }
    coursesFacetsCache.set(key, parsed);
    return parsed.facets;
  } catch {
    return null;
  }
}

function setCachedFacets(key: string, facets: PublicCourseFacetsDto): void {
  const entry = { facets, ts: Date.now() };
  coursesFacetsCache.set(key, entry);
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(`${COURSES_FACETS_SESSION_PREFIX}${key}`, JSON.stringify(entry));
  } catch {
    // Ignore storage quota errors
  }
}

export function prefetchGlobalCoursesCatalog(locale: 'ar' | 'en' = 'ar'): void {
  const defaultPageKey = JSON.stringify([
    'courses-imported',
    true,
    true,
    locale,
    1,
    '',
    'all',
    'all',
    'all',
    'all',
    'all',
    'all',
  ]);
  if (!getFreshCachedPage(defaultPageKey)) {
    void ApiClient.getCourses(
      { originType: 'EXTERNAL_LINKED_COURSE', page: 1, limit: COURSES_PAGE_SIZE },
      locale,
    )
      .then((result) => {
        const mapped = result.data
          .map((dto) => mapCourse(dto).imported)
          .filter((item): item is ImportedCourse => Boolean(item));
        setCachedPage(defaultPageKey, mapped, result.total);
      })
      .catch(() => undefined);
  }
  const defaultFacetsKey = `${locale}|all`;
  if (!getFreshCachedFacets(defaultFacetsKey)) {
    void loadPublishedCourseFacets({ originType: 'EXTERNAL_LINKED_COURSE' }, locale)
      .then((result) => setCachedFacets(defaultFacetsKey, result))
      .catch(() => undefined);
  }
}

interface SavedCoursesViewState {
  page?: number;
  searchQuery?: string;
  selectedField?: string;
  selectedMajor?: string;
  selectedPlatform?: string;
  freeCourseMode?: FreeCourseMode;
  selectedLanguage?: string;
  selectedLevel?: string;
  selectedCertificate?: string;
  lastCourseId?: string;
}

function readSavedCoursesViewState(): SavedCoursesViewState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(COURSES_VIEW_STATE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as SavedCoursesViewState) : null;
  } catch {
    return null;
  }
}

function writeSavedCoursesViewState(state: SavedCoursesViewState): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(COURSES_VIEW_STATE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function normalizeMajorMatchText(value: string): string {
  return value
    .replace(/\s*\((?:بكالوريوس|ماجستير|دكتوراه|زمالة|دبلوم|Bachelor|Master|Doctorate|Fellowship|Diploma)\)\s*$/i, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export const CoursesSearchPage: React.FC<CoursesSearchPageProps> = ({ dataMode = 'prototype', onBack, onSelectCourse, importedCourses: initialImportedCourses = [], initialQuery = '', initialField = '', initialMajor = null, favoriteIds = [], onToggleFavorite }) => {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  const locale = language === 'en' ? 'en' : 'ar';
  const isLiveApi = dataMode !== 'prototype';

  const normalizedInitialField = initialField.trim() ? `field:${initialField.trim()}` : 'all';
  const hasExplicitInitialMajor = Boolean(initialMajor && (initialMajor.nameAr?.trim() || initialMajor.nameEn?.trim()));
  const savedView = useMemo(
    () => (!initialQuery.trim() && !initialField.trim() && !hasExplicitInitialMajor ? readSavedCoursesViewState() : null),
    // Only read once on mount for back-navigation restoration
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const initialFacetsSnapshot = useMemo(
    () => (isLiveApi ? getFreshCachedFacets(`${locale}|${savedView?.selectedField ?? 'all'}`) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const resolveInitialMajorAgainstFacets = (
    target: CourseInitialMajorFilter | null | undefined,
    sourceFacets: PublicCourseFacetsDto | null,
  ): { majorId?: string; fieldId?: string; query?: string } | null => {
    if (!target || (!target.nameAr?.trim() && !target.nameEn?.trim()) || !sourceFacets) return null;
    const normAr = normalizeMajorMatchText(target.nameAr || '');
    const normEn = normalizeMajorMatchText(target.nameEn || '');
    // 1) Exact match in facets.majors (facets.majors is already Bachelor-first)
    const exactMajor = sourceFacets.majors.find((item) => {
      const iAr = normalizeMajorMatchText(item.labelAr || '');
      const iEn = normalizeMajorMatchText(item.labelEn || '');
      return (normAr && iAr === normAr) || (normEn && iEn === normEn);
    });
    if (exactMajor) return { majorId: exactMajor.id };
    // 2) Partial match in facets.majors
    const partialMajor = sourceFacets.majors.find((item) => {
      const iAr = normalizeMajorMatchText(item.labelAr || '');
      const iEn = normalizeMajorMatchText(item.labelEn || '');
      return (
        (normAr.length >= 4 && (iAr.includes(normAr) || normAr.includes(iAr))) ||
        (normEn.length >= 4 && (iEn.includes(normEn) || normEn.includes(iEn)))
      );
    });
    if (partialMajor) return { majorId: partialMajor.id };
    // 3) Fallback to academic field match
    if (target.fieldName?.trim()) {
      const normField = normalizeMajorMatchText(target.fieldName);
      const fieldMatch = sourceFacets.academicFields.find((item) => {
        const fAr = normalizeMajorMatchText(item.labelAr || '');
        const fEn = normalizeMajorMatchText(item.labelEn || '');
        return fAr === normField || fEn === normField || fAr.includes(normField) || normField.includes(fAr);
      });
      if (fieldMatch) return { fieldId: fieldMatch.id };
    }
    // 4) Final fallback to search query
    return { query: (target.nameAr || target.nameEn || '').trim() };
  };

  const syncMajorMatch = hasExplicitInitialMajor
    ? resolveInitialMajorAgainstFacets(initialMajor, initialFacetsSnapshot)
    : null;

  const [searchQuery, setSearchQuery] = useState(syncMajorMatch?.query || initialQuery || savedView?.searchQuery || '');
  const [debouncedSearch, setDebouncedSearch] = useState(syncMajorMatch?.query || initialQuery || savedView?.searchQuery || '');
  const [freeCourseMode, setFreeCourseMode] = useState<FreeCourseMode>(savedView?.freeCourseMode ?? 'all');
  const [selectedPlatform, setSelectedPlatform] = useState(savedView?.selectedPlatform ?? 'all');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(
    normalizedInitialField !== 'all' ||
      hasExplicitInitialMajor ||
      Boolean(savedView?.selectedField && savedView.selectedField !== 'all') ||
      Boolean(savedView?.selectedMajor && savedView.selectedMajor !== 'all'),
  );
  const [selectedField, setSelectedField] = useState(
    isLiveApi
      ? (syncMajorMatch?.fieldId ?? savedView?.selectedField ?? 'all')
      : (normalizedInitialField !== 'all' ? normalizedInitialField : savedView?.selectedField ?? 'all'),
  );
  const [selectedMajor, setSelectedMajor] = useState(syncMajorMatch?.majorId ?? savedView?.selectedMajor ?? 'all');
  const [initialMajorResolved, setInitialMajorResolved] = useState<boolean>(
    !hasExplicitInitialMajor || !isLiveApi || Boolean(syncMajorMatch),
  );
  const [selectedLanguage, setSelectedLanguage] = useState(savedView?.selectedLanguage ?? 'all');
  const [selectedLevel, setSelectedLevel] = useState(savedView?.selectedLevel ?? 'all');
  const [selectedCertificate, setSelectedCertificate] = useState(savedView?.selectedCertificate ?? 'all');
  const [currentPage, setCurrentPage] = useState<number>(Math.max(1, savedView?.page ?? 1));
  const [openFilterModal, setOpenFilterModal] = useState<'courseType' | 'platform' | 'field' | 'major' | 'language' | 'level' | 'certificate' | null>(null);
  const facetsCacheKey = `${locale}|${selectedField}`;
  const [facets, setFacets] = useState<PublicCourseFacetsDto | null>(() => initialFacetsSnapshot);

  const resultsRef = useRef<HTMLDivElement>(null);
  const pendingScrollCourseIdRef = useRef<string | null>(savedView?.lastCourseId ?? null);
  const filterIdentity = `${debouncedSearch.trim()}|${freeCourseMode}|${selectedPlatform}|${selectedField}|${selectedMajor}|${selectedLanguage}|${selectedLevel}|${selectedCertificate}`;
  const prevFilterIdentityRef = useRef<string>(filterIdentity);

  useEffect(() => {
    if (prevFilterIdentityRef.current !== filterIdentity) {
      prevFilterIdentityRef.current = filterIdentity;
      setCurrentPage(1);
    }
  }, [filterIdentity]);

  useEffect(() => {
    if (initialQuery) {
      setSearchQuery(initialQuery);
      setDebouncedSearch(initialQuery);
    }
  }, [initialQuery]);

  useEffect(() => {
    if (!searchQuery.trim()) {
      setDebouncedSearch('');
      return;
    }
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery), 200);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    if (!isLiveApi) return;
    const cached = getFreshCachedFacets(facetsCacheKey);
    if (cached) {
      setFacets(cached);
      return;
    }
    const controller = new AbortController();
    loadPublishedCourseFacets(
      {
        originType: 'EXTERNAL_LINKED_COURSE',
        taxonomyNodeId: selectedField !== 'all' ? selectedField : undefined,
      },
      locale,
      controller.signal,
    )
      .then((result) => {
        if (!controller.signal.aborted) {
          setCachedFacets(facetsCacheKey, result);
          setFacets(result);
        }
      })
      .catch(() => {
        // Keep last valid facets on transient error
      });
    return () => controller.abort();
  }, [isLiveApi, locale, selectedField, facetsCacheKey]);

  useEffect(() => {
    if (!isLiveApi) {
      if (normalizedInitialField !== 'all') {
        setSelectedField(normalizedInitialField);
        setShowAdvancedFilters(true);
      }
      return;
    }
    const cleanInitial = initialField.trim();
    if (!cleanInitial || !facets) return;
    const match = facets.academicFields.find(
      (item) =>
        item.id === cleanInitial ||
        item.labelAr.toLowerCase() === cleanInitial.toLowerCase() ||
        item.labelEn.toLowerCase() === cleanInitial.toLowerCase(),
    );
    if (match) {
      setSelectedField(match.id);
      setShowAdvancedFilters(true);
    }
  }, [initialField, normalizedInitialField, isLiveApi, facets]);

  useEffect(() => {
    if (!hasExplicitInitialMajor) {
      setInitialMajorResolved(true);
      return;
    }
    if (!isLiveApi) {
      const targetName = (initialMajor?.nameAr || initialMajor?.nameEn || '').trim();
      if (targetName) {
        setSearchQuery(targetName);
        setDebouncedSearch(targetName);
      }
      setInitialMajorResolved(true);
      return;
    }
    if (!facets || initialMajorResolved) return;
    const resolved = resolveInitialMajorAgainstFacets(initialMajor, facets);
    if (resolved?.majorId) {
      setSelectedField('all');
      setSelectedMajor(resolved.majorId);
      setSearchQuery('');
      setDebouncedSearch('');
      setShowAdvancedFilters(true);
    } else if (resolved?.fieldId) {
      setSelectedField(resolved.fieldId);
      setSelectedMajor('all');
      setShowAdvancedFilters(true);
    } else if (resolved?.query) {
      setSearchQuery(resolved.query);
      setDebouncedSearch(resolved.query);
    }
    setInitialMajorResolved(true);
  }, [hasExplicitInitialMajor, initialMajor, isLiveApi, facets, initialMajorResolved]);

  const livePageKey = JSON.stringify([
    'courses-imported',
    isLiveApi,
    initialMajorResolved,
    locale,
    currentPage,
    debouncedSearch.trim(),
    selectedField,
    selectedMajor,
    selectedPlatform,
    freeCourseMode,
    selectedLanguage,
    selectedLevel,
  ]);
  const cachedPage = isLiveApi && initialMajorResolved ? getFreshCachedPage(livePageKey) : null;

  const liveCatalog = useBoundedCatalog<ImportedCourse>(
    livePageKey,
    async (_cursor, signal) => {
      if (!isLiveApi || !initialMajorResolved) return { data: [], total: 0, nextCursor: null };
      const fresh = getFreshCachedPage(livePageKey);
      if (fresh) {
        return { data: fresh.rows, total: fresh.total, nextCursor: null };
      }
      const result = await ApiClient.getCourses(
        {
          originType: 'EXTERNAL_LINKED_COURSE',
          search: debouncedSearch.trim() || undefined,
          taxonomyNodeId: selectedField !== 'all' ? selectedField : undefined,
          majorId: selectedMajor !== 'all' ? selectedMajor : undefined,
          platformName: selectedPlatform !== 'all' ? selectedPlatform : undefined,
          learningLanguage: selectedLanguage !== 'all' ? selectedLanguage : undefined,
          difficultyLevel: selectedLevel !== 'all' ? selectedLevel : undefined,
          isFreeCertificate:
            freeCourseMode === 'free-with-certificate'
              ? true
              : freeCourseMode === 'free-only'
                ? false
                : undefined,
          page: currentPage,
          limit: COURSES_PAGE_SIZE,
        },
        locale,
        signal,
      );
      const mapped = result.data
        .map((dto) => mapCourse(dto).imported)
        .filter((item): item is ImportedCourse => Boolean(item));
      setCachedPage(livePageKey, mapped, result.total);
      return { data: mapped, total: result.total, nextCursor: null };
    },
  );

  const importedCourses = !isLiveApi
    ? initialImportedCourses
    : liveCatalog.rows.length > 0
      ? liveCatalog.rows
      : cachedPage
        ? cachedPage.rows
        : liveCatalog.rows;
  const effectiveLiveTotal = liveCatalog.total ?? cachedPage?.total ?? null;
  const isLiveLoading = isLiveApi && (!initialMajorResolved || (liveCatalog.busy && importedCourses.length === 0));
  const isLiveError = isLiveApi && Boolean(liveCatalog.error) && importedCourses.length === 0;
  const distinct = (values: string[]) => [...new Set(values.filter(Boolean))].sort((a,b)=>a.localeCompare(b,'ar'));

  const PLATFORM_FILTER_OPTIONS = useMemo(() => {
    if (isLiveApi && facets && facets.platforms.length > 0) {
      return facets.platforms
        .map((item) => ({
          value: item.value,
          clean: cleanFilterLabel(item.value),
          count: item.count,
        }))
        .filter((item) => isCleanFilterOption(item.clean, 60))
        .sort(
          (a, b) =>
            rankCoursePlatformPrestige(a.clean) - rankCoursePlatformPrestige(b.clean) ||
            b.count - a.count ||
            a.clean.localeCompare(b.clean),
        )
        .map((item) => ({
          value: item.value,
          label: `${item.clean} (${item.count})`,
        }));
    }
    const base = (
      isLiveApi
        ? distinct(importedCourses.map((c) => cleanFilterLabel(c.platform ?? c.provider)))
        : distinct([
            ...importedCourses.map((c) => cleanFilterLabel(c.platform ?? c.provider)),
            'Harvard CS50',
            'Microsoft Learn',
            'Google Cloud Skills',
            'Stanford Medicine',
            'freeCodeCamp',
            'Saylor Academy',
            'Coursera',
            'edX',
          ])
    )
      .filter((platform) => isCleanFilterOption(platform, 60))
      .sort((a, b) => rankCoursePlatformPrestige(a) - rankCoursePlatformPrestige(b) || a.localeCompare(b));
    return base.map((platform) => ({ value: platform, label: platform }));
  }, [isLiveApi, facets, importedCourses]);

  const ACADEMIC_FIELD_OPTIONS = useMemo(() => {
    if (isLiveApi && facets && facets.academicFields.length > 0) {
      return facets.academicFields
        .map((item) => {
          const shortLabel = cleanFilterLabel(
            locale === 'en' ? item.labelEn || item.labelAr : item.labelAr || item.labelEn,
          );
          return {
            value: item.id,
            label: `${shortLabel} (${item.count})`,
            shortLabel,
            labelEn: item.labelEn,
            count: item.count,
          };
        })
        .filter((item) => isCleanFilterOption(item.shortLabel, 60))
        .sort(
          (a, b) =>
            rankAcademicFieldPopularity(a.shortLabel, a.labelEn) -
              rankAcademicFieldPopularity(b.shortLabel, b.labelEn) ||
            b.count - a.count ||
            a.shortLabel.localeCompare(b.shortLabel, locale),
        );
    }
    const protoFields = [...new Map([
      ...importedCourses.map((course) => {
        const clean = cleanFilterLabel(course.field);
        return { value: `field:${clean}`, label: clean, shortLabel: clean };
      }),
      ...(!isLiveApi
        ? [
            { value: 'field:الطب والعلوم الصحية', label: 'الطب والعلوم الصحية', shortLabel: 'الطب والعلوم الصحية' },
            { value: 'field:الذكاء الاصطناعي وعلوم البيانات', label: 'الذكاء الاصطناعي وعلوم البيانات', shortLabel: 'الذكاء الاصطناعي وعلوم البيانات' },
            { value: 'field:البرمجة وتطوير البرمجيات', label: 'البرمجة وتطوير البرمجيات', shortLabel: 'البرمجة وتطوير البرمجيات' },
            { value: 'field:الأمن السيبراني والشبكات', label: 'الأمن السيبراني والشبكات', shortLabel: 'الأمن السيبراني والشبكات' },
            { value: 'field:التسويق الرقمي والأعمال', label: 'التسويق الرقمي والأعمال', shortLabel: 'التسويق الرقمي والأعمال' },
            { value: 'field:إدارة المشاريع والقيادة', label: 'إدارة المشاريع والقيادة', shortLabel: 'إدارة المشاريع والقيادة' },
          ]
        : []),
    ].filter((opt) => isCleanFilterOption(opt.shortLabel, 60)).map((opt) => [opt.value, opt])).values()];
    return protoFields.sort(
      (a, b) =>
        rankAcademicFieldPopularity(a.shortLabel) - rankAcademicFieldPopularity(b.shortLabel) ||
        a.shortLabel.localeCompare(b.shortLabel, locale),
    );
  }, [isLiveApi, facets, importedCourses, locale]);

  const RELATED_MAJOR_OPTIONS = useMemo(() => {
    if (isLiveApi && facets) {
      return facets.majors
        .map((item) => {
          const shortLabel = cleanFilterLabel(
            locale === 'en' ? item.labelEn || item.labelAr : item.labelAr || item.labelEn,
          );
          return {
            value: item.id,
            label: `${shortLabel} (${item.count})`,
            shortLabel,
            labelEn: item.labelEn,
            count: item.count,
          };
        })
        .filter((item) => isCleanFilterOption(item.shortLabel, 54))
        .sort(
          (a, b) =>
            rankMajorPopularity(a.shortLabel, a.labelEn) -
              rankMajorPopularity(b.shortLabel, b.labelEn) ||
            b.count - a.count ||
            a.shortLabel.localeCompare(b.shortLabel, locale),
        );
    }
    const protoMajors = [...new Map(
      importedCourses
        .flatMap((course) => course.relatedMajors ?? [])
        .filter((major) => major.id && isCleanFilterOption(major.name, 54))
        .map((major) => {
          const clean = cleanFilterLabel(major.name);
          return [major.id!, { value: major.id!, label: clean, shortLabel: clean }];
        }),
    ).values()];
    return protoMajors.sort(
      (a, b) =>
        rankMajorPopularity(a.shortLabel) - rankMajorPopularity(b.shortLabel) ||
        a.shortLabel.localeCompare(b.shortLabel, locale),
    );
  }, [isLiveApi, facets, importedCourses, locale]);

  const selectedMajorLabel = useMemo(() => {
    if (selectedMajor === 'all') return '';
    return (
      RELATED_MAJOR_OPTIONS.find((item) => item.value === selectedMajor)?.shortLabel ||
      (locale === 'en' ? initialMajor?.nameEn || initialMajor?.nameAr : initialMajor?.nameAr || initialMajor?.nameEn) ||
      selectedMajor
    );
  }, [selectedMajor, RELATED_MAJOR_OPTIONS, locale, initialMajor]);

  const LANGUAGE_OPTIONS = useMemo(() => {
    if (isLiveApi && facets && facets.languages.length > 0) {
      return facets.languages
        .map((item) => {
          const shortLabel = cleanFilterLabel(formatCourseLanguageLabel(item.value, locale));
          return {
            value: item.value,
            label: `${shortLabel} (${item.count})`,
            shortLabel,
          };
        })
        .filter((item) => isCleanFilterOption(item.shortLabel, 36));
    }
    const raw = (
      isLiveApi
        ? distinct(importedCourses.map((c) => cleanFilterLabel(c.language)))
        : distinct([...importedCourses.map((c) => cleanFilterLabel(c.language)), 'الإنجليزية', 'العربية', 'الفرنسية', 'الألمانية', 'الصينية'])
    ).filter((lang) => isCleanFilterOption(lang, 36));
    return raw.map((lang) => ({ value: lang, label: lang, shortLabel: lang }));
  }, [isLiveApi, facets, importedCourses, locale]);

  const LEVEL_OPTIONS = useMemo(() => {
    if (isLiveApi && facets && facets.levels.length > 0) {
      return facets.levels.map((item) => ({
        value: item.value,
        label: `${formatCourseLevelLabel(item.value, locale)} (${item.count})`,
        shortLabel: formatCourseLevelLabel(item.value, locale),
      }));
    }
    const raw = isLiveApi
      ? distinct(importedCourses.map((c) => c.level))
      : distinct([...importedCourses.map((c) => c.level), 'مبتدئ', 'متوسط', 'متقدم', 'جميع المستويات']);
    return raw.map((lvl) => ({ value: lvl, label: lvl, shortLabel: lvl }));
  }, [isLiveApi, facets, importedCourses, locale]);

  const CERTIFICATE_OPTIONS = ['شهادة إتمام مجانية', 'بدون شهادة مجانية'];

  const advancedFiltersCount = useMemo(
    () =>
      [selectedField, selectedMajor, selectedLanguage, selectedLevel, selectedCertificate].filter(
        (value) => value !== 'all',
      ).length,
    [selectedField, selectedMajor, selectedLanguage, selectedLevel, selectedCertificate],
  );

  const activeFiltersCount =
    (freeCourseMode !== 'all' ? 1 : 0) +
    (selectedPlatform !== 'all' ? 1 : 0) +
    advancedFiltersCount;

  const resetFilters = () => {
    setFreeCourseMode('all');
    setSelectedPlatform('all');
    setSelectedField('all');
    setSelectedMajor('all');
    setSelectedLanguage('all');
    setSelectedLevel('all');
    setSelectedCertificate('all');
  };

  const selectedFreeCourseLabel =
    FREE_COURSE_OPTIONS.find((option) => option.value === freeCourseMode)?.label ?? 'public_course_type';

  const visibleImportedCourses = useMemo(() => {
    if (isLiveApi) {
      if (selectedCertificate === 'all') return importedCourses;
      return importedCourses.filter((course) => {
        const certificate = course.certificateType;
        return selectedCertificate === 'بدون شهادة مجانية'
          ? !course.freeCertificate
          : certificate === selectedCertificate;
      });
    }

    const query = searchQuery.trim().toLowerCase();

    return importedCourses.filter((course) => {
      if (query) {
        const { titleAr, titleEn } = resolveCourseBilingualTitle(course);
        const searchable = [course.title, titleAr, titleEn, course.provider, course.platform, course.field, course.language, course.level, ...(course.relatedMajors ?? []).map(m=>m.name)]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(query)) return false;
      }

      if (freeCourseMode === 'free-with-certificate' && (!course.studyFree || !course.freeCertificate)) return false;
      if (freeCourseMode === 'free-only' && (!course.studyFree || course.freeCertificate)) return false;
      if (selectedPlatform !== 'all' && (course.platform ?? course.provider) !== selectedPlatform) return false;
      if (selectedField !== 'all' && `field:${course.field}` !== selectedField) return false;
      if (selectedMajor !== 'all' && !(course.relatedMajors ?? []).some((major) => major.id === selectedMajor)) return false;
      if (selectedLanguage !== 'all' && course.language !== selectedLanguage) return false;
      if (selectedLevel !== 'all' && course.level !== selectedLevel) return false;

      if (selectedCertificate !== 'all') {
        const certificate = course.certificateType;
        const matchesCertificate = selectedCertificate === 'بدون شهادة مجانية' ? !course.freeCertificate : certificate === selectedCertificate;
        if (!matchesCertificate) return false;
      }

      return true;
    });
  }, [
    isLiveApi,
    importedCourses,
    searchQuery,
    freeCourseMode,
    selectedPlatform,
    selectedField,
    selectedMajor,
    selectedLanguage,
    selectedLevel,
    selectedCertificate,
  ]);

  const totalCount = isLiveApi && selectedCertificate === 'all'
    ? (effectiveLiveTotal ?? visibleImportedCourses.length)
    : visibleImportedCourses.length;
  const totalPages = Math.max(1, Math.ceil(totalCount / COURSES_PAGE_SIZE));
  const safeCurrentPage = Math.min(Math.max(1, currentPage), totalPages);
  const paginatedImportedCourses = useMemo(() => {
    if (isLiveApi) return visibleImportedCourses;
    const start = (safeCurrentPage - 1) * COURSES_PAGE_SIZE;
    return visibleImportedCourses.slice(start, start + COURSES_PAGE_SIZE);
  }, [isLiveApi, visibleImportedCourses, safeCurrentPage]);

  const handleSelectCourse = (course: ImportedCourse) => {
    writeSavedCoursesViewState({
      page: safeCurrentPage,
      searchQuery,
      selectedField,
      selectedMajor,
      selectedPlatform,
      freeCourseMode,
      selectedLanguage,
      selectedLevel,
      selectedCertificate,
      lastCourseId: course.id,
    });
    onSelectCourse?.(course);
  };

  useEffect(() => {
    const targetId = pendingScrollCourseIdRef.current;
    if (!targetId || paginatedImportedCourses.length === 0) return;
    if (!paginatedImportedCourses.some((item) => item.id === targetId)) return;
    pendingScrollCourseIdRef.current = null;
    writeSavedCoursesViewState({
      page: safeCurrentPage,
      searchQuery,
      selectedField,
      selectedMajor,
      selectedPlatform,
      freeCourseMode,
      selectedLanguage,
      selectedLevel,
      selectedCertificate,
    });
    const frame = window.requestAnimationFrame(() => {
      const card = document.querySelector(`[data-course-id="${CSS.escape(targetId)}"]`) as HTMLElement | null;
      card?.scrollIntoView({ behavior: 'auto', block: 'center' });
    });
    return () => window.cancelAnimationFrame(frame);
  }, [
    paginatedImportedCourses,
    safeCurrentPage,
    searchQuery,
    selectedField,
    selectedMajor,
    selectedPlatform,
    freeCourseMode,
    selectedLanguage,
    selectedLevel,
    selectedCertificate,
  ]);

  return (
    <div
      className="min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] text-[#203442] dark:text-[#EDF5F5] pb-24 font-['Cairo',sans-serif] select-none mn-panel dark:[--mn-border:rgba(126,174,229,0.28)]"
      dir={publicDir}
    >
      {/* HERO — compact balanced visual language matching Scholarships & Majors */}
      <div className="relative mn-search-hero mn-section-hero-unified text-white px-3 sm:px-4 pt-2.5 pb-2.5 sm:pt-4 sm:pb-3 overflow-hidden shadow-xs mn-inverse">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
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

        <div className="max-w-md sm:max-w-xl md:max-w-3xl lg:max-w-4xl mx-auto text-center relative z-10 space-y-1.5 sm:space-y-2 md:space-y-3 pt-0.5 md:pt-2">
          <div className="flex justify-center">
            <Sparkles className="h-4.5 w-4.5 sm:h-5 sm:w-5 md:h-6 md:w-6 text-[#DFC276] drop-shadow-[0_0_8px_rgba(223,194,118,0.75)]" aria-hidden="true" />
          </div>

          <div className="space-y-0.5 md:space-y-1">
            <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-white font-['Cairo',sans-serif] tracking-tight leading-tight">
              {publicT('public_courses')}{' '}<span className="text-[#DFC276]">{publicT('public_worldwide')}</span>
            </h1>

            <div className="flex justify-center pt-0.5 pb-0.5">
              <div className="w-10 md:w-14 h-0.5 bg-gradient-to-r from-[#C6A44E] via-[#DFC276] to-[#DFC276] rounded-full" />
            </div>

            <p className="text-[12px] sm:text-[13.5px] md:text-[15px] text-[#DDEFF2] font-medium font-['Cairo',sans-serif] leading-relaxed max-w-md md:max-w-2xl mx-auto px-2 line-clamp-2">
              {publicT('public_search_free_courses_from_leading_global_platforms_and')}
            </p>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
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
                onChange={(event) => setSearchQuery(event.target.value)}
                placeholder={publicT('public_enter_a_course_name_domain_or_platform')}
                className="flex-1 min-w-0 py-[4.5px] sm:py-1.5 px-1 bg-transparent text-[#203442] dark:text-[#EDF5F5] text-[11.5px] md:text-[13px] font-semibold placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] placeholder:text-[11px] md:placeholder:text-[12.5px] placeholder:font-medium placeholder:font-['Cairo',sans-serif] focus:outline-none text-start font-['Cairo',sans-serif]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setDebouncedSearch('');
                  }}
                  className="p-1 text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white cursor-pointer shrink-0"
                  title={publicT('public_clear_search')}
                  aria-label={publicT('public_clear_search')}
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
              onClick={resetFilters}
              className="text-[10px] md:text-xs font-bold text-[#142B5F] dark:text-[#DFC276] bg-white/95 dark:bg-[#10264A]/95 hover:bg-white dark:hover:bg-[#152E56] border border-[#142B5F]/15 dark:border-[#DFC276]/30 px-2.5 md:px-3.5 py-0.5 md:py-1 rounded-full shadow-xs transition-colors flex items-center gap-1 cursor-pointer font-['Cairo',sans-serif]"
            >
              <RotateCcw className="w-3 h-3 text-[#0E7C86] dark:text-[#34BFC9]" />
              <span>{publicT('public_reset_filters')}{activeFiltersCount})</span>
            </button>
          </div>
        )}

        {/* 3 balanced filter tiles matching Scholarships & Majors */}
        <div className="max-w-md md:max-w-2xl mx-auto mn-inline-gutter mt-2 sm:mt-2.5 md:mt-3.5 relative z-20 pb-0 md:pb-1">
          <div className="grid grid-cols-3 gap-2 md:gap-3.5">
            {/* 1. تصفية */}
            <button
              type="button"
              onClick={() => {
                setShowAdvancedFilters((current) => {
                  const next = !current;
                  setOpenFilterModal(null);
                  return next;
                });
              }}
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                showAdvancedFilters
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : advancedFiltersCount > 0
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif]`}
            >
              <div className="min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <SlidersHorizontal className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${advancedFiltersCount > 0 ? 'text-[#DFC276] dark:text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#34BFC9]'}`} />
                <span className="min-w-0 truncate">{advancedFiltersCount > 0 ? publicT('public_filter_count', { v0: advancedFiltersCount }) : publicT('public_filter')}</span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${showAdvancedFilters ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </button>

            {/* 2. المنصة */}
            <button
              type="button"
              onClick={() => {
                setShowAdvancedFilters(false);
                setOpenFilterModal((prev) => (prev === 'platform' ? null : 'platform'));
              }}
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                openFilterModal === 'platform'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : selectedPlatform !== 'all'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif]`}
            >
              <div className="min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <Globe2 className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${selectedPlatform !== 'all' ? 'text-[#DFC276] dark:text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#34BFC9]'}`} />
                <span className="min-w-0 truncate">{selectedPlatform === 'all' ? publicT('public_platform') : selectedPlatform}</span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${openFilterModal === 'platform' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </button>

            {/* 3. نوع الدورة */}
            <button
              type="button"
              onClick={() => {
                setShowAdvancedFilters(false);
                setOpenFilterModal((prev) => (prev === 'courseType' ? null : 'courseType'));
              }}
              className={`relative min-w-0 overflow-hidden bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                openFilterModal === 'courseType'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-1 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : freeCourseMode !== 'all'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#34BFC9]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif]`}
            >
              <div className="min-w-0 flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full">
                <Award className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${freeCourseMode !== 'all' ? 'text-[#DFC276] dark:text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#34BFC9]'}`} />
                <span className="min-w-0 truncate">{freeCourseMode === 'all' ? publicT('public_course_type') : publicT(selectedFreeCourseLabel)}</span>
              </div>
              <ChevronDown className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${openFilterModal === 'courseType' ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Official Gold Divider Ribbon */}
      <div className="w-full h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45 dark:from-[#C6A44E]/30 dark:via-[#DFC276]/65 dark:to-[#DFC276]/30 mb-3 md:mb-5" />

      {/* Inline Attached Quick Filter Panels */}
      <PublicInlineFilterPanel
        isOpen={!showAdvancedFilters && openFilterModal === 'platform'}
        onClose={() => setOpenFilterModal(null)}
        title={publicT('public_choose_platform')}
        icon={Globe2}
        selectedValue={selectedPlatform}
        onSelect={setSelectedPlatform}
        dir={publicDir}
        options={[
          { value: 'all', label: publicT('public_all_platforms') },
          ...PLATFORM_FILTER_OPTIONS,
        ]}
      />

      <PublicInlineFilterPanel
        isOpen={!showAdvancedFilters && openFilterModal === 'courseType'}
        onClose={() => setOpenFilterModal(null)}
        title={publicT('public_choose_course_type')}
        icon={Award}
        selectedValue={freeCourseMode}
        onSelect={(val) => setFreeCourseMode(val as FreeCourseMode)}
        dir={publicDir}
        options={FREE_COURSE_OPTIONS.map((option) => ({
          value: option.value,
          label: publicT(option.label),
        }))}
      />

      {/* Inline Attached Smart Advanced Filter Panel (Collapsed Accordions by Default) */}
      {showAdvancedFilters && (
        <div className="w-full max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1.5 sm:px-2 md:px-4 -mt-1.5 sm:-mt-2.5 mb-2.5 sm:mb-3">
          <div className="relative overflow-hidden bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 rounded-xl shadow-[0_1px_6px_rgba(20,43,95,0.035)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.2)] px-2.5 py-2 sm:px-3.5 sm:py-2.5 font-['Cairo',sans-serif] mn-panel">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#0E7C86]/45 to-transparent"
            />
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="relative w-6 h-6 rounded-md bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 overflow-hidden">
                  <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 bg-[#DFC276] rounded-bl-[3px]" />
                  <SlidersHorizontal className="w-3 h-3 relative z-10" />
                </span>
                <h4 className="text-[11px] sm:text-[12px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                  {publicT('public_filter')}
                </h4>
              </div>
              <button
                type="button"
                onClick={() => {
                  setShowAdvancedFilters(false);
                  setOpenFilterModal(null);
                }}
                aria-label={publicT('public_close')}
                className="w-6 h-6 !min-h-[24px] rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86] hover:text-[#0E7C86] flex items-center justify-center transition-colors cursor-pointer active:scale-95 shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            <div className="space-y-1.5">
              {/* 1. Primary Academic Field Accordion */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setOpenFilterModal((prev) => (prev === 'field' ? null : 'field'))}
                  className={`w-full !min-h-[34px] flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                    openFilterModal === 'field'
                      ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent'
                      : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#EDF5F5] border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Layers3 className={`w-3.5 h-3.5 shrink-0 ${openFilterModal === 'field' ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`} />
                    <span className="text-[10.5px] sm:text-[11px] font-bold truncate">
                      {locale === 'ar' ? 'المجال الأكاديمي (الأساسي)' : 'Academic Field (Primary)'}
                    </span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {selectedField !== 'all' && (
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[120px] ${openFilterModal === 'field' ? 'bg-white/15 text-[#DFC276]' : 'bg-[#0E7C86]/10 text-[#0E7C86] dark:bg-[#38C6D4]/15 dark:text-[#38C6D4]'}`}>
                        {ACADEMIC_FIELD_OPTIONS.find((option) => option.value === selectedField)?.shortLabel || selectedField}
                      </span>
                    )}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${openFilterModal === 'field' ? 'rotate-180 text-[#DFC276]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
                  </span>
                </button>
                {openFilterModal === 'field' && (
                  <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-1.5">
                    <div className="max-h-[204px] overflow-y-auto overscroll-contain grid grid-cols-2 sm:grid-cols-3 gap-1.5 py-0.5 pe-0.5">
                      {[
                        {
                          value: 'all',
                          label: locale === 'ar' ? 'جميع المجالات الأكاديمية' : 'All Academic Fields',
                        },
                        ...ACADEMIC_FIELD_OPTIONS,
                      ].map((opt) => {
                        const isSelected = selectedField === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setSelectedField(opt.value);
                              setSelectedMajor('all');
                              setOpenFilterModal(null);
                            }}
                            className={`min-w-0 w-full overflow-hidden !min-h-[36px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                              isSelected
                                ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                                : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                            }`}
                          >
                            <span className="min-w-0 flex-1 leading-tight line-clamp-2 break-words">{opt.label}</span>
                            {isSelected ? <Check className="w-3 h-3 text-[#38C6D4] shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Secondary Dependent Related Major Accordion */}
              {RELATED_MAJOR_OPTIONS.length > 0 && (
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setOpenFilterModal((prev) => (prev === 'major' ? null : 'major'))}
                    className={`w-full !min-h-[34px] flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                      openFilterModal === 'major'
                        ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent'
                        : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#EDF5F5] border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <BookOpen className={`w-3.5 h-3.5 shrink-0 ${openFilterModal === 'major' ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`} />
                      <span className="text-[10.5px] sm:text-[11px] font-bold truncate">
                        {selectedField !== 'all'
                          ? (locale === 'ar' ? 'التخصص المرتبط (ضمن المجال المحدد)' : 'Related Major (within field)')
                          : (locale === 'ar' ? 'التخصص المرتبط (اختياري)' : 'Related Major (optional)')}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {selectedMajor !== 'all' && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[120px] ${openFilterModal === 'major' ? 'bg-white/15 text-[#DFC276]' : 'bg-[#0E7C86]/10 text-[#0E7C86] dark:bg-[#38C6D4]/15 dark:text-[#38C6D4]'}`}>
                          {RELATED_MAJOR_OPTIONS.find((option) => option.value === selectedMajor)?.shortLabel || selectedMajor}
                        </span>
                      )}
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${openFilterModal === 'major' ? 'rotate-180 text-[#DFC276]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
                    </span>
                  </button>
                  {openFilterModal === 'major' && (
                    <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-1.5">
                      <div className="max-h-[204px] overflow-y-auto overscroll-contain grid grid-cols-2 sm:grid-cols-3 gap-1.5 py-0.5 pe-0.5">
                        {[
                          {
                            value: 'all',
                            label: locale === 'ar' ? 'جميع التخصصات المرتبطة' : 'All Related Majors',
                          },
                          ...RELATED_MAJOR_OPTIONS,
                        ].map((opt) => {
                          const isSelected = selectedMajor === opt.value;
                          return (
                            <button
                              key={opt.value}
                              type="button"
                              onClick={() => {
                                setSelectedMajor(opt.value);
                                setOpenFilterModal(null);
                              }}
                              className={`min-w-0 w-full overflow-hidden !min-h-[36px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                                isSelected
                                  ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                                  : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                              }`}
                            >
                              <span className="min-w-0 flex-1 leading-tight line-clamp-2 break-words">{opt.label}</span>
                              {isSelected ? <Check className="w-3 h-3 text-[#38C6D4] shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Language Accordion */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setOpenFilterModal((prev) => (prev === 'language' ? null : 'language'))}
                  className={`w-full !min-h-[34px] flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                    openFilterModal === 'language'
                      ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent'
                      : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#EDF5F5] border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Languages className={`w-3.5 h-3.5 shrink-0 ${openFilterModal === 'language' ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`} />
                    <span className="text-[10.5px] sm:text-[11px] font-bold truncate">{publicT('public_language')}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {selectedLanguage !== 'all' && (
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[90px] ${openFilterModal === 'language' ? 'bg-white/15 text-[#DFC276]' : 'bg-[#0E7C86]/10 text-[#0E7C86] dark:bg-[#38C6D4]/15 dark:text-[#38C6D4]'}`}>
                        {LANGUAGE_OPTIONS.find((opt) => opt.value === selectedLanguage)?.shortLabel || selectedLanguage}
                      </span>
                    )}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${openFilterModal === 'language' ? 'rotate-180 text-[#DFC276]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
                  </span>
                </button>
                {openFilterModal === 'language' && (
                  <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-1.5">
                    <div className="max-h-[188px] overflow-y-auto overscroll-contain grid grid-cols-2 sm:grid-cols-3 gap-1.5 py-0.5 pe-0.5">
                      {[{ value: 'all', label: publicT('public_all_languages') }, ...LANGUAGE_OPTIONS].map((opt) => {
                        const isSelected = selectedLanguage === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setSelectedLanguage(opt.value);
                              setOpenFilterModal(null);
                            }}
                            className={`min-w-0 w-full overflow-hidden !min-h-[32px] flex items-center justify-between gap-1 px-2 py-1 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                              isSelected
                                ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                                : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                            }`}
                          >
                            <span className="min-w-0 flex-1 leading-snug break-words">{opt.label}</span>
                            {isSelected ? <Check className="w-3 h-3 text-[#38C6D4] shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Level Accordion */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setOpenFilterModal((prev) => (prev === 'level' ? null : 'level'))}
                  className={`w-full !min-h-[34px] flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                    openFilterModal === 'level'
                      ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent'
                      : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#EDF5F5] border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <GraduationCap className={`w-3.5 h-3.5 shrink-0 ${openFilterModal === 'level' ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`} />
                    <span className="text-[10.5px] sm:text-[11px] font-bold truncate">{publicT('public_level')}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {selectedLevel !== 'all' && (
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[90px] ${openFilterModal === 'level' ? 'bg-white/15 text-[#DFC276]' : 'bg-[#0E7C86]/10 text-[#0E7C86] dark:bg-[#38C6D4]/15 dark:text-[#38C6D4]'}`}>
                        {LEVEL_OPTIONS.find((opt) => opt.value === selectedLevel)?.shortLabel || selectedLevel}
                      </span>
                    )}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${openFilterModal === 'level' ? 'rotate-180 text-[#DFC276]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
                  </span>
                </button>
                {openFilterModal === 'level' && (
                  <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-1.5">
                    <div className="max-h-[188px] overflow-y-auto overscroll-contain grid grid-cols-2 sm:grid-cols-3 gap-1.5 py-0.5 pe-0.5">
                      {[{ value: 'all', label: publicT('public_all_levels') }, ...LEVEL_OPTIONS].map((opt) => {
                        const isSelected = selectedLevel === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setSelectedLevel(opt.value);
                              setOpenFilterModal(null);
                            }}
                            className={`min-w-0 w-full overflow-hidden !min-h-[32px] flex items-center justify-between gap-1 px-2 py-1 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                              isSelected
                                ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                                : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                            }`}
                          >
                            <span className="min-w-0 flex-1 leading-snug break-words">{opt.label}</span>
                            {isSelected ? <Check className="w-3 h-3 text-[#38C6D4] shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Certificate Accordion */}
              <div className="space-y-1">
                <button
                  type="button"
                  onClick={() => setOpenFilterModal((prev) => (prev === 'certificate' ? null : 'certificate'))}
                  className={`w-full !min-h-[34px] flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                    openFilterModal === 'certificate'
                      ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent'
                      : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#EDF5F5] border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                  }`}
                >
                  <span className="flex items-center gap-1.5 min-w-0">
                    <Award className={`w-3.5 h-3.5 shrink-0 ${openFilterModal === 'certificate' ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`} />
                    <span className="text-[10.5px] sm:text-[11px] font-bold truncate">{publicT('public_certificate_type')}</span>
                  </span>
                  <span className="flex items-center gap-1.5 shrink-0">
                    {selectedCertificate !== 'all' && (
                      <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[90px] ${openFilterModal === 'certificate' ? 'bg-white/15 text-[#DFC276]' : 'bg-[#0E7C86]/10 text-[#0E7C86] dark:bg-[#38C6D4]/15 dark:text-[#38C6D4]'}`}>
                        {selectedCertificate}
                      </span>
                    )}
                    <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${openFilterModal === 'certificate' ? 'rotate-180 text-[#DFC276]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
                  </span>
                </button>
                {openFilterModal === 'certificate' && (
                  <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-1.5">
                    <div className="max-h-[188px] overflow-y-auto overscroll-contain grid grid-cols-2 sm:grid-cols-3 gap-1.5 py-0.5 pe-0.5">
                      {[{ value: 'all', label: publicT('public_all_certificate_types') }, ...CERTIFICATE_OPTIONS.map((certificate) => ({ value: certificate, label: certificate }))].map((opt) => {
                        const isSelected = selectedCertificate === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setSelectedCertificate(opt.value);
                              setOpenFilterModal(null);
                            }}
                            className={`min-w-0 w-full overflow-hidden !min-h-[36px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                              isSelected
                                ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                                : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                            }`}
                          >
                            <span className="min-w-0 flex-1 leading-tight line-clamp-2 break-words">{opt.label}</span>
                            {isSelected ? <Check className="w-3 h-3 text-[#38C6D4] shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* External Course Cards */}
      <div ref={resultsRef} />
      {visibleImportedCourses.length > 0 ? (
        <section className="max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1 sm:px-2 md:px-4 pt-1 pb-5 space-y-3 md:space-y-4">
          {selectedMajor !== 'all' && (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-[#0E7C86]/30 bg-[#DDEFF2]/65 dark:bg-[#0E7C86]/15 px-3 py-2 text-[11px] sm:text-xs font-bold text-[#142B5F] dark:text-[#EDF5F5]">
              <div className="flex items-center gap-2 min-w-0">
                <GraduationCap className="w-4 h-4 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                <span className="truncate">
                  {locale === 'en'
                    ? `Filtered by related major: ${selectedMajorLabel}`
                    : `التخصص المرتبط المُفعّل: ${selectedMajorLabel}`}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMajor('all')}
                className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/15 px-2 py-1 text-[10px] font-bold text-[#142B5F] dark:text-[#DDEFF2] hover:border-[#0E7C86] cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
                <span>{locale === 'en' ? 'Clear' : 'إزالة'}</span>
              </button>
            </div>
          )}
          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-semibold text-xs sm:text-sm md:text-base font-['Cairo',sans-serif]">
              <BookOpen className="w-3.5 h-3.5 md:w-4.5 md:h-4.5 text-[#0E7C86] dark:text-[#34BFC9]" />
              <span>{publicT('public_courses')} ({totalCount})</span>
            </div>
            <span className="inline-flex items-center gap-1 text-[10px] sm:text-[11px] md:text-xs font-bold text-[#0E7C86] dark:text-[#7FD4DE] bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 px-2.5 md:px-3 py-0.5 md:py-1 rounded-full border border-[#0E7C86]/20 dark:border-[#34BFC9]/25 font-['Cairo',sans-serif]">
              <Globe2 className="w-2.5 h-2.5 md:w-3 md:h-3 text-[#0E7C86] dark:text-[#34BFC9]" />
              <span>{publicT('public_global_platforms')}</span>
            </span>
          </div>

          <div className="flex flex-col gap-2.5 sm:gap-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 items-stretch">
            {paginatedImportedCourses.map((course) => {
              const { titleAr, titleEn } = resolveCourseBilingualTitle(course);
              const certificateLabel = course.freeCertificate
                ? 'شهادة مجانية'
                : 'بدون شهادة مجانية';

              return (
                <article
                  key={course.id}
                  data-course-id={course.id}
                  onClick={() => handleSelectCourse(course)}
                  className="group relative w-full min-w-0 max-w-full overflow-hidden rounded-r-[4px] rounded-l-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 border-r-3 border-r-[#142B5F] dark:border-r-[#DFC276] hover:border-[#142B5F]/28 dark:hover:border-[#38C6D4]/75 bg-white dark:bg-[#10264A] shadow-[0_4px_16px_rgba(20,43,95,0.04)] hover:shadow-[0_8px_24px_rgba(20,43,95,0.08)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.28)] transition-all duration-150 active:scale-[0.985] cursor-pointer h-full flex flex-col justify-between p-2.5 sm:p-3 md:p-4 gap-2 sm:gap-2.5 mn-panel"
                >
                  {/* Header Row: Circular Full-Bleed Provider Logo + Short Title + Favorite */}
                  <div className="flex items-center justify-between gap-2 w-full min-w-0">
                    <div className="flex items-center gap-2 sm:gap-2.5 min-w-0 flex-1 overflow-hidden">
                      <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-full overflow-hidden bg-white border border-[#142B5F]/18 dark:border-white/15 shadow-2xs shrink-0 flex items-center justify-center">
                        <CourseProviderLogo provider={course.provider} className="w-full h-full" />
                      </div>

                      <div className="min-w-0 flex-1 overflow-hidden text-start">
                        <h2
                          title={titleAr}
                          className="line-clamp-2 break-words max-w-full text-[11.5px] sm:text-[12.5px] md:text-[13.5px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif]"
                        >
                          {shortenCourseCardTitle(titleAr)}
                        </h2>
                        {titleEn && (
                          <p
                            dir="ltr"
                            title={titleEn}
                            className="mt-0.5 line-clamp-1 break-words max-w-full text-[9.5px] sm:text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif] text-right"
                          >
                            {shortenCourseCardTitle(titleEn)}
                          </p>
                        )}
                      </div>
                    </div>

                    {onToggleFavorite && (
                      <div className="shrink-0">
                        <FavoriteButton
                          active={favoriteIds.includes(course.id)}
                          onToggle={(event) => {
                            event.stopPropagation();
                            onToggleFavorite(course.id, {
                              title: course.title,
                              subtitle: [course.provider, course.language || course.level].filter(Boolean).join(' · '),
                              meta: course.field,
                              slug: course.slug || course.id,
                            });
                          }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Provider & Domain Ribbon */}
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 py-1.5">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <Layers3 className="h-3.5 w-3.5 shrink-0 text-[#0E7C86] dark:text-[#34BFC9]" />
                      <span className="truncate text-[10px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif]">
                        {course.field}
                      </span>
                    </div>

                    <div
                      dir={HAS_ARABIC_REGEX.test(course.provider || '') ? 'rtl' : 'ltr'}
                      className="shrink-0 inline-flex items-center gap-1 rounded-md bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 px-2 py-0.5 shadow-2xs"
                    >
                      <Building2 className="h-3 w-3 shrink-0 text-[#0E7C86] dark:text-[#34BFC9]" />
                      <span className="text-[9.5px] sm:text-[10px] font-bold text-[#142B5F] dark:text-[#E2ECF4] font-['Cairo',sans-serif]">
                        {course.provider}
                      </span>
                    </div>
                  </div>

                  {/* 2×2 Compact Info Grid: Row 1 = Free Course & Certificate, Row 2 = Language & Level */}
                  <div className="grid grid-cols-2 gap-1.5">
                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#0E7C86] dark:text-[#34BFC9]" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words">{course.studyFree ? 'دورة مجانية' : 'دورة مدفوعة'}</span>
                    </div>

                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel">
                      <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-[#0E7C86] dark:text-[#34BFC9]" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words">{certificateLabel}</span>
                    </div>

                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel">
                      <Languages className="h-3.5 w-3.5 shrink-0 text-[#0E7C86] dark:text-[#34BFC9]" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words">{course.language}</span>
                    </div>

                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif] mn-panel">
                      <GraduationCap className="h-3.5 w-3.5 shrink-0 text-[#0E7C86] dark:text-[#34BFC9]" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words">
                        {course.level && !course.level.includes('غير محدد') ? course.level : 'مبتدئ / متوسط'}
                      </span>
                    </div>
                  </div>

                  {/* Bottom Action Row */}
                  <div className="pt-1.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-center justify-between gap-2">
                    {course.duration ? (
                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 px-2.5 py-1 text-[10px] font-bold text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif]">
                        <Clock3 className="h-3 w-3 shrink-0 text-[#0E7C86] dark:text-[#34BFC9]" />
                        <span>{course.duration}</span>
                      </span>
                    ) : (
                      <span />
                    )}

                    <button
                      type="button"
                      onClick={(event) => {
                        event.stopPropagation();
                        handleSelectCourse(course);
                      }}
                      className="bg-[#142B5F] hover:bg-[#0E7C86] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] dark:hover:opacity-95 text-white dark:text-white border border-transparent dark:border-[#38C6D4]/35 rounded-lg px-3 py-1.5 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-2xs dark:shadow-[0_2px_10px_rgba(14,124,134,0.28)] mn-inverse"
                    >
                      <span className="text-[10px] sm:text-[11px] font-bold font-['Cairo',sans-serif] text-white dark:text-white">
                        {publicT('public_view_details')}
                      </span>
                      <ChevronLeft className="h-3.5 w-3.5 rotate-180 text-[#DFC276] dark:text-[#DFC276]" />
                    </button>
                  </div>
                </article>
              );
            })}

            <div className="col-span-full">
              <PublicCardsPagination
                currentPage={safeCurrentPage}
                totalPages={totalPages}
                onPageChange={(page) => {
                  pendingScrollCourseIdRef.current = null;
                  setCurrentPage(page);
                  writeSavedCoursesViewState({
                    page,
                    searchQuery,
                    selectedField,
                    selectedMajor,
                    selectedPlatform,
                    freeCourseMode,
                    selectedLanguage,
                    selectedLevel,
                    selectedCertificate,
                  });
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                dir={publicDir}
              />
            </div>
          </div>
        </section>
      ) : (
        <div className="max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1 sm:px-2 md:px-4 pt-2 pb-5">
          {isLiveLoading ? (
            <CatalogLoadingState
              label={locale === 'ar' ? 'جارٍ تحميل الدورات...' : 'Loading courses...'}
              count={6}
            />
          ) : (
            <div className="rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] p-6 text-center flex flex-col items-center justify-center gap-2 shadow-sm mn-panel ">
              <div className="w-10 h-10 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 flex items-center justify-center text-[#0E7C86] dark:text-[#34BFC9]">
                <BookOpen className="w-5 h-5" />
              </div>
              <h3 className="text-xs sm:text-sm font-bold text-[#142B5F] dark:text-[#EDF5F5] font-['Cairo',sans-serif]">
                {isLiveError
                  ? (locale === 'ar' ? 'تعذر تحميل الدورات حالياً' : 'Could not load courses')
                  : publicT('public_no_courses_match_the_current_filters')}
              </h3>
              {isLiveError && (
                <button
                  type="button"
                  onClick={liveCatalog.retry}
                  className="mt-1.5 px-4 py-1.5 bg-[#142B5F] hover:bg-[#0E7C86] text-white rounded-xl text-xs font-bold cursor-pointer transition-colors font-['Cairo',sans-serif]"
                >
                  {locale === 'ar' ? 'إعادة المحاولة' : 'Retry'}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

