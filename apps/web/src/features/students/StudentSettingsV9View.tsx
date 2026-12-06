import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  Camera,
  CheckCircle2,
  ChevronLeft,
  Download,
  Eye,
  EyeOff,
  FileCheck2,
  Globe,
  KeyRound,
  Laptop,
  Loader2,
  LockKeyhole,
  LogOut,
  Mail,
  MessageSquare,
  Moon,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Settings,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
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

const FALLBACK_TIMEZONES = [
  'Asia/Aden',
  'Asia/Riyadh',
  'Africa/Cairo',
  'Asia/Dubai',
  'Asia/Amman',
  'Asia/Baghdad',
  'Asia/Kuwait',
  'Asia/Qatar',
  'Asia/Bahrain',
  'Asia/Muscat',
  'Africa/Casablanca',
  'Africa/Tunis',
  'Africa/Algiers',
  'Asia/Beirut',
  'Asia/Damascus',
  'Asia/Gaza',
  'Europe/Istanbul',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Asia/Shanghai',
  'Asia/Kuala_Lumpur',
  'America/New_York',
  'America/Toronto',
  'UTC',
];

function getAllIanaTimezones(): string[] {
  try {
    const supported = (Intl as unknown as { supportedValuesOf?: (key: string) => string[] })
      .supportedValuesOf?.('timeZone');
    if (Array.isArray(supported) && supported.length > 0) {
      const merged = new Set<string>([...FALLBACK_TIMEZONES, ...supported]);
      return Array.from(merged);
    }
  } catch {
    // Fallback below
  }
  return FALLBACK_TIMEZONES;
}

const ALLOWED_AVATAR_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_AVATAR_BYTES = 5 * 1024 * 1024;

type AccountSecurityOverview = Awaited<ReturnType<typeof LiveApiClient.getMyAccountSecurity>>;
type DocumentSharingRow = Awaited<ReturnType<typeof LiveApiClient.listMyDocumentSharings>>[number];
type PrivacyRequestRow = Awaited<ReturnType<typeof LiveApiClient.listMyPrivacyRequests>>[number];

