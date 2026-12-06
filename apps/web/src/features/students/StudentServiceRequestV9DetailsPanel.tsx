import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  ClipboardCheck,
  Compass,
  CreditCard,
  Layers,
  Loader2,
  XCircle,
} from 'lucide-react';
import { ApiClient as LiveApiClient, type StudentServiceRequestDto } from '../../api/client';
import { isLiveStudentAccountEnabled } from '../../config/studentAccountMode';
import { PreviewStudentApiClient } from './studentWorkspacePreviewApi';

const ActiveApi = isLiveStudentAccountEnabled() ? LiveApiClient : PreviewStudentApiClient;

const STAGE_STEPS = [
  { key: 'REQUESTED', label: 'استلام الطلب' },
  { key: 'UNDER_REVIEW', label: 'المراجعة' },
  { key: 'QUOTED', label: 'عرض السعر / التأكيد' },
  { key: 'IN_PROGRESS', label: 'التنفيذ' },
  { key: 'READY_FOR_DELIVERY', label: 'التسليم' },
  { key: 'COMPLETED', label: 'مكتمل' },
];

function resolveStageIndex(status: string): number {
  const s = status.toUpperCase();
  if (s === 'COMPLETED' || s === 'FULFILLED') return 5;
  if (s === 'READY_FOR_DELIVERY') return 4;
  if (s === 'IN_PROGRESS' || s === 'PROCESSING') return 3;
  if (s === 'QUOTED' || s === 'AWAITING_PAYMENT' || s === 'ACCEPTED') return 2;
  if (s === 'UNDER_REVIEW' || s === 'IN_REVIEW' || s === 'AWAITING_INFO' || s === 'WAITING_STUDENT')
    return 1;
  return 0;
}

