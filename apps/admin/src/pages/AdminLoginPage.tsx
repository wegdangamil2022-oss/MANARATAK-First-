import { useTranslation } from '../i18n/I18nProvider';
import { type FormEvent, useState } from 'react';
import { adminApiClient } from '../api/client';
import { canAccessAdminPath, firstAllowedAdminPath } from '@manaratak/shared';

type Session = { kind: 'authorized'; permissions: string[] } | { kind: 'student' | 'noAdmin' | 'unauthorized' | 'error' };
type DisplaySession = Session | { kind: 'loading' };

export function loginDestination(permissions: string[]): string {
  const requested = new URLSearchParams(window.location.search).get('returnTo');
  if (requested && canAccessAdminPath(requested, permissions)) return requested;
  return `/admin${firstAllowedAdminPath(permissions) || '/dashboard'}`;
}

export function AdminLoginPage({ session, verifySession }: { session: DisplaySession; verifySession: () => Promise<Session> }) {
  const { t } = useTranslation();
  const [mfaCode, setMfaCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [studentSession, setStudentSession] = useState(session.kind === 'student');
  const publicBase = (typeof import.meta !== 'undefined' && import.meta.env?.VITE_PUBLIC_WEB_URL || '').replace(/\/$/, '');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    // Initial session verification can revoke the request controller; wait before starting a new login.
    if (busy || session.kind === 'loading') return;
    setBusy(true);
    setMessage(null);
    setStudentSession(false);
    try {
      const response = await adminApiClient.request<{ data?: { authenticated?: boolean } }>('/auth/login', {
        method: 'POST', body: JSON.stringify({ email: email.trim(), password, rememberMe, ...(mfaCode ? { mfaCode } : {}) }),
      });
      if (!response.data?.authenticated) throw new Error('تعذر تأكيد جلسة الدخول.');
      setPassword('');
      const result = await verifySession();
      if (result.kind === 'authorized') {
        window.location.replace(loginDestination(result.permissions));
      } else if (result.kind === 'student') {
        setStudentSession(true);
        setMessage('هذا حساب طالب. يمكنك الانتقال إلى مساحة الطالب، ولا يملك هذا الحساب صلاحية إدارية.');
      } else if (result.kind === 'noAdmin') {
        setMessage('تم تسجيل الدخول، لكن لا توجد صلاحية إدارية مفعّلة لهذا الحساب.');
      } else {
        setMessage('تم الدخول، لكن تعذّر التحقق من صلاحيات الإدارة. حاول مجددًا.');
      }
    } catch (error) {
      setMessage(error instanceof Error && error.message.includes('MFA_REQUIRED') ? t('mfa_required') : error instanceof Error ? error.message : 'تعذر تسجيل الدخول.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <main dir="rtl" className="mn-login-shell flex items-center justify-center px-4 py-10 text-[#142B5F] font-['Cairo',sans-serif]">
      <div className="mn-login-card w-full max-w-md">
        <div className="mn-login-hero">
          <div className="relative z-10 flex items-center gap-3.5">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-[#F2CD78]/50 bg-white/12 p-1.5 backdrop-blur">
              <img src="/admin/brand/manaratak-logo.png" alt="MANARATAK" className="h-full w-full object-contain" />
            </div>
            <div>
              <h1 className="text-xl font-black text-white">دخول الإدارة</h1>
              <p className="mt-0.5 text-xs font-semibold text-[#DDEFF2]">للمالك والموظفين المخوّلين. استخدم حسابك الموجود.</p>
            </div>
          </div>
        </div>
        <div className="p-7">
          {(message || studentSession || session.kind === 'student' || session.kind === 'noAdmin') && (
            <div role="status" className="mb-5 rounded-xl border border-[#D6A43B]/40 bg-[#FBF9F4] p-3.5 text-xs font-bold text-[#7A540C]">
              {message || (studentSession || session.kind === 'student' ? 'الجلسة الحالية تخص طالبًا ولا تملك صلاحية إدارية.' : 'لا توجد صلاحية إدارية مفعّلة لهذه الجلسة.')}
              {(studentSession || session.kind === 'student') && <a className="mt-2 block font-extrabold text-[#0E7C86] underline" href={`${publicBase}/student`}>الذهاب إلى مساحة الطالب</a>}
            </div>
          )}
          <form onSubmit={submit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#142B5F]" htmlFor="admin-email">البريد الإلكتروني</label>
              <input id="admin-email" type="email" autoComplete="username" required value={email} onChange={event => setEmail(event.target.value)} className="w-full rounded-xl border border-[#142B5F]/15 bg-[#FAFBFD] p-3 text-sm font-semibold text-[#142B5F] focus:border-[#0E7C86] focus:outline-none" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#142B5F]" htmlFor="admin-password">كلمة المرور</label>
              <input id="admin-password" type="password" autoComplete="current-password" required value={password} onChange={event => setPassword(event.target.value)} className="w-full rounded-xl border border-[#142B5F]/15 bg-[#FAFBFD] p-3 text-sm font-semibold text-[#142B5F] focus:border-[#0E7C86] focus:outline-none" />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-extrabold text-[#142B5F]" htmlFor="admin-mfa-code">{t('mfa_code')}</label>
              <input id="admin-mfa-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={mfaCode} onChange={event => setMfaCode(event.target.value)} className="w-full rounded-xl border border-[#142B5F]/15 bg-[#FAFBFD] p-3 text-sm font-semibold text-[#142B5F] focus:border-[#0E7C86] focus:outline-none" />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#5C707C]"><input type="checkbox" className="h-4 w-4 accent-[#0E7C86]" checked={rememberMe} onChange={event => setRememberMe(event.target.checked)} /> تذكرني</label>
            <button type="submit" disabled={busy || session.kind === 'loading'} className="mn-login-submit w-full cursor-pointer rounded-xl p-3 text-sm font-extrabold disabled:opacity-60">{busy || session.kind === 'loading' ? 'جارٍ التحقق...' : 'دخول الإدارة'}</button>
          </form>
          <div className="mt-6 flex justify-between border-t border-[#142B5F]/8 pt-4 text-xs font-bold text-[#0E7C86]">
            <a href={`${publicBase}/login`} className="hover:underline">حساب الطالب واستعادة الدخول</a>
            <a href={publicBase || '/'} className="hover:underline">العودة للموقع الرئيسي</a>
          </div>
        </div>
      </div>
    </main>
  );
}
