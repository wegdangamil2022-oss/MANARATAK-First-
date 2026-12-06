import {OwnerReferenceNotice} from '../students/OwnerReferenceNotice';
import type {PublicScholarshipReferenceState} from '../../api/client';
import { applicationCycleLabel } from '../students/ApplicationCycleLabel';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useLocation as useRouterLocation, useNavigate as useRouterNavigate } from 'react-router-dom';
import './template.css';
import {readStored, writeStored, readStoredArray} from './storage';
import { PublicAnalyticsBoundary } from '../analytics/PublicAnalyticsBoundary';
import { loadPublishedTestReference } from './publishedTestReference';
import { usePublicNavigation, publicUrlForState } from './usePublicNavigation';
import { usePublicLiveData } from './usePublicLiveData';
import { usePublicRelationshipGraph } from './usePublicRelationshipGraph';
import { ApiClient, isAuthFailureError, type StablePublicGraphIdentity } from '../../api/client';
import { useTranslation } from '../../i18n/I18nProvider';
import { mapPublicScholarshipDto } from './publicScholarshipDataSource';
import {
  mapArticle, mapCareer, mapCountry, mapCourse, mapExam, mapPublicMajorDto, mapPublicUniversityDto, mapService,
} from './publicLiveDataSource';
import { PublicInfoPage } from './components/PublicInfoPage';
import { AcademicReportsPage } from './components/AcademicReportsPage';
import { CourseTrackPreview } from './components/CourseTrackPreview';
import { PublicCourseEntry } from './components/PublicCourseEntry';

// Statically imported heavy route views & modals for instant tab switching and transitions
import { GlobalSearchPage } from './components/GlobalSearchPage';
import { ComparePage } from './components/ComparePage';

import { SmartSearchPage } from './components/SmartSearchPage';
import { ScholarshipsSearchPage } from './components/ScholarshipsSearchPage';
import { CountriesSearchPage } from './components/CountriesSearchPage';
import { AIToolsPage } from './components/AIToolsPage';
import { ExamsSearchPage } from './components/ExamsSearchPage';
import { CoursesLandingPage } from './components/CoursesLandingPage';
import { CoursesSearchPage } from './components/CoursesSearchPage';
import { ImportedCourseDetail } from './components/ImportedCourseDetail';
import { CareersSearchPage } from './components/CareersSearchPage';
import { ArticlesSearchPage } from './components/ArticlesSearchPage';
import { ArticleDetail } from './components/ArticleDetail';
import { CmsArticleSeo } from './components/CmsArticleSeo';
import { ServicesLandingPage } from './components/ServicesLandingPage';
import { ServicesDirectoryPage } from './components/ServicesDirectoryPage';
import { ServiceDetail } from './components/ServiceDetail';
import { findUnifiedServiceByKey, mergeCatalogWithLiveServices } from './data/services';
import { ScholarshipDetailModal } from './components/ScholarshipDetailModal';
import { MajorDetailModal } from './components/MajorDetailModal';
import { UniversityDetailModal } from './components/UniversityDetailModal';
import { ExamDetailModal } from './components/ExamDetailModal';
import { MajorsSearchPage } from './components/MajorsSearchPage';
import { UniversitiesSearchPage } from './components/UniversitiesSearchPage';
import { AuthPage as PrototypeAuthPage, type PublicAuthMode } from './components/AuthPage';
import { isLiveStudentAccountEnabled } from '../../config/studentAccountMode';
import {
  StudentWorkspacePage as LiveStudentWorkspacePage,
  primeStudentWorkspaceCache,
  clearStudentWorkspaceCache,
} from '../students/StudentWorkspacePage';

import {
  Scholarship,
  University,
  Course,
  Major,
  ApplicationMilestone,
  PushNotificationItem,
  UserProfile,
  Language,
  CategoryType,
  Exam,
  ImportedCourse,
  PublicArticle,
  Service,
  ServiceAudience,
  FavoriteKey,
  FavoriteKind,
  FavoriteToggleMeta,
  CountryDestination,
  CareerOpportunityPreview,
} from './types';
import { INITIAL_MILESTONES, INITIAL_NOTIFICATIONS } from './data/personalPreviewData';
import { Header } from './components/Header';
import { SmartSearchBar } from './components/SmartSearchBar';
import { HeroBanner } from './components/HeroBanner';
import { CategoryNav } from './components/CategoryNav';
import { FeaturedScholarships } from './components/FeaturedScholarships';
import { AIToolsBanner } from './components/AIToolsBanner';
import { FeaturedUniversities } from './components/FeaturedUniversities';
import { FeaturedCountries } from './components/FeaturedCountries';
import { FeaturedMajors } from './components/FeaturedMajors';
import { FeaturedCourses } from './components/FeaturedCourses';
import { FeaturedExams } from './components/FeaturedExams';
import { FeaturedJobs } from './components/FeaturedJobs';
import { FeaturedArticles } from './components/FeaturedArticles';
import { FeaturedServices } from './components/FeaturedServices';
import { RoadmapPreview } from './components/RoadmapPreview';
import { FaqPreview } from './components/FaqPreview';
import { ContactSection } from './components/ContactSection';
import { ManaratakDesignShowcase, DesignShowcasePreviewSection } from './components/ManaratakDesignShowcase';
import { BottomNavBar, TabType } from './components/BottomNavBar';
import { FavoritesPage } from './components/FavoritesPage';
import { NotificationsPage } from './components/NotificationsPage';
import { PushNotificationCenter } from './components/PushNotificationCenter';
import {
  buildLivePublicNotifications,
  hasPendingGuestFavorites,
  isLikelyRawSlug,
  mapFavoriteKindToSavedItemType,
  readGuestFavorites,
  readPublicNotificationReadIds,
  syncPendingGuestFavorites,
  toggleGuestFavoriteEntry,
  updateGuestFavoriteEntry,
  writePublicNotificationReadIds,
  type GuestFavoriteEntry,
} from './guestEngagementStore';
import { CommunityChannelsPage } from './components/CommunityChannelsModal';
import { UniversitiesList } from './components/UniversitiesList';
import { CoursesList } from './components/CoursesList';
import { NavigationDrawer } from './components/NavigationDrawer';
import { consumePostLoginAction, consumePostLoginReturn, isStudentPostLoginDestination, preservePostLoginAction, preservePostLoginReturn, rememberAuthenticatedIdentity } from '../students/postLoginIntent';
import {
  Filter,
  SlidersHorizontal,
  Sparkles,
  Heart,
  GraduationCap,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  Search,
  ArrowUpDown,
  AlertTriangle,
  RefreshCw,
  Building2,
  ClipboardCheck,
  BookOpen,
  BriefcaseBusiness,
  BadgeDollarSign,
  Lock,
  X,
} from 'lucide-react';

