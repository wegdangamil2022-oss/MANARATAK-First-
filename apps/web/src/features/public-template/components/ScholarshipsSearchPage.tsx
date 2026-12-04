import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import {
  Search,
  X,
  Heart,
  Calendar,
  ChevronLeft,
  ChevronDown,
  RotateCcw,
  GraduationCap,
  Coins,
  Globe2,
  Sparkles,
  SlidersHorizontal,
  BookOpen,
  Languages,
  Check,
} from 'lucide-react';
import { ApiClient, type PublicScholarshipFacetsDto } from '../../../api/client';
import { Scholarship, DegreeLevel, type FavoriteToggleMeta } from '../types';
import { mapPublicScholarshipDto, type PublicScholarshipDataStatus } from '../publicScholarshipDataSource';
import { useBoundedCatalog } from '../useBoundedCatalog';
import {
  cleanFilterLabel,
  isCleanFilterOption,
  rankMajorPopularity,
} from '../filterHygiene';
import {
  markCatalogCardOpened,
  readCatalogViewState,
  restoreCatalogScrollIfPending,
  writeCatalogViewState,
} from '../catalogViewStateCache';
import { PublicCardsPagination, usePaginatedCatalog } from './DetailUi';
import { CatalogLoadingState } from './CatalogLoadingState';
import { CountryFlagImage } from './CountryFlagImage';

interface ScholarshipsSearchPageProps {
  scholarships?: Scholarship[];
  onBack?: () => void;
  onSelectScholarship?: (scholarship: Scholarship) => void;
  favoriteIds?: string[];
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  initialCountryReferenceId?: string;
  initialMajor?: string;
  dataStatus?: PublicScholarshipDataStatus;
}

// Crisp World Flag renderer backed by all 250+ ISO-3166 flags
const ScholarshipCountryFlag: React.FC<{
  country: string;
  countryFlag?: string;
  scholarshipId?: string;
}> = ({ country, countryFlag, scholarshipId }) => (
  <CountryFlagImage
    countryId={scholarshipId || ''}
    countryName={country || ''}
    flagEmoji={countryFlag}
  />
);

let cachedScholarshipFacets: PublicScholarshipFacetsDto | null = null;

const SCHOLARSHIP_DEGREE_TO_CODE: Record<string, 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP'> = {
  بكالوريوس: 'BACHELOR',
  ماجستير: 'MASTER',
  دكتوراه: 'DOCTORATE',
  'زمالة أبحاث': 'FELLOWSHIP',
};

