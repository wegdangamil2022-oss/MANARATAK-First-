import type {
  CountryDestination,
  FavoriteKey,
  FavoriteKind,
  ImportedCourse,
  PublicArticle,
  PushNotificationItem,
  Scholarship,
} from './types';

export interface GuestFavoriteEntry {
  key: FavoriteKey;
  kind: FavoriteKind;
  id: string;
  slug?: string;
  title: string;
  subtitle?: string;
  meta?: string;
  savedAt: string;
}

const GUEST_FAVORITES_STORAGE_KEY = 'manaratak_guest_favorites_v1';
const PUBLIC_NOTIF_READ_STORAGE_KEY = 'manaratak_public_notif_read_v1';
const BROWSER_NOTIF_PREF_KEY = 'manaratak_browser_notif_enabled_v1';

const VALID_FAVORITE_KINDS = new Set<FavoriteKind>([
  'scholarship',
  'university',
  'major',
  'country',
  'course',
  'exam',
  'article',
  'service',
  'tool',
  'career',
]);

export function readGuestFavorites(): GuestFavoriteEntry[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(GUEST_FAVORITES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    const clean: GuestFavoriteEntry[] = [];
    for (const entry of parsed) {
      if (!entry || typeof entry !== 'object') continue;
      const kind = entry.kind as FavoriteKind;
      const id = typeof entry.id === 'string' ? entry.id.trim() : '';
      if (!VALID_FAVORITE_KINDS.has(kind) || !id) continue;
      const key = `${kind}:${id}` as FavoriteKey;
      if (seen.has(key)) continue;
      seen.add(key);
      clean.push({
        key,
        kind,
        id,
        slug: typeof entry.slug === 'string' && entry.slug.trim() ? entry.slug.trim() : undefined,
        title: typeof entry.title === 'string' && entry.title.trim() ? entry.title.trim() : id,
        subtitle: typeof entry.subtitle === 'string' && entry.subtitle.trim() ? entry.subtitle.trim() : undefined,
        meta: typeof entry.meta === 'string' && entry.meta.trim() ? entry.meta.trim() : undefined,
        savedAt: typeof entry.savedAt === 'string' ? entry.savedAt : new Date().toISOString(),
      });
    }
    return clean;
  } catch {
    return [];
  }
}

export function writeGuestFavorites(entries: GuestFavoriteEntry[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    if (!entries.length) {
      window.localStorage.removeItem(GUEST_FAVORITES_STORAGE_KEY);
      return;
    }
    window.localStorage.setItem(GUEST_FAVORITES_STORAGE_KEY, JSON.stringify(entries.slice(0, 120)));
  } catch {
    // Ignore private-mode / quota errors cleanly
  }
}

