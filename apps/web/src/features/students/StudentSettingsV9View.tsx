import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Eye,
  Globe,
  KeyRound,
  Loader2,
  LockKeyhole,
  LogOut,
  Mail,
  Moon,
  RotateCcw,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Sun,
  Trash2,
  User,
} from 'lucide-react';
import {
  ApiClient as LiveApiClient,
  type StudentDashboardSummaryDto,
  type StudentWorkspaceDto,
  type StudentWorkspaceSnapshotDto,
} from '../../api/client';
import { isLiveStudentAccountEnabled } from '../../config/studentAccountMode';
import {
  getBrowserNotificationState,
  requestBrowserNotifications,
  type BrowserNotificationState,
} from '../public-template/guestEngagementStore';
import { PreviewStudentApiClient } from './studentWorkspacePreviewApi';
import { SummarySectionCard } from './StudentExpandedSections';

const ActiveApi = isLiveStudentAccountEnabled() ? LiveApiClient : PreviewStudentApiClient;

export type SettingsSubPage =
  | 'MENU'
  | 'ACCOUNT'
  | 'SECURITY'
  | 'NOTIFICATIONS'
  | 'APPEARANCE'
  | 'PRIVACY';

const COMMON_TIMEZONES = [
  'Asia/Aden',
  'Asia/Riyadh',
  'Africa/Cairo',
  'Asia/Dubai',
  'Asia/Amman',
  'Asia/Baghdad',
  'Europe/Istanbul',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Shanghai',
  'America/New_York',
  'UTC',
];

const ALLOWED_AVATAR_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