const UnifiedScholarshipsSearchPage: React.FC<ScholarshipsSearchPageProps> = ({
  scholarships = [],
  onBack,
  onSelectScholarship,
  favoriteIds = [],
  onToggleFavorite,
  initialCountryReferenceId,
  initialMajor,
  dataStatus = 'prototype',
}) => {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  const locale = language === 'en' ? 'en' : 'ar';
  const isLiveApi = dataStatus !== 'prototype';

  const savedView = useMemo(
    () =>
      readCatalogViewState<{
        searchQuery?: string;
        selectedCountry?: string;
        selectedMajor?: string;
        selectedFunding?: string;
        noIeltsOnly?: boolean;
        englishOnly?: boolean;
        selectedDegree?: string;
      }>('scholarships'),
    [],
  );

  // Applied Search & Filter State (preserved across detail-view navigation)
  const [searchQuery, setSearchQuery] = useState(savedView?.filters.searchQuery ?? '');
  const [debouncedSearch, setDebouncedSearch] = useState((savedView?.filters.searchQuery ?? '').trim());
  const [selectedCountry, setSelectedCountry] = useState(
    initialCountryReferenceId || savedView?.filters.selectedCountry || 'الكل',
  );
  const [selectedMajor, setSelectedMajor] = useState(
    initialMajor?.trim() || savedView?.filters.selectedMajor || 'الكل',
  );
  const [selectedFunding, setSelectedFunding] = useState(savedView?.filters.selectedFunding ?? 'الكل');
  const [noIeltsOnly, setNoIeltsOnly] = useState(savedView?.filters.noIeltsOnly ?? false);
  const [englishOnly, setEnglishOnly] = useState(savedView?.filters.englishOnly ?? false);
  const [selectedDegree, setSelectedDegree] = useState(savedView?.filters.selectedDegree ?? 'الكل');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedSearch(searchQuery.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  // Draft Filter State inside Smart Filter Modal (only applied when clicking "تطبيق الفلترة")
  const [draftCountry, setDraftCountry] = useState(
    initialCountryReferenceId || savedView?.filters.selectedCountry || 'الكل',
  );
  const [draftMajor, setDraftMajor] = useState(
    initialMajor || savedView?.filters.selectedMajor || 'الكل',
  );
  const [draftNoIelts, setDraftNoIelts] = useState(savedView?.filters.noIeltsOnly ?? false);
  const [draftEnglishOnly, setDraftEnglishOnly] = useState(savedView?.filters.englishOnly ?? false);

  // Inline attached filter drawer & exclusive accordion state (starts collapsed on mobile)
  const [openFilterTab, setOpenFilterTab] = useState<'smart' | 'degree' | 'funding' | null>(null);
  const isFilterOpen = openFilterTab === 'smart';
  const [activeAccordion, setActiveAccordion] = useState<'country' | 'major' | 'language' | null>(null);
  const [countrySearch, setCountrySearch] = useState('');
  const [majorSearch, setMajorSearch] = useState('');
  const [facets, setFacets] = useState<PublicScholarshipFacetsDto | null>(() => cachedScholarshipFacets);

  useEffect(() => {
    if (!isLiveApi || cachedScholarshipFacets) return;
    let active = true;
    const controller = new AbortController();
    void ApiClient.getScholarshipFacets(controller.signal)
      .then((res) => {
        cachedScholarshipFacets = res;
        if (active) setFacets(res);
      })
      .catch(() => {
        // Fallback smoothly to client-extracted clean options
      });
    return () => {
      active = false;
      controller.abort();
    };
  }, [isLiveApi]);

  const toggleSmartFilterPanel = () => {
    if (openFilterTab === 'smart') {
      setOpenFilterTab(null);
      return;
    }
    setDraftCountry(selectedCountry);
    setDraftMajor(selectedMajor);
    setDraftNoIelts(noIeltsOnly);
    setDraftEnglishOnly(englishOnly);
    setCountrySearch('');
    setMajorSearch('');
    setActiveAccordion(null);
    setOpenFilterTab('smart');
  };

  const toggleFilterTab = (tab: 'degree' | 'funding') => {
    setMajorSearch('');
    setOpenFilterTab((prev) => (prev === tab ? null : tab));
  };

  const applySmartFilters = () => {
    setSelectedCountry(draftCountry);
    setSelectedMajor(draftMajor);
    setNoIeltsOnly(draftNoIelts);
    setEnglishOnly(draftEnglishOnly);
    setOpenFilterTab(null);
  };

  const resetDraftFilters = () => {
    setDraftCountry('الكل');
    setDraftMajor('الكل');
    setDraftNoIelts(false);
    setDraftEnglishOnly(false);
    setMajorSearch('');
  };

  useEffect(() => {
    if (!initialCountryReferenceId) return;
    setSelectedCountry(initialCountryReferenceId);
    setSearchQuery('');
    setDebouncedSearch('');
  }, [initialCountryReferenceId]);

  useEffect(() => {
    if (!initialMajor?.trim()) return;
    setSelectedMajor(initialMajor.trim());
  }, [initialMajor]);

  const liveCountryParam =
    selectedCountry !== 'الكل' && !selectedCountry.startsWith('prototype:') && !selectedCountry.startsWith('name:')
      ? selectedCountry
      : undefined;

  const liveFundingTypeParam: 'FULL' | 'PARTIAL' | 'MIXED' | undefined =
    selectedFunding === 'تمويل كامل' || selectedFunding === 'ممولة بالكامل'
      ? 'FULL'
      : selectedFunding === 'تمويل جزئي'
        ? 'PARTIAL'
        : selectedFunding === 'تمويل كامل / جزئي'
          ? 'MIXED'
          : undefined;

  const liveDegreeLevelParam =
    selectedDegree !== 'الكل' ? SCHOLARSHIP_DEGREE_TO_CODE[selectedDegree] : undefined;

  const liveMajorNameParam =
    selectedMajor !== 'الكل' && selectedMajor.trim() ? selectedMajor.trim() : undefined;

  const liveCatalog = useBoundedCatalog<Scholarship>(
    JSON.stringify([
      'scholarships',
      isLiveApi,
      locale,
      debouncedSearch,
      liveCountryParam ?? '',
      liveFundingTypeParam ?? '',
      liveDegreeLevelParam ?? '',
      liveMajorNameParam ?? '',
    ]),
    async (cursor, signal) => {
      if (!isLiveApi) return { data: [], total: 0, nextCursor: null };
      const result = await ApiClient.getScholarships(
        {
          search: debouncedSearch || undefined,
          countryReferenceId: liveCountryParam,
          fundingType: liveFundingTypeParam,
          degreeLevel: liveDegreeLevelParam,
          majorName: liveMajorNameParam,
          cursor,
          limit: 60,
          summary: true,
        },
        locale,
        signal,
      );
      return {
        data: result.data.map((dto) => mapPublicScholarshipDto(dto)),
        total: result.total,
        nextCursor: result.nextCursor ?? null,
      };
    },
  );

  // In prototype mode use bundled fixtures; in API mode use live published records from the owner API.
  const hasServerFilters = Boolean(
    debouncedSearch || liveCountryParam || liveFundingTypeParam || liveDegreeLevelParam || liveMajorNameParam,
  );
  const scholarshipSource = !isLiveApi
    ? scholarships
    : liveCatalog.rows.length > 0
      ? liveCatalog.rows
      : liveCatalog.busy && !hasServerFilters && scholarships.length > 0
        ? scholarships
        : liveCatalog.rows;
  const effectiveDataStatus: PublicScholarshipDataStatus = !isLiveApi
    ? 'prototype'
    : liveCatalog.error && scholarshipSource.length === 0
      ? 'unavailable'
      : liveCatalog.busy && scholarshipSource.length === 0
        ? 'loading'
        : dataStatus === 'unavailable' && scholarshipSource.length === 0
          ? 'unavailable'
          : 'ready';
  const resultsRef = useRef<HTMLDivElement>(null);

  // Clean countries from authoritative server facets (zero prose phrases or numbers)
  const countryOptions = useMemo(() => {
    if (isLiveApi && facets?.countries?.length) {
      return facets.countries
        .map((c) => ({
          id: c.id,
          label: cleanFilterLabel(locale === 'en' ? c.labelEn || c.labelAr : c.labelAr || c.labelEn),
        }))
        .filter((c) => isCleanFilterOption(c.label, 48));
    }
    const options = new Map<string, string>();
    const combined = isLiveApi ? [...scholarships, ...scholarshipSource] : scholarshipSource;
    combined.forEach((scholarship) => {
      const key =
        scholarship.countryReferenceId ||
        (scholarship.country ? `${isLiveApi ? 'name' : 'prototype'}:${scholarship.country}` : '');
      const cleanCountry = cleanFilterLabel(scholarship.country);
      if (key && isCleanFilterOption(cleanCountry, 44)) options.set(key, cleanCountry);
    });
    return Array.from(options, ([id, label]) => ({ id, label }));
  }, [facets, scholarships, scholarshipSource, isLiveApi, locale]);

  // Clean majors dynamically scoped to the currently selected degree & ordered by student popularity first!
  const majorOptionsForSelectedDegree = useMemo(() => {
    const degreeCode = selectedDegree !== 'الكل' ? SCHOLARSHIP_DEGREE_TO_CODE[selectedDegree] : 'ALL';
    if (isLiveApi && facets?.majorsByDegree) {
      const bucket =
        (degreeCode && facets.majorsByDegree[degreeCode]?.length
          ? facets.majorsByDegree[degreeCode]
          : facets.majorsByDegree.ALL) ?? [];
      return bucket
        .map((item) => cleanFilterLabel(locale === 'en' ? item.labelEn || item.labelAr : item.labelAr || item.labelEn))
        .filter((label) => isCleanFilterOption(label, 52));
    }
    const set = new Set<string>();
    scholarshipSource.forEach((s) => {
      if (selectedDegree !== 'الكل' && !s.degreeLevel.includes(selectedDegree as DegreeLevel)) return;
      if (!s.field) return;
      s.field
        .split(/[،,•]+/)
        .map((part) => cleanFilterLabel(part))
        .filter(
          (part) =>
            part !== 'كافة التخصصات' &&
            part !== 'جميع التخصصات' &&
            isCleanFilterOption(part, 48),
        )
        .forEach((part) => set.add(part));
    });
    return Array.from(set).sort(
      (a, b) => rankMajorPopularity(a) - rankMajorPopularity(b) || a.localeCompare(b, 'ar'),
    );
  }, [facets, scholarshipSource, selectedDegree, isLiveApi, locale]);

  const visibleCountryOptions = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    if (!q) return countryOptions;
    return countryOptions.filter((c) => c.label.toLowerCase().includes(q));
  }, [countryOptions, countrySearch]);

  const visibleMajorOptions = useMemo(() => {
    const q = majorSearch.trim().toLowerCase();
    if (!q) return majorOptionsForSelectedDegree;
    return majorOptionsForSelectedDegree.filter((m) => m.toLowerCase().includes(q));
  }, [majorOptionsForSelectedDegree, majorSearch]);

  // Canonical clean funding options (zero noisy raw strings)
  const fundingTypes = useMemo(() => {
    if (isLiveApi) {
      return ['الكل', 'تمويل كامل', 'تمويل كامل / جزئي', 'تمويل جزئي'];
    }
    const set = new Set<string>();
    scholarshipSource.forEach((s) => {
      const clean = cleanFilterLabel(s.fundingType);
      if (isCleanFilterOption(clean, 40)) set.add(clean);
    });
    return ['الكل', ...Array.from(set)];
  }, [scholarshipSource, isLiveApi]);

  const degreeLevels = useMemo(() => {
    const preferredOrder: DegreeLevel[] = [
      'بكالوريوس',
      'ماجستير',
      'دكتوراه',
      'زمالة أبحاث',
    ];
    return ['الكل', ...preferredOrder];
  }, []);

  // Shared scholarship predicate used by both live list and draft count preview
  const matchesCriteria = (
    s: Scholarship,
    criteria: {
      query: string;
      country: string;
      major: string;
      funding: string;
      noIelts: boolean;
      english: boolean;
      degree: string;
    },
  ) => {
    const q = criteria.query.trim().toLowerCase();
    const serverMatchedQuery = isLiveApi && Boolean(debouncedSearch) && q === debouncedSearch.toLowerCase();
    const searchableText = [
      s.title,
      s.titleEn,
      s.slug,
      s.publicId,
      s.country,
      s.countryEn,
      s.university,
      s.universityEn,
      s.donorName,
      s.field,
      s.description,
      s.fundingType,
      s.tag,
      s.publishedData?.canonicalName,
      s.publishedData?.officialEnglishName,
      s.publishedData?.localizedNames?.ar,
      s.publishedData?.localizedNames?.en,
      s.publishedData?.providerName,
      s.publishedData?.sponsorName,
      s.publishedData?.studyCountry,
      ...s.requirements,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    const matchesQuery = !q || serverMatchedQuery || searchableText.includes(q);

    const scholarshipCountryKey =
      s.countryReferenceId ||
      (s.country ? `${isLiveApi ? 'name' : 'prototype'}:${s.country}` : '');

    // 1. Country
    const matchesCountry =
      criteria.country === 'الكل' || scholarshipCountryKey === criteria.country;

    // 2. Major (already filtered accurately on the server when liveMajorNameParam matches)
    const targetMajor = criteria.major.trim();
    const serverMatchedMajor = isLiveApi && Boolean(liveMajorNameParam) && targetMajor === liveMajorNameParam;
    const matchesMajor =
      criteria.major === 'الكل' ||
      serverMatchedMajor ||
      (s.field || '').includes(targetMajor) ||
      (s.field || '').includes('كافة التخصصات') ||
      (s.field || '').includes('جميع التخصصات');

    // 3. No IELTS / TOEFL
    const matchesNoIelts =
      !criteria.noIelts ||
      s.withoutIelts === true ||
      !s.requirements.some((req) => {
        const lower = req.toLowerCase();
        return (
          lower.includes('ielts') ||
          lower.includes('toefl') ||
          lower.includes('آيلتس') ||
          lower.includes('توفل')
        );
      });

    // 4. English Study
    const matchesEnglishOnly =
      !criteria.english ||
      (!isLiveApi
        ? (() => {
            const titleLower = (s.title || '').toLowerCase();
            const descLower = (s.description || '').toLowerCase();
            const fieldLower = (s.field || '').toLowerCase();
            const hasEnglishKeywords =
              titleLower.includes('english') ||
              titleLower.includes('إنجليزية') ||
              titleLower.includes('انجليزية') ||
              descLower.includes('english') ||
              descLower.includes('إنجليزية') ||
              descLower.includes('انجليزية') ||
              fieldLower.includes('english') ||
              fieldLower.includes('إنجليزية') ||
              fieldLower.includes('انجليزية');
            return hasEnglishKeywords || !!s.titleEn;
          })()
        : [
            s.studyLanguageLabel,
            s.publishedData?.studyLanguage,
            s.publishedData?.studyLanguageSourceLabel,
            ...(s.publishedData?.publishedStudyOptions ?? []).map((option) =>
              option.language === 'en' ? 'English' : option.language,
            ),
            ...(s.publishedData?.fundedProgramPairs ?? []).flatMap(
              (pair) => pair.studyLanguages?.map((value) => value.name) ?? [],
            ),
          ].some((label) => typeof label === 'string' && /english|[اإ]نجليزي/i.test(label)));

    // 5. Degree (already filtered accurately on the server when liveDegreeLevelParam matches)
    const serverMatchedDegree =
      isLiveApi &&
      Boolean(liveDegreeLevelParam) &&
      SCHOLARSHIP_DEGREE_TO_CODE[criteria.degree] === liveDegreeLevelParam;
    const matchesDegree =
      criteria.degree === 'الكل' ||
      serverMatchedDegree ||
      s.degreeLevel.includes(criteria.degree as DegreeLevel) ||
      (criteria.degree === 'زمالة أبحاث' &&
        (s.degreeLevel.some((d) => d.includes('زمالة')) || s.id === 'csc-china'));

    // 6. Funding
    const serverMatchedFunding = isLiveApi && Boolean(liveFundingTypeParam) && criteria.funding === selectedFunding;
    const matchesFunding =
      criteria.funding === 'الكل' ||
      serverMatchedFunding ||
      s.fundingType === criteria.funding ||
      (criteria.funding === 'تمويل كامل' && s.fundingType === 'ممولة بالكامل');

    return (
      matchesQuery &&
      matchesCountry &&
      matchesMajor &&
      matchesNoIelts &&
      matchesEnglishOnly &&
      matchesDegree &&
      matchesFunding
    );
  };

  // Filter scholarships using committed filters (preserving authoritative backend open -> full -> bachelor priority order)
  const filteredScholarships = useMemo(() => {
    const filtered = scholarshipSource.filter((s) =>
      matchesCriteria(s, {
        query: searchQuery,
        country: selectedCountry,
        major: selectedMajor,
        funding: selectedFunding,
        noIelts: noIeltsOnly,
        english: englishOnly,
        degree: selectedDegree,
      }),
    );
    if (isLiveApi) return filtered;
    return [...filtered].sort((a, b) => {
      if (a.featured && !b.featured) return -1;
      if (!a.featured && b.featured) return 1;
      return 0;
    });
  }, [
    scholarshipSource,
    searchQuery,
    selectedCountry,
    selectedMajor,
    selectedFunding,
    noIeltsOnly,
    englishOnly,
    selectedDegree,
    dataStatus,
    isLiveApi,
    liveDegreeLevelParam,
    liveMajorNameParam,
    liveFundingTypeParam,
  ]);

  // Live preview count for draft filters inside the Smart Filter modal
  const draftMatchesCount = useMemo(() => {
    if (!isFilterOpen) return filteredScholarships.length;
    return scholarshipSource.filter((s) =>
      matchesCriteria(s, {
        query: searchQuery,
        country: draftCountry,
        major: draftMajor,
        funding: selectedFunding,
        noIelts: draftNoIelts,
        english: draftEnglishOnly,
        degree: selectedDegree,
      }),
    ).length;
  }, [
    isFilterOpen,
    filteredScholarships.length,
    scholarshipSource,
    searchQuery,
    draftCountry,
    draftMajor,
    selectedFunding,
    draftNoIelts,
    draftEnglishOnly,
    selectedDegree,
    dataStatus,
  ]);

  const hasClientOnlyFilters = Boolean(
    (selectedCountry !== 'الكل' && !liveCountryParam) ||
      (selectedMajor !== 'الكل' && !liveMajorNameParam) ||
      (selectedFunding !== 'الكل' && !liveFundingTypeParam) ||
      (selectedDegree !== 'الكل' && !liveDegreeLevelParam) ||
      noIeltsOnly ||
      englishOnly,
  );

  const [cachedUnfilteredTotal, setCachedUnfilteredTotal] = useState<number | null>(() => {
    if (typeof window === 'undefined' || !window.sessionStorage) return null;
    try {
      const raw = window.sessionStorage.getItem('mn_scholarships_live_total_v1');
      const n = raw ? Number(raw) : NaN;
      return Number.isFinite(n) && n > 0 ? n : null;
    } catch {
      return null;
    }
  });

  useEffect(() => {
    if (isLiveApi && !hasServerFilters && typeof liveCatalog.total === 'number' && liveCatalog.total > 0) {
      setCachedUnfilteredTotal(liveCatalog.total);
      try {
        window.sessionStorage?.setItem('mn_scholarships_live_total_v1', String(liveCatalog.total));
      } catch {
        // Ignore storage errors
      }
    }
  }, [isLiveApi, hasServerFilters, liveCatalog.total]);

  const displayedScholarshipsTotal: number | string =
    isLiveApi && !hasClientOnlyFilters
      ? typeof liveCatalog.total === 'number'
        ? liveCatalog.total
        : !hasServerFilters && liveCatalog.busy
          ? (cachedUnfilteredTotal ?? '…')
          : filteredScholarships.length
      : filteredScholarships.length;

  const SCHOLARSHIPS_PAGE_SIZE = 20;
  const {
    currentPage,
    setCurrentPage,
    totalPages,
    pageItems: paginatedScholarships,
  } = usePaginatedCatalog(
    filteredScholarships,
    `${searchQuery}|${selectedCountry}|${selectedMajor}|${selectedFunding}|${noIeltsOnly}|${englishOnly}|${selectedDegree}`,
    SCHOLARSHIPS_PAGE_SIZE,
    isLiveApi && !hasClientOnlyFilters ? liveCatalog.total : null,
    savedView?.page ?? 1,
  );

  useEffect(() => {
    const prev = readCatalogViewState('scholarships');
    writeCatalogViewState('scholarships', {
      filters: {
        searchQuery,
        selectedCountry,
        selectedMajor,
        selectedFunding,
        noIeltsOnly,
        englishOnly,
        selectedDegree,
      },
      page: currentPage,
      scrollY: prev?.scrollY ?? 0,
      lastCardId: prev?.lastCardId,
      shouldRestoreScroll: prev?.shouldRestoreScroll,
    });
  }, [
    searchQuery,
    selectedCountry,
    selectedMajor,
    selectedFunding,
    noIeltsOnly,
    englishOnly,
    selectedDegree,
    currentPage,
  ]);

  useEffect(() => {
    if (paginatedScholarships.length > 0) {
      restoreCatalogScrollIfPending('scholarships');
    }
  }, [paginatedScholarships.length, currentPage]);

  useEffect(() => {
    if (!isLiveApi) return;
    liveCatalog.ensureLoaded(Math.max(currentPage * SCHOLARSHIPS_PAGE_SIZE, hasClientOnlyFilters ? 240 : 60));
  }, [isLiveApi, currentPage, hasClientOnlyFilters, liveCatalog.ensureLoaded]);

  const handleFavoriteClick = (e: React.MouseEvent, sch: Scholarship) => {
    e.stopPropagation();
    if (onToggleFavorite) {
      onToggleFavorite(sch.id, {
        title: sch.title,
        subtitle: [sch.countryFlag ? `${sch.countryFlag} ${sch.country}` : sch.country, sch.university].filter(Boolean).join(' · '),
        meta: sch.fundingType,
        slug: sch.slug || sch.id,
      });
    }
  };

  const handleResetFilters = () => {
    setSearchQuery('');
    setDebouncedSearch('');
    setSelectedCountry('الكل');
    setSelectedMajor('الكل');
    setSelectedFunding('الكل');
    setNoIeltsOnly(false);
    setEnglishOnly(false);
    setSelectedDegree('الكل');
  };

  const smartFiltersCount =
    (selectedCountry !== 'الكل' ? 1 : 0) +
    (selectedMajor !== 'الكل' ? 1 : 0) +
    (noIeltsOnly ? 1 : 0) +
    (englishOnly ? 1 : 0);

  const draftFiltersCount =
    (draftCountry !== 'الكل' ? 1 : 0) +
    (draftMajor !== 'الكل' ? 1 : 0) +
    (draftNoIelts ? 1 : 0) +
    (draftEnglishOnly ? 1 : 0);

  const hasDegreeFilter = selectedDegree !== 'الكل';

  const activeFiltersCount =
    smartFiltersCount +
    (selectedDegree !== 'الكل' ? 1 : 0) +
    (selectedFunding !== 'الكل' ? 1 : 0) +
    (searchQuery.trim() !== '' ? 1 : 0);

  const degreeDisplayName =
    selectedDegree === 'زمالة أبحاث' ? 'الزمالة' : selectedDegree;

  const degreeTileLabel = useMemo(() => {
    if (selectedDegree === 'الكل') {
      return locale === 'en' ? 'Degree' : 'الدرجة';
    }
    return degreeDisplayName;
  }, [selectedDegree, degreeDisplayName, locale]);

  const selectedCountryLabel =
    selectedCountry !== 'الكل'
      ? countryOptions.find((item) => item.id === selectedCountry)?.label || publicT('public_country')
      : '';

  const draftCountryLabel =
    draftCountry !== 'الكل'
      ? countryOptions.find((item) => item.id === draftCountry)?.label || publicT('public_country')
      : '';

  const smartTileLabel = useMemo(() => {
    if (smartFiltersCount === 0) return publicT('public_filter_2');
    if (smartFiltersCount === 1) {
      if (selectedCountry !== 'الكل') return selectedCountryLabel;
      if (selectedMajor !== 'الكل') return selectedMajor;
      if (noIeltsOnly) return publicT('public_without_ielts');
      if (englishOnly) return publicT('public_english_language');
    }
    return `${publicT('public_filter_2')} (${smartFiltersCount})`;
  }, [
    smartFiltersCount,
    selectedCountry,
    selectedCountryLabel,
    selectedMajor,
    noIeltsOnly,
    englishOnly,
    publicT,
  ]);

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

          {/* Thin gold curved orbital line on left */}
          <div className="absolute -top-12 -left-12 w-56 h-56 rounded-full border border-[#DFC276]/20 pointer-events-none" />
          <div className="absolute -top-6 -left-6 w-72 h-72 rounded-full border border-[#DFC276]/12 pointer-events-none" />

          {/* Architectural silhouette on right in dark shade */}
          <svg
            className="absolute -right-4 bottom-0 h-40 w-40 text-white/10 pointer-events-none"
            viewBox="0 0 200 200"
            fill="currentColor"
          >
            {/* Minaret 1 */}
            <rect x="140" y="50" width="16" height="150" />
            <polygon points="148,25 138,50 158,50" />
            <circle cx="148" cy="20" r="3" />
            {/* Dome */}
            <path d="M 80,130 Q 115,70 150,130 Z" />
            <circle cx="115" cy="65" r="4" />
            {/* Minaret 2 */}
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
              <span className="text-[#DFC276]">{publicT('public_your_scholarship')}</span>
            </h1>

            {/* Small Official Gold Horizontal Divider */}
            <div className="flex justify-center pt-0.5 pb-0.5">
              <div className="w-10 md:w-14 h-0.5 bg-gradient-to-r from-[#C6A44E] via-[#DFC276] to-[#DFC276] rounded-full" />
            </div>

            {/* Subtitle */}
            <p className="text-[12px] sm:text-[13.5px] md:text-[15px] text-[#DDEFF2] font-medium font-['Cairo',sans-serif] leading-relaxed max-w-md md:max-w-2xl mx-auto px-2 line-clamp-2">
              {publicT('public_discover_scholarships_worldwide_and_build_your_future_with')}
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
                placeholder={publicT('public_enter_a_scholarship_name_major_or_country')}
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
        {/* 3 BALANCED FILTER TILES (Smart Filter + Degree + Funding Type)            */}
        {/* ========================================================================= */}
        <div className="max-w-md md:max-w-2xl mx-auto mn-inline-gutter mt-2 sm:mt-2.5 md:mt-3.5 relative z-20 pb-0 md:pb-1">
          <div className="grid grid-cols-3 gap-2 md:gap-3.5">
            {/* Tile 1: نظام الفلترة الذكية (الدولة + التخصص + شروط اللغة) */}
            <div
              role="button"
              tabIndex={0}
              aria-expanded={openFilterTab === 'smart'}
              onKeyDown={function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  toggleSmartFilterPanel();
                }
              }}
              onClick={toggleSmartFilterPanel}
              className={`relative bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                openFilterTab === 'smart'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-2 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : smartFiltersCount > 0
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#38C6D4]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif] min-w-0 overflow-hidden`}
            >
              <div className="flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full min-w-0 overflow-hidden px-0.5">
                <SlidersHorizontal
                  className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${
                    smartFiltersCount > 0
                      ? 'text-[#DFC276] dark:text-[#DFC276]'
                      : 'text-[#0E7C86] dark:text-[#38C6D4]'
                  }`}
                />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">{smartTileLabel}</span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${
                  openFilterTab === 'smart'
                    ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'text-[#5C707C] dark:text-[#9BB4C7]'
                }`}
              />
            </div>

            {/* Tile 2: الدرجة العلمية */}
            <div
              role="button"
              tabIndex={0}
              aria-expanded={openFilterTab === 'degree'}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleFilterTab('degree');
                }
              }}
              onClick={() => toggleFilterTab('degree')}
              className={`relative bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                openFilterTab === 'degree'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-2 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : hasDegreeFilter
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#38C6D4]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif] min-w-0 overflow-hidden`}
              title={locale === 'en' ? 'Choose academic degree' : 'اختر الدرجة العلمية'}
            >
              <div className="flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full min-w-0 overflow-hidden px-0.5">
                <GraduationCap
                  className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${
                    hasDegreeFilter
                      ? 'text-[#DFC276] dark:text-[#DFC276]'
                      : 'text-[#0E7C86] dark:text-[#38C6D4]'
                  }`}
                />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">
                  {degreeTileLabel}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${
                  openFilterTab === 'degree'
                    ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'text-[#5C707C] dark:text-[#9BB4C7]'
                }`}
              />
            </div>

            {/* Tile 3: نوع التمويل */}
            <div
              role="button"
              tabIndex={0}
              aria-expanded={openFilterTab === 'funding'}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  toggleFilterTab('funding');
                }
              }}
              onClick={() => toggleFilterTab('funding')}
              className={`relative bg-white dark:bg-[#10264A] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] border-1.5 ${
                openFilterTab === 'funding'
                  ? 'border-[#0E7C86] dark:border-[#38C6D4] ring-2 ring-[#0E7C86]/25 dark:ring-[#38C6D4]/25'
                  : selectedFunding !== 'الكل'
                    ? 'border-[#DFC276] dark:border-[#DFC276]/75 ring-1 ring-[#DFC276]/25 dark:ring-[#DFC276]/20'
                    : 'border-[#142B5F]/18 dark:border-white/14 hover:border-[#0E7C86]/50 dark:hover:border-[#38C6D4]/45'
              } rounded-xl sm:rounded-2xl p-1.5 sm:p-2.5 md:p-3 flex flex-col items-center justify-center text-center shadow-[0_4px_14px_rgba(14,30,64,0.08)] transition-all h-[48px] sm:h-[62px] md:h-[70px] cursor-pointer mn-panel font-['Cairo',sans-serif] min-w-0 overflow-hidden`}
              title={publicT('public_choose_funding_type')}
            >
              <div className="flex items-center justify-center gap-1 sm:gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-bold text-[10.5px] sm:text-xs md:text-sm font-['Cairo',sans-serif] w-full min-w-0 overflow-hidden px-0.5">
                <Coins
                  className={`w-3.5 h-3.5 md:w-4 md:h-4 shrink-0 ${
                    selectedFunding !== 'الكل'
                      ? 'text-[#DFC276] dark:text-[#DFC276]'
                      : 'text-[#0E7C86] dark:text-[#38C6D4]'
                  }`}
                />
                <span className="min-w-0 truncate font-['Cairo',sans-serif]">
                  {selectedFunding === 'الكل' ? publicT('public_funding') : selectedFunding}
                </span>
              </div>
              <ChevronDown
                className={`w-3.5 h-3.5 mt-0.5 shrink-0 transition-transform duration-200 ${
                  openFilterTab === 'funding'
                    ? 'rotate-180 text-[#0E7C86] dark:text-[#38C6D4]'
                    : 'text-[#5C707C] dark:text-[#9BB4C7]'
                }`}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Official Gold Divider Ribbon */}
      <div className="w-full h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45 dark:from-[#C6A44E]/30 dark:via-[#DFC276]/65 dark:to-[#DFC276]/30 mb-3 md:mb-4" />

      {/* ========================================================================= */}
      {/* INLINE ATTACHED EXPANDABLE FILTER PANEL (No Full-Screen Dimmed Overlay)   */}
      {/* ========================================================================= */}
      {openFilterTab && (
        <div className="w-full max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1.5 sm:px-2 md:px-4 -mt-1.5 sm:-mt-2.5 mb-2.5 sm:mb-3">
          <div className="relative overflow-hidden bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 rounded-xl shadow-[0_1px_6px_rgba(20,43,95,0.035)] dark:shadow-[0_2px_10px_rgba(0,0,0,0.2)] px-2.5 py-2 sm:px-3.5 sm:py-2.5 font-['Cairo',sans-serif] mn-panel">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#0E7C86]/45 to-transparent"
            />

            {/* Compact Drawer Header */}
            <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="relative w-6 h-6 rounded-md bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 overflow-hidden">
                  <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 bg-[#DFC276] rounded-bl-[3px]" />
                  {openFilterTab === 'smart' ? (
                    <SlidersHorizontal className="w-3 h-3 relative z-10" />
                  ) : openFilterTab === 'degree' ? (
                    <GraduationCap className="w-3 h-3 relative z-10" />
                  ) : (
                    <Coins className="w-3 h-3 relative z-10" />
                  )}
                </span>
                <h4 className="text-[11px] sm:text-[12px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                  {openFilterTab === 'smart'
                    ? publicT('public_smart_filter_options')
                    : openFilterTab === 'degree'
                      ? locale === 'en'
                        ? 'Choose Academic Degree'
                        : 'اختر الدرجة العلمية'
                      : publicT('public_choose_funding_type')}
                </h4>
              </div>

              <button
                type="button"
                onClick={() => setOpenFilterTab(null)}
                aria-label={publicT('public_close')}
                className="w-6 h-6 !min-h-[24px] rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86] hover:text-[#0E7C86] flex items-center justify-center transition-colors cursor-pointer active:scale-95 shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            </div>

            {/* Panel Body: Smart Multi-Criteria Filter (Country + Major + Language) */}
            {openFilterTab === 'smart' && (
              <div className="space-y-1.5">
                {draftFiltersCount > 0 && (
                  <div className="flex flex-wrap items-center gap-1 pb-1.5 border-b border-[#142B5F]/8 dark:border-[#7EAEE5]/22">
                    {draftCountry !== 'الكل' && (
                      <button
                        type="button"
                        onClick={() => setDraftCountry('الكل')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#142B5F]/8 dark:bg-[#DFC276]/12 text-[#142B5F] dark:text-[#DFC276] border border-[#142B5F]/15 dark:border-[#DFC276]/25 text-[9.5px] font-bold cursor-pointer hover:opacity-80"
                      >
                        <span className="truncate max-w-[110px]">{draftCountryLabel}</span>
                        <X className="w-2.5 h-2.5 shrink-0" />
                      </button>
                    )}
                    {draftMajor !== 'الكل' && (
                      <button
                        type="button"
                        onClick={() => setDraftMajor('الكل')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0E7C86]/10 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] border border-[#0E7C86]/20 text-[9.5px] font-bold cursor-pointer hover:opacity-80"
                      >
                        <span className="truncate max-w-[120px]">{draftMajor}</span>
                        <X className="w-2.5 h-2.5 shrink-0" />
                      </button>
                    )}
                    {draftNoIelts && (
                      <button
                        type="button"
                        onClick={() => setDraftNoIelts(false)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#142B5F]/8 dark:bg-[#DFC276]/12 text-[#142B5F] dark:text-[#DFC276] border border-[#142B5F]/15 dark:border-[#DFC276]/25 text-[9.5px] font-bold cursor-pointer hover:opacity-80"
                      >
                        <span>{publicT('public_without_ielts')}</span>
                        <X className="w-2.5 h-2.5 shrink-0" />
                      </button>
                    )}
                    {draftEnglishOnly && (
                      <button
                        type="button"
                        onClick={() => setDraftEnglishOnly(false)}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#0E7C86]/10 dark:bg-[#38C6D4]/15 text-[#0E7C86] dark:text-[#38C6D4] border border-[#0E7C86]/20 text-[9.5px] font-bold cursor-pointer hover:opacity-80"
                      >
                        <span>{publicT('public_english_language')}</span>
                        <X className="w-2.5 h-2.5 shrink-0" />
                      </button>
                    )}
                  </div>
                )}

                {/* 1. Country Accordion */}
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setActiveAccordion(activeAccordion === 'country' ? null : 'country')}
                    className={`w-full !min-h-[34px] flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                      activeAccordion === 'country'
                        ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent'
                        : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#EDF5F5] border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Globe2 className={`w-3.5 h-3.5 shrink-0 ${activeAccordion === 'country' ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`} />
                      <span className={`text-[10.5px] sm:text-[11px] font-bold truncate ${activeAccordion === 'country' ? 'text-white' : 'text-[#142B5F] dark:text-[#EDF5F5]'}`}>
                        {publicT('public_filter_by_country')}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {draftCountry !== 'الكل' && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[90px] ${
                          activeAccordion === 'country'
                            ? 'bg-white/15 text-[#DFC276]'
                            : 'bg-[#0E7C86]/10 text-[#0E7C86] dark:bg-[#38C6D4]/15 dark:text-[#38C6D4]'
                        }`}>
                          {draftCountryLabel}
                        </span>
                      )}
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${activeAccordion === 'country' ? 'rotate-180 text-[#DFC276]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
                    </span>
                  </button>

                  {activeAccordion === 'country' && (
                    <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-1.5 space-y-1.5">
                      {countryOptions.length >= 12 && (
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
                          <input
                            type="text"
                            value={countrySearch}
                            onChange={(e) => setCountrySearch(e.target.value)}
                            placeholder={locale === 'en' ? 'Search countries...' : 'ابحث عن دولة...'}
                            className="w-full h-8 !min-h-[32px] ps-8 pe-3 rounded-md bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] outline-none focus:border-[#0E7C86]"
                          />
                        </div>
                      )}
                      <div className="max-h-[196px] overflow-y-auto overscroll-contain py-0.5 pe-0.5 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {visibleCountryOptions.map((country) => {
                          const isSelected = draftCountry === country.id;
                          return (
                            <button
                              key={country.id}
                              type="button"
                              onClick={() => setDraftCountry(isSelected ? 'الكل' : country.id)}
                              className={`min-w-0 w-full overflow-hidden !min-h-[34px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                                isSelected
                                  ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                                  : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                              }`}
                            >
                              <span className="min-w-0 flex-1 leading-tight line-clamp-2 break-words">{country.label}</span>
                              {isSelected ? <Check className="w-3 h-3 text-[#38C6D4] shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 2. Major / Specialty Accordion (Inside Smart Filter) */}
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setActiveAccordion(activeAccordion === 'major' ? null : 'major')}
                    className={`w-full !min-h-[34px] flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                      activeAccordion === 'major'
                        ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent'
                        : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#EDF5F5] border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <BookOpen className={`w-3.5 h-3.5 shrink-0 ${activeAccordion === 'major' ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`} />
                      <span className={`text-[10.5px] sm:text-[11px] font-bold truncate ${activeAccordion === 'major' ? 'text-white' : 'text-[#142B5F] dark:text-[#EDF5F5]'}`}>
                        {locale === 'en' ? 'Filter by Major' : 'التصفية حسب التخصص'}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {draftMajor !== 'الكل' && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded truncate max-w-[90px] ${
                          activeAccordion === 'major'
                            ? 'bg-white/15 text-[#DFC276]'
                            : 'bg-[#0E7C86]/10 text-[#0E7C86] dark:bg-[#38C6D4]/15 dark:text-[#38C6D4]'
                        }`}>
                          {draftMajor}
                        </span>
                      )}
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${activeAccordion === 'major' ? 'rotate-180 text-[#DFC276]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
                    </span>
                  </button>

                  {activeAccordion === 'major' && (
                    <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-1.5 space-y-1.5">
                      {majorOptionsForSelectedDegree.length >= 10 && (
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] absolute top-1/2 -translate-y-1/2 start-2.5 pointer-events-none" />
                          <input
                            type="text"
                            value={majorSearch}
                            onChange={(e) => setMajorSearch(e.target.value)}
                            placeholder={
                              locale === 'en'
                                ? 'Search specialty (e.g. Medicine, AI, CS)...'
                                : 'ابحث عن تخصص (مثل: الطب، الذكاء الاصطناعي، الحاسوب)...'
                            }
                            className="w-full h-8 !min-h-[32px] ps-8 pe-3 rounded-md bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] outline-none focus:border-[#0E7C86]"
                          />
                        </div>
                      )}
                      <div className="max-h-[196px] overflow-y-auto overscroll-contain py-0.5 pe-0.5 grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setDraftMajor('الكل')}
                          className={`min-w-0 w-full overflow-hidden !min-h-[34px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                            draftMajor === 'الكل'
                              ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                              : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                          }`}
                        >
                          <span className="min-w-0 flex-1 leading-tight line-clamp-2 break-words">
                            {locale === 'en' ? 'All Specialties' : 'جميع التخصصات'}
                          </span>
                          {draftMajor === 'الكل' ? (
                            <Check className="w-3 h-3 text-[#38C6D4] shrink-0" />
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />
                          )}
                        </button>

                        {visibleMajorOptions.map((major) => {
                          const isSelected = draftMajor === major;
                          return (
                            <button
                              key={major}
                              type="button"
                              onClick={() => setDraftMajor(isSelected ? 'الكل' : major)}
                              className={`min-w-0 w-full overflow-hidden !min-h-[34px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                                isSelected
                                  ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                                  : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                              }`}
                            >
                              <span className="min-w-0 flex-1 leading-tight line-clamp-2 break-words">{major}</span>
                              {isSelected ? (
                                <Check className="w-3 h-3 text-[#38C6D4] shrink-0" />
                              ) : (
                                <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Language Accordion */}
                <div className="space-y-1">
                  <button
                    type="button"
                    onClick={() => setActiveAccordion(activeAccordion === 'language' ? null : 'language')}
                    className={`w-full !min-h-[34px] flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg border transition-colors cursor-pointer ${
                      activeAccordion === 'language'
                        ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent'
                        : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#EDF5F5] border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                    }`}
                  >
                    <span className="flex items-center gap-1.5 min-w-0">
                      <Languages className={`w-3.5 h-3.5 shrink-0 ${activeAccordion === 'language' ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}`} />
                      <span className={`text-[10.5px] sm:text-[11px] font-bold truncate ${activeAccordion === 'language' ? 'text-white' : 'text-[#142B5F] dark:text-[#EDF5F5]'}`}>
                        {publicT('public_filter_by_language_requirements')}
                      </span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {(draftNoIelts || draftEnglishOnly) && (
                        <span className={`text-[9px] font-bold px-1.5 py-0.5 rounded ${
                          activeAccordion === 'language'
                            ? 'bg-white/15 text-[#DFC276]'
                            : 'bg-[#0E7C86]/10 text-[#0E7C86] dark:bg-[#38C6D4]/15 dark:text-[#38C6D4]'
                        }`}>
                          {(draftNoIelts ? 1 : 0) + (draftEnglishOnly ? 1 : 0)}
                        </span>
                      )}
                      <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${activeAccordion === 'language' ? 'rotate-180 text-[#DFC276]' : 'text-[#5C707C] dark:text-[#9BB4C7]'}`} />
                    </span>
                  </button>

                  {activeAccordion === 'language' && (
                    <div className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-1.5 grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => setDraftNoIelts(!draftNoIelts)}
                        className={`min-w-0 w-full overflow-hidden !min-h-[36px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                          draftNoIelts
                            ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                            : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                        }`}
                      >
                        <span className="min-w-0 flex-1 leading-tight line-clamp-2 break-words">{publicT('public_without_ielts')}</span>
                        {draftNoIelts ? <Check className="w-3 h-3 text-[#38C6D4] shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />}
                      </button>

                      <button
                        type="button"
                        onClick={() => setDraftEnglishOnly(!draftEnglishOnly)}
                        className={`min-w-0 w-full overflow-hidden !min-h-[36px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-md text-[10px] sm:text-[10.5px] font-bold transition-colors cursor-pointer text-start ${
                          draftEnglishOnly
                            ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white'
                            : 'bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/40 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
                        }`}
                      >
                        <span className="min-w-0 flex-1 leading-tight line-clamp-2 break-words">{publicT('public_english_language')}</span>
                        {draftEnglishOnly ? <Check className="w-3 h-3 text-[#38C6D4] shrink-0" /> : <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />}
                      </button>
                    </div>
                  )}
                </div>

                {/* Compact Action Footer */}
                <div className="pt-1.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={applySmartFilters}
                    className="flex-1 !min-h-[34px] py-1.5 px-3 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 text-white text-[11px] font-bold transition-all active:scale-[0.98] flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>تطبيق الفلترة</span>
                    <span className="px-1.5 py-0.5 rounded bg-white/15 text-[#DFC276] text-[9.5px] font-extrabold leading-none">
                      {draftMatchesCount}
                    </span>
                  </button>

                  {draftFiltersCount > 0 && (
                    <button
                      type="button"
                      onClick={resetDraftFilters}
                      className="!min-h-[34px] px-2.5 py-1.5 rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:border-[#0E7C86]/45 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[#142B5F] dark:text-[#EDF5F5] text-[10.5px] font-bold transition-colors active:scale-95 flex items-center justify-center gap-1 cursor-pointer shrink-0"
                    >
                      <RotateCcw className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4]" />
                      <span>مسح</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Panel Body: Academic Degree Selector (Clean 2-Column Side-by-Side Grid) */}
            {openFilterTab === 'degree' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {degreeLevels.map((degree) => {
                  const isSelected = selectedDegree === degree;
                  const label =
                    degree === 'الكل'
                      ? publicT('public_all_degrees')
                      : degree === 'زمالة أبحاث'
                        ? 'الزمالة'
                        : degree;
                  return (
                    <button
                      key={degree}
                      type="button"
                      onClick={() => {
                        setSelectedDegree(degree);
                        setOpenFilterTab(null);
                      }}
                      className={`min-w-0 w-full overflow-hidden !min-h-[36px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-[10.5px] sm:text-[11.5px] font-bold transition-colors cursor-pointer text-start ${
                        isSelected
                          ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-2xs'
                          : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#DCE7F0] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 hover:border-[#0E7C86]/40'
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate">{label}</span>
                      {isSelected ? (
                        <Check className="w-3 h-3 text-[#38C6D4] shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Panel Body: Funding Type Selector (Unified 2-Column Side-by-Side Grid) */}
            {openFilterTab === 'funding' && (
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {fundingTypes.map((funding) => {
                  const isSelected = selectedFunding === funding;
                  const label = funding === 'الكل' ? publicT('public_all_funding_types') : funding;
                  return (
                    <button
                      key={funding}
                      type="button"
                      onClick={() => {
                        setSelectedFunding(funding);
                        setOpenFilterTab(null);
                      }}
                      className={`min-w-0 w-full overflow-hidden !min-h-[36px] flex items-center justify-between gap-1.5 px-2.5 py-1.5 rounded-lg text-[10.5px] sm:text-[11.5px] font-bold transition-colors cursor-pointer text-start ${
                        isSelected
                          ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-2xs'
                          : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] text-[#142B5F] dark:text-[#DCE7F0] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 hover:border-[#0E7C86]/40'
                      }`}
                    >
                      <span className="min-w-0 flex-1 leading-tight line-clamp-2 break-words">{label}</span>
                      {isSelected ? (
                        <Check className="w-3 h-3 text-[#38C6D4] shrink-0" />
                      ) : (
                        <span className="w-1.5 h-1.5 rounded-full shrink-0 bg-[#142B5F]/18 dark:bg-white/20" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* 4. SCHOLARSHIP CARDS LIST                                                 */}
      {/* ========================================================================= */}
      <div ref={resultsRef} className="w-full max-w-4xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-1 sm:px-2 md:px-4 pt-1 space-y-3 md:space-y-4">
        {/* Section Header: المنح المتاحة (N) • شارة ضباب المعرفة */}
        <div className="flex flex-wrap items-center justify-between gap-2 px-1">
          <div className="flex flex-wrap items-center gap-1.5 text-[#142B5F] dark:text-[#EDF5F5] font-semibold text-xs sm:text-sm md:text-base font-['Cairo',sans-serif]">
            <GraduationCap className="w-3.5 h-3.5 md:w-4.5 md:h-4.5 text-[#0E7C86] dark:text-[#34BFC9]" />
            <span>
              {debouncedSearch
                ? locale === 'en'
                  ? `Search results for "${debouncedSearch}" (${displayedScholarshipsTotal})`
                  : `نتائج البحث عن «${debouncedSearch}» (${displayedScholarshipsTotal})`
                : `${publicT('public_available_scholarships')}${displayedScholarshipsTotal})`}
            </span>
          </div>

          <div className="flex items-center gap-1 text-[10px] sm:text-[11px] md:text-xs font-bold text-[#0E7C86] dark:text-[#7FD4DE] bg-[#DDEFF2]/85 dark:bg-[#0E7C86]/20 px-2.5 md:px-3 py-0.5 md:py-1 rounded-full border border-[#0E7C86]/20 dark:border-[#34BFC9]/25 font-['Cairo',sans-serif]">
            <RotateCcw className="w-2.5 h-2.5 md:w-3 md:h-3 text-[#0E7C86] dark:text-[#34BFC9]" />
            <span>
              {effectiveDataStatus === 'prototype'
                ? publicT('public_sample_template_information')
                : effectiveDataStatus === 'ready'
                  ? publicT('public_from_the_published_record')
                  : effectiveDataStatus === 'loading'
                    ? publicT('public_loading_published_information')
                    : publicT('public_service_unavailable')}
            </span>
          </div>
        </div>

        {/* Cards Stack on Mobile, 2/3-Column Equal-Height Grid on Desktop */}
        <div className="flex flex-col gap-2.5 sm:gap-3 md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-4 items-stretch w-full">
          {filteredScholarships.length === 0 ? (
            effectiveDataStatus === 'loading' ? (
              <div className="md:col-span-2 lg:col-span-3">
                <CatalogLoadingState
                  label={locale === 'ar' ? 'جارٍ تحميل المنح الدراسية...' : 'Loading scholarships...'}
                  count={4}
                />
              </div>
            ) : (
              <div className="md:col-span-2 lg:col-span-3 bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 rounded-2xl p-6 text-center flex flex-col items-center justify-center gap-2 shadow-2xs mn-panel ">
                <div className="w-10 h-10 rounded-full bg-[#DDEFF2]/70 dark:bg-[#0B1529]/70 flex items-center justify-center text-[#0E7C86] dark:text-[#34BFC9]">
                  <Search className="w-5 h-5" />
                </div>
                <h3 className="text-xs sm:text-sm font-bold text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif]">
                  {effectiveDataStatus === 'unavailable'
                    ? publicT('public_could_not_load_published_scholarships')
                    : publicT('public_no_matching_scholarships_found')}
                </h3>
                <p className="text-[11px] sm:text-xs text-[#5C707C] dark:text-[#9BB4C7] max-w-xs md:max-w-md font-['Cairo',sans-serif]">
                  {effectiveDataStatus === 'unavailable'
                    ? publicT('public_no_sample_information_has_been_substituted_try_again')
                    : publicT('public_try_changing_the_filters_or_searching_for_another_3')}
                </p>
                {effectiveDataStatus === 'unavailable' && isLiveApi ? (
                  <button
                    type="button"
                    onClick={liveCatalog.retry}
                    className="mt-1.5 px-4 py-1.5 bg-[#142B5F] hover:bg-[#0E7C86] text-white rounded-xl text-xs font-bold cursor-pointer transition-colors font-['Cairo',sans-serif]"
                  >
                    {locale === 'ar' ? 'إعادة المحاولة' : 'Retry'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleResetFilters}
                    className="mt-1.5 px-4 py-1.5 bg-[#142B5F] hover:bg-[#0E7C86] text-white rounded-xl text-xs font-bold cursor-pointer transition-colors font-['Cairo',sans-serif]"
                  >
                    {publicT('public_clear_filters_and_view_all')}
                  </button>
                )}
              </div>
            )
          ) : paginatedScholarships.length === 0 && isLiveApi && (liveCatalog.busy || liveCatalog.cursor) ? (
            <div className="md:col-span-2 lg:col-span-3">
              <CatalogLoadingState
                label={locale === 'ar' ? 'جارٍ تحميل الصفحة...' : 'Loading page...'}
                count={4}
              />
            </div>
          ) : (
            paginatedScholarships.map((scholarship) => {
              const isFav = favoriteIds.includes(scholarship.id);
              const prefetchScholarshipDetail = () => {
                if (isLiveApi && scholarship.slug) {
                  void ApiClient.getScholarshipBySlug(scholarship.slug, locale).catch(() => undefined);
                }
              };
              const openScholarshipCard = () => {
                markCatalogCardOpened('scholarships', scholarship.id);
                onSelectScholarship?.(scholarship);
              };
              return (
                <div
                  key={scholarship.id}
                  data-catalog-card-id={scholarship.id}
                  role="button"
                  tabIndex={0}
                  onPointerEnter={prefetchScholarshipDetail}
                  onTouchStart={prefetchScholarshipDetail}
                  onKeyDown={function (event) {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      openScholarshipCard();
                    }
                  }}
                  onClick={openScholarshipCard}
                  className="h-full bg-white dark:bg-[#10264A] rounded-r-[4px] rounded-l-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 border-r-3 border-r-[#142B5F] dark:border-r-[#DFC276] hover:border-[#142B5F]/28 dark:hover:border-[#38C6D4]/75 shadow-[0_4px_16px_rgba(20,43,95,0.04)] hover:shadow-[0_8px_24px_rgba(20,43,95,0.08)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.28)] transition-all duration-150 active:scale-[0.985] p-2.5 sm:p-3 md:p-4 relative overflow-hidden group cursor-pointer flex flex-col justify-between gap-2 sm:gap-2.5 select-none mn-panel "
                >
                  {/* Top Row: Right Info & Circular Flag Badge | Left Favorite Button */}
                  <div className="flex items-center justify-between gap-2">
                    {/* Visual Right (RTL): Circular Flag + Scholarship Names */}
                    <div className="flex items-center gap-2 sm:gap-2.5 text-start min-w-0 flex-1">
                      {/* Circular Flag Badge */}
                      <div className="w-9.5 h-9.5 sm:w-10.5 sm:h-10.5 rounded-full p-0.5 bg-gradient-to-br from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#21A7B4] shadow-xs shrink-0 flex items-center justify-center mn-inverse ">
                        <div className="w-full h-full rounded-full overflow-hidden bg-white dark:bg-[#10264A] border border-white dark:border-[#10264A] flex items-center justify-center text-lg sm:text-xl shadow-inner mn-panel ">
                          <ScholarshipCountryFlag
                            country={scholarship.country}
                            countryFlag={scholarship.countryFlag}
                            scholarshipId={scholarship.id}
                          />
                        </div>
                      </div>

                      <div className="flex flex-col items-start text-start min-w-0 flex-1">
                        <h3 className="text-[11.5px] sm:text-[12.5px] md:text-[14px] font-bold text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif] leading-snug line-clamp-2 break-words w-full">
                          {scholarship.title}
                        </h3>
                        <span className="text-[10px] sm:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif] truncate w-full mt-0.5">
                          {scholarship.titleEn || scholarship.university}
                        </span>
                      </div>
                    </div>

                    {/* Visual Left (RTL): Favorite Button */}
                    <button
                      onClick={(e) => handleFavoriteClick(e, scholarship)}
                      className="w-8 h-8 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-[#DDEFF2]/75 dark:hover:bg-[#152E56] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-2xs shrink-0"
                      title={publicT('public_add_to_favorites')}
                    >
                      <Heart
                        className={`w-4 h-4 ${isFav ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#34BFC9] dark:text-[#34BFC9]' : 'text-[#5C707C] dark:text-[#7E96AA]'}`}
                      />
                    </button>
                  </div>

                  {/* Bottom Row: 4 Structured Tiles (3 info tiles + View Details CTA Button) in 2x2 Grid */}
                  <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 mt-auto">
                    {/* 1. التمويل */}
                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif]">
                      <Coins className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words">{scholarship.fundingType}</span>
                    </div>

                    {/* 2. الدرجة العلمية */}
                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif]">
                      <GraduationCap className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words" dir={scholarship.degreeLevel.length >= 3 ? 'ltr' : undefined}>
                        {scholarship.degreeLevel.length === 0
                          ? scholarship.country || publicT('public_scholarships_3')
                          : scholarship.degreeLevel.length >= 3
                            ? scholarship.degreeLevel
                                .map((deg) => {
                                  const d = deg.trim();
                                  if (d === 'بكالوريوس' || d.toLowerCase().includes('bachelor')) return 'BSc';
                                  if (d === 'ماجستير' || d.toLowerCase().includes('master')) return 'MSc';
                                  if (d === 'دكتوراه' || d === 'دكتوراة' || d.toLowerCase().includes('phd') || d.toLowerCase().includes('doctor')) return 'PhD';
                                  if (d.includes('زمالة')) return 'Fellowship';
                                  return d;
                                })
                                .join(' • ')
                            : scholarship.degreeLevel.join(' • ')}
                      </span>
                    </div>

                    {/* 3. الموعد النهائي */}
                    <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif]">
                      <Calendar className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                      <span className="min-w-0 leading-tight line-clamp-2 break-words">
                        {scholarship.deadline
                          ? scholarship.deadline === 'غير متاح'
                            ? (locale === 'ar' ? 'الموعد: غير متاح' : 'Deadline: Unavailable')
                            : `${publicT('public_closes')} ${scholarship.deadline}`
                          : scholarship.publishedData?.deadlineType === 'OPEN_ALL_YEAR'
                            ? publicT('public_applications_accepted_throughout_the_year')
                            : (locale === 'ar' ? 'الموعد: غير متاح' : 'Deadline: Unavailable')}
                      </span>
                    </div>

                    {/* 4. زر عرض التفاصيل */}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openScholarshipCard();
                      }}
                      className="min-w-0 overflow-hidden bg-[#142B5F] hover:bg-[#0E7C86] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] dark:hover:opacity-95 text-white dark:text-white border border-transparent dark:border-[#38C6D4]/35 rounded-lg px-2 py-1.5 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-2xs dark:shadow-[0_2px_10px_rgba(14,124,134,0.28)]"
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

        {filteredScholarships.length > 0 && (
          <PublicCardsPagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={(page) => {
              setCurrentPage(page);
              if (isLiveApi) liveCatalog.ensureLoaded(page * SCHOLARSHIPS_PAGE_SIZE);
              resultsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
            dir={publicDir}
          />
        )}
      </div>
    </div>
  );
};

export function ScholarshipsSearchPage(props: ScholarshipsSearchPageProps) {
  return <UnifiedScholarshipsSearchPage {...props} />;
}
