import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ApiClient } from '../../../api/client';
import { mapPublicScholarshipDto } from '../publicScholarshipDataSource';
import {
  mapArticle,
  mapCareer,
  mapCountry,
  mapCourse,
  mapExam,
  mapPublicMajorDto,
  mapPublicUniversityDto,
  mapService,
} from '../publicLiveDataSource';
import { findUnifiedServiceByKey } from '../data/services';
import {
  BellRing,
  BookOpen,
  BriefcaseBusiness,
  Building2,
  CheckCircle2,
  ChevronLeft,
  CloudUpload,
  FileText,
  GraduationCap,
  Heart,
  Landmark,
  LogIn,
  Stethoscope,
  UserPlus,
  Wrench,
} from 'lucide-react';
import {
  CategoryType,
  Exam,
  FavoriteKey,
  FavoriteKind,
  ImportedCourse,
  Major,
  PublicArticle,
  Scholarship,
  Service,
  University,
  CountryDestination,
  StudentToolPreview,
  CareerOpportunityPreview,
} from '../types';
import { FavoriteButton } from './FavoriteButton';
import { PublicCardsPagination, usePaginatedCatalog } from './DetailUi';
import {
  getBrowserNotificationState,
  humanizeSlugFallback,
  isLikelyRawSlug,
  requestBrowserNotifications,
  type BrowserNotificationState,
  type GuestFavoriteEntry,
} from '../guestEngagementStore';
import { localizeSavedMetaToken } from '../savedItemDisplay';

interface FavoritesPageProps {
  favoriteKeys: FavoriteKey[];
  guestEntries?: GuestFavoriteEntry[];
  isGuestMode?: boolean;
  onHealGuestFavorite?: (
    key: FavoriteKey,
    patch: { title?: string; subtitle?: string; meta?: string; slug?: string },
  ) => void;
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
  onToggleFavorite: (kind: FavoriteKind, id: string) => void;
  onOpenAuth?: (mode: 'login' | 'signup') => void;
  onOpenScholarship: (item: Scholarship) => void;
  onOpenUniversity: (item: University) => void;
  onOpenMajor: (item: Major) => void;
  onOpenCountry: (countryId: string) => void;
  onOpenCourse: (item: ImportedCourse) => void;
  onOpenExam: (item: Exam) => void;
  onOpenArticle: (item: PublicArticle) => void;
  onOpenService: (item: Service) => void;
  onOpenTool: (id: string) => void;
  onOpenCareer: (id: string) => void;
  onOpenGuestItemById?: (kind: FavoriteKind, id: string, slug?: string) => void;
  onNavigateCategory: (category: CategoryType) => void;
}

interface FavoriteResolvedItem {
  key: FavoriteKey;
  kind: FavoriteKind;
  id: string;
  slug?: string;
  title: string;
  subtitle: string;
  meta?: string;
  raw: any;
}

const META: Record<FavoriteKind, { label: string; icon: React.ReactNode; category?: CategoryType }> = {
  scholarship: { label: 'public_scholarships', icon: <GraduationCap className="w-4 h-4" />, category: 'scholarships' },
  university: { label: 'public_universities_2', icon: <Building2 className="w-4 h-4" />, category: 'universities' },
  major: { label: 'public_majors', icon: <BookOpen className="w-4 h-4" />, category: 'majors' },
  country: { label: 'public_countries', icon: <Landmark className="w-4 h-4" />, category: 'countries' },
  course: { label: 'public_courses', icon: <BookOpen className="w-4 h-4" />, category: 'courses' },
  exam: { label: 'public_exams', icon: <FileText className="w-4 h-4" />, category: 'exams' },
  article: { label: 'public_articles', icon: <FileText className="w-4 h-4" />, category: 'articles' },
  service: { label: 'public_services_2', icon: <Stethoscope className="w-4 h-4" />, category: 'services' },
  tool: { label: 'public_tools_2', icon: <Wrench className="w-4 h-4" />, category: 'tools' },
  career: { label: 'public_jobs_and_internships', icon: <BriefcaseBusiness className="w-4 h-4" />, category: 'jobs' },
};

const splitKey = (key: FavoriteKey): [FavoriteKind, string] => {
  const index = key.indexOf(':');
  return [key.slice(0, index) as FavoriteKind, key.slice(index + 1)];
};

