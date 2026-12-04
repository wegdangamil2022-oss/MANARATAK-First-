import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  scholarshipCatalogApi,
  type BulkPublishScholarshipsResult,
} from '../../api/scholarshipCatalog';
import { useAdminAuthorization } from '../../security/AdminAuthorizationContext';
import { useTranslation } from '../../i18n/I18nProvider';

const BLOCKER_LABELS_AR: Record<string, string> = {
  SCHOLARSHIP_NOT_COMPLETE: 'الحقول الأساسية غير مكتملة',
  SCHOLARSHIP_SOURCE_NOT_VERIFIED: 'المصدر غير متحقق منه بعد (Verification pending)',
  SCHOLARSHIP_CANONICAL_LINKS_UNRESOLVED: 'توجد روابط مرجعية غير محلولة (الدولة/اللغة/العملة/الدرجة/التخصص)',
  SCHOLARSHIP_VERSION_REQUIRED: 'لا يوجد إصدار هيكلي معتمد للمنحة',
  SCHOLARSHIP_SPONSOR_CONTEXT_REQUIRED: 'بيانات الجهة الراعية غير مكتملة',
  SCHOLARSHIP_SPONSOR_UNIVERSITY_NOT_PUBLISHED: 'الجامعة الراعية غير منشورة بعد',
  SCHOLARSHIP_APPLICATION_CYCLE_REQUIRED: 'دورة التقديم غير مضبوطة',
  SCHOLARSHIP_MAJOR_NOT_PUBLISHED: 'أحد التخصصات المرتبطة غير منشور',
  SCHOLARSHIP_UNIVERSITY_NOT_PUBLISHED: 'إحدى الجامعات المرتبطة غير منشورة',
  SCHOLARSHIP_PROGRAM_NOT_ACTIVE_OR_OWNER_MISMATCH: 'البرنامج الأكاديمي المرتبط غير نشط أو غير متطابق',
  SCHOLARSHIP_OFFICIAL_SOURCE_REQUIRED: 'الرابط الرسمي HTTPS للمصدر مطلوب',
  SCHOLARSHIP_NOT_FOUND: 'لم يتم العثور على المنحة',
};

function translateBlocker(code: string | null, isArabic: boolean): string {
  if (!code) return '—';
  if (!isArabic) return code;
  if (BLOCKER_LABELS_AR[code]) return BLOCKER_LABELS_AR[code];
  const base = code.split(':')[0];
  return BLOCKER_LABELS_AR[base] ?? code;
}