export default function App() {
  const routerNavigate = useRouterNavigate();
  const { language, t } = useTranslation();
  const publicLive = usePublicLiveData(import.meta.env.VITE_PUBLIC_TEMPLATE_DATA_MODE, language);
  const publicDataMode = publicLive.mode;
  const liveStudentAccount = isLiveStudentAccountEnabled();
  const [authIntentMode, setAuthIntentMode] = useState<PublicAuthMode | null>(null);
  const { scholarships, universities, majors, countries, exams, courses, paidCourses, importedCourses, articles, services: liveServices, careers, tools } = publicLive.data;
  const services = useMemo(() => mergeCatalogWithLiveServices(liveServices), [liveServices]);
  const scholarshipDataStatus = publicDataMode === 'prototype' ? 'prototype' : publicLive.statuses.scholarships;
  const unavailableDomains = Object.entries(publicLive.statuses).filter(([, status]) => status === 'unavailable').map(([domain]) => domain);
  const navigation = usePublicNavigation();
  const { back: goBack, navigate, replace: replaceNavigation } = navigation;
  function openStudentAccount(tab: string, requestId?: string) {
    const query = new URLSearchParams({tab});
    if (requestId) query.set('requestId', requestId);
    const targetUrl = `/${language}/student?${query.toString()}`;
    if (typeof window !== 'undefined') {
      window.history.replaceState(window.history.state, '', targetUrl);
      window.dispatchEvent(new CustomEvent('manaratak-student-tab-request', { detail: { tab } }));
    }
    navigate({activeTab: 'account'});
  }
  const [pendingServiceOrigin, setPendingServiceOrigin] = useState<{
    kind: 'SCHOLARSHIP' | 'OPPORTUNITY' | 'SERVICE';
    opportunityKind?: 'SCHOLARSHIP' | 'UNIVERSITY_ADMISSION' | 'EXCHANGE' | 'FELLOWSHIP';
    opportunityId?: string;
    slug?: string;
    title?: string;
    cycleId?: string;
  } | null>(null);
  function openServiceRequestWizard(params: {
    serviceKey?: string;
    sourceType: 'SCHOLARSHIP' | 'OPPORTUNITY' | 'SERVICE';
    opportunityKind?: 'SCHOLARSHIP' | 'UNIVERSITY_ADMISSION' | 'EXCHANGE' | 'FELLOWSHIP';
    opportunityId?: string;
    sourceSlug?: string;
    sourceTitle?: string;
    cycleId?: string;
  }) {
    const query = new URLSearchParams({
      tab: 'services',
      action: 'request',
      sourceType: params.sourceType,
    });
    if (params.serviceKey) query.set('serviceKey', params.serviceKey);
    if (params.opportunityKind) query.set('opportunityKind', params.opportunityKind);
    if (params.opportunityId) query.set('opportunityId', params.opportunityId);
    if (params.sourceSlug) query.set('sourceSlug', params.sourceSlug);
    if (params.sourceTitle) query.set('sourceTitle', params.sourceTitle);
    if (params.cycleId) query.set('cycleId', params.cycleId);
    const targetUrl = `/${language}/student?${query.toString()}`;
    preservePostLoginReturn(targetUrl);
    if (typeof window !== 'undefined') {
      window.history.replaceState(window.history.state, '', targetUrl);
      window.dispatchEvent(
        new CustomEvent('manaratak-student-tab-request', {
          detail: { tab: 'services', search: `?${query.toString()}` },
        }),
      );
    }
    setSelectedScholarship(null);
    setSelectedUniversity(null);
    setSelectedService(null);
    navigate({ activeTab: 'account' });
  }
  // UI States
  const [activeTab, setActiveTab] = navigation.field('activeTab');
  const [selectedCategory, setSelectedCategory] = navigation.field('selectedCategory');
  const [selectedCourseTrack, setSelectedCourseTrack] = navigation.field('selectedCourseTrack');
  const [selectedServiceTrack, setSelectedServiceTrack] = navigation.field('selectedServiceTrack');
  const [selectedServiceDepartment, setSelectedServiceDepartment] = useState<string>('all');
  const [courseNavigationField, setCourseNavigationField] = navigation.field('courseNavigationField');
  const [courseNavigationMajor, setCourseNavigationMajor] = useState<{ nameAr: string; nameEn?: string; fieldName?: string } | null>(null);
  const [scholarshipNavigationMajor, setScholarshipNavigationMajor] = useState<string>('');
  const [universityNavigationMajor, setUniversityNavigationMajor] = useState<string>('');
  const [universityNavigationCountry, setUniversityNavigationCountry] = useState<string>('');
  const [majorNavigationQuery, setMajorNavigationQuery] = useState<string>('');
  const [majorNavigationDegree, setMajorNavigationDegree] = useState<string>('');

  const [directCountry, setDirectCountry] = useState<CountryDestination | null>(null);
  const [directCareer, setDirectCareer] = useState<CareerOpportunityPreview | null>(null);
  const countriesForView = directCountry && !countries.some((item) => item.id === directCountry.id || item.slug === directCountry.slug)
    ? [directCountry, ...countries]
    : countries;
  const careersForView = directCareer && !careers.some((item) => item.id === directCareer.id || item.slug === directCareer.slug)
    ? [directCareer, ...careers]
    : careers;

  useEffect(() => {
    if (publicDataMode !== 'api' || !directCountry?.slug) return;
    let active = true;
    const refresh = async () => {
      if (document.visibilityState === 'hidden') return;
      try { const country = mapCountry(await ApiClient.getStudyDestinationBySlug(directCountry.slug!), language); if (active) setDirectCountry(country); }
      catch (cause) { if (active && cause instanceof Error && cause.message === 'Study destination not found') setDirectCountry(null); }
    };
    const imageRefreshTimer = window.setInterval(refresh, 180000);
    window.addEventListener('focus', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { active = false; window.clearInterval(imageRefreshTimer); window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [publicDataMode, directCountry?.slug, language]);

  const routerLocation = useRouterLocation();
  const prevRouterLocationRef = useRef({
    key: routerLocation.key,
    pathname: routerLocation.pathname,
    search: routerLocation.search,
    hash: routerLocation.hash,
  });
  const directRouteHydrated = useRef(false);
  const directRoutePushNext = useRef(false);
  const initialLocation = useRef({ pathname: window.location.pathname, search: window.location.search, hash: window.location.hash });
  const directRouteRequest = useRef('');

  const activeTabRef = useRef(navigation.state.activeTab);
  activeTabRef.current = navigation.state.activeTab;

  // React to client-side React Router <Link> transitions (e.g. clicking «عرض التفاصيل» inside StudentWorkspacePage)
  useEffect(() => {
    const prev = prevRouterLocationRef.current;
    if (prev.key === routerLocation.key) return;
    const isStudentPath = /^\/(?:(?:ar|en)\/)?student\/?$/i.test(routerLocation.pathname);
    const isInternalStudentTabSwitch =
      isStudentPath &&
      (activeTabRef.current === 'account' || /^\/(?:(?:ar|en)\/)?student\/?$/i.test(prev.pathname));
    prevRouterLocationRef.current = {
      key: routerLocation.key,
      pathname: routerLocation.pathname,
      search: routerLocation.search,
      hash: routerLocation.hash,
    };
    if (isInternalStudentTabSwitch) return;
    initialLocation.current = {
      pathname: routerLocation.pathname,
      search: routerLocation.search,
      hash: routerLocation.hash,
    };
    directRouteHydrated.current = false;
    directRouteRequest.current = '';
    directRoutePushNext.current = true;
  }, [routerLocation.key, routerLocation.pathname, routerLocation.search, routerLocation.hash]);

  // Access Restriction State
  const [accessDeniedMessage, setAccessDeniedMessage] = useState<string | null>(null);

  const triggerAccessDenied = (msg: string = t('public_template_access_denied')) => {
    setAccessDeniedMessage(msg);
  };

  useEffect(() => {
    if (!accessDeniedMessage) return;
    const timer = setTimeout(() => {
      setAccessDeniedMessage(null);
    }, 3200);
    return () => clearTimeout(timer);
  }, [accessDeniedMessage]);
  useEffect(() => {
    if (directRouteHydrated.current) return;
    if (publicDataMode === 'prototype' && Object.values(publicLive.statuses).includes('loading')) return;
    const segments = initialLocation.current.pathname.split('/').filter(Boolean);
    if (segments[0] === 'ar' || segments[0] === 'en') segments.shift();
    const [section = '', rawKey = ''] = segments;
    const key = decodeURIComponent(rawKey || '');
    const params = new URLSearchParams(initialLocation.current.search);
    const searchAnchor = decodeURIComponent(initialLocation.current.hash.replace(/^#/, ''));
    const searchTerm = params.get('match') || '';
    const matchesKey = (item: any) => [item?.slug, item?.publicId, item?.id, item?.toolKey].filter(Boolean).some((value) => String(value) === key);
    const finish = (patch: Parameters<typeof replaceNavigation>[0]) => {
      directRouteHydrated.current = true;
      directRouteRequest.current = '';
      const usePush = directRoutePushNext.current;
      directRoutePushNext.current = false;
      const nextPatch = { ...patch, detailSearchAnchor: searchAnchor, detailSearchTerm: searchTerm };
      if (usePush) {
        navigate(nextPatch);
      } else {
        replaceNavigation(nextPatch);
      }
    };
    const fetchOnce = (requestKey: string, request: () => Promise<void>) => {
      if (directRouteRequest.current === requestKey) return;
      directRouteRequest.current = requestKey;
      void request().catch(() => {
        // A direct owner URL that no longer exists degrades to its public list without inventing fallback data.
        const category = section === 'international-tests' ? 'exams' : section === 'careers' ? 'jobs' : (section as CategoryType);
        finish({ activeTab: section === 'tools' ? 'ai-tools' : 'search', selectedCategory: category || 'all' });
      });
    };

    let patch: Parameters<typeof replaceNavigation>[0] | null = null;
    if (!section) {
      setIsStudyingCourse(false);
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem('mn_is_studying_course');
      }
      patch = { activeTab: 'home' };
    }
    else if (section === 'login' || section === 'signup' || section === 'register' || section === 'verify-email' || section === 'forgot-password' || section === 'reset-password') patch = { activeTab: 'auth' };
    else if (section === 'student') patch = { activeTab: 'account' };
    else if (section === 'favorites') patch = { activeTab: 'favorites' };
    else if (section === 'channels') patch = { activeTab: 'channels' };
    else if (section === 'notifications') patch = { activeTab: 'notifications' };
    else if (section === 'tracker') patch = { activeTab: 'tracker' };
    else if (section === 'search') patch = { activeTab: 'search', selectedCategory: 'all', globalSearchQuery: params.get('q') || '' };
    else if (section === 'compare') patch = {
      activeTab: 'search', selectedCategory: 'all', isComparePage: true,
      compareType: params.get('type') || 'universities',
      compareItems: params.get('items') || '',
    };
    else if (section === 'scholarships') {
      const selected = key ? scholarships.find(matchesKey) || null : null;
      if (key && publicDataMode === 'api') {
        fetchOnce(`scholarships:${key}`, async () => {setRetiredScholarshipReference(undefined);try{finish({ activeTab: 'search', selectedCategory: 'scholarships', selectedScholarship: mapPublicScholarshipDto(await ApiClient.getScholarshipBySlug(key)) });}catch(error){const reference=await ApiClient.getScholarshipReference(key);if(reference)setRetiredScholarshipReference(reference);throw error;}});
        return;
      }
      patch = { activeTab: 'search', selectedCategory: 'scholarships', selectedScholarship: selected };
    } else if (section === 'universities') {
      const selected = key ? universities.find(matchesKey) || null : null;
      if (key && publicDataMode === 'api') {
        fetchOnce(`universities:${key}`, async () => {
          const mapped = mapPublicUniversityDto(await ApiClient.getUniversityBySlug(key, language));
          finish({
            activeTab: 'search',
            selectedCategory: 'universities',
            selectedUniversity: mapped.hasFullDetails === false ? null : mapped,
          });
        });
        return;
      }
      patch = {
        activeTab: 'search',
        selectedCategory: 'universities',
        selectedUniversity: selected && selected.hasFullDetails === false ? null : selected,
      };
    } else if (section === 'majors') {
      const selected = key ? majors.find(matchesKey) || null : null;
      if (key && publicDataMode === 'api') {
        const level = segments[2] || params.get('level') || undefined;
        fetchOnce(`majors:${key}:${level || ''}`, async () => finish({ activeTab: 'search', selectedCategory: 'majors', selectedMajor: mapPublicMajorDto(await ApiClient.getMajorBySlug(key, undefined, level)) }));
        return;
      }
      patch = { activeTab: 'search', selectedCategory: 'majors', selectedMajor: selected };
    } else if (section === 'courses') {
      const ownerSelected = key ? [...courses, ...paidCourses].find(matchesKey) || null : null;
      const importedSelected = key ? importedCourses.find(matchesKey) || null : null;
      if (key && publicDataMode === 'api') {
        fetchOnce(`courses:${key}`, async () => {
          const mapped = mapCourse(await ApiClient.getCourseBySlug(key));
          finish(mapped.track === 'imported'
            ? { activeTab: 'search', selectedCategory: 'courses', selectedCourseTrack: 'imported', selectedImportedCourse: mapped.imported }
            : { activeTab: 'search', selectedCategory: 'courses', selectedCourseTrack: mapped.track, selectedCourse: mapped.course });
        });
        return;
      }
      if (ownerSelected) {
        patch = { activeTab: 'search', selectedCategory: 'courses', selectedCourseTrack: ownerSelected.accessType === 'PAID' ? 'paid' : 'native', selectedCourse: ownerSelected };
      } else if (importedSelected) {
        patch = { activeTab: 'search', selectedCategory: 'courses', selectedCourseTrack: 'imported', selectedImportedCourse: importedSelected };
      } else {
        patch = { activeTab: 'search', selectedCategory: 'courses', selectedCourseTrack: null };
      }
    } else if (['articles', 'news', 'study-guides', 'checklists', 'faqs', 'pages', 'landing'].includes(section)) {
      const selected = key ? articles.find(matchesKey) || null : null;
      if (key && !selected && publicDataMode === 'api') {
        fetchOnce(`articles:${key}`, async () => finish({ activeTab: 'search', selectedCategory: 'articles', selectedArticle: mapArticle(await ApiClient.getCmsContentBySlug(key, language)) }));
        return;
      }
      patch = { activeTab: 'search', selectedCategory: 'articles', selectedArticle: selected };
    } else if (section === 'content') {
      if (key && publicDataMode === 'api') {
        fetchOnce(`content:${key}`, async () => finish({ activeTab: 'search', selectedCategory: 'articles', selectedArticle: mapArticle(await ApiClient.getCmsContentBySlug(key, language)) }));
        return;
      }
      patch = { activeTab: 'search', selectedCategory: 'articles' };
    } else if (section === 'services') {
      const selected = key ? services.find(matchesKey) || findUnifiedServiceByKey(key, services) || null : null;
      if (key && !selected && publicDataMode === 'api') {
        fetchOnce(`services:${key}`, async () => {
          const service = mapService(await ApiClient.getServiceBySlug(key,language),language);
          finish({ activeTab: 'search', selectedCategory: 'services', selectedServiceTrack: service.audience, selectedService: service });
        });
        return;
      }
      patch = { activeTab: 'search', selectedCategory: 'services', selectedServiceTrack: selected?.audience || null, selectedService: selected };
    } else if (section === 'international-tests') {
      const selected = key ? exams.find(matchesKey) || null : null;
      if (key && !selected && publicDataMode === 'api') {
        fetchOnce(`international-tests:${key}`, async () => finish({ activeTab: 'search', selectedCategory: 'exams', selectedExam: mapExam(await ApiClient.getInternationalTestBySlug(key)) }));
        return;
      }
      patch = { activeTab: 'search', selectedCategory: 'exams', selectedExam: selected };
    } else if (section === 'countries') {
      const selected = key ? countriesForView.find(matchesKey) || null : null;
      if (key && !selected && publicDataMode === 'api') {
        fetchOnce(`countries:${key}`, async () => {
          directRouteRequest.current = '';
          setDirectCountry(mapCountry(await ApiClient.getStudyDestinationBySlug(key), language));
        });
        return;
      }
      patch = { activeTab: 'search', selectedCategory: 'countries', nestedDetailId: selected ? key : '' };
    } else if (section === 'careers') {
      const selected = key ? careersForView.find(matchesKey) || null : null;
      if (key && !selected && publicDataMode === 'api') {
        fetchOnce(`careers:${key}`, async () => {
          directRouteRequest.current = '';
          setDirectCareer(mapCareer(await ApiClient.getCareerJobBySlug(key)));
        });
        return;
      }
      patch = { activeTab: 'search', selectedCategory: 'jobs', nestedDetailId: selected ? selected.id : '' };
    } else if (section === 'tools') {
      const detailKey = params.get('detail') || '';
      const detail = detailKey ? tools.find((item) => item.id === detailKey || item.toolKey === detailKey) : null;
      patch = { activeTab: 'ai-tools', selectedCategory: 'all', nestedDetailId: detail?.id || '' };
    } else {
      // The host router owns unknown routes; do not rewrite them from the public template.
      directRouteHydrated.current = true;
      return;
    }

    finish(patch);
  }, [publicDataMode, scholarships, universities, majors, countriesForView, exams, courses, paidCourses, importedCourses, articles, services, careersForView, tools, publicLive.statuses, navigate, replaceNavigation, language, routerLocation.key, routerLocation.pathname, routerLocation.search, routerLocation.hash]);
  useEffect(() => {
    if (selectedCategory !== 'courses') {
      setSelectedCourseTrack(null);
      setCourseNavigationField('');
    }
  }, [selectedCategory]);

  useEffect(() => {
    if (selectedCategory !== 'services') {
      setSelectedServiceTrack(null);
      setSelectedServiceDepartment('all');
    }
  }, [selectedCategory]);

  const justClickedSearchRef = useRef(false);

  useEffect(() => {
    if (justClickedSearchRef.current) {
      justClickedSearchRef.current = false;
      return;
    }
    setIsHeaderSearchVisible(false);
  }, [navigation.state]);

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = readStored('manaratak_dark_mode');
    if (saved !== null) return saved === 'true';
    return window.matchMedia?.('(prefers-color-scheme: dark)').matches || false;
  });

  // Search & Filter States
  const [searchQuery, setSearchQuery] = navigation.field('searchQuery');
  const [globalSearchQuery, setGlobalSearchQuery] = navigation.field('globalSearchQuery');
  const [isHeaderSearchVisible, setIsHeaderSearchVisible] = useState(!!globalSearchQuery);
  const [isSmartSearchOpen, setIsSmartSearchOpen] = navigation.field('isSmartSearchOpen');
  const [selectedCountry, setSelectedCountry] = navigation.field('selectedCountry');
  const [selectedDegree, setSelectedDegree] = navigation.field('selectedDegree');
  const [onlyFullyFunded, setOnlyFullyFunded] = navigation.field('onlyFullyFunded');
  const [onlyWithoutIelts, setOnlyWithoutIelts] = navigation.field('onlyWithoutIelts');

  // Domain datasets are owner-API backed in live mode. Prototype data is available only through the explicit dynamic prototype adapter.
  const [milestones, setMilestones] = useState<ApplicationMilestone[]>(() => {
    return publicDataMode === 'prototype'
      ? readStoredArray<ApplicationMilestone>('manaratak_milestones', INITIAL_MILESTONES)
      : [];
  });

  const [guestFavorites, setGuestFavorites] = useState<GuestFavoriteEntry[]>(() =>
    publicDataMode === 'api' ? readGuestFavorites() : [],
  );

  const [favoriteKeys, setFavoriteKeys] = useState<FavoriteKey[]>(() => {
    if (publicDataMode !== 'prototype') {
      return readGuestFavorites().map((entry) => entry.key);
    }
    const savedV2 = readStored('manaratak_favorites_v2');
    if (savedV2) {
      try {
        const parsed = JSON.parse(savedV2);
        if (Array.isArray(parsed)) return [...new Set(parsed.filter((item): item is FavoriteKey => typeof item === 'string' && /^(scholarship|university|major|country|course|exam|article|service|tool|career):.+$/.test(item)))];
      } catch (_) {
        // Fall through to legacy migration.
      }
    }

    const legacy = readStored('manaratak_favorites');
    if (legacy) {
      try {
        const parsed = JSON.parse(legacy);
        if (Array.isArray(parsed)) return parsed.filter((item) => typeof item === 'string').map((id) => `scholarship:${id}` as FavoriteKey);
      } catch (_) {
        // Ignore malformed legacy storage.
      }
    }

    return ['scholarship:csc-china', 'scholarship:chevening-uk'];
  });

  const [notifications, setNotifications] = useState<PushNotificationItem[]>(() => {
    if (publicDataMode !== 'prototype') return [];
    const stored = readStoredArray<PushNotificationItem>('manaratak_notifications', INITIAL_NOTIFICATIONS);
    const merged = [
      ...stored,
      ...INITIAL_NOTIFICATIONS.filter((seed) => !stored.some((existing) => existing.id === seed.id)),
    ];
    return merged
      .filter(
        (item, index, list) =>
          !item.title.includes('مرحباً بك في منصة منارتك') ||
          list.findIndex((candidate) => candidate.title.includes('مرحباً بك في منصة منارتك')) === index,
      )
      .map((item) =>
        item.title.includes('مرحباً بك في منصة منارتك')
          ? {
              ...item,
              id: 'welcome-v29',
              actionType: item.actionType || 'scholarship',
              targetId: item.targetId || 'csc-china',
              body: t('public_template_preview_notifications'),
            }
          : item,
      );
  });

  // Modal Dialogs
  const [isMenuOpen, setIsMenuOpen] = useState<boolean>(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState<boolean>(false);
  const [isChannelsOpen, setIsChannelsOpen] = useState<boolean>(false);
  const [liveUnreadNotifications, setLiveUnreadNotifications] = useState(0);
  const [publicNotifReadIds, setPublicNotifReadIds] = useState<string[]>(() =>
    readPublicNotificationReadIds(),
  );
  const [cycleIntent,setCycleIntent]=useState<{input:Parameters<typeof ApiClient.createMyStudentApplicationTracker>[0];cycles:Array<{id:string;cycleKey:string}>}|null>(null);
  const [cycleBusy,setCycleBusy]=useState(false);
  const finishCycleTracking=()=>{
    setCycleIntent(null);setSelectedScholarship(null);
    window.history.replaceState({...window.history.state}, '', '/student?tab=journey');
    setActiveTab('account');
  };
  const requestCycleTracking=async(input:Parameters<typeof ApiClient.createMyStudentApplicationTracker>[0])=>{
    const owner=await ApiClient.getScholarshipApplicationCycles(input.scholarshipId);
    if(!owner.cycles.length) throw new Error(language==='en'?'No published application cycle is available.':'لا توجد دورة تقديم منشورة متاحة.');
    if(owner.cycles.length>1){setCycleIntent({input:{...input,scholarshipId:owner.scholarshipId},cycles:owner.cycles});return;}
    await ApiClient.createMyStudentApplicationTracker({...input,scholarshipId:owner.scholarshipId,cycleId:owner.cycles[0].id});
    finishCycleTracking();
  };

  const [selectedScholarship, setSelectedScholarship] = navigation.field('selectedScholarship');
  const [selectedMajor, setSelectedMajorState] = navigation.field('selectedMajor');
  const majorDetailRequest = useRef(0);
  const majorDetailLocale = useRef(language); majorDetailLocale.current = language;
  const setSelectedMajor = (item: Major | null) => {
    const request = ++majorDetailRequest.current;
    const requestLocale = language;
    setSelectedMajorState(item);
    if (item?.slug && publicDataMode === 'api' && !item.contentSections?.length) {
      void ApiClient.getMajorBySlug(item.slug, language, item.degreeLevelName).then((dto) => {
        if (request === majorDetailRequest.current && requestLocale === majorDetailLocale.current) setSelectedMajorState(mapPublicMajorDto(dto));
      }).catch(() => { if (request === majorDetailRequest.current && requestLocale === majorDetailLocale.current) setSelectedMajorState(null); });
    }
  };
  const [selectedUniversity, setSelectedUniversity] = navigation.field('selectedUniversity');
  const [selectedExam, setSelectedExam] = navigation.field('selectedExam');
  const [selectedCourse, setSelectedCourse] = navigation.field('selectedCourse');
  const [selectedImportedCourse, setSelectedImportedCourse] = navigation.field('selectedImportedCourse');
  const [selectedArticle, setSelectedArticle] = navigation.field('selectedArticle');
  useEffect(() => {
    if (publicDataMode !== 'api' || !selectedArticle) return;
    let active = true;
    const refreshArticle = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const current = mapArticle(await ApiClient.getCmsContentBySlug(selectedArticle.slug, language));
        if (active) setSelectedArticle(current);
      } catch (reason) {
        if (active && reason instanceof Error && reason.message === 'CMS content not found') {
          setSelectedArticle(null);
          setAccessDeniedMessage(t('public_template_content_unpublished'));
        }
      }
    };
    window.addEventListener('focus', refreshArticle);
    document.addEventListener('visibilitychange', refreshArticle);
    return () => { active = false; window.removeEventListener('focus', refreshArticle); document.removeEventListener('visibilitychange', refreshArticle); };
  }, [publicDataMode, selectedArticle?.slug, language]);
  const [selectedService, setSelectedService] = navigation.field('selectedService');
  useEffect(() => {
    if (publicDataMode !== 'api' || !selectedService?.slug) return;
    // Our audited V5.0 catalog services (166 services across 3 sectors) render complete details directly
    // without requiring a separate backend publish lookup that would 404 and close the detail view.
    if (findUnifiedServiceByKey(selectedService.slug || selectedService.id)) return;
    let active = true, generation = 0;
    const refresh = async () => {
      if (document.visibilityState === 'hidden') return;
      const current = ++generation;
      try {
        const value = mapService(await ApiClient.getServiceBySlug(selectedService.slug!, language), language);
        if (active && current === generation) setSelectedService(value);
      } catch (error) {
        if (active && current === generation && error instanceof Error && error.message === 'Service not found') {
          setSelectedService(null); setAccessDeniedMessage(t('public_template_service_unpublished'));
        }
      }
    };
    void refresh();
    window.addEventListener('focus', refresh); document.addEventListener('visibilitychange', refresh);
    return () => { active = false; window.removeEventListener('focus', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [publicDataMode, selectedService?.slug, selectedService?.id, language]);
  const [serviceReturnTab, setServiceReturnTab] = navigation.field('serviceReturnTab');
  const [favoriteLaunch, setFavoriteLaunch] = navigation.field('favoriteLaunch');
  const [countryNavigationName, setCountryNavigationName] = navigation.field('countryNavigationName');
  const [examNavigationQuery, setExamNavigationQuery] = navigation.field('examNavigationQuery');
  const [detailSearchAnchor, setDetailSearchAnchor] = navigation.field('detailSearchAnchor');
  const [detailSearchTerm, setDetailSearchTerm] = navigation.field('detailSearchTerm');
  const [isStudyingCourse, setIsStudyingCourse] = useState<boolean>(() => {
    if (publicDataMode === 'prototype' && typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage.getItem('mn_is_studying_course') === 'true';
    }
    return false;
  });

  useEffect(() => {
    if (publicDataMode === 'prototype' && typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('mn_is_studying_course', isStudyingCourse ? 'true' : 'false');
    }
  }, [isStudyingCourse, publicDataMode]);
  const [activeToast, setActiveToast] = useState<PushNotificationItem | null>(null);
  const [liveFavoriteGroups, setLiveFavoriteGroups] = useState<Record<string, { kind: FavoriteKind; canonicalId: string; aliases: string[] }>>({});
  const [liveStudentSignedIn, setLiveStudentSignedIn] = useState<boolean>(false);
  const liveStudentSignedInRef = useRef(false);
  const majorDetailCacheRef = useRef<Map<string, Major>>(new Map());
  const selectedMajorIdRef = useRef<string | null>(null);
  selectedMajorIdRef.current = selectedMajor?.id ?? null;
  const scholarshipDetailCacheRef = useRef<Map<string, Scholarship>>(new Map());
  const courseDetailCacheRef = useRef<Map<string, { course: Course; imported?: ImportedCourse | null }>>(new Map());

  const activeCountryIdentity = navigation.state.nestedDetailId || countryNavigationName || '';
  const activeCountryForGraph = countriesForView.find((country) =>
    country.id === activeCountryIdentity ||
    country.publicId === activeCountryIdentity ||
    country.slug === activeCountryIdentity ||
    country.iso2Code === activeCountryIdentity.toUpperCase(),
  );

  const [retiredScholarshipReference,setRetiredScholarshipReference]=useState<PublicScholarshipReferenceState|undefined>();
  const publicGraph = usePublicRelationshipGraph(publicDataMode, {
    majorSlug: selectedMajor?.slug || (selectedMajor ? selectedMajor.id : undefined),
    universitySlug: selectedUniversity?.slug || (selectedUniversity ? selectedUniversity.id : undefined),
    scholarshipSlug: selectedScholarship?.slug || (selectedScholarship ? selectedScholarship.id : undefined),
    countryIso2Code: activeCountryForGraph?.iso2Code ?? (/^[a-z]{2}$/i.test(activeCountryIdentity) ? activeCountryIdentity.toUpperCase() : undefined),
    locale: language,
  });

  const byIdentity = <T extends { id: string; publicId?: string; slug?: string; ownerId?: string }>(items: T[], identity: string): T | undefined =>
    items.find((item) => item.id === identity || item.publicId === identity || item.slug === identity || item.ownerId === identity);

  const testNavigationRequest = useRef(0);
  const [testNavigationUnavailable, setTestNavigationUnavailable] = useState(false);
  useEffect(() => {
    testNavigationRequest.current += 1;
    setTestNavigationUnavailable(false);
  }, [selectedScholarship, selectedUniversity, selectedMajor, selectedCourse, selectedImportedCourse, selectedExam, selectedArticle, selectedCategory, countryNavigationName, activeTab, language, publicDataMode]);
  useEffect(() => () => { testNavigationRequest.current += 1; }, []);

  // Hydrate full scholarship details on demand when opened from the ultra-fast summary list.
  const [hydratedScholarshipDetail, setHydratedScholarshipDetail] = useState<Scholarship | null>(null);
  const [failedHydrationSlug, setFailedHydrationSlug] = useState<string | null>(null);

  const selectedScholarshipCacheKey = selectedScholarship?.slug ? `${language}:${selectedScholarship.slug}` : '';
  const cachedFullScholarship = selectedScholarshipCacheKey
    ? scholarshipDetailCacheRef.current.get(selectedScholarshipCacheKey) ?? null
    : null;

  const isSelectedScholarshipSummaryOnly = Boolean(
    publicDataMode === 'api' &&
      selectedScholarship?.slug &&
      !selectedScholarship.publishedData?.majorStructure &&
      !selectedScholarship.publishedData?.benefitGroups?.length &&
      !(selectedScholarship.publishedData?.benefits?.length) &&
      !(selectedScholarship.publishedData?.requiredDocumentItems?.length) &&
      !(selectedScholarship.publishedData?.eligibilityItems?.length) &&
      !selectedScholarship.description?.trim(),
  );

  useEffect(() => {
    if (!isSelectedScholarshipSummaryOnly || !selectedScholarship?.slug) {
      setHydratedScholarshipDetail(null);
      setFailedHydrationSlug(null);
      return;
    }
    const cacheKey = `${language}:${selectedScholarship.slug}`;
    const cached = scholarshipDetailCacheRef.current.get(cacheKey);
    if (cached) {
      setHydratedScholarshipDetail(cached);
      setFailedHydrationSlug(null);
      return;
    }
    let active = true;
    setFailedHydrationSlug(null);
    void ApiClient.getScholarshipBySlug(selectedScholarship.slug, language)
      .then((fullDto) => {
        if (!active) return;
        const mapped = mapPublicScholarshipDto(fullDto);
        scholarshipDetailCacheRef.current.set(cacheKey, mapped);
        setHydratedScholarshipDetail(mapped);
      })
      .catch(() => {
        if (active) {
          setHydratedScholarshipDetail(null);
          setFailedHydrationSlug(selectedScholarship.slug ?? null);
        }
      });
    return () => { active = false; };
  }, [isSelectedScholarshipSummaryOnly, selectedScholarship, language]);

  const activeScholarshipForModal =
    selectedScholarship &&
    cachedFullScholarship
      ? cachedFullScholarship
      : selectedScholarship &&
          hydratedScholarshipDetail &&
          hydratedScholarshipDetail.slug === selectedScholarship.slug
        ? hydratedScholarshipDetail
        : selectedScholarship;

  const isLoadingScholarshipDetails = Boolean(
    isSelectedScholarshipSummaryOnly &&
      selectedScholarship?.slug &&
      !cachedFullScholarship &&
      hydratedScholarshipDetail?.slug !== selectedScholarship.slug &&
      failedHydrationSlug !== selectedScholarship.slug,
  );

  const openPublishedExamByIdentity = async (identity: string) => {
    const requestId = ++testNavigationRequest.current;
    setTestNavigationUnavailable(false);
    try {
      const exam = publicDataMode === 'prototype'
        ? byIdentity(exams, identity)
        : mapExam(await loadPublishedTestReference(
          byIdentity(exams, identity)?.ownerId || identity,
          id => ApiClient.getInternationalTestById(id, language),
        ));
      if (!exam || requestId !== testNavigationRequest.current) return;
      setCountryNavigationName('');
      setSelectedScholarship(null);
      setSelectedUniversity(null);
      setSelectedMajor(null);
      setSelectedArticle(null);
      setSelectedImportedCourse(null);
      setSelectedCourse(null);
      setSelectedExam(exam);
      setActiveTab('search');
      setSelectedCategory('exams');
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      if (requestId === testNavigationRequest.current) setTestNavigationUnavailable(true);
    }
  };

  const graphIdentityTarget = <T extends { id: string; publicId?: string; slug?: string; ownerId?: string },
  >(
    items: T[],
    identity: string,
    graphIdentities: Array<{ ownerId: string; publicId?: string; slug?: string }> = [],
  ): T | undefined => {
    const direct = byIdentity(items, identity);
    if (direct) return direct;
    const graphIdentity = graphIdentities.find((item) =>
      item.ownerId === identity || item.publicId === identity || item.slug === identity,
    );
    if (!graphIdentity) return undefined;
    return items.find((item) =>
      item.ownerId === graphIdentity.ownerId ||
      (graphIdentity.publicId && item.publicId === graphIdentity.publicId) ||
      (graphIdentity.slug && (item.slug === graphIdentity.slug || item.id === graphIdentity.slug)),
    );
  };

  const openPublishedScholarshipByIdentity = async (
    identity: string,
    graphIdentities: StablePublicGraphIdentity[] = [],
  ) => {
    const cached = scholarshipDetailCacheRef.current.get(identity);
    const local = cached || graphIdentityTarget(scholarships, identity, graphIdentities);
    if (local) {
      setCountryNavigationName('');
      setSelectedUniversity(null);
      setSelectedMajor(null);
      setSelectedExam(null);
      setSelectedImportedCourse(null);
      setSelectedCourse(null);
      setSelectedScholarship(local);
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    const graphIdentity = graphIdentities.find((item) =>
      item.ownerId === identity || item.publicId === identity || item.slug === identity,
    );
    const slug = graphIdentity?.slug || identity.trim();
    if (!slug || publicDataMode !== 'api') return;
    try {
      const dto = await ApiClient.getScholarshipBySlug(slug, language);
      const mapped = mapPublicScholarshipDto(dto);
      scholarshipDetailCacheRef.current.set(slug, mapped);
      scholarshipDetailCacheRef.current.set(mapped.id, mapped);
      setCountryNavigationName('');
      setSelectedUniversity(null);
      setSelectedMajor(null);
      setSelectedExam(null);
      setSelectedImportedCourse(null);
      setSelectedCourse(null);
      setSelectedScholarship(mapped);
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      // Public owner API remains authoritative; do not substitute prototype data.
    }
  };

  const openPublishedCourseByIdentity = async (
    courseKey: string,
    graphIdentities: StablePublicGraphIdentity[] = [],
  ) => {
    const cached = courseDetailCacheRef.current.get(courseKey);
    const localImported = cached?.imported || graphIdentityTarget(importedCourses, courseKey, graphIdentities);
    const localNative = cached?.course || graphIdentityTarget([...courses, ...paidCourses], courseKey, graphIdentities);
    setCountryNavigationName('');
    setSelectedMajor(null);
    setSelectedUniversity(null);
    setSelectedScholarship(null);
    setSelectedExam(null);
    if (localImported) {
      setSelectedCourse(null);
      setSelectedImportedCourse(localImported);
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    if (localNative) {
      setSelectedImportedCourse(null);
      setSelectedCourse(localNative);
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }

    const graphIdentity = graphIdentities.find((item) =>
      item.ownerId === courseKey || item.publicId === courseKey || item.slug === courseKey,
    );
    const slug = graphIdentity?.slug || (/^[a-z0-9-]+$/i.test(courseKey.trim()) ? courseKey.trim() : '');
    if (slug && publicDataMode === 'api') {
      try {
        const dto = await ApiClient.getCourseBySlug(slug, language);
        const mapped = mapCourse(dto);
        courseDetailCacheRef.current.set(courseKey, mapped);
        courseDetailCacheRef.current.set(slug, mapped);
        if (mapped.imported) {
          setSelectedCourse(null);
          setSelectedImportedCourse(mapped.imported);
        } else {
          setSelectedImportedCourse(null);
          setSelectedCourse(mapped.course);
        }
        window.scrollTo({ top: 0, behavior: 'instant' });
        return;
      } catch {
        // Fall back cleanly to pre-filtered Courses directory
      }
    }

    setSearchQuery(courseKey);
    setCourseNavigationField('');
    setSelectedCourseTrack('imported');
    setSelectedCategory('courses');
    setActiveTab('search');
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openPublishedUniversity = async (uni: University) => {
    if (publicDataMode === 'api' && uni.hasFullDetails === false) {
      return;
    }
    const hasRichDetails = Boolean(
      uni.publishedData?.publicProfile ||
        (uni.publishedData?.rankings?.length ?? 0) > 0 ||
        (uni.publishedData?.academicPrograms?.length ?? 0) > 0,
    );
    if (publicDataMode === 'api' && !hasRichDetails && uni.slug) {
      setSelectedUniversity(uni);
      window.scrollTo({ top: 0, behavior: 'instant' });
      try {
        const dto = await ApiClient.getUniversityBySlug(uni.slug, language);
        const mapped = mapPublicUniversityDto(dto);
        if (mapped.hasFullDetails === false) {
          setSelectedUniversity(null);
          return;
        }
        setSelectedUniversity(mapped);
      } catch {
        // Keep current view cleanly
      }
      return;
    }
    setSelectedUniversity(uni);
    window.scrollTo({ top: 0, behavior: 'instant' });
  };

  const openPublishedUniversityByIdentity = async (
    identity: string,
    graphIdentities: StablePublicGraphIdentity[] = [],
  ) => {
    const local = graphIdentityTarget(universities, identity, graphIdentities);
    if (local) {
      if (publicDataMode === 'api' && local.hasFullDetails === false) return;
      setCountryNavigationName('');
      setSelectedScholarship(null);
      setSelectedMajor(null);
      void openPublishedUniversity(local);
      return;
    }
    const graphIdentity = graphIdentities.find((item) =>
      item.ownerId === identity || item.publicId === identity || item.slug === identity,
    );
    const targetSlug = graphIdentity?.slug || identity;
    if (!targetSlug || publicDataMode !== 'api') return;
    try {
      const dto = await ApiClient.getUniversityBySlug(targetSlug, language);
      const mapped = mapPublicUniversityDto(dto);
      if (mapped.hasFullDetails === false) return;
      setCountryNavigationName('');
      setSelectedScholarship(null);
      setSelectedMajor(null);
      setSelectedUniversity(mapped);
      window.scrollTo({ top: 0, behavior: 'instant' });
    } catch {
      // Do not invent or substitute a relationship target.
    }
  };

  const openPublishedMajorByIdentity = async (
    identity: string,
    graphIdentities: StablePublicGraphIdentity[] = [],
    preferredDegreeLevel?: string,
  ) => {
    const cacheKey = `${language}:${identity}:${preferredDegreeLevel ?? ''}`;
    const cachedFull = majorDetailCacheRef.current.get(cacheKey);
    const local = cachedFull || graphIdentityTarget(majors, identity, graphIdentities);
    const matchesPreferredDegree = (item: Major | undefined): boolean => {
      if (!item || !preferredDegreeLevel) return Boolean(item);
      const wanted = preferredDegreeLevel.toUpperCase();
      const rawDeg = String(item.degreeLevels?.[0] || item.degreeLevelName || '').toLowerCase();
      if (wanted === 'BACHELOR') return /بكالوريوس|bachelor/.test(rawDeg);
      if (wanted === 'MASTER') return /ماجستير|master/.test(rawDeg);
      if (wanted === 'DOCTORATE') return /دكتوراه|دكتوراة|doctor|phd/.test(rawDeg);
      if (wanted === 'FELLOWSHIP') return /زمال|fellow/.test(rawDeg);
      return true;
    };
    const showMajorNow = (target: Major) => {
      setCountryNavigationName('');
      setSelectedImportedCourse(null);
      setSelectedCourse(null);
      setSelectedScholarship(null);
      setSelectedUniversity(null);
      setSelectedExam(null);
      setSelectedMajor(target);
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    if (local && matchesPreferredDegree(local)) {
      showMajorNow(local);
      if (publicDataMode === 'api' && local.slug && !local.contentSections?.length) {
        void ApiClient.getMajorBySlug(local.slug, language, preferredDegreeLevel || local.degreeLevelName)
          .then((dto) => {
            const hydrated = mapPublicMajorDto(dto);
            majorDetailCacheRef.current.set(cacheKey, hydrated);
            majorDetailCacheRef.current.set(`${language}:${hydrated.slug}:${hydrated.degreeLevelName ?? ''}`, hydrated);
            if (selectedMajorIdRef.current === local.id) setSelectedMajor(hydrated);
          })
          .catch(() => {});
      }
      return;
    }
    const graphIdentity = graphIdentities.find((item) =>
      item.ownerId === identity || item.publicId === identity || item.slug === identity,
    );
    const lookupKey = graphIdentity?.slug || identity.trim() || undefined;
    if (!lookupKey || publicDataMode !== 'api') return;

    // Only attempt direct slug lookup when lookupKey looks like a slug/UUID; otherwise go straight to fast query resolver!
    if (/^[a-z0-9-]+$/i.test(lookupKey)) {
      try {
        const dto = await ApiClient.getMajorBySlug(lookupKey, language, preferredDegreeLevel);
        const mapped = mapPublicMajorDto(dto);
        majorDetailCacheRef.current.set(cacheKey, mapped);
        showMajorNow(mapped);
        return;
      } catch {
        // Fall through to query resolver so human-readable labels still navigate cleanly
      }
    }
    const normalizedLevel = preferredDegreeLevel?.toUpperCase() as 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP' | undefined;
    await openMajorByQueryOrIdentity(lookupKey, normalizedLevel);
  };

  const openMajorByQueryOrIdentity = async (
    queryOrId: string,
    preferredDegreeLevel?: 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP',
  ) => {
    const raw = (queryOrId || '').trim();
    if (!raw) return;

    const normText = (value: string) =>
      value
        .toLowerCase()
        .replace(/[أإآ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/[\u064B-\u065F]/g, '')
        .replace(/[^\p{L}\p{N}\s]/gu, ' ')
        .replace(/\s+/g, ' ')
        .trim();

    const inferDegreeFromText = (text: string): 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP' | undefined => {
      if (/\b(?:phd|doctorate|doctoral)\b|دكتوراه/i.test(text)) return 'DOCTORATE';
      if (/\b(?:fellowship)\b|زمال[ةه]/i.test(text)) return 'FELLOWSHIP';
      if (/\b(?:master|msc|mba|ma)\b|ماجستير/i.test(text)) return 'MASTER';
      if (/\b(?:bachelor|bsc|ba)\b|بكالوريوس/i.test(text)) return 'BACHELOR';
      return preferredDegreeLevel;
    };

    const inferredLevel = inferDegreeFromText(raw);

    // Extract clean specialty label (strip code prefixes, parenthetical notes, and leading degree labels)
    const withoutCodePrefix = raw.replace(/^(?:MJR|MAS|DOC|FEL)-\d+\s*[—–:-]?\s*/i, '');
    const withoutParens = withoutCodePrefix.replace(/\([^)]*\)/g, ' ').trim();
    const beforeDash = withoutParens.split(/\s+[—–:]\s+/)[0]?.trim() || withoutParens;
    const cleanName =
      beforeDash
        .replace(/^(?:تخصص|برنامج|برامج|درجة|مسار)\s+/u, '')
        .replace(/^(?:بكالوريوس|ماجستير|دكتوراه|زمالة)\s+(?:في\s+|علوم\s+في\s+)?/u, '')
        .replace(/\.$/, '')
        .trim() || beforeDash;

    const normTarget = normText(cleanName);
    const matchesDegree = (degreeVal?: string, level?: string) => {
      if (!level) return true;
      const up = (degreeVal || '').toUpperCase();
      if (level === 'DOCTORATE') return up.includes('DOCTOR') || up.includes('PHD') || up.includes('دكتوراه');
      if (level === 'MASTER') return up.includes('MASTER') || up.includes('ماجستير');
      if (level === 'FELLOWSHIP') return up.includes('FELLOW') || up.includes('زمال');
      return up.includes('BACHELOR') || up.includes('بكالوريوس');
    };

    const openResolvedMajor = (resolved: Major) => {
      setCountryNavigationName('');
      setMajorNavigationQuery('');
      setMajorNavigationDegree('');
      navigate({
        selectedImportedCourse: null,
        selectedCourse: null,
        selectedScholarship: null,
        selectedUniversity: null,
        selectedExam: null,
        selectedArticle: null,
        selectedMajor: resolved,
      });
      window.scrollTo({ top: 0, behavior: 'instant' });
    };

    const queryCacheKey = `q:${language}:${normTarget}:${inferredLevel ?? ''}`;
    const cachedByQuery = majorDetailCacheRef.current.get(queryCacheKey);
    if (cachedByQuery) {
      openResolvedMajor(cachedByQuery);
      return;
    }

    // 1) Check already-loaded majors cache first — open immediately and hydrate sections in background!
    const directCached = majors.find(
      (item) =>
        item.id === raw ||
        item.slug === raw ||
        (item.code && item.code.toLowerCase() === raw.toLowerCase()),
    );
    const nameCached =
      directCached ||
      majors.find(
        (item) =>
          matchesDegree(item.degreeLevelName, inferredLevel) &&
          (normText(item.name) === normTarget ||
            (item.nameEn && normText(item.nameEn) === normTarget)),
      ) ||
      majors.find(
        (item) =>
          normText(item.name) === normTarget ||
          (item.nameEn && normText(item.nameEn) === normTarget),
      );

    if (nameCached) {
      openResolvedMajor(nameCached);
      if (publicDataMode === 'api' && nameCached.slug && !nameCached.contentSections?.length) {
        void ApiClient.getMajorBySlug(
          nameCached.slug,
          language,
          nameCached.degreeLevelName || inferredLevel,
        )
          .then((fullDto) => {
            const hydrated = mapPublicMajorDto(fullDto);
            majorDetailCacheRef.current.set(queryCacheKey, hydrated);
            if (selectedMajorIdRef.current === nameCached.id) setSelectedMajor(hydrated);
          })
          .catch(() => {});
      }
      return;
    }

    // 2) Live API resolution — single fast full-DTO search (no redundant 2nd getMajorBySlug round-trip!)
    if (publicDataMode === 'api') {
      if (/^[a-z0-9-]+$/i.test(raw)) {
        try {
          const dto = await ApiClient.getMajorBySlug(raw, language, inferredLevel);
          const mapped = mapPublicMajorDto(dto);
          majorDetailCacheRef.current.set(queryCacheKey, mapped);
          openResolvedMajor(mapped);
          return;
        } catch {
          // Continue to search API
        }
      }

      const words = cleanName.split(/\s+/).filter((w) => w.length >= 2);
      const searchQueries = words.length > 2 ? [cleanName, words.slice(0, 2).join(' ')] : [cleanName];

      for (const queryTerm of searchQueries) {
        if (!queryTerm) continue;
        try {
          // Omit degreeLevel in DB query so 1 single call returns all matching degree profiles & scores exact level first
          const res = await ApiClient.getMajors({
            search: queryTerm,
            locale: language,
            limit: 8,
          });

          if (res.data && res.data.length > 0) {
            const scored = res.data
              .map((candidate) => {
                const arNorm = normText(candidate.displayName || candidate.canonicalName || '');
                const enNorm = normText(candidate.canonicalName || '');
                const levelMatch = matchesDegree(
                  candidate.degreeLevel || '',
                  inferredLevel,
                );
                let score = levelMatch ? 25 : 0;
                if (arNorm === normTarget || enNorm === normTarget) score += 100;
                else if (arNorm.startsWith(normTarget) || normTarget.startsWith(arNorm)) score += 60;
                else if (arNorm.includes(normTarget) || normTarget.includes(arNorm)) score += 40;
                else score += 10;
                return { candidate, score };
              })
              .sort((a, b) => b.score - a.score);

            const best = scored[0]?.candidate;
            if (best) {
              const mapped = mapPublicMajorDto(best);
              majorDetailCacheRef.current.set(queryCacheKey, mapped);
              openResolvedMajor(mapped);
              return;
            }
          }
        } catch {
          // Try next search query or fallback to Majors directory
        }
      }
    }

    // 3) Graceful fallback: open Majors Search Directory pre-filtered with the clicked specialty name
    setMajorNavigationQuery(cleanName);
    setMajorNavigationDegree(inferredLevel || '');
    navigate({
      selectedMajor: null,
      selectedUniversity: null,
      selectedScholarship: null,
      selectedExam: null,
      selectedImportedCourse: null,
      selectedCourse: null,
      selectedArticle: null,
      selectedCategory: 'majors',
      activeTab: 'search',
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
  };



  const openSection = (target: string) => {
    setIsMenuOpen(false);
    if (target === 'channels') {
      setIsNotificationOpen(false);
      setIsChannelsOpen(false);
      navigate({ activeTab: 'channels' });
      setIsHeaderSearchVisible(false);
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    setIsChannelsOpen(false);
    if (target === 'notifications') {
      setIsNotificationOpen(false);
      navigate({ activeTab: 'notifications' });
      setIsHeaderSearchVisible(false);
      window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    setIsNotificationOpen(false);
    if (target === 'chat') {
      openStudentAccount('messages');
      return;
    }
    if (target === 'account') {
      openStudentAccount('summary');
      return;
    }
    if (publicDataMode === 'api' && ['favorites', 'tracker', 'notifications'].includes(target)) {
      navigate({ activeTab: target === 'tracker' ? 'tracker' : target === 'favorites' ? 'favorites' : 'account' });
      setIsHeaderSearchVisible(false);
      return;
    }
    if (['scholarships','universities','countries','majors','courses','exams','articles','services','jobs'].includes(target)) {
      navigate({activeTab: 'search', selectedCategory: target as CategoryType});
      setIsHeaderSearchVisible(false);
    } else if (target === 'tools' || target === 'ai-tools') {
      navigate({activeTab: 'ai-tools'});
      setIsHeaderSearchVisible(false);
    } else if (target === 'all' || target === 'home') {
      navigate({ activeTab: 'home', selectedCategory: 'all' });
      setIsHeaderSearchVisible(false);
      window.scrollTo({ top: 0, behavior: 'instant' });
    } else if (target === 'search') {
      justClickedSearchRef.current = true;
      setIsHeaderSearchVisible(true);
      navigate({ activeTab: 'search', selectedCategory: 'all' });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      setTimeout(() => {
        const searchInput = document.getElementById('header-global-search');
        if (searchInput) {
          searchInput.focus();
          (searchInput as HTMLInputElement).select();
        }
      }, 150);
    } else {
      navigate({activeTab: target as TabType});
      setIsHeaderSearchVisible(false);
    }
  };
  const openStudentTools = (toolKey?: string) => {
    setIsMenuOpen(false);
    setIsNotificationOpen(false);
    setIsChannelsOpen(false);
    navigate({
      activeTab: 'ai-tools',
      nestedDetailId: toolKey ?? '',
      favoriteLaunch: toolKey ? { kind: 'tool', id: toolKey } : null,
    });
  };
  const openLanguage = () => {
    setIsMenuOpen(false);
    setIsChannelsOpen(false);
    navigate({auxiliaryPage: 'language'});
  };
  // Close overlays when the user navigates with browser Back/Forward.
  useEffect(() => {
    const close = () => {setIsMenuOpen(false); setIsNotificationOpen(false); setIsChannelsOpen(false);};
    window.addEventListener('popstate', close);
    return () => window.removeEventListener('popstate', close);
  }, []);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(() =>
    !liveStudentAccount
      ? {
          name: 'WEGDAN GAMIL',
          email: 'student@manaratak.edu',
          gpa: '3.85',
          degreeLevel: 'ماجستير',
          targetMajor: 'علوم الحاسوب',
          englishLevel: 'IELTS 7.0',
          targetCountries: ['الصين', 'بريطانيا'], notificationsEnabled: false,
        }
      : null
  );

  // Sync Dark Mode Class and Student Profile to HTML and Body
  useEffect(() => {
    const applyPreferences = (event: Event) => {
      const preferences = (event as CustomEvent<{theme?: string; unreadNotifications?: number; displayName?: string; email?: string; clearProfile?: boolean}>).detail;
      const theme = preferences?.theme;
      if (typeof preferences?.unreadNotifications === 'number') setLiveUnreadNotifications(preferences.unreadNotifications);
      if (theme === 'DARK' || theme === 'LIGHT' || theme === 'SYSTEM') setIsDarkMode(theme === 'DARK' || (theme === 'SYSTEM' && Boolean(window.matchMedia?.('(prefers-color-scheme: dark)').matches)));
      if (preferences?.clearProfile) {
        setUserProfile(null);
        return;
      }
      if (preferences?.displayName || preferences?.email) {
        setUserProfile((prev) => ({
          name: preferences.displayName || prev?.name || 'حساب الطالب',
          email: preferences.email || prev?.email || '',
          gpa: prev?.gpa || '',
          degreeLevel: prev?.degreeLevel || '',
          targetMajor: prev?.targetMajor || '',
          englishLevel: prev?.englishLevel || '',
          targetCountries: prev?.targetCountries || [], notificationsEnabled: prev?.notificationsEnabled ?? false,
        }));
      }
    };
    window.addEventListener('manaratak-student-preferences', applyPreferences);
    return () => window.removeEventListener('manaratak-student-preferences', applyPreferences);
  }, []);
  useEffect(() => {
    writeStored('manaratak_dark_mode', String(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  }, [isDarkMode]);

  // Save to LocalStorage
  useEffect(() => {
    if (publicDataMode !== 'prototype') return;
    writeStored('manaratak_milestones', JSON.stringify(milestones));
  }, [milestones, publicDataMode]);

  useEffect(() => {
    if (publicDataMode !== 'prototype') return;
    writeStored('manaratak_favorites_v2', JSON.stringify(favoriteKeys));
  }, [favoriteKeys, publicDataMode]);


  useEffect(() => {
    if (!liveStudentAccount) return;
    let cancelled = false;
    const syncLiveFavoritesFromServer = async () => {
      if (publicDataMode !== 'api') return;
      try {
        const hydrated = await ApiClient.listMyHydratedStudentSavedItems();
        if (cancelled) return;
        const nextGroups: Record<string, { kind: FavoriteKind; canonicalId: string; aliases: string[] }> = {};
        const canonicalKeys: FavoriteKey[] = [];
        for (const { savedItem, owner } of hydrated) {
          const kind = favoriteKindFromSavedType(savedItem.entityType);
          if (!kind) continue;
          const groupKey = makeFavoriteKey(kind, savedItem.entityId);
          const aliases = [
            savedItem.entityId,
            savedItem.entitySlug,
            owner?.slug,
            owner?.publicId,
          ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
          nextGroups[groupKey] = {
            kind,
            canonicalId: savedItem.entityId,
            aliases: [...new Set(aliases)],
          };
          canonicalKeys.push(groupKey);
        }
        setLiveFavoriteGroups(nextGroups);
        setFavoriteKeys([...new Set(canonicalKeys)]);
      } catch {
        // Ignore transient sync errors cleanly
      }
    };

    const onFavoritesChanged = (event: Event) => {
      const detail = (
        event as CustomEvent<{
          source?: string;
          clear?: boolean;
          action?: 'remove' | 'add';
          entityType?: string;
          entityId?: string;
        }>
      ).detail;
      if (detail?.clear) {
        liveStudentSignedInRef.current = false;
        setLiveStudentSignedIn(false);
        setLiveFavoriteGroups({});
        const localGuest = readGuestFavorites();
        setGuestFavorites(localGuest);
        setFavoriteKeys(localGuest.map((entry) => entry.key));
        return;
      }
      if (detail?.source === 'public-template') return;
      if (detail?.source === 'workspace' && detail?.action === 'remove' && detail?.entityType && detail?.entityId) {
        const mappedKind = favoriteKindFromSavedType(detail.entityType);
        if (mappedKind) {
          const targetId = detail.entityId;
          const targetKey = makeFavoriteKey(mappedKind, targetId);
          setLiveFavoriteGroups((prev) => {
            const next: typeof prev = {};
            for (const [k, g] of Object.entries(prev)) {
              if (k === targetKey || (g.kind === mappedKind && (g.canonicalId === targetId || g.aliases.includes(targetId)))) {
                continue;
              }
              next[k] = g;
            }
            return next;
          });
          setFavoriteKeys((prev) => prev.filter((item) => item !== targetKey));
          return;
        }
      }
      void syncLiveFavoritesFromServer();
    };
    const onStudentPrefsForSession = (event: Event) => {
      const detail = (event as CustomEvent<{ clearProfile?: boolean; displayName?: string }>).detail;
      if (detail?.clearProfile) {
        liveStudentSignedInRef.current = false;
        setLiveStudentSignedIn(false);
        clearStudentWorkspaceCache();
        setLiveFavoriteGroups({});
        const localGuest = readGuestFavorites();
        setGuestFavorites(localGuest);
        setFavoriteKeys(localGuest.map((entry) => entry.key));
      } else if (detail?.displayName) {
        liveStudentSignedInRef.current = true;
        setLiveStudentSignedIn(true);
      }
    };
    window.addEventListener('manaratak-student-favorites-changed', onFavoritesChanged);
    window.addEventListener('manaratak-student-preferences', onStudentPrefsForSession);

    const isInitialStudentWorkspacePath =
      typeof window !== 'undefined' && /^\/(?:(?:ar|en)\/)?student\/?$/i.test(window.location.pathname);

    void (async () => {
      // When landing directly on /student, StudentWorkspacePage owns the primary identity + dashboard load.
      if (isInitialStudentWorkspacePath) return;
      try {
        const identity = await ApiClient.getCurrentSessionIdentity();
        if (cancelled) return;
        liveStudentSignedInRef.current = true;
        setLiveStudentSignedIn(true);
        const syncedGuestCount =
          publicDataMode === 'api' ? await syncGuestFavoritesToAccount() : 0;
        if (cancelled) return;
        let resolvedName = identity.displayName || 'حساب الطالب';
        const resolvedEmail = identity.primaryEmail || '';
        const [accountRes, hydratedRes] = await Promise.allSettled([
          ApiClient.getMyStudentDashboard(),
          publicDataMode === 'api' ? ApiClient.listMyHydratedStudentSavedItems() : Promise.resolve(null),
        ]);
        if (cancelled) return;
        if (accountRes.status === 'fulfilled') {
          const account = accountRes.value;
          primeStudentWorkspaceCache({
            identity,
            dashboard: account,
            ...(hydratedRes.status === 'fulfilled' && Array.isArray(hydratedRes.value)
              ? { hydratedSavedItems: hydratedRes.value }
              : {}),
          });
          if (account.capabilityStatus?.notifications !== 'DEGRADED') {
            setLiveUnreadNotifications(account.statistics.unreadNotifications);
          }
          if (account.workspace?.displayName) {
            resolvedName = account.workspace.displayName;
          }
          window.dispatchEvent(new CustomEvent('manaratak-student-preferences', {
            detail: { theme: account.workspace.theme, displayName: resolvedName, email: resolvedEmail },
          }));
        } else {
          setUserProfile({
            name: resolvedName,
            email: resolvedEmail,
            gpa: '',
            degreeLevel: '',
            targetMajor: '',
            englishLevel: '',
            targetCountries: [],
            notificationsEnabled: false,
          });
        }
        if (publicDataMode === 'api') {
          if (hydratedRes.status === 'fulfilled' && Array.isArray(hydratedRes.value)) {
            const nextGroups: Record<string, { kind: FavoriteKind; canonicalId: string; aliases: string[] }> = {};
            const canonicalKeys: FavoriteKey[] = [];
            for (const { savedItem, owner } of hydratedRes.value) {
              const kind = favoriteKindFromSavedType(savedItem.entityType);
              if (!kind) continue;
              const groupKey = makeFavoriteKey(kind, savedItem.entityId);
              const aliases = [
                savedItem.entityId,
                savedItem.entitySlug,
                owner?.slug,
                owner?.publicId,
              ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
              nextGroups[groupKey] = {
                kind,
                canonicalId: savedItem.entityId,
                aliases: [...new Set(aliases)],
              };
              canonicalKeys.push(groupKey);
            }
            setLiveFavoriteGroups(nextGroups);
            setFavoriteKeys([...new Set(canonicalKeys)]);
          } else if (syncedGuestCount >= 0) {
            await syncLiveFavoritesFromServer();
          }
          const pending = consumePostLoginAction();
          if (pending?.kind === 'SAVE_FAVORITE') {
            const saved = await ApiClient.createMyStudentSavedItem({
              entityType: pending.entityType,
              entityId: pending.entityId,
              entitySlug: pending.entitySlug ?? pending.entityId,
              metadata: { source: 'public-discovery-auth-handoff' },
            });
            const kind = favoriteKindFromSavedType(pending.entityType);
            if (kind && !cancelled) {
              const groupKey = makeFavoriteKey(kind, saved.entityId);
              const aliases = [...new Set([saved.entityId, saved.entitySlug, pending.entityId, pending.entitySlug].filter((v): v is string => Boolean(v)))];
              setLiveFavoriteGroups((prev) => ({ ...prev, [groupKey]: { kind, canonicalId: saved.entityId, aliases } }));
              setFavoriteKeys((prev) => [...new Set([...prev, groupKey])]);
              window.dispatchEvent(new CustomEvent('manaratak-student-favorites-changed', { detail: { source: 'public-template' } }));
            }
          } else if (pending?.kind === 'TRACK_APPLICATION') {
            if (!cancelled) await requestCycleTracking({ scholarshipId: pending.scholarshipId, scholarshipSlug: pending.scholarshipSlug, notes: pending.notes ?? t('public_template_follow_after_login'), checklistLabels: [t('public_template_documents'), t('public_template_cv'), t('public_template_motivation'), t('public_template_references'), t('public_template_official_application')] }).catch(error=>{preservePostLoginAction(pending);showFeedbackToast(t('public_template_tracker_error'),error instanceof Error?error.message:t('public_template_retry'),'system');});
          } else if (pending?.kind === 'REQUEST_SERVICE') {
            const created = await ApiClient.createMyStudentServiceRequest({ serviceId: pending.serviceId, requestParameters: pending.requestParameters, idempotencyKey: pending.idempotencyKey, consent: pending.consent });
            if (!cancelled) {
              window.history.replaceState({...window.history.state}, '', `/${language}/student?tab=services&requestId=${encodeURIComponent(created.id)}`);
              setActiveTab('account');
            }
          }
        }
      } catch (cause) {
        if (!isAuthFailureError(cause)) {
          // Transient network or 5xx error must never log the student out or wipe session UI state.
          return;
        }
        liveStudentSignedInRef.current = false;
        setLiveStudentSignedIn(false);
        // Anonymous live browsing keeps device-saved guest favorites intact until sign-in.
        if (publicDataMode === 'api') {
          const localGuest = readGuestFavorites();
          setGuestFavorites(localGuest);
          setFavoriteKeys(localGuest.map((entry) => entry.key));
        }
      }
    })();
    return () => {
      cancelled = true;
      window.removeEventListener('manaratak-student-favorites-changed', onFavoritesChanged);
      window.removeEventListener('manaratak-student-preferences', onStudentPrefsForSession);
    };
  }, [liveStudentAccount, publicDataMode]);

  useEffect(() => {
    if (publicDataMode !== 'prototype') return;
    writeStored('manaratak_notifications', JSON.stringify(notifications));
  }, [notifications, publicDataMode]);

  // Handle document direction on language change
  useEffect(() => {
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = language;
  }, [language]);

  // Instant Push Notification Chime Sound Helper
  const playPushNotificationSound = () => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContext) return;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
      osc.frequency.setValueAtTime(880, ctx.currentTime + 0.1); // A5
      gain.gain.setValueAtTime(0.15, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.35);
      osc.start(ctx.currentTime);
      osc.stop(ctx.currentTime + 0.35);
    } catch (e) {
      // Audio autoplay policy fallback
    }
  };

  const showFeedbackToast = (title: string, body: string, type: PushNotificationItem['type'] = 'system') => {
    const toast: PushNotificationItem = {
      id: `feedback-${Date.now()}`,
      title,
      body,
      timestamp: t('public_template_now'),
      type,
      read: true,
    };
    setActiveToast(toast);
    setTimeout(() => {
      setActiveToast((curr) => (curr?.id === toast.id ? null : curr));
    }, 4500);
  };

  // Trigger Interactive Push Notification Simulation
  const triggerInstantPush = (customNotification?: Partial<PushNotificationItem>) => {
    if (publicDataMode !== 'prototype') return;
    const newAlert: PushNotificationItem = {
      id: customNotification?.id || `push-${Date.now()}`,
      title: customNotification?.title || t('public_template_preview_alert'),
      body:
        customNotification?.body ||
        t('public_template_preview_alert_body'),
      timestamp: t('public_template_now'),
      type: customNotification?.type || 'system',
      read: false,
      actionType: customNotification?.actionType,
      targetId: customNotification?.targetId,
    };

    setNotifications((prev) => [newAlert, ...prev]);
    setActiveToast(newAlert);
    playPushNotificationSound();

    // Auto dismiss toast after 6 seconds
    setTimeout(() => {
      setActiveToast((curr) => (curr?.id === newAlert.id ? null : curr));
    }, 6000);
  };

  // Initial welcome push after 2.5 seconds
  useEffect(() => {
    if (publicDataMode !== 'prototype') return;
    if (notifications.some(
        (item) => item.id === 'welcome-v29' || item.title.includes('مرحباً بك في منصة منارتك'))) return;
    const timer = setTimeout(() => {
      setNotifications((previous) => previous.some((item) => item.id === 'welcome-v29') ? previous : [{
        id: 'welcome-v29', timestamp: t('public_template_now'), read: false,
        title: t('public_template_welcome'),
        body: t('public_template_preview_notifications'),
        type: 'system',
        actionType: 'scholarship',
        targetId: 'csc-china',
      }, ...previous]);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  // Deadline 3-day Local Notification Check (نظام متابعة تقدم المتعلمين)
  useEffect(() => {
    if (publicDataMode !== 'prototype' || !milestones.length) return;
    const timers: ReturnType<typeof setTimeout>[] = [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    milestones.forEach((m, index) => {
      if (!m.deadline) return;

      const deadlineDate = new Date(m.deadline);
      deadlineDate.setHours(0, 0, 0, 0);

      const diffTime = deadlineDate.getTime() - today.getTime();
      const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

      // Trigger if exactly 3 days left
      if (diffDays === 3) {
        const alreadyNotified = notifications.some(
          (n) => n.type === 'deadline' && n.targetId === m.scholarshipId,
        );

        if (!alreadyNotified) {
          timers.push(setTimeout(
            () => {
              triggerInstantPush({
                title: t('public_template_deadline_three_days'),
                body: t('public_template_deadline_body').replace('{title}',m.scholarshipTitle),
                type: 'deadline',
                actionType: 'tracker',
                targetId: m.scholarshipId,
              });
            },
            index * 1000 + 3500,
          )); // Stagger if multiple, run after initial welcome push
        }
      }
    });
    return () => timers.forEach(clearTimeout);
  }, [milestones, notifications]);

  const makeFavoriteKey = (kind: FavoriteKind, id: string): FavoriteKey => `${kind}:${id}` as FavoriteKey;

  const liveSavedItemType = (kind: FavoriteKind): string | null =>
    mapFavoriteKindToSavedItemType(kind);

  const favoriteKindFromSavedType = (entityType: string): FavoriteKind | null =>
    (
      ({
        SCHOLARSHIP: 'scholarship',
        UNIVERSITY: 'university',
        MAJOR: 'major',
        STUDY_DESTINATION: 'country',
        COURSE: 'course',
        CMS_CONTENT: 'article',
        SERVICE: 'service',
        STUDENT_TOOL: 'tool',
        INTERNATIONAL_TEST: 'exam',
        CAREER: 'career',
      }) as Record<string, FavoriteKind>
    )[entityType] ?? null;

  const applyHydratedSavedItems = (
    hydrated: Awaited<ReturnType<typeof ApiClient.listMyHydratedStudentSavedItems>>,
  ) => {
    const nextGroups: Record<string, { kind: FavoriteKind; canonicalId: string; aliases: string[] }> = {};
    const canonicalKeys: FavoriteKey[] = [];
    for (const { savedItem, owner } of hydrated) {
      const kind = favoriteKindFromSavedType(savedItem.entityType);
      if (!kind) continue;
      const groupKey = makeFavoriteKey(kind, savedItem.entityId);
      const aliases = [
        savedItem.entityId,
        savedItem.entitySlug,
        owner?.slug,
        owner?.publicId,
      ].filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
      nextGroups[groupKey] = {
        kind,
        canonicalId: savedItem.entityId,
        aliases: [...new Set(aliases)],
      };
      canonicalKeys.push(groupKey);
    }
    setLiveFavoriteGroups(nextGroups);
    setFavoriteKeys([...new Set(canonicalKeys)]);
  };

  const syncGuestFavoritesToAccount = async (): Promise<number> => {
    if (publicDataMode !== 'api') return 0;
    const result = await syncPendingGuestFavorites((payload) =>
      ApiClient.createMyStudentSavedItem(payload),
    );
    setGuestFavorites(result.remaining);
    if (result.syncedCount > 0) {
      clearStudentWorkspaceCache();
      window.dispatchEvent(
        new CustomEvent('manaratak-student-favorites-changed', { detail: { source: 'auth-sync' } }),
      );
      showFeedbackToast(
        language === 'en' ? 'Favorites Synced' : 'تمت مزامنة محفوظاتك',
        language === 'en'
          ? `${result.syncedCount} saved item(s) synced automatically to your account.`
          : `تم نقل ${result.syncedCount} عنصر من محفوظاتك تلقائياً إلى حسابك.`,
        'system',
      );
    }
    return result.syncedCount;
  };

  const findLiveFavoriteGroup = (kind: FavoriteKind, id: string) => {
    const direct = liveFavoriteGroups[makeFavoriteKey(kind, id)];
    if (direct) return direct;
    return Object.values(liveFavoriteGroups).find(
      (group) => group.kind === kind && (group.canonicalId === id || group.aliases.includes(id)),
    );
  };

  const favoriteIdsFor = (kind: FavoriteKind): string[] => {
    const prefix = `${kind}:`;
    const base = favoriteKeys.filter((key) => key.startsWith(prefix)).map((key) => key.slice(prefix.length));
    if (publicDataMode !== 'api') return base;
    if (!liveStudentSignedIn) {
      const guestAliases = guestFavorites
        .filter((entry) => entry.kind === kind)
        .flatMap((entry) => [entry.id, entry.slug].filter((value): value is string => Boolean(value)));
      return [...new Set([...base, ...guestAliases])];
    }
    const aliases = Object.values(liveFavoriteGroups)
      .filter((group) => group.kind === kind)
      .flatMap((group) => [group.canonicalId, ...group.aliases]);
    return [...new Set([...base, ...aliases])];
  };

  const isFavorite = (kind: FavoriteKind, id: string) => {
    if (favoriteKeys.includes(makeFavoriteKey(kind, id))) return true;
    if (publicDataMode === 'api' && !liveStudentSignedIn) {
      return guestFavorites.some(
        (entry) => entry.kind === kind && (entry.id === id || entry.slug === id),
      );
    }
    return publicDataMode === 'api' && Boolean(findLiveFavoriteGroup(kind, id));
  };

  const handleHealGuestFavorite = React.useCallback(
    (
      key: FavoriteKey,
      patch: { title?: string; subtitle?: string; meta?: string; slug?: string },
    ) => {
      const updated = updateGuestFavoriteEntry(key, patch);
      setGuestFavorites(updated);
    },
    [],
  );

  const resolveFavoriteMetadata = (
    kind: FavoriteKind,
    id: string,
    metaOverride?: FavoriteToggleMeta,
  ): { displayName?: string; slug?: string; metadata: Record<string, unknown> } => {
    const baseMeta: Record<string, unknown> = { source: 'public-discovery' };
    let displayName: string | undefined;
    let slug: string | undefined;
    let subtitle: string | undefined;
    let countryOrMeta: string | undefined;

    if (kind === 'scholarship') {
      const item =
        (hydratedScholarshipDetail && (hydratedScholarshipDetail.id === id || hydratedScholarshipDetail.slug === id)
          ? hydratedScholarshipDetail
          : undefined) ||
        (selectedScholarship && (selectedScholarship.id === id || selectedScholarship.slug === id)
          ? selectedScholarship
          : undefined) ||
        scholarships.find((s) => s.id === id || s.slug === id);
      if (item) {
        displayName = item.title;
        slug = item.slug || item.id;
        countryOrMeta = item.fundingType || item.country;
        subtitle = [item.countryFlag ? `${item.countryFlag} ${item.country}` : item.country, item.university].filter(Boolean).join(' · ');
      }
    } else if (kind === 'university') {
      const item =
        (selectedUniversity && (selectedUniversity.id === id || selectedUniversity.slug === id)
          ? selectedUniversity
          : undefined) ||
        universities.find((u) => u.id === id || u.slug === id);
      if (item) {
        displayName = item.name;
        slug = item.slug || item.id;
        countryOrMeta = item.type || item.country;
        subtitle = [item.city, item.country].filter(Boolean).join(' · ');
      }
    } else if (kind === 'major') {
      const item =
        (selectedMajor && (selectedMajor.id === id || selectedMajor.slug === id) ? selectedMajor : undefined) ||
        majors.find((m) => m.id === id || m.slug === id);
      if (item) {
        displayName = item.name;
        slug = item.slug || item.id;
        countryOrMeta = item.category;
        subtitle = item.nameEn || item.category;
      }
    } else if (kind === 'country') {
      const item =
        (directCountry && (directCountry.id === id || directCountry.slug === id) ? directCountry : undefined) ||
        countriesForView.find((c) => c.id === id || c.slug === id || c.iso2Code === id.toUpperCase());
      if (item) {
        displayName = `${item.flagEmoji || item.flag || ''} ${item.name}`.trim();
        slug = item.slug || item.id;
        countryOrMeta = item.capitalCity || item.name;
        subtitle = item.continent || 'وجهة دراسية';
      }
    } else if (kind === 'course') {
      const importedItem =
        (selectedImportedCourse && (selectedImportedCourse.id === id || selectedImportedCourse.slug === id)
          ? selectedImportedCourse
          : undefined) ||
        importedCourses.find((c) => c.id === id || c.slug === id);
      if (importedItem) {
        displayName = importedItem.title;
        slug = importedItem.slug || importedItem.id;
        countryOrMeta = importedItem.field;
        subtitle = [importedItem.provider, importedItem.language].filter(Boolean).join(' · ');
      } else {
        const nativeItem =
          (selectedCourse && (selectedCourse.id === id || selectedCourse.slug === id) ? selectedCourse : undefined) ||
          courses.find((c) => c.id === id || c.slug === id) ||
          paidCourses.find((c) => c.id === id || c.slug === id);
        if (nativeItem) {
          displayName = nativeItem.title;
          slug = nativeItem.slug || nativeItem.id;
          countryOrMeta = nativeItem.category;
          subtitle = [nativeItem.provider || nativeItem.instructor, nativeItem.level].filter(Boolean).join(' · ');
        }
      }
    } else if (kind === 'exam') {
      const item =
        (selectedExam && (selectedExam.id === id || selectedExam.slug === id) ? selectedExam : undefined) ||
        exams.find((e) => e.id === id || e.slug === id);
      if (item) {
        displayName = item.name;
        slug = item.slug || item.id;
        countryOrMeta = item.category;
        subtitle = item.nameEn || item.category;
      }
    } else if (kind === 'article') {
      const item =
        (selectedArticle && (selectedArticle.id === id || selectedArticle.slug === id) ? selectedArticle : undefined) ||
        articles.find((a) => a.id === id || a.slug === id);
      if (item) {
        displayName = item.titleAr;
        slug = item.slug || item.id;
        countryOrMeta = item.categoryAr;
        subtitle = item.categoryAr || item.excerptAr || item.contentType;
      }
    } else if (kind === 'service') {
      const item =
        (selectedService && (selectedService.id === id || selectedService.slug === id) ? selectedService : undefined) ||
        findUnifiedServiceByKey(id, services);
      if (item) {
        displayName = item.title;
        slug = item.slug || item.id;
        countryOrMeta = item.category;
        subtitle = item.shortDescription || item.category;
      }
    } else if (kind === 'tool') {
      const item = tools.find((toolItem) => toolItem.id === id || toolItem.toolKey === id);
      if (item) {
        displayName = item.title;
        slug = item.toolKey || item.id;
        countryOrMeta = item.category;
        subtitle = item.shortDescription || item.category || item.executionLabel;
      }
    } else if (kind === 'career') {
      const item =
        (directCareer && (directCareer.id === id || directCareer.slug === id) ? directCareer : undefined) ||
        careers.find((c) => c.id === id || c.slug === id);
      if (item) {
        displayName = item.title;
        slug = item.slug || item.id;
        countryOrMeta = item.kind || item.country;
        subtitle = [item.country, item.employerName].filter(Boolean).join(' · ');
      }
    }

    // Priority merge: caller-provided real title/subtitle/meta ALWAYS wins when present and clean
    const overrideTitle = metaOverride?.title?.trim();
    if (overrideTitle && !isLikelyRawSlug(overrideTitle, id, metaOverride?.slug)) {
      displayName = overrideTitle;
    } else if (!displayName && overrideTitle) {
      displayName = overrideTitle;
    }
    const finalSubtitle = metaOverride?.subtitle?.trim() || subtitle;
    const finalMeta = metaOverride?.meta?.trim() || countryOrMeta;
    const finalSlug = metaOverride?.slug?.trim() || slug || id;

    return {
      displayName,
      slug: finalSlug,
      metadata: {
        ...baseMeta,
        ...(finalSubtitle ? { subtitle: finalSubtitle } : {}),
        ...(finalMeta ? { country: finalMeta } : {}),
      },
    };
  };

  // Hybrid favorites: guests save instantly on-device with zero login wall, and items auto-sync upon sign-in.
  // Signed-in students get 0ms optimistic updates persisted to the Phase 15 Saved Items API.
  const handleToggleFavorite = async (
    kind: FavoriteKind,
    id: string,
    metaOverride?: FavoriteToggleMeta,
  ) => {
    const key = makeFavoriteKey(kind, id);
    if (publicDataMode === 'prototype') {
      setFavoriteKeys((prev) =>
        prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key],
      );
      return;
    }
    const entityType = liveSavedItemType(kind);
    if (!entityType) {
      showFeedbackToast(t('public_template_save_unsupported'), t('public_template_save_no_fake'), 'system');
      return;
    }
    const resolved = resolveFavoriteMetadata(kind, id, metaOverride);
    const toggleAsGuest = () => {
      const { saved, entries } = toggleGuestFavoriteEntry({
        key,
        kind,
        id,
        slug: resolved.slug ?? id,
        title: resolved.displayName || id,
        subtitle: typeof resolved.metadata?.subtitle === 'string' ? resolved.metadata.subtitle : undefined,
        meta: typeof resolved.metadata?.country === 'string' ? resolved.metadata.country : undefined,
      });
      setGuestFavorites(entries);
      setFavoriteKeys(entries.map((entry) => entry.key));
      showFeedbackToast(
        saved
          ? language === 'en'
            ? 'Saved to Favorites'
            : 'تم الحفظ في المفضلة'
          : language === 'en'
            ? 'Removed from Favorites'
            : 'تمت الإزالة من المفضلة',
        saved
          ? resolved.displayName
            ? language === 'en'
              ? `${resolved.displayName} — saved on this device.`
              : `${resolved.displayName} — محفوظ على جهازك ويمكنك مزامنته بتسجيل الدخول.`
            : language === 'en'
              ? 'Saved on this device. Sign in anytime to sync.'
              : 'تم الحفظ على جهازك — سجّل الدخول في أي وقت لحفظها في حسابك.'
          : resolved.displayName ||
            (language === 'en' ? 'Removed from your saved list.' : 'تمت الإزالة من المفضلة.'),
        'system',
      );
    };

    if (!liveStudentSignedInRef.current) {
      toggleAsGuest();
      return;
    }
    const existingGroup = findLiveFavoriteGroup(kind, id);
    const isCurrentlySaved = Boolean(existingGroup) || favoriteKeys.includes(key);
    const prevGroupsSnapshot = liveFavoriteGroups;
    const prevKeysSnapshot = favoriteKeys;

    if (isCurrentlySaved) {
      const canonicalIdToRemove = existingGroup?.canonicalId ?? id;
      const canonicalKey = makeFavoriteKey(kind, canonicalIdToRemove);
      // 0ms optimistic removal
      setLiveFavoriteGroups((prev) => {
        const next = { ...prev };
        delete next[canonicalKey];
        delete next[key];
        for (const [k, g] of Object.entries(next)) {
          if (g.kind === kind && (g.canonicalId === canonicalIdToRemove || g.aliases.includes(id))) {
            delete next[k];
          }
        }
        return next;
      });
      setFavoriteKeys((prev) => prev.filter((item) => item !== key && item !== canonicalKey));
      showFeedbackToast(
        language === 'en' ? 'Removed from favorites' : 'تمت الإزالة من المفضلة',
        resolved.displayName || (language === 'en' ? 'Item removed from your saved list.' : 'تمت إزالة العنصر من قائمة محفوظاتك.'),
        'system',
      );
      try {
        await ApiClient.removeMyStudentSavedItem(entityType, canonicalIdToRemove);
        clearStudentWorkspaceCache();
        window.dispatchEvent(new CustomEvent('manaratak-student-favorites-changed', { detail: { source: 'public-template' } }));
      } catch (error) {
        const msg = error instanceof Error ? error.message : t('public_template_retry');
        if (/404|NOT_FOUND/i.test(msg)) {
          clearStudentWorkspaceCache();
          window.dispatchEvent(new CustomEvent('manaratak-student-favorites-changed', { detail: { source: 'public-template' } }));
          return;
        }
        // Roll back on real server failure
        setLiveFavoriteGroups(prevGroupsSnapshot);
        setFavoriteKeys(prevKeysSnapshot);
        if (/401|UNAUTHORIZED|AUTH_REQUIRED|UNAUTHENTICATED|تسجيل الدخول/i.test(msg)) {
          liveStudentSignedInRef.current = false;
          setLiveStudentSignedIn(false);
          setLiveFavoriteGroups({});
          toggleAsGuest();
          return;
        }
        showFeedbackToast(t('public_template_save_error'), msg, 'system');
      }
    } else {
      const optimisticAliases = [...new Set([id, resolved.slug].filter((v): v is string => Boolean(v)))];
      // 0ms optimistic save
      setLiveFavoriteGroups((prev) => ({
        ...prev,
        [key]: { kind, canonicalId: id, aliases: optimisticAliases },
      }));
      setFavoriteKeys((prev) => (prev.includes(key) ? prev : [...prev, key]));
      showFeedbackToast(
        language === 'en' ? 'Saved to favorites' : 'تم الحفظ في المفضلة',
        resolved.displayName || (language === 'en' ? 'Item added to your saved list.' : 'تمت إضافة العنصر إلى قسم المفضلة بنجاح.'),
        'system',
      );
      try {
        const saved = await ApiClient.createMyStudentSavedItem({
          entityType,
          entityId: id,
          entitySlug: resolved.slug ?? id,
          displayName: resolved.displayName,
          metadata: entityType === 'STUDENT_TOOL' ? undefined : resolved.metadata,
        });
        const canonicalKey = makeFavoriteKey(kind, saved.entityId);
        const aliases = [...new Set([saved.entityId, saved.entitySlug, id, resolved.slug].filter((v): v is string => Boolean(v)))];
        setLiveFavoriteGroups((prev) => {
          const next = { ...prev };
          if (canonicalKey !== key) delete next[key];
          next[canonicalKey] = { kind, canonicalId: saved.entityId, aliases };
          return next;
        });
        setFavoriteKeys((prev) => {
          const cleaned = canonicalKey !== key ? prev.filter((item) => item !== key) : prev;
          return cleaned.includes(canonicalKey) ? cleaned : [...cleaned, canonicalKey];
        });
        clearStudentWorkspaceCache();
        window.dispatchEvent(new CustomEvent('manaratak-student-favorites-changed', { detail: { source: 'public-template' } }));
      } catch (error) {
        // Roll back on error
        setLiveFavoriteGroups(prevGroupsSnapshot);
        setFavoriteKeys(prevKeysSnapshot);
        const msg = error instanceof Error ? error.message : t('public_template_retry');
        if (/401|UNAUTHORIZED|AUTH_REQUIRED|UNAUTHENTICATED|تسجيل الدخول/i.test(msg)) {
          liveStudentSignedInRef.current = false;
          setLiveStudentSignedIn(false);
          setLiveFavoriteGroups({});
          toggleAsGuest();
          return;
        }
        showFeedbackToast(t('public_template_save_error'), msg, 'system');
      }
    }
  };

  // Add scholarship to learner progress tracker
  const handleAddToTracker = async (sch: Scholarship) => {
    if (publicDataMode === 'prototype') {
      const exists = milestones.some((m) => m.scholarshipId === sch.id);
      if (exists) { setActiveTab('tracker'); setSelectedScholarship(null); return; }
      const newMilestone: ApplicationMilestone = {
        id: `track-${Date.now()}`,
        scholarshipId: sch.id,
        scholarshipTitle: sch.title,
        country: sch.country,
        deadline: sch.deadline,
        stage: 'تجهيز المستندات', progress: 0,
        notes: t('public_template_application_notes').replace('{title}',sch.title),
        checklist: [
          { id: `c-${Date.now()}-1`, task: t('public_template_certified_transcript'), completed: false },
          { id: `c-${Date.now()}-2`, task: t('public_template_academic_cv'), completed: false },
          { id: `c-${Date.now()}-3`, task: t('public_template_ai_motivation'), completed: false },
          { id: `c-${Date.now()}-4`, task: t('public_template_academic_references'), completed: false },
          { id: `c-${Date.now()}-5`, task: t('public_template_portal_application'), completed: false },
        ],
      };
      setMilestones((prev) => [newMilestone, ...prev]); setSelectedScholarship(null); setActiveTab('tracker'); return;
    }
    try {
      await ApiClient.getCurrentStudentIdentity();
    } catch {
      preservePostLoginAction({ kind: 'TRACK_APPLICATION', scholarshipId: sch.id, scholarshipSlug: sch.slug ?? sch.id, notes: t('public_template_application_notes').replace('{title}',sch.title) });
      preservePostLoginReturn('/student?tab=journey');
      setSelectedScholarship(null); setActiveTab('auth'); return;
    }
    try {
      await requestCycleTracking({scholarshipId:sch.id,scholarshipSlug:sch.slug,notes:t('public_template_application_notes').replace('{title}',sch.title),checklistLabels:[t('public_template_certified_transcript'),t('public_template_academic_cv'),t('public_template_motivation'),t('public_template_academic_references'),t('public_template_portal_application')]});
    } catch (error) {
      showFeedbackToast(t('public_template_tracker_error'), error instanceof Error ? error.message : t('public_template_retry'), 'system');
    }
  };

  const handleRequestService = async (service: Service, requestParameters: Record<string, unknown>, idempotencyKey: string) => {
    if (publicDataMode !== 'api') return;
    try { await ApiClient.getCurrentStudentIdentity(); }
    catch {
      preservePostLoginAction({ kind: 'REQUEST_SERVICE', idempotencyKey, consent: true, serviceId: service.id, serviceSlug: service.slug ?? service.id, requestParameters });
      preservePostLoginReturn(`/services/${service.slug ?? service.id}`);
      setSelectedService(null); setActiveTab('auth'); return;
    }
    try {
      const created = await ApiClient.createMyStudentServiceRequest({ serviceId: service.id, requestParameters, idempotencyKey, consent: true });
      setSelectedService(null);
      openStudentAccount('services', created.id);
    } catch (error) {
      throw error;
    }
  };

  // Filter scholarships logic
  const filteredScholarships = scholarships.filter((s) => {
    const matchesSearch =
      !searchQuery ||
      s.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.titleEn.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.country.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.university.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.field.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.description.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCountry = selectedCountry === 'الكل' || s.countryReferenceId === selectedCountry;
    const matchesDegree =
      selectedDegree === 'الكل' || s.degreeLevel.includes(selectedDegree as any);
    const matchesFunding = !onlyFullyFunded || s.fundingType === 'ممولة بالكامل';
    const matchesIelts = !onlyWithoutIelts || s.withoutIelts === true;

    return matchesSearch && matchesCountry && matchesDegree && matchesFunding && matchesIelts;
  });

  const livePublicNotifications = useMemo(
    () =>
      buildLivePublicNotifications({
        scholarships,
        articles,
        importedCourses,
        countries: countriesForView,
        readIds: publicNotifReadIds,
        locale: language === 'en' ? 'en' : 'ar',
      }),
    [scholarships, articles, importedCourses, countriesForView, publicNotifReadIds, language],
  );

  const unreadNotificationsCount =
    publicDataMode === 'api'
      ? liveStudentSignedIn
        ? liveUnreadNotifications
        : livePublicNotifications.filter((n) => !n.read).length
      : notifications.filter((n) => !n.read).length;
  const favoriteTypeCounts = favoriteKeys.reduce<Partial<Record<FavoriteKind, number>>>((counts, key) => {
    const kind = key.split(':', 1)[0] as FavoriteKind;
    counts[kind] = (counts[kind] || 0) + 1;
    return counts;
  }, {});

  const isCompareRoute = navigation.state.isComparePage;

  return (
    <div className="manaratak-public flex flex-col min-h-screen w-full bg-[var(--mn-page)] text-[var(--mn-text)] selection:bg-[var(--mn-accent)]/30 selection:text-[var(--mn-heading)] font-['Cairo',sans-serif] pb-[72px] sm:pb-24 transition-colors mn-panel ">
      {publicDataMode === 'prototype' && <div role="status" className="border-b border-amber-300 bg-amber-50 p-2 text-center text-xs font-bold text-amber-950">{t('public_template_prototype')}</div>}
      {publicDataMode === 'api' && <PublicAnalyticsBoundary routeKey={publicUrlForState(navigation.state).split('?')[0]} />}
      {testNavigationUnavailable && <p role="status">الاختبار غير متاح حاليًا</p>}
      {cycleIntent&&<div role="dialog" aria-modal="true" aria-label={language==='en'?'Choose application cycle':'اختيار دورة التقديم'} className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"><div className="rounded-xl bg-[var(--mn-page)] p-6 space-y-3">
        <p>{language==='en'?'Choose the published application cycle. Each cycle keeps its own progress and history.':'اختر دورة التقديم المنشورة. لكل دورة تقدمها وسجلها المستقل.'}</p>
        {cycleIntent.cycles.map(c=><button type="button" className="block border rounded p-2" key={c.id} disabled={cycleBusy} onClick={()=>{setCycleBusy(true);void ApiClient.createMyStudentApplicationTracker({...cycleIntent.input,cycleId:c.id}).then(finishCycleTracking).catch(error=>showFeedbackToast(t('public_template_tracker_error'),error instanceof Error?error.message:t('public_template_retry'),'system')).finally(()=>setCycleBusy(false));}}>{applicationCycleLabel(c.cycleKey,language==='en'?'en':'ar')}</button>)}
        <button type="button" disabled={cycleBusy} onClick={()=>setCycleIntent(null)}>{language==='en'?'Cancel':'إلغاء'}</button>
      </div></div>}
      {retiredScholarshipReference&&<div className="m-4 rounded border p-3"><OwnerReferenceNotice reference={retiredScholarshipReference}/><button type="button" onClick={()=>setRetiredScholarshipReference(undefined)}>{language==='en'?'Dismiss':'إغلاق'}</button></div>}
      {/* App Header (Top Sticky) */}
      <Header
        language={language}
        onToggleLanguage={openLanguage}
        onOpenMenu={() => setIsMenuOpen(true)}
        onOpenNotifications={() => openSection('notifications')}
        onOpenProfile={() => {
          openSection('account');
        }}
        unreadCount={unreadNotificationsCount}
        activeTab={activeTab}
        onTabChange={(tab) => openSection(tab)}
        selectedCategory={selectedService ? 'services' : selectedCategory}
        globalSearchQuery={globalSearchQuery}
        onGlobalSearchChange={setGlobalSearchQuery}
        onGlobalSearchSubmit={(submittedQuery) => {
          const nextQuery = (submittedQuery ?? globalSearchQuery).trim();
          setIsHeaderSearchVisible(false);
          navigate({
            activeTab: 'search',
            selectedCategory: 'all',
            globalSearchQuery: nextQuery,
            selectedScholarship: null,
            selectedUniversity: null,
            selectedMajor: null,
            selectedCourse: null,
            selectedImportedCourse: null,
            selectedExam: null,
            selectedArticle: null,
            selectedService: null,
          });
          window.scrollTo({ top: 0, behavior: 'instant' });
        }}
        onOpenSmartSearch={(query) => {
          setGlobalSearchQuery(query || '');
          setIsSmartSearchOpen(true);
        }}
        onSelectCategory={(category) => openSection(category)}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        isSearchVisible={isHeaderSearchVisible}
      />

      {/* Main Content Area */}
      <main className="w-full mx-auto transition-all flex-1 flex flex-col">
        {[selectedUniversity?.localization,selectedMajor?.localization,selectedExam?.localization].some(value=>value && value.availability && value.availability!=='REQUESTED') && <p role="status" className="mx-auto p-3 text-sm">{t('public_template_source_fallback')}</p>}
        <React.Suspense
          fallback={
            <div className="flex min-h-[50vh] flex-col items-center justify-center p-8 text-center">
              <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#142B5F] dark:border-[#DFC276] border-t-transparent mb-3" />
              <span className="text-xs font-semibold text-[var(--mn-text-muted)]">{t('public_template_loading')}</span>
            </div>
          }
        >
        {(() => {
          if (publicDataMode !== 'api') return null;
          if (activeTab === 'home' && selectedCategory === 'all') return null;
          if (activeTab === 'account' || activeTab === 'auth' || activeTab === 'favorites' || activeTab === 'notifications' || activeTab === 'tracker') return null;
          if (selectedCategory === 'services') return null;
          const activeCategoryDomainMap: Partial<Record<CategoryType, string>> = {
            scholarships: 'scholarships',
            universities: 'universities',
            majors: 'majors',
            countries: 'countries',
            exams: 'exams',
            courses: 'courses',
            articles: 'articles',
            services: 'services',
            jobs: 'careers',
            tools: 'tools',
          };
          const activeDomain = activeTab === 'ai-tools' ? 'tools' : activeCategoryDomainMap[selectedCategory];
          if (!activeDomain || !unavailableDomains.includes(activeDomain)) return null;
          return (
            <div className="mx-auto mt-3 flex w-[calc(100%-1rem)] max-w-5xl items-center justify-between gap-3 rounded-2xl border border-[var(--mn-danger-border)] bg-[var(--mn-danger-soft)] px-3 py-2 text-[11px] text-[var(--mn-danger-text)]">
              <div className="flex min-w-0 items-center gap-2">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{t('public_template_live_unavailable').replace('{domains}', activeDomain)}</span>
              </div>
              <button type="button" onClick={publicLive.reload} className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-current px-2.5 py-1.5 font-bold">
                <RefreshCw className="h-3.5 w-3.5" /> {t('public_template_retry_action')}
              </button>
            </div>
          );
        })()}
        {isCompareRoute ? (
          <ComparePage locale={language} onBack={goBack} dataMode={publicDataMode} initialType={navigation.state.compareType} initialItems={navigation.state.compareItems} scholarships={scholarships} universities={universities} majors={majors} courses={courses} paidCourses={paidCourses} importedCourses={importedCourses} />
        ) : navigation.state.auxiliaryPage === 'design-showcase' ? (
          <ManaratakDesignShowcase onBack={goBack} />
        ) : navigation.state.auxiliaryPage ? (
          <PublicInfoPage dataMode={publicDataMode} page={navigation.state.auxiliaryPage} onBack={goBack} onServices={() => openSection('services')} />
        ) : isSmartSearchOpen ? (
          <SmartSearchPage dataMode={publicDataMode}
            initialQuery={globalSearchQuery}
            onQueryChange={setGlobalSearchQuery}
            scholarships={scholarships}
            universities={universities}
            onBack={goBack}
            onOpenNormalSearch={(query) => {
              setGlobalSearchQuery(query);
              setIsSmartSearchOpen(false);
              setSelectedCategory('all');
              setActiveTab('search');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenScholarship={(item) => {
              setIsSmartSearchOpen(false);
              setSelectedScholarship(item);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenUniversity={(item) => {
              setIsSmartSearchOpen(false);
              setSelectedUniversity(item);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onNavigateCategory={(category) => {
              setIsSmartSearchOpen(false);
              setSelectedCategory(category);
              setActiveTab(category === 'tools' ? 'ai-tools' : 'search');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
          />
        ) : selectedService ? (
          <ServiceDetail
            service={selectedService}
            allServices={services}
            searchAnchor={detailSearchAnchor}
            searchTerm={detailSearchTerm}
            isFavorite={isFavorite('service', selectedService.id)}
            onToggleFavorite={(id, meta) => handleToggleFavorite('service', id, meta)}
            onSelectService={(nextService) => {
              setSelectedServiceTrack(nextService.audience);
              setSelectedService(nextService);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            sourceContext={pendingServiceOrigin}
            onOpenWizard={(service) => {
              openServiceRequestWizard({
                serviceKey: service.slug || service.code || service.id,
                sourceType: pendingServiceOrigin?.kind ?? 'SERVICE',
                opportunityKind: pendingServiceOrigin?.opportunityKind,
                opportunityId: pendingServiceOrigin?.opportunityId,
                sourceSlug: pendingServiceOrigin?.slug ?? service.slug ?? service.id,
                sourceTitle: pendingServiceOrigin?.title ?? service.title,
                cycleId: pendingServiceOrigin?.cycleId,
              });
            }}
            onRequestService={publicDataMode === 'api' ? (requestParameters, idempotencyKey) => handleRequestService(selectedService, requestParameters, idempotencyKey) : undefined}
            onBack={goBack}
            onOpenContext={(category) => {
              setSelectedService(null);
              setSelectedServiceTrack(null);
              setSelectedUniversity(null);
              setSelectedScholarship(null);
              setSelectedMajor(null);
              setSelectedExam(null);
              setSelectedArticle(null);
              setSelectedImportedCourse(null);
              setSearchQuery('');
              setCountryNavigationName('');
              setExamNavigationQuery('');
              setSelectedCategory(category);
              setActiveTab('search');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
          />
        ) : selectedArticle ? (
          <>
          <CmsArticleSeo article={selectedArticle} />
          <ArticleDetail relatedArticles={publicDataMode === 'prototype' ? articles : []}
            article={selectedArticle}
            searchAnchor={detailSearchAnchor}
            searchTerm={detailSearchTerm}
            isFavorite={isFavorite('article', selectedArticle.id)}
            onToggleFavorite={(id, meta) => handleToggleFavorite('article', id, meta)}
            onBack={goBack}
            onOpenScholarship={(id) => {
              const scholarship = scholarships.find((item) => item.id === id);
              if (!scholarship) return;
              setSelectedArticle(null);
              setSelectedUniversity(null);
              setSelectedMajor(null);
              setSelectedExam(null);
              setSelectedImportedCourse(null);
              setSelectedScholarship(scholarship);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenUniversity={(id) => {
              const university = universities.find((item) => item.id === id);
              if (!university) return;
              setSelectedArticle(null);
              setSelectedScholarship(null);
              setSelectedMajor(null);
              setSelectedExam(null);
              setSelectedImportedCourse(null);
              setSelectedUniversity(university);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenCountry={(countryId) => {
              setSelectedArticle(null);
              setSelectedScholarship(null);
              setSelectedUniversity(null);
              setSelectedMajor(null);
              setSelectedExam(null);
              setSelectedImportedCourse(null);
              setCountryNavigationName(countryId);
              setSelectedCategory('countries');
              setActiveTab('search');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenMajor={(id) => {
              const major = majors.find((item) => item.id === id);
              if (!major) return;
              setSelectedArticle(null);
              setSelectedScholarship(null);
              setSelectedUniversity(null);
              setSelectedExam(null);
              setSelectedImportedCourse(null);
              setSelectedMajor(major);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenExam={(id) => {
              const exam = exams.find((item) => item.id === id);
              if (!exam) return;
              setSelectedArticle(null);
              setSelectedScholarship(null);
              setSelectedUniversity(null);
              setSelectedMajor(null);
              setSelectedImportedCourse(null);
              setSelectedExam(exam);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenCourse={(id) => {
              const course = importedCourses.find((item) => item.id === id);
              if (!course) return;
              setSelectedArticle(null);
              setSelectedScholarship(null);
              setSelectedUniversity(null);
              setSelectedMajor(null);
              setSelectedExam(null);
              setSelectedImportedCourse(course);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
          />
          </>
        ) : activeScholarshipForModal ? (
          <ScholarshipDetailModal
            scholarship={activeScholarshipForModal}
            allScholarships={scholarships}
            isLoadingDetails={isLoadingScholarshipDetails}
            searchAnchor={detailSearchAnchor}
            searchTerm={detailSearchTerm}
            onClose={goBack}
            onToggleFavorite={(id, meta) => handleToggleFavorite('scholarship', id, meta)}
            isFavorite={isFavorite('scholarship', activeScholarshipForModal.id)}
            onAddToTracker={handleAddToTracker}
            onOpenAiLetter={() => openStudentTools('motivation-letter-generator')}
            onOpenUniversity={(universityId) => {
              void openPublishedUniversityByIdentity(
                universityId,
                publicGraph.scholarship?.relationships.universities ?? [],
              );
            }}
            onOpenMajor={(majorId, preferredDegreeLevel) => {
              void openPublishedMajorByIdentity(
                majorId,
                publicGraph.scholarship?.relationships.majors ?? [],
                preferredDegreeLevel,
              );
            }}
            onOpenCountry={() => {
              if (!activeScholarshipForModal.countryReferenceId) return;
              setCountryNavigationName(activeScholarshipForModal.countryReferenceId);
              setSelectedScholarship(null);
              setSelectedUniversity(null);
              setSelectedMajor(null);
              setSelectedCategory('countries');
              setActiveTab('search');
            }}
            onOpenExam={(examId) => { void openPublishedExamByIdentity(examId); }}
            onOpenScholarship={(scholarshipId) => {
              void openPublishedScholarshipByIdentity(scholarshipId);
            }}
            onOpenArticle={(articleId) => {
              const article = articles.find((item) => item.id === articleId);
              if (!article) return;
              setSelectedScholarship(null);
              setSelectedArticle(article);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            contextualServices={services.filter((s) => s.audience === 'student').slice(0, 6)}
            onApplyThroughManaratak={(sch, activeCycleId) => {
              openServiceRequestWizard({
                serviceKey: 'SCH-01',
                sourceType: 'SCHOLARSHIP',
                opportunityKind: 'SCHOLARSHIP',
                opportunityId: sch.ownerId || sch.id,
                sourceSlug: sch.slug || sch.id,
                sourceTitle: sch.title,
                cycleId: activeCycleId ?? undefined,
              });
            }}
            onOpenService={(service) => {
              const rawCycles = (
                activeScholarshipForModal.publishedData as
                  | {
                      applicationCycles?: Array<{
                        id?: string;
                        status?: string;
                        opensAt?: string | null;
                        closesAt?: string | null;
                      }>;
                    }
                  | undefined
              )?.applicationCycles;
              const nowMs = Date.now();
              const activeCycle = rawCycles?.find((c) => {
                const st = String(c?.status ?? '').toUpperCase();
                if (!['PUBLISHED', 'OPEN', 'ACTIVE'].includes(st)) return false;
                if (c?.opensAt && new Date(c.opensAt).getTime() > nowMs) return false;
                if (c?.closesAt && new Date(c.closesAt).getTime() <= nowMs) return false;
                return Boolean(c?.id);
              });
              setPendingServiceOrigin({
                kind: 'SCHOLARSHIP',
                opportunityKind: 'SCHOLARSHIP',
                opportunityId: activeScholarshipForModal.ownerId || activeScholarshipForModal.id,
                slug: activeScholarshipForModal.slug || activeScholarshipForModal.id,
                title: activeScholarshipForModal.title,
                cycleId: activeCycle?.id,
              });
              setSelectedScholarship(null);
              setSelectedServiceTrack(service.audience);
              setSelectedService(service);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
          />
        ) : selectedUniversity ? (
          <UniversityDetailModal
            university={selectedUniversity}
            searchAnchor={detailSearchAnchor}
            searchTerm={detailSearchTerm}
            onClose={goBack}
            isSaved={isFavorite('university', selectedUniversity.id)}
            onToggleSave={(e) => {
              e.stopPropagation();
              handleToggleFavorite('university', selectedUniversity.id, {
                title: selectedUniversity.name,
                subtitle: [selectedUniversity.city, selectedUniversity.country].filter(Boolean).join(' · '),
                meta: selectedUniversity.type,
                slug: selectedUniversity.slug || selectedUniversity.id,
              });
            }}
            onOpenCountry={() => {
              if (!selectedUniversity.countryReferenceId) return;
              setCountryNavigationName(selectedUniversity.countryReferenceId);
              setSearchQuery('');
              setSelectedUniversity(null);
              setSelectedScholarship(null);
              setSelectedMajor(null);
              setSelectedCategory('countries');
              setActiveTab('search');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenMajor={(majorId) => {
              void openPublishedMajorByIdentity(majorId, publicGraph.university?.relationships.majors ?? []);
            }}
            onOpenScholarship={(scholarshipId) => {
              void openPublishedScholarshipByIdentity(
                scholarshipId,
                publicGraph.university?.relationships.scholarships.data ?? [],
              );
            }}
            onOpenExam={(examId) => { void openPublishedExamByIdentity(examId); }}
            onOpenArticle={(articleId) => {
              const article = articles.find((item) => item.id === articleId);
              if (!article) return;
              setSelectedUniversity(null);
              setSelectedArticle(article);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            contextualServices={services.filter((s) => s.audience === 'student').slice(0, 6)}
            onOpenService={(service) => {
              // Keep the university selected underneath the service detail so Back returns
              // to the originating university context instead of losing the navigation origin.
              setPendingServiceOrigin({
                kind: 'OPPORTUNITY',
                opportunityKind: 'UNIVERSITY_ADMISSION',
                opportunityId: selectedUniversity.ownerId || selectedUniversity.id,
                slug: selectedUniversity.slug || selectedUniversity.id,
                title: selectedUniversity.name,
              });
              setServiceReturnTab(null);
              setSelectedServiceTrack(service.audience);
              setSelectedService(service);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
          />
        ) : selectedMajor ? (
          <MajorDetailModal dataMode={publicDataMode}
            major={selectedMajor}
            searchAnchor={detailSearchAnchor}
            searchTerm={detailSearchTerm}
            relationshipGraph={publicGraph.majorView}
            relationshipGraphStatus={publicGraph.loading ? 'loading' : publicGraph.error ? 'unavailable' : 'ready'}
            isFavorite={isFavorite('major', selectedMajor.id)}
            onToggleFavorite={(id, meta) => handleToggleFavorite('major', id, meta)}
            onClose={goBack}
            onOpenUniversity={(universityId) => {
              void openPublishedUniversityByIdentity(
                universityId,
                publicGraph.major?.relationships.universities.data ?? [],
              );
            }}
            onOpenScholarship={(scholarshipId) => {
              void openPublishedScholarshipByIdentity(
                scholarshipId,
                publicGraph.major?.relationships.scholarships.data ?? [],
              );
            }}
            onOpenCourse={(courseKey) => {
              void openPublishedCourseByIdentity(
                courseKey,
                publicGraph.major?.relationships.courses.data ?? [],
              );
            }}
            onOpenCourseCollection={(field) => {
              setSelectedMajor(null);
              setSelectedUniversity(null);
              setSelectedScholarship(null);
              setSelectedExam(null);
              setSelectedImportedCourse(null);
              setSearchQuery('');
              setCourseNavigationMajor(null);
              setCourseNavigationField(field);
              setSelectedCourseTrack('imported');
              setSelectedCategory('courses');
              setActiveTab('search');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onBrowseRelatedCourses={(targetMajor) => {
              const fieldName = [targetMajor.academicField, targetMajor.professionalOrResearchField, targetMajor.category]
                .map((v) => (v?.trim() || '').replace(/^(?:كلي[ةه]\s+|Faculty\s+of\s+|College\s+of\s+)/i, '').trim())
                .find((v) => v && v !== 'تخصص أكاديمي' && v !== 'غير مصنف');
              setCourseNavigationField('');
              setCourseNavigationMajor({
                nameAr: targetMajor.name,
                nameEn: targetMajor.nameEn,
                fieldName,
              });
              navigate({
                selectedMajor: null,
                selectedUniversity: null,
                selectedScholarship: null,
                selectedExam: null,
                selectedImportedCourse: null,
                searchQuery: '',
                courseNavigationField: '',
                selectedCourseTrack: 'imported',
                selectedCategory: 'courses',
                activeTab: 'search',
              });
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onBrowseRelatedScholarships={(targetMajor) => {
              setScholarshipNavigationMajor(targetMajor.name);
              navigate({
                selectedMajor: null,
                selectedUniversity: null,
                selectedScholarship: null,
                selectedExam: null,
                selectedImportedCourse: null,
                selectedCountry: 'الكل',
                searchQuery: '',
                selectedCategory: 'scholarships',
                activeTab: 'search',
              });
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onBrowseRelatedUniversities={(targetMajor) => {
              setUniversityNavigationMajor(targetMajor.name);
              navigate({
                selectedMajor: null,
                selectedUniversity: null,
                selectedScholarship: null,
                selectedExam: null,
                selectedImportedCourse: null,
                searchQuery: '',
                selectedCategory: 'universities',
                activeTab: 'search',
              });
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenMajor={(majorQueryOrId, preferredDegreeLevel) => {
              void openMajorByQueryOrIdentity(majorQueryOrId, preferredDegreeLevel);
            }}
          />
        ) : selectedCourse ? (
          <PublicCourseEntry
            course={selectedCourse}
            dataMode={publicDataMode}
            isStudying={isStudyingCourse}
            isFavorite={isFavorite('course', selectedCourse.id)}
            onToggleFavorite={() =>
              handleToggleFavorite('course', selectedCourse.id, {
                title: selectedCourse.title,
                subtitle: [selectedCourse.provider || selectedCourse.instructor, selectedCourse.level].filter(Boolean).join(' · '),
                meta: selectedCourse.category,
                slug: selectedCourse.slug || selectedCourse.id,
              })
            }
            onBack={goBack}
            onStartStudy={() => {
              setIsStudyingCourse(true);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onStopStudy={() => {
              setIsStudyingCourse(false);
              if (typeof window !== 'undefined' && window.localStorage) {
                window.localStorage.removeItem('mn_is_studying_course');
              }
            }}
            onRestrictedAction={(msg) => triggerAccessDenied(msg || t('public_template_access_denied'))}
          />
        ) : selectedImportedCourse ? (
          <ImportedCourseDetail
            course={selectedImportedCourse}
            searchAnchor={detailSearchAnchor}
            searchTerm={detailSearchTerm}
            isFavorite={isFavorite('course', selectedImportedCourse.id)}
            onToggleFavorite={(id, meta) => handleToggleFavorite('course', id, meta)}
            onBack={goBack}
            onOpenMajor={(majorId) => {
              void openPublishedMajorByIdentity(majorId);
            }}
            onOpenUniversity={(universityId) => {
              void openPublishedUniversityByIdentity(universityId);
            }}
            onOpenScholarship={(scholarshipId) => {
              void openPublishedScholarshipByIdentity(scholarshipId);
            }}
            onOpenCountry={(countryId) => {
              setCountryNavigationName(countryId);
              setSelectedImportedCourse(null);
              setSelectedMajor(null);
              setSelectedUniversity(null);
              setSelectedScholarship(null);
              setSelectedExam(null);
              setSelectedCategory('countries');
              setActiveTab('search');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenExam={(examId) => { void openPublishedExamByIdentity(examId); }}
          />
        ) : selectedExam ? (
          <ExamDetailModal
            exam={selectedExam}
            searchAnchor={detailSearchAnchor}
            searchTerm={detailSearchTerm}
            isFavorite={isFavorite('exam', selectedExam.id)}
            onToggleFavorite={(id, meta) => handleToggleFavorite('exam', id, meta)}
            onClose={goBack}
            onOpenUniversity={(universityId) => {
              void openPublishedUniversityByIdentity(universityId);
            }}
            onOpenScholarship={(scholarshipId) => {
              void openPublishedScholarshipByIdentity(scholarshipId);
            }}
            onOpenCourse={(courseKey) => {
              void openPublishedCourseByIdentity(courseKey);
            }}
            onBrowseRelatedCourses={(examSearchTerm) => {
              setSelectedExam(null);
              setSelectedUniversity(null);
              setSelectedScholarship(null);
              setSelectedMajor(null);
              setSelectedImportedCourse(null);
              setCourseNavigationMajor(null);
              setCourseNavigationField('');
              setSearchQuery(examSearchTerm);
              setSelectedCourseTrack('imported');
              setSelectedCategory('courses');
              setActiveTab('search');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenCountry={(countryId) => {
              setCountryNavigationName(countryId);
              setSearchQuery('');
              setSelectedExam(null);
              setSelectedUniversity(null);
              setSelectedScholarship(null);
              setSelectedMajor(null);
              setSelectedCategory('countries');
              setActiveTab('search');
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
            onOpenArticle={(articleId) => {
              const article = articles.find((item) => item.id === articleId);
              if (!article) return;
              setSelectedExam(null);
              setSelectedArticle(article);
              window.scrollTo({ top: 0, behavior: 'instant' });
            }}
          />
        ) : activeTab === 'reports' ? (
          <AcademicReportsPage locale={language} onBack={goBack} dataMode={publicDataMode} />
        ) : (
          <>
            {/* TAB 1: HOME VIEW (Exactly as in Reference Screenshot) */}
            {activeTab === 'home' && selectedCategory === 'all' && (
              <div className="mn-public-container flex flex-col items-center pt-1 sm:pt-3">
                <div className="w-full space-y-0.5 sm:space-y-1">
                  {/* Global Search + Smart Search now live persistently in the Header. */}
                  {/* Hero Banner matching Mockup */}
                  <HeroBanner
                    onExploreClick={() => openSection('search')}
                    onOpenAiHelper={() => openSection('ai-tools')}
                  />

                  {/* 3. Category Icons matching Mockup */}
                  <CategoryNav
                    selectedCategory={selectedCategory}
                    onSelectCategory={(cat) => openSection(cat)}
                  />
                </div>

                {/* --- Curated Vertical Showcase Flow --- */}
                <div className="w-full relative mt-3 sm:mt-4 pb-4">
                  <div className="space-y-4 sm:space-y-5 md:space-y-6 relative z-10 w-full">
                    {/* 1. المنح الدراسية — Featured Scholarships */}
                    <div className="relative w-full">
                      <FeaturedScholarships
                        selection="featured"
                        scholarships={scholarships}
                        status={publicLive.statuses.scholarships}
                        onRetry={publicLive.reload}
                        onSelectScholarship={setSelectedScholarship}
                        onToggleFavorite={(id, meta) => handleToggleFavorite('scholarship', id, meta)}
                        favoriteIds={favoriteIdsFor('scholarship')}
                        onViewAllClick={() => openSection('scholarships')}
                      />
                    </div>

                    {/* 2. الدورات التدريبية — Featured Courses */}
                    <div className="relative w-full">
                      <FeaturedCourses
                        courses={courses}
                        status={publicLive.statuses.courses}
                        previews={publicLive.data.homeCoursePreviews}
                        onRetry={publicLive.reload}
                        dataMode={publicDataMode}
                        onSelectCourse={(course) => {
                          const isImported = course.originType === 'EXTERNAL_LINKED_COURSE' || publicDataMode === 'prototype' && (course.provider?.includes('Stanford') || course.provider?.includes('Harvard') || course.provider?.includes('Google') || course.provider?.includes('Microsoft') || course.provider?.includes('عالمية'));
                          if (isImported) {
                            const matching = importedCourses.find((ic) => ic.id === course.id || ic.slug === course.id) || (publicDataMode === 'prototype' ?
                                ({
                              id: course.id,
                              slug: course.id,
                              title: course.title,
                              titleEn: course.titleEn || course.title,
                              provider: course.provider,
                              instructor: course.instructor,
                              duration: course.duration,
                              lessonsCount: course.lessonsCount,
                              level: course.level,
                              isFree: course.isFree,
                              rating: course.rating,
                              category: course.category,
                              url: 'https://www.coursera.org',
                              platform: 'Coursera / edX',
                              description: course.courseContent || course.title,
                            } as any) : null);
                            if (!matching) {
                              void openPublishedCourseByIdentity(course.slug || course.id);
                              return;
                            }
                            setSelectedCourse(null);
                            setSelectedImportedCourse(matching);
                            navigate({
                              activeTab: 'search',
                              selectedCategory: 'courses',
                              selectedCourseTrack: 'imported',
                              selectedImportedCourse: matching,
                            });
                          } else {
                            setSelectedImportedCourse(null);
                            setSelectedCourse(course);
                            navigate({
                              activeTab: 'search',
                              selectedCategory: 'courses',
                              selectedCourseTrack: course.accessType === 'PAID' ? 'paid' : 'native',
                              selectedCourse: course,
                            });
                          }
                        }}
                        onViewAllClick={() => {
                          setActiveTab('search');
                          setSelectedCategory('courses');
                          setSelectedCourseTrack(null);
                        }}
                      />
                    </div>

                    {/* 3. قسم التخصصات — Featured Majors */}
                    <div className="relative w-full">
                      <FeaturedMajors
                        majors={majors}
                        dataMode={publicDataMode}
                        onSelectMajor={setSelectedMajor}
                        onSelectDegree={(degreeCode) => {
                          setMajorNavigationDegree(degreeCode);
                          setMajorNavigationQuery('');
                          openSection('majors');
                        }}
                        onViewAllClick={() => openSection('majors')}
                      />
                    </div>

                    {/* 4. الاختبارات الدولية — Featured Exams */}
                    <div className="relative w-full">
                      <FeaturedExams
                        exams={exams}
                        dataMode={publicDataMode}
                        status={publicLive.statuses.exams}
                        onRetry={publicLive.reload}
                        onSelectExam={(exam) => {
                          setSelectedExam(exam);
                          window.scrollTo({ top: 0, behavior: 'instant' });
                        }}
                        onViewAllClick={() => openSection('exams')}
                      />
                    </div>

                    {/* 5. الجامعات — Featured Universities */}
                    <div className="relative w-full">
                      <FeaturedUniversities
                        universities={universities}
                        status={publicLive.statuses.universities}
                        onRetry={publicLive.reload}
                        onSelectUniversity={(uni) => void openPublishedUniversity(uni)}
                        onViewAllClick={() => openSection('universities')}
                      />
                    </div>

                    {/* 6. الدول — Featured Countries */}
                    <div className="relative w-full">
                      <FeaturedCountries
                        countries={countries}
                        dataMode={publicDataMode}
                        status={publicLive.statuses.countries}
                        onRetry={publicLive.reload}
                        onSelectCountry={(country) => {
                          setCountryNavigationName(country);
                          setSelectedCategory('countries');
                          setActiveTab('search');
                        }}
                        onViewAllClick={() => openSection('countries')}
                      />
                    </div>

                    {/* 7. المقالات — Featured Articles */}
                    <div className="relative w-full">
                      <FeaturedArticles
                        articles={articles}
                        dataMode={publicDataMode}
                        status={publicLive.statuses.articles}
                        onRetry={publicLive.reload}
                        onSelectArticle={(articleId) => {
                          const article = articles.find((item) => item.id === articleId);
                          if (!article) return;
                          setSelectedArticle(article);
                          window.scrollTo({ top: 0, behavior: 'instant' });
                        }}
                        onViewAllClick={() => openSection('articles')}
                      />
                    </div>

                    {/* 8. الخدمات — Featured Services */}
                    <div className="relative w-full">
                      <FeaturedServices
                        services={services}
                        status={publicLive.statuses.services}
                        onRetry={publicLive.reload}
                        onViewAllClick={() => openSection('services')}
                        onSelectService={(service) => {
                          setSelectedServiceTrack(service.audience);
                          setSelectedService(service);
                          window.scrollTo({ top: 0, behavior: 'instant' });
                        }}
                      />
                    </div>

                    {/* 9. الوظائف والتدريب — Featured Jobs & Internships */}
                    <div className="relative w-full">
                      <FeaturedJobs
                        onViewAllClick={() => openSection('jobs')}
                      />
                    </div>

                    {/* 10. الأدوات الذكية — AI Tools Section */}
                    <div className="relative w-full">
                      <AIToolsBanner dataMode={publicDataMode} onOpenAiTools={() => openSection('ai-tools')} />
                    </div>

                    {/* 11. خارطة الطريق الأكاديمية — Roadmap Preview */}
                    <div className="relative w-full">
                      <RoadmapPreview
                        onNavigate={(target) => {
                          if (target === 'student') {
                            setActiveTab('account');
                            window.scrollTo({ top: 0, behavior: 'instant' });
                          } else {
                            openSection(target);
                          }
                        }}
                      />
                    </div>

                    {/* 12. Support & Global Reach Pair (Side-by-side on Desktop, Stacked on Mobile) */}
                    <div className="relative w-full grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4 items-stretch">
                      <FaqPreview onOpen={() => navigate({ auxiliaryPage: 'faq' })} />
                      <ContactSection onOpen={() => navigate({ auxiliaryPage: 'contact' })} />
                    </div>

                    {/* 13. Manaratak Design Showcase Closing Banner */}
                    <div className="relative w-full pb-2">
                      <DesignShowcasePreviewSection
                        onOpen={() => {
                          navigate({ auxiliaryPage: 'design-showcase' });
                          window.scrollTo({ top: 0, behavior: 'instant' });
                        }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: SEARCH / DIRECTORY VIEW */}
            {activeTab === 'search' && selectedCategory === 'all' ? (
              <GlobalSearchPage
                query={globalSearchQuery}
                onQueryChange={setGlobalSearchQuery}
                searchMode={publicDataMode}
                locale={language}
                scholarships={scholarships}
                universities={universities}
                majors={majors}
                countries={countriesForView}
                importedCourses={importedCourses}
                exams={exams}
                articles={articles}
                services={services}
                tools={tools}
                careers={careers}
                onBack={goBack}
                onOpenSmartSearch={() => setIsSmartSearchOpen(true)}
                onOpenScholarship={(item, target) => navigate({ activeTab: 'search', selectedCategory: 'all', selectedScholarship: item, detailSearchAnchor: target?.anchor || '', detailSearchTerm: target?.searchTerm || '' })}
                onOpenUniversity={(item, target) => navigate({ activeTab: 'search', selectedCategory: 'all', selectedUniversity: item, detailSearchAnchor: target?.anchor || '', detailSearchTerm: target?.searchTerm || '' })}
                onOpenMajor={(item, target) => navigate({ activeTab: 'search', selectedCategory: 'all', selectedMajor: item, detailSearchAnchor: target?.anchor || '', detailSearchTerm: target?.searchTerm || '' })}
                onOpenExam={(item, target) => navigate({ activeTab: 'search', selectedCategory: 'all', selectedExam: item, detailSearchAnchor: target?.anchor || '', detailSearchTerm: target?.searchTerm || '' })}
                onOpenCourse={(item, target) => navigate({ activeTab: 'search', selectedCategory: 'all', selectedImportedCourse: item, detailSearchAnchor: target?.anchor || '', detailSearchTerm: target?.searchTerm || '' })}
                onOpenArticle={(item, target) => navigate({ activeTab: 'search', selectedCategory: 'all', selectedArticle: item, detailSearchAnchor: target?.anchor || '', detailSearchTerm: target?.searchTerm || '' })}
                onOpenService={(item, target) => navigate({ activeTab: 'search', selectedCategory: 'all', selectedServiceTrack: item.audience, selectedService: item, detailSearchAnchor: target?.anchor || '', detailSearchTerm: target?.searchTerm || '' })}
                onOpenCountry={(countryId, target) => navigate({ activeTab: 'search', selectedCategory: 'countries', nestedDetailId: countryId, detailSearchAnchor: target?.anchor || '', detailSearchTerm: target?.searchTerm || '' })}
                onOpenScholarshipBySlug={(slug) => { void openPublishedScholarshipByIdentity(slug); }}
                onOpenUniversityBySlug={(slug) => { void openPublishedUniversityByIdentity(slug); }}
                onOpenMajorBySlug={(slug) => { void openPublishedMajorByIdentity(slug); }}
                onOpenCourseBySlug={(slug) => { void openPublishedCourseByIdentity(slug); }}
                onOpenExamBySlug={(slug) => { void openPublishedExamByIdentity(slug); }}
                onNavigateCategory={(category, targetId, target) => navigate({
                  activeTab: category === 'tools' ? 'ai-tools' : 'search',
                  selectedCategory: category,
                  nestedDetailId: targetId || '',
                  detailSearchAnchor: target?.anchor || '',
                  detailSearchTerm: target?.searchTerm || '',
                })}
                favoriteKeys={favoriteKeys}
                isFavoriteCheck={isFavorite}
                onToggleFavorite={handleToggleFavorite}
              />
            ) : (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) &&
            selectedCategory === 'scholarships' ? (
              <ScholarshipsSearchPage
                scholarships={scholarships}
                dataStatus={scholarshipDataStatus}
                initialCountryReferenceId={selectedCountry !== 'الكل' ? selectedCountry : undefined}
                initialMajor={scholarshipNavigationMajor || undefined}
                onBack={() => {
                  setScholarshipNavigationMajor('');
                  goBack();
                }}
                onSelectScholarship={setSelectedScholarship}
                favoriteIds={favoriteIdsFor('scholarship')}
                onToggleFavorite={(id, meta) => handleToggleFavorite('scholarship', id, meta)}
              />
            ) : (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) &&
              selectedCategory === 'majors' ? (
              <MajorsSearchPage locale={language}
                majors={majors}
                initialQuery={majorNavigationQuery}
                initialDegree={majorNavigationDegree}
                favoriteIds={favoriteIdsFor('major')}
                onToggleFavorite={(id, meta) => handleToggleFavorite('major', id, meta)}
                onBack={() => {
                  setMajorNavigationQuery('');
                  setMajorNavigationDegree('');
                  goBack();
                }}
                onSelectMajor={(major) => {
                  setMajorNavigationQuery('');
                  setMajorNavigationDegree('');
                  setSelectedMajor(major);
                  if (publicDataMode === 'api' && major.slug && !major.contentSections?.length) {
                    void ApiClient.getMajorBySlug(major.slug, language, major.degreeLevelName)
                      .then((dto) => {
                        const hydrated = mapPublicMajorDto(dto);
                        majorDetailCacheRef.current.set(`${language}:${hydrated.slug}:${hydrated.degreeLevelName ?? ''}`, hydrated);
                        if (selectedMajorIdRef.current === major.id) setSelectedMajor(hydrated);
                      })
                      .catch(() => {});
                  }
                }}
              />
            ) : (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) &&
              selectedCategory === 'countries' ? (
              <CountriesSearchPage dataMode={publicDataMode} detailId={navigation.state.nestedDetailId} onDetailChange={(id) => navigation.field('nestedDetailId')[1](id)}
                searchAnchor={detailSearchAnchor}
                searchTerm={detailSearchTerm}
                countries={countriesForView}
                scholarships={scholarships}
                universities={universities}
                relationshipGraph={publicGraph.country}
                initialCountryIdentity={countryNavigationName}
                onBack={goBack}
                onSelectCountryScholarships={(countryId) => {
                  setSelectedCountry(countryId);
                  setCountryNavigationName('');
                  setSelectedCategory('scholarships');
                  setActiveTab('search');
                }}
                onSelectCountryUniversities={(countryName) => {
                  setUniversityNavigationMajor('');
                  setUniversityNavigationCountry(countryName);
                  setCountryNavigationName('');
                  setSelectedCategory('universities');
                  setActiveTab('search');
                }}
                onOpenUniversity={(universityId) => {
                  void openPublishedUniversityByIdentity(
                    universityId,
                    publicGraph.country?.relationships.universities.data ?? [],
                  );
                }}
                onOpenScholarship={(scholarshipId) => {
                  void openPublishedScholarshipByIdentity(
                    scholarshipId,
                    publicGraph.country?.relationships.scholarships.data ?? [],
                  );
                }}
                onOpenMajor={(majorId) => {
                  void openPublishedMajorByIdentity(majorId);
                }}
                onBrowseMajorField={(fieldQuery) => {
                  setMajorNavigationQuery(fieldQuery);
                  setMajorNavigationDegree('');
                  setCountryNavigationName('');
                  navigate({
                    selectedMajor: null,
                    selectedUniversity: null,
                    selectedScholarship: null,
                    selectedExam: null,
                    selectedImportedCourse: null,
                    selectedCourse: null,
                    selectedArticle: null,
                    selectedCategory: 'majors',
                    activeTab: 'search',
                  });
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
                onOpenExam={(examId) => {
                  const exam = exams.find((item) => item.id === examId);
                  if (!exam) return;
                  setCountryNavigationName('');
                  setSelectedUniversity(null);
                  setSelectedScholarship(null);
                  setSelectedMajor(null);
                  setSelectedExam(exam);
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
                onOpenArticle={(articleId) => {
                  const article = articles.find((item) => item.id === articleId);
                  if (!article) return;
                  setCountryNavigationName('');
                  setSelectedArticle(article);
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
                favoriteIds={favoriteIdsFor('country')}
                onToggleFavorite={(id, meta) => handleToggleFavorite('country', id, meta)}
              />
            ) : (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) &&
              selectedCategory === 'universities' ? (
              <UniversitiesSearchPage dataMode={publicDataMode}
                universities={universities}
                initialMajor={universityNavigationMajor || undefined}
                initialCountry={universityNavigationCountry || undefined}
                favoriteIds={favoriteIdsFor('university')}
                onToggleFavorite={(id, meta) => handleToggleFavorite('university', id, meta)}
                onBack={() => {
                  setUniversityNavigationMajor('');
                  setUniversityNavigationCountry('');
                  goBack();
                }}
                onSelectUniversity={(uni) => {
                  void openPublishedUniversity(uni);
                }}
              />
            ) : (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) &&
              selectedCategory === 'exams' ? (
              <ExamsSearchPage
                locale={language} dataMode={publicDataMode}
                exams={exams}
                initialQuery={examNavigationQuery}
                onBack={goBack}
                onSelectExam={(exam) => {
                  setSelectedExam(exam);
                  window.scrollTo({ top: 0, behavior: 'instant' });
                  if (publicDataMode === 'api' && (!exam.contentSections || exam.contentSections.length === 0)) {
                    const lookupId = exam.ownerId || exam.id;
                    void ApiClient.getInternationalTestById(lookupId, language)
                      .then((dto) => {
                        const hydrated = mapExam(dto);
                        setSelectedExam((curr) => (curr && curr.id === exam.id ? hydrated : curr));
                      })
                      .catch(() => {});
                  }
                }}
                favoriteIds={favoriteIdsFor('exam')}
                onToggleFavorite={(id, meta) => handleToggleFavorite('exam', id, meta)}
              />
            ) : (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) &&
              selectedCategory === 'articles' ? (
              <ArticlesSearchPage
                dataMode={publicDataMode}
                articles={articles}
                onBack={goBack}
                onSelectArticle={(article) => {
                  setSelectedArticle(article);
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
                favoriteIds={favoriteIdsFor('article')}
                onToggleFavorite={(id, meta) => handleToggleFavorite('article', id, meta)}
              />
            ) : (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) &&
              selectedCategory === 'jobs' ? (
              <CareersSearchPage live={publicDataMode === 'api'} opportunities={careersForView} detailId={navigation.state.nestedDetailId} onDetailChange={(id) => navigation.field('nestedDetailId')[1](id)} searchAnchor={detailSearchAnchor} searchTerm={detailSearchTerm}
                onBack={goBack}
                onNavigateCategory={(category) => {
                  setFavoriteLaunch(null);
                  setSelectedCategory(category);
                  setActiveTab('search');
                  setSearchQuery('');
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
                onOpenCountry={(countryId) => {
                  setFavoriteLaunch(null);
                  setCountryNavigationName(countryId);
                  setSelectedCategory('countries');
                  setActiveTab('search');
                  setSearchQuery('');
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
                onOpenTools={() => {
                  setFavoriteLaunch(null);
                  setActiveTab('ai-tools');
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
                favoriteIds={favoriteIdsFor('career')}
                onToggleFavorite={(id, meta) => handleToggleFavorite('career', id, meta)}
                initialSelectedId={favoriteLaunch?.kind === 'career' ? favoriteLaunch.id : undefined}
              />
            ) : (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) &&
              selectedCategory === 'services' ? (
              selectedServiceTrack ? (
                <ServicesDirectoryPage
                  remote={publicDataMode === 'api'}
                  services={services}
                  audience={selectedServiceTrack}
                  initialDepartmentId={selectedServiceDepartment}
                  onDepartmentChange={(nextDept) => setSelectedServiceDepartment(nextDept)}
                  onChangeAudience={(nextTrack) => {
                    setSelectedServiceDepartment('all');
                    setSelectedServiceTrack(nextTrack);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onBack={goBack}
                  onSelectService={(service) => {
                    setServiceReturnTab(null);
                    setSelectedService(service);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  favoriteIds={favoriteIdsFor('service')}
                  onToggleFavorite={(id, meta) => handleToggleFavorite('service', id, meta)}
                />
              ) : (
                <ServicesLandingPage
                  services={services}
                  onBack={goBack}
                  onOpenTrack={(track, departmentId) => {
                    setSelectedServiceDepartment(departmentId || 'all');
                    setSelectedServiceTrack(track);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onSelectService={(service) => {
                    setServiceReturnTab(null);
                    setSelectedServiceTrack(service.audience);
                    setSelectedService(service);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  favoriteIds={favoriteIdsFor('service')}
                  onToggleFavorite={(id, meta) => handleToggleFavorite('service', id, meta)}
                />
              )
            ) : (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) &&
              selectedCategory === 'courses' ? (
              selectedCourseTrack === 'imported' ? (
                <CoursesSearchPage
                  dataMode={publicDataMode}
                  importedCourses={importedCourses}
                  initialQuery={searchQuery}
                  initialField={courseNavigationField}
                  initialMajor={courseNavigationMajor}
                  favoriteIds={favoriteIdsFor('course')}
                  onToggleFavorite={(id, meta) => handleToggleFavorite('course', id, meta)}
                  onBack={() => {
                    setCourseNavigationMajor(null);
                    goBack();
                  }}
                  onSelectCourse={(course) => {
                    setSelectedImportedCourse(course);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                />
              ) : selectedCourseTrack === 'paid' ? (
                <CourseTrackPreview
                  dataMode={publicDataMode}
                  track="paid"
                  courses={paidCourses && paidCourses.length > 0 ? paidCourses : courses.filter((c) => !c.isFree)}
                  favoriteIds={favoriteIdsFor('course')}
                  onToggleFavorite={(id, meta) => handleToggleFavorite('course', id, meta)}
                  onBack={goBack}
                  onSelectCourse={(course) => {
                    setSelectedImportedCourse(null);
                    setSelectedCourse(course);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                />
              ) : selectedCourseTrack === 'native' ? (
                <CourseTrackPreview
                  dataMode={publicDataMode}
                  track="native"
                  courses={publicDataMode === 'api' ? courses : courses.filter((course) => course.provider.includes('منارتك'))}
                  favoriteIds={favoriteIdsFor('course')}
                  onToggleFavorite={(id, meta) => handleToggleFavorite('course', id, meta)}
                  onBack={goBack}
                  onSelectCourse={(course) => {
                    setSelectedImportedCourse(null);
                    setSelectedCourse(course);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                />
              ) : (
                <CoursesLandingPage
                  onBack={goBack}
                  onOpenTrack={(track) => {
                    setCourseNavigationField('');
                    setCourseNavigationMajor(null);
                    setSearchQuery('');
                    setSelectedCourseTrack(track);
                  }}
                />
              )
            ) : (
              (activeTab === 'search' || (activeTab === 'home' && selectedCategory !== 'all')) && (
                <div className="w-full max-w-4xl lg:max-w-5xl mx-auto mn-inline-gutter py-2 sm:pt-3 space-y-3">
                  {/* Search Bar at Top */}
                  <SmartSearchBar
                    searchQuery={searchQuery}
                    onSearchChange={setSearchQuery}
                    onSelectTag={setSearchQuery}
                    selectedCountry={selectedCountry}
                    onSelectCountry={setSelectedCountry}
                    onOpenAiTools={() => openStudentTools()}
                  />

                  {/* Category Quick Filter Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
                    {[
                      { id: 'scholarships', label: t('public_template_scholarships'), icon: GraduationCap },
                      { id: 'universities', label: t('public_template_universities'), icon: Building2 },
                      { id: 'exams', label: t('public_template_exams'), icon: ClipboardCheck },
                      { id: 'courses', label: t('public_template_courses'), icon: BookOpen },
                      { id: 'majors', label: t('public_template_majors'), icon: BriefcaseBusiness },
                    ].map((item) => {
                      const ItemIcon = item.icon;
                      return (
                      <button
                        key={item.id}
                        onClick={() => {
                          setCountryNavigationName('');
                          setExamNavigationQuery('');
                          setSelectedCategory(item.id as any);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap transition-all inline-flex items-center gap-1.5 ${
                          selectedCategory === item.id ||
                          (selectedCategory === 'all' && item.id === 'scholarships')
                            ? 'bg-[var(--mn-primary)] text-[var(--mn-accent-soft)] shadow-xs mn-inverse '
                            : 'bg-[var(--mn-surface-muted)] border border-[var(--mn-border)] text-[var(--mn-text)] hover:bg-[var(--mn-page)] mn-panel hover:mn-panel '
                        }`}
                      >
                        <ItemIcon className="h-3.5 w-3.5 shrink-0" />
                        {item.label}
                      </button>
                      );
                    })}
                  </div>

                  {/* Specific Category View Dispatcher */}
                  {selectedCategory === 'universities' ? (
                    <UniversitiesList
                      universities={universities}
                      onSelectUniversity={(uni) => void openPublishedUniversity(uni)}
                    />
                  ) : selectedCategory === 'courses' ? (
                    <CoursesList courses={courses} />
                  ) : selectedCategory === 'articles' ? (
                    <div className="pt-2">
                      <FeaturedArticles articles={articles} onViewAllClick={() => openSection('articles')} onSelectArticle={(id) => {
                        const article = articles.find((item) => item.id === id);
                        if (article) setSelectedArticle(article);
                      }} />
                    </div>
                  ) : selectedCategory === 'services' ? (
                    <div className="pt-2">
                      <FeaturedServices services={services} />
                    </div>
                  ) : selectedCategory === 'exams' ? (
                    <div className="pt-2">
                      <FeaturedExams
                        exams={exams}
                        dataMode={publicDataMode}
                        onViewAllClick={() => setSelectedCategory('exams')}
                      />
                    </div>
                  ) : selectedCategory === 'jobs' ? (
                    <div className="pt-2">
                      <FeaturedJobs onViewAllClick={() => setSelectedCategory('jobs')} />
                    </div>
                  ) : selectedCategory === 'tools' ? (
                    <div className="pt-2">
                      <AIToolsBanner dataMode={publicDataMode} onOpenAiTools={openStudentTools} />
                    </div>
                  ) : (
                    /* Scholarships Cards List */
                    <div className="space-y-3 pt-1">
                      {/* Results Count & Filter Bar */}
                      <div className="flex items-center justify-between text-xs text-[var(--mn-text-muted)] font-bold px-1">
                        <span>{t('public_template_available_count').replace('{count}',String(filteredScholarships.length))}</span>
                        <button
                          onClick={() => {
                            setOnlyFullyFunded(!onlyFullyFunded);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                            onlyFullyFunded
                              ? 'bg-[var(--mn-accent)] text-[var(--mn-on-accent)] border-[var(--mn-border-gold)] mn-gold '
                              : 'bg-[var(--mn-surface-muted)] text-[var(--mn-text)] border-[var(--mn-border)] mn-panel '
                          }`}
                        >
                          <span className="inline-flex items-center gap-1.5"><BadgeDollarSign className="h-3.5 w-3.5" aria-hidden="true" />{t('public_template_fully_funded')}</span>
                        </button>
                      </div>

                      {filteredScholarships.length === 0 ? (
                        <div className="py-16 text-center text-[var(--mn-text-muted)] text-xs space-y-2">
                          <GraduationCap className="w-10 h-10 mx-auto text-[var(--mn-text-muted)]" />
                          <p className="font-bold">{t('public_template_no_results')}</p>
                          <button
                            onClick={() => {
                              setSearchQuery('');
                              setSelectedCountry('الكل');
                              setOnlyFullyFunded(false);
                              setOnlyWithoutIelts(false);
                            }}
                            className="px-4 py-1.5 bg-[var(--mn-primary)] text-[var(--mn-accent-soft)] rounded-xl text-xs font-bold mn-inverse "
                          >
                            {t('public_template_reset_filters')}
                          </button>
                        </div>
                      ) : (
                        filteredScholarships.map((sch) => {
                          const isFavorited = isFavorite('scholarship', sch.id);

                          return (
                            <div
                              key={sch.id}
                              role="button"
                              tabIndex={0}
                              onKeyDown={function (event) {
                                if (event.key === 'Enter' || event.key === ' ') {
                                  event.preventDefault();
                                  setSelectedScholarship(sch);
                                }
                              }}
                              onClick={() => setSelectedScholarship(sch)}
                              className="bg-[var(--mn-surface-muted)] rounded-2xl border border-[var(--mn-border)] shadow-xs hover:shadow-md transition-all overflow-hidden p-3.5 space-y-2.5 text-right hover:border-[var(--mn-border-gold)] cursor-pointer active:scale-99 mn-panel "
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-start gap-3">
                                  <img
                                    src={sch.imageUrl}
                                    alt={sch.title}
                                    className="w-14 h-14 rounded-xl object-cover border border-[var(--mn-border)] shrink-0"
                                  />
                                  <div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="px-2 py-0.5 rounded-full bg-[var(--mn-gold-surface)] text-[var(--mn-heading)] font-bold text-[9px] mn-panel ">
                                        {sch.fundingType}
                                      </span>
                                      <span className="text-xs">
                                        {sch.countryFlag} {sch.country}
                                      </span>
                                    </div>
                                    <h3 className="text-xs font-bold text-[var(--mn-heading)] mt-1 leading-snug">
                                      {sch.title}
                                    </h3>
                                    <p className="text-[10px] text-[var(--mn-text-muted)] font-semibold mt-0.5">
                                      {sch.university}
                                    </p>
                                  </div>
                                </div>

                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleToggleFavorite('scholarship', sch.id, {
                                      title: sch.title,
                                      subtitle: [sch.countryFlag ? `${sch.countryFlag} ${sch.country}` : sch.country, sch.university].filter(Boolean).join(' · '),
                                      meta: sch.fundingType,
                                      slug: sch.slug || sch.id,
                                    });
                                  }}
                                  className="p-1.5 text-[var(--mn-text-muted)] hover:text-[var(--mn-accent-text)] rounded-lg"
                                >
                                  <Heart
                                    className={`w-4 h-4 ${
                                      isFavorited
                                        ? 'fill-[var(--mn-accent-soft)] text-[var(--mn-accent-soft)]'
                                        : 'text-[var(--mn-text-muted)]'
                                    }`}
                                  />
                                </button>
                              </div>

                              <div className="flex items-center justify-between pt-2 border-t border-[var(--mn-border)] text-[11px]">
                                <div className="flex items-center gap-2 text-[var(--mn-text-muted)] font-semibold">
                                  <span className="flex items-center gap-1 text-[var(--mn-danger-text)] font-bold">
                                    <Calendar className="w-3.5 h-3.5" />
                                    {t('public_template_days_remaining').replace('{count}',String(sch.daysLeft))}
                                  </span>
                                  <span>•</span>
                                  <span>{sch.degreeLevel.join(', ')}</span>
                                </div>

                                <span className="text-[11px] font-semibold text-[var(--mn-heading)] flex items-center gap-1">
                                  <span>{t('public_template_details')}</span>
                                  <ChevronLeft className="w-3 h-3 text-[var(--mn-accent-text)]" />
                                </span>
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </div>
              )
            )}

            {/* TAB 3: FAVORITES VIEW (Hybrid: Live Account Vault when signed in, Instant On-Device Favorites for Guests) */}
            {activeTab === 'favorites' && (
              publicDataMode === 'api' && liveStudentSignedIn ? (
                <LiveStudentWorkspacePage
                  initialTab="VAULT"
                  onOpenAuth={(nextMode) => {
                    setAuthIntentMode(nextMode);
                    navigate({ activeTab: 'auth' });
                  }}
                />
              ) : (
                <FavoritesPage
                  favoriteKeys={favoriteKeys}
                  guestEntries={guestFavorites}
                  isGuestMode={publicDataMode === 'api'}
                  onHealGuestFavorite={handleHealGuestFavorite}
                  scholarships={scholarships}
                  universities={universities}
                  majors={majors}
                  countries={countriesForView}
                  importedCourses={importedCourses}
                  exams={exams}
                  articles={articles}
                  services={services}
                  tools={tools}
                  careers={careersForView}
                  onToggleFavorite={(kind, id) => {
                    void handleToggleFavorite(kind, id);
                  }}
                  onOpenAuth={(nextMode) => {
                    setAuthIntentMode(nextMode);
                    navigate({ activeTab: 'auth' });
                  }}
                  onOpenScholarship={(item) => {
                    setSelectedScholarship(item);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onOpenUniversity={(item) => {
                    void openPublishedUniversity(item);
                  }}
                  onOpenMajor={(item) => {
                    setSelectedMajor(item);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onOpenCountry={(countryId) => {
                    setCountryNavigationName(countryId);
                    setSelectedCategory('countries');
                    setActiveTab('search');
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onOpenCourse={(item) => {
                    setSelectedImportedCourse(item);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onOpenExam={(item) => {
                    setSelectedExam(item);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onOpenArticle={(item) => {
                    setSelectedArticle(item);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onOpenService={(item) => {
                    setServiceReturnTab('favorites');
                    setSelectedServiceTrack(item.audience);
                    setSelectedService(item);
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onOpenTool={(toolId) => {
                    openStudentTools(toolId);
                  }}
                  onOpenCareer={(careerId) => {
                    navigate({
                      activeTab: 'search',
                      selectedCategory: 'jobs',
                      nestedDetailId: careerId,
                      favoriteLaunch: { kind: 'career', id: careerId },
                    });
                    window.scrollTo({ top: 0, behavior: 'instant' });
                  }}
                  onOpenGuestItemById={(kind, id, slug) => {
                    const targetKey = slug || id;
                    if (kind === 'scholarship') {
                      void openPublishedScholarshipByIdentity(targetKey);
                    } else if (kind === 'university') {
                      void openPublishedUniversityByIdentity(targetKey);
                    } else if (kind === 'major') {
                      void openPublishedMajorByIdentity(targetKey);
                    } else if (kind === 'course') {
                      void openPublishedCourseByIdentity(targetKey);
                    } else if (kind === 'exam') {
                      void openPublishedExamByIdentity(targetKey);
                    } else if (kind === 'country') {
                      setCountryNavigationName(targetKey);
                      setSelectedCategory('countries');
                      setActiveTab('search');
                      window.scrollTo({ top: 0, behavior: 'instant' });
                    } else if (kind === 'article') {
                      void ApiClient.getCmsContentBySlug(targetKey, language)
                        .then((dto) => {
                          setSelectedArticle(mapArticle(dto));
                          window.scrollTo({ top: 0, behavior: 'instant' });
                        })
                        .catch(() => {
                          openSection('articles');
                        });
                    } else if (kind === 'service') {
                      const localService = findUnifiedServiceByKey(targetKey, services);
                      if (localService) {
                        setServiceReturnTab('favorites');
                        setSelectedServiceTrack(localService.audience);
                        setSelectedService(localService);
                        window.scrollTo({ top: 0, behavior: 'instant' });
                      } else {
                        void ApiClient.getServiceBySlug(targetKey, language)
                          .then((dto) => {
                            const mapped = mapService(dto, language);
                            setServiceReturnTab('favorites');
                            setSelectedServiceTrack(mapped.audience);
                            setSelectedService(mapped);
                            window.scrollTo({ top: 0, behavior: 'instant' });
                          })
                          .catch(() => {
                            openSection('services');
                          });
                      }
                    } else if (kind === 'tool') {
                      openStudentTools(targetKey);
                    } else if (kind === 'career') {
                      navigate({
                        activeTab: 'search',
                        selectedCategory: 'jobs',
                        nestedDetailId: targetKey,
                        favoriteLaunch: { kind: 'career', id: targetKey },
                      });
                      window.scrollTo({ top: 0, behavior: 'instant' });
                    }
                  }}
                  onNavigateCategory={(category) => {
                    openSection(category);
                  }}
                />
              )
            )}

            {/* TAB 3A: DEDICATED FULL-PAGE MY CHANNELS DIRECTORY */}
            {activeTab === 'channels' && <CommunityChannelsPage />}

            {/* TAB 3B: FULL-PAGE NOTIFICATIONS VIEW (Matches FavoritesPage — Live Student Alerts when signed in, Full-Page Live Public Alerts for Guests) */}
            {activeTab === 'notifications' && (
              publicDataMode === 'api' && liveStudentSignedIn ? (
                <LiveStudentWorkspacePage
                  initialTab="NOTIFICATIONS"
                  onOpenAuth={(nextMode) => {
                    setAuthIntentMode(nextMode);
                    navigate({ activeTab: 'auth' });
                  }}
                />
              ) : (
                <NotificationsPage
                  notifications={publicDataMode === 'api' ? livePublicNotifications : notifications}
                  isGuestMode={publicDataMode === 'api' && !liveStudentSignedIn}
                  onMarkAsRead={(id) => {
                    if (publicDataMode === 'api') {
                      setPublicNotifReadIds((prev) => writePublicNotificationReadIds([...prev, id]));
                    } else {
                      setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
                    }
                  }}
                  onMarkAllAsRead={() => {
                    if (publicDataMode === 'api') {
                      setPublicNotifReadIds((prev) =>
                        writePublicNotificationReadIds([
                          ...prev,
                          ...livePublicNotifications.map((item) => item.id),
                        ]),
                      );
                    } else {
                      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
                    }
                  }}
                  onOpenAuth={(nextMode) => {
                    setAuthIntentMode(nextMode);
                    navigate({ activeTab: 'auth' });
                  }}
                  onNavigateCategory={(category) => {
                    openSection(category);
                  }}
                  onSelectAction={(actionType, targetId) => {
                    if (actionType === 'scholarship' && targetId) {
                      void openPublishedScholarshipByIdentity(targetId);
                    } else if (actionType === 'course' && targetId) {
                      void openPublishedCourseByIdentity(targetId);
                    } else if (actionType === 'article' && targetId) {
                      const localArticle = byIdentity(articles, targetId);
                      if (localArticle) {
                        setSelectedArticle(localArticle);
                        window.scrollTo({ top: 0, behavior: 'instant' });
                      } else if (publicDataMode === 'api') {
                        void ApiClient.getCmsContentBySlug(targetId, language)
                          .then((dto) => {
                            setSelectedArticle(mapArticle(dto));
                            window.scrollTo({ top: 0, behavior: 'instant' });
                          })
                          .catch(() => openSection('articles'));
                      } else {
                        openSection('articles');
                      }
                    } else if (actionType === 'country' && targetId) {
                      setSelectedArticle(null);
                      setSelectedScholarship(null);
                      setSelectedUniversity(null);
                      setSelectedMajor(null);
                      setSelectedExam(null);
                      setSelectedImportedCourse(null);
                      setCountryNavigationName(targetId);
                      setSelectedCategory('countries');
                      setActiveTab('search');
                      window.scrollTo({ top: 0, behavior: 'instant' });
                    } else if (actionType === 'ai-tools') {
                      openSection('ai-tools');
                    } else if (actionType === 'tracker') {
                      openSection('tracker');
                    }
                  }}
                />
              )
            )}

            {/* TAB 4: SMART AI TOOLS VIEW */}
            {activeTab === 'ai-tools' && (
              <AIToolsPage dataMode={publicDataMode} tools={tools} detailId={navigation.state.nestedDetailId} onDetailChange={(id) => navigation.field('nestedDetailId')[1](id)} searchAnchor={detailSearchAnchor} searchTerm={detailSearchTerm}
                onBack={goBack}
                onNavigateCategory={(category) => {
                  setFavoriteLaunch(null);
                  setSelectedCategory(category);
                  setActiveTab('search');
                  setSearchQuery('');
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
                onOpenService={(serviceId) => {
                  const service = services.find((item) => item.id === serviceId);
                  if (!service) return;
                  setServiceReturnTab('ai-tools');
                  setSelectedServiceTrack(service.audience);
                  setSelectedService(service);
                  window.scrollTo({ top: 0, behavior: 'instant' });
                }}
                favoriteIds={favoriteIdsFor('tool')}
                onToggleFavorite={(id, meta) => handleToggleFavorite('tool', id, meta)}
                initialSelectedId={favoriteLaunch?.kind === 'tool' ? favoriteLaunch.id : undefined}
              />
            )}

            {/* TAB: STUDENT WORKSPACE / P15 LIVE API OR EXPLICIT PROTOTYPE */}
            {activeTab === 'account' && (
              <LiveStudentWorkspacePage
                initialTab="SUMMARY"
                onOpenAuth={(nextMode) => {
                  setAuthIntentMode(nextMode);
                  navigate({ activeTab: 'auth' });
                }}
              />
            )}

            {activeTab === 'auth' && (
              <PrototypeAuthPage
                initialMode={authIntentMode ?? undefined}
                onBackToWorkspace={() => {
                  setAuthIntentMode(null);
                  openSection('account');
                }}
                onAuthenticated={async (_destination, identity) => {
                  setAuthIntentMode(null);
                  const postLoginReturn = consumePostLoginReturn(identity.principalId);
                  const accountChanged = rememberAuthenticatedIdentity(identity.principalId);
                  setUserProfile((prev) => ({
                    name: identity.displayName || prev?.name || 'حساب الطالب',
                    email: identity.primaryEmail || prev?.email || '',
                    gpa: prev?.gpa || '',
                    degreeLevel: prev?.degreeLevel || '',
                    targetMajor: prev?.targetMajor || '',
                    englishLevel: prev?.englishLevel || '',
                    targetCountries: prev?.targetCountries || [],
                    notificationsEnabled: prev?.notificationsEnabled ?? false,
                  }));
                  clearStudentWorkspaceCache();
                  if (accountChanged) {
                    setFavoriteKeys([]);
                    setLiveFavoriteGroups({});
                  }
                  liveStudentSignedInRef.current = true;
                  setLiveStudentSignedIn(true);
                  primeStudentWorkspaceCache({ identity });

                  // Navigate immediately into the student workspace without blocking the login screen on heavy dashboard/favorites fetches.
                  const hasStudentDestination =
                    !accountChanged && postLoginReturn && isStudentPostLoginDestination(postLoginReturn);
                  if (hasStudentDestination) {
                    const normalizedPath = postLoginReturn.split('?')[0];
                    if (/^\/(?:ar\/|en\/)?student\/?$/.test(normalizedPath)) {
                      if (typeof window !== 'undefined') {
                        window.history.replaceState(window.history.state, '', postLoginReturn);
                      }
                      replaceNavigation({ activeTab: 'account' });
                      return;
                    }
                    if (hasPendingGuestFavorites()) {
                      void syncGuestFavoritesToAccount();
                    }
                    window.location.assign(postLoginReturn);
                    return;
                  }
                  if (typeof window !== 'undefined') {
                    window.history.replaceState(window.history.state, '', `/${language}/student`);
                  }
                  replaceNavigation({ activeTab: 'account' });
                }}
              />
            )}
            {activeTab === 'tracker' && (
              <LiveStudentWorkspacePage
                initialTab="JOURNEY"
                onOpenAuth={(nextMode) => {
                  setAuthIntentMode(nextMode);
                  navigate({ activeTab: 'auth' });
                }}
              />
            )}
          </>
        )}
        </React.Suspense>
      </main>

      {/* Bottom Docked Navigation Bar (Always Visible) */}
      <BottomNavBar
        activeTab={activeTab}
        onTabChange={(tab) => {
          openSection(tab);
        }}
        favoritesCount={favoriteKeys.length}
        unreadNotificationsCount={unreadNotificationsCount}
        isNotificationsOpen={isNotificationOpen}
        isChannelsOpen={isChannelsOpen}
      />

      {/* Slide-out Navigation Drawer Menu */}
      <NavigationDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        userProfile={userProfile}
        language={language}
        onToggleLanguage={openLanguage}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        onNavigate={(target) => {
          openSection(target);
          setIsMenuOpen(false);
        }}
        unreadCount={unreadNotificationsCount}
      />

      {/* Compact Floating Feedback Toast (Notifications now render as a full page in NotificationsPage) */}
      <PushNotificationCenter
        isOpen={false}
        onClose={() => setIsNotificationOpen(false)}
        notifications={publicDataMode === 'api' ? livePublicNotifications : notifications}
        isGuestMode={publicDataMode === 'api' && !liveStudentSignedIn}
        onOpenAuth={(nextMode) => {
          setIsNotificationOpen(false);
          setAuthIntentMode(nextMode);
          navigate({ activeTab: 'auth' });
        }}
        onMarkAsRead={(id) => {
          if (publicDataMode === 'api') {
            setPublicNotifReadIds((prev) => writePublicNotificationReadIds([...prev, id]));
          } else {
            setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
          }
        }}
        onMarkAllAsRead={() => {
          if (publicDataMode === 'api') {
            setPublicNotifReadIds((prev) =>
              writePublicNotificationReadIds([
                ...prev,
                ...livePublicNotifications.map((item) => item.id),
              ]),
            );
          } else {
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          }
        }}
        onTriggerTestPush={publicDataMode === 'prototype' ? () => triggerInstantPush() : undefined}
        onSelectAction={(actionType, targetId) => {
          if (actionType === 'scholarship' && targetId) {
            void openPublishedScholarshipByIdentity(targetId);
          } else if (actionType === 'course' && targetId) {
            void openPublishedCourseByIdentity(targetId);
          } else if (actionType === 'article' && targetId) {
            const localArticle = byIdentity(articles, targetId);
            if (localArticle) {
              setSelectedArticle(localArticle);
              window.scrollTo({ top: 0, behavior: 'instant' });
            } else if (publicDataMode === 'api') {
              void ApiClient.getCmsContentBySlug(targetId, language)
                .then((dto) => {
                  setSelectedArticle(mapArticle(dto));
                  window.scrollTo({ top: 0, behavior: 'instant' });
                })
                .catch(() => openSection('articles'));
            } else {
              openSection('articles');
            }
          } else if (actionType === 'country' && targetId) {
            setSelectedArticle(null);
            setSelectedScholarship(null);
            setSelectedUniversity(null);
            setSelectedMajor(null);
            setSelectedExam(null);
            setSelectedImportedCourse(null);
            setCountryNavigationName(targetId);
            setSelectedCategory('countries');
            setActiveTab('search');
            window.scrollTo({ top: 0, behavior: 'instant' });
          } else if (actionType === 'ai-tools') {
            openSection('ai-tools');
          } else if (actionType === 'tracker') {
            openSection('tracker');
          }
        }}
        activeToast={activeToast}
        onDismissToast={() => setActiveToast(null)}
      />

      {/* Access Denied Toast Notification */}
      {accessDeniedMessage && (
        <div
          role="alert"
          aria-live="assertive"
          className="fixed bottom-20 sm:bottom-24 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl bg-[#142B5F] text-white border-2 border-[#DFC276] shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-bottom-4 duration-300 max-w-[92vw] sm:max-w-md"
        >
          <div className="w-8 h-8 rounded-xl bg-[#DFC276]/20 border border-[#DFC276]/50 flex items-center justify-center shrink-0 text-[#DFC276]">
            <Lock className="w-4 h-4 text-[#DFC276]" />
          </div>
          <div className="flex-1 text-xs sm:text-[13px] font-bold font-['Cairo',sans-serif] leading-tight text-white">
            {accessDeniedMessage}
          </div>
          <button
            type="button"
            onClick={() => setAccessDeniedMessage(null)}
            className="w-6 h-6 rounded-lg hover:bg-white/10 flex items-center justify-center text-[#DFC276] transition-colors cursor-pointer"
            aria-label={t('public_template_close_alert')}
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

    </div>
  );
}
