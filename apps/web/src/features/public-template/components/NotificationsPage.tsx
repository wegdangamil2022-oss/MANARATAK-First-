import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  BellRing,
  BookOpen,
  Building2,
  CheckCheck,
  CheckCircle2,
  ChevronLeft,
  Clock,
  Coins,
  Globe2,
  GraduationCap,
  Lock,
  LogIn,
  MapPin,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import type { CategoryType, PushNotificationItem } from '../types';
import { PublicCardsPagination, usePaginatedCatalog } from './DetailUi';
import {
  getBrowserNotificationState,
  requestBrowserNotifications,
  type BrowserNotificationState,
} from '../guestEngagementStore';

interface NotificationsPageProps {
  notifications: PushNotificationItem[];
  isGuestMode?: boolean;
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onSelectAction?: (actionType?: string, targetId?: string) => void;
  onOpenAuth?: (mode: 'login' | 'signup') => void;
  onNavigateCategory?: (category: CategoryType) => void;
}

type NotificationFilter = 'all' | 'urgent' | 'opportunity' | 'deadline' | 'course';

const cleanNotificationTitle = (value: string) =>
  value.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s:–—-]+/u, '').trim();

const resolveNotificationIcon = (notification: PushNotificationItem) => {
  if (notification.actionType === 'ai-tools' || notification.type === 'system') return Sparkles;
  if (notification.actionType === 'scholarship') return GraduationCap;
  if (notification.type === 'urgent') return AlertTriangle;
  if (notification.type === 'deadline') return Clock;
  if (notification.type === 'course') return BookOpen;
  if (notification.type === 'opportunity') {
    return notification.title.includes('جامعة') ? Building2 : GraduationCap;
  }
  return Bell;
};

const categoryLabelForNotification = (
  type: PushNotificationItem['type'],
  isAr: boolean,
): string => {
  switch (type) {
    case 'urgent':
      return isAr ? 'عاجل' : 'Urgent';
    case 'opportunity':
      return isAr ? 'فرصة ومنحة' : 'Opportunity';
    case 'deadline':
      return isAr ? 'موعد قريب' : 'Deadline';
    case 'course':
      return isAr ? 'دورات وأدلة' : 'Courses & Guides';
    default:
      return isAr ? 'تحديث المنصة' : 'Platform Update';
  }
};

/**
 * Extract structured soft-box metadata chips + clean non-redundant summary note
 * without ever duplicating countdown badges ("متبقي X يوم") or generic click boilerplate.
 */
function parseNotificationDisplay(notification: PushNotificationItem): {
  tags: string[];
  summary: string;
} {
  const stripNoise = (raw: string): string =>
    raw
      .replace(/[—–-]\s*متبقي\s+\d+\s+يو(?:ماً|ما|م).*$/u, '')
      .replace(/[—–-]\s*\d+\s+days?\s+left.*$/iu, '')
      .replace(/\.?\s*اضغط لاستعراض الشروط وخطوات التقديم\.?/gu, '')
      .replace(/\.?\s*Tap to inspect full eligibility and application steps\.?/giu, '')
      .trim();

  const seen = new Set<string>();
  const normalizedTags: string[] = [];
  const pushTag = (candidate: string) => {
    const clean = candidate.replace(/^[\s·•.,-]+|[\s·•.,-]+$/g, '').trim();
    if (!clean || clean.length > 44) return;
    if (/متبقي\s+\d+/u.test(clean) || /\d+\s+days?\s+left/i.test(clean)) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    normalizedTags.push(clean);
  };

  if (Array.isArray(notification.tags) && notification.tags.length > 0) {
    for (const tag of notification.tags) {
      pushTag(tag);
    }
    const cleanBody = stripNoise(notification.body || '');
    const isDupOfTags =
      !cleanBody ||
      seen.has(cleanBody.toLowerCase()) ||
      cleanBody.split('·').every((seg) => seen.has(seg.trim().toLowerCase()));
    return {
      tags: normalizedTags.slice(0, 3),
      summary: isDupOfTags ? '' : cleanBody,
    };
  }

  // Fallback for legacy/API notifications without explicit `tags`
  const cleanedBody = stripNoise(notification.body || '');
  if (!cleanedBody) return { tags: [], summary: '' };

  if (cleanedBody.includes('·')) {
    const parts = cleanedBody
      .split('·')
      .map((s) => s.trim())
      .filter(Boolean);
    const shortChips = parts.filter((p) => p.length <= 36);
    const longSegments = parts.filter((p) => p.length > 36);
    shortChips.forEach(pushTag);
    return {
      tags: normalizedTags.slice(0, 3),
      summary: longSegments.join(' · '),
    };
  }

  return { tags: [], summary: cleanedBody };
}

