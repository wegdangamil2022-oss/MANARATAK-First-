import { beforeEach, describe, expect, it } from 'vitest';
import {
  buildLivePublicNotifications,
  clearGuestFavorites,
  hasPendingGuestFavorites,
  humanizeSlugFallback,
  isLikelyRawSlug,
  readGuestFavorites,
  readPublicNotificationReadIds,
  syncPendingGuestFavorites,
  toggleGuestFavoriteEntry,
  updateGuestFavoriteEntry,
  writePublicNotificationReadIds,
} from './guestEngagementStore';
import { buildSavedItemDisplayChips, localizeSavedMetaToken } from './savedItemDisplay';
import type { CountryDestination, ImportedCourse, PublicArticle, Scholarship } from './types';

function createMemoryStorage(): Storage {
  const map = new Map<string, string>();
  return {
    get length() {
      return map.size;
    },
    clear() {
      map.clear();
    },
    getItem(key: string) {
      return map.has(key) ? map.get(key)! : null;
    },
    key(index: number) {
      return [...map.keys()][index] ?? null;
    },
    removeItem(key: string) {
      map.delete(key);
    },
    setItem(key: string, value: string) {
      map.set(key, String(value));
    },
  };
}

describe('guestEngagementStore', () => {
  beforeEach(() => {
    const storage = createMemoryStorage();
    (globalThis as { window?: { localStorage?: Storage } }).window = {
      localStorage: storage,
    };
  });

  it('toggles, deduplicates, persists, and clears guest favorites without touching legacy keys', () => {
    window.localStorage.setItem('manaratak_favorites_v2', JSON.stringify(['scholarship:legacy']));

    const first = toggleGuestFavoriteEntry({
      key: 'scholarship:sch-1',
      kind: 'scholarship',
      id: 'sch-1',
      slug: 'csc-china-2027',
      title: 'منحة الحكومة الصينية CSC',
      subtitle: 'تمويل كامل',
      meta: 'الصين',
    });

    expect(first.saved).toBe(true);
    expect(first.entries).toHaveLength(1);
    expect(readGuestFavorites()[0]?.title).toBe('منحة الحكومة الصينية CSC');

    // Toggling by matching slug removes the same item instead of duplicating it
    const second = toggleGuestFavoriteEntry({
      key: 'scholarship:csc-china-2027',
      kind: 'scholarship',
      id: 'csc-china-2027',
      slug: 'csc-china-2027',
      title: 'منحة الحكومة الصينية CSC',
    });

    expect(second.saved).toBe(false);
    expect(second.entries).toHaveLength(0);
    expect(readGuestFavorites()).toHaveLength(0);

    // Re-add and verify clearGuestFavorites leaves legacy key untouched
    toggleGuestFavoriteEntry({
      key: 'university:uni-1',
      kind: 'university',
      id: 'uni-1',
      slug: 'oxford',
      title: 'جامعة أكسفورد',
    });
    expect(readGuestFavorites()).toHaveLength(1);
    clearGuestFavorites();
    expect(readGuestFavorites()).toHaveLength(0);
    expect(window.localStorage.getItem('manaratak_favorites_v2')).toContain('scholarship:legacy');
  });

  it('builds live public notifications from real published catalog items and tracks persisted read ids', () => {
    const scholarships = [
      {
        id: 's-urgent',
        title: 'منحة شيفنينج البريطانية',
        country: 'المملكة المتحدة',
        university: 'جامعات بريطانيا',
        fundingType: 'ممولة بالكامل',
        daysLeft: 10,
      },
      {
        id: 's-regular',
        title: 'منحة جامعة كانبيرا',
        country: 'أستراليا',
        university: 'جامعة كانبيرا',
        fundingType: 'تمويل جزئي',
        daysLeft: 210,
      },
    ] as Scholarship[];

    const articles = [
      {
        id: 'art-1',
        slug: 'ielts-guide',
        titleAr: 'دليل اختبار الآيلتس الشامل',
        titleEn: 'Complete IELTS Guide',
        excerptAr: 'كل ما تحتاجه للاستعداد للآيلتس.',
      },
    ] as PublicArticle[];

    const importedCourses = [
      {
        id: 'course-1',
        slug: 'cs50',
        title: 'CS50 مقدمة علوم الحاسوب',
        provider: 'Harvard',
      },
    ] as ImportedCourse[];

    const countries = [
      {
        id: 'cn',
        slug: 'china',
        name: 'الصين',
        nameEn: 'China',
      },
    ] as CountryDestination[];

    const initial = buildLivePublicNotifications({
      scholarships,
      articles,
      importedCourses,
      countries,
      readIds: [],
      locale: 'ar',
    });

    expect(initial.length).toBeGreaterThanOrEqual(4);
    expect(initial[0].id).toBe('pub-deadline:s-urgent');
    expect(initial[0].type).toBe('urgent');
    expect(initial[0].read).toBe(false);
    expect(initial[0].tags).toEqual(['المملكة المتحدة', 'ممولة بالكامل']);
    expect(initial[0].body).not.toContain('متبقي');
    expect(initial.some((n) => n.actionType === 'article' && n.targetId === 'ielts-guide')).toBe(true);
    expect(initial.some((n) => n.actionType === 'course' && n.targetId === 'cs50')).toBe(true);
    expect(initial.some((n) => n.actionType === 'country' && n.targetId === 'china')).toBe(true);

    const savedRead = writePublicNotificationReadIds(['pub-deadline:s-urgent', 'pub-deadline:s-urgent']);
    expect(savedRead).toEqual(['pub-deadline:s-urgent']);
    expect(readPublicNotificationReadIds()).toEqual(['pub-deadline:s-urgent']);

    const afterRead = buildLivePublicNotifications({
      scholarships,
      articles,
      importedCourses,
      countries,
      readIds: readPublicNotificationReadIds(),
      locale: 'ar',
    });
    expect(afterRead[0].read).toBe(true);
    expect(afterRead[1].read).toBe(false);
  });

  it('detects raw slug titles, humanizes offline fallbacks, and heals stored guest favorite metadata', () => {
    expect(
      isLikelyRawSlug(
        'advanced-data-manipulation-with-studio-v2024-10-a847',
        'advanced-data-manipulation-with-studio-v2024-10-a847',
      ),
    ).toBe(true);
    expect(
      isLikelyRawSlug(
        'solution-architect-series-explore-microsoft-copilot-studio-1d4a',
        'solution-architect-series-explore-microsoft-copilot-studio-1d4a',
      ),
    ).toBe(true);
    expect(isLikelyRawSlug('المصطلحية والتوطين', 'mjr-100')).toBe(false);
    expect(isLikelyRawSlug('IELTS', 'ielts')).toBe(false);
    expect(isLikelyRawSlug('CS50 Introduction to Computer Science', 'cs50-intro')).toBe(false);

    expect(
      humanizeSlugFallback('solution-architect-series-explore-microsoft-copilot-studio-1d4a'),
    ).toBe('Solution Architect Series Explore Microsoft Copilot Studio');

    toggleGuestFavoriteEntry({
      key: 'course:solution-architect-series-explore-microsoft-copilot-studio-1d4a',
      kind: 'course',
      id: 'solution-architect-series-explore-microsoft-copilot-studio-1d4a',
      slug: 'solution-architect-series-explore-microsoft-copilot-studio-1d4a',
      title: 'solution-architect-series-explore-microsoft-copilot-studio-1d4a',
    });

    const healed = updateGuestFavoriteEntry(
      'course:solution-architect-series-explore-microsoft-copilot-studio-1d4a',
      {
        title: 'سلسلة مهندس الحلول: استكشاف Microsoft Copilot Studio',
        subtitle: 'Microsoft Learn · إنجليزي',
        meta: 'الذكاء الاصطناعي',
      },
    );

    expect(healed[0]?.title).toBe('سلسلة مهندس الحلول: استكشاف Microsoft Copilot Studio');
    expect(healed[0]?.subtitle).toBe('Microsoft Learn · إنجليزي');
    expect(readGuestFavorites()[0]?.meta).toBe('الذكاء الاصطناعي');
  });

  it('syncs guest favorites without prematurely clearing storage, preserves failed items, and deduplicates concurrent runs', async () => {
    toggleGuestFavoriteEntry({
      key: 'service:monthly-scholarship-subscription',
      kind: 'service',
      id: 'monthly-scholarship-subscription',
      slug: 'monthly-scholarship-subscription',
      title: 'الاشتراك الشهري في خدمات المنح',
      subtitle: 'دعم مرن لمدة شهر',
      meta: 'المنح الدراسية',
    });
    toggleGuestFavoriteEntry({
      key: 'exam:ielts',
      kind: 'exam',
      id: 'ielts',
      slug: 'ielts',
      title: 'IELTS',
      meta: 'ENGLISH_LANGUAGE',
    });
    toggleGuestFavoriteEntry({
      key: 'scholarship:csc-2027',
      kind: 'scholarship',
      id: 'csc-2027',
      slug: 'csc-2027',
      title: 'منحة الحكومة الصينية',
      meta: 'الصين',
    });

    expect(hasPendingGuestFavorites()).toBe(true);

    const calls: string[] = [];
    let storageCountDuringRequest = -1;

    const saveItem = async (payload: { entityType: string; entityId: string }) => {
      calls.push(`${payload.entityType}:${payload.entityId}`);
      if (storageCountDuringRequest === -1) {
        // Must NEVER clear guest favorites before server requests complete
        storageCountDuringRequest = readGuestFavorites().length;
      }
      await new Promise((resolve) => setTimeout(resolve, 15));
      if (payload.entityId === 'csc-2027') {
        throw new Error('TEMPORARY_NETWORK_FAILURE');
      }
      return { id: `saved-${payload.entityId}`, entityId: payload.entityId };
    };

    // Launch two concurrent sync calls (simulating AuthPage + mount effect race)
    const [firstRun, secondRun] = await Promise.all([
      syncPendingGuestFavorites(saveItem),
      syncPendingGuestFavorites(saveItem),
    ]);

    expect(storageCountDuringRequest).toBe(3);
    // Deduplicated: each entry called exactly once across both concurrent callers
    expect(calls).toHaveLength(3);
    expect(calls).toContain('SERVICE:monthly-scholarship-subscription');
    expect(calls).toContain('INTERNATIONAL_TEST:ielts');
    expect(calls).toContain('SCHOLARSHIP:csc-2027');

    expect(firstRun.syncedCount).toBe(2);
    expect(firstRun.failedCount).toBe(1);
    expect(secondRun).toEqual(firstRun);

    // Only the 2 succeeded entries were removed; the failed scholarship stays safe for retry!
    const remaining = readGuestFavorites();
    expect(remaining).toHaveLength(1);
    expect(remaining[0]?.key).toBe('scholarship:csc-2027');

    // Retrying succeeds and clears the final entry cleanly
    const retryRun = await syncPendingGuestFavorites(async (payload) => ({
      id: `saved-${payload.entityId}`,
      entityId: payload.entityId,
    }));
    expect(retryRun.syncedCount).toBe(1);
    expect(retryRun.failedCount).toBe(0);
    expect(hasPendingGuestFavorites()).toBe(false);
    expect(readGuestFavorites()).toHaveLength(0);
  });

  it('localizes raw UPPER_SNAKE_CASE metadata tokens into Arabic and strips unmapped raw enum codes', () => {
    expect(localizeSavedMetaToken('ENGLISH_LANGUAGE', true)).toBe('اختبار لغة إنجليزية');
    expect(localizeSavedMetaToken('GRADUATE_ADMISSION', true)).toBe('اختبار دراسات عليا');
    expect(localizeSavedMetaToken('FULL_FUNDING', true)).toBe('تمويل كامل');
    expect(localizeSavedMetaToken('UNMAPPED_INTERNAL_CODE', true)).toBeNull();
    expect(localizeSavedMetaToken('guest-favorites-auto-sync', true)).toBeNull();

    const examDisplay = buildSavedItemDisplayChips({
      entityType: 'INTERNATIONAL_TEST',
      title: 'IELTS',
      typeLabel: 'اختبار دولي',
      country: 'ENGLISH_LANGUAGE',
      subtitle: 'UNMAPPED_RAW_TOKEN · اختبار معتمد دولياً',
      isAr: true,
    });
    expect(examDisplay.chips.map((c) => c.text)).toEqual([
      'اختبار لغة إنجليزية',
      'اختبار معتمد دولياً',
    ]);
    expect(examDisplay.chips.some((c) => /_[A-Z]+/.test(c.text))).toBe(false);

    const courseDisplay = buildSavedItemDisplayChips({
      entityType: 'COURSE',
      title: 'CS50',
      typeLabel: 'دورة',
      country: 'COMPUTER_SCIENCE_DOMAIN',
      subtitle: 'HarvardX · الإنجليزية',
      isAr: true,
    });
    expect(courseDisplay.chips).toEqual([
      { text: 'HarvardX', isCert: false },
      { text: 'الإنجليزية', isCert: false },
      { text: 'شهادة مجانية', isCert: true },
    ]);
  });
});
