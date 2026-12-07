import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, Eye, RefreshCw, ShieldCheck } from 'lucide-react';
import { ApiClient } from '../../api/client';
import { OfficialCertificateViewer } from '../certificates/OfficialCertificateViewer';

export function CourseCompletionCertificate({
  courseId,
  locale,
  courseDisplayName,
}: {
  courseId: string;
  locale: string;
  courseDisplayName?: string;
}) {
  const ar = locale === 'ar';
  const tr = (a: string, b: string) => (ar ? a : b);
  const [state, setState] =
    useState<Awaited<ReturnType<typeof ApiClient.getStudentCourseCertificateStatus>>>();
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);
  const [showOfficial, setShowOfficial] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      setState(await ApiClient.getStudentCourseCertificateStatus(courseId));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, [courseId]);

  useEffect(() => {
    setState(undefined);
    void load();
  }, [load]);

  // Automatically poll briefly while the background certificate worker issues the signed certificate.
  useEffect(() => {
    if (state?.status !== 'NOT_ISSUED') return;
    let attempts = 0;
    const timer = window.setInterval(() => {
      attempts += 1;
      if (attempts > 10) {
        window.clearInterval(timer);
        return;
      }
      void load();
    }, 3000);
    return () => window.clearInterval(timer);
  }, [state?.status, load]);

  const labels: Record<string, string> = {
    NOT_COMPLETED: tr('لم يثبت إكمال الدورة بعد.', 'Course completion has not been recorded.'),
    NOT_ELIGIBLE: tr(
      'لم يسجل النظام استحقاق شهادة لهذه الدورة.',
      'No certificate entitlement is recorded for this course.',
    ),
    NOT_ISSUED: tr(
      'تم تسجيل الإكمال بنجاح؛ جارٍ إصدار الشهادة وتوقيعها رقمياً وتجهيز رمز الـ QR…',
      'Completion recorded; your signed certificate and QR verification code are being issued…',
    ),
    ACTIVE: tr(
      'مبارك! شهادتك الرسمية فعّالة وموثّقة ومتاحة للعرض والطباعة وفي حساب الطالب.',
      'Congratulations! Your official verified certificate is active and ready to view, print, or access in your student account.',
    ),
    REVOKED: tr(
      'الشهادة مبطلة. راجع التفاصيل في حسابك.',
      'The certificate is revoked. Review details in your account.',
    ),
    EXPIRED: tr('انتهت صلاحية الشهادة.', 'The certificate has expired.'),
    ARCHIVED: tr('الشهادة مؤرشفة.', 'The certificate is archived.'),
  };

  const issued = state?.status === 'ACTIVE' && state.certificate ? state.certificate : null;
  const verifyPath = issued?.verificationCode
    ? `/${locale}/certificates/verify?code=${encodeURIComponent(issued.verificationCode)}`
    : null;
  const verificationUrl =
    issued?.verificationUrl ||
    (issued?.verificationCode && typeof window !== 'undefined'
      ? `${window.location.origin}/certificates/verify?code=${encodeURIComponent(issued.verificationCode)}`
      : undefined);

  return (
    <section
      dir={ar ? 'rtl' : 'ltr'}
      className="relative overflow-hidden rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] p-4 sm:p-5 md:p-6 shadow-[0_2px_14px_rgba(20,43,95,0.05)] font-['Cairo',sans-serif]"
    >
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#142B5F] via-[#DFC276] to-[#0E7C86]"
      />

      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-[#142B5F] via-[#153B75] to-[#0E7C86] text-[#DFC276] shadow-sm">
            {issued ? <CheckCircle2 className="h-5 w-5" /> : <Award className="h-5 w-5" />}
          </span>
          <div className="text-start">
            <h2 className="text-[13.5px] sm:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
              {issued ? tr('شهادتك الرسمية جاهزة!', 'Your Official Certificate Is Ready!') : tr('اكتملت الدورة', 'Course Completed')}
            </h2>
            <p role="status" className="mt-0.5 text-[11px] sm:text-[12px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
              {loading && !state
                ? tr('جارٍ قراءة حالة الشهادة…', 'Reading certificate status…')
                : error
                  ? tr(
                      'تعذرت قراءة حالة الشهادة؛ لا يمكن تأكيد الإصدار الآن.',
                      'Certificate status is unavailable; issuance cannot be confirmed.',
                    )
                  : state
                    ? labels[state.status] ?? tr('راجع حالة الشهادة في حسابك.', 'Review the certificate status in your account.')
                    : ''}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void load()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-1.5 text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86]/50 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 text-[#0E7C86] ${loading ? 'animate-spin' : ''}`} />
            <span>{tr('تحديث الحالة', 'Refresh')}</span>
          </button>

          {verifyPath && (
            <Link
              to={verifyPath}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#0E7C86]/35 bg-[#DDEFF2]/55 dark:bg-[#0E7C86]/20 px-3 py-1.5 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:opacity-90"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>{tr('صفحة التحقق (QR)', 'QR Verification')}</span>
            </Link>
          )}

          <Link
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-3.5 py-1.5 text-[11px] font-bold text-white hover:opacity-95"
            to={`/${locale}/student?tab=LEARNING#certificates`}
          >
            <Award className="h-3.5 w-3.5 text-[#DFC276]" />
            <span>{tr('شهاداتي في حساب الطالب', 'My Certificates')}</span>
          </Link>
        </div>
      </div>

      {issued && (
        <div className="mt-4 space-y-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-[12px]">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[#5C707C] dark:text-[#9BB4C7]">
              <span>
                {tr('رقم الشهادة:', 'Certificate No.:')}{' '}
                <strong className="font-mono font-bold text-[#142B5F] dark:text-[#F1F5F9]" dir="ltr">
                  {issued.serialNumber}
                </strong>
              </span>
              {issued.grade && (
                <span>
                  {tr('الدرجة المحققة:', 'Score:')}{' '}
                  <strong className="font-bold text-[#0E7C86] dark:text-[#38C6D4]">{issued.grade}</strong>
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowOfficial((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#142B5F]/15 px-2.5 py-1 text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9] hover:border-[#0E7C86]/50 cursor-pointer"
            >
              <Eye className="h-3.5 w-3.5 text-[#0E7C86]" />
              <span>
                {showOfficial
                  ? tr('إخفاء المعاينة', 'Hide Preview')
                  : tr('معاينة الشهادة الرسمية', 'Preview Official Certificate')}
              </span>
            </button>
          </div>

          {showOfficial && (
            <OfficialCertificateViewer
              locale={ar ? 'ar' : 'en'}
              studentName={issued.recipientDisplayName || ''}
              studentNameAr={issued.recipientDisplayNames?.ar}
              studentNameEn={issued.recipientDisplayNames?.en}
              courseName={issued.achievementDisplayName || courseDisplayName || ''}
              courseNameAr={issued.achievementDisplayNames?.ar}
              courseNameEn={issued.achievementDisplayNames?.en}
              issueDate={issued.issuedAt}
              certificateNumber={issued.serialNumber}
              verificationUrl={verificationUrl}
            />
          )}
        </div>
      )}
    </section>
  );
}
