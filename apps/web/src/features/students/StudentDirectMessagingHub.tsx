import React, { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowUpLeft,
  Check,
  CheckCheck,
  Download,
  FileCheck2,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Info,
  Link2,
  Loader2,
  MessageSquare,
  MoreVertical,
  Paperclip,
  RefreshCw,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import {
  ApiClient as LiveApiClient,
  type StudentOwnedAssetDto,
  type UnifiedStudentThreadDto,
  type UnifiedThreadAttachmentDto,
  type UnifiedThreadContextCardDto,
  type UnifiedThreadMessageDto,
} from '../../api/client';
import { isLiveStudentAccountEnabled } from '../../config/studentAccountMode';
import { PreviewStudentApiClient } from './studentWorkspacePreviewApi';
import { formatAttachmentSize, parseSupportMessageBody } from './supportAttachmentCodec';

const ActiveApi = isLiveStudentAccountEnabled() ? LiveApiClient : PreviewStudentApiClient;

const DRAFT_STORAGE_KEY = 'mn_student_unified_chat_draft_v9';
const UNIFIED_CHAT_CACHE_KEY = 'mn_student_unified_chat_cache_v1';
const UNIFIED_CHAT_CACHE_TTL_MS = 15 * 60 * 1000;

interface UnifiedChatCacheSnapshot {
  studentReferenceId: string | null;
  thread: UnifiedStudentThreadDto;
  attachments: UnifiedThreadAttachmentDto[];
  hasMoreOlder: boolean;
  savedAt: number;
}

let memoryUnifiedChatCache: UnifiedChatCacheSnapshot | null = null;

function readWarmUnifiedThreadCache(
  studentReferenceId?: string | null,
): UnifiedChatCacheSnapshot | null {
  const matchesOwner = (snap: UnifiedChatCacheSnapshot | null): snap is UnifiedChatCacheSnapshot => {
    if (!snap || !snap.thread) return false;
    if (Date.now() - snap.savedAt > UNIFIED_CHAT_CACHE_TTL_MS) return false;
    if (studentReferenceId && snap.studentReferenceId && snap.studentReferenceId !== studentReferenceId) {
      return false;
    }
    return true;
  };

  if (matchesOwner(memoryUnifiedChatCache)) {
    return memoryUnifiedChatCache;
  }
  if (typeof window === 'undefined' || !window.sessionStorage) return null;
  try {
    const raw = window.sessionStorage.getItem(UNIFIED_CHAT_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UnifiedChatCacheSnapshot;
    if (!matchesOwner(parsed)) return null;
    memoryUnifiedChatCache = parsed;
    return parsed;
  } catch {
    return null;
  }
}

function writeWarmUnifiedThreadCache(
  studentReferenceId: string | null | undefined,
  thread: UnifiedStudentThreadDto,
  attachments: UnifiedThreadAttachmentDto[],
  hasMoreOlder: boolean,
): void {
  const snap: UnifiedChatCacheSnapshot = {
    studentReferenceId: studentReferenceId ?? null,
    thread,
    attachments,
    hasMoreOlder,
    savedAt: Date.now(),
  };
  memoryUnifiedChatCache = snap;
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.setItem(UNIFIED_CHAT_CACHE_KEY, JSON.stringify(snap));
  } catch {
    // ignore storage quota errors
  }
}

export function primeUnifiedChatCache(
  studentReferenceId: string | null | undefined,
  thread: UnifiedStudentThreadDto,
  attachments: UnifiedThreadAttachmentDto[],
  hasMoreOlder: boolean,
): void {
  writeWarmUnifiedThreadCache(studentReferenceId, thread, attachments, hasMoreOlder);
}

export function clearUnifiedChatCache(): void {
  memoryUnifiedChatCache = null;
  if (typeof window === 'undefined' || !window.sessionStorage) return;
  try {
    window.sessionStorage.removeItem(UNIFIED_CHAT_CACHE_KEY);
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function readChatDraft(): string {
  if (typeof window === 'undefined') return '';
  try {
    return window.sessionStorage.getItem(DRAFT_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveChatDraft(value: string): void {
  if (typeof window === 'undefined') return;
  try {
    if (value) window.sessionStorage.setItem(DRAFT_STORAGE_KEY, value);
    else window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

function makeClientKey(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function daySeparatorLabel(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const now = new Date();
  const todayKey = now.toDateString();
  const yesterday = new Date(now.getTime() - 86_400_000).toDateString();
  if (date.toDateString() === todayKey) return 'اليوم';
  if (date.toDateString() === yesterday) return 'أمس';
  return date.toLocaleDateString('ar', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: date.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
  });
}

function formatMessageTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' });
}

function extractUrls(text: string): string[] {
  const matches = text.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi);
  return matches ? [...new Set(matches)] : [];
}

function normalizeArabicText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim();
}

interface OptimisticBubble {
  tempId: string;
  body: string;
  status: 'SENDING' | 'FAILED';
  createdAt: string;
  idemKey: string;
}

const SERVICE_STATUS_AR: Record<string, string> = {
  REQUESTED: 'تم الاستلام',
  UNDER_REVIEW: 'قيد المراجعة',
  AWAITING_INFO: 'بانتظار استكمال بيانات',
  WAITING_STUDENT: 'بانتظار ردك',
  QUOTED: 'عرض سعر جاهز',
  AWAITING_PAYMENT: 'بانتظار الدفع',
  IN_PROGRESS: 'قيد التنفيذ',
  READY_FOR_DELIVERY: 'جاهز للاستلام',
  COMPLETED: 'مكتمل',
  CANCELLED: 'ملغى',
};

export interface UnifiedChatContextRequest {
  id: string;
  publicId: string;
  serviceTitle: string;
  status: string;
}

interface PendingAttachmentItem {
  kind: 'FILE' | 'SAVED_DOCUMENT';
  file?: File;
  assetId?: string;
  filename: string;
  mimeType: string;
  byteSize?: number;
}

export function StudentDirectMessagingHub({
  studentReferenceId,
  studentDisplayName,
  contextRequest,
  onClearContextRequest,
  onOpenServiceRequest,
  onOpenNotificationSettings,
  onUnreadCountChange,
  onThreadMarkedRead,
}: {
  studentReferenceId?: string | null;
  studentDisplayName?: string;
  contextRequest?: UnifiedChatContextRequest | null;
  onClearContextRequest?: () => void;
  onOpenServiceRequest?: (requestId: string) => void;
  onOpenNotificationSettings?: () => void;
  onUnreadCountChange?: (unreadCount: number) => void;
  onThreadMarkedRead?: () => void;
}) {
  const initialCacheRef = useRef<UnifiedChatCacheSnapshot | null>(
    readWarmUnifiedThreadCache(studentReferenceId),
  );
  const [thread, setThread] = useState<UnifiedStudentThreadDto | null>(
    () => initialCacheRef.current?.thread ?? null,
  );
  const [attachments, setAttachments] = useState<UnifiedThreadAttachmentDto[]>(
    () => initialCacheRef.current?.attachments ?? [],
  );
  const [loading, setLoading] = useState<boolean>(() => !initialCacheRef.current);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreOlder, setHasMoreOlder] = useState<boolean>(
    () => initialCacheRef.current?.hasMoreOlder ?? false,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [optimisticQueue, setOptimisticQueue] = useState<OptimisticBubble[]>([]);

  const [draft, setDraft] = useState<string>(() => readChatDraft());
  const [pendingAttachment, setPendingAttachment] = useState<PendingAttachmentItem | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [savedDocsOpen, setSavedDocsOpen] = useState(false);
  const [savedDocs, setSavedDocs] = useState<StudentOwnedAssetDto[]>([]);
  const [loadingSavedDocs, setLoadingSavedDocs] = useState(false);

  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [pendingRetryKey, setPendingRetryKey] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);

  const [infoDrawerOpen, setInfoDrawerOpen] = useState(false);
  const [infoTab, setInfoTab] = useState<'SEARCH' | 'FILES' | 'REQUESTS' | 'LINKS'>('SEARCH');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRequestId, setFilterRequestId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const hasThreadRef = useRef<boolean>(Boolean(initialCacheRef.current));

  const loadThread = useCallback(
    async (silent = false) => {
      const useSilent = silent || hasThreadRef.current;
      if (!useSilent) setLoading(true);
      else setRefreshing(true);
      setLoadError(null);
      try {
        const res = await ActiveApi.getMyUnifiedThread({
          limit: 80,
          ...(filterRequestId ? { requestId: filterRequestId } : {}),
        });
        const nextHasMore = Boolean((res.thread as { hasMore?: boolean }).hasMore);
        const nextAttachments = res.attachments ?? [];
        setThread(res.thread);
        setHasMoreOlder(nextHasMore);
        setAttachments(nextAttachments);
        hasThreadRef.current = true;
        if (!filterRequestId) {
          writeWarmUnifiedThreadCache(studentReferenceId, res.thread, nextAttachments, nextHasMore);
        }
        onUnreadCountChange?.(res.thread.studentUnreadCount);

        if (res.thread.studentUnreadCount > 0) {
          void ActiveApi.markMyUnifiedThreadRead()
            .then((counts) => {
              onUnreadCountChange?.(counts.studentUnreadCount);
              onThreadMarkedRead?.();
              setThread((prev) => {
                if (!prev) return prev;
                const updated = { ...prev, studentUnreadCount: counts.studentUnreadCount };
                if (!filterRequestId) {
                  writeWarmUnifiedThreadCache(studentReferenceId, updated, nextAttachments, nextHasMore);
                }
                return updated;
              });
            })
            .catch(() => {
              // preserve current count if mark-read failed
            });
        }
      } catch (err) {
        if (!hasThreadRef.current) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'تعذر تحميل سجل المحادثة الموحدة حالياً. يرجى المحاولة مرة أخرى.',
          );
        }
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [filterRequestId, onUnreadCountChange, onThreadMarkedRead, studentReferenceId],
  );

  const handleLoadOlderMessages = async () => {
    const earliest = thread?.messages?.[0]?.createdAt;
    if (!earliest || loadingOlder) return;
    setLoadingOlder(true);
    try {
      const res = await ActiveApi.getMyUnifiedThread({
        limit: 80,
        beforeCursor: earliest,
        ...(filterRequestId ? { requestId: filterRequestId } : {}),
      });
      const olderMsgs = res.thread.messages ?? [];
      const nextHasMore = Boolean((res.thread as { hasMore?: boolean }).hasMore);
      setHasMoreOlder(nextHasMore);
      setThread((prev) => {
        if (!prev) return res.thread;
        const existingIds = new Set(prev.messages.map((m) => m.id));
        const merged = [...olderMsgs.filter((m) => !existingIds.has(m.id)), ...prev.messages];
        const nextThread = { ...prev, messages: merged };
        if (!filterRequestId) {
          writeWarmUnifiedThreadCache(studentReferenceId, nextThread, attachments, nextHasMore);
        }
        return nextThread;
      });
    } catch {
      // non-fatal
    } finally {
      setLoadingOlder(false);
    }
  };

  useEffect(() => {
    void loadThread(!filterRequestId && hasThreadRef.current);
  }, [loadThread, filterRequestId]);

  useEffect(() => {
    if (thread && !filterRequestId) {
      writeWarmUnifiedThreadCache(studentReferenceId, thread, attachments, hasMoreOlder);
    }
  }, [thread, attachments, hasMoreOlder, filterRequestId, studentReferenceId]);

  useEffect(() => {
    saveChatDraft(draft);
  }, [draft]);

  useEffect(() => {
    if (!loading && thread?.messages.length) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [loading, thread?.messages.length]);

  const openSavedDocumentsPicker = async () => {
    setAttachMenuOpen(false);
    setSavedDocsOpen(true);
    setLoadingSavedDocs(true);
    try {
      const [pdfs, imgs] = await Promise.allSettled([
        ActiveApi.listMyActiveStudentAssets('application/pdf'),
        ActiveApi.listMyActiveStudentAssets('image/'),
      ]);
      const combined: StudentOwnedAssetDto[] = [];
      const seen = new Set<string>();
      for (const res of [pdfs, imgs]) {
        if (res.status === 'fulfilled') {
          for (const item of res.value.items || []) {
            if (!seen.has(item.id)) {
              seen.add(item.id);
              combined.push(item);
            }
          }
        }
      }
      setSavedDocs(combined);
    } catch {
      setSavedDocs([]);
    } finally {
      setLoadingSavedDocs(false);
    }
  };

  const handleFileChosen = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    setAttachMenuOpen(false);
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setSendError('حجم الملف يتجاوز الحد المسموح (8 ميجابايت).');
      return;
    }
    setSendError(null);
    setPendingAttachment({
      kind: 'FILE',
      file,
      filename: file.name,
      mimeType: file.type || 'application/octet-stream',
      byteSize: file.size,
    });
  };

  const handleSend = async (e?: FormEvent) => {
    e?.preventDefault();
    const cleanText = draft.trim();
    if ((!cleanText && !pendingAttachment) || sending) return;

    const idemKey = pendingRetryKey || makeClientKey('chat');
    setPendingRetryKey(idemKey);
    setSending(true);
    setSendError(null);
    const optimisticBody =
      cleanText ||
      (pendingAttachment ? `مرفق: ${pendingAttachment.filename}` : 'جارٍ إرسال الرسالة...');
    const tempId = `opt-${idemKey}`;
    setOptimisticQueue((prev) => [
      ...prev.filter((b) => b.tempId !== tempId),
      {
        tempId,
        body: optimisticBody,
        status: 'SENDING',
        createdAt: new Date().toISOString(),
        idemKey,
      },
    ]);

    try {
      if (pendingAttachment?.kind === 'FILE' && pendingAttachment.file) {
        const uploaded = await ActiveApi.uploadMyUnifiedThreadAttachment(pendingAttachment.file, {
          sendMessage: true,
          caption: cleanText || `تم إرفاق الملف: ${pendingAttachment.filename}`,
          serviceRequestId: contextRequest?.id,
          idempotencyKey: idemKey,
        });
        if (uploaded.message) {
          setThread((prev) =>
            prev
              ? {
                  ...prev,
                  messages: prev.messages.some((m) => m.id === uploaded.message!.id)
                    ? prev.messages
                    : [...prev.messages, uploaded.message!],
                }
              : prev,
          );
        }
        if (uploaded.attachment) {
          setAttachments((prev) => [uploaded.attachment, ...prev]);
        }
      } else if (pendingAttachment?.kind === 'SAVED_DOCUMENT' && pendingAttachment.assetId) {
        // Attach saved document by reference via canonical V9 endpoint (zero duplicate upload)
        const res = await ActiveApi.attachSavedDocumentToUnifiedThread({
          assetId: pendingAttachment.assetId,
          body: cleanText || `مشاركة مستند محفوظ من مكتبتي: ${pendingAttachment.filename}`,
          serviceRequestId: contextRequest?.id ?? null,
          idempotencyKey: idemKey,
        });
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
      } else {
        let contextCard: UnifiedThreadContextCardDto | null = null;
        if (contextRequest) {
          contextCard = {
            cardKind: 'SERVICE_REQUEST',
            serviceRequestId: contextRequest.id,
            serviceRequestPublicId: contextRequest.publicId,
            serviceTitle: contextRequest.serviceTitle,
            serviceStatus: contextRequest.status,
          };
        }

        const res = await ActiveApi.sendMyUnifiedThreadMessage({
          body: cleanText,
          contextCard,
          idempotencyKey: idemKey,
        });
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
      }

      setOptimisticQueue((prev) => prev.filter((b) => b.tempId !== tempId));
      setDraft('');
      saveChatDraft('');
      setPendingAttachment(null);
      setPendingRetryKey(null);
      onClearContextRequest?.();
    } catch (err) {
      setOptimisticQueue((prev) =>
        prev.map((b) => (b.tempId === tempId ? { ...b, status: 'FAILED' } : b)),
      );
      setSendError(
        err instanceof Error
          ? err.message
          : 'تعذر إرسال الرسالة. تم حفظ مسودتك ويمكنك إعادة المحاولة بأمان دون تكرار.',
      );
    } finally {
      setSending(false);
    }
  };

  const handleDownloadAttachment = async (attachmentId: string, filename: string) => {
    setDownloadingId(attachmentId);
    try {
      await ActiveApi.downloadMyUnifiedThreadAttachment(attachmentId, filename);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'تعذر تنزيل الملف حالياً.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDownloadDeliverable = async (
    requestId: string,
    deliverableId: string,
    filename: string,
  ) => {
    setDownloadingId(deliverableId);
    try {
      await ActiveApi.downloadMyServiceDeliverable(requestId, deliverableId, filename);
    } catch (err) {
      setSendError(err instanceof Error ? err.message : 'تعذر تنزيل المخرج الرسمي.');
    } finally {
      setDownloadingId(null);
    }
  };

  const visibleMessages = useMemo(() => {
    const msgs = thread?.messages ?? [];
    const q = normalizeArabicText(searchQuery);
    if (!q) return msgs;
    return msgs.filter(
      (m) =>
        normalizeArabicText(m.body).includes(q) ||
        normalizeArabicText(m.contextCard?.serviceTitle || '').includes(q) ||
        normalizeArabicText(m.contextCard?.serviceRequestPublicId || '').includes(q) ||
        normalizeArabicText(m.contextCard?.filename || '').includes(q),
    );
  }, [thread?.messages, searchQuery]);

  const sharedLinks = useMemo(() => {
    const all: Array<{ url: string; date: string }> = [];
    const seen = new Set<string>();
    for (const msg of thread?.messages ?? []) {
      for (const url of extractUrls(msg.body)) {
        if (!seen.has(url)) {
          seen.add(url);
          all.push({ url, date: msg.createdAt });
        }
      }
    }
    return all;
  }, [thread?.messages]);

  const renderMessageBubble = (msg: UnifiedThreadMessageDto) => {
    const isStudent = msg.authorKind === 'STUDENT';
    const parsedLegacy = parseSupportMessageBody(msg.body);
    const card = msg.contextCard;
    const isFileCard =
      card && (card.cardKind === 'CHAT_ATTACHMENT' || card.cardKind === 'OFFICIAL_DELIVERY');
    const isRequestCard =
      card &&
      (card.cardKind === 'SERVICE_REQUEST' ||
        card.cardKind === 'SERVICE_NOTICE' ||
        card.cardKind === 'REVISION_REQUEST');

    return (
      <div
        key={msg.id}
        className={`flex flex-col ${isStudent ? 'items-start' : 'items-end'}`}
      >
        <div
          className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-3 py-2.5 shadow-2xs space-y-2 ${
            isStudent
              ? 'rounded-tr-sm bg-[#142B5F] text-white'
              : 'rounded-tl-sm border border-[#142B5F]/12 dark:border-[#7EAEE5]/25 bg-white dark:bg-[#10264A] text-[#142B5F] dark:text-[#F1F5F9]'
          }`}
        >
          <div className="flex items-center justify-between gap-3 text-[9.5px] font-bold opacity-85">
            <span>{isStudent ? studentDisplayName || 'أنت' : 'فريق منارتك'}</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              {formatMessageTime(msg.createdAt)}
              {isStudent &&
                (thread?.lastStaffReadAt &&
                new Date(thread.lastStaffReadAt).getTime() >= new Date(msg.createdAt).getTime() ? (
                  <CheckCheck className="h-3 w-3 text-[#38C6D4]" aria-label="تمت القراءة" />
                ) : (
                  <Check className="h-3 w-3 text-white/75" aria-label="مرسلة" />
                ))}
            </span>
          </div>

          {parsedLegacy.text && (
            <p className="whitespace-pre-wrap break-words text-[11.5px] sm:text-[12.5px] font-medium leading-relaxed">
              {parsedLegacy.text}
            </p>
          )}

          {/* Inline Request Context Card (opens exact service request in خدماتي) */}
          {isRequestCard && card && (
            <div
              className={`rounded-xl border p-2.5 space-y-1.5 ${
                isStudent
                  ? 'border-white/20 bg-white/10 text-white'
                  : 'border-[#0E7C86]/25 dark:border-[#38C6D4]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/80 text-[#142B5F] dark:text-white'
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[9.5px] font-bold">
                <span className={isStudent ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'}>
                  {card.cardKind === 'SERVICE_NOTICE'
                    ? 'إشعار مرتبط بطلب خدمة'
                    : card.cardKind === 'REVISION_REQUEST'
                      ? 'طلب تصحيح مخرج'
                      : 'طلب خدمة'}
                </span>
                {card.serviceRequestPublicId && (
                  <span className="tabular-nums opacity-85">#{card.serviceRequestPublicId}</span>
                )}
              </div>
              {card.serviceTitle && (
                <p className="text-[11px] font-bold leading-snug">{card.serviceTitle}</p>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {card.serviceStatus && (
                  <span className="text-[9.5px] font-semibold opacity-80">
                    {SERVICE_STATUS_AR[card.serviceStatus] || card.serviceStatus}
                  </span>
                )}
                {card.serviceRequestId && onOpenServiceRequest && (
                  <button
                    type="button"
                    onClick={() => onOpenServiceRequest(card.serviceRequestId!)}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer transition-colors ${
                      isStudent
                        ? 'bg-white text-[#142B5F] hover:bg-[#DFC276]'
                        : 'bg-[#142B5F] text-white hover:bg-[#0E7C86]'
                    }`}
                  >
                    <span>عرض تفاصيل الطلب</span>
                    <ArrowUpLeft className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
          )}

          {/* Inline File / Official Delivery Card */}
          {isFileCard && card && (
            <div
              className={`rounded-xl border p-2.5 space-y-2 ${
                isStudent
                  ? 'border-white/20 bg-white/10 text-white'
                  : card.cardKind === 'OFFICIAL_DELIVERY'
                    ? 'border-[#DFC276]/55 bg-[#FCFAF3] dark:bg-[#0B1529] dark:border-[#DFC276]/35 text-[#142B5F] dark:text-white'
                    : 'border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/80 text-[#142B5F] dark:text-white'
              }`}
            >
              <div className="flex items-start gap-2">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white">
                  {card.cardKind === 'OFFICIAL_DELIVERY' ? (
                    <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                </span>
                <div className="min-w-0 flex-1">
                  <span
                    className={`block text-[9.5px] font-bold ${
                      isStudent ? 'text-[#DFC276]' : 'text-[#0E7C86] dark:text-[#38C6D4]'
                    }`}
                  >
                    {card.cardKind === 'OFFICIAL_DELIVERY' ? 'مخرج رسمي جاهز للاستلام' : 'ملف مرفق'}
                    {card.serviceRequestPublicId ? ` · #${card.serviceRequestPublicId}` : ''}
                  </span>
                  <p className="text-[11px] font-bold break-words">
                    {card.filename || 'مستند مرفق'}
                  </p>
                  {typeof card.byteSize === 'number' && card.byteSize > 0 && (
                    <span className="text-[9.5px] opacity-75 tabular-nums">
                      {formatAttachmentSize(card.byteSize)}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {card.cardKind === 'OFFICIAL_DELIVERY' &&
                card.serviceRequestId &&
                card.deliverableId ? (
                  <>
                    <button
                      type="button"
                      disabled={downloadingId === card.deliverableId}
                      onClick={() =>
                        void handleDownloadDeliverable(
                          card.serviceRequestId!,
                          card.deliverableId!,
                          card.filename || 'deliverable',
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#142B5F] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer disabled:opacity-50"
                    >
                      <Download className="h-3 w-3" aria-hidden="true" />
                      <span>تحميل المخرج</span>
                    </button>
                    {onOpenServiceRequest && (
                      <button
                        type="button"
                        onClick={() => onOpenServiceRequest(card.serviceRequestId!)}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/20 dark:border-white/20 bg-white dark:bg-[#10264A] px-2.5 py-1 text-[10px] font-bold text-[#142B5F] dark:text-white cursor-pointer"
                      >
                        <span>تأكيد الاستلام في الطلب</span>
                        <ArrowUpLeft className="h-3 w-3" aria-hidden="true" />
                      </button>
                    )}
                  </>
                ) : card.attachmentId ? (
                  <button
                    type="button"
                    disabled={downloadingId === card.attachmentId}
                    onClick={() =>
                      void handleDownloadAttachment(
                        card.attachmentId!,
                        card.filename || 'attachment',
                      )
                    }
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[10px] font-bold cursor-pointer disabled:opacity-50 ${
                      isStudent
                        ? 'bg-white text-[#142B5F] hover:bg-[#DFC276]'
                        : 'bg-[#0E7C86] text-white hover:bg-[#142B5F]'
                    }`}
                  >
                    <Download className="h-3 w-3" aria-hidden="true" />
                    <span>تحميل الملف</span>
                  </button>
                ) : null}
              </div>
            </div>
          )}

          {/* Legacy inline attachment tags */}
          {parsedLegacy.attachments.length > 0 && (
            <div className="space-y-1.5">
              {parsedLegacy.attachments.map((att) => (
                <button
                  key={att.id}
                  type="button"
                  onClick={() => void handleDownloadAttachment(att.id, att.filename)}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-[10.5px] font-bold cursor-pointer ${
                    isStudent
                      ? 'border-white/25 bg-white/10 text-white'
                      : 'border-[#142B5F]/15 bg-[#F6F8FA] text-[#142B5F]'
                  }`}
                >
                  <span className="truncate">{att.filename}</span>
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  };

  return (
    <section
      aria-label="مراسلاتي — محادثة موحدة مع فريق منارتك"
      className="mt-0 rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/26 bg-white dark:bg-[#10264A] shadow-xs overflow-hidden font-['Cairo',sans-serif] flex flex-col"
    >
      {/* Direct Chat Header: فريق منارتك — الدعم والخدمات الطلابية */}
      <header className="bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3.5 py-3 text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white/15 border border-white/25 text-white">
            <MessageSquare className="h-4.5 w-4.5 text-[#DFC276]" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 className="text-[13px] sm:text-[14px] font-bold text-white leading-tight truncate">
              فريق منارتك
            </h2>
            <p className="mt-0.5 text-[10px] sm:text-[11px] font-medium text-[#DDEFF2] leading-snug whitespace-normal font-['Cairo',sans-serif]">
              الدعم والخدمات الطلابية · محادثة واحدة دائمة
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => void loadThread(Boolean(thread))}
            aria-label="تحديث المحادثة"
            title="تحديث الرسائل"
            className="grid h-8 w-8 place-items-center rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-white cursor-pointer transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading || refreshing ? 'animate-spin' : ''}`} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setInfoDrawerOpen((v) => !v)}
            aria-label="معلومات المحادثة"
            aria-expanded={infoDrawerOpen}
            title="معلومات المحادثة والبحث والملفات"
            className="grid h-8 w-8 place-items-center rounded-xl bg-white/12 hover:bg-white/22 border border-white/20 text-white cursor-pointer transition-colors"
          >
            <MoreVertical className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Active filter indicator if filtering by specific service request */}
      {filterRequestId && (
        <div className="bg-[#FCFAF3] dark:bg-[#0B1529] border-b border-[#DFC276]/40 px-3 py-1.5 flex items-center justify-between gap-2 text-[10.5px]">
          <span className="font-bold text-[#142B5F] dark:text-[#DFC276]">
            تصفية الرسائل المرتبطة بطلب محدد فقط
          </span>
          <button
            type="button"
            onClick={() => setFilterRequestId(null)}
            className="font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
          >
            عرض كامل المحادثة
          </button>
        </div>
      )}

      {/* V4.0 Conversation Info Drawer (Search, Shared Files, Linked Requests, Shared Links, Notification Settings) */}
      {infoDrawerOpen && (
        <div className="border-b border-[#142B5F]/12 dark:border-[#7EAEE5]/25 bg-[#F6F8FA] dark:bg-[#0B1529]/90 p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[11.5px] font-bold text-[#142B5F] dark:text-white">
              <Info className="h-4 w-4 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
              <span>معلومات المحادثة</span>
            </div>
            <button
              type="button"
              onClick={() => setInfoDrawerOpen(false)}
              aria-label="إغلاق معلومات المحادثة"
              className="grid h-6 w-6 place-items-center rounded-lg text-[#5C707C] hover:bg-white dark:hover:bg-[#10264A] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#142B5F]/10 bg-white dark:bg-[#10264A] p-1">
            {[
              { id: 'SEARCH' as const, label: 'البحث' },
              { id: 'FILES' as const, label: `الملفات (${attachments.length})` },
              {
                id: 'REQUESTS' as const,
                label: `الطلبات (${thread?.linkedRequests.length ?? 0})`,
              },
              { id: 'LINKS' as const, label: `الروابط (${sharedLinks.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setInfoTab(t.id)}
                className={`rounded-lg py-1 px-1.5 text-[10px] font-bold cursor-pointer truncate ${
                  infoTab === t.id
                    ? 'bg-[#142B5F] text-white'
                    : 'text-[#142B5F] dark:text-[#DCE7F0] hover:bg-[#F6F8FA] dark:hover:bg-[#152E56]'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {infoTab === 'SEARCH' && (
            <div className="relative">
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ابحث داخل رسائلك أو أرقام الطلبات..."
                className="mn-chat-search-input w-full h-8 rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/25 bg-white dark:bg-[#10264A] pr-8 pl-3 font-['Cairo',sans-serif] text-[11px] placeholder:text-[11px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
              />
              <Search className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#0E7C86]" />
            </div>
          )}

          {infoTab === 'FILES' && (
            <div className="max-h-36 overflow-y-auto space-y-1.5">
              {attachments.length === 0 ? (
                <p className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] text-center py-2">
                  لا توجد ملفات متبادلة في المحادثة بعد.
                </p>
              ) : (
                attachments.map((att) => (
                  <div
                    key={att.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#142B5F]/10 bg-white dark:bg-[#10264A] px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-bold text-[#142B5F] dark:text-white truncate">
                        {att.filename}
                      </p>
                      <span className="text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                        {formatAttachmentSize(att.byteSize)} ·{' '}
                        {att.uploaderKind === 'AGENT' ? 'منارتك' : 'أنت'}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleDownloadAttachment(att.id, att.filename)}
                      className="shrink-0 rounded-lg bg-[#0E7C86] px-2 py-1 text-[9.5px] font-bold text-white cursor-pointer"
                    >
                      تحميل
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {infoTab === 'REQUESTS' && (
            <div className="max-h-36 overflow-y-auto space-y-1.5">
              {(thread?.linkedRequests ?? []).length === 0 ? (
                <p className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] text-center py-2">
                  لا توجد طلبات خدمات مرتبطة بعد.
                </p>
              ) : (
                (thread?.linkedRequests ?? []).map((req) => (
                  <div
                    key={req.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[#142B5F]/10 bg-white dark:bg-[#10264A] px-2.5 py-1.5"
                  >
                    <div className="min-w-0">
                      <p className="text-[10.5px] font-bold text-[#142B5F] dark:text-white truncate">
                        {req.serviceTitle}
                      </p>
                      <span className="text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7] tabular-nums">
                        #{req.publicId} · {SERVICE_STATUS_AR[req.status] || req.status}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setFilterRequestId(req.id);
                          setInfoDrawerOpen(false);
                        }}
                        className="rounded-lg border border-[#0E7C86]/35 px-2 py-1 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer"
                      >
                        تصفية
                      </button>
                      {onOpenServiceRequest && (
                        <button
                          type="button"
                          onClick={() => onOpenServiceRequest(req.id)}
                          className="rounded-lg bg-[#142B5F] px-2 py-1 text-[9.5px] font-bold text-white cursor-pointer"
                        >
                          فتح الطلب
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {infoTab === 'LINKS' && (
            <div className="max-h-36 overflow-y-auto space-y-1">
              {sharedLinks.length === 0 ? (
                <p className="text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] text-center py-2">
                  لا توجد روابط مشتركة في المحادثة.
                </p>
              ) : (
                sharedLinks.map((lk) => (
                  <a
                    key={lk.url}
                    href={lk.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1.5 rounded-lg border border-[#142B5F]/10 bg-white dark:bg-[#10264A] px-2.5 py-1.5 text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline truncate"
                  >
                    <Link2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span dir="ltr" className="truncate">
                      {lk.url}
                    </span>
                  </a>
                ))
              )}
            </div>
          )}

          {onOpenNotificationSettings && (
            <div className="pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20 flex justify-end">
              <button
                type="button"
                onClick={onOpenNotificationSettings}
                className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                <span>إعدادات إشعارات المراسلات</span>
              </button>
            </div>
          )}
        </div>
      )}

      {/* Messages Timeline Body */}
      <div className="min-h-[320px] max-h-[520px] overflow-y-auto bg-[#F6F8FA] dark:bg-[#09152F] px-3 py-3 space-y-2.5">
        {loading ? (
          <div className="py-12 flex flex-col items-center justify-center gap-2 text-[#5C707C] dark:text-[#9BB4C7]">
            <Loader2 className="h-6 w-6 animate-spin text-[#0E7C86]" />
            <span className="text-[11px] font-bold">جارٍ تحميل محادثتك مع فريق منارتك...</span>
          </div>
        ) : loadError ? (
          <div role="alert" className="rounded-xl border border-rose-300/60 bg-white dark:bg-[#10264A] p-4 text-center space-y-2">
            <AlertTriangle className="mx-auto h-5 w-5 text-rose-600" />
            <p className="text-[11.5px] font-bold text-[#142B5F] dark:text-white">{loadError}</p>
            <button
              type="button"
              onClick={() => void loadThread(false)}
              className="rounded-lg bg-[#142B5F] px-3 py-1.5 text-[10.5px] font-bold text-white cursor-pointer"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : visibleMessages.length === 0 ? (
          <div className="py-8 text-center space-y-2">
            <span className="mx-auto grid h-11 w-11 place-items-center rounded-2xl bg-[#0E7C86] text-white shadow-xs">
              <MessageSquare className="h-5 w-5 text-white" aria-hidden="true" />
            </span>
            <h3 className="text-[12.5px] font-bold text-[#142B5F] dark:text-white">
              أهلاً بك في محادثتك الدائمة مع فريق منارتك
            </h3>
            <p className="mx-auto max-w-sm text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
              اكتب رسالتك أو استفسارك مباشرة أدناه دون الحاجة لإنشاء تذكرة أو عنوان. جميع استفساراتك وطلبات خدماتك تبقى في هذه المحادثة الواحدة.
            </p>
          </div>
        ) : (
          <>
            {hasMoreOlder && !searchQuery.trim() && (
              <div className="flex justify-center pb-1">
                <button
                  type="button"
                  disabled={loadingOlder}
                  onClick={() => void handleLoadOlderMessages()}
                  className="rounded-full border border-[#142B5F]/15 dark:border-[#7EAEE5]/30 bg-white dark:bg-[#10264A] px-3 py-1 text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer disabled:opacity-50"
                >
                  {loadingOlder ? 'جارٍ تحميل رسائل أقدم...' : 'تحميل رسائل أقدم'}
                </button>
              </div>
            )}
            {visibleMessages.map((msg, idx) => {
              const prev = idx > 0 ? visibleMessages[idx - 1] : null;
              const showDay =
                !prev ||
                new Date(prev.createdAt).toDateString() !== new Date(msg.createdAt).toDateString();
              return (
                <React.Fragment key={msg.id}>
                  {showDay && (
                    <div className="flex justify-center py-1">
                      <span className="rounded-full border border-[#142B5F]/10 dark:border-[#7EAEE5]/25 bg-white/90 dark:bg-[#10264A] px-3 py-0.5 text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                        {daySeparatorLabel(msg.createdAt)}
                      </span>
                    </div>
                  )}
                  {renderMessageBubble(msg)}
                </React.Fragment>
              );
            })}
            {optimisticQueue.map((opt) => (
              <div key={opt.tempId} className="flex flex-col items-start">
                <div
                  className={`max-w-[85%] rounded-2xl rounded-tr-sm px-3 py-2 text-white shadow-2xs space-y-1 ${
                    opt.status === 'FAILED' ? 'bg-rose-700' : 'bg-[#142B5F]/80'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[9.5px] font-bold opacity-85">
                    <span>{studentDisplayName || 'أنت'}</span>
                    <span>{opt.status === 'FAILED' ? 'فشل الإرسال' : 'جارٍ الإرسال...'}</span>
                  </div>
                  <p className="text-[11.5px] font-medium whitespace-pre-wrap break-words">
                    {opt.body}
                  </p>
                  {opt.status === 'FAILED' && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => void handleSend()}
                        className="rounded-md bg-white px-2 py-0.5 text-[9.5px] font-bold text-rose-800 cursor-pointer"
                      >
                        إعادة المحاولة
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setOptimisticQueue((prev) => prev.filter((b) => b.tempId !== opt.tempId))
                        }
                        className="text-[9.5px] font-bold text-white/85 hover:underline cursor-pointer"
                      >
                        تجاهل
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Optional Request Context Banner when jumping from a specific service request */}
      {contextRequest && (
        <div className="border-t border-[#DFC276]/45 bg-[#FCFAF3] dark:bg-[#10264A] px-3 py-2 flex items-center justify-between gap-2 text-[10.5px]">
          <div className="min-w-0">
            <span className="font-bold text-[#0E7C86] dark:text-[#38C6D4]">
              سياق الطلب المرتبط بالرسالة:
            </span>{' '}
            <span className="font-bold text-[#142B5F] dark:text-white">
              {contextRequest.serviceTitle} (#{contextRequest.publicId})
            </span>
          </div>
          {onClearContextRequest && (
            <button
              type="button"
              onClick={onClearContextRequest}
              aria-label="إزالة سياق الطلب"
              className="shrink-0 text-[#5C707C] hover:text-[#142B5F] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
        </div>
      )}

      {/* Pending attachment preview chip */}
      {pendingAttachment && (
        <div className="border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529] px-3 py-2 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white">
              <FileText className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[10.5px] font-bold text-[#142B5F] dark:text-white truncate">
                {pendingAttachment.filename}
              </p>
              <span className="text-[9.5px] text-[#5C707C] dark:text-[#9BB4C7]">
                {pendingAttachment.kind === 'SAVED_DOCUMENT'
                  ? 'مرجع من مستنداتي (بدون نسخ مكرر)'
                  : pendingAttachment.byteSize
                    ? formatAttachmentSize(pendingAttachment.byteSize)
                    : 'جاهز للإرسال'}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setPendingAttachment(null)}
            aria-label="إزالة المرفق"
            className="grid h-6 w-6 place-items-center rounded-lg text-[#5C707C] hover:bg-white dark:hover:bg-[#10264A] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Saved Documents Picker Modal/Drawer */}
      {savedDocsOpen && (
        <div className="border-t border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529] p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#142B5F] dark:text-white">
              اختر مستنداً من مكتبة «مستنداتي»
            </span>
            <button
              type="button"
              onClick={() => setSavedDocsOpen(false)}
              className="text-[10.5px] font-bold text-[#5C707C] hover:text-[#142B5F] cursor-pointer"
            >
              إغلاق
            </button>
          </div>
          {loadingSavedDocs ? (
            <p className="text-[10.5px] text-[#5C707C]">جارٍ تحميل مستنداتك...</p>
          ) : savedDocs.length === 0 ? (
            <p className="text-[10.5px] text-[#5C707C]">
              لا توجد مستندات محفوظة بعد. يمكنك إرفاق ملف جديد مباشرة.
            </p>
          ) : (
            <div className="max-h-32 overflow-y-auto space-y-1">
              {savedDocs.map((doc) => (
                <button
                  key={doc.id}
                  type="button"
                  onClick={() => {
                    setPendingAttachment({
                      kind: 'SAVED_DOCUMENT',
                      assetId: doc.id,
                      filename: doc.metadata?.originalFilename || doc.reference,
                      mimeType: doc.metadata?.mimeType || 'application/pdf',
                    });
                    setSavedDocsOpen(false);
                  }}
                  className="w-full flex items-center justify-between rounded-lg border border-[#142B5F]/10 bg-white dark:bg-[#10264A] px-2.5 py-1.5 text-right hover:border-[#0E7C86] cursor-pointer"
                >
                  <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-white truncate">
                    {doc.metadata?.originalFilename || doc.reference}
                  </span>
                  <span className="text-[9.5px] font-bold text-[#0E7C86]">اختيار</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Send error with idempotent retry */}
      {sendError && (
        <div role="alert" className="border-t border-rose-300/60 bg-rose-50/80 dark:bg-rose-950/40 px-3 py-2 flex items-center justify-between gap-2 text-[10.5px] font-bold text-rose-800 dark:text-rose-200">
          <span>{sendError}</span>
          {pendingRetryKey && (
            <button
              type="button"
              onClick={() => void handleSend()}
              className="shrink-0 rounded-lg bg-[#142B5F] px-2.5 py-1 text-[10px] font-bold text-white cursor-pointer"
            >
              إعادة المحاولة
            </button>
          )}
        </div>
      )}

      {/* Bottom Direct Composer (No subject/title required!) */}
      <form
        onSubmit={handleSend}
        className="relative border-t border-[#142B5F]/12 dark:border-[#7EAEE5]/25 bg-white dark:bg-[#10264A] p-2.5 flex items-end gap-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,.docx,image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleFileChosen}
        />
        <input
          ref={imageInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          className="hidden"
          onChange={handleFileChosen}
        />

        {/* Attachment Menu Button (مستنداتي / ملف جديد / صورة) */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setAttachMenuOpen((v) => !v)}
            aria-label="إرفاق ملف أو مستند"
            aria-expanded={attachMenuOpen}
            className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529] text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer transition-colors"
          >
            <Paperclip className="h-4 w-4" aria-hidden="true" />
          </button>

          {attachMenuOpen && (
            <div className="absolute bottom-11 right-0 z-30 w-44 rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/30 bg-white dark:bg-[#10264A] p-1.5 shadow-lg space-y-1">
              <button
                type="button"
                onClick={() => void openSavedDocumentsPicker()}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-bold text-[#142B5F] dark:text-white hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] cursor-pointer"
              >
                <FolderOpen className="h-3.5 w-3.5 text-[#0E7C86]" aria-hidden="true" />
                <span>مستنداتي المحفوظة</span>
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-bold text-[#142B5F] dark:text-white hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5 text-[#0E7C86]" aria-hidden="true" />
                <span>رفع ملف جديد</span>
              </button>
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="w-full flex items-center gap-2 rounded-lg px-2.5 py-2 text-[11px] font-bold text-[#142B5F] dark:text-white hover:bg-[#F6F8FA] dark:hover:bg-[#152E56] cursor-pointer"
              >
                <ImageIcon className="h-3.5 w-3.5 text-[#0E7C86]" aria-hidden="true" />
                <span>إرفاق صورة</span>
              </button>
            </div>
          )}
        </div>

        <textarea
          rows={1}
          value={draft}
          onChange={(e) => {
            setDraft(e.target.value);
            if (pendingRetryKey) setPendingRetryKey(null);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              void handleSend();
            }
          }}
          placeholder="اكتب رسالتك لفريق منارتك..."
          aria-label="اكتب رسالتك لفريق منارتك"
          className="mn-chat-composer-input flex-1 min-h-[38px] max-h-28 resize-none rounded-xl border border-[#142B5F]/15 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/80 px-3 py-2 font-['Cairo',sans-serif] text-[12px] placeholder:text-[12px] font-medium text-[#142B5F] dark:text-white placeholder:text-[#5C707C] dark:placeholder:text-[#9BB4C7] outline-none focus:border-[#0E7C86] dark:focus:border-[#38C6D4]"
        />

        <button
          type="submit"
          disabled={sending || (!draft.trim() && !pendingAttachment)}
          aria-label="إرسال الرسالة"
          className="h-9 shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-[#0E7C86] hover:bg-[#142B5F] px-3.5 text-[11px] font-bold text-white shadow-2xs cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
        >
          {sending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span>إرسال</span>
        </button>
      </form>

      <div className="px-3 py-1.5 bg-[#F6F8FA] dark:bg-[#0B1529] border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/18 flex items-center justify-between text-[9.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="h-3 w-3 text-[#0E7C86]" aria-hidden="true" />
          <span>محادثة خاصة ومشفّرة بحسابك في منارتك</span>
        </span>
        <span>PDF · DOCX · صور حتى 8 MB</span>
      </div>
    </section>
  );
}
