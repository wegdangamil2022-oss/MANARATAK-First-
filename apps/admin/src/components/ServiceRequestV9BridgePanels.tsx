import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  BellPlus,
  CheckCircle2,
  Download,
  FileCheck2,
  Loader2,
  MessageSquare,
  RefreshCw,
  Send,
  Upload,
  X,
} from 'lucide-react';
import { adminApiClient, createAdminIdempotencyKey } from '../api/client';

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
  const [thread, setThread] = useState<AdminUnifiedThread | null>(null);
  const [onlyThisRequest, setOnlyThisRequest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [body, setBody] = useState('');
  const [internal, setInternal] = useState(false);
  const [sending, setSending] = useState(false);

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
    setSending(true);
    setError(null);
    try {
      const res = await adminApiClient.request<{ message: AdminUnifiedThreadMessage }>(
        `/admin/services/requests/${encodeURIComponent(requestId)}/messages`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': createAdminIdempotencyKey() },
          body: JSON.stringify({
            body: clean,
            internal,
            attachRequestContext: true,
          }),
        },
      );
      setThread((prev) =>
        prev
          ? { ...prev, messages: [...prev.messages, res.message] }
          : prev,
      );
      setBody('');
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
            return (
              <div
                key={msg.id}
                className={`rounded-xl border p-2.5 text-xs space-y-1 ${
                  isInternal
                    ? 'border-amber-300 bg-amber-50/70'
                    : isAgent
                      ? 'border-teal-200 bg-teal-50/50'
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
          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 cursor-pointer">
            <input
              type="checkbox"
              checked={internal}
              onChange={(e) => setInternal(e.target.checked)}
            />
            <span>ملاحظة داخلية (لا تظهر للطالب)</span>
          </label>
        </div>
        <textarea
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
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
  const [artifactType, setArtifactType] = useState('FINAL_DELIVERABLE');
  const [notes, setNotes] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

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
  }, [loadDeliverables]);

  const handleDeliver = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedFile || uploading) return;
    if (selectedFile.size > 8 * 1024 * 1024) {
      setError('الحد الأقصى لحجم الملف هو 8 ميجابايت.');
      return;
    }
    setUploading(true);
    setError(null);
    setSuccess(null);
    try {
      const contentBase64 = await fileToBase64(selectedFile);
      const res = await adminApiClient.request<{
        mode: AdminDeliveryMode;
        deliverable: AdminServiceDeliverable | null;
        chatError: string | null;
      }>(`/admin/services/requests/${encodeURIComponent(requestId)}/deliveries`, {
        method: 'POST',
        headers: { 'Idempotency-Key': createAdminIdempotencyKey() },
        body: JSON.stringify({
          mode,
          artifactType: artifactType.trim() || 'FINAL_DELIVERABLE',
          filename: selectedFile.name,
          mimeType: selectedFile.type || 'application/octet-stream',
          contentBase64,
          ...(notes.trim() ? { notes: notes.trim() } : {}),
        }),
      });
      setSelectedFile(null);
      setNotes('');
      if (res.chatError) {
        setSuccess(
          `تم حفظ التسليم الرسمي بنجاح، لكن تعذر إرسال نسخة البطاقة للمحادثة (${res.chatError}).`,
        );
      } else {
        setSuccess(
          mode === 'CHAT_ONLY'
            ? 'تم رفع الملف وإرساله في محادثة الطالب الموحدة بنجاح.'
            : mode === 'OFFICIAL_DELIVERY_ONLY'
              ? 'تم نشر المخرج الرسمي داخل تفاصيل الطلب وإشعار الطالب بنجاح.'
              : 'تم رفع الملف مرة واحدة ونشره كمخرج رسمي داخل الطلب + إرساله في المحادثة الموحدة بنجاح.',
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

        <div className="grid gap-2 sm:grid-cols-2 text-xs">
          <label className="block">
            <span className="font-bold text-slate-800">الملف (PDF · DOCX · صور حتى 8 MB)</span>
            <input
              type="file"
              accept=".pdf,.docx,image/png,image/jpeg,image/webp"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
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
            disabled={!selectedFile || uploading}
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
                <a
                  href={`/api/v1/admin/services/requests/${encodeURIComponent(requestId)}/deliveries/${encodeURIComponent(item.id)}/download`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sf-secondary inline-flex items-center gap-1"
                >
                  <Download size={13} />
                  تنزيل
                </a>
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
  const [alsoSendToConversation, setAlsoSendToConversation] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    notificationCreated: boolean;
    conversationSent: boolean;
    conversationError: string | null;
  } | null>(null);
  const [idemKey, setIdemKey] = useState(() => createAdminIdempotencyKey());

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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl space-y-3"
        onClick={(e) => e.stopPropagation()}
      >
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