export function ScholarshipBulkPublishPanel({
  onClose,
  onPublished,
}: {
  onClose: () => void;
  onPublished: () => void;
}) {
  const { language, dir } = useTranslation();
  const isArabic = language === 'ar';
  const tr = (ar: string, en: string) => (isArabic ? ar : en);
  const { hasPermission } = useAdminAuthorization();
  const canManage = hasPermission('admin:scholarships:manage');

  const [scope, setScope] = useState<'ALL_ELIGIBLE' | 'READY_TO_PUBLISH' | 'READY_TO_REVIEW'>(
    'ALL_ELIGIBLE',
  );
  const [reason, setReason] = useState(
    tr('نشر المنح المكتملة والمعتمدة للعرض في البوابة العامة', 'Bulk publish verified and ready scholarships'),
  );
  const [preview, setPreview] = useState<BulkPublishScholarshipsResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (!canManage) return;
    let active = true;
    setLoading(true);
    setError(null);
    void scholarshipCatalogApi
      .bulkPublish({ scope, dryRun: true, limit: 100 })
      .then((res) => {
        if (active) setPreview(res);
      })
      .catch((err: unknown) => {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : tr('تعذر فحص جاهزية المنح للنشر الجماعي.', 'Failed to preview bulk publish readiness.'),
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [canManage, scope, reloadTick, isArabic]);

  const handleConfirmPublish = async () => {
    if (!canManage || loading || executing || !preview || preview.eligibleCount === 0) return;
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 3) {
      setError(tr('أدخل سبب قرار النشر (3 أحرف على الأقل).', 'Enter a review reason (min 3 characters).'));
      return;
    }
    setExecuting(true);
    setError(null);
    try {
      const result = await scholarshipCatalogApi.bulkPublish(
        { scope, dryRun: false, limit: 100 },
        trimmedReason,
      );
      setPreview(result);
      if (result.publishedCount > 0) onPublished();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : tr('تعذر تنفيذ النشر الجماعي.', 'Failed to execute bulk publish.'),
      );
    } finally {
      setExecuting(false);
    }
  };

  if (!canManage) return null;

  return (
    <section
      dir={dir}
      aria-labelledby="bulk-publish-scholarships-title"
      className="rounded-3xl border border-[#142B5F]/15 bg-white p-5 sm:p-6 shadow-md space-y-4 font-['Cairo']"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#142B5F]/10 pb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="relative overflow-hidden flex h-9 w-9 items-center justify-center rounded-lg bg-[#142B5F] text-[#F2CD78] shadow-xs">
            <span className="pointer-events-none absolute top-0 right-0 h-2.5 w-2.5 bg-[#D6A43B] rounded-bl-[4px]" />
            <ShieldCheck className="h-4.5 w-4.5 relative z-10" />
          </div>
          <div>
            <h2 id="bulk-publish-scholarships-title" className="text-base font-black text-[#142B5F]">
              {tr('النشر الجماعي للمنح الجاهزة', 'Bulk Publish Ready Scholarships')}
            </h2>
            <p className="text-xs font-medium text-[#5C707C]">
              {tr(
                'يفحص الجاهزية والاعتماد والروابط المرجعية لكل منحة قبل نشرها بأثر تدقيقي كامل.',
                'Validates completeness, verification, and canonical links before publishing with full audit trails.',
              )}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#142B5F]/15 bg-[#F6F8FA] text-[#142B5F] hover:bg-white cursor-pointer"
          aria-label={tr('إغلاق', 'Close')}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              ['ALL_ELIGIBLE', tr('كل المؤهلة للنشر', 'All eligible')],
              ['READY_TO_PUBLISH', tr('جاهزة للنشر فقط', 'Ready to publish only')],
              ['READY_TO_REVIEW', tr('قيد المراجعة والمعتمدة', 'In review & verified')],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              disabled={loading || executing}
              onClick={() => setScope(value)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold border transition cursor-pointer ${
                scope === value
                  ? 'bg-[#142B5F] text-white border-[#142B5F]'
                  : 'bg-[#F6F8FA] text-[#5C707C] border-[#142B5F]/12 hover:border-[#0E7C86]/40 hover:text-[#142B5F]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={loading || executing}
          onClick={() => setReloadTick((v) => v + 1)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#0E7C86]/30 bg-[#F6F8FA] px-3.5 py-2 text-xs font-bold text-[#142B5F] hover:bg-white cursor-pointer disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 text-[#0E7C86] ${loading ? 'animate-spin' : ''}`} />
          <span>{tr('تحديث الفحص', 'Re-scan')}</span>
        </button>
      </div>

      {error && (
        <div
          role="alert"
          className="flex items-center gap-2 rounded-2xl border border-[#D6A43B]/40 bg-[#FBF9F4] p-3 text-xs font-bold text-[#142B5F]"
        >
          <AlertTriangle className="h-4 w-4 shrink-0 text-[#D6A43B]" />
          <span>{error}</span>
        </div>
      )}

      {loading && !preview ? (
        <div className="flex items-center justify-center gap-2 rounded-2xl bg-[#F6F8FA] p-8 text-xs font-bold text-[#5C707C]">
          <Loader2 className="h-5 w-5 animate-spin text-[#0E7C86]" />
          <span>{tr('جارٍ فحص جاهزية المنح للنشر...', 'Scanning scholarship publication readiness...')}</span>
        </div>
      ) : preview ? (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="rounded-2xl border border-[#142B5F]/10 bg-[#F6F8FA] p-3">
              <span className="block text-[11px] font-bold text-[#5C707C]">{tr('تم فحصها', 'Scanned')}</span>
              <strong className="mt-1 block text-xl font-black text-[#142B5F]">{preview.totalScanned}</strong>
            </div>
            <div className="rounded-2xl border border-[#0E7C86]/25 bg-[#F6F8FA] p-3">
              <span className="block text-[11px] font-bold text-[#5C707C]">
                {preview.dryRun ? tr('مؤهلة للنشر الفوري', 'Eligible now') : tr('تم نشرها بنجاح', 'Published now')}
              </span>
              <strong className="mt-1 block text-xl font-black text-[#0E7C86]">
                {preview.dryRun ? preview.eligibleCount : preview.publishedCount}
              </strong>
            </div>
            <div className="rounded-2xl border border-[#D6A43B]/30 bg-[#FBF9F4] p-3">
              <span className="block text-[11px] font-bold text-[#5C707C]">{tr('محجوبة بشروط الجاهزية', 'Blocked')}</span>
              <strong className="mt-1 block text-xl font-black text-[#142B5F]">{preview.blockedCount}</strong>
            </div>
            <div className="rounded-2xl border border-[#142B5F]/10 bg-[#F6F8FA] p-3">
              <span className="block text-[11px] font-bold text-[#5C707C]">{tr('أخطاء / تعارضات', 'Failed')}</span>
              <strong className="mt-1 block text-xl font-black text-[#142B5F]">{preview.failedCount}</strong>
            </div>
          </div>

          {preview.dryRun && (
            <div className="space-y-3 rounded-2xl border border-[#142B5F]/10 bg-[#F6F8FA] p-4">
              <label className="block">
                <span className="mb-1.5 block text-xs font-bold text-[#142B5F]">
                  {tr('سبب قرار النشر الجماعي (يُسجل في سجل التدقيق)', 'Bulk publication reason (recorded in audit log)')}
                </span>
                <input
                  type="text"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  maxLength={500}
                  className="h-10 w-full rounded-xl border border-[#142B5F]/15 bg-white px-3 text-xs font-semibold text-[#142B5F] outline-none focus:border-[#0E7C86]"
                />
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-[11px] font-medium text-[#5C707C]">
                  {preview.eligibleCount > 0
                    ? tr(
                        `سيتم نشر ${preview.eligibleCount} منحة مؤهلة وتخطي المحجوبة دون المساس بالمسودات غير المعتمدة.`,
                        `Will publish ${preview.eligibleCount} eligible scholarship(s) and leave blocked items untouched.`,
                      )
                    : tr(
                        'لا توجد منح مكتملة ومُتحقق منها جاهزة للنشر في هذا النطاق حالياً.',
                        'No verified & complete scholarships are eligible for publication in this scope right now.',
                      )}
                </p>

                <button
                  type="button"
                  disabled={executing || loading || preview.eligibleCount === 0 || reason.trim().length < 3}
                  onClick={() => void handleConfirmPublish()}
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-4 py-2 text-xs font-bold text-white shadow-sm hover:brightness-105 disabled:opacity-45 cursor-pointer"
                >
                  {executing ? (
                    <Loader2 className="h-4 w-4 animate-spin text-[#F2CD78]" />
                  ) : (
                    <Send className="h-4 w-4 text-[#F2CD78]" />
                  )}
                  <span>
                    {tr(
                      `تأكيد نشر ${preview.eligibleCount} منحة مؤهلة`,
                      `Publish ${preview.eligibleCount} eligible`,
                    )}
                  </span>
                </button>
              </div>
            </div>
          )}

          {!preview.dryRun && preview.publishedCount > 0 && (
            <div
              role="status"
              className="flex items-center gap-2 rounded-2xl border border-[#0E7C86]/30 bg-[#F6F8FA] p-3 text-xs font-bold text-[#0E7C86]"
            >
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {tr(
                  `تم نشر ${preview.publishedCount} منحة دراسية بنجاح وتحديث الكتالوج العام.`,
                  `Successfully published ${preview.publishedCount} scholarship(s) to the public catalog.`,
                )}
              </span>
            </div>
          )}

          {preview.items.length > 0 && (
            <div className="max-h-72 overflow-y-auto rounded-2xl border border-[#142B5F]/10">
              <table className="w-full text-start text-xs">
                <thead className="sticky top-0 bg-[#F6F8FA] text-[#142B5F] border-b border-[#142B5F]/10">
                  <tr>
                    <th className="p-2.5 text-start font-extrabold">{tr('المنحة', 'Scholarship')}</th>
                    <th className="p-2.5 text-start font-extrabold">{tr('الحالة', 'Status')}</th>
                    <th className="p-2.5 text-start font-extrabold">{tr('النتيجة / السبب', 'Outcome / Blocker')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#142B5F]/8 bg-white">
                  {preview.items.map((item) => (
                    <tr key={item.id}>
                      <td className="p-2.5 font-bold text-[#142B5F]">{item.displayName}</td>
                      <td className="p-2.5 font-semibold text-[#5C707C]">{item.status}</td>
                      <td className="p-2.5 font-semibold">
                        {item.outcome === 'ELIGIBLE' || item.outcome === 'PUBLISHED' ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[#DDEFF2]/85 px-2.5 py-0.5 text-[11px] font-bold text-[#0E7C86]">
                            <CheckCircle2 className="h-3 w-3" />
                            {item.outcome === 'PUBLISHED'
                              ? tr('تم النشر', 'Published')
                              : tr('مؤهلة للنشر', 'Eligible')}
                          </span>
                        ) : (
                          <span className="text-[11px] text-[#5C707C]">
                            {translateBlocker(item.blocker, isArabic)}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      ) : null}
    </section>
  );
}
