import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useState } from 'react';
import { useOverlayDialog } from '../useOverlayDialog';
import { PushNotificationItem } from '../types';
import {
  AlertTriangle,
  Bell,
  BellRing,
  BookOpen,
  Building2,
  CheckCircle2,
  ChevronLeft,
  Clock,
  GraduationCap,
  LogIn,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getBrowserNotificationState,
  requestBrowserNotifications,
  type BrowserNotificationState,
} from '../guestEngagementStore';

interface PushNotificationCenterProps {
  isOpen: boolean;
  onClose: () => void;
  notifications: PushNotificationItem[];
  onMarkAsRead: (id: string) => void;
  onMarkAllAsRead: () => void;
  onTriggerTestPush?: () => void;
  onSelectAction?: (actionType?: string, targetId?: string) => void;
  activeToast: PushNotificationItem | null;
  onDismissToast: () => void;
  isGuestMode?: boolean;
  onOpenAuth?: (mode: 'login' | 'signup') => void;
}

type NotificationFilter = 'all' | 'urgent' | 'opportunity' | 'deadline' | 'course';

const notificationTitle = (value: string) =>
  value.replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s:–—-]+/u, '').trim();

const typeIcon = (notification: PushNotificationItem) => {
  if (notification.actionType === 'ai-tools' || notification.type === 'system') return Sparkles;
  if (notification.actionType === 'scholarship') return GraduationCap;
  if (notification.type === 'urgent') return AlertTriangle;
  if (notification.type === 'deadline') return Clock;
  if (notification.type === 'course') return BookOpen;
  if (notification.type === 'opportunity')
    return notification.title.includes('جامعة') ? Building2 : GraduationCap;
  return Bell;
};

const FILTERS: Array<{
  id: NotificationFilter;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'all', label: 'public_all', icon: Bell },
  { id: 'urgent', label: 'public_urgent', icon: AlertTriangle },
  { id: 'opportunity', label: 'public_opportunities', icon: GraduationCap },
  { id: 'deadline', label: 'public_deadlines', icon: Clock },
  { id: 'course', label: 'public_courses_2', icon: BookOpen },
];