export function StudentSettingsV9View({
  dashboard,
  identity,
  snapshots,
  requestedSubPage,
  onClearRequestedSubPage,
  onWorkspaceUpdated,
  onOpenJourneyProfile,
  onSnapshot,
  onRestoreSnapshot,
  onResetLayout,
  onClearSearch,
  onLogout,
  onDirtyChange,
}: {
  dashboard: StudentDashboardSummaryDto;
  identity: {
    principalId: string;
    displayName: string;
    primaryEmail?: string;
    roles?: string[];
  } | null;
  snapshots: StudentWorkspaceSnapshotDto[];
  requestedSubPage?: SettingsSubPage | null;
  onClearRequestedSubPage?: () => void;
  onWorkspaceUpdated: (updated: StudentWorkspaceDto) => Promise<void> | void;
  onOpenJourneyProfile: () => void;
  onSnapshot: () => void;
  onRestoreSnapshot: (snapshotId: string) => void;
  onResetLayout: () => void;
  onClearSearch: () => void;
  onLogout: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}) {
  const workspace = dashboard.workspace;
  const liveMode = isLiveStudentAccountEnabled();

  const [subPage, setSubPage] = useState<SettingsSubPage>(requestedSubPage || 'MENU');
  const [saving, setSaving] = useState(false);
  const [pageError, setPageError] = useState<string | null>(null);
  const [pageSuccess, setPageSuccess] = useState<string | null>(null);

  // Page 1 — Account (Controlled State)
  const initialDisplayName = workspace.displayName || identity?.displayName || '';
  const initialPhone =
    typeof workspace.metadata?.phoneNumber === 'string' ? workspace.metadata.phoneNumber : '';
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [phoneNumber, setPhoneNumber] = useState(initialPhone);
  const [avatarAssetId, setAvatarAssetId] = useState<string | null>(
    workspace.avatarAssetId ?? null,
  );
  const [avatarPreviewUrl, setAvatarPreviewUrl] = useState<string | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const blobUrlRef = useRef<string | null>(null);
  const avatarInputRef = useRef<HTMLInputElement | null>(null);

  // Page 3 — Notifications (Controlled State)
  const rawNotif = (workspace.notificationMatrix ?? {}) as Record<string, boolean | undefined>;
  const [notifState, setNotifState] = useState({
    inApp: rawNotif.inApp ?? true,
    email: rawNotif.email ?? true,
    push: rawNotif.push ?? false,
    messages: rawNotif.messages ?? true,
    services: rawNotif.services ?? true,
    scholarships: rawNotif.scholarships ?? true,
    learning: rawNotif.learning ?? true,
    certificates: rawNotif.certificates ?? true,
    payments: rawNotif.payments ?? true,
    marketing: rawNotif.marketing ?? false,
  });
  const [browserPerm, setBrowserPerm] = useState<BrowserNotificationState>(() =>
    getBrowserNotificationState(),
  );

  // Page 4 — Language & Appearance (Controlled State)
  const rawA11y = (workspace.accessibilityPreferences ?? {}) as Record<string, unknown>;
  const [preferredLanguage, setPreferredLanguage] = useState(workspace.preferredLanguage || 'ar');
  const [timezone, setTimezone] = useState(workspace.timezone || 'Asia/Aden');
  const [theme, setTheme] = useState<'LIGHT' | 'DARK' | 'SYSTEM'>(
    (workspace.theme as 'LIGHT' | 'DARK' | 'SYSTEM') || 'SYSTEM',
  );
  const [textScale, setTextScale] = useState<'SMALL' | 'DEFAULT' | 'LARGE'>(
    (rawA11y.textScale as 'SMALL' | 'DEFAULT' | 'LARGE') || 'DEFAULT',
  );
  const [reduceMotion, setReduceMotion] = useState(Boolean(rawA11y.reduceMotion));
  const [highContrast, setHighContrast] = useState(Boolean(rawA11y.highContrast));

  // Page 5 — Privacy & Data (Controlled State)
  const rawPrivacy = (workspace.privacyPreferences ?? {}) as Record<string, boolean | undefined>;
  const [privacyState, setPrivacyState] = useState({
    retainSearchHistory: Boolean(rawPrivacy.retainSearchHistory),
    allowPersonalization: Boolean(rawPrivacy.allowPersonalization),
    allowProductAnalytics: Boolean(rawPrivacy.allowProductAnalytics),
    publicProfileEnabled: false,
  });
  const [confirmClearSearch, setConfirmClearSearch] = useState(false);
  const [showBackups, setShowBackups] = useState(false);

  // Sync requested subpage from deep links (e.g. from Messages Info Drawer)
  useEffect(() => {
    if (requestedSubPage) {
      setSubPage(requestedSubPage);
      setPageError(null);
      setPageSuccess(null);
      onClearRequestedSubPage?.();
    }
  }, [requestedSubPage, onClearRequestedSubPage]);

  // Revoke any local object URL cleanly on unmount
  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

  // Load real signed preview URL for saved avatarAssetId
  useEffect(() => {
    let active = true;
    if (!avatarAssetId || !liveMode || avatarAssetId.startsWith('preview-avatar-')) {
      return;
    }
    LiveApiClient.getMyStudentAssetDeliveryGrant(avatarAssetId)
      .then((grant) => {
        if (active && grant?.url && !blobUrlRef.current) {
          setAvatarPreviewUrl(grant.url);
        }
      })
      .catch(() => {
        // Keep initials/default icon gracefully
      });
    return () => {
      active = false;
    };
  }, [avatarAssetId, liveMode]);

  const isCurrentSubpageDirty = useMemo(() => {
    if (subPage === 'ACCOUNT') {
      return (
        displayName.trim() !== initialDisplayName.trim() ||
        phoneNumber.trim() !== initialPhone.trim() ||
        avatarAssetId !== (workspace.avatarAssetId ?? null)
      );
    }
    if (subPage === 'NOTIFICATIONS') {
      return (
        notifState.inApp !== (rawNotif.inApp ?? true) ||
        notifState.email !== (rawNotif.email ?? true) ||
        notifState.push !== (rawNotif.push ?? false) ||
        notifState.messages !== (rawNotif.messages ?? true) ||
        notifState.services !== (rawNotif.services ?? true) ||
        notifState.scholarships !== (rawNotif.scholarships ?? true) ||
        notifState.learning !== (rawNotif.learning ?? true) ||
        notifState.certificates !== (rawNotif.certificates ?? true) ||
        notifState.payments !== (rawNotif.payments ?? true) ||
        notifState.marketing !== (rawNotif.marketing ?? false)
      );
    }
    if (subPage === 'APPEARANCE') {
      return (
        preferredLanguage !== (workspace.preferredLanguage || 'ar') ||
        timezone !== (workspace.timezone || 'Asia/Aden') ||
        theme !== ((workspace.theme as 'LIGHT' | 'DARK' | 'SYSTEM') || 'SYSTEM') ||
        textScale !== ((rawA11y.textScale as 'SMALL' | 'DEFAULT' | 'LARGE') || 'DEFAULT') ||
        reduceMotion !== Boolean(rawA11y.reduceMotion) ||
        highContrast !== Boolean(rawA11y.highContrast)
      );
    }
    if (subPage === 'PRIVACY') {
      return (
        privacyState.retainSearchHistory !== Boolean(rawPrivacy.retainSearchHistory) ||
        privacyState.allowPersonalization !== Boolean(rawPrivacy.allowPersonalization) ||
        privacyState.allowProductAnalytics !== Boolean(rawPrivacy.allowProductAnalytics)
      );
    }
    return false;
  }, [
    subPage,
    displayName,
    initialDisplayName,
    phoneNumber,
    initialPhone,
    avatarAssetId,
    workspace.avatarAssetId,
    workspace.preferredLanguage,
    workspace.timezone,
    workspace.theme,
    notifState,
    rawNotif,
    preferredLanguage,
    timezone,
    theme,
    textScale,
    reduceMotion,
    highContrast,
    rawA11y,
    privacyState,
    rawPrivacy,
  ]);

  useEffect(() => {
    onDirtyChange?.(isCurrentSubpageDirty);
  }, [isCurrentSubpageDirty, onDirtyChange]);

  const navigateBackToMenu = () => {
    if (
      isCurrentSubpageDirty &&
      typeof window !== 'undefined' &&
      !window.confirm('لديك تعديلات غير محفوظة في هذه الصفحة. هل تريد الرجوع دون حفظ؟')
    ) {
      return;
    }
    setPageError(null);
    setPageSuccess(null);
    setSubPage('MENU');
  };

  /**
   * V7.0 Section 36.1 Fixed Avatar Upload:
   * - Validates MIME (JPEG/PNG/WEBP) & size (<= 5MB)
   * - Checks `uploadRes.ok` strictly!
   * - NEVER fabricates `preview-avatar-*` IDs in live mode!
   * - Keeps previous avatar on error & revokes object URLs cleanly!
   */
  const handleAvatarFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setAvatarError(null);
    if (!ALLOWED_AVATAR_MIMES.has(file.type)) {
      setAvatarError('الصيغ المدعومة للصورة الشخصية هي JPG أو PNG أو WebP فقط.');
      return;
    }
    if (file.size <= 0 || file.size > MAX_AVATAR_BYTES) {
      setAvatarError('الحد الأقصى لحجم الصورة الشخصية هو 5 ميجابايت.');
      return;
    }

    const previousAssetId = avatarAssetId;
    const previousPreview = avatarPreviewUrl;
    setUploadingAvatar(true);

    try {
      const allocation = await ActiveApi.requestMyDocumentUpload({
        originalFilename: file.name,
        mimeType: file.type,
        byteSize: file.size,
        consent: true,
      });

      if (allocation.uploadGrant?.uploadUrl) {
        const uploadRes = await fetch(allocation.uploadGrant.uploadUrl, {
          method: allocation.uploadGrant.method || 'PUT',
          headers: {
            ...(allocation.uploadGrant.headers || {}),
            'Content-Type': file.type,
          },
          body: file,
        });
        if (!uploadRes.ok) {
          throw new Error(`فشل رفع الصورة إلى الخادم (رمز ${uploadRes.status}). تم الإبقاء على صورتك السابقة.`);
        }
      }

      const completed = await ActiveApi.completeMyDocumentUpload(allocation.assetId);
      if (completed.lifecycleState !== 'ACTIVE') {
        throw new Error('لم يكتمل فحص الصورة الشخصية بعد. يرجى المحاولة مجدداً.');
      }

      // Swap local blob preview safely and revoke previous object URL
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
      }
      const nextBlobUrl = URL.createObjectURL(file);
      blobUrlRef.current = nextBlobUrl;
      setAvatarPreviewUrl(nextBlobUrl);
      setAvatarAssetId(completed.assetId);
    } catch (err) {
      setAvatarAssetId(previousAssetId);
      setAvatarPreviewUrl(previousPreview);
      setAvatarError(
        err instanceof Error
          ? err.message
          : 'تعذر رفع الصورة الشخصية. تم الإبقاء على صورتك السابقة.',
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveAccount = async () => {
    const cleanName = displayName.trim();
    if (!cleanName) {
      setPageError('يرجى إدخال اسم العرض المسجل.');
      return;
    }
    setSaving(true);
    setPageError(null);
    setPageSuccess(null);
    try {
      const updated = await ActiveApi.updateMyStudentWorkspace({
        expectedVersion: workspace.version,
        displayName: cleanName,
        avatarAssetId: avatarAssetId,
        metadata: {
          ...(workspace.metadata || {}),
          phoneNumber: phoneNumber.trim() || null,
        },
      });
      await onWorkspaceUpdated(updated);
      setPageSuccess('تم حفظ معلومات حسابك بنجاح ومزامنتها مع الإدارة والخدمات.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر حفظ معلومات الحساب.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveNotifications = async () => {
    setSaving(true);
    setPageError(null);
    setPageSuccess(null);
    try {
      const updated = await ActiveApi.updateMyStudentWorkspace({
        expectedVersion: workspace.version,
        notificationMatrix: notifState,
      });
      await onWorkspaceUpdated(updated);
      setPageSuccess('تم حفظ تفضيلات الإشعارات والتنبيهات بنجاح.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر حفظ تفضيلات الإشعارات.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAppearance = async () => {
    setSaving(true);
    setPageError(null);
    setPageSuccess(null);
    try {
      const updated = await ActiveApi.updateMyStudentWorkspace({
        expectedVersion: workspace.version,
        preferredLanguage,
        timezone,
        theme,
        accessibilityPreferences: {
          textScale,
          reduceMotion,
          highContrast,
        },
      });
      await onWorkspaceUpdated(updated);
      window.dispatchEvent(
        new CustomEvent('manaratak-student-preferences', { detail: { theme: updated.theme } }),
      );
      setPageSuccess('تم حفظ تفضيلات اللغة والمظهر وإمكانية الوصول.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر حفظ تفضيلات المظهر.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePrivacy = async () => {
    setSaving(true);
    setPageError(null);
    setPageSuccess(null);
    try {
      await ActiveApi.updateMyStudentPrivacyConsent({
        expectedVersion: workspace.version,
        purpose: 'تحديث موافقات الخصوصية والبيانات من صفحة إعداداتي',
        privacyPreferences: privacyState,
      });
      const refreshed = await ActiveApi.getMyStudentDashboard();
      await onWorkspaceUpdated(refreshed.workspace);
      setPageSuccess('تم توثيق وحفظ اختيارات الخصوصية بنجاح.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر حفظ تفضيلات الخصوصية.');
    } finally {
      setSaving(false);
    }
  };

  const timezoneChoices = useMemo(() => {
    const list = [...COMMON_TIMEZONES];
    if (timezone && !list.includes(timezone)) list.unshift(timezone);
    return list;
  }, [timezone]);

  const inputClass =
    'w-full rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11.5px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86] dark:focus:border-[#38C6D4]';

  // --- MAIN SETTINGS MENU (V7.0 Section 37: 5 Internal Pages + Independent Logout) ---
  if (subPage === 'MENU') {
    const menuItems: Array<{
      id: Exclude<SettingsSubPage, 'MENU'>;
      title: string;
      subtitle: string;
      icon: typeof User;
    }> = [
      {
        id: 'ACCOUNT',
        title: 'حسابي',
        subtitle: 'الاسم المسجل، الصورة الشخصية، البريد ووسيلة التواصل',
        icon: User,
      },
      {
        id: 'SECURITY',
        title: 'الأمان وتسجيل الدخول',
        subtitle: 'كلمة المرور، طرق الدخول المرتبطة، وأمان الجلسات',
        icon: KeyRound,
      },
      {
        id: 'NOTIFICATIONS',
        title: 'الإشعارات والتنبيهات',
        subtitle: 'أنواع التنبيهات، إشعارات الرسائل المجمعة وقنوات الاستقبال',
        icon: Bell,
      },
      {
        id: 'APPEARANCE',
        title: 'اللغة والمظهر',
        subtitle: 'العربية والإنجليزية، المنطقة الزمنية، الوضع الداكن وإمكانية الوصول',
        icon: Globe,
      },
      {
        id: 'PRIVACY',
        title: 'الخصوصية والبيانات',
        subtitle: 'التحكم في الموافقات وسجل البحث ونسخ التفضيلات',
        icon: ShieldCheck,
      },
    ];

    return (
      <div className="mn-student-settings-v9 mt-0 space-y-3 font-['Cairo',sans-serif]">
        {/* Clean Identity Summary Header (No academic cards or stats here) */}
        <section className="rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/26 bg-white dark:bg-[#10264A] p-3.5 shadow-2xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="h-12 w-12 shrink-0 rounded-full border-2 border-[#0E7C86]/40 bg-[#142B5F] flex items-center justify-center overflow-hidden text-white">
                {avatarPreviewUrl ? (
                  <img
                    src={avatarPreviewUrl}
                    alt={initialDisplayName || 'الصورة الشخصية'}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <User className="h-5 w-5 text-[#DFC276]" aria-hidden="true" />
                )}
              </div>
              <div className="min-w-0">
                <h2 className="text-[13px] sm:text-[14px] font-bold text-[#142B5F] dark:text-white truncate">
                  {initialDisplayName || 'حساب الطالب'}
                </h2>
                <p dir="ltr" className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] truncate">
                  {identity?.primaryEmail || 'البريد الإلكتروني غير متاح'}
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setSubPage('ACCOUNT')}
              className="mn-workspace-btn-sm shrink-0 rounded-xl bg-[#0E7C86] hover:bg-[#142B5F] px-3 text-[10.5px] font-bold text-white cursor-pointer transition-colors"
            >
              تعديل الحساب
            </button>
          </div>
        </section>

        {/* 5 Internal Settings Pages List */}
        <nav aria-label="قائمة إعداداتي" className="rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/26 bg-white dark:bg-[#10264A] divide-y divide-[#142B5F]/8 dark:divide-[#7EAEE5]/18 overflow-hidden shadow-2xs">
          {menuItems.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                data-settings-item={item.id}
                onClick={() => {
                  setPageError(null);
                  setPageSuccess(null);
                  setSubPage(item.id);
                }}
                className="w-full px-3.5 py-3 flex items-center justify-between gap-3 text-right hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-[#0E7C86] text-white shadow-2xs">
                    <Icon className="h-4 w-4 text-white" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[12px] sm:text-[13px] font-bold text-[#142B5F] dark:text-white leading-snug">
                      {item.title}
                    </h3>
                    <p className="mt-0.5 text-[10px] sm:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-snug">
                      {item.subtitle}
                    </p>
                  </div>
                </div>
                <ChevronLeft className="h-4 w-4 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
              </button>
            );
          })}
        </nav>

        {/* Helpful pointer to Academic Profile inside رحلتي الدراسية (NOT duplicated here!) */}
        <div className="rounded-xl border border-[#DFC276]/40 bg-[#FCFAF3] dark:bg-[#0B1529]/80 px-3.5 py-2.5 flex items-center justify-between gap-2">
          <span className="text-[10.5px] font-semibold text-[#142B5F] dark:text-[#DCE7F0]">
            هل تبحث عن مؤهلاتك الأكاديمية والمعدل والوجهات المفضلة؟ نُقل «ملفي الأكاديمي» إلى «رحلتي الدراسية».
          </span>
          <button
            type="button"
            onClick={onOpenJourneyProfile}
            className="shrink-0 text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
          >
            فتح رحلتي
          </button>
        </div>

        {/* Independent Sign Out Action at the Bottom */}
        <div className="pt-1">
          <button
            type="button"
            onClick={onLogout}
            className="w-full min-h-[42px] rounded-2xl border border-rose-300/70 dark:border-rose-500/35 bg-white dark:bg-[#10264A] hover:bg-rose-50 dark:hover:bg-rose-950/30 px-4 py-2.5 flex items-center justify-center gap-2 text-[12px] font-bold text-rose-700 dark:text-rose-300 cursor-pointer transition-colors"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>تسجيل الخروج من الحساب</span>
          </button>
        </div>
      </div>
    );
  }

  // --- SUBPAGE WRAPPER HEADER ---
  const subPageTitles: Record<Exclude<SettingsSubPage, 'MENU'>, string> = {
    ACCOUNT: 'حسابي — المعلومات الشخصية والتواصل',
    SECURITY: 'الأمان وتسجيل الدخول',
    NOTIFICATIONS: 'الإشعارات والتنبيهات',
    APPEARANCE: 'اللغة والمظهر وإمكانية الوصول',
    PRIVACY: 'الخصوصية والبيانات',
  };

  return (
    <div className="mn-student-settings-subpage mt-0 space-y-3 font-['Cairo',sans-serif]">
      <div className="rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/26 bg-white dark:bg-[#10264A] px-3 py-2.5 flex items-center justify-between gap-2 shadow-2xs">
        <button
          type="button"
          onClick={navigateBackToMenu}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#F6F8FA] hover:bg-[#142B5F] dark:bg-[#0B1529] px-2.5 py-1.5 text-[11px] font-bold text-[#142B5F] hover:text-white dark:text-white cursor-pointer transition-colors"
        >
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          <span>العودة لإعداداتي</span>
        </button>
        <h2 className="text-[12px] sm:text-[13px] font-bold text-[#142B5F] dark:text-white truncate">
          {subPageTitles[subPage]}
        </h2>
      </div>

      {pageError && (
        <div role="alert" className="rounded-xl border border-rose-300/70 bg-rose-50/90 dark:bg-rose-950/40 px-3 py-2 text-[11px] font-bold text-rose-800 dark:text-rose-200 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 shrink-0" />
          <span>{pageError}</span>
        </div>
      )}

      {pageSuccess && (
        <div role="status" className="rounded-xl border border-[#0E7C86]/35 bg-[#0E7C86]/10 px-3 py-2 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{pageSuccess}</span>
        </div>
      )}

      {/* PAGE 1: ACCOUNT (حسابي) */}
      {subPage === 'ACCOUNT' && (
        <SummarySectionCard title="بيانات الهوية والحساب" icon={User}>
          <div className="space-y-3.5">
            {/* Fixed Avatar Uploader (Section 36.1) */}
            <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="h-14 w-14 rounded-full border-2 border-[#0E7C86]/45 bg-[#142B5F] flex items-center justify-center overflow-hidden">
                  {avatarPreviewUrl ? (
                    <img
                      src={avatarPreviewUrl}
                      alt="الصورة الشخصية"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <User className="h-6 w-6 text-[#DFC276]" aria-hidden="true" />
                  )}
                </div>
                <div>
                  <p className="text-[11.5px] font-bold text-[#142B5F] dark:text-white">
                    الصورة الشخصية
                  </p>
                  <p className="text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                    JPG · PNG · WebP حتى 5 ميجابايت — منفصلة عن مكتبة مستنداتك
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleAvatarFileSelected}
                />
                <button
                  type="button"
                  disabled={uploadingAvatar}
                  onClick={() => avatarInputRef.current?.click()}
                  className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-3 text-[10.5px] font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {uploadingAvatar ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Camera className="h-3.5 w-3.5" />
                  )}
                  <span>{uploadingAvatar ? 'جارٍ الرفع والفحص...' : 'تغيير الصورة'}</span>
                </button>
                {avatarAssetId && (
                  <button
                    type="button"
                    disabled={uploadingAvatar}
                    onClick={() => {
                      if (blobUrlRef.current) {
                        URL.revokeObjectURL(blobUrlRef.current);
                        blobUrlRef.current = null;
                      }
                      setAvatarAssetId(null);
                      setAvatarPreviewUrl(null);
                    }}
                    className="mn-workspace-btn-sm rounded-lg border border-[#142B5F]/20 bg-white dark:bg-[#10264A] px-2.5 text-[10.5px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
                  >
                    إزالة
                  </button>
                )}
              </div>
            </div>

            {avatarError && (
              <div role="alert" className="rounded-lg border border-rose-300/70 bg-rose-50/80 dark:bg-rose-950/30 px-3 py-2 text-[10.5px] font-bold text-rose-800 dark:text-rose-200">
                {avatarError}
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  الاسم المسجل في منارتك
                </span>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  className={inputClass}
                />
                <span className="mt-1 block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                  يظهر هذا الاسم لفريق منارتك في طلبات الخدمات والمراسلات دون الحاجة لإعادة إدخاله.
                </span>
              </label>

              <label className="block">
                <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  البريد الإلكتروني الأساسي
                </span>
                <div className="relative">
                  <input
                    type="email"
                    dir="ltr"
                    readOnly
                    value={identity?.primaryEmail || ''}
                    className={`${inputClass} opacity-80 cursor-not-allowed`}
                  />
                  <Mail className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#0E7C86]" />
                </div>
                <span className="mt-1 block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                  مرتبط بهوية الدخول الأساسية ولا يتغير عند تعديل الاسم.
                </span>
              </label>

              <label className="block sm:col-span-2">
                <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  رقم الهاتف / واتساب للتواصل عند طلب الخدمات (اختياري)
                </span>
                <input
                  type="tel"
                  dir="ltr"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  placeholder="+967 ..."
                  className={inputClass}
                />
                <span className="mt-1 block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                  اختياري للتواصل التشغيلي فقط ولا يُستخدم لتسجيل الدخول أو الاسترداد.
                </span>
              </label>
            </div>

            <div className="pt-2 border-t border-[#142B5F]/10 flex justify-end">
              <button
                type="button"
                disabled={saving || uploadingAvatar}
                onClick={() => void handleSaveAccount()}
                className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-xl bg-[#142B5F] hover:bg-[#0E7C86] px-4 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>حفظ بيانات حسابي</span>
              </button>
            </div>
          </div>
        </SummarySectionCard>
      )}

      {/* PAGE 2: SECURITY (الأمان وتسجيل الدخول) */}
      {subPage === 'SECURITY' && (
        <SummarySectionCard title="الأمان وطرق تسجيل الدخول" icon={LockKeyhole}>
          <div className="space-y-3 text-[11px]">
            <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 flex items-center justify-between gap-2">
              <div>
                <h4 className="font-bold text-[#142B5F] dark:text-white">كلمة المرور واسترداد الحساب</h4>
                <p className="mt-0.5 text-[10px] text-[#5C707C] dark:text-[#9BB4C7]">
                  تغيير أو إعادة تعيين كلمة المرور يتم عبر المسار الأمني المعتمد والمشفّر.
                </p>
              </div>
              <Link
                to="/ar/auth/forgot-password"
                className="mn-workspace-btn-sm shrink-0 inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-3 text-[10.5px] font-bold text-white"
              >
                <KeyRound className="h-3.5 w-3.5" />
                <span>إعادة تعيين كلمة المرور</span>
              </Link>
            </div>

            <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-1">
              <h4 className="font-bold text-[#142B5F] dark:text-white">طريقة الدخول الحالية</h4>
              <p className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                البريد الإلكتروني المعتمد:{' '}
                <strong dir="ltr" className="text-[#142B5F] dark:text-white">
                  {identity?.primaryEmail || 'حساب موثق'}
                </strong>
              </p>
            </div>

            <div className="rounded-xl border border-[#DFC276]/45 bg-[#FCFAF3] dark:bg-[#0B1529] p-3 space-y-1">
              <h4 className="font-bold text-[#142B5F] dark:text-[#DFC276]">
                التحقق بخطوتين وإدارة الأجهزة
              </h4>
              <p className="text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                لإنهاء جلستك الحالية فوراً وتنظيف كافة البيانات المؤقتة من هذا الجهاز، استخدم زر «تسجيل الخروج» أدناه. تفعيل التحقق بخطوتين للطلاب قيد التجهيز المرحلي ولن يُعرض كـ «مفعّل» قبل اكتمال التحقق الخادمي.
              </p>
              <div className="pt-1.5">
                <button
                  type="button"
                  onClick={onLogout}
                  className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-rose-700 dark:text-rose-300 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>إنهاء الجلسة الحالية وتسجيل الخروج</span>
                </button>
              </div>
            </div>
          </div>
        </SummarySectionCard>
      )}

      {/* PAGE 3: NOTIFICATIONS (الإشعارات والتنبيهات) */}
      {subPage === 'NOTIFICATIONS' && (
        <SummarySectionCard title="قنوات وأنواع التنبيهات" icon={Bell}>
          <div className="space-y-3">
            {/* Browser real permission status separate from saved preference */}
            <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-[#142B5F] dark:text-white">
                  حالة إذن تنبيهات المتصفح الحقيقية
                </p>
                <p className="text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                  {browserPerm === 'granted'
                    ? 'مسموح به في هذا المتصفح'
                    : browserPerm === 'denied'
                      ? 'محظور من إعدادات المتصفح'
                      : browserPerm === 'unsupported'
                        ? 'غير مدعوم على هذا المتصفح'
                        : 'لم يُطلب الإذن بعد'}
                </p>
              </div>
              {browserPerm === 'default' && (
                <button
                  type="button"
                  onClick={async () => setBrowserPerm(await requestBrowserNotifications('ar'))}
                  className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] px-3 text-[10.5px] font-bold text-white cursor-pointer"
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span>طلب إذن المتصفح</span>
                </button>
              )}
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {[
                { key: 'inApp' as const, label: 'تنبيهات داخل الحساب', desc: 'إشعارات الأحداث المهمة والرسائل المجمعة' },
                { key: 'email' as const, label: 'تنبيهات البريد الإلكتروني', desc: 'ملخص التحديثات المهمة والفواتير' },
                { key: 'push' as const, label: 'تنبيهات المتصفح (Push)', desc: 'تتطلب موافقة المتصفح أعلاه' },
                { key: 'messages' as const, label: 'تنبيهات مراسلاتي', desc: 'إشعار مجمع عند وصول رسائل جديدة' },
                { key: 'services' as const, label: 'طلبات خدماتي والتسليم', desc: 'استلام الطلب والمخرجات الجاهزة' },
                { key: 'scholarships' as const, label: 'المنح والمواعيد القريبة', desc: 'تذكير المنح المحفوظة والمتابعة' },
                { key: 'learning' as const, label: 'دوراتي وتعلمي', desc: 'تذكيرات الدورات المسجلة' },
                { key: 'certificates' as const, label: 'شهادات منارتك', desc: 'إشعار فوري عند إصدار شهادة رسمية' },
                { key: 'payments' as const, label: 'الفواتير والدفعات', desc: 'إصدار الفاتورة وتأكيد التحصيل' },
                { key: 'marketing' as const, label: 'عروض ونشرات اختيارية', desc: 'إيقافها لا يؤثر على إشعارات طلباتك' },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white">
                      {item.label}
                    </span>
                    <span className="block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                      {item.desc}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={notifState[item.key]}
                    onChange={(e) =>
                      setNotifState((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="h-4 w-4 shrink-0 accent-[#0E7C86]"
                  />
                </label>
              ))}
            </div>

            <div className="pt-2 border-t border-[#142B5F]/10 flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveNotifications()}
                className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-xl bg-[#142B5F] hover:bg-[#0E7C86] px-4 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>حفظ تفضيلات الإشعارات</span>
              </button>
            </div>
          </div>
        </SummarySectionCard>
      )}

      {/* PAGE 4: LANGUAGE & APPEARANCE (اللغة والمظهر) */}
      {subPage === 'APPEARANCE' && (
        <SummarySectionCard title="اللغة والمنطقة الزمنية والمظهر" icon={Globe}>
          <div className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block">
                <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  لغة الواجهة المفضلة
                </span>
                <select
                  value={preferredLanguage}
                  onChange={(e) => setPreferredLanguage(e.target.value)}
                  className={inputClass}
                >
                  <option value="ar">العربية (RTL)</option>
                  <option value="en">English (LTR)</option>
                </select>
              </label>

              <label className="block">
                <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  المنطقة الزمنية للمواعيد
                </span>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className={inputClass}
                >
                  {timezoneChoices.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div>
              <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1.5">
                مظهر المنصة
              </span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: 'LIGHT' as const, label: 'فاتح', icon: Sun },
                  { id: 'DARK' as const, label: 'ليلي', icon: Moon },
                  { id: 'SYSTEM' as const, label: 'تلقائي', icon: Settings },
                ].map((m) => {
                  const Icon = m.icon;
                  const active = theme === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setTheme(m.id)}
                      className={`rounded-xl border py-2 px-2 flex items-center justify-center gap-1.5 text-[11px] font-bold cursor-pointer ${
                        active
                          ? 'border-[#142B5F] bg-[#142B5F] text-white'
                          : 'border-[#142B5F]/15 bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-white'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{m.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              <label className="block">
                <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  حجم النص
                </span>
                <select
                  value={textScale}
                  onChange={(e) =>
                    setTextScale(e.target.value as 'SMALL' | 'DEFAULT' | 'LARGE')
                  }
                  className={inputClass}
                >
                  <option value="SMALL">مضغوط</option>
                  <option value="DEFAULT">افتراضي متوازن</option>
                  <option value="LARGE">كبير مريح للقراءة</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 cursor-pointer">
                <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-white">
                  تقليل الحركة
                </span>
                <input
                  type="checkbox"
                  checked={reduceMotion}
                  onChange={(e) => setReduceMotion(e.target.checked)}
                  className="h-4 w-4 accent-[#0E7C86]"
                />
              </label>

              <label className="flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 cursor-pointer">
                <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-white">
                  تباين عالٍ
                </span>
                <input
                  type="checkbox"
                  checked={highContrast}
                  onChange={(e) => setHighContrast(e.target.checked)}
                  className="h-4 w-4 accent-[#0E7C86]"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-[#142B5F]/10 flex justify-end">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveAppearance()}
                className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-xl bg-[#142B5F] hover:bg-[#0E7C86] px-4 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>حفظ اللغة والمظهر</span>
              </button>
            </div>
          </div>
        </SummarySectionCard>
      )}

      {/* PAGE 5: PRIVACY & DATA (الخصوصية والبيانات) */}
      {subPage === 'PRIVACY' && (
        <div className="space-y-3">
          <SummarySectionCard title="موافقات الخصوصية والبيانات" icon={Shield}>
            <div className="space-y-2.5">
              {[
                {
                  key: 'retainSearchHistory' as const,
                  label: 'الاحتفاظ بسجل البحث داخل الحساب',
                  desc: 'إيقافه يمنع حفظ عبارات البحث ولا يؤثر على طلباتك الأساسية.',
                },
                {
                  key: 'allowPersonalization' as const,
                  label: 'السماح بتخصيص توصيات المنح والفرص',
                  desc: 'يستخدم ملفك الأكاديمي لترتيب المنح المناسبة مع إظهار الأسباب.',
                },
                {
                  key: 'allowProductAnalytics' as const,
                  label: 'المساهمة في تحسين جودة المنصة (تحليلات غير شخصية)',
                  desc: 'خيار طوعي بالكامل ويمكن إيقافه في أي وقت.',
                },
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2.5 cursor-pointer"
                >
                  <div className="min-w-0">
                    <span className="block text-[11px] font-bold text-[#142B5F] dark:text-white">
                      {item.label}
                    </span>
                    <span className="block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                      {item.desc}
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={privacyState[item.key]}
                    onChange={(e) =>
                      setPrivacyState((prev) => ({ ...prev, [item.key]: e.target.checked }))
                    }
                    className="h-4 w-4 shrink-0 accent-[#0E7C86]"
                  />
                </label>
              ))}

              <div className="pt-2 border-t border-[#142B5F]/10 flex flex-wrap items-center justify-between gap-2">
                <div>
                  {!confirmClearSearch ? (
                    <button
                      type="button"
                      onClick={() => setConfirmClearSearch(true)}
                      className="inline-flex items-center gap-1 text-[10.5px] font-bold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>مسح سجل البحث المحفوظ</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-2 text-[10.5px]">
                      <span className="font-bold text-rose-700">تأكيد المسح؟</span>
                      <button
                        type="button"
                        onClick={() => {
                          onClearSearch();
                          setConfirmClearSearch(false);
                        }}
                        className="rounded-lg bg-rose-600 px-2.5 py-1 font-bold text-white cursor-pointer"
                      >
                        نعم، امسح
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmClearSearch(false)}
                        className="font-bold text-[#5C707C] cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSavePrivacy()}
                  className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-xl bg-[#142B5F] hover:bg-[#0E7C86] px-4 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                  <span>حفظ موافقات الخصوصية</span>
                </button>
              </div>
            </div>
          </SummarySectionCard>

          {/* Optional Collapsible Preferences Backup (kept out of primary menu per V7) */}
          <div className="rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] p-3">
            <button
              type="button"
              onClick={() => setShowBackups((v) => !v)}
              className="w-full flex items-center justify-between text-[11px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
            >
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-[#0E7C86]" />
                <span>نسخ تفضيلات العرض وإعادة الضبط ({snapshots.length})</span>
              </span>
              <span className="text-[10px] text-[#0E7C86]">{showBackups ? 'إخفاء' : 'عرض'}</span>
            </button>

            {showBackups && (
              <div className="mt-2.5 pt-2.5 border-t border-[#142B5F]/10 space-y-2">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={onSnapshot}
                    className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] px-3 text-[10.5px] font-bold text-white cursor-pointer"
                  >
                    <Save className="h-3 w-3" />
                    <span>حفظ نسخة تفضيلات</span>
                  </button>
                  <button
                    type="button"
                    onClick={onResetLayout}
                    className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/20 px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    <span>إعادة تخطيط افتراضي</span>
                  </button>
                </div>
                {snapshots.slice(0, 4).map((snap) => (
                  <div
                    key={snap.id}
                    className="flex items-center justify-between rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2.5 py-1.5 text-[10.5px]"
                  >
                    <span className="font-bold text-[#142B5F] dark:text-white truncate">
                      {snap.label || `نسخة #${snap.workspaceVersion}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRestoreSnapshot(snap.id)}
                      className="text-[#0E7C86] font-bold hover:underline cursor-pointer"
                    >
                      استعادة
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
