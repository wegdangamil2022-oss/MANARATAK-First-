import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  BellPlus,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  CreditCard,
  Download,
  FileCheck2,
  Layers,
  Loader2,
  MessageSquare,
  Plus,
  RefreshCw,
  Send,
  Upload,
  X,
} from 'lucide-react';
import { adminApiClient, createAdminIdempotencyKey } from '../api/client';
import { useAdminAuthorization } from '../security/AdminAuthorizationContext';

export type AdminDeliveryMode =
  | 'CHAT_ONLY'
  | 'OFFICIAL_DELIVERY_ONLY'
  | 'OFFICIAL_DELIVERY_AND_CHAT';

export interface AdminUnifiedThreadMessage {
  id: string;
  caseId: string;
  authorId: string;
  authorKind: 'STUDENT' | 'AGENT';
  visibility: 'PUBLIC' | 'INTERNAL';
  body: string;
  createdAt: string;
  contextCard?: {
    cardKind: string;
    serviceRequestId?: string | null;
    serviceRequestPublicId?: string | null;
    serviceTitle?: string | null;
    filename?: string | null;
  } | null;
}

export interface AdminUnifiedThread {
  studentId: string;
  studentDisplayName: string | null;
  studentEmail?: string | null;
  permanentCaseId: string;
  permanentCasePublicId: string;
  studentUnreadCount: number;
  staffUnreadCount: number;
  messages: AdminUnifiedThreadMessage[];
}

export interface AdminServiceDeliverable {
  id: string;
  requestId: string;
  attachmentId: string;
  artifactType: string;
  version: number;
  filename: string;
  mimeType: string;
  byteSize: number;
  deliveryMode: AdminDeliveryMode;
  notes: string | null;
  deliveredBy: string;
  deliveredAt: string;
  receiptConfirmedAt: string | null;
  revisionRequestedAt: string | null;
  revisionReason: string | null;
  messageId?: string | null;
  sessionDetails?: Record<string, unknown> | null;
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      resolve(comma >= 0 ? result.slice(comma + 1) : result);
    };
    reader.onerror = () => reject(new Error('تعذر قراءة الملف المختار.'));
    reader.readAsDataURL(file);
  });
}

/**
 * Admin V9 Panel 1: Direct Unified Student Conversation inside Service Request Details.
 * Opens the student's single permanent thread directly without ticket search or creation.
 */