function parseFavoriteMetaDisplay(
  item: { kind: FavoriteKind; subtitle?: string; meta?: string; raw?: any },
  isAr: boolean,
): {
  chips: Array<{ text: string; isCert?: boolean }>;
  note: string;
} {
  const isGenericFallback = (value: string) =>
    value.includes('اضغط لعرض التفاصيل') || value.toLowerCase().includes('tap to view');

  const seen = new Set<string>();
  const chips: Array<{ text: string; isCert?: boolean }> = [];
  const longParts: string[] = [];

  const pushChip = (raw?: string, isCert = false) => {
    const clean = localizeSavedMetaToken(raw, isAr);
    if (!clean || isGenericFallback(clean)) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    chips.push({ text: clean, isCert });
  };

  // Courses: NEVER show the long academic field/domain name — show ONLY Platform, Language, and Free Certificate
  if (item.kind === 'course') {
    const certLabel = isAr ? 'شهادة مجانية' : 'Free Certificate';
    if (item.raw) {
      pushChip(item.raw.provider);
      pushChip(item.raw.language || item.raw.level);
      pushChip(certLabel, true);
    } else {
      const subParts = String(item.subtitle || '')
        .split('·')
        .map((p) => p.trim())
        .filter((p) => p && !isGenericFallback(p));
      if (subParts.length > 0) {
        subParts.slice(0, 2).forEach((p) => pushChip(p));
      }
      // Only include meta if it is clearly a language or certificate label (never a long domain/field name)
      const metaClean = String(item.meta || '').trim();
      if (
        metaClean &&
        /^(العربية|الإنجليزية|الفرنسية|الألمانية|الإسبانية|english|arabic|french|german|شهادة|free certificate)/iu.test(
          metaClean,
        )
      ) {
        pushChip(metaClean, /شهادة|certificate/iu.test(metaClean));
      }
      pushChip(certLabel, true);
    }
    return { chips: chips.slice(0, 3), note: '' };
  }

  const pushCandidate = (raw?: string) => {
    const clean = localizeSavedMetaToken(raw, isAr);
    if (!clean || isGenericFallback(clean)) return;
    if (clean.length <= 36) {
      pushChip(clean);
    } else {
      longParts.push(clean);
    }
  };

  pushCandidate(item.meta);
  if (item.subtitle) {
    if (item.subtitle.includes('·')) {
      item.subtitle.split('·').forEach((part) => pushCandidate(part));
    } else {
      pushCandidate(item.subtitle);
    }
  }

  return {
    chips: chips.slice(0, 3),
    note: longParts.join(' · '),
  };
}

