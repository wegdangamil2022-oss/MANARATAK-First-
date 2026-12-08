import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck2,
  FolderPlus,
  Loader2,
  MessageSquareWarning,
  RefreshCw,
} from 'lucide-react';
import {
  ApiClient as LiveApiClient,
  type StudentServiceDeliverableDto,
} from '../../api/client';
import { isLiveStudentAccountEnabled } from '../../config/studentAccountMode';
import { PreviewStudentApiClient } from './studentWorkspacePreviewApi';
import { formatAttachmentSize } from './supportAttachmentCodec';

const ActiveApi = isLiveStudentAccountEnabled() ? LiveApiClient : PreviewStudentApiClient;

/**
 * V9.0 Real Service Deliverables inside Request Details (Section 6.1.4).
 * Strictly fetches real delivery records from the server — NEVER fabricates files from COMPLETED status.
 */
export function StudentServiceDeliverablesSection({
  requestId,
  onOpenChat,
}: {
  requestId: string;
  onOpenChat?: () => void;
}) {
  const [deliverables, setDeliverables] = useState<StudentServiceDeliverableDto[]>([]);
  const [legacyItems, setLegacyItems] = useState<
    Array<{ id: string; artifactType: string; deliveredAt: string }>
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [revisionOpenId, setRevisionOpenId] = useState<string | null>(null);
  const [revisionReason, setRevisionReason] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [linkedDocIds, setLinkedDocIds] = useState<Record<string, boolean>>({});

  const loadDeliverables = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await ActiveApi.listMyServiceDeliverables(requestId);
      setDeliverables(res.data ?? []);
      setLegacyItems(res.legacyDeliverables ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل مخرجات الطلب حالياً.');
      setDeliverables([]);
      setLegacyItems([]);
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void loadDeliverables();
  }, [loadDeliverables]);

  const handleDownload = async (item: StudentServiceDeliverableDto) => {
    setBusyId(item.id);
    setError(null);
    try {
      await ActiveApi.downloadMyServiceDeliverable(requestId, item.id, item.filename);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تنزيل المخرج.');
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmReceipt = async (item: StudentServiceDeliverableDto) => {
    setBusyId(item.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await ActiveApi.confirmMyServiceDeliverableReceipt(requestId, item.id);
      setDeliverables((prev) => prev.map((d) => (d.id === item.id ? res.data : d)));
      setFeedback(`تم تأكيد استلام «${item.filename}» بنجاح.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تأكيد الاستلام.');
    } finally {
      setBusyId(null);
    }
  };

  const handleRequestRevision = async (item: StudentServiceDeliverableDto) => {
    const clean = revisionReason.trim();
    if (clean.length < 4) {
      setError('يرجى توضيح سبب طلب التصحيح (4 أحرف على الأقل).');
      return;
    }
    setBusyId(item.id);
    setError(null);
    setFeedback(null);
    try {
      const res = await ActiveApi.requestMyServiceDeliverableRevision(requestId, item.id, clean);
      setDeliverables((prev) => prev.map((d) => (d.id === item.id ? res.data : d)));
      setRevisionOpenId(null);
      setRevisionReason('');
      setFeedback('تم إرسال طلب التصحيح وتوثيقه في محادثتك الموحدة مع فريق منارتك.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال طلب التصحيح.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLinkToDocuments = async (item: StudentServiceDeliverableDto) => {
    setBusyId(item.id);
    setError(null);
    setFeedback(null);
    try {
      await ActiveApi.linkMyDeliverableToDocuments(requestId, item.id);
      setLinkedDocIds((prev) => ({ ...prev, [item.id]: true }));
      setFeedback(`تم حفظ «${item.filename}» بالمرجع داخل مركز مستنداتي بنجاح.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ المخرج في مستنداتي.');
    } finally {
      setBusyId(null);
    }
  };

  const handleLegacyDownload = async (artifactId: string) => {
    setBusyId(artifactId);
    try {
      const grant = await ActiveApi.getMyServiceDeliveryGrant(requestId, artifactId);
      if (grant?.url) window.open(grant.url, '_blank', 'noopener,noreferrer');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر فتح الملف.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/80 p-3 space-y-2.5">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-lg bg-[#0E7C86] text-white">
            <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
          </span>
          <div>
            <h4 className="text-[11.5px] sm:text-[12.5px] font-bold text-[#142B5F] dark:text-white">
              مخرجات الخدمة واستلام الملفات
            </h4>
            <p className="text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
              يعرض فقط الملفات والمخرجات المسلمة رسمياً من فريق منارتك
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void loadDeliverables()}
          aria-label="تحديث المخرجات"
          className="grid h-7 w-7 place-items-center rounded-lg border border-[#142B5F]/12 bg-white dark:bg-[#10264A] text-[#0E7C86] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-rose-300/60 bg-rose-50/80 dark:bg-rose-950/30 px-2.5 py-1.5 text-[12px] font-bold text-rose-800 dark:text-rose-200">
          {error}
        </div>
      )}

      {feedback && (
        <div className="rounded-lg border border-[#0E7C86]/35 bg-[#0E7C86]/10 px-2.5 py-1.5 text-[12px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
          {feedback}
        </div>
      )}

      {loading ? (
        <div className="py-4 flex items-center justify-center gap-2 text-[12px] font-bold text-[#5C707C]">
          <Loader2 className="h-4 w-4 animate-spin text-[#0E7C86]" />
          <span>جارٍ التحقق من المخرجات المتاحة...</span>
        </div>
      ) : deliverables.length === 0 && legacyItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-white/80 dark:bg-[#10264A]/60 p-3 text-center">
          <p className="text-[12px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            لا توجد مخرجات أو ملفات مسلّمة رسمياً لهذا الطلب بعد. ستظهر هنا فور رفعها ونشرها من فريق منارتك.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {deliverables.map((item) => (
            <article
              key={item.id}
              className="rounded-xl border border-[#DFC276]/45 bg-[#FCFAF3] dark:bg-[#10264A] dark:border-[#DFC276]/30 p-3 space-y-2"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                    <span>إصدار v{item.version}</span>
                    <span>·</span>
                    <span>{item.artifactType}</span>
                    {item.byteSize > 0 && (
                      <>
                        <span>·</span>
                        <span className="tabular-nums">{formatAttachmentSize(item.byteSize)}</span>
                      </>
                    )}
                  </div>
                  <h5 className="mt-0.5 text-[11.5px] font-bold text-[#142B5F] dark:text-white break-words">
                    {item.filename}
                  </h5>
                  {item.notes && (
                    <p className="mt-0.5 text-[11.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                      {item.notes}
                    </p>
                  )}
                  {item.sessionDetails && (
                    <div className="mt-1.5 rounded-lg border border-[#0E7C86]/25 bg-white dark:bg-[#0B1529] p-2 space-y-1 text-[11.5px]">
                      <p className="font-bold text-[#142B5F] dark:text-white inline-flex items-center gap-1">
                        <CalendarClock className="h-3.5 w-3.5 text-[#0E7C86]" />
                        <span>تفاصيل الجلسة / المخرج التفاعلي</span>
                      </p>
                      {typeof item.sessionDetails.scheduledAt === 'string' && (
                        <p className="text-[#5C707C] dark:text-[#9BB4C7]">
                          الموعد:{' '}
                          <strong className="text-[#142B5F] dark:text-white">
                            {new Date(item.sessionDetails.scheduledAt).toLocaleString('ar')}
                          </strong>
                          {typeof item.sessionDetails.timezone === 'string'
                            ? ` (${item.sessionDetails.timezone})`
                            : ''}
                        </p>
                      )}
                      {typeof item.sessionDetails.instructions === 'string' && (
                        <p className="text-[#5C707C] dark:text-[#9BB4C7]">
                          {item.sessionDetails.instructions}
                        </p>
                      )}
                      {typeof item.sessionDetails.meetingUrl === 'string' &&
                        /^https?:\/\//i.test(item.sessionDetails.meetingUrl) && (
                          <a
                            href={item.sessionDetails.meetingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline"
                          >
                            <span>فتح رابط الجلسة</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                    </div>
                  )}
                  <span className="mt-1 block text-[11px] text-[#5C707C] dark:text-[#9BB4C7]">
                    تاريخ التسليم:{' '}
                    {new Date(item.deliveredAt).toLocaleDateString('ar', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </span>
                </div>

                {item.receiptConfirmedAt ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#0E7C86]/15 px-2.5 py-1 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                    <CheckCircle2 className="h-3 w-3" />
                    <span>تم تأكيد الاستلام</span>
                  </span>
                ) : item.revisionRequestedAt ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-950/50 px-2.5 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                    <MessageSquareWarning className="h-3 w-3" />
                    <span>بانتظار مراجعة التصحيح</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#142B5F] px-2.5 py-1 text-[11px] font-bold text-white">
                    <span>جاهز للاستلام</span>
                  </span>
                )}
              </div>

              <div className="pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20 flex flex-wrap items-center gap-1.5">
                {Boolean(item.attachmentId) && item.byteSize > 0 && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleDownload(item)}
                    className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-2.5 text-[11.5px] font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    <Download className="h-3 w-3" />
                    <span>عرض / تحميل آمن</span>
                  </button>
                )}

                {Boolean(item.attachmentId) && item.byteSize > 0 && (
                  <button
                    type="button"
                    disabled={busyId === item.id || Boolean(item.linkedDocumentId || linkedDocIds[item.id])}
                    onClick={() => void handleLinkToDocuments(item)}
                    className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/30 bg-white dark:bg-[#0B1529] px-2.5 text-[11.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer disabled:opacity-60"
                  >
                    <FolderPlus className="h-3 w-3" />
                    <span>
                      {item.linkedDocumentId || linkedDocIds[item.id]
                        ? 'محفوظ في مستنداتي'
                        : 'حفظ في مستنداتي'}
                    </span>
                  </button>
                )}

                {!item.receiptConfirmedAt && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() => void handleConfirmReceipt(item)}
                    className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#142B5F] hover:bg-[#0E7C86] px-2.5 text-[11.5px] font-bold text-white cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="h-3 w-3" />
                    <span>تأكيد الاستلام</span>
                  </button>
                )}

                {!item.receiptConfirmedAt && (
                  <button
                    type="button"
                    onClick={() =>
                      setRevisionOpenId((cur) => (cur === item.id ? null : item.id))
                    }
                    className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/20 dark:border-white/20 bg-white dark:bg-[#0B1529] px-2.5 text-[11.5px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
                  >
                    <MessageSquareWarning className="h-3 w-3 text-[#0E7C86]" />
                    <span>طلب تصحيح</span>
                  </button>
                )}

                {onOpenChat && (
                  <button
                    type="button"
                    onClick={onOpenChat}
                    className="mr-auto text-[11.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
                  >
                    مراسلة منارتك
                  </button>
                )}
              </div>

              {revisionOpenId === item.id && (
                <div className="pt-2 space-y-1.5">
                  <textarea
                    rows={2}
                    value={revisionReason}
                    onChange={(e) => setRevisionReason(e.target.value)}
                    placeholder="اكتب ملاحظتك أو التعديل المطلوب على هذا المخرج..."
                    className="w-full rounded-lg border border-[#142B5F]/15 bg-white dark:bg-[#0B1529] px-2.5 py-1.5 text-[12px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                  />
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => setRevisionOpenId(null)}
                      className="rounded-lg px-2.5 py-1 text-[11.5px] font-bold text-[#5C707C] cursor-pointer"
                    >
                      إلغاء
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleRequestRevision(item)}
                      className="rounded-lg bg-[#142B5F] px-3 py-1 text-[11.5px] font-bold text-white cursor-pointer disabled:opacity-50"
                    >
                      إرسال طلب التصحيح
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}

          {legacyItems.map((leg) => (
            <div
              key={leg.id}
              className="flex items-center justify-between gap-2 rounded-xl border border-[#142B5F]/12 bg-white dark:bg-[#10264A] px-3 py-2"
            >
              <div>
                <p className="text-[11px] font-bold text-[#142B5F] dark:text-white">
                  {leg.artifactType}
                </p>
                <span className="text-[11px] text-[#5C707C]">
                  {new Date(leg.deliveredAt).toLocaleDateString('ar')}
                </span>
              </div>
              <button
                type="button"
                disabled={busyId === leg.id}
                onClick={() => void handleLegacyDownload(leg.id)}
                className="rounded-lg bg-[#0E7C86] px-2.5 py-1 text-[11.5px] font-bold text-white cursor-pointer"
              >
                فتح الملف
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