const REQ_REVIEW_STATUS_AR: Record<string, { label: string; cls: string }> = {
  APPROVED: { label: 'معتمد', cls: 'bg-[#0E7C86]/15 text-[#0E7C86] dark:text-[#38C6D4]' },
  REJECTED: { label: 'مرفوض', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-950/50 dark:text-rose-200' },
  REPLACEMENT_REQUESTED: {
    label: 'يلزم استبدال',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
  },
  REPLACEMENT_REQUIRED: {
    label: 'يلزم استبدال',
    cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200',
  },
  SUBMITTED: { label: 'تم الإرفاق', cls: 'bg-[#142B5F]/10 text-[#142B5F] dark:text-white' },
  MISSING: { label: 'مستند ناقص', cls: 'bg-amber-100/80 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200' },
  PENDING: { label: 'بانتظار الإرفاق', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200' },
};

const SUB_ITEM_STATUS_AR: Record<string, string> = {
  REQUESTED: 'تم الاستلام',
  PENDING: 'بانتظار البدء',
  UNDER_REVIEW: 'قيد المراجعة',
  IN_PROGRESS: 'قيد التنفيذ',
  READY_FOR_DELIVERY: 'جاهز للتسليم',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغى',
};

const SUB_ITEM_PRICING_AR: Record<string, string> = {
  FREE: 'مجانية',
  FIXED: 'سعر ثابت',
  QUOTE_REQUIRED: 'حسب عرض السعر',
};

const OPPORTUNITY_KIND_AR: Record<string, string> = {
  SCHOLARSHIP: 'منحة دراسية',
  UNIVERSITY_ADMISSION: 'قبول جامعي',
  EXCHANGE: 'تبادل أكاديمي',
  FELLOWSHIP: 'زمالة',
};

function formatMinor(minor: number, currency: string): string {
  return `${(minor / 100).toFixed(2)} ${currency || 'USD'}`;
}

export function StudentServiceRequestV9DetailsPanel({
  request,
  onOpenJourney,
  onQuoteDecided,
}: {
  request: StudentServiceRequestDto;
  onOpenJourney?: () => void;
  onQuoteDecided?: () => void;
}) {
  const [details, setDetails] = useState<
    Awaited<ReturnType<typeof LiveApiClient.getMyServiceRequestV9Details>> | null
  >(null);
  const [loading, setLoading] = useState(true);
  const [deciding, setDeciding] = useState(false);
  const [decisionMsg, setDecisionMsg] = useState<string | null>(null);
  const [decisionErr, setDecisionErr] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ActiveApi.getMyServiceRequestV9Details(request.id);
      setDetails(res);
    } catch {
      setDetails(null);
    } finally {
      setLoading(false);
    }
  }, [request.id]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleQuoteDecision = async (quoteId: string, decision: 'ACCEPTED' | 'DECLINED') => {
    setDeciding(true);
    setDecisionErr(null);
    setDecisionMsg(null);
    try {
      await ActiveApi.decideMyServiceRequestQuote(request.id, quoteId, decision);
      setDecisionMsg(
        decision === 'ACCEPTED'
          ? 'تم اعتماد عرض السعر بنجاح وسيبدأ الفريق استكمال الخطوات التالية.'
          : 'تم تسجيل رفضك لعرض السعر وإشعار فريق منارتك.',
      );
      await load();
      onQuoteDecided?.();
    } catch (err) {
      setDecisionErr(err instanceof Error ? err.message : 'تعذر تسجيل قرارك على عرض السعر.');
    } finally {
      setDeciding(false);
    }
  };

  const activeStageIdx = resolveStageIndex(request.status);
  const isCancelled = request.status.toUpperCase() === 'CANCELLED';

  return (
    <div className="space-y-3">
      {/* Execution Stage Stepper */}
      <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2 text-[10.5px] font-bold text-[#142B5F] dark:text-white">
          <span>مراحل تنفيذ الطلب</span>
          {isCancelled && <span className="text-rose-700 dark:text-rose-300">تم إلغاء الطلب</span>}
        </div>
        <ol className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
          {STAGE_STEPS.map((st, idx) => {
            const done = !isCancelled && idx < activeStageIdx;
            const current = !isCancelled && idx === activeStageIdx;
            return (
              <li
                key={st.key}
                className={`rounded-lg border px-2 py-1.5 text-center text-[9.5px] font-bold ${
                  current
                    ? 'border-[#0E7C86] bg-[#0E7C86] text-white'
                    : done
                      ? 'border-[#0E7C86]/35 bg-[#0E7C86]/12 text-[#0E7C86] dark:text-[#38C6D4]'
                      : 'border-[#142B5F]/10 bg-white dark:bg-[#10264A] text-[#5C707C] dark:text-[#9BB4C7]'
                }`}
              >
                {st.label}
              </li>
            );
          })}
        </ol>
      </div>

      {loading && (
        <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#5C707C]">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#0E7C86]" />
          <span>جارٍ تحميل عرض السعر والخدمات الفرعية والمستندات المرتبطة...</span>
        </div>
      )}

      {/* Linked Academic Application */}
      {details?.applicationLink && (
        <div className="rounded-xl border border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/80 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-start gap-2 min-w-0">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white">
              <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] font-bold text-[#142B5F] dark:text-white">
                مرتبط بملف {OPPORTUNITY_KIND_AR[details.applicationLink.opportunityKind] || 'تقديم أكاديمي'}
                {details.applicationLink.opportunityTitle ? ` — ${details.applicationLink.opportunityTitle}` : ''} في «رحلتي الدراسية»
              </p>
              <p className="text-[9.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                تبقى حالة التقديم الأكاديمي مستقلة عن حالة طلب الخدمة ({details.applicationLink.tracker?.stage || 'نشط'})
                {details.applicationLink.cycleId ? ` · الدورة: ${details.applicationLink.cycleId}` : ''}.
              </p>
            </div>
          </div>
          {onOpenJourney && (
            <button
              type="button"
              onClick={onOpenJourney}
              className="rounded-lg bg-[#142B5F] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
            >
              فتح تقديماتي
            </button>
          )}
        </div>
      )}

      {/* Active Quote with Transparent Manaratak vs External Fees Breakdown + Accept/Decline */}
      {details?.activeQuote && (
        <div className="rounded-xl border border-[#DFC276]/55 bg-[#FCFAF3] dark:bg-[#10264A] dark:border-[#DFC276]/35 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#142B5F] dark:text-white">
              <CreditCard className="h-4 w-4 text-[#0E7C86]" aria-hidden="true" />
              <span>عرض السعر التفصيلي (الإصدار v{details.activeQuote.version})</span>
            </div>
            <span className="rounded-full bg-[#142B5F] px-2.5 py-0.5 text-[9.5px] font-bold text-white">
              {details.activeQuote.status === 'ACCEPTED'
                ? 'معتمد منك'
                : details.activeQuote.status === 'DECLINED'
                  ? 'مرفوض'
                  : 'بانتظار قرارك'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 text-[10px]">
            <div className="rounded-lg bg-white dark:bg-[#0B1529] p-2 border border-[#142B5F]/10">
              <span className="block text-[#5C707C]">رسوم منارتك</span>
              <strong className="text-[#142B5F] dark:text-white tabular-nums">
                {formatMinor(details.activeQuote.manaratakFeeMinor, details.activeQuote.currencyCode)}
              </strong>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#0B1529] p-2 border border-[#142B5F]/10">
              <span className="block text-[#5C707C]">رسوم جهات خارجية</span>
              <strong className="text-[#142B5F] dark:text-white tabular-nums">
                {formatMinor(details.activeQuote.externalFeeMinor, details.activeQuote.currencyCode)}
              </strong>
            </div>
            <div className="rounded-lg bg-white dark:bg-[#0B1529] p-2 border border-[#0E7C86]/30">
              <span className="block text-[#0E7C86]">الإجمالي الكلي</span>
              <strong className="text-[#0E7C86] dark:text-[#38C6D4] tabular-nums">
                {formatMinor(details.activeQuote.totalMinor, details.activeQuote.currencyCode)}
              </strong>
            </div>
          </div>

          {details.activeQuote.lineItems?.length > 0 && (
            <ul className="space-y-1 text-[10px]">
              {details.activeQuote.lineItems.map((li, idx) => (
                <li
                  key={idx}
                  className="flex items-center justify-between rounded-lg bg-white/80 dark:bg-[#0B1529]/70 px-2.5 py-1"
                >
                  <span className="font-semibold text-[#142B5F] dark:text-white">
                    {li.label}{' '}
                    <span className="text-[9px] text-[#5C707C]">
                      ({li.kind === 'EXTERNAL_FEE' ? 'رسوم خارجية' : 'رسوم منارتك'})
                    </span>
                  </span>
                  <strong className="tabular-nums text-[#142B5F] dark:text-white">
                    {formatMinor(li.amountMinor, details.activeQuote!.currencyCode)}
                  </strong>
                </li>
              ))}
            </ul>
          )}

          {details.activeQuote.notes && (
            <p className="text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
              {details.activeQuote.notes}
            </p>
          )}

          {decisionMsg && (
            <p className="text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">{decisionMsg}</p>
          )}
          {decisionErr && (
            <p role="alert" className="text-[10.5px] font-bold text-rose-700 dark:text-rose-300">
              {decisionErr}
            </p>
          )}

          {details.activeQuote.status === 'PROPOSED' && (
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <button
                type="button"
                disabled={deciding}
                onClick={() => void handleQuoteDecision(details.activeQuote!.id, 'ACCEPTED')}
                className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-3 text-[10.5px] font-bold text-white cursor-pointer disabled:opacity-50"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>الموافقة على عرض السعر</span>
              </button>
              <button
                type="button"
                disabled={deciding}
                onClick={() => void handleQuoteDecision(details.activeQuote!.id, 'DECLINED')}
                className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-rose-300 bg-white dark:bg-[#0B1529] px-3 text-[10.5px] font-bold text-rose-700 dark:text-rose-300 cursor-pointer disabled:opacity-50"
              >
                <XCircle className="h-3.5 w-3.5" />
                <span>رفض العرض</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Sub-Services / Add-ons attached under this Parent Request */}
      {details && details.subItems.length > 0 && (
        <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-1.5">
          <h5 className="flex items-center gap-1.5 text-[11px] font-bold text-[#142B5F] dark:text-white">
            <Layers className="h-3.5 w-3.5 text-[#0E7C86]" aria-hidden="true" />
            <span>الخدمات الفرعية المرتبطة بهذا الطلب ({details.subItems.length})</span>
          </h5>
          <div className="space-y-1.5">
            {details.subItems.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#142B5F]/10 bg-white dark:bg-[#10264A] px-2.5 py-2 text-[10.5px]"
              >
                <div>
                  <strong className="text-[#142B5F] dark:text-white">{sub.serviceTitle}</strong>
                  <span className="block text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                    الحالة: {SUB_ITEM_STATUS_AR[sub.status] || sub.status} · التسعير:{' '}
                    {SUB_ITEM_PRICING_AR[sub.pricingMode] || sub.pricingMode}
                    {sub.externalFeeMinor > 0
                      ? ` · رسوم خارجية: ${formatMinor(sub.externalFeeMinor, sub.currencyCode)}`
                      : ''}
                  </span>
                  {sub.deliverable && (
                    <span className="mt-0.5 inline-block rounded bg-[#0E7C86]/12 px-1.5 py-0.5 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                      مخرج مسلَّم: {sub.deliverable.filename} (v{sub.deliverable.version})
                    </span>
                  )}
                </div>
                {sub.manaratakFeeMinor > 0 && (
                  <strong className="tabular-nums text-[#0E7C86]">
                    {formatMinor(sub.manaratakFeeMinor, sub.currencyCode)}
                  </strong>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Requirement Reviews Statuses */}
      {details && details.requirementReviews.length > 0 && (
        <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-1.5">
          <h5 className="flex items-center gap-1.5 text-[11px] font-bold text-[#142B5F] dark:text-white">
            <ClipboardCheck className="h-3.5 w-3.5 text-[#0E7C86]" aria-hidden="true" />
            <span>حالة مراجعة المتطلبات والمستندات ({details.requirementReviews.length})</span>
          </h5>
          <div className="space-y-1.5">
            {details.requirementReviews.map((rev) => {
              const badge = REQ_REVIEW_STATUS_AR[rev.status] || REQ_REVIEW_STATUS_AR.PENDING;
              return (
                <div
                  key={rev.id}
                  className="flex flex-wrap items-start justify-between gap-2 rounded-lg border border-[#142B5F]/10 bg-white dark:bg-[#10264A] px-2.5 py-2 text-[10.5px]"
                >
                  <div className="min-w-0">
                    <strong className="text-[#142B5F] dark:text-white">{rev.requirementLabel}</strong>
                    {rev.documentTitle && (
                      <p className="mt-0.5 text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                        المستند المربوط: {rev.documentTitle}
                        {rev.documentVersion ? ` (v${rev.documentVersion})` : ''}
                        {rev.documentValidityStatus === 'EXPIRED' ? ' · منتهي الصلاحية' : ''}
                        {rev.sharingRevoked ? ' · تم سحب مشاركة المستند' : ''}
                      </p>
                    )}
                    {rev.reviewReason && (
                      <p className="mt-0.5 text-[9.5px] font-medium text-amber-800 dark:text-amber-200">
                        ملاحظة المراجع: {rev.reviewReason}
                      </p>
                    )}
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[9.5px] font-bold ${badge.cls}`}>
                    {badge.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
