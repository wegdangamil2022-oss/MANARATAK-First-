import React, { FormEvent, useEffect, useState } from 'react';
import { KeyRound, LockKeyhole, LogIn, Mail, MailCheck, RefreshCw, ShieldCheck, UserPlus, User } from 'lucide-react';
import { resolveAuthenticatedDestination, type AuthDestination, type TrustedSessionIdentity } from './authRouting';
import { ApiClient } from '../../api/client';

export function StudentAuthPage({ onAuthenticated }: { onAuthenticated: (destination: AuthDestination, identity: TrustedSessionIdentity) => void }) {
  const getInitialMode = (): 'login' | 'signup' | 'verify' | 'forgot' | 'reset' => {
    if (typeof window === 'undefined') return 'login';
    if (window.location.pathname.includes('reset-password')) return 'reset';
    if (window.location.pathname.includes('forgot-password')) return 'forgot';
    if (window.location.pathname.includes('verify-email') || new URLSearchParams(window.location.search).has('token')) {
      return 'verify';
    }
    return /signup|register/.test(window.location.pathname) ? 'signup' : 'login';
  };

  const [mode, setMode] = useState<'login' | 'signup' | 'verify' | 'forgot' | 'reset'>(getInitialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaCode,setMfaCode] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [resetToken, setResetToken] = useState(() => typeof window === 'undefined' ? '' : new URLSearchParams(window.location.search).get('token') || '');
  const [rememberMe, setRememberMe] = useState(false);
  const [verificationToken, setVerificationToken] = useState('');
  const [resendEmail, setResendEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [resendLoading, setResendLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [resendMessage, setResendMessage] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  // Auto-verify when token query parameter is present in URL
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.location.pathname.includes('reset-password')) return;
    const params = new URLSearchParams(window.location.search);
    const tokenParam = params.get('token');
    if (tokenParam && tokenParam.trim()) {
      const cleanToken = tokenParam.trim();
      setVerificationToken(cleanToken);
      setMode('verify');
      verifyToken(cleanToken);
    }
  }, []);

  async function verifyToken(tokenToVerify: string) {
    if (!tokenToVerify.trim()) {
      setError('يرجى إدخال رمز التحقق.');
      return;
    }
    setLoading(true);
    setError(null);
    setSuccess(null);
    try {
      await ApiClient.verifyEmail(tokenToVerify);
      setSuccess('تم تأكيد بريدك الإلكتروني بنجاح! يمكنك الآن تسجيل الدخول إلى حسابك.');
      setVerificationToken('');
    } catch (err: any) {
      setError(err?.message || 'تعذر تأكيد البريد الإلكتروني. الرمز غير صالح أو قد يكون منتهي الصلاحية.');
    } finally {
      setLoading(false);
    }
  }

  async function handleResend(event: React.MouseEvent) {
    event.preventDefault();
    const targetEmail = resendEmail.trim() || email.trim();
    if (!targetEmail || !targetEmail.includes('@')) {
      setResendError('أدخل بريداً إلكترونياً صحيحاً لإعادة إرسال رمز التحقق.');
      return;
    }
    setResendLoading(true);
    setResendError(null);
    setResendMessage(null);
    try {
      await ApiClient.resendVerification(targetEmail);
      setResendMessage('إذا كان هذا الحساب مسجلاً ويحتاج لتأكيد، فقد تم إرسال رسالة تحقق جديدة إلى بريدك الإلكتروني.');
    } catch (err: any) {
      setResendError(err?.message || 'تعذر إعادة إرسال رسالة التحقق.');
    } finally {
      setResendLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    if (mode === 'verify') {
      await verifyToken(verificationToken);
      return;
    }

    if (mode === 'forgot' || mode === 'reset') {
      setLoading(true);
      try {
        if (mode === 'forgot') {
          if (!email.trim()) throw new Error('أدخل بريدك الإلكتروني.');
          await ApiClient.requestPasswordReset(email);
          setSuccess('إذا كان الحساب موجودًا، ستصلك تعليمات استعادة كلمة المرور على بريده.');
        } else {
          if (!resetToken.trim() || password.length < 8 || password !== confirmPassword) throw new Error('تحقق من الرمز وكلمة المرور وتطابق التأكيد.');
          await ApiClient.resetPassword(resetToken, password);
          setPassword(''); setConfirmPassword(''); setResetToken('');
          setSuccess('تم تغيير كلمة المرور. يمكنك تسجيل الدخول الآن.');
        }
      } catch (cause) { setError(cause instanceof Error ? cause.message : 'تعذرت استعادة كلمة المرور.'); }
      finally { setLoading(false); }
      return;
    }

    if (!email.trim() || !password) {
      setError('أدخل البريد الإلكتروني وكلمة المرور.');
      return;
    }
    if (mode === 'signup' && !displayName.trim()) {
      setError('أدخل الاسم الكامل.');
      return;
    }
    if (mode === 'signup' && password.length < 8) {
      setError('كلمة المرور يجب أن لا تقل عن 8 أحرف.');
      return;
    }

    setLoading(true);
    try {
      if (mode === 'signup') {
        await ApiClient.register(displayName, email, password);
        setResendEmail(email);
        setPassword('');
        setSuccess('إذا أمكن إكمال التسجيل فستصلك رسالة بالخطوة التالية. راجع بريدك الإلكتروني، أو سجّل الدخول إن كان لديك حساب بالفعل.');
        return;
      }

      await ApiClient.login(email, password, rememberMe, mfaCode || undefined);
      const identity = await ApiClient.getCurrentSessionIdentity();
      const destination = resolveAuthenticatedDestination(identity);
      if (destination.kind === 'denied') {
        setError('لا توجد مساحة طالب مفعّلة لهذا الحساب. إذا كنت موظفاً، استخدم بوابة دخول الإدارة.');
        return;
      }
      onAuthenticated(destination, identity);
    } catch (err: any) {
      if (mode === 'signup') {
        if (err?.status === 409 || err?.code === 'EMAIL_ALREADY_EXISTS' || err?.message?.includes('already exists') || err?.message?.includes('409') || err?.message?.includes('مسجل')) {
          setError('هذا البريد الإلكتروني مسجل بالفعل. يرجى الانتقال إلى تسجيل الدخول، أو تأكيد بريدك إذا لم تكن قد أكدته بعد.');
        } else {
          setError(err?.message || 'تعذر إنشاء الحساب. تحقق من صحة البيانات.');
        }
      } else {
        if (err?.code === 'MFA_REQUIRED') { setError('أدخل رمز تطبيق المصادقة لإكمال الدخول.'); return; }
        if (err?.status === 429 || err?.code === 'AUTH_RATE_LIMITED' || err?.message?.includes('429') || err?.message?.includes('Rate') || err?.message?.includes('محاولات')) {
          setError('تم تجاوز عدد محاولات الدخول المسموح بها مؤقتاً لحماية الحساب. يرجى الانتظار بضع دقائق قبل إعادة المحاولة.');
        } else if (err?.status === 500 || err?.code === 'INTERNAL_SERVER_ERROR') {
          setError('حدث خطأ في الخادم أثناء معالجة الطلب. يرجى المحاولة بعد لحظات.');
        } else {
          setError('تعذر تسجيل الدخول بهذه البيانات أو انتهت الجلسة. تحقق من البيانات وتأكيد البريد ثم حاول مجدداً.');
        }
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <main dir="rtl" className="mn-page-shell flex min-h-[72vh] w-full items-center py-4 sm:py-8 px-2 sm:px-4 font-['Cairo',sans-serif]">
      <div className="w-full max-w-[440px] mx-auto flex justify-center">
        <form onSubmit={submit} className="w-full rounded-2xl bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 shadow-[0_6px_24px_rgba(20,43,95,0.08)] p-4 sm:p-6" noValidate>
          {mode === 'login' && <label className="block text-xs font-bold text-[#142B5F] dark:text-[#EDF5F5]">رمز تطبيق المصادقة — إذا كان مفعّلًا<input className="mt-1.5 block w-full rounded-xl border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-2 text-xs" autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} value={mfaCode} onChange={event=>setMfaCode(event.target.value.replace(/\D/g,''))}/></label>}
          <div className="flex items-center gap-3 mt-1">
            <span className="relative flex h-10 w-10 items-center justify-center rounded-xl bg-[#142B5F] text-[#DFC276] shrink-0 overflow-hidden shadow-xs">
              <span aria-hidden="true" className="pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 bg-[#DFC276] rounded-bl-[5px]" />
              {mode === 'verify' ? <MailCheck className="h-4.5 w-4.5 relative z-10" /> : <ShieldCheck className="h-4.5 w-4.5 relative z-10" />}
            </span>
            <div>
              <p className="text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">بوابة حساب موحّدة وآمنة</p>
              <h1 className="text-[16px] sm:text-[18px] font-bold leading-snug text-[#142B5F] dark:text-[#F1F5F9]">
                {mode === 'signup' ? 'إنشاء حساب جديد في منارتك' : mode === 'verify' ? 'تأكيد البريد الإلكتروني' : mode === 'forgot' ? 'استعادة كلمة المرور' : mode === 'reset' ? 'تعيين كلمة مرور جديدة' : 'تسجيل الدخول إلى منارتك'}
              </h1>
            </div>
          </div>
          <p className="mt-2 text-[11px] leading-5 text-[#5C707C] dark:text-[#9BB4C7]">
            {mode === 'signup'
              ? 'أنشئ حسابك للوصول إلى أدوات الطالب والخدمات الأكاديمية.'
              : mode === 'verify'
              ? 'أدخل رمز التحقق المرسل إلى بريدك أو استخدم الرابط المباشر لتفعيل الحساب.'
              : mode === 'forgot' ? 'أدخل بريد حسابك لتصلك تعليمات الاستعادة.'
              : mode === 'reset' ? 'أدخل الرمز وكلمة المرور الجديدة.'
              : 'يحدد الخادم مساحة الحساب وصلاحياته بعد المصادقة المعتمدة.'}
          </p>

          {/* Mode Switcher Tabs */}
          {mode !== 'forgot' && mode !== 'reset' && <div className="mt-3.5 flex rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-1 gap-1">
            <button
              type="button"
              onClick={() => { setMode('login'); setError(null); setSuccess(null); }}
              className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${mode === 'login' ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-xs' : 'text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white'}`}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              onClick={() => { setMode('signup'); setError(null); setSuccess(null); }}
              className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${mode === 'signup' ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-xs' : 'text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white'}`}
            >
              إنشاء حساب
            </button>
            <button
              type="button"
              onClick={() => { setMode('verify'); setError(null); setSuccess(null); }}
              className={`flex-1 rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${mode === 'verify' ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-xs' : 'text-[#5C707C] dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white'}`}
            >
              تأكيد البريد
            </button>
          </div>}

          {(mode === 'login' || mode === 'signup') && (
            <div className="mt-4">
              <button
                type="button"
                onClick={async () => {
                  setError(null);
                  setSuccess(null);
                  const status = await ApiClient.getGoogleAuthStatus();
                  if (!status.configured) {
                    setSuccess('الربط المباشر مع جوجل جاهز برمجياً وينتظر إضافة بيانات تطبيق جوجل (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET) في إعدادات الخادم.');
                    return;
                  }
                  window.location.assign(ApiClient.getGoogleAuthStartUrl('ar', mode === 'signup' ? 'signup' : 'login'));
                }}
                className="w-full min-h-[42px] flex items-center justify-center gap-2.5 py-2.5 px-3.5 bg-[var(--mn-page)] hover:bg-[var(--mn-surface-elevated)] border border-[var(--mn-border)] text-[var(--mn-heading)] text-xs font-bold rounded-xl shadow-2xs transition-all cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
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
                <span>{mode === 'signup' ? 'سجّل عن طريق جوجل' : 'المتابعة عن طريق جوجل'}</span>
              </button>
              <div className="mt-3.5 relative flex items-center justify-center">
                <div className="w-full border-t border-[var(--mn-border)]" />
                <span className="relative px-2.5 bg-[var(--mn-surface)] text-[10.5px] font-bold text-[var(--mn-text-muted)]">
                  أو باستخدام البريد الإلكتروني
                </span>
              </div>
            </div>
          )}

          {/* SIGNUP FIELDS */}
          {mode === 'signup' && (
            <>
              <label htmlFor="account-display-name" className="mt-4 block text-sm font-semibold text-[var(--mn-heading)]">الاسم الكامل</label>
              <div className="relative mt-1.5">
                <User className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mn-text-muted)]" />
                <input
                  id="account-display-name"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(event) => setDisplayName(event.target.value)}
                  disabled={loading}
                  placeholder="مثال: وجدان جميل"
                  className="mn-search-control w-full pr-10 pl-3 text-sm outline-none"
                />
              </div>
            </>
          )}

          {/* LOGIN / SIGNUP EMAIL & PASSWORD */}
          {(mode === 'login' || mode === 'signup' || mode === 'forgot') && (
            <>
              <label htmlFor="account-email" className="mt-4 block text-sm font-semibold text-[var(--mn-heading)]">البريد الإلكتروني</label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mn-text-muted)]" />
                <input
                  id="account-email"
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => { setEmail(event.target.value); setResendEmail(event.target.value); }}
                  disabled={loading}
                  placeholder="name@example.com"
                  className="mn-search-control w-full pr-10 pl-3 text-sm outline-none"
                />
              </div>

              {mode !== 'forgot' && <><label htmlFor="account-password" className="mt-4 block text-sm font-semibold text-[var(--mn-heading)]">كلمة المرور</label>
              <div className="relative mt-1.5">
                <LockKeyhole className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mn-text-muted)]" />
                <input
                  id="account-password"
                  type="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  disabled={loading}
                  placeholder={mode === 'signup' ? '8 أحرف على الأقل' : '••••••••'}
                  className="mn-search-control w-full pr-10 pl-3 text-sm outline-none"
                />
              </div></>}

              {mode === 'login' && (
                <div className="mt-4 flex items-center gap-2 select-none">
                  <input
                    id="remember-me"
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(event) => setRememberMe(event.target.checked)}
                    disabled={loading}
                    className="h-4 w-4 rounded border-[#142B5F]/20 text-[#0E7C86] focus:ring-[#0E7C86] cursor-pointer"
                  />
                  <label htmlFor="remember-me" className="text-xs font-semibold text-[var(--mn-text-muted)] cursor-pointer">
                    البقاء مسجّلًا على هذا الجهاز لمدة 30 يومًا
                  </label>
                </div>
              )}
            </>
          )}

          {/* VERIFY MODE FIELDS */}
          {mode === 'verify' && (
            <>
              <label htmlFor="verification-token" className="mt-4 block text-sm font-semibold text-[var(--mn-heading)]">رمز التحقق (Verification Token)</label>
              <div className="relative mt-1.5">
                <KeyRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--mn-text-muted)]" />
                <input
                  id="verification-token"
                  type="text"
                  value={verificationToken}
                  onChange={(event) => setVerificationToken(event.target.value)}
                  disabled={loading}
                  placeholder="الصق رمز التحقق المكون من 64 رمزاً..."
                  className="mn-search-control w-full pr-10 pl-3 font-mono text-xs outline-none"
                />
              </div>
              <p className="mt-1.5 text-[11px] leading-4 text-[var(--mn-text-muted)]">
                أدخل رمز التحقق المرسل إلى بريدك الإلكتروني، أو انقر مباشرة على رابط التحقق في الرسالة.
              </p>
            </>
          )}

          {mode === 'reset' && <>
            <label htmlFor="reset-token" className="mt-4 block text-sm font-semibold text-[var(--mn-heading)]">رمز الاستعادة</label>
            <input id="reset-token" value={resetToken} onChange={event => setResetToken(event.target.value)} required className="mn-search-control mt-1.5 w-full text-xs outline-none" />
            <label htmlFor="reset-password" className="mt-4 block text-sm font-semibold text-[var(--mn-heading)]">كلمة المرور الجديدة</label>
            <input id="reset-password" type="password" autoComplete="new-password" value={password} onChange={event => setPassword(event.target.value)} minLength={8} required className="mn-search-control mt-1.5 w-full text-xs outline-none" />
            <label htmlFor="reset-password-confirm" className="mt-4 block text-sm font-semibold text-[var(--mn-heading)]">تأكيد كلمة المرور</label>
            <input id="reset-password-confirm" type="password" autoComplete="new-password" value={confirmPassword} onChange={event => setConfirmPassword(event.target.value)} minLength={8} required className="mn-search-control mt-1.5 w-full text-xs outline-none" />
          </>}

          {error && <p role="alert" className="mt-4 rounded-xl border border-[var(--mn-danger-border)] bg-[var(--mn-danger-soft)] p-3 text-xs font-semibold leading-5 text-[var(--mn-danger-text)]">{error}</p>}
          {success && (
            <div role="status" className="mt-4 rounded-xl border border-[var(--mn-success-border)] bg-[var(--mn-success-soft)] p-3.5 text-xs font-medium leading-5 text-[var(--mn-success-text)]">
              <p className="font-bold text-[var(--mn-success-text)]">{success}</p>
              {mode === 'signup' && (
                <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                  <button
                    type="button"
                    onClick={() => { setMode('verify'); setError(null); }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--mn-success-border)] bg-[var(--mn-success-soft)] px-3 py-1.5 text-xs font-bold text-[var(--mn-success-text)] hover:bg-[var(--mn-success-soft)]"
                  >
                    <span>إدخال رمز التحقق</span>
                  </button>
                </div>
              )}
              {(mode === 'verify' || mode === 'forgot' || mode === 'reset') && (
                <button
                  type="button"
                  onClick={() => { setMode('login'); setError(null); setSuccess(null); }}
                  className="mt-3 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--mn-success-solid)] px-3.5 py-1.5 text-xs font-bold text-white shadow-sm hover:brightness-110"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  <span>الانتقال لتسجيل الدخول</span>
                </button>
              )}
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="mt-5 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-[var(--mn-primary)] px-4 text-sm font-semibold text-white transition hover:bg-[var(--mn-primary-hover)] disabled:opacity-60 mn-inverse"
          >
            {mode === 'signup' ? <UserPlus className="h-4 w-4" /> : mode === 'verify' || mode === 'forgot' ? <MailCheck className="h-4 w-4" /> : <LogIn className="h-4 w-4" />}
            {loading ? 'جارٍ المعالجة...' : mode === 'signup' ? 'إنشاء الحساب' : mode === 'verify' ? 'تأكيد الحساب' : mode === 'forgot' ? 'إرسال تعليمات الاستعادة' : mode === 'reset' ? 'تغيير كلمة المرور' : 'تسجيل الدخول'}
          </button>

          {/* RESEND VERIFICATION SECTION (Available in verify mode or login mode) */}
          <div className="mt-5 border-t border-[var(--mn-border)] pt-4">
            <p className="text-xs font-bold text-[var(--mn-heading)]">لم يصلك رابط أو رمز التحقق؟</p>
            <div className="mt-2 flex gap-2">
              <input
                id="resend-email-input"
                type="email"
                value={resendEmail}
                onChange={(event) => setResendEmail(event.target.value)}
                placeholder="أدخل بريدك المسجل لإعادة الإرسال"
                className="mn-search-control flex-1 text-xs outline-none"
              />
              <button
                type="button"
                onClick={handleResend}
                disabled={resendLoading}
                className="flex items-center gap-1 rounded-xl border border-[var(--mn-border)] bg-[var(--mn-surface-elevated)] px-3 py-2 text-xs font-bold text-[var(--mn-heading)] transition hover:bg-[var(--mn-surface)] disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${resendLoading ? 'animate-spin' : ''}`} />
                <span>إعادة الإرسال</span>
              </button>
            </div>
            {resendError && <p className="mt-2 text-[11px] font-semibold text-[var(--mn-danger-text)]">{resendError}</p>}
            {resendMessage && <p className="mt-2 text-[11px] font-semibold text-[var(--mn-success-text)]">{resendMessage}</p>}
          </div>

          <div className="mt-4 text-center">
            {mode === 'login' ? (
              <button
                type="button"
                onClick={() => { setMode('signup'); setError(null); setSuccess(null); }}
                className="text-xs font-semibold text-[var(--mn-primary)] hover:underline"
              >
                ليس لديك حساب؟ إنشاء حساب جديد
              </button>
            ) : (
              <button
                type="button"
                onClick={() => { setMode('login'); setError(null); setSuccess(null); }}
                className="text-xs font-semibold text-[var(--mn-primary)] hover:underline"
              >
                لديك حساب بالفعل؟ تسجيل الدخول
              </button>
            )}
          </div>
          {mode === 'login' && <button type="button" onClick={() => { setMode('forgot'); setError(null); setSuccess(null); }} className="mt-2 block w-full text-center text-xs font-semibold text-[var(--mn-primary)] hover:underline">نسيت كلمة المرور؟</button>}
          <p className="mt-3 text-center text-[10px] leading-4 text-[var(--mn-text-muted)]">
            طلاب ومديرو المنصة يستخدمون نفس المصادقة؛ يتم اعتماد الحساب بعد التحقق من ملكية البريد الإلكتروني.
          </p>
        </form>
      </div>
    </main>
  );
}
