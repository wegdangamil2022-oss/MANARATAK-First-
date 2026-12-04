import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  MailCheck,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  User,
  UserPlus,
} from 'lucide-react';
import { ApiClient } from '../../../api/client';
import { isLiveStudentAccountEnabled } from '../../../config/studentAccountMode';
import {
  resolveAuthenticatedDestination,
  type AuthDestination,
  type TrustedSessionIdentity,
} from '../../students/authRouting';
import { loginPreviewStudent } from '../../students/studentWorkspacePreviewApi';
import {
  clearStudentWorkspaceCache,
  primeStudentWorkspaceCache,
} from '../../students/StudentWorkspacePage';
import { syncPendingGuestFavorites } from '../guestEngagementStore';

export type PublicAuthMode = 'login' | 'signup' | 'verify' | 'forgot';

interface AuthPageProps {
  initialMode?: PublicAuthMode;
  onBackToWorkspace?: () => void;
  onAuthenticated?: (destination: AuthDestination, identity: TrustedSessionIdentity) => void | Promise<void>;
  onRestrictedAction?: () => void;
}

const MODE_PATHS: Record<PublicAuthMode, string> = {
  login: 'login',
  signup: 'signup',
  verify: 'signup',
  forgot: 'forgot-password',
};

const OAUTH_ERROR_MESSAGES_AR: Record<string, string> = {
  GOOGLE_CANCELLED: 'تم إلغاء تسجيل الدخول عبر جوجل. يمكنك المحاولة مرة أخرى في أي وقت.',
  GOOGLE_NOT_CONFIGURED:
    'تم تفعيل ربط جوجل برمجياً، وبمجرد إضافة GOOGLE_CLIENT_ID وGOOGLE_CLIENT_SECRET في إعدادات الخادم سيعمل الدخول المباشر فوراً.',
  GOOGLE_EMAIL_UNVERIFIED: 'البريد الإلكتروني في حساب جوجل غير مؤكد. يرجى استخدام حساب جوجل موثّق.',
  GOOGLE_STAFF_LOGIN_FORBIDDEN: 'حسابات الإدارة والموظفين تتطلب الدخول بالبريد وكلمة المرور والمصادقة الثنائية.',
  GOOGLE_ACCOUNT_NOT_ACTIVE: 'هذا الحساب غير نشط حالياً. يرجى التواصل مع الدعم الفني.',
  GOOGLE_SUBJECT_MISMATCH: 'تعذر مطابقة هوية جوجل مع هذا البريد الإلكتروني لأسباب أمنية.',
  GOOGLE_STATE_INVALID: 'انتهت جلسة التحقق مع جوجل أو تم مقاطعتها. يرجى المحاولة مجدداً.',
  GOOGLE_TOKEN_INVALID: 'تعذر التحقق من رمز جوجل الأمني. يرجى المحاولة مرة أخرى.',
  GOOGLE_TOKEN_EXCHANGE_FAILED: 'تعذر إكمال الاتصال مع خوادم جوجل حالياً. يرجى المحاولة لاحقاً.',
  GOOGLE_AUTH_FAILED: 'تعذر إكمال التسجيل عبر جوجل حالياً. يرجى المحاولة مرة أخرى.',
};

const WEAK_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '00000000',
  '11111111',
  'password',
  'password1',
  'password123',
  'qwerty123',
  'qwertyuiop',
  'admin123',
  'letmein123',
  'iloveyou',
  'welcome123',
]);

function isWeakClientPassword(pw: string): boolean {
  const lowered = pw.trim().toLowerCase();
  return !lowered || /^(.)\1+$/.test(pw) || WEAK_PASSWORDS.has(lowered);
}

function detectModeFromLocation(): PublicAuthMode {
  if (typeof window === 'undefined') return 'login';
  const path = window.location.pathname;
  if (/forgot-password/i.test(path)) return 'forgot';
  if (/signup|register|verify-email/i.test(path)) return 'signup';
  return 'login';
}

/** Official Google Identity 4-color "G" mark (#4285F4, #34A853, #FBBC05, #EA4335). */
export const OfficialGoogleIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4 shrink-0' }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