export const PushNotificationCenter: React.FC<PushNotificationCenterProps> = ({
  isOpen,
  onClose,
  notifications,
  onMarkAsRead,
  onMarkAllAsRead,
  onSelectAction,
  activeToast,
  onDismissToast,
  isGuestMode = false,
  onOpenAuth,
}) => {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  const isAr = language !== 'en';

  useOverlayDialog(isOpen, onClose, 'mn-notification-dialog');
  const [filter, setFilter] = useState<NotificationFilter>('all');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [browserNotifState, setBrowserNotifState] = useState<BrowserNotificationState>(() =>
    getBrowserNotificationState(),
  );
  const [requestingNotif, setRequestingNotif] = useState(false);

  const filteredNotifications = notifications.filter(
    (notification) => filter === 'all' || notification.type === filter,
  );
  const unreadCount = notifications.filter((notification) => !notification.read).length;

  const handleEnableBrowserAlerts = async () => {
    if (requestingNotif) return;
    setRequestingNotif(true);
    try {
      const next = await requestBrowserNotifications(isAr ? 'ar' : 'en');
      setBrowserNotifState(next);
    } finally {
      setRequestingNotif(false);
    }
  };

  return (
    <>
      {activeToast &&
        !isOpen &&
        (() => {
          const ToastIcon = typeIcon(activeToast);
          return (
            <div
              id="instant-push-toast"
              className="fixed inset-x-3 top-3 z-[80] mx-auto max-w-md pointer-events-auto font-['Cairo',sans-serif]"
            >
              <div className="relative overflow-hidden rounded-2xl border border-[#142B5F]/18 dark:border-[#DFC276]/45 bg-white dark:bg-[#10264A] p-3 shadow-xl flex items-start gap-2.5 mn-panel">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2 bottom-2 right-0 w-[3.5px] rounded-l-full bg-[#142B5F] dark:bg-[#DFC276]"
                />
                <span className="flex h-8.5 w-8.5 shrink-0 items-center justify-center rounded-xl bg-[#142B5F] text-[#DFC276] shadow-2xs">
                  <ToastIcon className="h-4 w-4 text-[#DFC276]" />
                </span>
                <button
                  type="button"
                  className="min-w-0 flex-1 text-start cursor-pointer"
                  onClick={() => {
                    if (activeToast.actionType) {
                      onSelectAction?.(activeToast.actionType, activeToast.targetId);
                    }
                    onDismissToast();
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                      {publicT('public_manaratak_instant_notification')}
                    </span>
                    <span className="text-[9.5px] font-bold text-[var(--mn-text-muted)]">
                      {activeToast.timestamp}
                    </span>
                  </div>
                  <h4 className="mt-0.5 text-[11.5px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9]">
                    {notificationTitle(activeToast.title)}
                  </h4>
                  <p className="mt-0.5 line-clamp-2 text-[10.5px] font-semibold leading-relaxed text-[#4A606E] dark:text-[#B5CBD9]">
                    {activeToast.body}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={onDismissToast}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-[var(--mn-text-muted)] hover:bg-[var(--mn-page)] cursor-pointer"
                  aria-label={publicT('public_close_notification')}
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })()}

      {isOpen && (
        <div
          role="presentation"
          tabIndex={-1}
          onKeyDown={(event) => {
            if (event.key === 'Escape') onClose();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[80] flex items-start justify-center pt-8 sm:pt-12 pb-14 px-2 sm:px-4 bg-black/55 backdrop-blur-xs font-['Cairo',sans-serif]"
          dir={publicDir}
        >
          <div
            id="mn-notification-dialog"
            role="dialog"
            aria-modal="true"
            aria-label={publicT('public_notification_center')}
            tabIndex={-1}
            className="flex max-h-[84vh] w-full max-w-full sm:max-w-[560px] flex-col overflow-hidden rounded-2xl border border-[#142B5F]/18 dark:border-[#DFC276]/45 bg-[#EAEEF3] dark:bg-[#09152F] shadow-2xl transition-all mn-panel"
          >
            {/* Header: Official Navy-to-Petrol Gradient + Gold Accents */}
            <div className="relative shrink-0 overflow-hidden px-3 py-3 sm:px-5 sm:py-3.5 bg-[linear-gradient(90deg,#142B5F_0%,#142B5F_42%,#0D5C6E_74%,#0E7C86_100%)] text-white border-b border-[#DFC276]/60">
              <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
                <div className="absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#C6A44E]/35 via-[#DFC276] to-[#DFC276]/35" />
              </div>

              <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <span
                    aria-hidden="true"
                    className="relative overflow-hidden flex h-[32px] w-[32px] sm:h-9 sm:w-9 shrink-0 items-center justify-center rounded-xl bg-[#142B5F] border-[1.5px] border-[#DFC276] text-[#DFC276] shadow-[0_0_10px_rgba(223,194,118,0.3)]"
                  >
                    <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 bg-[#DFC276] rounded-bl-sm" />
                    <BellRing className="h-4 w-4 relative z-10 text-[#DFC276]" />
                  </span>
                  <div className="flex flex-col min-w-0 flex-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <h2 className="text-[13.5px] sm:text-[15px] font-extrabold text-white leading-tight truncate">
                        {publicT('public_notification_center')}
                      </h2>
                      {unreadCount > 0 && (
                        <span className="inline-flex h-[20px] shrink-0 items-center justify-center rounded-md bg-[#142B5F] border border-[#DFC276]/75 px-1.5 text-[9.5px] sm:text-[10px] font-bold text-[#DFC276] leading-none whitespace-nowrap shadow-2xs">
                          {unreadCount} {publicT('public_new')}
                        </span>
                      )}
                    </div>
                    <span className="text-[9.5px] font-semibold text-[#DDEFF2]/90 truncate">
                      {isAr ? 'تنبيهات المنح والفرص المنشورة مباشرة' : 'Live published platform alerts'}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setSoundEnabled((value) => !value)}
                    className="min-h-0! h-[30px]! w-[30px]! sm:h-8! sm:w-8! flex items-center justify-center rounded-lg bg-[#142B5F]/85 hover:bg-[#142B5F] border border-[#DFC276]/60 text-[#DFC276] transition cursor-pointer shadow-2xs"
                    aria-label={
                      soundEnabled
                        ? publicT('public_mute_notifications')
                        : publicT('public_enable_notification_sound')
                    }
                  >
                    {soundEnabled ? (
                      <Volume2 className="h-3.5 w-3.5 text-[#DFC276]" />
                    ) : (
                      <VolumeX className="h-3.5 w-3.5 text-[#DFC276]/75" />
                    )}
                  </button>
                  <button
                    type="button"
                    aria-label={publicT('public_close')}
                    onClick={onClose}
                    className="min-h-0! h-[30px]! w-[30px]! sm:h-8! sm:w-8! flex items-center justify-center rounded-lg bg-[#142B5F]/85 hover:bg-[#142B5F] border border-[#DFC276]/65 text-[#DFC276] transition cursor-pointer shadow-2xs"
                  >
                    <X className="h-3.5 w-3.5 text-[#DFC276]" />
                  </button>
                </div>
              </div>
            </div>

            {/* Filter Bar */}
            <div className="shrink-0 border-b border-[var(--mn-border)] bg-[var(--mn-surface)] px-2.5 sm:px-3.5 py-2 space-y-2">
              <div className="flex items-center gap-1.5">
                <div className="flex items-center gap-1.5 overflow-x-auto hide-scrollbar scroll-smooth min-w-0 flex-1">
                  {FILTERS.map((item) => {
                    const Icon = item.icon;
                    const isSelected = filter === item.id;
                    return (
                      <button
                        type="button"
                        key={item.id}
                        onClick={() => setFilter(item.id)}
                        aria-pressed={isSelected}
                        className={`min-h-0! h-[31px]! sm:h-[33px]! inline-flex shrink-0 sm:flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 sm:px-3 py-1 text-[10.5px] sm:text-[11px] font-bold leading-none transition cursor-pointer border ${
                          isSelected
                            ? 'bg-[linear-gradient(90deg,#142B5F_0%,#142B5F_42%,#0E7C86_100%)] text-white border-[#DFC276]/70 shadow-2xs'
                            : 'bg-[var(--mn-page)] text-[var(--mn-heading)] border-[var(--mn-border)] hover:border-[#142B5F]/45'
                        }`}
                      >
                        <Icon
                          className={`h-3.5 w-3.5 shrink-0 ${
                            isSelected ? 'text-[#DFC276]' : 'text-[#142B5F] dark:text-[#DFC276]'
                          }`}
                        />
                        <span>{publicT(item.label)}</span>
                      </button>
                    );
                  })}
                </div>
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={onMarkAllAsRead}
                    className="shrink-0 min-h-0! h-[31px]! sm:h-[33px]! px-2.5 rounded-lg bg-[#DDEFF2]/80 dark:bg-[#142B5F] hover:bg-[#DDEFF2] dark:hover:bg-[#1B3A7C] border border-[#0E7C86]/30 dark:border-[#DFC276]/45 text-[10px] font-extrabold text-[#142B5F] dark:text-[#DFC276] whitespace-nowrap transition cursor-pointer"
                  >
                    {isAr ? 'قراءة الكل' : 'Read all'}
                  </button>
                )}
              </div>

              {/* Value-Triggered Browser Push Notification Opt-In Bar */}
              {browserNotifState === 'default' && (
                <div className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/75 border border-[#0E7C86]/25 dark:border-[#38C6D4]/30 px-2.5 py-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <BellRing className="w-4 h-4 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                    <span className="text-[10px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug">
                      {isAr
                        ? 'فعّل تنبيهات المتصفح ليصلك إشعار فوري عند فتح المنح الجديدة'
                        : 'Enable browser alerts for instant new scholarship notifications'}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={requestingNotif}
                    onClick={() => void handleEnableBrowserAlerts()}
                    className="shrink-0 min-h-0! h-[28px]! px-2.5 rounded-lg bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white text-[10px] font-bold cursor-pointer hover:opacity-95 transition-opacity whitespace-nowrap"
                  >
                    {requestingNotif
                      ? isAr
                        ? 'جارٍ...'
                        : '...'
                      : isAr
                        ? 'تفعيل الآن'
                        : 'Enable'}
                  </button>
                </div>
              )}

              {browserNotifState === 'granted' && (
                <div className="flex items-center gap-1.5 rounded-xl bg-[#DDEFF2]/70 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/25 dark:border-[#38C6D4]/30 px-2.5 py-1.5 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isAr
                      ? 'تنبيهات المتصفح مفعّلة على هذا الجهاز بنجاح'
                      : 'Browser alerts are active on this device'}
                  </span>
                </div>
              )}

              {browserNotifState === 'denied' && (
                <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/12 dark:border-[#7EAEE5]/22 px-2.5 py-1.5 text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                  {isAr
                    ? 'إشعارات المتصفح محظورة حالياً؛ يمكنك تفعيلها من أيقونة القفل بجانب رابط الموقع.'
                    : 'Browser notifications are blocked; you can re-enable them from your browser address bar.'}
                </div>
              )}
            </div>

            {/* Scrollable Notifications List */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain scroll-smooth px-2.5 sm:px-3.5 py-2.5 space-y-2 bg-[#EAEEF3] dark:bg-[#09152F]">
              {isGuestMode && onOpenAuth && (
                <div className="rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] p-2.5 sm:p-3 text-white border border-[#DFC276]/45 flex items-center justify-between gap-2.5 shadow-xs">
                  <div className="min-w-0">
                    <div className="text-[10.5px] sm:text-[11px] font-extrabold text-[#DFC276] leading-snug">
                      {isAr ? 'تريد إشعاراتك الشخصية أيضاً؟' : 'Want personal alerts too?'}
                    </div>
                    <p className="mt-0.5 text-[9.5px] sm:text-[10px] font-semibold text-[#DDEFF2] leading-snug">
                      {isAr
                        ? 'سجّل الدخول لتصلك ردود «دردشتي»، تحديثات طلباتك، وتذكيرات منحك المحفوظة.'
                        : 'Sign in for chat replies, service updates, and saved scholarship reminders.'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenAuth('login');
                    }}
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg bg-gradient-to-l from-[#C6A44E] to-[#DFC276] hover:from-[#DFC276] hover:to-[#EBD69C] px-2.5 py-1.5 text-[10px] font-extrabold text-[#142B5F] cursor-pointer shadow-2xs whitespace-nowrap"
                  >
                    <LogIn className="w-3 h-3" />
                    <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
                  </button>
                </div>
              )}

              {filteredNotifications.length === 0 ? (
                <div className="rounded-xl bg-[var(--mn-surface)] border border-[var(--mn-border)] py-10 px-4 text-center text-xs text-[var(--mn-text-muted)] font-bold">
                  {publicT('public_there_are_currently_no_notifications_in_this_category')}
                </div>
              ) : (
                filteredNotifications.map((notification) => {
                  const Icon = typeIcon(notification);
                  const isUnread = !notification.read;
                  return (
                    <button
                      type="button"
                      key={notification.id}
                      onClick={() => {
                        onMarkAsRead(notification.id);
                        onSelectAction?.(notification.actionType, notification.targetId);
                        onClose();
                      }}
                      className={`min-h-0! w-full rounded-r-[4px] rounded-l-xl border border-r-3 border-r-[#142B5F] dark:border-r-[#DFC276] p-2.5 sm:p-3 text-start transition-all cursor-pointer relative overflow-hidden group bg-white dark:bg-[#10264A] shadow-2xs space-y-1.5 ${
                        isUnread
                          ? 'border-[#142B5F]/28 dark:border-[#DFC276]/45'
                          : 'border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5 pb-1.5 border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/20 w-full">
                        <div className="flex items-center gap-1.5 min-w-0 flex-1">
                          <span className="flex h-[22px] w-[22px] sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-md bg-[#142B5F] border border-[#DFC276]/75 text-[#DFC276] shadow-2xs">
                            <Icon className="h-3 w-3 text-[#DFC276]" />
                          </span>
                          <h4 className="min-w-0 flex-1 text-[10.5px] sm:text-[12px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#DFC276] transition-colors break-words whitespace-normal">
                            {notificationTitle(notification.title)}
                          </h4>
                        </div>

                        <span className="shrink-0 inline-flex items-center rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 px-1.5 py-0.5 text-[8.5px] sm:text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] leading-none whitespace-nowrap">
                          {notification.timestamp}
                        </span>
                      </div>

                      <div className="flow-root w-full text-[10px] sm:text-[11.5px] font-semibold leading-[1.75] text-[#334B57] dark:text-[#DCE7F0] text-start pt-0.5">
                        <span>{notification.body}</span>
                        <span className="float-left inline-flex items-center gap-1 rounded-lg bg-[#142B5F] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] border border-transparent dark:border-[#38C6D4]/35 px-2.5 py-1 mr-2 mt-1.5 !text-[9.5px] sm:!text-[10px] !leading-none font-bold text-white shadow-2xs whitespace-nowrap">
                          <span>{publicT('public_view_details')}</span>
                          <ChevronLeft className="h-3 w-3 text-[#DFC276] stroke-[2.5]" />
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
};