export function AdminRequestUnifiedChatPanel({
  requestId,
  requestPublicId,
  studentDisplayName,
}: {
  requestId: string;
  requestPublicId: string;
  studentDisplayName?: string | null;
}) {
  const { hasPermission } = useAdminAuthorization();
  const canInternalNote = hasPermission('admin:students:support:cases:notes');
  const [thread, setThread] = useState<AdminUnifiedThread | null>(null);
  const [onlyThisRequest, setOnlyThisRequest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [sending, setSending] = useState(false);
  const sendIdemKeyRef = useRef<string | null>(null);

  const loadThread = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const qs = onlyThisRequest ? '?onlyThisRequest=true' : '';
      const res = await adminApiClient.request<{ thread: AdminUnifiedThread }>(
        `/admin/services/requests/${encodeURIComponent(requestId)}/thread${qs}`,
      );
      setThread(res.thread);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل محادثة الطالب الموحدة.');
    } finally {
      setLoading(false);
    }
  }, [requestId, onlyThisRequest]);

  useEffect(() => {
    void loadThread();
  }, [loadThread]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const clean = body.trim();
    if (!clean || sending) return;
    if (!sendIdemKeyRef.current) sendIdemKeyRef.current = createAdminIdempotencyKey();
    setSending(true);
    setError(null);
    try {
      const res = await adminApiClient.request<{ message: AdminUnifiedThreadMessage }>(
        `/admin/services/requests/${encodeURIComponent(requestId)}/messages`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': sendIdemKeyRef.current },
          body: JSON.stringify({
            body: clean,
            internal: canInternalNote ? internal : false,
            attachRequestContext: true,
          }),
        },
      );
      setThread((prev) =>
        prev
          ? {
              ...prev,
              messages: prev.messages.some((m) => m.id === res.message.id)
                ? prev.messages
                : [...prev.messages, res.message],
            }
          : prev,
      );
      setBody('');
      sendIdemKeyRef.current = null;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
        <div className="text-xs">
          <strong className="text-slate-900">
            المحادثة الموحدة مع: {thread?.studentDisplayName || studentDisplayName || 'الطالب'}
          </strong>
          {thread?.studentEmail && (
            <span className="mr-2 text-slate-500" dir="ltr">
              ({thread.studentEmail})
            </span>
          )}
          <span className="block text-[11px] text-slate-600">
            أي رسالة عامة هنا تصل مباشرة إلى قسم «مراسلاتي» لدى الطالب ببطاقة الطلب #{requestPublicId}.
          </span>
        </div>
        <div className="flex items-center gap-2">
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={onlyThisRequest}
              onChange={(e) => setOnlyThisRequest(e.target.checked)}
            />
            <span>رسائل هذا الطلب فقط</span>
          </label>
          <button
            type="button"
            className="sf-secondary"
            onClick={() => void loadThread()}
            disabled={loading}
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            تحديث
          </button>
        </div>
      </div>

      {error && (
        <p role="alert" className="sf-notice text-red-700">
          {error}
        </p>
      )}

      <div className="max-h-80 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 space-y-2">
        {loading ? (
          <p className="text-xs text-slate-500 flex items-center gap-2">
            <Loader2 size={14} className="animate-spin" />
            جارٍ تحميل المحادثة...
          </p>
        ) : !thread?.messages.length ? (
          <p className="text-xs text-slate-500 text-center py-4">
            لا توجد رسائل مسجلة بعد في هذه المحادثة.
          </p>
        ) : (
          thread.messages.map((msg) => {
            const isAgent = msg.authorKind === 'AGENT';
            const isInternal = msg.visibility === 'INTERNAL';
            const isCurrentRequest = msg.contextCard?.serviceRequestId === requestId;
            return (
              <div
                key={msg.id}
                className={`rounded-xl border p-2.5 text-xs space-y-1 ${
                  isInternal
                    ? 'border-amber-300 bg-amber-50/70'
                    : isCurrentRequest
                      ? 'border-teal-500 bg-teal-50/70 ring-1 ring-teal-200'
                      : isAgent
                        ? 'border-teal-200 bg-teal-50/40'
                        : 'border-slate-200 bg-slate-50'
                }`}
              >
                <div className="flex items-center justify-between gap-2 text-[11px] font-bold">
                  <span className="text-slate-800">
                    {isInternal
                      ? 'ملاحظة داخلية (مخفية عن الطالب)'
                      : isAgent
                        ? 'فريق منارتك'
                        : thread.studentDisplayName || 'الطالب'}
                    {isCurrentRequest && (
                      <span className="mr-1.5 rounded bg-teal-700 px-1.5 py-0.5 text-[10px] text-white">
                        هذا الطلب
                      </span>
                    )}
                  </span>
                  <span className="text-slate-500">
                    {new Date(msg.createdAt).toLocaleString('ar')}
                  </span>
                </div>
                <p className="whitespace-pre-wrap text-slate-800">{msg.body}</p>
                {msg.contextCard && (
                  <div className="text-[11px] font-semibold text-teal-800 bg-white/80 rounded px-2 py-1 border border-teal-100">
                    {msg.contextCard.cardKind}
                    {msg.contextCard.serviceRequestPublicId
                      ? ` · #${msg.contextCard.serviceRequestPublicId}`
                      : ''}
                    {msg.contextCard.filename ? ` · ${msg.contextCard.filename}` : ''}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <form onSubmit={handleSend} className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
            <MessageSquare size={14} />
            إرسال رسالة مرتبطة بالطلب #{requestPublicId}
          </span>
          {canInternalNote && (
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 cursor-pointer">
              <input
                type="checkbox"
                checked={internal}
                onChange={(e) => setInternal(e.target.checked)}
              />
              <span>ملاحظة داخلية (لا تظهر للطالب)</span>
            </label>
          )}
        </div>
        <textarea
          rows={3}
          value={body}
          onChange={(e) => {
            setBody(e.target.value);
            sendIdemKeyRef.current = null;
          }}
          placeholder={
            internal
              ? 'اكتب ملاحظة تشغيلية داخلية للفريق...'
              : 'اكتب ردك أو تعليماتك للطالب وستظهر في محادثته الموحدة فوراً...'
          }
          className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
        />
        <div className="flex justify-end">
          <button type="submit" disabled={sending || !body.trim()} className="sf-primary">
            {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            {internal ? 'حفظ ملاحظة داخلية' : 'إرسال للمحادثة الموحدة'}
          </button>
        </div>
      </form>
    </div>
  );
}

/**
 * Admin V9 Panel 2: One-Upload -> Three-Mode File Delivery Panel inside Service Request Details.
 */
export function AdminRequestOneUploadDeliveryPanel({
  requestId,
  requestPublicId,
  onDelivered,
}: {
  requestId: string;
  requestPublicId: string;
  onDelivered?: () => void;
}) {
  const [deliverables, setDeliverables] = useState<AdminServiceDeliverable[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const [mode, setMode] = useState<AdminDeliveryMode>('OFFICIAL_DELIVERY_AND_CHAT');
  const [deliverableKind, setDeliverableKind] = useState<'FILE' | 'SESSION'>('FILE');
  const [artifactType, setArtifactType] = useState('FINAL_DELIVERABLE');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [sessionTitle, setSessionTitle] = useState('');
  const [sessionMeetingUrl, setSessionMeetingUrl] = useState('');
  const [sessionScheduledAt, setSessionScheduledAt] = useState('');
  const [sessionTimezone, setSessionTimezone] = useState('Asia/Riyadh');
  const [sessionInstructions, setSessionInstructions] = useState('');
  const [subItemOptions, setSubItemOptions] = useState<Array<{ id: string; serviceTitle: string }>>([]);
  const [targetSubItemId, setTargetSubItemId] = useState('');
  const [uploading, setUploading] = useState(false);
  const [retryingChatId, setRetryingChatId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const deliveryIdemKeyRef = useRef<string | null>(null);

  const loadDeliverables = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await adminApiClient.request<{ data: AdminServiceDeliverable[] }>(
        `/admin/services/requests/${encodeURIComponent(requestId)}/deliveries`,
      );
      setDeliverables(res.data ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحميل سجل التسليمات.');
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void loadDeliverables();
    void adminApiClient
      .request<{ data: AdminRequestV9Details }>(
        `/admin/services/requests/${encodeURIComponent(requestId)}/v9-details`,
      )
      .then((res) => {
        setSubItemOptions(
          (res.data?.subItems ?? []).map((s) => ({ id: s.id, serviceTitle: s.serviceTitle })),
        );
      })
      .catch(() => setSubItemOptions([]));
  }, [loadDeliverables, requestId]);

  const handleDeliver = async (e: FormEvent) => {
    e.preventDefault();
    if (uploading) return;
    if (deliverableKind === 'FILE') {
      if (!selectedFile) return;
      if (selectedFile.size > 8 * 1024 * 1024) {
        setError('الحد الأقصى لحجم الملف هو 8 ميجابايت.');
        return;
      }
    } else if (!sessionTitle.trim()) {
      setError('يرجى كتابة عنوان الجلسة أو المخرج التفاعلي.');
      return;
    }
    if (!deliveryIdemKeyRef.current) deliveryIdemKeyRef.current = createAdminIdempotencyKey();
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      const payload =
        deliverableKind === 'FILE' && selectedFile
          ? {
              mode,
              artifactType: artifactType.trim() || 'FINAL_DELIVERABLE',
              filename: selectedFile.name,
              mimeType: selectedFile.type || 'application/octet-stream',
              contentBase64: await fileToBase64(selectedFile),
              ...(notes.trim() ? { notes: notes.trim() } : {}),
              ...(targetSubItemId ? { subItemId: targetSubItemId } : {}),
            }
          : {
              mode,
              artifactType: 'SESSION_DELIVERABLE',
              filename: sessionTitle.trim(),
              sessionDetails: {
                meetingUrl: sessionMeetingUrl.trim() || null,
                scheduledAt: sessionScheduledAt ? new Date(sessionScheduledAt).toISOString() : null,
                timezone: sessionTimezone.trim() || 'Asia/Riyadh',
                summary: sessionInstructions.trim() || null,
              },
              ...(notes.trim() ? { notes: notes.trim() } : {}),
              ...(targetSubItemId ? { subItemId: targetSubItemId } : {}),
            };

      const res = await adminApiClient.request<{
        mode: AdminDeliveryMode;
        deliverable: AdminServiceDeliverable | null;
        chatError: string | null;
      }>(`/admin/services/requests/${encodeURIComponent(requestId)}/deliveries`, {
        method: 'POST',
        headers: { 'Idempotency-Key': deliveryIdemKeyRef.current },
        body: JSON.stringify(payload),
      });
      deliveryIdemKeyRef.current = null;
      setSelectedFile(null);
      setSessionTitle('');
      setSessionMeetingUrl('');
      setSessionScheduledAt('');
      setSessionInstructions('');
      setNotes('');
      if (res.chatError) {
        setSuccess(
          `تم حفظ التسليم الرسمي بنجاح، لكن تعذر إرسال نسخة البطاقة للمحادثة (${res.chatError}). يمكنك إعادة المحاولة من الزر أدناه.`,
        );
      } else {
        setSuccess(
          mode === 'CHAT_ONLY'
            ? 'تم رفع الملف وإرساله في محادثة الطالب الموحدة بنجاح.'
            : mode === 'OFFICIAL_DELIVERY_ONLY'
              ? 'تم نشر المخرج الرسمي داخل تفاصيل الطلب وإشعار الطالب بنجاح.'
              : 'تم التسليم الرسمي + إرسال بطاقة التسليم في المحادثة الموحدة بنجاح.',
        );
      }
      await loadDeliverables();
      onDelivered?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تنفيذ التسليم.');
    } finally {
      setUploading(false);
    }
  };

  const handleRetryChatCard = async (deliverableId: string) => {
    setRetryingChatId(deliverableId);
    setError(null);
    try {
      await adminApiClient.request(
        `/admin/services/requests/${encodeURIComponent(requestId)}/deliveries/${encodeURIComponent(deliverableId)}/retry-chat`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': createAdminIdempotencyKey() },
          body: '{}',
        },
      );
      setSuccess('تمت إعادة إرسال بطاقة التسليم إلى المحادثة الموحدة بنجاح.');
      await loadDeliverables();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إعادة إرسال رسالة المحادثة.');
    } finally {
      setRetryingChatId(null);
    }
  };

  const handleSecureDownload = async (item: AdminServiceDeliverable) => {
    setDownloadingId(item.id);
    setError(null);
    try {
      const blob = await adminApiClient.request<Blob>(
        `/admin/services/requests/${encodeURIComponent(requestId)}/deliveries/${encodeURIComponent(item.id)}/download`,
        { responseType: 'blob' },
      );
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = item.filename || 'deliverable';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تنزيل المخرج.');
    } finally {
      setDownloadingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <form
        onSubmit={handleDeliver}
        className="rounded-xl border border-teal-200 bg-teal-50/40 p-3.5 space-y-3"
      >
        <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
          <Upload size={15} />
          <span>رفع ملف واحد بثلاثة خيارات تسليم — الطلب #{requestPublicId}</span>
        </div>

        <div className="grid gap-2 sm:grid-cols-3 text-xs">
          {subItemOptions.length > 0 && (
            <label className="sm:col-span-3 block">
              <span className="font-bold text-slate-700">ربط المخرج بخدمة فرعية محددة (اختياري)</span>
              <select
                value={targetSubItemId}
                onChange={(e) => setTargetSubItemId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
              >
                <option value="">مخرج للطلب الرئيسي بالكامل</option>
                {subItemOptions.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    خدمة فرعية: {sub.serviceTitle}
                  </option>
                ))}
              </select>
            </label>
          )}
          {[
            {
              id: 'CHAT_ONLY' as const,
              title: '1. إرسال في المحادثة فقط',
              desc: 'يرفق الملف في المحادثة الموحدة دون نشر مخرج رسمي.',
            },
            {
              id: 'OFFICIAL_DELIVERY_ONLY' as const,
              title: '2. تسليم رسمي داخل الطلب فقط',
              desc: 'ينشر كمخرج رسمي + إشعار «جاهز للاستلام».',
            },
            {
              id: 'OFFICIAL_DELIVERY_AND_CHAT' as const,
              title: '3. تسليم رسمي + إرسال للمحادثة',
              desc: 'رفع واحد يظهر في مخرجات الطلب وببطاقة ملف في المحادثة.',
            },
          ].map((opt) => (
            <label
              key={opt.id}
              className={`rounded-lg border p-2.5 cursor-pointer block ${
                mode === opt.id
                  ? 'border-teal-600 bg-white shadow-xs'
                  : 'border-slate-200 bg-white/70'
              }`}
            >
              <div className="flex items-center gap-1.5 font-bold text-slate-900">
                <input
                  type="radio"
                  name="deliveryMode"
                  checked={mode === opt.id}
                  onChange={() => setMode(opt.id)}
                />
                <span>{opt.title}</span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">{opt.desc}</p>
            </label>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            className={deliverableKind === 'FILE' ? 'sf-primary' : 'sf-secondary'}
            onClick={() => {
              setDeliverableKind('FILE');
              deliveryIdemKeyRef.current = null;
            }}
          >
            <Upload size={13} />
            مخرج ملف (PDF / DOCX / صورة)
          </button>
          <button
            type="button"
            className={deliverableKind === 'SESSION' ? 'sf-primary' : 'sf-secondary'}
            onClick={() => {
              setDeliverableKind('SESSION');
              deliveryIdemKeyRef.current = null;
            }}
          >
            <CalendarClock size={13} />
            مخرج جلسة / موعد استشارة (دون ملف)
          </button>
        </div>

        {deliverableKind === 'FILE' ? (
          <div className="grid gap-2 sm:grid-cols-2 text-xs">
            <label className="block">
              <span className="font-bold text-slate-800">الملف (PDF · DOCX · صور حتى 8 MB)</span>
              <input
                type="file"
                accept=".pdf,.docx,image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  setSelectedFile(e.target.files?.[0] ?? null);
                  deliveryIdemKeyRef.current = null;
                }}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-1.5 text-xs"
              />
            </label>

            <label className="block">
              <span className="font-bold text-slate-800">نوع المخرج</span>
              <select
                value={artifactType}
                onChange={(e) => setArtifactType(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
              >
                <option value="FINAL_DELIVERABLE">مخرج نهائي معتمد</option>
                <option value="APPLICATION_PROOF">إثبات تقديم رسمي</option>
                <option value="TRANSLATED_DOCUMENT">مستند مترجم / مصدق</option>
                <option value="DRAFT_FOR_REVIEW">مسودة لمراجعة الطالب</option>
                <option value="CONSULTATION_REPORT">تقرير استشارة / خطة</option>
              </select>
            </label>
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 text-xs">
            <label className="block">
              <span className="font-bold text-slate-800">عنوان الجلسة / المخرج *</span>
              <input
                type="text"
                value={sessionTitle}
                onChange={(e) => {
                  setSessionTitle(e.target.value);
                  deliveryIdemKeyRef.current = null;
                }}
                placeholder="مثال: جلسة استشارية لمراجعة ملف المنحة"
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="font-bold text-slate-800">رابط الاجتماع (اختياري)</span>
              <input
                type="url"
                dir="ltr"
                value={sessionMeetingUrl}
                onChange={(e) => setSessionMeetingUrl(e.target.value)}
                placeholder="https://meet.google.com/..."
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="font-bold text-slate-800">موعد الجلسة</span>
              <input
                type="datetime-local"
                value={sessionScheduledAt}
                onChange={(e) => setSessionScheduledAt(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
              />
            </label>
            <label className="block">
              <span className="font-bold text-slate-800">المنطقة الزمنية</span>
              <input
                type="text"
                dir="ltr"
                value={sessionTimezone}
                onChange={(e) => setSessionTimezone(e.target.value)}
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
              />
            </label>
            <label className="block sm:col-span-2">
              <span className="font-bold text-slate-800">تعليمات الحضور والتحضير</span>
              <input
                type="text"
                value={sessionInstructions}
                onChange={(e) => setSessionInstructions(e.target.value)}
                placeholder="مثال: يرجى تجهيز نسخة السيرة الذاتية قبل الموعد بـ 10 دقائق."
                className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
              />
            </label>
          </div>
        )}

        <label className="block text-xs">
          <span className="font-bold text-slate-800">ملاحظات التسليم للطالب (اختياري)</span>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="مثال: تم إتمام ترجمة الشهادة ومراجعتها. يرجى الاطلاع وتأكيد الاستلام..."
            className="mt-1 block w-full rounded-lg border border-slate-300 bg-white p-2 text-xs"
          />
        </label>

        {error && (
          <p role="alert" className="text-xs font-bold text-red-700">
            {error}
          </p>
        )}
        {success && (
          <p role="status" className="text-xs font-bold text-teal-800">
            {success}
          </p>
        )}

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={(deliverableKind === 'FILE' ? !selectedFile : !sessionTitle.trim()) || uploading}
            className="sf-primary"
          >
            {uploading ? <Loader2 size={14} className="animate-spin" /> : <FileCheck2 size={14} />}
            تنفيذ التسليم
          </button>
        </div>
      </form>

      {/* List of Real Delivered Versions */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <h4 className="text-xs font-bold text-slate-900">
            سجل المخرجات الرسمية المسلمة ({deliverables.length})
          </h4>
          <button
            type="button"
            className="sf-secondary"
            onClick={() => void loadDeliverables()}
            disabled={loading}
          >
            <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
            تحديث
          </button>
        </div>

        {loading ? (
          <p className="text-xs text-slate-500">جارٍ التحميل...</p>
        ) : deliverables.length === 0 ? (
          <p className="sf-empty text-xs">
            لم يتم نشر أي مخرجات رسمية لهذا الطلب بعد.
          </p>
        ) : (
          <div className="space-y-2">
            {deliverables.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <strong className="text-slate-900">
                    v{item.version} · {item.filename}
                  </strong>
                  <span className="block text-[11px] text-slate-500">
                    {item.artifactType} · {new Date(item.deliveredAt).toLocaleString('ar')}
                  </span>
                  {item.receiptConfirmedAt && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-700 mt-0.5">
                      <CheckCircle2 size={12} />
                      أكد الطالب الاستلام ({new Date(item.receiptConfirmedAt).toLocaleString('ar')})
                    </span>
                  )}
                  {item.revisionRequestedAt && (
                    <span className="block text-[11px] font-bold text-amber-700 mt-0.5">
                      طلب تصحيح من الطالب: {item.revisionReason}
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {item.deliveryMode === 'OFFICIAL_DELIVERY_AND_CHAT' && !item.messageId && (
                    <button
                      type="button"
                      disabled={retryingChatId === item.id}
                      onClick={() => void handleRetryChatCard(item.id)}
                      className="sf-secondary text-amber-800 inline-flex items-center gap-1"
                    >
                      <RefreshCw size={12} className={retryingChatId === item.id ? 'animate-spin' : ''} />
                      إعادة إرسال للمحادثة
                    </button>
                  )}
                  {Boolean(item.attachmentId) && item.byteSize > 0 && (
                    <button
                      type="button"
                      disabled={downloadingId === item.id}
                      onClick={() => void handleSecureDownload(item)}
                      className="sf-secondary inline-flex items-center gap-1"
                    >
                      <Download size={13} />
                      {downloadingId === item.id ? 'جارٍ التنزيل...' : 'تنزيل آمن'}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Admin V6.0 Section 31 Panel 3: Custom Student Notification Modal from Service Request Details.
 */
export function AdminCustomStudentNotificationModal({
  open,
  onClose,
  requestId,
  requestPublicId,
  serviceTitle,
  studentDisplayName,
}: {
  open: boolean;
  onClose: () => void;
  requestId: string;
  requestPublicId: string;
  serviceTitle: string;
  studentDisplayName?: string | null;
}) {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [destination, setDestination] = useState<string>(
    `/ar/student?tab=services&requestId=${encodeURIComponent(requestPublicId)}`,
  );
  const [alsoSendToConversation, setAlsoSendToConversation] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    notificationCreated: boolean;
    conversationSent: boolean;
    conversationError: string | null;
  } | null>(null);
  const [idemKey, setIdemKey] = useState(() => createAdminIdempotencyKey());

  useEffect(() => {
    if (open) {
      setTitle('');
      setMessage('');
      setDestination(`/ar/student?tab=services&requestId=${encodeURIComponent(requestPublicId)}`);
      setAlsoSendToConversation(true);
      setError(null);
      setResult(null);
      setIdemKey(createAdminIdempotencyKey());
    }
  }, [open, requestId, requestPublicId]);

  if (!open) return null;

  const templates = [
    {
      label: 'طلب استكمال مستند',
      title: `مستند إضافي مطلوب لطلب #${requestPublicId}`,
      message: `يرجى إرفاق المستند المطلوب لمتابعة تنفيذ طلب «${serviceTitle}» في أقرب وقت.`,
    },
    {
      label: 'تذكير بموعد',
      title: `تذكير هام بخصوص طلب #${requestPublicId}`,
      message: `نود تذكيرك بضرورة مراجعة تفاصيل وتحديثات طلب «${serviceTitle}» قبل الموعد المحدد.`,
    },
    {
      label: 'تعليمات خاصة',
      title: `تحديث وتعليمات لطلب #${requestPublicId}`,
      message: `قام فريق منارتك بمراجعة طلبك «${serviceTitle}». يرجى الاطلاع على التفاصيل والرد عبر مراسلاتي.`,
    },
  ];

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim() || sending) return;
    setSending(true);
    setError(null);
    try {
      const res = await adminApiClient.request<{
        notificationCreated: boolean;
        notificationId: string;
        conversationSent: boolean;
        messageId: string | null;
        conversationError: string | null;
      }>(`/admin/services/requests/${encodeURIComponent(requestId)}/notifications`, {
        method: 'POST',
        headers: { 'Idempotency-Key': idemKey },
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          actionUrl: destination,
          alsoSendToConversation,
          idempotencyKey: idemKey,
        }),
      });
      setResult(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال الإشعار للطالب.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="إنشاء إشعار للطالب"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    >
      <button
        type="button"
        aria-label="إغلاق النافذة"
        onClick={onClose}
        className="fixed inset-0 z-0 cursor-default bg-transparent"
      />
      <div className="relative z-10 w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl space-y-3">
        <div className="flex items-center justify-between border-b pb-2.5">
          <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-1.5">
            <BellPlus size={16} />
            إنشاء إشعار مخصص للطالب
          </h3>
          <button type="button" onClick={onClose} aria-label="إغلاق">
            <X size={16} />
          </button>
        </div>

        {/* Auto-bound Recipient & Request (NEVER typed manually!) */}
        <div className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 text-xs space-y-1">
          <div>
            <span className="text-slate-500">المستلم (محدد تلقائياً من الحساب):</span>{' '}
            <strong className="text-slate-900">{studentDisplayName || 'الطالب صاحب الطلب'}</strong>
          </div>
          <div>
            <span className="text-slate-500">الطلب المرتبط:</span>{' '}
            <strong className="text-slate-900">
              #{requestPublicId} — {serviceTitle}
            </strong>
          </div>
        </div>

        {/* Quick Templates */}
        <div className="flex flex-wrap gap-1.5">
          {templates.map((tpl) => (
            <button
              key={tpl.label}
              type="button"
              onClick={() => {
                setTitle(tpl.title);
                setMessage(tpl.message);
                setResult(null);
                setIdemKey(createAdminIdempotencyKey());
              }}
              className="rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-bold text-teal-900 cursor-pointer"
            >
              {tpl.label}
            </button>
          ))}
        </div>

        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          <label className="block">
            <span className="font-bold text-slate-800">عنوان الإشعار *</span>
            <input
              type="text"
              required
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="block">
            <span className="font-bold text-slate-800">محتوى الإشعار *</span>
            <textarea
              rows={3}
              required
              maxLength={2000}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
            />
          </label>

          <label className="block">
            <span className="font-bold text-slate-800">وجهة الإشعار داخل حساب الطالب</span>
            <select
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
            >
              <option value={`/ar/student?tab=services&requestId=${encodeURIComponent(requestPublicId)}`}>
                تفاصيل هذا الطلب (#{requestPublicId})
              </option>
              <option value="/ar/student?tab=messages">المحادثة الموحدة (مراسلاتي)</option>
              <option value="/ar/student?tab=documents">مركز مستنداتي (لاستكمال مستند)</option>
              <option value="/ar/student?tab=services">قسم خدماتي والفواتير</option>
            </select>
          </label>

          <div className="space-y-1.5 rounded-lg border border-slate-200 p-2.5">
            <label className="flex items-center gap-2 font-bold text-slate-700">
              <input type="checkbox" checked readOnly disabled />
              <span>إظهار في «إشعاراتي» للطالب (أساسي)</span>
            </label>
            <label className="flex items-center gap-2 font-bold text-slate-900 cursor-pointer">
              <input
                type="checkbox"
                checked={alsoSendToConversation}
                onChange={(e) => setAlsoSendToConversation(e.target.checked)}
              />
              <span>إرسال أيضًا إلى محادثة الطالب الموحدة (اختياري)</span>
            </label>
          </div>

          {/* Live Preview */}
          {(title.trim() || message.trim()) && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-2.5 space-y-0.5">
              <span className="text-[10px] font-bold text-amber-800">معاينة الإشعار كما سيظهر للطالب:</span>
              <p className="font-bold text-slate-900">{title || '—'}</p>
              <p className="text-slate-700">{message || '—'}</p>
            </div>
          )}

          {error && (
            <p role="alert" className="font-bold text-red-700">
              {error}
            </p>
          )}

          {result && (
            <div role="status" className="rounded-lg border border-teal-300 bg-teal-50 p-2.5 space-y-1 font-bold text-teal-900">
              <p>✓ تم حفظ الإشعار في «إشعاراتي» للطالب.</p>
              {alsoSendToConversation &&
                (result.conversationSent ? (
                  <p>✓ تم إرسال نسخة منه إلى محادثة الطالب الموحدة (دون إشعار رسائل مكرر).</p>
                ) : (
                  <p className="text-amber-800">
                    ! تعذر إرسال نسخة المحادثة ({result.conversationError || 'خطأ'}). يمكنك إعادة المحاولة بأمان دون تكرار الإشعار.
                  </p>
                ))}
            </div>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button type="button" className="sf-secondary" onClick={onClose}>
              إغلاق
            </button>
            <button
              type="submit"
              disabled={sending || !title.trim() || !message.trim()}
              className="sf-primary"
            >
              {sending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              {result && alsoSendToConversation && !result.conversationSent
                ? 'إعادة محاولة إرسال المحادثة'
                : 'تأكيد الإرسال'}
            </button>
            {result && (!alsoSendToConversation || result.conversationSent) && (
              <button
                type="button"
                className="sf-secondary"
                onClick={() => {
                  setTitle('');
                  setMessage('');
                  setResult(null);
                  setIdemKey(createAdminIdempotencyKey());
                }}
              >
                إشعار جديد
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}


export interface AdminRequestV9Details {
  subItems: Array<{
    id: string;
    parentRequestId: string;
    serviceId: string;
    serviceTitle: string;
    requirementKey: string | null;
    status: string;
    assignedStaffId: string | null;
    manaratakFeeMinor: number;
    externalFeeMinor: number;
    currencyCode: string;
    pricingMode: string;
    deliverableId?: string | null;
    deliverable?: {
      id: string;
      filename: string;
      version: number;
      deliveredAt: string | null;
    } | null;
    notes: string | null;
  }>;
  quotes: Array<{
    id: string;
    version: number;
    status: string;
    currencyCode: string;
    manaratakFeeMinor: number;
    externalFeeMinor: number;
    totalMinor: number;
    lineItems: Array<{ label: string; kind: string; amountMinor: number }>;
    notes: string | null;
    proposedAt: string | null;
    decidedAt: string | null;
  }>;
  activeQuote: AdminRequestV9Details['quotes'][number] | null;
  applicationLink: {
    id: string;
    trackerId: string;
    opportunityKind: string;
    opportunityId: string | null;
    cycleId: string | null;
    tracker: {
      id: string;
      scholarshipId: string;
      scholarshipSlug: string | null;
      stage: string;
      status: string;
      deadlineAt: string | null;
    } | null;
  } | null;
  requirementReviews: Array<{
    id: string;
    requirementKey: string;
    requirementLabel: string;
    requirementSource: string;
    required: boolean;
    documentId: string | null;
    documentTitle?: string | null;
    documentVersion?: number | null;
    documentValidityStatus?: string | null;
    sharingRevoked?: boolean;
    assetId: string | null;
    status: string;
    reviewReason: string | null;
    reviewedAt: string | null;
  }>;
}

/**
 * Admin V9 Panel 4: Requirement & Document Checklist Review inside Documents tab.
 */
export function AdminRequestRequirementsReviewPanel({
  requestId,
  requestPublicId,
  canReview,
}: {
  requestId: string;
  requestPublicId: string;
  canReview: boolean;
}) {
  const [reviews, setReviews] = useState<AdminRequestV9Details['requirementReviews']>([]);
  const [loading, setLoading] = useState(true);
  const [reasonByKey, setReasonByKey] = useState<Record<string, string>>({});
  const [newLabel, setNewLabel] = useState('');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApiClient.request<{ data: AdminRequestV9Details }>(
        `/admin/services/requests/${encodeURIComponent(requestId)}/v9-details`,
      );
      setReviews(res.data?.requirementReviews ?? []);
    } catch {
      setReviews([]);
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void load();
  }, [load]);

  const submitReview = async (
    requirementKey: string,
    requirementLabel: string,
    status: 'APPROVED' | 'REJECTED' | 'REPLACEMENT_REQUESTED' | 'MISSING',
    notifyChat = false,
  ) => {
    setBusyKey(requirementKey);
    setError(null);
    setFeedback(null);
    try {
      const reason = (reasonByKey[requirementKey] || '').trim();
      await adminApiClient.request(
        `/admin/services/requests/${encodeURIComponent(requestId)}/requirements/review`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': createAdminIdempotencyKey() },
          body: JSON.stringify({
            requirementKey,
            requirementLabel,
            status,
            notifyStudentInChat: notifyChat,
            ...(reason ? { reviewReason: reason } : {}),
          }),
        },
      );
      setFeedback(`تم تحديث مراجعة المتطلب «${requirementLabel}» بنجاح.`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر حفظ قرار مراجعة المتطلب.');
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
          <ClipboardCheck size={15} className="text-teal-700" />
          مراجعة المتطلبات والمستندات — #{requestPublicId} ({reviews.length})
        </h3>
        <button type="button" className="sf-secondary" onClick={() => void load()}>
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} />
          تحديث
        </button>
      </div>

      {feedback && <p className="text-xs font-bold text-teal-800">{feedback}</p>}
      {error && <p role="alert" className="text-xs font-bold text-red-700">{error}</p>}

      {loading ? (
        <p className="text-xs text-slate-500">جارٍ تحميل قائمة المتطلبات...</p>
      ) : reviews.length === 0 ? (
        <p className="text-xs text-slate-500">لا توجد متطلبات مسجلة بعد لهذا الطلب. يمكنك إضافة متطلب جديد أدناه.</p>
      ) : (
        <div className="space-y-2">
          {reviews.map((rev) => (
            <div key={rev.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <strong className="text-slate-900">{rev.requirementLabel}</strong>
                  <span className="mr-2 text-[11px] text-slate-500">
                    ({rev.requirementSource === 'OFFICIAL_SOURCE' ? 'متطلب رسمي' : 'متطلب خدمة'})
                  </span>
                  {rev.documentTitle && (
                    <span className="block text-[11px] text-teal-800">
                      المستند: {rev.documentTitle}
                      {rev.documentVersion ? ` (v${rev.documentVersion})` : ''}
                      {rev.documentValidityStatus === 'EXPIRED' ? ' · منتهي الصلاحية' : ''}
                      {rev.sharingRevoked ? ' · سُحبت موافقة المشاركة من الطالب' : ''}
                    </span>
                  )}
                </div>
                <span className="rounded-full bg-white border border-slate-200 px-2 py-0.5 text-[11px] font-bold text-slate-700">
                  {rev.status}
                </span>
              </div>
              {rev.reviewReason && (
                <p className="text-[11px] text-amber-800">سبب المراجعة: {rev.reviewReason}</p>
              )}
              {canReview && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={reasonByKey[rev.requirementKey] ?? ''}
                    onChange={(e) =>
                      setReasonByKey((prev) => ({ ...prev, [rev.requirementKey]: e.target.value }))
                    }
                    placeholder="سبب الرفض أو الاستبدال (اختياري)..."
                    className="flex-1 min-w-[160px] rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <button
                    type="button"
                    disabled={busyKey === rev.requirementKey}
                    onClick={() => void submitReview(rev.requirementKey, rev.requirementLabel, 'APPROVED')}
                    className="sf-primary"
                  >
                    اعتماد
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === rev.requirementKey}
                    onClick={() =>
                      void submitReview(rev.requirementKey, rev.requirementLabel, 'REPLACEMENT_REQUESTED', true)
                    }
                    className="sf-secondary"
                  >
                    طلب استبدال بالمحادثة
                  </button>
                  <button
                    type="button"
                    disabled={busyKey === rev.requirementKey}
                    onClick={() => void submitReview(rev.requirementKey, rev.requirementLabel, 'REJECTED', true)}
                    className="sf-secondary text-red-700"
                  >
                    رفض
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {canReview && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 text-xs">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            placeholder="إضافة متطلب مستند ناقص وطلبه من الطالب في المحادثة..."
            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
          />
          <button
            type="button"
            disabled={!newLabel.trim() || busyKey === '__new__'}
            onClick={() => {
              const key = `req_${Date.now()}`;
              void submitReview(key, newLabel.trim(), 'MISSING', true).then(() =>
                setNewLabel(''),
              );
            }}
            className="sf-secondary"
          >
            <Plus size={13} />
            طلب مستند ناقص في المحادثة
          </button>
        </div>
      )}
    </section>
  );
}

/**
 * Admin V9 Panel 5: Sub-Services / Add-ons linked under a Parent Request.
 */
export function AdminRequestSubItemsPanel({
  requestId,
  canManage,
}: {
  requestId: string;
  canManage: boolean;
}) {
  const [subItems, setSubItems] = useState<AdminRequestV9Details['subItems']>([]);
  const [loading, setLoading] = useState(true);
  const [serviceTitle, setServiceTitle] = useState('');
  const [feeUsd, setFeeUsd] = useState('0');
  const [externalFeeUsd, setExternalFeeUsd] = useState('0');
  const [staffBySubId, setStaffBySubId] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApiClient.request<{ data: AdminRequestV9Details }>(
        `/admin/services/requests/${encodeURIComponent(requestId)}/v9-details`,
      );
      setSubItems(res.data?.subItems ?? []);
    } catch {
      setSubItems([]);
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handleAdd = async (e: FormEvent) => {
    e.preventDefault();
    if (!serviceTitle.trim() || saving) return;
    setSaving(true);
    setError(null);
    try {
      await adminApiClient.request(
        `/admin/services/requests/${encodeURIComponent(requestId)}/sub-items`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': createAdminIdempotencyKey() },
          body: JSON.stringify({
            serviceId: `addon-${Date.now()}`,
            serviceTitle: serviceTitle.trim(),
            manaratakFeeMinor: Math.max(0, Math.round(Number(feeUsd || 0) * 100)),
            externalFeeMinor: Math.max(0, Math.round(Number(externalFeeUsd || 0) * 100)),
            currencyCode: 'USD',
            pricingMode: Number(feeUsd || 0) + Number(externalFeeUsd || 0) > 0 ? 'FIXED' : 'QUOTE_REQUIRED',
          }),
        },
      );
      setServiceTitle('');
      setFeeUsd('0');
      setExternalFeeUsd('0');
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إضافة الخدمة الفرعية.');
    } finally {
      setSaving(false);
    }
  };

  const handlePatchSubItem = async (
    subItemId: string,
    patch: { status?: string; assignedStaffId?: string | null },
  ) => {
    setSaving(true);
    try {
      await adminApiClient.request(
        `/admin/services/requests/${encodeURIComponent(requestId)}/sub-items/${encodeURIComponent(subItemId)}`,
        {
          method: 'PATCH',
          headers: { 'Idempotency-Key': createAdminIdempotencyKey() },
          body: JSON.stringify(patch),
        },
      );
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر تحديث بيانات الخدمة الفرعية.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3">
      <h3 className="text-xs font-bold text-slate-900 inline-flex items-center gap-1.5">
        <Layers size={15} className="text-teal-700" />
        الخدمات الفرعية المرتبطة بالطلب ({subItems.length})
      </h3>
      {error && <p role="alert" className="text-xs font-bold text-red-700">{error}</p>}
      {loading ? (
        <p className="text-xs text-slate-500">جارٍ التحميل...</p>
      ) : subItems.length === 0 ? (
        <p className="text-xs text-slate-500">لا توجد خدمات فرعية مرتبطة بهذا الطلب حالياً.</p>
      ) : (
        <div className="space-y-1.5 text-xs">
          {subItems.map((sub) => (
            <div key={sub.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
              <div>
                <strong className="text-slate-900">{sub.serviceTitle}</strong>
                <span className="block text-[11px] text-slate-500">
                  رسوم منارتك: {(sub.manaratakFeeMinor / 100).toFixed(2)} {sub.currencyCode}
                  {sub.externalFeeMinor > 0
                    ? ` · رسوم خارجية: ${(sub.externalFeeMinor / 100).toFixed(2)} ${sub.currencyCode}`
                    : ''}
                  {sub.assignedStaffId ? ` · المسؤول: ${sub.assignedStaffId}` : ''}
                </span>
                {sub.deliverable && (
                  <span className="block text-[11px] font-bold text-teal-800">
                    مخرج مرتبط: {sub.deliverable.filename} (v{sub.deliverable.version})
                  </span>
                )}
              </div>
              {canManage ? (
                <div className="flex flex-wrap items-center gap-1.5">
                  <input
                    type="text"
                    value={staffBySubId[sub.id] ?? sub.assignedStaffId ?? ''}
                    onChange={(e) =>
                      setStaffBySubId((prev) => ({ ...prev, [sub.id]: e.target.value }))
                    }
                    placeholder="معرّف الموظف المسؤول"
                    className="w-32 rounded-lg border border-slate-300 bg-white px-2 py-1 text-[11px]"
                  />
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void handlePatchSubItem(sub.id, {
                        assignedStaffId: (staffBySubId[sub.id] ?? sub.assignedStaffId ?? '').trim() || null,
                      })
                    }
                    className="sf-secondary"
                  >
                    تعيين
                  </button>
                  <select
                    value={sub.status}
                    disabled={saving}
                    onChange={(e) => void handlePatchSubItem(sub.id, { status: e.target.value })}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                  >
                    <option value="REQUESTED">تم الاستلام</option>
                    <option value="PENDING">بانتظار البدء</option>
                    <option value="IN_PROGRESS">قيد التنفيذ</option>
                    <option value="READY_FOR_DELIVERY">جاهزة للتسليم</option>
                    <option value="COMPLETED">مكتملة</option>
                    <option value="CANCELLED">ملغاة</option>
                  </select>
                </div>
              ) : (
                <span className="font-bold text-slate-700">{sub.status}</span>
              )}
            </div>
          ))}
        </div>
      )}
      {canManage && (
        <form onSubmit={handleAdd} className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-200 text-xs">
          <input
            type="text"
            value={serviceTitle}
            onChange={(e) => setServiceTitle(e.target.value)}
            placeholder="اسم خدمة فرعية (مثال: ترجمة شهادة التخرج)"
            className="flex-1 rounded-lg border border-slate-300 px-2.5 py-1.5"
          />
          <input
            type="number"
            min="0"
            step="0.5"
            value={feeUsd}
            onChange={(e) => setFeeUsd(e.target.value)}
            placeholder="منارتك USD"
            className="w-24 rounded-lg border border-slate-300 px-2 py-1.5"
          />
          <input
            type="number"
            min="0"
            step="0.5"
            value={externalFeeUsd}
            onChange={(e) => setExternalFeeUsd(e.target.value)}
            placeholder="خارجية USD"
            className="w-24 rounded-lg border border-slate-300 px-2 py-1.5"
          />
          <button type="submit" disabled={saving || !serviceTitle.trim()} className="sf-secondary">
            <Plus size={13} />
            إضافة خدمة فرعية
          </button>
        </form>
      )}
    </section>
  );
}

/**
 * Admin V9 Panel 6: Quote Proposal & Finance Transparency Panel inside Finance tab.
 */
export function AdminRequestQuotesPanel({
  requestId,
  canPropose,
  onQuoteCreated,
}: {
  requestId: string;
  canPropose: boolean;
  onQuoteCreated?: () => void;
}) {
  const [quotes, setQuotes] = useState<AdminRequestV9Details['quotes']>([]);
  const [loading, setLoading] = useState(true);
  const [manaratakFee, setManaratakFee] = useState('');
  const [externalFee, setExternalFee] = useState('0');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await adminApiClient.request<{ data: AdminRequestV9Details }>(
        `/admin/services/requests/${encodeURIComponent(requestId)}/v9-details`,
      );
      setQuotes(res.data?.quotes ?? []);
    } catch {
      setQuotes([]);
    } finally {
      setLoading(false);
    }
  }, [requestId]);

  useEffect(() => {
    void load();
  }, [load]);

  const handlePropose = async () => {
    const mMinor = Math.max(0, Math.round(Number(manaratakFee || 0) * 100));
    const eMinor = Math.max(0, Math.round(Number(externalFee || 0) * 100));
    if (mMinor + eMinor <= 0 || saving) {
      setError('أدخل مبلغاً موجباً لرسوم منارتك أو الرسوم الخارجية.');
      return;
    }
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await adminApiClient.request(
        `/admin/services/requests/${encodeURIComponent(requestId)}/quotes`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': createAdminIdempotencyKey() },
          body: JSON.stringify({
            currencyCode,
            manaratakFeeMinor: mMinor,
            externalFeeMinor: eMinor,
            lineItems: [
              ...(mMinor > 0 ? [{ label: 'رسوم تنفيذ الخدمة لدى منارتك', kind: 'MANARATAK_FEE', amountMinor: mMinor }] : []),
              ...(eMinor > 0 ? [{ label: 'رسوم الجهة الخارجية التقديرية', kind: 'EXTERNAL_FEE', amountMinor: eMinor }] : []),
            ],
            ...(notes.trim() ? { notes: notes.trim() } : {}),
          }),
        },
      );
      setManaratakFee('');
      setExternalFee('0');
      setNotes('');
      setFeedback('تم إرسال عرض السعر التفصيلي للطالب للموافقة أو الرفض.');
      await load();
      onQuoteCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر إرسال عرض السعر.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-3 text-xs">
      <h3 className="font-bold text-slate-900 inline-flex items-center gap-1.5">
        <CreditCard size={15} className="text-teal-700" />
        عروض الأسعار المفصّلة (فصل رسوم منارتك عن الجهات الخارجية)
      </h3>
      {feedback && <p className="font-bold text-teal-800">{feedback}</p>}
      {error && <p role="alert" className="font-bold text-red-700">{error}</p>}

      {loading ? (
        <p className="text-slate-500">جارٍ تحميل عروض الأسعار...</p>
      ) : quotes.length === 0 ? (
        <p className="text-slate-500">لم يصدر عرض سعر مخصص لهذا الطلب بعد.</p>
      ) : (
        <div className="space-y-2">
          {quotes.map((q) => (
            <div key={q.id} className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 space-y-1">
              <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                <span>
                  عرض السعر v{q.version} — الإجمالي {(q.totalMinor / 100).toFixed(2)} {q.currencyCode}
                </span>
                <span className="rounded-full bg-white border border-slate-300 px-2 py-0.5 text-[11px]">
                  {q.status}
                </span>
              </div>
              <p className="text-[11px] text-slate-600">
                رسوم منارتك: {(q.manaratakFeeMinor / 100).toFixed(2)} {q.currencyCode} · رسوم جهات خارجية:{' '}
                {(q.externalFeeMinor / 100).toFixed(2)} {q.currencyCode}
              </p>
              {q.notes && <p className="text-[11px] text-slate-700">{q.notes}</p>}
            </div>
          ))}
        </div>
      )}

      {canPropose && (
        <div role="group" aria-label="إصدار عرض سعر جديد للطالب" className="space-y-2 pt-2 border-t border-slate-200">
          <strong className="block text-slate-800">إصدار عرض سعر جديد للطالب</strong>
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="block">
              <span>رسوم منارتك</span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={manaratakFee}
                onChange={(e) => setManaratakFee(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </label>
            <label className="block">
              <span>رسوم جهات خارجية</span>
              <input
                type="number"
                min="0"
                step="0.5"
                value={externalFee}
                onChange={(e) => setExternalFee(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-2.5 py-1.5"
              />
            </label>
            <label className="block">
              <span>العملة</span>
              <select
                value={currencyCode}
                onChange={(e) => setCurrencyCode(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5"
              >
                <option value="USD">USD</option>
                <option value="SAR">SAR</option>
                <option value="EUR">EUR</option>
                <option value="YER">YER</option>
              </select>
            </label>
          </div>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="تفاصيل العرض وشروط الرسوم الخارجية..."
            className="w-full rounded-lg border border-slate-300 p-2"
          />
          <button
            type="button"
            disabled={saving}
            onClick={() => void handlePropose()}
            className="sf-primary"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            إرسال عرض السعر للطالب
          </button>
        </div>
      )}
    </section>
  );
}