const resolveTagIcon = (tag: string, index: number, notification: PushNotificationItem) => {
  const lower = tag.toLowerCase();
  if (
    lower.includes('تمويل') ||
    lower.includes('ممولة') ||
    lower.includes('منحة') ||
    lower.includes('funding') ||
    lower.includes('funded') ||
    lower.includes('scholarship')
  ) {
    return Coins;
  }
  if (notification.actionType === 'scholarship' && index === 0) return MapPin;
  if (notification.actionType === 'course') return index === 0 ? Building2 : Globe2;
  if (notification.actionType === 'country') return Globe2;
  return index === 0 ? MapPin : Sparkles;
};

const FILTERS: Array<{
  id: NotificationFilter;
  labelAr: string;
  labelEn: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', labelAr: 'الكل', labelEn: 'All', icon: Bell },
  { id: 'urgent', labelAr: 'عاجل', labelEn: 'Urgent', icon: AlertTriangle },
  { id: 'opportunity', labelAr: 'فرص ومنح', labelEn: 'Opportunities', icon: GraduationCap },
  { id: 'deadline', labelAr: 'مواعيد قريبة', labelEn: 'Deadlines', icon: Clock },
  { id: 'course', labelAr: 'دورات وأدلة', labelEn: 'Courses & Guides', icon: BookOpen },
];