export function clearGuestFavorites(): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.removeItem(GUEST_FAVORITES_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

export function hasPendingGuestFavorites(): boolean {
  return readGuestFavorites().length > 0;
}

export function removeGuestFavoritesByKeys(keys: Iterable<FavoriteKey>): GuestFavoriteEntry[] {
  const toRemove = new Set<string>(keys);
  const current = readGuestFavorites();
  if (!toRemove.size || !current.length) return current;
  const remaining = current.filter((entry) => !toRemove.has(entry.key));
  writeGuestFavorites(remaining);
  return remaining;
}

export function mapFavoriteKindToSavedItemType(kind: FavoriteKind): string | null {
  return (
    (
      {
        scholarship: 'SCHOLARSHIP',
        university: 'UNIVERSITY',
        major: 'MAJOR',
        country: 'STUDY_DESTINATION',
        course: 'COURSE',
        article: 'CMS_CONTENT',
        service: 'SERVICE',
        tool: 'STUDENT_TOOL',
        exam: 'INTERNATIONAL_TEST',
        career: 'CAREER',
      } as Partial<Record<FavoriteKind, string>>
    )[kind] ?? null
  );
}

export interface GuestFavoriteSyncPayload {
  entityType: string;
  entityId: string;
  entitySlug: string;
  displayName: string;
  metadata?: Record<string, unknown>;
}

export interface GuestFavoriteSyncResult {
  syncedCount: number;
  failedCount: number;
  remaining: GuestFavoriteEntry[];
  syncedEntries: GuestFavoriteEntry[];
}

let inFlightGuestSync: Promise<GuestFavoriteSyncResult> | null = null;

/**
 * Atomically syncs pending guest favorites to the authenticated student's account.
 * - Never clears guest favorites before requests finish; only removes entries that succeeded.
 * - Deduplicates concurrent sync calls (e.g. AuthPage login + PublicTemplateApp mount + StudentWorkspacePage load)
 *   so every caller awaits the exact same completion without races or duplicate writes.
 */
export function syncPendingGuestFavorites(
  saveItem: (payload: GuestFavoriteSyncPayload) => Promise<unknown>,
): Promise<GuestFavoriteSyncResult> {
  if (inFlightGuestSync) return inFlightGuestSync;

  const run = (async (): Promise<GuestFavoriteSyncResult> => {
    const pendingGuest = readGuestFavorites();
    if (!pendingGuest.length) {
      return { syncedCount: 0, failedCount: 0, remaining: [], syncedEntries: [] };
    }

    const settled = await Promise.allSettled(
      pendingGuest.map(async (entry) => {
        const entityType = mapFavoriteKindToSavedItemType(entry.kind);
        if (!entityType) return null;
        const result = await saveItem({
          entityType,
          entityId: entry.id,
          entitySlug: entry.slug ?? entry.id,
          displayName: entry.title,
          metadata:
            entityType === 'STUDENT_TOOL'
              ? undefined
              : {
                  source: 'guest-favorites-auto-sync',
                  ...(entry.subtitle ? { subtitle: entry.subtitle } : {}),
                  ...(entry.meta ? { country: entry.meta } : {}),
                },
        });
        return result !== null && result !== undefined ? entry : null;
      }),
    );

    const syncedEntries: GuestFavoriteEntry[] = [];
    const succeededKeys = new Set<FavoriteKey>();
    let failedCount = 0;

    for (const outcome of settled) {
      if (outcome.status === 'fulfilled' && outcome.value) {
        syncedEntries.push(outcome.value);
        succeededKeys.add(outcome.value.key);
      } else {
        failedCount += 1;
      }
    }

    const remaining =
      succeededKeys.size > 0 ? removeGuestFavoritesByKeys(succeededKeys) : readGuestFavorites();

    return {
      syncedCount: syncedEntries.length,
      failedCount,
      remaining,
      syncedEntries,
    };
  })();

  inFlightGuestSync = run;
  void run.finally(() => {
    if (inFlightGuestSync === run) {
      inFlightGuestSync = null;
    }
  });
  return run;
}

/**
 * Detects when a stored favorite title is actually an unformatted URL slug,
 * UUID, or internal entity ID rather than a human-readable localized title.
 */
export function isLikelyRawSlug(value: string, id?: string, slug?: string): boolean {
  const trimmed = (value || '').trim();
  if (!trimmed) return true;
  // Contains Arabic characters -> definitely a real localized title
  if (/[\u0600-\u06FF]/.test(trimmed)) return false;
  // UUID pattern
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed)) return true;
  // Kebab-case lowercase slug with 2+ hyphens (e.g., advanced-data-manipulation-with-studio-v2024-10-a847)
  if (/^[a-z0-9]+(?:-[a-z0-9]+){2,}$/.test(trimmed)) return true;
  // Snake-case internal code (e.g., art_cultural_exchange, sch_1234)
  if (/^[a-z]{2,8}_[a-z0-9_]+$/i.test(trimmed)) return true;
  // Exact match to id/slug with hyphen and all lowercase
  if ((id && trimmed === id) || (slug && trimmed === slug)) {
    if (trimmed.includes('-') && trimmed === trimmed.toLowerCase()) return true;
    if (/^[a-z]{2,5}-\d+$/i.test(trimmed)) return true;
  }
  return false;
}

/**
 * Last-resort cosmetic fallback if an offline guest entry has a raw slug title:
 * strips trailing short hex hash suffix (e.g. "-a847") and title-cases words cleanly.
 */