export function StudentSettingsV9View({
  dashboard,
  identity,
  snapshots,
  requestedSubPage,
  onClearRequestedSubPage,
  onWorkspaceUpdated,
  onOpenJourneyProfile,
  onOpenMessages,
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
    isEmailVerified?: boolean;
    primaryPhone?: string | null;
    isPhoneVerified?: boolean;
    roles?: string[];
  } | null;
  snapshots: StudentWorkspaceSnapshotDto[];
  requestedSubPage?: SettingsSubPage | null;
  onClearRequestedSubPage?: () => void;
  onWorkspaceUpdated: (updated: StudentWorkspaceDto) => Promise<void> | void;
  onOpenJourneyProfile: () => void;
  onOpenMessages?: () => void;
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
  const [versionConflict, setVersionConflict] = useState(false);

  // Account & Security Overview from live server
  const [securityOverview, setSecurityOverview] = useState<AccountSecurityOverview | null>(null);
  const [securityLoading, setSecurityLoading] = useState(false);
  const [securityLoadError, setSecurityLoadError] = useState<string | null>(null);

  // Page 1 — Account (Controlled State)
  const initialDisplayName = workspace.displayName || identity?.displayName || '';
  const initialPhone =
    securityOverview?.primaryPhone ??
    identity?.primaryPhone ??
    (typeof workspace.metadata?.phoneNumber === 'string' ? workspace.metadata.phoneNumber : '');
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

  // Email change workflow state (Clause 38)
  const [showEmailChange, setShowEmailChange] = useState(false);
  const [newEmailInput, setNewEmailInput] = useState('');
  const [emailChangePassword, setEmailChangePassword] = useState('');
  const [emailConfirmCode, setEmailConfirmCode] = useState('');
  const [emailActionBusy, setEmailActionBusy] = useState(false);
  const [resendingVerify, setResendingVerify] = useState(false);

  // Page 2 — Security (Clause 39)
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [securityActionBusy, setSecurityActionBusy] = useState(false);
  const [unlinkPassword, setUnlinkPassword] = useState('');
  const [mfaEnrollSecret, setMfaEnrollSecret] = useState<{ secret: string; otpauthUrl: string } | null>(null);
  const [mfaPassword, setMfaPassword] = useState('');
  const [mfaCode, setMfaCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);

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
  const [timezoneSearch, setTimezoneSearch] = useState('');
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
  const [sharings, setSharings] = useState<DocumentSharingRow[]>([]);
  const [privacyRequests, setPrivacyRequests] = useState<PrivacyRequestRow[]>([]);
  const [privacyDataLoading, setPrivacyDataLoading] = useState(false);
  const [privacyActionBusy, setPrivacyActionBusy] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteReason, setDeleteReason] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [exportPassword, setExportPassword] = useState('');
  const [deletePolicyAck, setDeletePolicyAck] = useState(false);

  // Clause 43: Re-sync controlled inputs whenever server workspace.version advances
  useEffect(() => {
    setDisplayName(workspace.displayName || identity?.displayName || '');
    setAvatarAssetId(workspace.avatarAssetId ?? null);
    const n = (workspace.notificationMatrix ?? {}) as Record<string, boolean | undefined>;
    setNotifState({
      inApp: n.inApp ?? true,
      email: n.email ?? true,
      push: n.push ?? false,
      messages: n.messages ?? true,
      services: n.services ?? true,
      scholarships: n.scholarships ?? true,
      learning: n.learning ?? true,
      certificates: n.certificates ?? true,
      payments: n.payments ?? true,
      marketing: n.marketing ?? false,
    });
    setPreferredLanguage(workspace.preferredLanguage || 'ar');
    setTimezone(workspace.timezone || 'Asia/Aden');
    setTheme((workspace.theme as 'LIGHT' | 'DARK' | 'SYSTEM') || 'SYSTEM');
    const a11y = (workspace.accessibilityPreferences ?? {}) as Record<string, unknown>;
    setTextScale((a11y.textScale as 'SMALL' | 'DEFAULT' | 'LARGE') || 'DEFAULT');
    setReduceMotion(Boolean(a11y.reduceMotion));
    setHighContrast(Boolean(a11y.highContrast));
    const priv = (workspace.privacyPreferences ?? {}) as Record<string, boolean | undefined>;
    setPrivacyState({
      retainSearchHistory: Boolean(priv.retainSearchHistory),
      allowPersonalization: Boolean(priv.allowPersonalization),
      allowProductAnalytics: Boolean(priv.allowProductAnalytics),
      publicProfileEnabled: false,
    });
  }, [workspace.version]);

  const loadAccountSecurity = useCallback(async () => {
    setSecurityLoading(true);
    setSecurityLoadError(null);
    try {
      const data = await ActiveApi.getMyAccountSecurity();
      setSecurityOverview(data);
      if (data.primaryPhone !== undefined) {
        setPhoneNumber(data.primaryPhone ?? '');
      }
    } catch (err) {
      setSecurityLoadError(
        err instanceof Error ? err.message : 'تعذر تحميل بيانات الهوية والأمان من الخادم.',
      );
    } finally {
      setSecurityLoading(false);
    }
  }, []);

  const loadPrivacyRecords = useCallback(async () => {
    setPrivacyDataLoading(true);
    try {
      const [sharingRows, requestRows] = await Promise.all([
        ActiveApi.listMyDocumentSharings(),
        ActiveApi.listMyPrivacyRequests(),
      ]);
      setSharings(sharingRows);
      setPrivacyRequests(requestRows);
    } catch {
      // Non-fatal
    } finally {
      setPrivacyDataLoading(false);
    }
  }, []);

  useEffect(() => {
    if (subPage === 'MENU' || subPage === 'ACCOUNT' || subPage === 'SECURITY') {
      void loadAccountSecurity();
    }
    if (subPage === 'PRIVACY') {
      void loadPrivacyRecords();
    }
  }, [subPage, loadAccountSecurity, loadPrivacyRecords]);

  useEffect(() => {
    if (requestedSubPage) {
      setSubPage(requestedSubPage);
      setPageError(null);
      setPageSuccess(null);
      setVersionConflict(false);
      onClearRequestedSubPage?.();
    }
  }, [requestedSubPage, onClearRequestedSubPage]);

  useEffect(() => {
    return () => {
      if (blobUrlRef.current) {
        URL.revokeObjectURL(blobUrlRef.current);
        blobUrlRef.current = null;
      }
    };
  }, []);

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
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [avatarAssetId, liveMode]);

  const handleSaveError = (err: unknown, fallback: string) => {
    const msg = err instanceof Error ? err.message : fallback;
    if (msg.includes('VERSION_CONFLICT') || msg.includes('409')) {
      setVersionConflict(true);
      setPageError(
        'تم تعديل الإعدادات من جهاز أو تبويب آخر. اضغط «تحديث أحدث البيانات» لمراجعة التغييرات قبل الحفظ.',
      );
      return;
    }
    setPageError(msg);
  };

  const handleReloadLatestWorkspace = async () => {
    setSaving(true);
    setVersionConflict(false);
    setPageError(null);
    try {
      const latest = await ActiveApi.getMyStudentDashboard();
      await onWorkspaceUpdated(latest.workspace);
      setPageSuccess('تم جلب أحدث إصدار من إعداداتك بنجاح.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر تحديث البيانات.');
    } finally {
      setSaving(false);
    }
  };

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
    setVersionConflict(false);
    setSubPage('MENU');
  };

  /**
   * V7.0 Clause 36.1 Fixed Avatar Upload:
   * - Uses dedicated `purpose: 'AVATAR'` (separated from private student documents!)
   * - Strictly checks `uploadRes.ok` and MIME/size limits
   * - Never creates fake `preview-avatar-*` IDs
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
        purpose: 'AVATAR',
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
          throw new Error(
            `فشل رفع الصورة إلى الخادم (رمز ${uploadRes.status}). تم الإبقاء على صورتك السابقة.`,
          );
        }
      }

      const completed = await ActiveApi.completeMyDocumentUpload(allocation.assetId);
      if (completed.lifecycleState !== 'ACTIVE') {
        throw new Error('لم يكتمل فحص الصورة الشخصية بعد. يرجى المحاولة مجدداً.');
      }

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
    const cleanPhone = phoneNumber.trim();
    if (cleanPhone && !/^\+[1-9]\d{6,14}$/.test(cleanPhone.replace(/[\s()-]/g, ''))) {
      setPageError('يرجى إدخال رقم الهاتف بصيغة دولية صحيحة تبدأ بـ + (مثال: +967770000000).');
      return;
    }
    setSaving(true);
    setPageError(null);
    setPageSuccess(null);
    setVersionConflict(false);
    try {
      const updated = await ActiveApi.patchMyStudentWorkspace({
        expectedVersion: workspace.version,
        displayName: cleanName,
        avatarAssetId: avatarAssetId,
        metadata: {
          ...(workspace.metadata || {}),
          phoneNumber: cleanPhone || null,
        },
      });
      await ActiveApi.updateMyPhone(cleanPhone || null);
      await onWorkspaceUpdated(updated);
      await loadAccountSecurity();
      setPageSuccess('تم حفظ معلومات حسابك ومزامنة اسمك المعتمد مع الخدمات والمراسلات.');
    } catch (err) {
      handleSaveError(err, 'تعذر حفظ معلومات الحساب.');
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    const email = securityOverview?.primaryEmail || identity?.primaryEmail;
    if (!email) return;
    setResendingVerify(true);
    setPageError(null);
    setPageSuccess(null);
    try {
      await LiveApiClient.resendVerification(email);
      setPageSuccess('تم إرسال رابط/رمز تأكيد البريد الإلكتروني إلى بريدك الأساسي.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر إعادة إرسال التأكيد.');
    } finally {
      setResendingVerify(false);
    }
  };

  const handleRequestEmailChange = async () => {
    if (!newEmailInput.trim()) {
      setPageError('يرجى إدخال البريد الإلكتروني الجديد.');
      return;
    }
    setEmailActionBusy(true);
    setPageError(null);
    setPageSuccess(null);
    try {
      const res = await ActiveApi.requestMyEmailChange({
        newEmail: newEmailInput.trim(),
        currentPassword: emailChangePassword || undefined,
      });
      setEmailChangePassword('');
      setNewEmailInput('');
      await loadAccountSecurity();
      setPageSuccess(
        `تم إرسال رمز التأكيد إلى ${res.pendingEmail}. يبقى بريدك الحالي فعالاً حتى إدخال الرمز وتأكيد البريد الجديد.`,
      );
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر إرسال طلب تغيير البريد.');
    } finally {
      setEmailActionBusy(false);
    }
  };

  const handleConfirmEmailChange = async () => {
    if (!/^\d{6}$/.test(emailConfirmCode.trim())) {
      setPageError('يرجى إدخال رمز التأكيد المكون من 6 أرقام.');
      return;
    }
    setEmailActionBusy(true);
    setPageError(null);
    setPageSuccess(null);
    try {
      const res = await ActiveApi.confirmMyEmailChange(emailConfirmCode.trim());
      setEmailConfirmCode('');
      setShowEmailChange(false);
      await loadAccountSecurity();
      setPageSuccess(`تم اعتماد البريد الإلكتروني الجديد ${res.primaryEmail} بنجاح.`);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'رمز التأكيد غير صحيح.');
    } finally {
      setEmailActionBusy(false);
    }
  };

  const handleCancelEmailChange = async () => {
    setEmailActionBusy(true);
    setPageError(null);
    try {
      await ActiveApi.cancelMyEmailChange();
      await loadAccountSecurity();
      setPageSuccess('تم إلغاء طلب تغيير البريد الإلكتروني.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر إلغاء الطلب.');
    } finally {
      setEmailActionBusy(false);
    }
  };

  const handleChangeOrSetPassword = async () => {
    if (newPassword.length < 8) {
      setPageError('يجب أن تتكون كلمة المرور الجديدة من 8 أحرف على الأقل.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPageError('تأكيد كلمة المرور غير مطابق لكلمة المرور الجديدة.');
      return;
    }
    setSecurityActionBusy(true);
    setPageError(null);
    setPageSuccess(null);
    try {
      if (securityOverview?.loginMethods.isGoogleOnly) {
        await ActiveApi.setMyInitialPassword(newPassword);
        setNewPassword('');
        setConfirmNewPassword('');
        await loadAccountSecurity();
        setPageSuccess('تمت إضافة كلمة مرور لحسابك بنجاح.');
      } else {
        if (!currentPassword) {
          setPageError('يرجى إدخال كلمة المرور الحالية لإعادة التحقق.');
          setSecurityActionBusy(false);
          return;
        }
        await ActiveApi.changeMyPassword({ currentPassword, newPassword });
        setCurrentPassword('');
        setNewPassword('');
        setConfirmNewPassword('');
        setPageSuccess('تم تغيير كلمة المرور بنجاح وإنهاء الجلسات الأخرى. يرجى تسجيل الدخول مجدداً.');
        setTimeout(() => onLogout(), 1600);
      }
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر تحديث كلمة المرور.');
    } finally {
      setSecurityActionBusy(false);
    }
  };

  const handleUnlinkGoogle = async () => {
    if (!unlinkPassword) {
      setPageError('يرجى إدخال كلمة المرور الحالية لتأكيد فصل حساب Google.');
      return;
    }
    setSecurityActionBusy(true);
    setPageError(null);
    setPageSuccess(null);
    try {
      await ActiveApi.unlinkMyGoogleLogin(unlinkPassword);
      setUnlinkPassword('');
      await loadAccountSecurity();
      setPageSuccess('تم فصل تسجيل الدخول عبر Google بنجاح.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر فصل حساب Google.');
    } finally {
      setSecurityActionBusy(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    setSecurityActionBusy(true);
    setPageError(null);
    try {
      await ActiveApi.revokeMySession(sessionId);
      await loadAccountSecurity();
      setPageSuccess('تم إنهاء الجلسة المحددة بنجاح.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر إنهاء الجلسة.');
    } finally {
      setSecurityActionBusy(false);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setSecurityActionBusy(true);
    setPageError(null);
    try {
      const res = await ActiveApi.revokeMyOtherSessions();
      await loadAccountSecurity();
      setPageSuccess(
        res.revokedCount > 0
          ? `تم إنهاء ${res.revokedCount} جلسة أخرى بنجاح.`
          : 'لا توجد جلسات نشطة أخرى غير هذا الجهاز.',
      );
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر إنهاء الجلسات الأخرى.');
    } finally {
      setSecurityActionBusy(false);
    }
  };

  const handleBeginMfaEnroll = async () => {
    if (!mfaPassword) {
      setPageError('أدخل كلمة مرورك الحالية لبدء إعداد التحقق بخطوتين.');
      return;
    }
    setSecurityActionBusy(true);
    setPageError(null);
    try {
      const enrolled = await ActiveApi.beginMyMfaEnroll(mfaPassword);
      setMfaEnrollSecret(enrolled);
      setPageSuccess('امسح أو أدخل المفتاح السري في تطبيق المصادقة ثم أدخل الرمز المكون من 6 أرقام.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر بدء تفعيل التحقق بخطوتين.');
    } finally {
      setSecurityActionBusy(false);
    }
  };

  const handleConfirmMfaEnroll = async () => {
    if (!/^\d{6}$/.test(mfaCode.trim())) {
      setPageError('أدخل رمز التحقق المكون من 6 أرقام من تطبيق المصادقة.');
      return;
    }
    setSecurityActionBusy(true);
    setPageError(null);
    try {
      await ActiveApi.confirmMyMfaEnroll(mfaCode.trim());
      setMfaEnrollSecret(null);
      setMfaCode('');
      setMfaPassword('');
      setPageSuccess('تم تفعيل التحقق بخطوتين بنجاح. يلزم إعادة تسجيل الدخول لتطبيق الحماية.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'رمز التحقق غير صحيح.');
    } finally {
      setSecurityActionBusy(false);
    }
  };

  const handleDisableMfa = async () => {
    if (!mfaPassword || !/^\d{6}$/.test(mfaCode.trim())) {
      setPageError('يلزم إدخال كلمة المرور ورمز التحقق المكون من 6 أرقام لإيقاف التحقق بخطوتين.');
      return;
    }
    setSecurityActionBusy(true);
    setPageError(null);
    try {
      await ActiveApi.disableMyMfa({ password: mfaPassword, code: mfaCode.trim() });
      setMfaPassword('');
      setMfaCode('');
      await loadAccountSecurity();
      setPageSuccess('تم إيقاف التحقق بخطوتين بنجاح.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر إيقاف التحقق بخطوتين.');
    } finally {
      setSecurityActionBusy(false);
    }
  };

  const handleRegenerateRecoveryCodes = async () => {
    setSecurityActionBusy(true);
    setPageError(null);
    try {
      const res = await ActiveApi.regenerateMyMfaRecoveryCodes(mfaPassword || undefined);
      setRecoveryCodes(res.codes);
      await loadAccountSecurity();
      setPageSuccess('تم إصدار 8 رموز استرداد جديدة. احفظها الآن فلن تظهر مرة أخرى.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر إصدار رموز الاسترداد.');
    } finally {
      setSecurityActionBusy(false);
    }
  };

  const handleSaveNotifications = async () => {
    setSaving(true);
    setPageError(null);
    setPageSuccess(null);
    setVersionConflict(false);
    try {
      const updated = await ActiveApi.patchMyStudentWorkspace({
        expectedVersion: workspace.version,
        notificationMatrix: notifState,
      });
      await onWorkspaceUpdated(updated);
      setPageSuccess('تم حفظ تفضيلات الإشعارات والتنبيهات بنجاح.');
    } catch (err) {
      handleSaveError(err, 'تعذر حفظ تفضيلات الإشعارات.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAppearance = async (overrideDefaults = false) => {
    setSaving(true);
    setPageError(null);
    setPageSuccess(null);
    setVersionConflict(false);
    const nextLang = overrideDefaults ? 'ar' : preferredLanguage;
    const nextTz = overrideDefaults ? 'Asia/Aden' : timezone;
    const nextTheme = overrideDefaults ? 'SYSTEM' : theme;
    const nextA11y = overrideDefaults
      ? { textScale: 'DEFAULT' as const, reduceMotion: false, highContrast: false }
      : { textScale, reduceMotion, highContrast };
    try {
      const updated = await ActiveApi.patchMyStudentWorkspace({
        expectedVersion: workspace.version,
        preferredLanguage: nextLang,
        timezone: nextTz,
        theme: nextTheme,
        accessibilityPreferences: nextA11y,
      });
      await onWorkspaceUpdated(updated);
      if (typeof document !== 'undefined') {
        document.documentElement.lang = nextLang;
        document.documentElement.dir = nextLang === 'en' ? 'ltr' : 'rtl';
      }
      window.dispatchEvent(
        new CustomEvent('manaratak-student-preferences', {
          detail: { theme: updated.theme, preferredLanguage: nextLang },
        }),
      );
      setPageSuccess(
        overrideDefaults
          ? 'تمت استعادة تفضيلات العرض الافتراضية فقط دون المساس ببيانات الحساب أو الموافقات.'
          : 'تم حفظ تفضيلات اللغة والمظهر وإمكانية الوصول.',
      );
    } catch (err) {
      handleSaveError(err, 'تعذر حفظ تفضيلات المظهر.');
    } finally {
      setSaving(false);
    }
  };

  const handleDetectTimezone = () => {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        setTimezone(detected);
        setPageSuccess(`تم اكتشاف المنطقة الزمنية لجهازك: ${detected}`);
      }
    } catch {
      setPageError('تعذر اكتشاف المنطقة الزمنية تلقائياً.');
    }
  };

  const handleSavePrivacy = async () => {
    setSaving(true);
    setPageError(null);
    setPageSuccess(null);
    setVersionConflict(false);
    try {
      await ActiveApi.patchMyStudentPrivacyConsent({
        expectedVersion: workspace.version,
        purpose: 'تحديث موافقات الخصوصية والبيانات من صفحة إعداداتي',
        privacyPreferences: privacyState,
      });
      const refreshed = await ActiveApi.getMyStudentDashboard();
      await onWorkspaceUpdated(refreshed.workspace);
      setPageSuccess('تم توثيق وحفظ اختيارات الخصوصية بنجاح.');
    } catch (err) {
      handleSaveError(err, 'تعذر حفظ تفضيلات الخصوصية.');
    } finally {
      setSaving(false);
    }
  };

  const handleRevokeSharing = async (row: DocumentSharingRow) => {
    setPrivacyActionBusy(true);
    setPageError(null);
    try {
      await ActiveApi.revokeMyDocumentSharing(row.id, row.shareKind);
      await loadPrivacyRecords();
      setPageSuccess(`تم سحب مشاركة المستند «${row.documentTitle}» بنجاح.`);
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر سحب المشاركة.');
    } finally {
      setPrivacyActionBusy(false);
    }
  };

  const handleRequestDataExport = async () => {
    if (securityOverview?.loginMethods.hasPassword && !exportPassword.trim()) {
      setPageError('يرجى إدخال كلمة المرور الحالية لإعادة التحقق قبل تصدير بياناتك الشخصية.');
      return;
    }
    setPrivacyActionBusy(true);
    setPageError(null);
    try {
      await ActiveApi.requestMyDataExport(exportPassword.trim() || undefined);
      setExportPassword('');
      await loadPrivacyRecords();
      setPageSuccess('تم تجهيز نسخة بياناتك الشخصية الآمنة ويمكنك تنزيلها الآن.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر تجهيز نسخة البيانات.');
    } finally {
      setPrivacyActionBusy(false);
    }
  };

  const handleRequestAccountDeletion = async () => {
    if (!deletePolicyAck) {
      setPageError('يرجى الإقرار بفهم سياسة حذف الحساب والالتزامات القائمة.');
      return;
    }
    setPrivacyActionBusy(true);
    setPageError(null);
    try {
      await ActiveApi.requestMyAccountDeletion({
        policyAcknowledged: true,
        reason: deleteReason.trim() || undefined,
        currentPassword: deletePassword || undefined,
      });
      setDeletePassword('');
      setDeleteReason('');
      setDeletePolicyAck(false);
      setShowDeleteConfirm(false);
      await loadPrivacyRecords();
      setPageSuccess('تم تسجيل طلب حذف الحساب للمراجعة وفق السياسة المعلنة.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر إرسال طلب حذف الحساب.');
    } finally {
      setPrivacyActionBusy(false);
    }
  };

  const handleCancelDeletion = async (requestId: string) => {
    setPrivacyActionBusy(true);
    setPageError(null);
    try {
      await ActiveApi.cancelMyAccountDeletion(requestId);
      await loadPrivacyRecords();
      setPageSuccess('تم إلغاء طلب حذف الحساب.');
    } catch (err) {
      setPageError(err instanceof Error ? err.message : 'تعذر إلغاء الطلب.');
    } finally {
      setPrivacyActionBusy(false);
    }
  };

  const allIanaTimezones = useMemo(() => getAllIanaTimezones(), []);
  const filteredTimezones = useMemo(() => {
    const q = timezoneSearch.trim().toLowerCase();
    const list = q
      ? allIanaTimezones.filter((tz) => tz.toLowerCase().includes(q))
      : allIanaTimezones;
    if (timezone && !list.includes(timezone)) return [timezone, ...list];
    return list.slice(0, 120);
  }, [allIanaTimezones, timezoneSearch, timezone]);

  const effectiveEmail = securityOverview?.primaryEmail || identity?.primaryEmail || '';
  const isEmailVerified = securityOverview?.isEmailVerified ?? identity?.isEmailVerified ?? null;
  const forgotPasswordPath = `/${preferredLanguage === 'en' ? 'en' : 'ar'}/forgot-password`;
  const pendingDeletionRequest = privacyRequests.find(
    (r) => r.requestKind === 'ACCOUNT_DELETION' && r.status === 'PENDING',
  );
  const readyExportRequests = privacyRequests.filter(
    (r) => r.requestKind === 'DATA_EXPORT' && r.status === 'READY',
  );

  const inputClass =
    'w-full rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11.5px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86] dark:focus:border-[#38C6D4]';

  // --- MAIN SETTINGS MENU (Clause 37: 5 Internal Pages + Independent Logout) ---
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
        subtitle: 'الاسم المسجل، الصورة الشخصية، البريد وتغييره ورقم الهاتف',
        icon: User,
      },
      {
        id: 'SECURITY',
        title: 'الأمان وتسجيل الدخول',
        subtitle: 'كلمة المرور، طرق الدخول، الأجهزة والجلسات، والتحقق بخطوتين',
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
        subtitle: 'العربية والإنجليزية، المنطقة الزمنية IANA، المظهر وإمكانية الوصول',
        icon: Globe,
      },
      {
        id: 'PRIVACY',
        title: 'الخصوصية والبيانات',
        subtitle: 'الموافقات، مشاركة المستندات، تصدير البيانات وطلب حذف الحساب',
        icon: ShieldCheck,
      },
    ];

    return (
      <div className="mn-student-settings-v9 mt-0 space-y-3 font-['Cairo',sans-serif]">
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
                <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                  <p dir="ltr" className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] truncate">
                    {effectiveEmail || 'البريد الإلكتروني غير متاح'}
                  </p>
                  {isEmailVerified !== null && (
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[9px] font-bold ${
                        isEmailVerified
                          ? 'bg-[#0E7C86]/12 text-[#0E7C86] dark:text-[#38C6D4]'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200'
                      }`}
                    >
                      {isEmailVerified ? 'بريد مؤكد' : 'غير مؤكد'}
                    </span>
                  )}
                </div>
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

        <nav
          aria-label="قائمة إعداداتي"
          className="rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/26 bg-white dark:bg-[#10264A] divide-y divide-[#142B5F]/8 dark:divide-[#7EAEE5]/18 overflow-hidden shadow-2xs"
        >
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
                  setVersionConflict(false);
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
        <div
          role="alert"
          className="rounded-xl border border-rose-300/70 bg-rose-50/90 dark:bg-rose-950/40 px-3 py-2 text-[11px] font-bold text-rose-800 dark:text-rose-200 flex flex-wrap items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{pageError}</span>
          </span>
          {versionConflict && (
            <button
              type="button"
              onClick={() => void handleReloadLatestWorkspace()}
              className="inline-flex items-center gap-1 rounded-lg bg-[#142B5F] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              <span>تحديث أحدث البيانات</span>
            </button>
          )}
        </div>
      )}

      {pageSuccess && (
        <div
          role="status"
          className="rounded-xl border border-[#0E7C86]/35 bg-[#0E7C86]/10 px-3 py-2 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] flex items-center gap-2"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{pageSuccess}</span>
        </div>
      )}

      {/* PAGE 1: ACCOUNT (حسابي — Clause 38) */}
      {subPage === 'ACCOUNT' && (
        <div className="space-y-3">
          <SummarySectionCard title="بيانات الهوية والحساب" icon={User}>
            <div className="space-y-3.5">
              {/* Avatar Uploader separated from private documents (Clause 36.1) */}
              <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="h-14 w-14 rounded-full border-2 border-[#0E7C86]/45 bg-[#142B5F] flex items-center justify-center overflow-hidden">
                    {avatarPreviewUrl ? (
                      <img src={avatarPreviewUrl} alt="الصورة الشخصية" className="h-full w-full object-cover" />
                    ) : (
                      <User className="h-6 w-6 text-[#DFC276]" aria-hidden="true" />
                    )}
                  </div>
                  <div>
                    <p className="text-[11.5px] font-bold text-[#142B5F] dark:text-white">الصورة الشخصية</p>
                    <p className="text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                      JPG · PNG · WebP حتى 5 ميجابايت — مخصصة للصورة الشخصية ومنفصلة عن مستنداتك الخاصة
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
                    {uploadingAvatar ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Camera className="h-3.5 w-3.5" />}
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
                    مصدر الهوية المركزي للطلبات والمراسلات دون تعديل رجعي للشهادات الصادرة.
                  </span>
                </label>

                <label className="block">
                  <span className="flex items-center justify-between text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                    <span>رقم الهاتف للتواصل (اختياري)</span>
                    <span className="text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                      {securityOverview?.isPhoneVerified ? 'موثق' : 'غير موثق — للتواصل فقط'}
                    </span>
                  </span>
                  <input
                    type="tel"
                    dir="ltr"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="+967770000000"
                    className={inputClass}
                  />
                  <span className="mt-1 block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                    بصيغة دولية (+رمز الدولة). لا يُستخدم كوسيلة دخول أو استرداد.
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

          {/* Email Identity & Verified Email Change Flow (Clause 38) */}
          <SummarySectionCard title="البريد الإلكتروني وتأكيده" icon={Mail}>
            <div className="space-y-3 text-[11px]">
              <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p dir="ltr" className="font-bold text-[#142B5F] dark:text-white">
                    {effectiveEmail || 'غير متوفر'}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[#5C707C] dark:text-[#9BB4C7]">
                    الحالة: {isEmailVerified ? 'مؤكد ومتحقق منه' : 'غير مؤكد بعد'} — تغيير البريد يحافظ على معرف حسابك وطلباتك ومحادثتك.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {isEmailVerified === false && (
                    <button
                      type="button"
                      disabled={resendingVerify}
                      onClick={() => void handleResendVerification()}
                      className="mn-workspace-btn-sm rounded-lg border border-[#0E7C86]/40 bg-white dark:bg-[#10264A] px-2.5 text-[10px] font-bold text-[#0E7C86] cursor-pointer"
                    >
                      {resendingVerify ? 'جارٍ الإرسال...' : 'إعادة إرسال التأكيد'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowEmailChange((v) => !v)}
                    className="mn-workspace-btn-sm rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-3 text-[10px] font-bold text-white cursor-pointer"
                  >
                    {showEmailChange ? 'إخفاء' : 'تغيير البريد الإلكتروني'}
                  </button>
                </div>
              </div>

              {securityOverview?.pendingEmailChange && (
                <div className="rounded-xl border border-[#DFC276]/55 bg-[#FCFAF3] dark:bg-[#0B1529] p-3 space-y-2">
                  <p className="font-bold text-[#142B5F] dark:text-[#DFC276]">
                    طلب تغيير بريد قيد التأكيد إلى: <span dir="ltr">{securityOverview.pendingEmailChange.newEmail}</span>
                  </p>
                  <p className="text-[10px] text-[#5C707C] dark:text-[#9BB4C7]">
                    يبقى بريدك الحالي فعالاً حتى إدخال رمز التأكيد المرسل للبريد الجديد.
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={6}
                      value={emailConfirmCode}
                      onChange={(e) => setEmailConfirmCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="رمز التأكيد (6 أرقام)"
                      className={`${inputClass} max-w-[180px]`}
                    />
                    <button
                      type="button"
                      disabled={emailActionBusy}
                      onClick={() => void handleConfirmEmailChange()}
                      className="mn-workspace-btn-sm rounded-lg bg-[#142B5F] px-3 text-[10.5px] font-bold text-white cursor-pointer"
                    >
                      تأكيد البريد الجديد
                    </button>
                    <button
                      type="button"
                      disabled={emailActionBusy}
                      onClick={() => void handleCancelEmailChange()}
                      className="mn-workspace-btn-sm rounded-lg border border-rose-300 px-2.5 text-[10px] font-bold text-rose-700 cursor-pointer"
                    >
                      إلغاء الطلب
                    </button>
                  </div>
                </div>
              )}

              {showEmailChange && !securityOverview?.pendingEmailChange && (
                <div className="rounded-xl border border-[#142B5F]/15 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-2.5">
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <label className="block">
                      <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white mb-1">
                        البريد الإلكتروني الجديد
                      </span>
                      <input
                        type="email"
                        dir="ltr"
                        value={newEmailInput}
                        onChange={(e) => setNewEmailInput(e.target.value)}
                        placeholder="new-email@example.com"
                        className={inputClass}
                      />
                    </label>
                    {securityOverview?.loginMethods.hasPassword && (
                      <label className="block">
                        <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white mb-1">
                          كلمة المرور الحالية (لإعادة التحقق)
                        </span>
                        <input
                          type="password"
                          value={emailChangePassword}
                          onChange={(e) => setEmailChangePassword(e.target.value)}
                          className={inputClass}
                        />
                      </label>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={emailActionBusy}
                    onClick={() => void handleRequestEmailChange()}
                    className="mn-workspace-btn-sm rounded-lg bg-[#142B5F] hover:bg-[#0E7C86] px-3.5 text-[10.5px] font-bold text-white cursor-pointer"
                  >
                    {emailActionBusy ? 'جارٍ الإرسال...' : 'إرسال رمز تأكيد للبريد الجديد'}
                  </button>
                </div>
              )}
            </div>
          </SummarySectionCard>
        </div>
      )}

      {/* PAGE 2: SECURITY & LOGIN (الأمان وتسجيل الدخول — Clause 39) */}
      {subPage === 'SECURITY' && (
        <div className="space-y-3">
          {securityLoading && (
            <div className="rounded-xl border border-[#142B5F]/12 bg-white dark:bg-[#10264A] p-3 text-[11px] font-semibold text-[#5C707C] flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[#0E7C86]" />
              <span>جارٍ تحميل حالة الأمان والأجهزة...</span>
            </div>
          )}
          {securityLoadError && (
            <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 text-[11px] font-bold text-amber-900 dark:text-amber-200 flex items-center justify-between gap-2">
              <span>{securityLoadError}</span>
              <button type="button" onClick={() => void loadAccountSecurity()} className="underline cursor-pointer">
                إعادة المحاولة
              </button>
            </div>
          )}

          {/* Password Change / Set Password for Google-only */}
          <SummarySectionCard
            title={securityOverview?.loginMethods.isGoogleOnly ? 'إنشاء كلمة مرور للحساب' : 'تغيير كلمة المرور'}
            icon={KeyRound}
          >
            <div className="space-y-2.5 text-[11px]">
              {securityOverview?.loginMethods.isGoogleOnly && (
                <p className="rounded-lg bg-[#FCFAF3] border border-[#DFC276]/45 px-3 py-2 text-[10.5px] font-semibold text-[#142B5F]">
                  حسابك مرتبط حالياً بتسجيل الدخول عبر Google فقط دون كلمة مرور محلية. يمكنك تعيين كلمة مرور هنا عند الرغبة.
                </p>
              )}
              <div className="grid gap-2.5 sm:grid-cols-2">
                {!securityOverview?.loginMethods.isGoogleOnly && (
                  <label className="block sm:col-span-2">
                    <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white mb-1">
                      كلمة المرور الحالية
                    </span>
                    <input
                      type={showPasswords ? 'text' : 'password'}
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className={inputClass}
                    />
                  </label>
                )}
                <label className="block">
                  <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white mb-1">
                    كلمة المرور الجديدة (8 أحرف فأكثر)
                  </span>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className={inputClass}
                  />
                </label>
                <label className="block">
                  <span className="block text-[10.5px] font-bold text-[#142B5F] dark:text-white mb-1">
                    تأكيد كلمة المرور الجديدة
                  </span>
                  <input
                    type={showPasswords ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className={inputClass}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setShowPasswords((v) => !v)}
                    className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#0E7C86] cursor-pointer"
                  >
                    {showPasswords ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{showPasswords ? 'إخفاء الأحرف' : 'إظهار الأحرف'}</span>
                  </button>
                  <Link to={forgotPasswordPath} className="text-[10.5px] font-bold text-[#5C707C] hover:text-[#142B5F] underline">
                    نسيت كلمة المرور؟
                  </Link>
                </div>
                <button
                  type="button"
                  disabled={securityActionBusy}
                  onClick={() => void handleChangeOrSetPassword()}
                  className="mn-workspace-btn-sm rounded-xl bg-[#142B5F] hover:bg-[#0E7C86] px-4 text-[10.5px] font-bold text-white cursor-pointer disabled:opacity-50"
                >
                  {securityOverview?.loginMethods.isGoogleOnly ? 'تعيين كلمة المرور' : 'تحديث كلمة المرور'}
                </button>
              </div>
            </div>
          </SummarySectionCard>

          {/* Connected Login Methods */}
          <SummarySectionCard title="طرق تسجيل الدخول المرتبطة" icon={LockKeyhole}>
            <div className="space-y-2 text-[11px]">
              <div className="rounded-xl border border-[#142B5F]/12 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2.5 flex items-center justify-between">
                <div>
                  <p className="font-bold text-[#142B5F] dark:text-white">البريد الإلكتروني وكلمة المرور</p>
                  <p dir="ltr" className="text-[10px] text-[#5C707C]">{effectiveEmail || '—'}</p>
                </div>
                <span className="rounded-full bg-[#0E7C86]/15 px-2.5 py-0.5 text-[10px] font-bold text-[#0E7C86]">
                  {securityOverview?.loginMethods.hasPassword ? 'مفعّل' : 'غير مُعد'}
                </span>
              </div>

              <div className="rounded-xl border border-[#142B5F]/12 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2.5 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-bold text-[#142B5F] dark:text-white">حساب Google</p>
                    <p className="text-[10px] text-[#5C707C]">
                      {securityOverview?.loginMethods.hasGoogle
                        ? securityOverview.loginMethods.canUnlinkGoogle
                          ? 'مرتبط — يمكنك فصله بعد تأكيد كلمة المرور.'
                          : 'مرتبط — الوسيلة الوحيدة للدخول (أنشئ كلمة مرور قبل فصله).'
                        : 'غير مرتبط حالياً.'}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#142B5F]/10 px-2.5 py-0.5 text-[10px] font-bold text-[#142B5F] dark:text-white">
                    {securityOverview?.loginMethods.hasGoogle ? 'مرتبط' : 'غير مرتبط'}
                  </span>
                </div>
                {securityOverview?.loginMethods.canUnlinkGoogle && (
                  <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#142B5F]/10">
                    <input
                      type="password"
                      value={unlinkPassword}
                      onChange={(e) => setUnlinkPassword(e.target.value)}
                      placeholder="كلمة المرور لتأكيد فصل Google"
                      className={`${inputClass} max-w-[230px]`}
                    />
                    <button
                      type="button"
                      disabled={securityActionBusy}
                      onClick={() => void handleUnlinkGoogle()}
                      className="mn-workspace-btn-sm rounded-lg border border-rose-300 px-3 text-[10px] font-bold text-rose-700 cursor-pointer"
                    >
                      فصل Google
                    </button>
                  </div>
                )}
              </div>
            </div>
          </SummarySectionCard>

          {/* Active Sessions & Devices */}
          <SummarySectionCard title="الأجهزة والجلسات النشطة" icon={Laptop}>
            <div className="space-y-2.5 text-[11px]">
              {(securityOverview?.sessions ?? []).length === 0 ? (
                <p className="text-[10.5px] text-[#5C707C]">لا تتوفر تفاصيل جلسات نشطة حالياً.</p>
              ) : (
                <div className="space-y-2">
                  {(securityOverview?.sessions ?? []).map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl border border-[#142B5F]/12 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Smartphone className="h-4 w-4 text-[#0E7C86] shrink-0" />
                        <div className="min-w-0">
                          <p className="font-bold text-[#142B5F] dark:text-white truncate">
                            {s.deviceLabel} {s.isCurrent ? '(الجهاز الحالي)' : ''}
                          </p>
                          <p className="text-[9.5px] text-[#5C707C]">
                            آخر نشاط: {s.lastSeenAt ? new Date(s.lastSeenAt).toLocaleString('ar') : '—'}
                          </p>
                        </div>
                      </div>
                      {!s.isCurrent && (
                        <button
                          type="button"
                          disabled={securityActionBusy}
                          onClick={() => void handleRevokeSession(s.id)}
                          className="rounded-lg border border-rose-300 px-2.5 py-1 text-[10px] font-bold text-rose-700 cursor-pointer"
                        >
                          إنهاء الجلسة
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="button"
                  disabled={securityActionBusy}
                  onClick={() => void handleRevokeOtherSessions()}
                  className="mn-workspace-btn-sm rounded-lg border border-[#142B5F]/20 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
                >
                  إنهاء جميع الجلسات الأخرى
                </button>
                <button
                  type="button"
                  onClick={onLogout}
                  className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-rose-700 cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>إنهاء الجلسة الحالية وتسجيل الخروج</span>
                </button>
              </div>
            </div>
          </SummarySectionCard>

          {/* Two-Factor Authentication (MFA) & Recovery Codes */}
          <SummarySectionCard title="التحقق بخطوتين (MFA) ورموز الاسترداد" icon={ShieldCheck}>
            <div className="space-y-2.5 text-[11px]">
              <div className="flex items-center justify-between rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2">
                <span className="font-bold text-[#142B5F] dark:text-white">حالة التحقق بخطوتين</span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    securityOverview?.mfa.enabled
                      ? 'bg-[#0E7C86]/15 text-[#0E7C86]'
                      : 'bg-slate-200/80 text-[#5C707C]'
                  }`}
                >
                  {securityOverview?.mfa.enabled ? 'مفعّل' : 'غير مفعّل'}
                </span>
              </div>

              {securityOverview?.loginMethods.isGoogleOnly && !securityOverview.mfa.enabled ? (
                <p className="text-[10.5px] text-[#5C707C]">
                  يلزم تعيين كلمة مرور محلية أعلاه أولاً قبل تفعيل التحقق بخطوتين (TOTP).
                </p>
              ) : !securityOverview?.mfa.enabled ? (
                <div className="space-y-2">
                  {!mfaEnrollSecret ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="password"
                        value={mfaPassword}
                        onChange={(e) => setMfaPassword(e.target.value)}
                        placeholder="كلمة المرور الحالية لبدء التفعيل"
                        className={`${inputClass} max-w-[230px]`}
                      />
                      <button
                        type="button"
                        disabled={securityActionBusy}
                        onClick={() => void handleBeginMfaEnroll()}
                        className="mn-workspace-btn-sm rounded-lg bg-[#0E7C86] px-3 text-[10.5px] font-bold text-white cursor-pointer"
                      >
                        تفعيل التحقق بخطوتين
                      </button>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-[#DFC276]/55 bg-[#FCFAF3] dark:bg-[#0B1529] p-3 space-y-2">
                      <p className="font-bold text-[#142B5F] dark:text-[#DFC276]">
                        أضف المفتاح السري التالي إلى تطبيق المصادقة (Google Authenticator / Authy):
                      </p>
                      <code dir="ltr" className="block rounded-lg bg-white dark:bg-[#10264A] px-2.5 py-1.5 text-[11px] font-mono select-all border border-[#142B5F]/15">
                        {mfaEnrollSecret.secret}
                      </code>
                      <div className="flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          dir="ltr"
                          maxLength={6}
                          value={mfaCode}
                          onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          placeholder="رمز التطبيق (6 أرقام)"
                          className={`${inputClass} max-w-[180px]`}
                        />
                        <button
                          type="button"
                          disabled={securityActionBusy}
                          onClick={() => void handleConfirmMfaEnroll()}
                          className="mn-workspace-btn-sm rounded-lg bg-[#142B5F] px-3 text-[10.5px] font-bold text-white cursor-pointer"
                        >
                          تأكيد التفعيل
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-[10.5px] text-[#5C707C]">
                    رموز الاسترداد المتبقية: <strong>{securityOverview.mfa.recoveryCodesRemaining}</strong>
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      type="password"
                      value={mfaPassword}
                      onChange={(e) => setMfaPassword(e.target.value)}
                      placeholder="كلمة المرور الحالية"
                      className={inputClass}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={6}
                      value={mfaCode}
                      onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      placeholder="رمز التطبيق (6 أرقام للإيقاف)"
                      className={inputClass}
                    />
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={securityActionBusy}
                      onClick={() => void handleRegenerateRecoveryCodes()}
                      className="mn-workspace-btn-sm rounded-lg bg-[#0E7C86] px-3 text-[10.5px] font-bold text-white cursor-pointer"
                    >
                      إصدار رموز استرداد جديدة
                    </button>
                    <button
                      type="button"
                      disabled={securityActionBusy}
                      onClick={() => void handleDisableMfa()}
                      className="mn-workspace-btn-sm rounded-lg border border-rose-300 px-3 text-[10.5px] font-bold text-rose-700 cursor-pointer"
                    >
                      إيقاف التحقق بخطوتين
                    </button>
                  </div>
                  {recoveryCodes && (
                    <div className="rounded-xl border border-[#DFC276]/55 bg-[#FCFAF3] p-3 space-y-1.5">
                      <p className="font-bold text-[#142B5F]">احفظ رموز الاسترداد هذه فوراً في مكان آمن:</p>
                      <div dir="ltr" className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 font-mono text-[11px]">
                        {recoveryCodes.map((c) => (
                          <span key={c} className="rounded bg-white px-2 py-1 text-center border border-[#142B5F]/15">
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </SummarySectionCard>

          {/* Security Alerts Log */}
          {(securityOverview?.securityAlerts ?? []).length > 0 && (
            <SummarySectionCard title="أحدث إشعارات الأمان" icon={ShieldAlert}>
              <div className="space-y-1.5 text-[10.5px]">
                {(securityOverview?.securityAlerts ?? []).slice(0, 5).map((alert) => (
                  <div key={alert.id} className="rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2">
                    <p className="font-bold text-[#142B5F] dark:text-white">{alert.title}</p>
                    <p className="text-[#5C707C] dark:text-[#9BB4C7]">{alert.message}</p>
                  </div>
                ))}
              </div>
            </SummarySectionCard>
          )}
        </div>
      )}

      {/* PAGE 3: NOTIFICATIONS (الإشعارات والتنبيهات — Clause 40) */}
      {subPage === 'NOTIFICATIONS' && (
        <SummarySectionCard title="قنوات وأنواع التنبيهات" icon={Bell}>
          <div className="space-y-3">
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
                { key: 'messages' as const, label: 'تنبيهات مراسلاتي', desc: 'إشعار مجمع واحد للرسائل الجديدة' },
                { key: 'services' as const, label: 'طلبات خدماتي والتسليم', desc: 'استلام الطلب وعروض الأسعار والمخرجات' },
                { key: 'scholarships' as const, label: 'المنح ومواعيدها القريبة', desc: 'تذكير المنح المحفوظة والمتابعة' },
                { key: 'learning' as const, label: 'دوراتي وتعلمي', desc: 'تذكيرات الدورات المسجلة' },
                { key: 'certificates' as const, label: 'شهادات منارتك', desc: 'إشعار فوري عند إصدار شهادة رسمية' },
                { key: 'payments' as const, label: 'الفواتير والدفعات', desc: 'إصدار الفاتورة وتأكيد التحصيل' },
                { key: 'marketing' as const, label: 'أخبار وعروض منارتك (اشتراك صريح)', desc: 'اختياري ومستقل — إيقافه لا يؤثر على حسابك' },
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

            <p className="text-[10px] text-[#5C707C] dark:text-[#9BB4C7]">
              ملاحظة: إيقاف التنبيهات الاختيارية لا يمسح المحادثة أو الفواتير أو إشعارات الأمان وسجل العمليات.
            </p>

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

      {/* PAGE 4: LANGUAGE & APPEARANCE (اللغة والمظهر — Clause 41) */}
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

              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-[#142B5F] dark:text-white">
                    المنطقة الزمنية (IANA)
                  </span>
                  <button
                    type="button"
                    onClick={handleDetectTimezone}
                    className="text-[10px] font-bold text-[#0E7C86] hover:underline cursor-pointer"
                  >
                    اكتشاف منطقة جهازي
                  </button>
                </div>
                <div className="relative">
                  <Search className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#5C707C]" />
                  <input
                    type="search"
                    value={timezoneSearch}
                    onChange={(e) => setTimezoneSearch(e.target.value)}
                    placeholder="ابحث عن منطقة زمنية (مثل Riyadh, London, Cairo)..."
                    className={`${inputClass} pr-8`}
                  />
                </div>
                <select
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className={inputClass}
                  aria-label="اختيار المنطقة الزمنية"
                >
                  {filteredTimezones.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
                <p className="text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                  تغيير المنطقة الزمنية يعدّل طريقة العرض فقط؛ الموعد الرسمي للجهة المانحة محفوظ بتوقيتها الأصلي.
                </p>
              </div>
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
                  onChange={(e) => setTextScale(e.target.value as 'SMALL' | 'DEFAULT' | 'LARGE')}
                  className={inputClass}
                >
                  <option value="SMALL">مضغوط</option>
                  <option value="DEFAULT">افتراضي متوازن</option>
                  <option value="LARGE">كبير مريح للقراءة</option>
                </select>
              </label>

              <label className="flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 cursor-pointer">
                <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-white">تقليل الحركة</span>
                <input
                  type="checkbox"
                  checked={reduceMotion}
                  onChange={(e) => setReduceMotion(e.target.checked)}
                  className="h-4 w-4 accent-[#0E7C86]"
                />
              </label>

              <label className="flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 cursor-pointer">
                <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-white">تباين عالٍ</span>
                <input
                  type="checkbox"
                  checked={highContrast}
                  onChange={(e) => setHighContrast(e.target.checked)}
                  className="h-4 w-4 accent-[#0E7C86]"
                />
              </label>
            </div>

            <div className="pt-2 border-t border-[#142B5F]/10 flex flex-wrap items-center justify-between gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveAppearance(true)}
                className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-xl border border-[#142B5F]/20 px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>استعادة افتراضيات العرض فقط</span>
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveAppearance(false)}
                className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-xl bg-[#142B5F] hover:bg-[#0E7C86] px-4 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>حفظ اللغة والمظهر</span>
              </button>
            </div>
          </div>
        </SummarySectionCard>
      )}

      {/* PAGE 5: PRIVACY & DATA (الخصوصية والبيانات — Clause 42) */}
      {subPage === 'PRIVACY' && (
        <div className="space-y-3">
          <SummarySectionCard title="موافقات الخصوصية والبيانات" icon={Shield}>
            <div className="space-y-2.5">
              {[
                {
                  key: 'retainSearchHistory' as const,
                  label: 'الاحتفاظ بسجل البحث الشخصي داخل الحساب',
                  desc: 'إيقافه يمنع حفظ عبارات البحث ولا يؤثر على طلباتك الأساسية.',
                },
                {
                  key: 'allowPersonalization' as const,
                  label: 'السماح بتخصيص توصيات المنح والفرص الاختيارية',
                  desc: 'يُفصل عن استخدام ملفك الأكاديمي عند طلب المطابقة الصريح.',
                },
                {
                  key: 'allowProductAnalytics' as const,
                  label: 'تحليلات تحسين جودة المنصة (اختياري)',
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

          {/* Document Sharing Management (Clause 42) */}
          <SummarySectionCard title="إدارة مشاركة المستندات" icon={FileCheck2}>
            <div className="space-y-2 text-[11px]">
              {privacyDataLoading ? (
                <p className="text-[#5C707C]">جارٍ تحميل سجل المشاركات...</p>
              ) : sharings.length === 0 ? (
                <p className="text-[10.5px] text-[#5C707C]">
                  لا توجد مستندات مشاركة حالياً مع أي طلب خدمة أو تقديم أكاديمي.
                </p>
              ) : (
                sharings.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-xl border border-[#142B5F]/12 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-[#142B5F] dark:text-white truncate">
                        {row.documentTitle} (الإصدار {row.documentVersion})
                      </p>
                      <p className="text-[9.5px] text-[#5C707C]">
                        {row.targetLabel} • {row.authorizedAudience} • {row.purpose}
                      </p>
                    </div>
                    {row.active ? (
                      <button
                        type="button"
                        disabled={privacyActionBusy}
                        onClick={() => void handleRevokeSharing(row)}
                        className="rounded-lg border border-rose-300 px-2.5 py-1 text-[10px] font-bold text-rose-700 cursor-pointer"
                      >
                        سحب المشاركة
                      </button>
                    ) : (
                      <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[9.5px] font-bold text-[#5C707C]">
                        تم السحب
                      </span>
                    )}
                  </div>
                ))
              )}
            </div>
          </SummarySectionCard>

          {/* Personal Data Export (Clause 42) */}
          <SummarySectionCard title="طلب نسخة من بياناتي الشخصية" icon={Download}>
            <div className="space-y-2.5 text-[11px]">
              <p className="text-[10.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                تصدير آمن لبياناتك الشخصية وحسابك وطلباتك ورسائلك العامة فقط (مستثنى منها أسرار المصادقة والملاحظات الإدارية الداخلية).
              </p>
              {securityOverview?.loginMethods.hasPassword && (
                <input
                  type="password"
                  value={exportPassword}
                  onChange={(e) => setExportPassword(e.target.value)}
                  placeholder="كلمة المرور الحالية لإعادة التحقق"
                  aria-label="كلمة المرور الحالية لإعادة التحقق قبل تصدير البيانات"
                  className="w-full sm:max-w-xs h-9 rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 text-[11px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                />
              )}
              <button
                type="button"
                disabled={privacyActionBusy}
                onClick={() => void handleRequestDataExport()}
                className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#142B5F] px-3.5 text-[10.5px] font-bold text-white cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>إنشاء نسخة بيانات جديدة</span>
              </button>
              {readyExportRequests.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {readyExportRequests.slice(0, 3).map((exp) => (
                    <div
                      key={exp.id}
                      className="flex items-center justify-between rounded-lg bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-1.5 text-[10.5px]"
                    >
                      <span>
                        نسخة جاهزة — {exp.createdAt ? new Date(exp.createdAt).toLocaleDateString('ar') : ''}
                      </span>
                      <button
                        type="button"
                        onClick={() => void ActiveApi.downloadMyDataExport(exp.id)}
                        className="font-bold text-[#0E7C86] hover:underline cursor-pointer"
                      >
                        تنزيل JSON
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </SummarySectionCard>

          {/* Account Deletion Request (Clause 42) */}
          <SummarySectionCard title="طلب حذف الحساب" icon={Trash2}>
            <div className="space-y-2.5 text-[11px]">
              {pendingDeletionRequest ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-2">
                  <p className="font-bold text-amber-900 dark:text-amber-200">
                    لديك طلب حذف حساب قيد المراجعة (حالة: {pendingDeletionRequest.status})
                  </p>
                  <p className="text-[10px] text-amber-800 dark:text-amber-300">
                    يُراجع الطلب مع الطلبات النشطة والفواتير والشهادات وفق السياسة المعلنة قبل التنفيذ النهائي.
                  </p>
                  <button
                    type="button"
                    disabled={privacyActionBusy}
                    onClick={() => void handleCancelDeletion(pendingDeletionRequest.id)}
                    className="mn-workspace-btn-sm rounded-lg bg-[#142B5F] px-3 text-[10.5px] font-bold text-white cursor-pointer"
                  >
                    إلغاء طلب الحذف
                  </button>
                </div>
              ) : !showDeleteConfirm ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[10.5px] text-[#5C707C]">
                    تقديم طلب حذف خاضع لمراجعة السياسة والالتزامات القائمة (لا يعني مسحاً فورياً غير مدروس).
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="mn-workspace-btn-sm rounded-lg border border-rose-300 px-3 text-[10.5px] font-bold text-rose-700 cursor-pointer"
                  >
                    تقديم طلب حذف الحساب
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-rose-300/70 bg-rose-50/60 dark:bg-rose-950/30 p-3 space-y-2.5">
                  <p className="text-[10.5px] font-semibold text-rose-900 dark:text-rose-200">
                    سيُراجع حسابك لمعالجة الخدمات النشطة والفواتير والشهادات التي قد يلزم الاحتفاظ بسجلها لأسباب قانونية أو توثيقية، وتُلغى جميع الجلسات عند التنفيذ النهائي.
                  </p>
                  <input
                    type="text"
                    value={deleteReason}
                    onChange={(e) => setDeleteReason(e.target.value)}
                    placeholder="سبب الطلب (اختياري)"
                    className={inputClass}
                  />
                  {securityOverview?.loginMethods.hasPassword && (
                    <input
                      type="password"
                      value={deletePassword}
                      onChange={(e) => setDeletePassword(e.target.value)}
                      placeholder="كلمة المرور الحالية لتأكيد الهوية"
                      className={inputClass}
                    />
                  )}
                  <label className="flex items-start gap-2 text-[10.5px] font-bold text-rose-900 dark:text-rose-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={deletePolicyAck}
                      onChange={(e) => setDeletePolicyAck(e.target.checked)}
                      className="mt-0.5 h-4 w-4 accent-rose-600"
                    />
                    <span>أقر بفهم نتائج حذف الحساب والبيانات التي قد يلزم الاحتفاظ بها وفق السياسة.</span>
                  </label>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={privacyActionBusy || !deletePolicyAck}
                      onClick={() => void handleRequestAccountDeletion()}
                      className="mn-workspace-btn-sm rounded-lg bg-rose-600 px-3.5 text-[10.5px] font-bold text-white cursor-pointer disabled:opacity-50"
                    >
                      تأكيد إرسال طلب الحذف
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowDeleteConfirm(false)}
                      className="mn-workspace-btn-sm rounded-lg border border-[#142B5F]/20 px-3 text-[10.5px] font-bold text-[#142B5F] cursor-pointer"
                    >
                      تراجع
                    </button>
                  </div>
                </div>
              )}
            </div>
          </SummarySectionCard>

          {/* Official Policy Links + Unified Chat Inquiry (Clause 42) */}
          <div className="rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] p-3 flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex flex-wrap items-center gap-3 font-bold text-[#0E7C86]">
              <Link to="/ar/privacy" className="hover:underline">سياسة الخصوصية</Link>
              <Link to="/ar/terms" className="hover:underline">شروط الاستخدام</Link>
            </div>
            {onOpenMessages && (
              <button
                type="button"
                onClick={onOpenMessages}
                className="inline-flex items-center gap-1 font-bold text-[#142B5F] dark:text-white hover:text-[#0E7C86] cursor-pointer"
              >
                <MessageSquare className="h-3.5 w-3.5 text-[#0E7C86]" />
                <span>استفسار عبر مراسلاتي</span>
              </button>
            )}
          </div>

          {/* Optional Collapsible Preferences Backup (Clause 43: does NOT restore revoked consents) */}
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
                <p className="text-[10px] text-[#5C707C]">
                  الاستعادة تطبق على تفضيلات العرض فقط ولا تعيد موافقات خصوصية مسحوبة ولا تغير الهوية أو الطلبات.
                </p>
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