export const AuthPage: React.FC<AuthPageProps> = ({
  initialMode,
  onBackToWorkspace,
  onAuthenticated,
}) => {
  const { t: publicT, language } = usePublicTemplateTranslation();
  const liveAuth = isLiveStudentAccountEnabled();

  const normalizeMode = (m?: PublicAuthMode): PublicAuthMode =>
    m === 'verify' ? 'signup' : (m ?? detectModeFromLocation());

  const [mode, setMode] = useState<PublicAuthMode>(() => normalizeMode(initialMode));
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);
  const [mfaCode, setMfaCode] = useState('');
  const [mfaRequired, setMfaRequired] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [codeSentForEmail, setCodeSentForEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [sendingCode, setSendingCode] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [infoMessage, setInfoMessage] = useState('');

  const verificationInputRef = useRef<HTMLInputElement | null>(null);

  const updateUrlForMode = (nextMode: PublicAuthMode, preserveTokenQuery = false) => {
    if (typeof window === 'undefined') return;
    const prefix = language === 'en' ? '/en' : '/ar';
    const token = preserveTokenQuery ? new URLSearchParams(window.location.search).get('token') : null;
    const targetPath = `${prefix}/${MODE_PATHS[nextMode]}${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    if (`${window.location.pathname}${window.location.search}` !== targetPath) {
      window.history.replaceState(window.history.state, '', targetPath);
    }
  };

  const switchMode = (nextMode: PublicAuthMode, options?: { keepInfo?: boolean }) => {
    const normalized = nextMode === 'verify' ? 'signup' : nextMode;
    setMode(normalized);
    setErrorMessage('');
    if (!options?.keepInfo) setInfoMessage('');
    setPassword('');
    setConfirmPassword('');
    setMfaRequired(false);
    setMfaCode('');
    updateUrlForMode(normalized);
  };

  useEffect(() => {
    if (!initialMode) return;
    const normalized = normalizeMode(initialMode);
    setMode(normalized);
    updateUrlForMode(normalized);
  }, [initialMode]);

  useEffect(() => {
    const syncFromUrl = () => {
      if (!initialMode) setMode(detectModeFromLocation());
    };
    window.addEventListener('popstate', syncFromUrl);
    return () => window.removeEventListener('popstate', syncFromUrl);
  }, [initialMode]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  const finishLiveAuthentication = async (serverIdentity?: TrustedSessionIdentity) => {
    const identity = serverIdentity?.principalId
      ? serverIdentity
      : await ApiClient.getCurrentSessionIdentity();
    const destination = resolveAuthenticatedDestination(identity);
    if (destination.kind === 'denied') {
      setErrorMessage('لا توجد مساحة طالب مفعّلة لهذا الحساب. إذا كنت موظفاً، استخدم بوابة دخول الإدارة.');
      return;
    }
    // Clear any stale pre-sync dashboard snapshot before guest favorites are synced to the server.
    clearStudentWorkspaceCache();
    primeStudentWorkspaceCache({ identity });
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('manaratak-student-preferences', {
          detail: {
            displayName: identity.displayName,
            email: identity.primaryEmail,
          },
        }),
      );
    }
    if (onAuthenticated) {
      await onAuthenticated(destination, identity);
    } else {
      try {
        await syncPendingGuestFavorites((payload) => ApiClient.createMyStudentSavedItem(payload));
      } catch {
        // Pending guest entries stay in localStorage for retry
      }
      if (onBackToWorkspace) {
        onBackToWorkspace();
      } else if (typeof window !== 'undefined') {
        const prefix = language === 'en' ? '/en' : '/ar';
        window.history.pushState({}, '', `${prefix}/student`);
        window.dispatchEvent(new PopStateEvent('popstate'));
      }
    }
  };

  // Handle Google OAuth callback status/error query parameters cleanly
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const oauthError = params.get('oauthError');
    if (oauthError) {
      setErrorMessage(
        OAUTH_ERROR_MESSAGES_AR[oauthError] || OAUTH_ERROR_MESSAGES_AR.GOOGLE_AUTH_FAILED,
      );
      params.delete('oauthError');
      const nextSearch = params.toString();
      window.history.replaceState(
        window.history.state,
        '',
        `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}`,
      );
    }
  }, []);

  // Support email verification magic link (?token=...) transparently without an extra tab
  useEffect(() => {
    if (!liveAuth || typeof window === 'undefined') return;
    const tokenParam = new URLSearchParams(window.location.search).get('token');
    if (!tokenParam?.trim() || /reset-password/i.test(window.location.pathname)) return;
    let active = true;
    setSubmitting(true);
    setErrorMessage('');
    void ApiClient.verifyEmail(tokenParam.trim())
      .then(async (result) => {
        if (!active) return;
        if (result.authenticated) {
          await finishLiveAuthentication(result.identity);
          return;
        }
        setInfoMessage('تم تأكيد بريدك الإلكتروني بنجاح! يمكنك الآن تسجيل الدخول إلى حسابك.');
        switchMode('login', { keepInfo: true });
      })
      .catch((err: any) => {
        if (active) {
          setErrorMessage(err?.message || 'رمز أو رابط التحقق غير صالح أو منتهي الصلاحية.');
        }
      })
      .finally(() => {
        if (active) setSubmitting(false);
      });
    return () => {
      active = false;
    };
  }, [liveAuth]);

  const completePreviewStudentAccess = (customName?: string, customEmail?: string) => {
    const resolvedName = (customName ?? fullName).trim() || 'WEGDAN GAMIL';
    const resolvedEmail = (customEmail ?? email).trim() || 'student@manaratak.edu';
    loginPreviewStudent({
      displayName: resolvedName,
      email: resolvedEmail,
    });
    if (onBackToWorkspace) {
      onBackToWorkspace();
    } else if (typeof window !== 'undefined') {
      window.history.pushState({}, '', '/student');
      window.dispatchEvent(new PopStateEvent('popstate'));
    }
  };

  const handleGoogleAuth = async () => {
    if (googleLoading || submitting) return;
    setErrorMessage('');
    setInfoMessage('');
    if (!liveAuth) {
      completePreviewStudentAccess(
        fullName.trim() || 'WEGDAN GAMIL',
        email.trim() || 'student@manaratak.edu',
      );
      return;
    }

    setGoogleLoading(true);
    try {
      const status = await ApiClient.getGoogleAuthStatus();
      if (!status.configured) {
        setInfoMessage(OAUTH_ERROR_MESSAGES_AR.GOOGLE_NOT_CONFIGURED);
        return;
      }
      const startUrl = ApiClient.getGoogleAuthStartUrl(
        language === 'en' ? 'en' : 'ar',
        mode === 'signup' ? 'signup' : 'login',
      );
      window.location.assign(startUrl);
    } catch {
      setErrorMessage(OAUTH_ERROR_MESSAGES_AR.GOOGLE_AUTH_FAILED);
    } finally {
      setGoogleLoading(false);
    }
  };

  const validateSignupFields = (): string | null => {
    const cleanName = fullName.trim();
    const cleanEmail = email.trim();
    if (cleanName.length < 2 || cleanName.length > 120 || /[\u0000-\u001F\u007F<>]/.test(cleanName)) {
      return 'يرجى إدخال الاسم الكامل بشكل صحيح (حرفان على الأقل).';
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return 'يرجى إدخال بريد إلكتروني صحيح.';
    }
    if (password.length < 8) {
      return 'يجب أن لا تقل كلمة المرور عن 8 أحرف.';
    }
    if (password.length > 128) {
      return 'كلمة المرور طويلة جداً (الحد الأقصى 128 حرفاً).';
    }
    if (isWeakClientPassword(password)) {
      return 'كلمة المرور ضعيفة جداً؛ يرجى اختيار كلمة مرور أقوى وتجنب الأرقام أو الأحرف المتكررة.';
    }
    if (password !== confirmPassword) {
      return 'كلمتا المرور غير متطابقتين.';
    }
    return null;
  };

  // Send or resend the 6-digit verification code right inside the Sign-Up form (no page switch!)
  const handleSendOrResendSignupCode = async () => {
    if (sendingCode || submitting || resendCooldown > 0) return;
    setErrorMessage('');
    setInfoMessage('');

    const cleanEmail = email.trim().toLowerCase();
    const alreadyRegisteredThisEmail = codeSentForEmail !== '' && codeSentForEmail === cleanEmail;

    if (!liveAuth) {
      const validationErr = validateSignupFields();
      if (validationErr) {
        setErrorMessage(validationErr);
        return;
      }
      setCodeSentForEmail(cleanEmail);
      setResendCooldown(60);
      setInfoMessage('تم إرسال رمز التحقق (وضع المعاينة). أدخله في مربع الرمز أعلاه.');
      verificationInputRef.current?.focus();
      return;
    }

    if (alreadyRegisteredThisEmail) {
      if (!cleanEmail || !cleanEmail.includes('@')) {
        setErrorMessage('يرجى إدخال البريد الإلكتروني الصحيح لإعادة إرسال الرمز.');
        return;
      }
      setSendingCode(true);
      try {
        await ApiClient.resendVerification(cleanEmail);
        setResendCooldown(30);
        setInfoMessage('تم إرسال رمز تحقق جديد مكوّن من 6 أرقام إلى بريدك الإلكتروني. أدخله في المربع أعلاه.');
        verificationInputRef.current?.focus();
      } catch (err: any) {
        if (err?.status === 429 || err?.code === 'AUTH_RATE_LIMITED') {
          setResendCooldown(30);
          setErrorMessage('يرجى الانتظار نصف دقيقة قبل طلب رمز تحقق جديد.');
        } else {
          setErrorMessage('تعذر إعادة إرسال رمز التحقق حالياً. يرجى المحاولة بعد لحظات.');
        }
      } finally {
        setSendingCode(false);
      }
      return;
    }

    const validationErr = validateSignupFields();
    if (validationErr) {
      setErrorMessage(validationErr);
      return;
    }

    setSendingCode(true);
    try {
      await ApiClient.register(fullName.trim(), cleanEmail, password);
      setCodeSentForEmail(cleanEmail);
      setVerificationCode('');
      setResendCooldown(30);
      setInfoMessage(
        'تم إرسال رمز التحقق المكوّن من 6 أرقام إلى بريدك الإلكتروني. أدخله في مربع الرمز أدناه لإكمال إنشاء الحساب والدخول مباشرة.',
      );
      window.setTimeout(() => verificationInputRef.current?.focus(), 60);
    } catch (err: any) {
      if (err?.status === 429 || err?.code === 'AUTH_RATE_LIMITED') {
        setResendCooldown(60);
        setErrorMessage('تم تجاوز عدد محاولات التسجيل المسموح بها مؤقتاً. يرجى المحاولة بعد قليل.');
      } else if (err?.code === 'PASSWORD_TOO_WEAK') {
        setErrorMessage('كلمة المرور ضعيفة جداً؛ يرجى اختيار كلمة مرور أقوى.');
      } else if (err?.status === 409 || err?.code === 'EMAIL_ALREADY_EXISTS') {
        setErrorMessage('هذا البريد مسجل بالفعل. يمكنك تسجيل الدخول مباشرة.');
      } else {
        setErrorMessage('تعذر إنشاء الحساب وإرسال الرمز. تحقق من البيانات وحاول مجدداً.');
      }
    } finally {
      setSendingCode(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (submitting || sendingCode) return;
    setErrorMessage('');
    setInfoMessage('');

    if (!liveAuth) {
      if (mode === 'signup') {
        const validationErr = validateSignupFields();
        if (validationErr) {
          setErrorMessage(validationErr);
          return;
        }
        if (!verificationCode.trim()) {
          await handleSendOrResendSignupCode();
          return;
        }
      } else {
        if (!email.trim()) {
          setErrorMessage('يرجى إدخال البريد الإلكتروني.');
          return;
        }
        if (!password.trim()) {
          setErrorMessage('يرجى إدخال كلمة المرور.');
          return;
        }
      }
      completePreviewStudentAccess(fullName, email);
      return;
    }

    if (mode === 'forgot') {
      if (!email.trim() || !email.includes('@')) {
        setErrorMessage('يرجى إدخال بريد إلكتروني صحيح.');
        return;
      }
      setSubmitting(true);
      try {
        await ApiClient.requestPasswordReset(email.trim());
        setInfoMessage('إذا كان الحساب مسجلاً لدينا، فستصلك تعليمات استعادة كلمة المرور على بريدك الإلكتروني.');
      } catch {
        setErrorMessage('تعذر إرسال طلب استعادة كلمة المرور حالياً.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (mode === 'signup') {
      const cleanEmail = email.trim().toLowerCase();
      const cleanCode = verificationCode.replace(/\D/g, '');

      // If no 6-digit code entered yet, send the verification code right inline without switching pages
      if (!cleanCode) {
        await handleSendOrResendSignupCode();
        return;
      }

      if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
        setErrorMessage('يرجى إدخال البريد الإلكتروني المرتبط بالحساب.');
        return;
      }
      if (!/^\d{6}$/.test(cleanCode)) {
        setErrorMessage('أدخل رمز التحقق كاملاً والمكوّن من 6 أرقام.');
        verificationInputRef.current?.focus();
        return;
      }

      setSubmitting(true);
      try {
        const result = await ApiClient.verifyEmailCode(cleanEmail, cleanCode);
        setPassword('');
        setConfirmPassword('');
        setVerificationCode('');
        if (result.authenticated) {
          await finishLiveAuthentication(result.identity);
          return;
        }
        setInfoMessage('تم تأكيد بريدك الإلكتروني بنجاح! يمكنك الآن تسجيل الدخول.');
        switchMode('login', { keepInfo: true });
      } catch (err: any) {
        if (err?.status === 429 || err?.code === 'AUTH_RATE_LIMITED') {
          setErrorMessage('تم تجاوز عدد محاولات التحقق. يرجى الانتظار قليلاً أو طلب رمز جديد.');
        } else if (err?.code === 'VERIFICATION_TOKEN_EXPIRED') {
          setErrorMessage('انتهت صلاحية رمز التحقق (15 دقيقة). اضغط «إعادة إرسال» للحصول على رمز جديد.');
        } else if (err?.code === 'VERIFICATION_TOKEN_ALREADY_USED') {
          setErrorMessage('تم استخدام هذا الرمز مسبقاً. يمكنك تسجيل الدخول أو طلب رمز جديد.');
        } else {
          setErrorMessage('رمز التحقق غير صحيح أو غير مطابق للبريد الإلكتروني.');
        }
      } finally {
        setSubmitting(false);
      }
      return;
    }

    // Login
    if (!email.trim() || !email.includes('@')) {
      setErrorMessage('يرجى إدخال البريد الإلكتروني.');
      return;
    }
    if (!password) {
      setErrorMessage('يرجى إدخال كلمة المرور.');
      return;
    }
    if (mfaRequired && !/^\d{6}$/.test(mfaCode)) {
      setErrorMessage('أدخل رمز تطبيق المصادقة المكوّن من 6 أرقام.');
      return;
    }
    setSubmitting(true);
    try {
      const loginResult = await ApiClient.login(email.trim(), password, rememberMe, mfaCode || undefined);
      setPassword('');
      setMfaCode('');
      await finishLiveAuthentication(loginResult?.identity);
    } catch (err: any) {
      if (err?.code === 'MFA_REQUIRED') {
        setMfaRequired(true);
        setErrorMessage('هذا الحساب يتطلب رمز تطبيق المصادقة لإكمال الدخول.');
      } else if (err?.status === 429 || err?.code === 'AUTH_RATE_LIMITED') {
        setErrorMessage('تم تجاوز عدد محاولات الدخول المسموح بها مؤقتاً. يرجى الانتظار قليلاً.');
      } else if (err?.status === 500 || err?.code === 'INTERNAL_SERVER_ERROR') {
        setErrorMessage('حدث خطأ مؤقت في الخادم. يرجى المحاولة بعد لحظات.');
      } else {
        setErrorMessage('تعذر تسجيل الدخول بهذه البيانات. تأكد من تفعيل البريد الإلكتروني وصحة كلمة المرور.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isLogin = mode === 'login';
  const isSignup = mode === 'signup';
  const isForgot = mode === 'forgot';
  const hasSentCodeForCurrentEmail =
    codeSentForEmail !== '' && codeSentForEmail === email.trim().toLowerCase();
  const hasCompleteCode = /^\d{6}$/.test(verificationCode.replace(/\D/g, ''));

  return (
    <div dir="rtl" className="w-full pb-6 font-['Cairo',sans-serif]">
      {/* Full-Bleed Edge-to-Edge Top Hero attached flush beneath Header */}
      <div className="relative w-full mn-search-hero bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white px-4 pt-3.5 pb-6 overflow-hidden mn-inverse">
        <div className="absolute inset-0 pointer-events-none opacity-20" aria-hidden="true">
          <svg className="w-full h-full" viewBox="0 0 400 200" fill="none" preserveAspectRatio="none">
            <path d="M-50,50 Q100,-20 250,60 T550,40" stroke="#DFC276" strokeWidth="1.5" fill="none" />
            <path d="M-20,120 Q150,40 300,140 T600,100" stroke="#DFC276" strokeWidth="1" fill="none" />
            <circle cx="30" cy="28" r="1.2" fill="#DFC276" />
            <circle cx="44" cy="28" r="1.2" fill="#DFC276" />
            <circle cx="58" cy="28" r="1.2" fill="#DFC276" />
            <circle cx="30" cy="42" r="1.2" fill="#DFC276" />
            <circle cx="44" cy="42" r="1.2" fill="#DFC276" />
            <circle cx="58" cy="42" r="1.2" fill="#DFC276" />
          </svg>
        </div>

        <div className="relative z-10 w-full max-w-[440px] mx-auto">
          <div className="text-center space-y-1">
            <div className="flex justify-center">
              <Sparkles className="h-4 w-4 text-[#DFC276] drop-shadow-[0_0_6px_rgba(223,194,118,0.7)]" aria-hidden="true" />
            </div>

            <h2 className="!text-[15px] sm:!text-[17px] font-bold text-white leading-tight font-['Cairo',sans-serif] outline-none">
              {isSignup ? (
                <>
                  إنشاء <span className="text-[#DFC276]">حساب جديد</span>
                </>
              ) : isForgot ? (
                <>
                  استعادة <span className="text-[#DFC276]">كلمة المرور</span>
                </>
              ) : (
                <>
                  تسجيل الدخول <span className="text-[#DFC276]">إلى حسابك</span>
                </>
              )}
            </h2>

            <div className="flex justify-center pt-0.5">
              <div className="w-8 h-0.5 bg-gradient-to-r from-[#C6A44E] via-[#DFC276] to-[#DFC276] rounded-full" />
            </div>

            <p className="text-[10px] sm:text-[11px] text-[#DDEFF2] font-medium leading-snug">
              {isSignup
                ? 'أدخل بياناتك ورمز التحقق المرسل لبريدك في نفس الصفحة'
                : isForgot
                ? 'أدخل بريدك الإلكتروني لاستلام تعليمات الاستعادة'
                : 'تابع فرصك وطلباتك ومسارك التعليمي في منارتك'}
            </p>
          </div>

          {/* Mode Switcher Tabs (Sign Up & Sign In only) */}
          {(isLogin || isSignup) && (
            <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-[#0B1529]/50 p-1 border border-white/15">
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`!min-h-[34px] h-[34px] rounded-lg text-[11px] sm:text-[11.5px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  isSignup ? 'bg-white text-[#142B5F] shadow-xs' : 'text-white/85 hover:text-white'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span>إنشاء حساب</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`!min-h-[34px] h-[34px] rounded-lg text-[11px] sm:text-[11.5px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                  isLogin ? 'bg-white text-[#142B5F] shadow-xs' : 'text-white/85 hover:text-white'
                }`}
              >
                <LogIn className="w-3.5 h-3.5 shrink-0" />
                <span>دخول</span>
              </button>
            </div>
          )}
        </div>

        {/* Thin Official Gold Divider Ribbon */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-r from-[#C6A44E]/50 via-[#DFC276] to-[#DFC276]/50"
        />
      </div>

      {/* Form Card */}
      <div className="w-full max-w-[416px] mx-auto px-4 sm:px-5 mt-3.5 sm:mt-4 relative z-10">
        <div className="bg-white dark:bg-[#10264A] rounded-2xl shadow-[0_6px_24px_rgba(20,43,95,0.08)] dark:shadow-[0_10px_28px_rgba(0,0,0,0.35)] overflow-hidden border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 transition-all duration-300">
          {/* Form Body */}
          <div className="p-3.5 sm:p-5">
          {(isLogin || isSignup) && (
            <>
              <button
                type="button"
                disabled={googleLoading || submitting}
                onClick={() => {
                  void handleGoogleAuth();
                }}
                className="w-full !min-h-[38px] h-[38px] flex items-center justify-center gap-2 px-3 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] disabled:opacity-65 border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 hover:border-[#0E7C86]/45 text-[#142B5F] dark:text-[#F1F5F9] text-[11.5px] font-bold rounded-xl shadow-2xs transition-all duration-150 active:scale-[0.99] cursor-pointer"
              >
                {googleLoading ? (
                  <Loader2 className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] animate-spin shrink-0" />
                ) : (
                  <OfficialGoogleIcon className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {googleLoading
                    ? 'جارٍ التحويل إلى جوجل...'
                    : isLogin
                    ? 'المتابعة عن طريق جوجل'
                    : 'سجّل عن طريق جوجل'}
                </span>
              </button>

              <div className="my-3 relative flex items-center justify-center">
                <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t border-[#142B5F]/12 dark:border-[#7EAEE5]/24" />
                <span className="relative px-2.5 bg-white dark:bg-[#10264A] text-[10px] font-bold text-[#5C707C] dark:text-[#9BB4C7] whitespace-nowrap">
                  {publicT('public_or_use_email')}
                </span>
              </div>
            </>
          )}

          {errorMessage && (
            <p
              role="alert"
              className="mb-2.5 rounded-xl border border-[#DFC276]/45 bg-[#DFC276]/10 px-3 py-2 text-[10.5px] font-bold text-[#142B5F] dark:text-[#DFC276] leading-relaxed"
            >
              {errorMessage}
            </p>
          )}
          {infoMessage && (
            <p
              role="status"
              className="mb-2.5 rounded-xl border border-[#0E7C86]/35 bg-[#0E7C86]/8 dark:bg-[#38C6D4]/12 px-3 py-2 text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] leading-relaxed"
            >
              {infoMessage}
            </p>
          )}

          <form className="space-y-2.5" onSubmit={handleSubmit}>
            {isSignup && (
              <div>
                <label className="block text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] mb-1">
                  الاسم الكامل
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <User className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" />
                  </div>
                  <input
                    type="text"
                    autoComplete="name"
                    maxLength={120}
                    value={fullName}
                    disabled={submitting || sendingCode}
                    onChange={(e) => setFullName(e.target.value)}
                    className="block w-full !min-h-[36px] h-[36px] pl-3 pr-9 py-1 !text-[11.5px] placeholder:!text-[11.5px] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#F1F5F9] placeholder-[#5C707C]/70 dark:placeholder-[#9BB4C7]/65 focus:bg-white dark:focus:bg-[#0B1529] focus:outline-none focus-visible:!outline-none focus-visible:!shadow-none focus:ring-2 focus:ring-[#0E7C86]/25 dark:focus:ring-[#38C6D4]/28 focus:border-[#0E7C86] dark:focus:border-[#38C6D4] transition-all"
                    placeholder="أدخل اسمك الكامل"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] mb-1">
                البريد الإلكتروني
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                  <Mail className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" />
                </div>
                <input
                  type="email"
                  dir="ltr"
                  autoComplete="email"
                  maxLength={255}
                  value={email}
                  disabled={submitting || sendingCode}
                  onChange={(e) => setEmail(e.target.value)}
                  className="block w-full !min-h-[36px] h-[36px] pl-3 pr-9 py-1 !text-[11.5px] placeholder:!text-[11.5px] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#F1F5F9] placeholder-[#5C707C]/70 dark:placeholder-[#9BB4C7]/65 focus:bg-white dark:focus:bg-[#0B1529] focus:outline-none focus-visible:!outline-none focus-visible:!shadow-none focus:ring-2 focus:ring-[#0E7C86]/25 dark:focus:ring-[#38C6D4]/28 focus:border-[#0E7C86] dark:focus:border-[#38C6D4] transition-all text-left"
                  placeholder="name@example.com"
                />
              </div>
            </div>

            {(isLogin || isSignup) && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5]">
                    كلمة المرور
                  </label>
                  {isLogin && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="!min-h-0 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
                    >
                      {publicT('public_forgot_password')}
                    </button>
                  )}
                </div>
                <div className="relative">
                  <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                    <Lock className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" />
                  </div>
                  <input
                    type="password"
                    dir="ltr"
                    maxLength={128}
                    autoComplete={isSignup ? 'new-password' : 'current-password'}
                    value={password}
                    disabled={submitting || sendingCode}
                    onChange={(e) => setPassword(e.target.value)}
                    className="block w-full !min-h-[36px] h-[36px] pl-3 pr-9 py-1 !text-[11.5px] placeholder:!text-[11.5px] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#F1F5F9] placeholder-[#5C707C]/70 dark:placeholder-[#9BB4C7]/65 focus:bg-white dark:focus:bg-[#0B1529] focus:outline-none focus-visible:!outline-none focus-visible:!shadow-none focus:ring-2 focus:ring-[#0E7C86]/25 dark:focus:ring-[#38C6D4]/28 focus:border-[#0E7C86] dark:focus:border-[#38C6D4] transition-all text-left"
                    placeholder={isLogin ? '••••••••' : '8 أحرف على الأقل'}
                  />
                </div>
              </div>
            )}

            {isSignup && (
              <>
                <div>
                  <label className="block text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] mb-1">
                    تأكيد كلمة المرور
                  </label>
                  <div className="relative">
                    <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                      <Lock className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" />
                    </div>
                    <input
                      type="password"
                      dir="ltr"
                      maxLength={128}
                      autoComplete="new-password"
                      value={confirmPassword}
                      disabled={submitting || sendingCode}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="block w-full !min-h-[36px] h-[36px] pl-3 pr-9 py-1 !text-[11.5px] placeholder:!text-[11.5px] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#F1F5F9] placeholder-[#5C707C]/70 dark:placeholder-[#9BB4C7]/65 focus:bg-white dark:focus:bg-[#0B1529] focus:outline-none focus-visible:!outline-none focus-visible:!shadow-none focus:ring-2 focus:ring-[#0E7C86]/25 dark:focus:ring-[#38C6D4]/28 focus:border-[#0E7C86] dark:focus:border-[#38C6D4] transition-all text-left"
                      placeholder="أعد كتابة كلمة المرور"
                    />
                  </div>
                </div>

                {/* Inline 6-Digit Verification Code Box inside the Sign-Up Form itself */}
                <div className="pt-0.5">
                  <div className="flex items-center justify-between mb-1">
                    <label
                      htmlFor="signup-inline-otp"
                      className="block text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5]"
                    >
                      رمز التحقق (6 أرقام)
                    </label>
                    {hasSentCodeForCurrentEmail && (
                      <span className="text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                        صالح لمدة 15 دقيقة
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="relative flex-1 min-w-0">
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        <KeyRound className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" />
                      </div>
                      <input
                        ref={verificationInputRef}
                        id="signup-inline-otp"
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={verificationCode}
                        disabled={submitting}
                        onChange={(e) =>
                          setVerificationCode(e.target.value.replace(/\D/g, '').slice(0, 6))
                        }
                        className="block w-full !min-h-[38px] h-[38px] pl-3 pr-9 py-1 text-center font-extrabold tracking-[0.35em] !text-[14px] placeholder:!text-[11px] placeholder:tracking-normal border border-[#142B5F]/16 dark:border-white/14 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#F1F5F9] placeholder-[#5C707C]/70 dark:placeholder-[#9BB4C7]/65 focus:bg-white dark:focus:bg-[#0B1529] focus:outline-none focus-visible:!outline-none focus-visible:!shadow-none focus:ring-2 focus:ring-[#0E7C86]/25 dark:focus:ring-[#38C6D4]/28 focus:border-[#0E7C86] dark:focus:border-[#38C6D4] transition-all tabular-nums"
                        placeholder="••••••"
                      />
                    </div>
                    <button
                      type="button"
                      disabled={sendingCode || resendCooldown > 0 || submitting}
                      onClick={() => {
                        void handleSendOrResendSignupCode();
                      }}
                      className="shrink-0 !min-h-[38px] h-[38px] px-3 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] disabled:opacity-60 border border-[#0E7C86]/35 dark:border-[#38C6D4]/35 text-[10.5px] font-bold text-[#142B5F] dark:text-[#38C6D4] transition-colors cursor-pointer whitespace-nowrap flex items-center gap-1"
                    >
                      {sendingCode ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : hasSentCodeForCurrentEmail ? (
                        <RefreshCw className="w-3 h-3" />
                      ) : (
                        <Send className="w-3 h-3" />
                      )}
                      <span>
                        {sendingCode
                          ? 'جارٍ الإرسال...'
                          : resendCooldown > 0
                          ? `انتظر ${resendCooldown}ث`
                          : hasSentCodeForCurrentEmail
                          ? 'إعادة إرسال'
                          : 'إرسال الرمز'}
                      </span>
                    </button>
                  </div>
                  <p className="mt-1 text-[9.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                    {hasSentCodeForCurrentEmail
                      ? 'أدخل الرمز المرسل إلى بريدك الإلكتروني أعلاه ثم اضغط زر تأكيد وإنشاء الحساب.'
                      : 'اضغط «إرسال الرمز» لاستلام رمز التفعيل على بريدك ثم أدخله هنا مباشرة.'}
                  </p>
                </div>
              </>
            )}

            {isLogin && (
              <>
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <label className="flex items-center gap-2 text-[10.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      disabled={submitting}
                      onChange={(e) => setRememberMe(e.target.checked)}
                      className="h-3.5 w-3.5 rounded border-[#142B5F]/25 text-[#0E7C86] focus:ring-[#0E7C86]"
                    />
                    <span>البقاء مسجلاً على هذا الجهاز (لمدة 30 يوماً)</span>
                  </label>
                </div>

                {mfaRequired && (
                  <div>
                    <label className="block text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] mb-1">
                      رمز تطبيق المصادقة (6 أرقام)
                    </label>
                    <div className="relative">
                      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" />
                      </div>
                      <input
                        type="text"
                        dir="ltr"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        maxLength={6}
                        value={mfaCode}
                        disabled={submitting}
                        onChange={(e) => setMfaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="block w-full !min-h-[38px] h-[38px] px-3 py-1 text-center font-bold tracking-[0.35em] !text-[14px] border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#142B5F] dark:text-[#F1F5F9] focus:bg-white dark:focus:bg-[#0B1529] focus:outline-none focus:ring-2 focus:ring-[#0E7C86]/25 focus:border-[#0E7C86] transition-all"
                        placeholder="000000"
                      />
                    </div>
                  </div>
                )}
              </>
            )}

            <div className="pt-1.5">
              <button
                type="submit"
                disabled={submitting || sendingCode}
                className="w-full !min-h-[38px] h-[38px] px-4 text-[12px] font-bold rounded-xl shadow-[0_4px_14px_rgba(20,43,95,0.2)] transition-all duration-150 active:scale-[0.99] disabled:opacity-65 cursor-pointer flex items-center justify-center gap-1.5 bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] hover:opacity-95 text-white border border-white/10 mn-inverse"
              >
                {submitting || sendingCode ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 text-[#DFC276] animate-spin" />
                    <span>
                      {sendingCode
                        ? 'جارٍ إرسال رمز التحقق...'
                        : isSignup
                        ? 'جارٍ تفعيل الحساب...'
                        : isForgot
                        ? 'جارٍ الإرسال...'
                        : 'جارٍ تسجيل الدخول...'}
                    </span>
                  </>
                ) : isSignup ? (
                  hasCompleteCode ? (
                    <>
                      <MailCheck className="w-3.5 h-3.5 text-[#DFC276]" />
                      <span>تأكيد الرمز وإنشاء الحساب</span>
                    </>
                  ) : (
                    <>
                      <UserPlus className="w-3.5 h-3.5 text-[#DFC276]" />
                      <span>إرسال رمز التحقق وإنشاء الحساب</span>
                    </>
                  )
                ) : isForgot ? (
                  <>
                    <Mail className="w-3.5 h-3.5 text-[#DFC276]" />
                    <span>إرسال رابط الاستعادة</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-3.5 h-3.5 text-[#DFC276]" />
                    <span>{publicT('public_sign_in')}</span>
                  </>
                )}
              </button>
            </div>
          </form>

          {/* Footer Toggle & Back to Student Workspace */}
          <div className="mt-3.5 pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-center space-y-1.5">
            <p className="text-[11px] text-[#5C707C] dark:text-[#9BB4C7] font-bold">
              {isLogin
                ? publicT('public_do_not_have_an_account')
                : publicT('public_already_have_an_account')}{' '}
              <button
                type="button"
                onClick={() => switchMode(isLogin ? 'signup' : 'login')}
                className="!min-h-0 font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
              >
                {isLogin ? publicT('public_create_account') : publicT('public_sign_in')}
              </button>
            </p>

            {onBackToWorkspace && (
              <button
                type="button"
                onClick={onBackToWorkspace}
                className="!min-h-0 inline-flex items-center justify-center gap-1 text-[10.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-[#F1F5F9] transition-colors cursor-pointer"
              >
                <ArrowRight className="w-3 h-3" />
                <span>العودة إلى حساب الطالب</span>
              </button>
            )}
          </div>
          </div>
        </div>
      </div>
    </div>
  );
};