export const NotificationsPage: React.FC<NotificationsPageProps> = ({
  notifications,
  isGuestMode = false,
  onMarkAsRead,
  onMarkAllAsRead,
  onSelectAction,
  onOpenAuth,
  onNavigateCategory,
}) => {
  const { dir: publicDir, language } = usePublicTemplateTranslation();
  const isAr = language !== 'en';

  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [notifState, setNotifState] = useState<BrowserNotificationState>(() =>
    getBrowserNotificationState(),
  );
  const [notifBusy, setNotifBusy] = useState(false);
  const [showUnlockGuide, setShowUnlockGuide] = useState(false);

  const unreadCount = useMemo(
    () => notifications.filter((item) => !item.read).length,
    [notifications],
  );

  const countsByFilter = useMemo(() => {
    const counts: Record<NotificationFilter, number> = {
      all: notifications.length,
      urgent: 0,
      opportunity: 0,
      deadline: 0,
      course: 0,
    };
    for (const item of notifications) {
      if (item.type === 'urgent') counts.urgent += 1;
      else if (item.type === 'opportunity') counts.opportunity += 1;
      else if (item.type === 'deadline') counts.deadline += 1;
      else if (item.type === 'course') counts.course += 1;
    }
    return counts;
  }, [notifications]);

  const filteredNotifications = useMemo(
    () =>
      filter === 'all'
        ? notifications
        : notifications.filter((notification) => notification.type === filter),
    [notifications, filter],
  );

  const {
    currentPage,
    totalPages,
    paginatedItems: paginatedNotifications,
    goToPage,
  } = usePaginatedCatalog(filteredNotifications, `${filter}|${notifications.length}`, 20);

  const handleEnableBrowserAlerts = async () => {
    if (notifBusy) return;
    setNotifBusy(true);
    try {
      const livePermission = getBrowserNotificationState();
      if (livePermission === 'granted') {
        setNotifState('granted');
        setShowUnlockGuide(false);
        return;
      }
      if (livePermission === 'denied') {
        setNotifState('denied');
        setShowUnlockGuide((prev) => !prev);
        return;
      }
      const next = await requestBrowserNotifications(isAr ? 'ar' : 'en');
      setNotifState(next);
      if (next === 'denied') {
        setShowUnlockGuide(true);
      } else {
        setShowUnlockGuide(false);
      }
    } finally {
      setNotifBusy(false);
    }
  };

  return (
    <div
      className="min-h-screen bg-[var(--mn-page)] pb-24 mn-panel font-['Cairo',sans-serif]"
      dir={publicDir}
    >
      {/* Royal Navy-to-Petrol Hero with Signature Manaratak Gold Accents */}
      <section className="mn-search-hero bg-[linear-gradient(270deg,#142B5F_0%,#142B5F_42%,#0D5C6E_76%,#0E7C86_100%)] text-white mn-inverse relative overflow-hidden">
        {/* Decorative Gold Dots, Orbital Arcs, Swirl & Minaret Silhouette */}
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
          {/* Title Row: «الإشعارات» ON TOP directly beside the icon, subtitle cleanly below */}
          <div className="flex items-start justify-between gap-2.5">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <div className="relative overflow-hidden w-10.5 h-10.5 sm:w-11 sm:h-11 rounded-xl bg-[#142B5F] border-[1.5px] border-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_0_12px_rgba(223,194,118,0.26)]">
                <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 bg-[#DFC276] rounded-bl-xs" />
                <BellRing className="w-5 h-5 text-[#DFC276] relative z-10" />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-[17px] sm:text-2xl font-extrabold text-white leading-tight font-['Cairo',sans-serif]">
                  {isAr ? 'الإشعارات' : 'Notifications'}
                </h1>
                <p className="mt-0.5 text-[12px] sm:text-[13.5px] text-[#DDEFF2] font-semibold leading-snug">
                  {isAr
                    ? 'تنبيهات المنح والفرص المنشورة مباشرة في منارتك'
                    : 'Live scholarship & opportunity alerts published on MANARATAK'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0 pt-0.5">
              <span className="rounded-full bg-white/12 border border-[#DFC276]/50 px-2.5 py-1 text-[10px] font-bold text-[#DFC276] tabular-nums">
                {unreadCount > 0
                  ? isAr
                    ? `${unreadCount} جديد`
                    : `${unreadCount} new`
                  : isAr
                    ? `${notifications.length} تنبيه`
                    : `${notifications.length} alerts`}
              </span>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllAsRead}
                  className="inline-flex items-center gap-1 rounded-full bg-[#142B5F]/90 hover:bg-[#142B5F] border border-[#DFC276]/60 px-2.5 py-1 text-[10px] font-bold text-white transition-colors cursor-pointer active:scale-95"
                >
                  <CheckCheck className="w-3.5 h-3.5 text-[#DFC276]" />
                  <span>{isAr ? 'قراءة الكل' : 'Read all'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Personal Account Alerts Strip Kept Inside the Hero (For Guests) */}
          {isGuestMode && onOpenAuth && (
            <div className="mt-3.5 rounded-xl bg-white/10 border border-[#DFC276]/28 backdrop-blur-xs px-3 py-2.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                <div className="min-w-0">
                  <div className="text-[11px] sm:text-xs font-extrabold text-[#DFC276] leading-snug">
                    {isAr
                      ? 'هل تريد إشعاراتك الشخصية أيضاً؟'
                      : 'Want personal account alerts too?'}
                  </div>
                  <p className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-[#EAF4F6]/90 leading-relaxed">
                    {isAr
                      ? 'أنشئ حسابك أو سجّل الدخول لتصلك ردود «دردشتي»، تحديثات خدماتك، وتذكيرات منحك المحفوظة.'
                      : 'Sign up or log in for chat replies, service updates, and reminders for your saved scholarships.'}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenAuth('signup')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#142B5F] hover:bg-[#1A3775] border border-[#DFC276]/75 px-3 py-1.5 text-[10.5px] font-bold text-white shadow-2xs cursor-pointer transition-colors active:scale-95"
                  >
                    <UserPlus className="w-3.5 h-3.5 text-[#DFC276]" />
                    <span>{isAr ? 'تفعيل إشعارات حسابي' : 'Account Alerts'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAuth('login')}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/12 hover:bg-white/20 border border-white/25 px-2.5 py-1.5 text-[10.5px] font-bold text-white cursor-pointer transition-colors active:scale-95"
                  >
                    <LogIn className="w-3.5 h-3.5 text-[#DFC276]" />
                    <span>{isAr ? 'دخول' : 'Sign In'}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-r from-[#C6A44E]/45 via-[#DFC276] to-[#DFC276]/45"
        />
      </section>

      <div className="max-w-5xl mx-auto mn-inline-gutter py-3.5 space-y-3">
        {/* Browser Instant Alerts Card (Restored Below Hero as Requested) */}
        <div className="relative overflow-hidden rounded-2xl border border-[#142B5F]/14 dark:border-[#DFC276]/40 bg-white dark:bg-[#10264A] p-3 sm:p-4 shadow-[0_3px_14px_rgba(20,43,95,0.05)] mn-panel space-y-2.5">
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-2.5 bottom-2.5 right-0 w-[3.5px] rounded-l-full bg-[linear-gradient(180deg,#142B5F_0%,#0E7C86_100%)] dark:bg-[#DFC276]"
          />

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pr-2">
            <div className="flex items-start gap-2.5 min-w-0">
              <span className="w-8.5 h-8.5 rounded-xl bg-gradient-to-br from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-[#DFC276] flex items-center justify-center shrink-0 shadow-2xs">
                {notifState === 'granted' ? (
                  <CheckCircle2 className="w-4 h-4 text-[#38C6D4]" />
                ) : (
                  <BellRing className="w-4 h-4" />
                )}
              </span>
              <div className="min-w-0">
                <h2 className="text-[11.5px] sm:text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                  {notifState === 'granted'
                    ? isAr
                      ? 'تنبيهات المتصفح الفورية مفعّلة على هذا الجهاز'
                      : 'Instant browser alerts are active on this device'
                    : notifState === 'denied'
                      ? isAr
                        ? 'فعّل تنبيهات المتصفح لتصلك الفرص فور نشرها'
                        : 'Enable browser alerts for instant opportunity updates'
                      : notifState === 'unsupported'
                        ? isAr
                          ? 'تنبيهات المنصة المباشرة متاحة هنا دائماً'
                          : 'Live platform alerts are always available here'
                        : isAr
                          ? 'فعّل تنبيهات المتصفح لتصلك الفرص فور نشرها'
                          : 'Enable browser alerts for instant opportunity updates'}
                </h2>
                <p className="mt-0.5 text-[10px] sm:text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                  {notifState === 'granted'
                    ? isAr
                      ? 'ستتلقى إشعاراً فورياً عند فتح المنح الدراسية الجديدة واقتراب المواعيد النهائية.'
                      : 'You will be notified immediately when new scholarships open or deadlines approach.'
                    : notifState === 'denied'
                      ? isAr
                        ? 'المتصفح يوقف التنبيهات حالياً — اضغط «تفعيل الإشعارات» لمعرفة خطوة السماح السريعة.'
                        : 'Browser permissions are currently blocked — tap Enable Alerts for the 1-step unlock.'
                      : isAr
                        ? 'احصل على إشعار فوري عند نشر منح دراسية جديدة، أدلة محدّثة، ومواعيد تقديم قريبة.'
                        : 'Get notified instantly when new scholarships, updated guides, or upcoming deadlines go live.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {notifState === 'granted' ? (
                <span className="inline-flex items-center gap-1 rounded-xl bg-[#DDEFF2]/80 dark:bg-[#0E7C86]/25 border border-[#0E7C86]/30 dark:border-[#38C6D4]/40 px-3 py-1.5 text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{isAr ? 'مفعّلة الآن' : 'Active'}</span>
                </span>
              ) : notifState !== 'unsupported' ? (
                <button
                  type="button"
                  disabled={notifBusy}
                  onClick={() => void handleEnableBrowserAlerts()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 border border-transparent dark:border-[#38C6D4]/35 px-3 py-1.5 text-[10.5px] font-bold text-white shadow-2xs cursor-pointer transition-all active:scale-95 disabled:opacity-60"
                >
                  <BellRing className="w-3.5 h-3.5 text-[#DFC276]" />
                  <span>
                    {notifBusy
                      ? isAr
                        ? 'جارٍ التفعيل...'
                        : 'Enabling...'
                      : isAr
                        ? 'تفعيل الإشعارات'
                        : 'Enable Alerts'}
                  </span>
                </button>
              ) : null}
            </div>
          </div>

          {notifState === 'denied' && showUnlockGuide && (
            <div className="mr-2 rounded-xl border border-[#0E7C86]/25 dark:border-[#DFC276]/35 bg-[#F6F8FA] dark:bg-[#0B1529]/80 px-3 py-2 text-[10px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#DDEFF2] flex items-start gap-2">
              <Lock className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] shrink-0 mt-0.5" />
              <span>
                {isAr
                  ? 'لتفعيل إشعارات المتصفح: اضغط أيقونة القفل أو الإعدادات بجانب رابط الموقع في الأعلى ← الأذونات ← اختر «سماح» للإشعارات، ثم اضغط «تفعيل الإشعارات» مجدداً.'
                  : 'To unlock browser alerts: tap the lock/settings icon next to the site URL above -> Permissions -> Allow Notifications, then tap Enable Alerts again.'}
              </span>
            </div>
          )}
        </div>
        {/* Category Filter Pills */}
        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
          {FILTERS.map((item) => {
            const Icon = item.icon;
            const isSelected = filter === item.id;
            const count = countsByFilter[item.id];
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => setFilter(item.id)}
                aria-pressed={isSelected}
                className={`px-3 py-1.5 rounded-xl whitespace-nowrap text-[10.5px] font-bold border flex items-center gap-1.5 cursor-pointer transition-colors ${
                  isSelected
                    ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white border-transparent dark:border-[#38C6D4]/35 mn-inverse shadow-2xs'
                    : 'bg-white dark:bg-[#10264A] text-[#5C707C] dark:text-[#9BB4C7] border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/40 mn-panel'
                }`}
              >
                <Icon
                  className={`w-3.5 h-3.5 shrink-0 ${
                    isSelected ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'
                  }`}
                />
                <span>
                  {isAr ? item.labelAr : item.labelEn}
                  {count > 0 ? ` (${count})` : ''}
                </span>
              </button>
            );
          })}
        </div>

        {/* Section Origin Header */}
        <div className="flex items-center justify-between px-1">
          <div>
            <h2 className="text-[12.5px] sm:text-sm font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
              {isAr ? 'تحديثات المنصة الحية' : 'Live Platform Updates'}
            </h2>
            <p className="text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
              {isAr
                ? 'منح ودورات وأدلة منشورة مباشرة من السجل الرسمي لمنارتك'
                : 'Real scholarships, courses, and guides published directly on MANARATAK'}
            </p>
          </div>
          <span className="rounded-full border border-[#0E7C86]/20 dark:border-[#38C6D4]/30 bg-[#DDEFF2]/80 dark:bg-[#0E7C86]/20 px-2.5 py-0.5 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] tabular-nums">
            {filteredNotifications.length} {isAr ? 'إشعار' : 'alerts'}
          </span>
        </div>

        {/* Notifications List or Empty State */}
        {filteredNotifications.length === 0 ? (
          <div className="py-12 px-4 text-center rounded-2xl border border-dashed border-[#142B5F]/18 dark:border-[#DFC276]/30 bg-white dark:bg-[#10264A] mn-panel">
            <Bell className="w-10 h-10 mx-auto text-[#0E7C86]/50 dark:text-[#DFC276]/65" />
            <div className="mt-2.5 text-xs sm:text-sm font-bold text-[#142B5F] dark:text-[#F1F5F9]">
              {isAr
                ? 'لا توجد إشعارات في هذا التصنيف حالياً'
                : 'No notifications in this category right now'}
            </div>
            <div className="mt-1 text-[10.5px] text-[#5C707C] dark:text-[#9BB4C7] max-w-sm mx-auto leading-relaxed">
              {isAr
                ? 'ستظهر هنا تلقائياً أحدث المنح المفتوحة والمواعيد القريبة والأدلة المحدّثة فور نشرها.'
                : 'Newly published scholarships, upcoming deadlines, and updated guides will appear here automatically.'}
            </div>
            {filter !== 'all' ? (
              <button
                type="button"
                onClick={() => setFilter('all')}
                className="mt-3.5 px-4 py-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white text-[11px] font-bold cursor-pointer mn-inverse shadow-2xs"
              >
                {isAr ? 'عرض جميع الإشعارات' : 'Show All Notifications'}
              </button>
            ) : onNavigateCategory ? (
              <button
                type="button"
                onClick={() => onNavigateCategory('scholarships')}
                className="mt-3.5 px-4 py-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white text-[11px] font-bold cursor-pointer mn-inverse shadow-2xs"
              >
                {isAr ? 'استكشف المنح المتاحة' : 'Explore Scholarships'}
              </button>
            ) : null}
          </div>
        ) : (
          <div className="space-y-2.5">
            {paginatedNotifications.map((notification) => {
              const Icon = resolveNotificationIcon(notification);
              const isUnread = !notification.read;
              const { tags, summary } = parseNotificationDisplay(notification);

              return (
                <article
                  key={notification.id}
                  onClick={() => {
                    onMarkAsRead(notification.id);
                    onSelectAction?.(notification.actionType, notification.targetId);
                  }}
                  className={`relative overflow-hidden w-full rounded-2xl border bg-white dark:bg-[#10264A] px-3 py-2.5 text-start shadow-[0_2px_10px_rgba(20,43,95,0.04)] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/60 hover:shadow-sm transition-all active:scale-[0.99] cursor-pointer mn-panel ${
                    isUnread
                      ? 'border-[#142B5F]/18 dark:border-[#DFC276]/40'
                      : 'border-[#142B5F]/12 dark:border-[#7EAEE5]/24'
                  }`}
                >
                  {/* Official Manaratak Navy-to-Petrol Right Accent Bar (Unified with FavoritesPage) */}
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2 bottom-2 right-0 w-[3px] rounded-l-full bg-[linear-gradient(180deg,#142B5F_0%,#0E7C86_100%)] dark:bg-[linear-gradient(180deg,#DFC276_0%,#0E7C86_100%)]"
                  />

                  <div className="pr-1.5">
                    {/* Row 1: Official Petrol Dot + Category Status + Single Timing Pill */}
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 min-w-0 text-[10px] font-extrabold text-[#0E7C86] dark:text-[#38C6D4] leading-none">
                        <span
                          aria-label={isUnread ? (isAr ? 'جديد' : 'Unread') : undefined}
                          className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                            isUnread
                              ? 'bg-[#0E7C86] dark:bg-[#DFC276]'
                              : 'bg-[#0E7C86]/45 dark:bg-[#38C6D4]/55'
                          }`}
                        />
                        <span className="truncate">
                          {categoryLabelForNotification(notification.type, isAr)}
                        </span>
                      </span>
                      <span className="inline-flex items-center rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/80 border border-[#142B5F]/10 dark:border-white/12 px-2 py-0.5 text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] shrink-0">
                        {notification.timestamp}
                      </span>
                    </div>

                    {/* Row 2: Signature Manaratak Navy-Gold Corner Emblem + Crisp Title */}
                    <div className="mt-1.5 flex items-center gap-2.5">
                      <span
                        aria-hidden="true"
                        className="relative overflow-hidden w-8 h-8 rounded-lg bg-[#142B5F] dark:bg-[#163464] border border-[#142B5F] dark:border-[#DFC276]/40 text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_6px_rgba(20,43,95,0.16)]"
                      >
                        <span className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 bg-[#DFC276] rounded-bl-[3px]" />
                        <Icon className="w-4 h-4 text-[#DFC276] relative z-10" />
                      </span>

                      <h3 className="flex-1 min-w-0 text-[12px] sm:text-[13px] leading-snug font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                        {cleanNotificationTitle(notification.title)}
                      </h3>
                    </div>

                    {/* Row 3: Clean Official #F6F8FA Chips (Zero Repetition) */}
                    {tags.length > 0 && (
                      <div className="mt-2 flex flex-wrap items-center gap-1.5">
                        {tags.map((tag, idx) => {
                          const TagIcon = resolveTagIcon(tag, idx, notification);
                          return (
                            <span
                              key={`${notification.id}-tag-${idx}`}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/75 border border-[#142B5F]/10 dark:border-white/12 px-2 py-0.5 text-[10px] font-bold text-[#142B5F] dark:text-[#DCE7F0]"
                            >
                              <TagIcon className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                              <span className="truncate max-w-[180px] sm:max-w-[260px]">{tag}</span>
                            </span>
                          );
                        })}
                      </div>
                    )}

                    {/* Row 4: Unified Balanced Footer Strip (Matches FavoritesPage) */}
                    <div className="mt-2 pt-2 border-t border-[#142B5F]/8 dark:border-white/10 flex items-center justify-between gap-2">
                      {summary ? (
                        <p className="min-w-0 flex-1 text-[10px] sm:text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] truncate">
                          {summary}
                        </p>
                      ) : (
                        <span className="text-[10px] font-semibold text-[#5C707C]/80 dark:text-[#9BB4C7]">
                          {isAr ? 'تحديث مباشر من منارتك' : 'Live update from MANARATAK'}
                        </span>
                      )}

                      <span className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] border border-transparent dark:border-[#38C6D4]/35 px-2.5 py-1 text-[10px] font-bold text-white shadow-2xs shrink-0">
                        <span>{isAr ? 'عرض التفاصيل' : 'View Details'}</span>
                        <ChevronLeft className="w-3 h-3 text-[#DFC276] stroke-[2.5]" />
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}

            <PublicCardsPagination
              currentPage={currentPage}
              totalPages={totalPages}
              totalItems={filteredNotifications.length}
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