export function humanizeSlugFallback(raw: string): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/-[0-9a-f]{4,8}$/i, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!cleaned) return raw;
  return cleaned
    .split(' ')
    .map((word) => {
      if (/^(v\d+|ai|ml|ui|ux|it|hr|qa|bi|sql|api|css|html|aws|gcp|csca|ielts|toefl|sat|gre|gmat)$/i.test(word)) {
        return word.toUpperCase();
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export function updateGuestFavoriteEntry(
  key: FavoriteKey,
  patch: Partial<Pick<GuestFavoriteEntry, 'title' | 'subtitle' | 'meta' | 'slug'>>,
): GuestFavoriteEntry[] {
  const current = readGuestFavorites();
  let changed = false;
  const next = current.map((item) => {
    if (item.key !== key) return item;
    const nextTitle = patch.title?.trim() || item.title;
    const nextSubtitle = patch.subtitle?.trim() || item.subtitle;
    const nextMeta = patch.meta?.trim() || item.meta;
    const nextSlug = patch.slug?.trim() || item.slug;
    if (
      nextTitle === item.title &&
      nextSubtitle === item.subtitle &&
      nextMeta === item.meta &&
      nextSlug === item.slug
    ) {
      return item;
    }
    changed = true;
    return {
      ...item,
      title: nextTitle,
      subtitle: nextSubtitle,
      meta: nextMeta,
      slug: nextSlug,
    };
  });
  if (changed) {
    writeGuestFavorites(next);
  }
  return next;
}

export function toggleGuestFavoriteEntry(
  entry: Omit<GuestFavoriteEntry, 'savedAt'>,
): { saved: boolean; entries: GuestFavoriteEntry[] } {
  const current = readGuestFavorites();
  const exists = current.some(
    (item) =>
      item.key === entry.key ||
      (item.kind === entry.kind &&
        (item.id === entry.id ||
          (entry.slug && (item.slug === entry.slug || item.id === entry.slug)))),
  );
  if (exists) {
    const next = current.filter(
      (item) =>
        !(
          item.key === entry.key ||
          (item.kind === entry.kind &&
            (item.id === entry.id ||
              (entry.slug && (item.slug === entry.slug || item.id === entry.slug))))
        ),
    );
    writeGuestFavorites(next);
    return { saved: false, entries: next };
  }
  const next: GuestFavoriteEntry[] = [
    { ...entry, savedAt: new Date().toISOString() },
    ...current,
  ].slice(0, 120);
  writeGuestFavorites(next);
  return { saved: true, entries: next };
}

export function readPublicNotificationReadIds(): string[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(PUBLIC_NOTIF_READ_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string' && id.trim().length > 0).slice(0, 200);
  } catch {
    return [];
  }
}

export function writePublicNotificationReadIds(ids: string[]): string[] {
  const deduped = [...new Set(ids)].slice(-200);
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.setItem(PUBLIC_NOTIF_READ_STORAGE_KEY, JSON.stringify(deduped));
    } catch {
      // Ignore storage errors
    }
  }
  return deduped;
}

export type BrowserNotificationState = 'unsupported' | 'default' | 'granted' | 'denied';

export function getBrowserNotificationState(): BrowserNotificationState {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  const perm = window.Notification.permission;
  if (perm === 'granted' || perm === 'denied') return perm;
  return 'default';
}

export async function requestBrowserNotifications(
  locale: 'ar' | 'en' = 'ar',
): Promise<BrowserNotificationState> {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  try {
    const result = await window.Notification.requestPermission();
    const state: BrowserNotificationState =
      result === 'granted' ? 'granted' : result === 'denied' ? 'denied' : 'default';
    if (state === 'granted') {
      try {
        window.localStorage?.setItem(BROWSER_NOTIF_PREF_KEY, 'true');
      } catch {
        // Ignore storage errors
      }
      try {
        new window.Notification(
          locale === 'en' ? 'MANARATAK Alerts Enabled' : 'تم تفعيل تنبيهات منارتك بنجاح',
          {
            body:
              locale === 'en'
                ? 'You will receive timely alerts for new scholarships and upcoming deadlines.'
                : 'ستصلك تنبيهات المنح الجديدة والمواعيد المهمة في الوقت المناسب.',
            icon: '/brand/manaratak-logo.png',
          },
        );
      } catch {
        // Some mobile webviews require a service worker for constructor notifications; permission is still granted.
      }
    }
    return state;
  } catch {
    return getBrowserNotificationState();
  }
}

export function buildLivePublicNotifications(params: {
  scholarships: Scholarship[];
  articles: PublicArticle[];
  importedCourses: ImportedCourse[];
  countries: CountryDestination[];
  readIds: string[];
  locale: 'ar' | 'en';
}): PushNotificationItem[] {
  const { scholarships, articles, importedCourses, countries, readIds, locale } = params;
  const readSet = new Set(readIds);
  const isEn = locale === 'en';
  const items: PushNotificationItem[] = [];
  const addedScholarshipIds = new Set<string>();

  // 1. Real upcoming scholarship deadlines (nearest positive daysLeft)
  const withDeadlines = scholarships
    .filter((s) => typeof s.daysLeft === 'number' && s.daysLeft > 0 && s.daysLeft <= 120)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 2);

  for (const sch of withDeadlines) {
    addedScholarshipIds.add(sch.id);
    const isUrgent = sch.daysLeft <= 21;
    const id = `pub-deadline:${sch.id}`;
    const tags = [sch.country, sch.fundingType || (isEn ? 'Scholarship' : 'منحة دراسية')]
      .map((t) => String(t || '').trim())
      .filter(Boolean);
    const uni = String(sch.university || '').trim();
    const hasDistinctUni = Boolean(uni) && !tags.includes(uni) && !sch.title.includes(uni);
    items.push({
      id,
      title: isEn
        ? `${isUrgent ? 'Closing Soon' : 'Upcoming Deadline'}: ${sch.title}`
        : `${isUrgent ? 'موعد إغلاق قريب' : 'تذكير بموعد التقديم'}: ${sch.title}`,
      body: hasDistinctUni ? uni : '',
      tags,
      timestamp: isEn ? `${sch.daysLeft}d left` : `متبقي ${sch.daysLeft} يوم`,
      type: isUrgent ? 'urgent' : 'deadline',
      read: readSet.has(id),
      actionType: 'scholarship',
      targetId: sch.id,
    });
  }

  // 2. Real published featured scholarships
  const featuredScholarships = scholarships
    .filter((s) => !addedScholarshipIds.has(s.id))
    .slice(0, 3);

  for (const sch of featuredScholarships) {
    const id = `pub-sch:${sch.id}`;
    const tags = [sch.country, sch.fundingType || (isEn ? 'Scholarship' : 'منحة دراسية')]
      .map((t) => String(t || '').trim())
      .filter(Boolean);
    const uni = String(sch.university || '').trim();
    const hasDistinctUni = Boolean(uni) && !tags.includes(uni) && !sch.title.includes(uni);
    items.push({
      id,
      title: isEn ? `Published Opportunity: ${sch.title}` : `منحة متاحة الآن: ${sch.title}`,
      body: hasDistinctUni ? uni : '',
      tags,
      timestamp: isEn ? 'Published' : 'منشورة الآن',
      type: 'opportunity',
      read: readSet.has(id),
      actionType: 'scholarship',
      targetId: sch.id,
    });
  }

  // 3. Real published reference study guide / article
  const featuredArticle = articles[0];
  if (featuredArticle) {
    const id = `pub-art:${featuredArticle.id}`;
    const categoryTag = String(
      isEn ? 'Reference Guide' : featuredArticle.categoryAr || 'دليل مرجعي',
    ).trim();
    items.push({
      id,
      title: isEn
        ? `Updated Guide: ${featuredArticle.titleEn || featuredArticle.titleAr}`
        : `دليل مرجعي محدّث: ${featuredArticle.titleAr}`,
      body: isEn
        ? 'Updated official step-by-step guide with requirements and tips.'
        : (featuredArticle.excerptAr || '').trim(),
      tags: categoryTag ? [categoryTag] : [],
      timestamp: isEn ? 'Guide' : 'دليل معتمد',
      type: 'opportunity',
      read: readSet.has(id),
      actionType: 'article',
      targetId: featuredArticle.slug || featuredArticle.id,
    });
  }

  // 4. Real published global free course highlight
  const featuredCourse = importedCourses[0];
  if (featuredCourse) {
    const id = `pub-course:${featuredCourse.id}`;
    const tags = [
      featuredCourse.provider || (isEn ? 'Global Platform' : 'منصة عالمية'),
      featuredCourse.language || (isEn ? 'Free Certificate' : 'شهادة معتمدة'),
    ]
      .map((t) => String(t || '').trim())
      .filter(Boolean);
    items.push({
      id,
      title: isEn ? `Free Global Course: ${featuredCourse.title}` : `دورة عالمية مجانية: ${featuredCourse.title}`,
      body: '',
      tags,
      timestamp: isEn ? 'Courses' : 'دورات عالمية',
      type: 'course',
      read: readSet.has(id),
      actionType: 'course',
      targetId: featuredCourse.slug || featuredCourse.id,
    });
  }

  // 5. Study destinations highlight if space allows
  if (items.length < 6 && countries.length > 0) {
    const country = countries[0];
    const id = `pub-country:${country.id}`;
    const tags = [
      country.continent || (isEn ? 'Study Destination' : 'وجهة دراسية'),
      isEn ? `${countries.length} destinations` : `${countries.length} وجهة دراسية`,
    ]
      .map((t) => String(t || '').trim())
      .filter(Boolean);
    items.push({
      id,
      title: isEn
        ? `Study Guide Available: ${country.nameEn || country.name}`
        : `دليل الدراسة في ${country.name} متاح الآن`,
      body: '',
      tags,
      timestamp: isEn ? 'Destinations' : 'الوجهات',
      type: 'system',
      read: readSet.has(id),
      actionType: 'country',
      targetId: country.slug || country.id,
    });
  }

  return items;
}