export const FavoritesPage: React.FC<FavoritesPageProps> = ({
  favoriteKeys,
  guestEntries = [],
  isGuestMode = false,
  onHealGuestFavorite,
  scholarships,
  universities,
  majors,
  countries,
  importedCourses,
  exams,
  articles,
  services,
  tools,
  careers,
  onToggleFavorite,
  onOpenAuth,
  onOpenScholarship,
  onOpenUniversity,
  onOpenMajor,
  onOpenCountry,
  onOpenCourse,
  onOpenExam,
  onOpenArticle,
  onOpenService,
  onOpenTool,
  onOpenCareer,
  onOpenGuestItemById,
  onNavigateCategory,
}) => {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  const isAr = language !== 'en';

  const [selectedKind, setSelectedKind] = useState<'all' | FavoriteKind>('all');
  const [notifState, setNotifState] = useState<BrowserNotificationState>(() =>
    getBrowserNotificationState(),
  );
  const [notifBusy, setNotifBusy] = useState(false);

  const guestEntryByKey = useMemo(() => {
    const map = new Map<string, GuestFavoriteEntry>();
    for (const entry of guestEntries) {
      map.set(entry.key, entry);
    }
    return map;
  }, [guestEntries]);

  const resolvedItems = useMemo<FavoriteResolvedItem[]>(() => {
    const items: FavoriteResolvedItem[] = [];
    favoriteKeys.forEach((key) => {
      const [kind, id] = splitKey(key);
      if (!(kind in META)) return;
      const previousLength = items.length;
      if (kind === 'scholarship') {
        const raw = scholarships.find((item) => item.id === id || item.slug === id);
        if (raw) {
          items.push({
            key,
            kind,
            id,
            slug: raw.slug,
            title: raw.title,
            subtitle: `${raw.countryFlag} ${raw.country} · ${raw.university}`,
            meta: raw.fundingType,
            raw,
          });
        }
      } else if (kind === 'university') {
        const raw = universities.find((item) => item.id === id || item.slug === id);
        if (raw) {
          items.push({
            key,
            kind,
            id,
            slug: raw.slug,
            title: raw.name,
            subtitle: [raw.city, raw.country].filter(Boolean).join(' · '),
            meta: raw.type,
            raw,
          });
        }
      } else if (kind === 'major') {
        const raw = majors.find((item) => item.id === id || item.slug === id);
        if (raw) {
          items.push({
            key,
            kind,
            id,
            slug: raw.slug,
            title: raw.name,
            subtitle: raw.nameEn || raw.category,
            meta: raw.category,
            raw,
          });
        }
      } else if (kind === 'country') {
        const raw = countries.find((item) => item.id === id || item.slug === id || item.iso2Code === id.toUpperCase());
        if (raw) {
          items.push({
            key,
            kind,
            id,
            slug: raw.slug,
            title: `${raw.flagEmoji || raw.flag || ''} ${raw.name}`.trim(),
            subtitle: raw.continent || 'وجهة دراسية',
            meta: raw.capitalCity,
            raw,
          });
        }
      } else if (kind === 'course') {
        const raw = importedCourses.find((item) => item.id === id || item.slug === id);
        if (raw) {
          items.push({
            key,
            kind,
            id,
            slug: raw.slug,
            title: raw.title,
            subtitle: raw.provider || 'دورة تدريبية',
            meta: raw.language,
            raw,
          });
        }
      } else if (kind === 'exam') {
        const raw = exams.find((item) => item.id === id || item.slug === id);
        if (raw) {
          items.push({
            key,
            kind,
            id,
            slug: raw.slug,
            title: raw.name,
            subtitle: raw.nameEn || raw.category,
            meta: raw.category,
            raw,
          });
        }
      } else if (kind === 'article') {
        const raw = articles.find((item) => item.id === id || item.slug === id);
        if (raw) {
          items.push({
            key,
            kind,
            id,
            slug: raw.slug,
            title: raw.titleAr,
            subtitle: raw.excerptAr || 'مقال ودليل',
            meta: raw.categoryAr || raw.contentType,
            raw,
          });
        }
      } else if (kind === 'service') {
        const raw = services.find((item) => item.id === id || item.slug === id);
        if (raw) {
          items.push({
            key,
            kind,
            id,
            slug: raw.slug,
            title: raw.title,
            subtitle: raw.shortDescription,
            meta: raw.category,
            raw,
          });
        }
      } else if (kind === 'tool') {
        const raw = tools.find((item) => item.id === id);
        if (raw) {
          items.push({
            key,
            kind,
            id,
            title: raw.title,
            subtitle: raw.shortDescription,
            meta: raw.category,
            raw,
          });
        }
      } else if (kind === 'career') {
        const raw = careers.find((item) => item.id === id || item.slug === id);
        if (raw) {
          items.push({
            key,
            kind,
            id,
            slug: raw.slug,
            title: raw.title,
            subtitle: `${raw.countryFlag || ''} ${raw.country} · ${raw.employerName}`.trim(),
            meta: raw.kind,
            raw,
          });
        }
      }
      if (items.length === previousLength) {
        const snapshot = guestEntryByKey.get(key);
        if (snapshot) {
          const displayTitle = isLikelyRawSlug(snapshot.title, snapshot.id, snapshot.slug)
            ? humanizeSlugFallback(snapshot.title)
            : snapshot.title;
          items.push({
            key,
            kind,
            id: snapshot.id,
            slug: snapshot.slug,
            title: displayTitle,
            subtitle:
              snapshot.subtitle ||
              (isAr ? 'اضغط لعرض التفاصيل الكاملة من السجل المنشور' : 'Tap to open full published details'),
            meta: snapshot.meta,
            raw: null,
          });
        } else {
          items.push({
            key,
            kind,
            id,
            title: publicT('public_this_saved_item_is_unavailable_in_this_version'),
            subtitle: publicT('public_your_saved_item_has_been_preserved_you_can'),
            meta: 'غير متاح',
            raw: null,
          });
        }
      }
    });
    return items;
  }, [
    favoriteKeys,
    guestEntryByKey,
    scholarships,
    universities,
    majors,
    countries,
    importedCourses,
    exams,
    articles,
    services,
    tools,
    careers,
    publicT,
    isAr,
  ]);

  // Automatic self-healing for any previously-saved guest favorites whose stored title is a raw slug
  const healedAttemptedRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!isGuestMode || !onHealGuestFavorite || !guestEntries.length) return;
    let cancelled = false;
    const locale: 'ar' | 'en' = isAr ? 'ar' : 'en';

    const candidates = guestEntries.filter((entry) => {
      if (healedAttemptedRef.current.has(entry.key)) return false;
      return isLikelyRawSlug(entry.title, entry.id, entry.slug);
    });
    if (!candidates.length) return;

    for (const entry of candidates) {
      healedAttemptedRef.current.add(entry.key);
      const lookupKey = entry.slug || entry.id;
      void (async () => {
        try {
          if (entry.kind === 'course') {
            const mapped = mapCourse(await ApiClient.getCourseBySlug(lookupKey));
            const title =
              mapped.track === 'imported' && mapped.imported ? mapped.imported.title : mapped.course.title;
            const subtitle =
              mapped.track === 'imported' && mapped.imported
                ? [mapped.imported.provider, mapped.imported.language].filter(Boolean).join(' · ')
                : [mapped.course.provider, mapped.course.level].filter(Boolean).join(' · ');
            const meta =
              mapped.track === 'imported' && mapped.imported ? mapped.imported.field : mapped.course.category;
            if (!cancelled && title) {
              onHealGuestFavorite(entry.key, { title, subtitle, meta, slug: lookupKey });
            }
          } else if (entry.kind === 'scholarship') {
            const sch = mapPublicScholarshipDto(await ApiClient.getScholarshipBySlug(lookupKey));
            if (!cancelled && sch.title) {
              onHealGuestFavorite(entry.key, {
                title: sch.title,
                subtitle: [sch.country, sch.university].filter(Boolean).join(' · '),
                meta: sch.fundingType,
                slug: sch.slug || lookupKey,
              });
            }
          } else if (entry.kind === 'university') {
            const uni = mapPublicUniversityDto(await ApiClient.getUniversityBySlug(lookupKey, locale));
            if (!cancelled && uni.name) {
              onHealGuestFavorite(entry.key, {
                title: uni.name,
                subtitle: [uni.city, uni.country].filter(Boolean).join(' · '),
                meta: uni.type,
                slug: uni.slug || lookupKey,
              });
            }
          } else if (entry.kind === 'major') {
            const mjr = mapPublicMajorDto(await ApiClient.getMajorBySlug(lookupKey, locale));
            if (!cancelled && mjr.name) {
              onHealGuestFavorite(entry.key, {
                title: mjr.name,
                subtitle: mjr.nameEn || mjr.category,
                meta: mjr.category,
                slug: mjr.slug || lookupKey,
              });
            }
          } else if (entry.kind === 'exam') {
            const ex = mapExam(await ApiClient.getInternationalTestBySlug(lookupKey));
            if (!cancelled && ex.name) {
              onHealGuestFavorite(entry.key, {
                title: ex.name,
                subtitle: ex.nameEn || ex.category,
                meta: ex.category,
                slug: ex.slug || lookupKey,
              });
            }
          } else if (entry.kind === 'article') {
            const art = mapArticle(await ApiClient.getCmsContentBySlug(lookupKey, locale));
            if (!cancelled && art.titleAr) {
              onHealGuestFavorite(entry.key, {
                title: art.titleAr,
                subtitle: art.categoryAr || art.excerptAr,
                meta: art.categoryAr,
                slug: art.slug || lookupKey,
              });
            }
          } else if (entry.kind === 'country') {
            const country = mapCountry(await ApiClient.getStudyDestinationBySlug(lookupKey), locale);
            if (!cancelled && country.name) {
              onHealGuestFavorite(entry.key, {
                title: `${country.flagEmoji || country.flag || ''} ${country.name}`.trim(),
                subtitle: country.continent || 'وجهة دراسية',
                meta: country.capitalCity,
                slug: country.slug || lookupKey,
              });
            }
          } else if (entry.kind === 'service') {
            const localSvc = findUnifiedServiceByKey(lookupKey, services);
            if (localSvc) {
              if (!cancelled) {
                onHealGuestFavorite(entry.key, {
                  title: localSvc.title,
                  subtitle: localSvc.shortDescription,
                  meta: localSvc.category,
                  slug: localSvc.slug || lookupKey,
                });
              }
            } else {
              const svc = mapService(await ApiClient.getServiceBySlug(lookupKey, locale), locale);
              if (!cancelled && svc.title) {
                onHealGuestFavorite(entry.key, {
                  title: svc.title,
                  subtitle: svc.shortDescription,
                  meta: svc.category,
                  slug: svc.slug || lookupKey,
                });
              }
            }
          } else if (entry.kind === 'career') {
            const job = mapCareer(await ApiClient.getCareerJobBySlug(lookupKey));
            if (!cancelled && job.title) {
              onHealGuestFavorite(entry.key, {
                title: job.title,
                subtitle: [job.country, job.employerName].filter(Boolean).join(' · '),
                meta: job.kind,
                slug: job.slug || lookupKey,
              });
            }
          }
        } catch {
          // Offline or retired item: humanized fallback already prevents raw slug display.
        }
      })();
    }

    return () => {
      cancelled = true;
    };
  }, [isGuestMode, onHealGuestFavorite, guestEntries, isAr, services]);

  const counts = useMemo(() => {
    const result = Object.keys(META).reduce((acc, kind) => {
      acc[kind as FavoriteKind] = 0;
      return acc;
    }, {} as Record<FavoriteKind, number>);
    resolvedItems.forEach((item) => (result[item.kind] += 1));
    return result;
  }, [resolvedItems]);

  const visible = selectedKind === 'all' ? resolvedItems : resolvedItems.filter((item) => item.kind === selectedKind);

  const {
    currentPage,
    totalPages,
    paginatedItems: paginatedVisible,
    goToPage,
  } = usePaginatedCatalog(visible, `${selectedKind}|${favoriteKeys.length}`, 20);

  const openItem = (item: FavoriteResolvedItem) => {
    if (item.raw) {
      if (item.kind === 'scholarship') return onOpenScholarship(item.raw as Scholarship);
      if (item.kind === 'university') return onOpenUniversity(item.raw as University);
      if (item.kind === 'major') return onOpenMajor(item.raw as Major);
      if (item.kind === 'country') return onOpenCountry(item.raw.id);
      if (item.kind === 'course') return onOpenCourse(item.raw as ImportedCourse);
      if (item.kind === 'exam') return onOpenExam(item.raw as Exam);
      if (item.kind === 'article') return onOpenArticle(item.raw as PublicArticle);
      if (item.kind === 'service') return onOpenService(item.raw as Service);
      if (item.kind === 'tool') return onOpenTool(item.id);
      if (item.kind === 'career') return onOpenCareer(item.id);
    }
    onOpenGuestItemById?.(item.kind, item.id, item.slug);
  };

  const handleEnableBrowserAlerts = async () => {
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      const next = await requestBrowserNotifications(isAr ? 'ar' : 'en');
      setNotifState(next);
    } finally {
      setNotifBusy(false);
    }
  };

  const orderedKinds = useMemo<FavoriteKind[]>(() => {
    const allKinds = Object.keys(META) as FavoriteKind[];
    const withItems = allKinds.filter((kind) => counts[kind] > 0);
    const withoutItems = allKinds.filter((kind) => counts[kind] === 0);
    return [...withItems, ...withoutItems];
  }, [counts]);

  return (
    <div className="min-h-screen bg-[var(--mn-page)] pb-24 mn-panel font-['Cairo',sans-serif]" dir={publicDir}>
      {/* Royal Navy-to-Petrol Hero with Signature Manaratak Gold Accents */}
      <section className="mn-search-hero bg-[linear-gradient(270deg,#142B5F_0%,#142B5F_42%,#0D5C6E_76%,#0E7C86_100%)] text-white mn-inverse relative overflow-hidden">
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="absolute top-3 left-5 grid grid-cols-5 gap-1.5 opacity-22">
            {Array.from({ length: 15 }).map((_, idx) => (
              <span key={idx} className="w-1 h-1 rounded-full bg-[#DFC276]" />
            ))}
          </div>
          <div className="absolute -top-12 -left-12 w-52 h-52 rounded-full border border-[#DFC276]/22" />
          <div className="absolute -top-6 -left-6 w-68 h-68 rounded-full border border-[#DFC276]/12" />
          <svg
            viewBox="0 0 500 120"
            preserveAspectRatio="none"
            className="absolute inset-0 w-full h-full opacity-22"
          >
            <path
              d="M -30,30 Q 140,-10 295,38 T 540,18"
              stroke="#DFC276"
              strokeWidth="1.35"
              fill="none"
            />
            <path
              d="M -20,92 Q 185,48 355,84 T 550,52"
              stroke="#DFC276"
              strokeWidth="1"
              fill="none"
            />
            <circle cx="48" cy="24" r="1.5" fill="#DFC276" />
            <circle cx="448" cy="26" r="1.5" fill="#DFC276" />
          </svg>
          <svg
            className="absolute -right-4 bottom-0 h-36 w-36 text-white/8"
            viewBox="0 0 200 200"
            fill="currentColor"
          >
            <rect x="140" y="55" width="14" height="145" />
            <polygon points="147,30 138,55 156,55" />
            <circle cx="147" cy="24" r="3" />
          </svg>
        </div>

        <div className="relative z-10 max-w-5xl mx-auto mn-inline-gutter py-5 sm:py-6">
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="relative overflow-hidden w-10.5 h-10.5 sm:w-11 sm:h-11 rounded-xl bg-[#142B5F] border-[1.5px] border-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(223,194,118,0.26)]">
                <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 bg-[#DFC276] rounded-bl-xs" />
                <Heart className="w-5 h-5 fill-[#DFC276] text-[#DFC276] relative z-10" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-[17px] sm:text-2xl font-extrabold text-white leading-tight font-['Cairo',sans-serif]">
                  {publicT('public_favorites')}
                </h1>
                <p className="mt-0.5 text-[12px] sm:text-[13.5px] text-[#DDEFF2] font-semibold leading-snug">
                  {publicT('public_your_saved_items_from_across_manaratak')}
                </p>
              </div>
            </div>

            <span className="shrink-0 mt-0.5 rounded-full bg-white/12 border border-[#DFC276]/50 px-2.5 py-1 text-[10px] font-bold text-[#DFC276] tabular-nums">
              {resolvedItems.length} {publicT('public_saved')}
            </span>
          </div>
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45"
        />
      </section>

      {/* Edge-to-Edge Docked Top Panel Directly Attached to the Hero (Framed Guest Sync Box + Official Navy-Petrol Swipeable Category Tabs) */}
      <div className="relative w-full bg-white dark:bg-[#10264A] border-b border-[#142B5F]/12 dark:border-[#7EAEE5]/22 shadow-[0_2px_10px_rgba(20,43,95,0.035)] mn-panel">
        <div className="max-w-5xl mx-auto mn-inline-gutter py-2.5 space-y-2.5">
          {isGuestMode && onOpenAuth && (
            <div className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/75 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 px-3 py-2.5 sm:p-3">
              {/* Crisp Right Vertical Accent Bar */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2 bottom-2 right-0 w-[3px] rounded-l-full bg-[linear-gradient(180deg,#142B5F_0%,#0E7C86_100%)] dark:bg-[linear-gradient(180deg,#DFC276_0%,#0E7C86_100%)]"
              />

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pr-1.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-[#DFC276] flex items-center justify-center shrink-0 shadow-2xs">
                    <CloudUpload className="w-4 h-4" />
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-[11.5px] sm:text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                      {isAr
                        ? 'محفوظاتك محفوظة مؤقتاً على هذا الجهاز'
                        : 'Saved temporarily on this device'}
                    </h2>
                    <p className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                      {isAr
                        ? 'أنشئ حساباً مجانياً أو سجّل الدخول ليتم نقل محفوظاتك تلقائياً لحسابك وحمايتها دائماً مع تنبيهات المواعيد.'
                        : 'Sign up or log in to automatically sync your saved items to your account and receive deadline alerts.'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 border border-transparent dark:border-[#38C6D4]/35 px-3 py-1.5 text-[10.5px] font-bold text-white shadow-2xs cursor-pointer transition-all active:scale-95"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#DFC276]" />
                    <span>{isAr ? 'حفظ في حسابي' : 'Save to Account'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="inline-flex items-center gap-1 rounded-xl bg-white dark:bg-[#10264A] hover:bg-[#DDEFF2]/35 dark:hover:bg-[#152E56] border border-[#142B5F]/15 dark:border-[#DFC276]/35 px-2.5 py-1.5 text-[10.5px] font-bold text-[#142B5F] dark:text-[#DFC276] cursor-pointer transition-colors"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276]" />
                    <span>{isAr ? 'دخول' : 'Sign In'}</span>
                  </button>
                  {resolvedItems.length > 0 && notifState === 'default' && (
                    <button
                      type="button"
                      disabled={notifBusy}
                      onClick={() => void handleEnableBrowserAlerts()}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#0E7C86]/25 border border-[#0E7C86]/25 dark:border-[#38C6D4]/35 px-2.5 py-1.5 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer transition-colors"
                    >
                      <BellRing className="w-3.5 h-3.5" />
                      <span>{isAr ? 'تفعيل التنبيهات' : 'Enable Alerts'}</span>
                    </button>
                  )}
                  {resolvedItems.length > 0 && notifState === 'granted' && (
                    <span className="inline-flex items-center gap-1 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/25 dark:border-[#38C6D4]/30 px-2.5 py-1.5 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>{isAr ? 'التنبيهات مفعّلة' : 'Alerts On'}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Official Navy-to-Petrol Horizontally Swipeable Category Tabs (Matches NotificationsPage) */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar scroll-smooth pb-0.5">
            <button
              type="button"
              onClick={() => setSelectedKind('all')}
              aria-pressed={selectedKind === 'all'}
              className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl whitespace-nowrap text-[10.5px] font-bold border cursor-pointer transition-colors ${
                selectedKind === 'all'
                  ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent dark:border-[#38C6D4]/35 shadow-2xs mn-inverse'
                  : 'bg-[#F6F8FA] dark:bg-[#0B1529] text-[#5C707C] dark:text-[#9BB4C7] border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/40'
              }`}
            >
              <span>
                {publicT('public_all_2')} ({resolvedItems.length})
              </span>
            </button>

            {orderedKinds.map((kind) => {
              const isSelected = selectedKind === kind;
              const count = counts[kind];
              return (
                <button
                  type="button"
                  key={kind}
                  onClick={() => setSelectedKind(kind)}
                  aria-pressed={isSelected}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl whitespace-nowrap text-[10.5px] font-bold border cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent dark:border-[#38C6D4]/35 shadow-2xs mn-inverse'
                      : count > 0
                        ? 'bg-[#F6F8FA] dark:bg-[#0B1529] text-[#142B5F] dark:text-[#DCE7F0] border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/40'
                        : 'bg-[#F6F8FA] dark:bg-[#0B1529]/55 text-[#5C707C] dark:text-[#8BA3B8] border-[#142B5F]/10 dark:border-[#7EAEE5]/18 hover:border-[#0E7C86]/35'
                  }`}
                >
                  <span
                    className={`shrink-0 ${
                      isSelected
                        ? 'text-[#DFC276]'
                        : count > 0
                          ? 'text-[#0E7C86] dark:text-[#38C6D4]'
                          : 'text-[#5C707C]/80 dark:text-[#8BA3B8]'
                    }`}
                  >
                    {META[kind].icon}
                  </span>
                  <span>
                    {publicT(META[kind].label)}
                    {count > 0 ? ` (${count})` : ''}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto mn-inline-gutter py-3.5 space-y-2.5">
        {resolvedItems.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-[#142B5F]/18 dark:border-[#DFC276]/30 bg-white dark:bg-[#10264A] mn-panel">
            <Heart className="w-10 h-10 mx-auto text-[#0E7C86]/50 dark:text-[#DFC276]/65" />
            <div className="mt-2.5 text-xs sm:text-sm font-bold text-[#142B5F] dark:text-[#F1F5F9]">
              {publicT('public_no_saved_items_yet')}
            </div>
            <div className="mt-1 text-[10.5px] text-[#5C707C] dark:text-[#9BB4C7] max-w-sm mx-auto leading-relaxed">
              {publicT('public_save_a_scholarship_university_major_course_tool_or')}
            </div>
            <button
              type="button"
              onClick={() => onNavigateCategory('scholarships')}
              className="mt-3.5 px-4 py-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white text-[11px] font-bold cursor-pointer mn-inverse shadow-2xs"
            >
              {publicT('public_start_exploring')}
            </button>
          </div>
        ) : visible.length === 0 ? (
          <div className="py-10 px-4 text-center rounded-2xl border border-dashed border-[#142B5F]/14 dark:border-[#7EAEE5]/22 bg-white dark:bg-[#10264A] mn-panel">
            <p className="text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
              {publicT('public_no_saved_items_in_this_category')}
            </p>
            <button
              type="button"
              onClick={() => setSelectedKind('all')}
              className="mt-3 px-3.5 py-1.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white text-[10.5px] font-bold cursor-pointer"
            >
              {isAr ? `عرض كل المحفوظات (${resolvedItems.length})` : `Show All (${resolvedItems.length})`}
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {paginatedVisible.map((item) => {
                const { chips, note } = parseFavoriteMetaDisplay(item, isAr);
                return (
                  <article
                    key={item.key}
                    onClick={() => openItem(item)}
                    className="group min-w-0 w-full max-w-full relative overflow-hidden rounded-r-[4px] rounded-l-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 border-r-[3px] border-r-[#142B5F] dark:border-r-[#38C6D4] bg-white dark:bg-[#10264A] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/55 shadow-[0_3px_14px_rgba(20,43,95,0.04)] hover:shadow-[0_6px_20px_rgba(20,43,95,0.08)] p-3 sm:p-3.5 text-start flex flex-col justify-between gap-2.5 transition-all active:scale-[0.99] cursor-pointer mn-panel font-['Cairo',sans-serif]"
                  >
                    <div className="flex items-start gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[#0E7C86] text-white flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(14,124,134,0.2)] mn-inverse">
                        {META[item.kind].icon}
                      </div>

                      <div className="min-w-0 flex-1">
                        <h2 className="text-[12.5px] sm:text-[13.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] leading-snug line-clamp-2 break-words transition-colors">
                          {item.title}
                        </h2>
                        <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 px-1.5 py-0.5 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                            {publicT(META[item.kind].label)}
                          </span>
                          {chips.map((chip, idx) => (
                            <span
                              key={`${item.key}-chip-${idx}`}
                              className={`text-[10px] truncate ${
                                chip.isCert
                                  ? 'font-bold text-[#0E7C86] dark:text-[#38C6D4]'
                                  : 'font-semibold text-[#5C707C] dark:text-[#9BB4C7]'
                              }`}
                            >
                              · {chip.text}
                            </span>
                          ))}
                        </div>
                        {note && (
                          <p className="mt-0.5 text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7] line-clamp-1">
                            · {note}
                          </p>
                        )}
                      </div>

                      <FavoriteButton
                        active
                        className="w-8! h-8! shrink-0 border-[#0E7C86]/25! bg-[#F6F8FA]! dark:bg-[#0B1529]/70!"
                        onToggle={(event) => {
                          event.stopPropagation();
                          onToggleFavorite(item.kind, item.id);
                        }}
                      />
                    </div>

                    <div className="pt-2 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 flex items-center justify-between gap-2 text-[10.5px]">
                      <span className="text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                        {isAr ? 'محفوظ في مفضلتك' : 'Saved in favorites'}
                      </span>

                      <span className="inline-flex items-center gap-1 rounded-lg bg-[#142B5F] group-hover:bg-[#0E7C86] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] dark:border dark:border-[#38C6D4]/30 px-2.5 py-1.5 text-[10.5px] font-bold text-white transition-colors shrink-0">
                        <span>{isAr ? 'عرض التفاصيل' : 'View Details'}</span>
                        <ChevronLeft className="h-3.5 w-3.5 text-[#DFC276]" />
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>

            <PublicCardsPagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={visible.length}
              pageSize={20}
              onPageChange={goToPage}
              dir={publicDir}
            />
          </div>
        )}
      </div>
    </div>
  );
};
