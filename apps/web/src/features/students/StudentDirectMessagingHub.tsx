import React, { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  Download,
  FileText,
  Globe,
  GraduationCap,
  HelpCircle,
  Loader2,
  MessageSquare,
  Paperclip,
  Plane,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { ApiClient } from '../../api/client';
import { SummarySectionCard } from './StudentExpandedSections';
import {
  encodeSupportAttachmentTag,
  formatAttachmentSize,
  parseSupportMessageBody,
  type ParsedSupportAttachment,
} from './supportAttachmentCodec';

interface SupportCaseItem {
  id: string;
  publicId: string;
  title: string;
  category: string;
  status: string;
  version: number;
  updatedAt: string;
  createdAt?: string;
}

interface SupportMessageItem {
  id: string;
  body: string;
  authorKind: 'STUDENT' | 'AGENT';
  createdAt: string;
}

interface SupportAttachmentMeta {
  id: string;
  caseId: string;
  uploaderKind: 'STUDENT' | 'AGENT';
  filename: string;
  mimeType: string;
  byteSize: number;
  createdAt: string;
}

const STATUS_LABELS_AR: Record<string, string> = {
  NEW: 'جديدة',
  OPEN: 'قيد المتابعة',
  WAITING_ON_STUDENT: 'بانتظار ردك',
  WAITING_ON_OWNER: 'قيد المراجعة',
  RESOLVED: 'تم الرد والحل',
  CLOSED: 'مغلقة',
  REOPENED: 'معاد فتحها',
  CANCELLED: 'ملغاة',
};

const QUICK_INQUIRY_CATEGORIES = [
  { id: 'OTHER', label: 'استفسار عام' },
  { id: 'SCHOLARSHIPS', label: 'المنح الدراسية' },
  { id: 'UNIVERSITIES', label: 'القبولات والجامعات' },
  { id: 'SERVICES', label: 'الخدمات والطلبات' },
  { id: 'COURSES', label: 'الدورات والاختبارات' },
  { id: 'FILES', label: 'المستندات والملفات' },
  { id: 'ACCOUNT', label: 'الحساب والدعم الفني' },
] as const;

export interface ServiceSectorDef {
  id: 'STUDENT_EDU' | 'GENERAL' | 'TRAVEL' | 'ACADEMY';
  label: string;
  subtitle: string;
  supportCategory: 'SCHOLARSHIPS' | 'SERVICES' | 'COURSES' | 'OTHER';
  icon: typeof GraduationCap;
  services: ReadonlyArray<string>;
}

export const MANARATAK_SERVICE_SECTORS: ReadonlyArray<ServiceSectorDef> = [
  {
    id: 'STUDENT_EDU',
    label: 'الخدمات الطلابية والتعليمية',
    subtitle: '11 مساراً للقبولات والمنح والوثائق الأكاديمية والتأشيرات',
    supportCategory: 'SERVICES',
    icon: GraduationCap,
    services: [
      'المنح الدراسية (بحث، ترشيح، تجهيز ومتابعة التقديم)',
      'الوثائق الأكاديمية والشهادات الداعمة (سيرة ذاتية، خطاب دافع، توصيات)',
      'القبولات الجامعية (بكالوريوس، ماجستير، دكتوراه، دبلوم، لغة)',
      'الترجمة الأكاديمية والمعتمدة للشهادات وكشوف الدرجات',
      'التصديقات والمعادلات الرسمية للشهادات',
      'التأشيرات الدراسية وتجهيز ملف السفارة',
      'خدمات ما بعد القبول والسفر (سكن جامعي، استقبال، تأمين)',
      'المعاملات والوثائق الرسمية للطلاب',
      'الخدمات المالية الطلابية وتحويل الرسوم',
      'الاستشارات التعليمية والأكاديمية واختيار التخصص',
      'التسجيل في الاختبارات الدولية (IELTS / TOEFL / HSK / CSCA / GRE)',
    ],
  },
  {
    id: 'GENERAL',
    label: 'قطاع الخدمات العامة',
    subtitle: 'التسويق، البرمجة، الترجمة، المعاملات، والاستيراد التجاري',
    supportCategory: 'SERVICES',
    icon: Briefcase,
    services: [
      'التسويق والتصميم والهوية البصرية',
      'البرمجة والتطوير (مواقع، تطبيقات، أنظمة)',
      'الترجمة العامة والقانونية والتجارية',
      'التصديقات والمعاملات الرسمية',
      'الخدمات التجارية والاستيراد والتوريد',
    ],
  },
  {
    id: 'TRAVEL',
    label: 'قطاع السفر والسياحة',
    subtitle: 'الطيران، التأشيرات، الفنادق، الحج والعمرة، والسياحة العلاجية',
    supportCategory: 'SERVICES',
    icon: Plane,
    services: [
      'برامج الحج والعمرة',
      'حجوزات الطيران الدولية والداخلية',
      'التأشيرات السياحية والعائلية والزيارة',
      'حجوزات الفنادق والسكن',
      'السياحة العلاجية والتنسيق الطبي',
      'الرحلات والبرامج السياحية المتكاملة',
    ],
  },
  {
    id: 'ACADEMY',
    label: 'منصة منارتك التعليمية والتدريبية',
    subtitle: 'الدورات التدريبية والتأهيل والتحضير للاختبارات والشهادات',
    supportCategory: 'COURSES',
    icon: Globe,
    services: [
      'التسجيل في الدورات التدريبية والتأهيلية',
      'برامج التحضير المكثف للاختبارات الدولية',
      'الاستفسار عن الشهادات والتدريب المؤسسي',
    ],
  },
];

const ALLOWED_EXTENSIONS = '.pdf,.png,.jpg,.jpeg,.webp,.docx';
const MAX_BYTES = 8 * 1024 * 1024;

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

function validateSelectedFile(file: File): string | null {
  const allowed = [
    'application/pdf',
    'image/png',
    'image/jpeg',
    'image/webp',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  ];
  if (!allowed.includes(file.type)) {
    return 'الصيغ المدعومة فقط: PDF أو PNG أو JPEG أو WEBP أو Word (DOCX).';
  }
  if (file.size < 1 || file.size > MAX_BYTES) {
    return 'الحد الأقصى لحجم الملف الواحد هو 8 ميغابايت.';
  }
  return null;
}

export function StudentDirectMessagingHub({
  mode,
  initialOpenComposer = false,
  onClearInitialComposer,
}: {
  mode: 'MESSAGES' | 'REQUEST_SERVICE';
  initialOpenComposer?: boolean;
  onClearInitialComposer?: () => void;
}) {
  const [ready, setReady] = useState<boolean | null>(null);
  const [attachmentsReady, setAttachmentsReady] = useState(true);
  const [cases, setCases] = useState<SupportCaseItem[]>([]);
  const [selectedCaseId, setSelectedCaseId] = useState<string | null>(null);
  const [activeCase, setActiveCase] = useState<SupportCaseItem | null>(null);
  const [messages, setMessages] = useState<SupportMessageItem[]>([]);
  const [caseAttachments, setCaseAttachments] = useState<SupportAttachmentMeta[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Quick Ask / New Message composer
  const [composerOpen, setComposerOpen] = useState(initialOpenComposer);
  const [inquiryTitle, setInquiryTitle] = useState('');
  const [inquiryCategory, setInquiryCategory] = useState<string>('OTHER');
  const [inquiryBody, setInquiryBody] = useState('');
  const [inquiryFiles, setInquiryFiles] = useState<File[]>([]);

  // 4-Sector Service Request composer
  const [sectorId, setSectorId] = useState<ServiceSectorDef['id']>('STUDENT_EDU');
  const [selectedService, setSelectedService] = useState<string>(MANARATAK_SERVICE_SECTORS[0].services[0]);
  const [customServiceName, setCustomServiceName] = useState('');
  const [serviceDetails, setServiceDetails] = useState('');
  const [serviceFiles, setServiceFiles] = useState<File[]>([]);

  // Reply state
  const [replyBody, setReplyBody] = useState('');
  const [replyFiles, setReplyFiles] = useState<File[]>([]);

  const fileInputNewRef = useRef<HTMLInputElement | null>(null);
  const fileInputServiceRef = useRef<HTMLInputElement | null>(null);
  const fileInputReplyRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (initialOpenComposer) {
      setComposerOpen(true);
      setSelectedCaseId(null);
      onClearInitialComposer?.();
    }
  }, [initialOpenComposer, onClearInitialComposer]);

  const currentSector =
    MANARATAK_SERVICE_SECTORS.find((s) => s.id === sectorId) ?? MANARATAK_SERVICE_SECTORS[0];

  const loadCases = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const readiness = await ApiClient.mySupport<{ ready: boolean; attachments?: boolean }>('/readiness');
      setReady(readiness.ready);
      setAttachmentsReady(readiness.attachments !== false);
      if (!readiness.ready) {
        setCases([]);
        return;
      }
      const list = await ApiClient.mySupport<{ items: SupportCaseItem[] }>('/cases?limit=30');
      setCases(list.items || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر تحميل المحادثات حالياً.');
    } finally {
      setLoading(false);
    }
  }, []);

  const loadThread = useCallback(async (caseId: string) => {
    setLoading(true);
    setError(null);
    try {
      const [caseDetail, msgPage, attResult] = await Promise.all([
        ApiClient.mySupport<SupportCaseItem>(`/cases/${encodeURIComponent(caseId)}`),
        ApiClient.mySupport<{ items: SupportMessageItem[] }>(
          `/cases/${encodeURIComponent(caseId)}/messages?limit=50`,
        ),
        ApiClient.mySupport<{ items: SupportAttachmentMeta[] }>(
          `/cases/${encodeURIComponent(caseId)}/attachments`,
        ).catch(() => ({ items: [] })),
      ]);
      setActiveCase(caseDetail);
      setMessages(msgPage.items || []);
      setCaseAttachments(attResult.items || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر فتح المحادثة.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadCases();
  }, [loadCases]);

  useEffect(() => {
    if (selectedCaseId) {
      void loadThread(selectedCaseId);
    } else {
      setActiveCase(null);
      setMessages([]);
      setCaseAttachments([]);
    }
  }, [selectedCaseId, loadThread]);

  const addValidatedFiles = (
    incoming: FileList | null,
    setter: React.Dispatch<React.SetStateAction<File[]>>,
  ) => {
    if (!incoming || incoming.length === 0) return;
    setError(null);
    const valid: File[] = [];
    for (const file of Array.from(incoming)) {
      const err = validateSelectedFile(file);
      if (err) {
        setError(err);
        continue;
      }
      valid.push(file);
    }
    if (valid.length > 0) {
      setter((prev) => [...prev, ...valid].slice(0, 5));
    }
  };

  const handleDownload = async (caseId: string, att: ParsedSupportAttachment | SupportAttachmentMeta) => {
    setDownloadingId(att.id);
    setError(null);
    try {
      await ApiClient.downloadMySupportAttachment(caseId, att.id, att.filename);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'تعذر تنزيل الملف المرفق.');
    } finally {
      setDownloadingId(null);
    }
  };

  const uploadAndAppendAttachmentMessage = async (caseId: string, files: File[]) => {
    if (!files.length) return;
    const uploadedTags: string[] = [];
    for (const file of files) {
      const res = await ApiClient.uploadMySupportAttachment(caseId, file);
      uploadedTags.push(
        encodeSupportAttachmentTag({
          id: res.attachment.id,
          filename: res.attachment.filename,
          mimeType: res.attachment.mimeType,
          byteSize: res.attachment.byteSize,
        }),
      );
    }
    if (uploadedTags.length > 0) {
      await ApiClient.mySupport(`/cases/${encodeURIComponent(caseId)}/messages`, {
        body: { body: `مرفقات مرسلة:\n${uploadedTags.join('\n')}` },
        key: makeIdempotencyKey(),
      });
    }
  };

  const handleCreateInquiry = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const trimmedTitle = inquiryTitle.trim();
    const trimmedBody = inquiryBody.trim();
    if (trimmedTitle.length < 3 || trimmedBody.length < 3) {
      setError('يرجى كتابة عنوان ورسالة واضحة (3 أحرف على الأقل).');
      return;
    }
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const created = await ApiClient.mySupport<{ record: SupportCaseItem }>('/cases', {
        body: {
          title: trimmedTitle.slice(0, 160),
          category: inquiryCategory,
          body: trimmedBody.slice(0, 4000),
        },
        key: makeIdempotencyKey(),
      });
      if (inquiryFiles.length > 0) {
        await uploadAndAppendAttachmentMessage(created.record.id, inquiryFiles);
      }
      setInquiryTitle('');
      setInquiryBody('');
      setInquiryFiles([]);
      setComposerOpen(false);
      setNotice('تم إرسال رسالتك إلى فريق إدارة منارتك بنجاح وستصلك الردود هنا مباشرة.');
      await loadCases();
      setSelectedCaseId(created.record.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر إرسال الرسالة، حاول مجدداً.');
    } finally {
      setSending(false);
    }
  };

  const handleCreateServiceRequest = async (e: FormEvent) => {
    e.preventDefault();
    if (sending) return;
    const isCustom = selectedService === '__CUSTOM__';
    const serviceLabel = isCustom ? customServiceName.trim() : selectedService;
    if (serviceLabel.length < 3) {
      setError('يرجى اختيار الخدمة أو كتابة اسم الخدمة المطلوبة.');
      return;
    }
    const details = serviceDetails.trim();
    if (details.length < 5) {
      setError('يرجى كتابة تفاصيل طلبك بوضوح ليتمكن فريقنا من خدمتك بدقة.');
      return;
    }
    const fullTitle = `[${currentSector.label}] ${serviceLabel}`.slice(0, 160);
    const fullBody = [
      `القطاع: ${currentSector.label}`,
      `الخدمة المطلوبة: ${serviceLabel}`,
      '',
      'تفاصيل الطلب:',
      details,
    ]
      .join('\n')
      .slice(0, 4000);

    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const created = await ApiClient.mySupport<{ record: SupportCaseItem }>('/cases', {
        body: {
          title: fullTitle,
          category: currentSector.supportCategory,
          body: fullBody,
        },
        key: makeIdempotencyKey(),
      });
      if (serviceFiles.length > 0) {
        await uploadAndAppendAttachmentMessage(created.record.id, serviceFiles);
      }
      setCustomServiceName('');
      setServiceDetails('');
      setServiceFiles([]);
      setNotice('تم تسجيل طلب الخدمة وفتح محادثة مباشرة مع فريق التنفيذ لمتابعة تفاصيله وملفاته.');
      await loadCases();
      setSelectedCaseId(created.record.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر إرسال طلب الخدمة.');
    } finally {
      setSending(false);
    }
  };

  const handleSendReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCaseId || sending) return;
    const cleanText = replyBody.trim();
    if (!cleanText && replyFiles.length === 0) {
      setError('اكتب رسالتك أو أرفق ملفاً قبل الإرسال.');
      return;
    }
    setSending(true);
    setError(null);
    setNotice(null);
    try {
      const uploadedTags: string[] = [];
      for (const file of replyFiles) {
        const res = await ApiClient.uploadMySupportAttachment(selectedCaseId, file);
        uploadedTags.push(
          encodeSupportAttachmentTag({
            id: res.attachment.id,
            filename: res.attachment.filename,
            mimeType: res.attachment.mimeType,
            byteSize: res.attachment.byteSize,
          }),
        );
      }
      const composed = [cleanText, ...uploadedTags].filter(Boolean).join('\n').slice(0, 4000);
      await ApiClient.mySupport(`/cases/${encodeURIComponent(selectedCaseId)}/messages`, {
        body: { body: composed },
        key: makeIdempotencyKey(),
      });
      setReplyBody('');
      setReplyFiles([]);
      await loadThread(selectedCaseId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'تعذر إرسال الرد.');
    } finally {
      setSending(false);
    }
  };

  if (ready === false) {
    return (
      <SummarySectionCard title="التواصل المباشر مع الإدارة" icon={MessageSquare}>
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-4 text-center">
          <p className="text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
            قناة المراسلات قيد التهيئة حالياً
          </p>
          <p className="mt-1 text-[10.5px] text-[#5C707C] dark:text-[#9BB4C7]">
            يمكنك تحديث الصفحة بعد لحظات أو مراجعة طلباتك المسجلة في قسم الطلبات والفواتير.
          </p>
        </div>
      </SummarySectionCard>
    );
  }

  // Active Thread Detail View (works seamlessly after creating either an inquiry or a service request)
  if (selectedCaseId) {
    const isClosed = activeCase?.status === 'CLOSED' || activeCase?.status === 'CANCELLED';
    return (
      <SummarySectionCard
        title={activeCase?.title || 'محادثة مع فريق منارتك'}
        icon={MessageSquare}
        metaLabel={activeCase ? STATUS_LABELS_AR[activeCase.status] || activeCase.status : undefined}
        action={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadThread(selectedCaseId)}
              disabled={loading}
              aria-label="تحديث المحادثة"
              className="mn-workspace-btn-sm inline-flex items-center justify-center rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2 text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedCaseId(null)}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg border border-[#142B5F]/15 dark:border-[#7EAEE5]/28 bg-white dark:bg-[#10264A] px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-[#EDF5F5] cursor-pointer"
            >
              <ArrowRight className="h-3 w-3" aria-hidden="true" />
              <span>كل المحادثات</span>
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {error && (
            <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-[11px] font-bold text-rose-700 dark:text-rose-200">
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="rounded-xl border border-[#0E7C86]/30 bg-[#0E7C86]/10 px-3 py-2 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
              {notice}
            </div>
          )}

          {activeCase && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[10px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
              <span>رقم المحادثة: <span dir="ltr" className="text-[#142B5F] dark:text-white">{activeCase.publicId}</span></span>
              <span>آخر تحديث: {new Date(activeCase.updatedAt).toLocaleString('ar')}</span>
            </div>
          )}

          {/* Chat Thread */}
          <div className="space-y-2.5 max-h-[420px] overflow-y-auto px-0.5 py-1">
            {loading && messages.length === 0 ? (
              <div className="py-8 text-center text-[11px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                جارٍ تحميل الرسائل...
              </div>
            ) : messages.length === 0 ? (
              <div className="py-6 text-center text-[11px] text-[#5C707C] dark:text-[#9BB4C7]">
                لا توجد رسائل بعد.
              </div>
            ) : (
              messages.map((msg) => {
                const isStudent = msg.authorKind === 'STUDENT';
                const parsed = parseSupportMessageBody(msg.body);
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isStudent ? 'items-start' : 'items-end'}`}
                  >
                    <div
                      className={`max-w-[92%] sm:max-w-[82%] rounded-2xl px-3.5 py-2.5 shadow-2xs ${
                        isStudent
                          ? 'bg-[#0E7C86] text-white rounded-tr-sm'
                          : 'bg-[#F6F8FA] dark:bg-[#0B1529] border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 text-[#142B5F] dark:text-[#F1F5F9] rounded-tl-sm'
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between gap-3 text-[9.5px] font-bold opacity-85">
                        <span>{isStudent ? 'أنت' : 'إدارة وفريق منارتك'}</span>
                        <span dir="ltr" className="tabular-nums">
                          {new Date(msg.createdAt).toLocaleTimeString('ar', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      {parsed.text && (
                        <p className="whitespace-pre-wrap break-words text-[11.5px] sm:text-[12px] leading-relaxed font-medium">
                          {parsed.text}
                        </p>
                      )}
                      {parsed.attachments.length > 0 && (
                        <div className="mt-2 space-y-1.5">
                          {parsed.attachments.map((att) => (
                            <button
                              key={att.id}
                              type="button"
                              disabled={downloadingId === att.id}
                              onClick={() => void handleDownload(selectedCaseId, att)}
                              className={`w-full flex items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-right transition-colors cursor-pointer ${
                                isStudent
                                  ? 'bg-white/15 hover:bg-white/25 text-white'
                                  : 'bg-white dark:bg-[#10264A] border border-[#0E7C86]/25 hover:border-[#0E7C86] text-[#142B5F] dark:text-white'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <FileText className="h-4 w-4 shrink-0" aria-hidden="true" />
                                <span className="min-w-0">
                                  <span className="block truncate text-[10.5px] font-bold">{att.filename}</span>
                                  {att.byteSize > 0 && (
                                    <span className="block text-[9px] opacity-80" dir="ltr">
                                      {formatAttachmentSize(att.byteSize)}
                                    </span>
                                  )}
                                </span>
                              </span>
                              {downloadingId === att.id ? (
                                <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
                              ) : (
                                <Download className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              )}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* All Shared Files Drawer if any attachments exist */}
          {caseAttachments.length > 0 && (
            <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-2.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-[10.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                <Paperclip className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                <span>جميع الملفات المتبادلة في هذه المحادثة ({caseAttachments.length})</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {caseAttachments.map((att) => (
                  <button
                    key={att.id}
                    type="button"
                    disabled={downloadingId === att.id}
                    onClick={() => void handleDownload(selectedCaseId, att)}
                    className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-[#0E7C86]/25 bg-white dark:bg-[#10264A] px-2.5 text-[10px] font-bold text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer max-w-full"
                  >
                    <Download className="h-3 w-3 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                    <span className="truncate max-w-[160px]">{att.filename}</span>
                    <span className="text-[9px] text-[#5C707C] dark:text-[#9BB4C7]">
                      ({att.uploaderKind === 'AGENT' ? 'من الإدارة' : 'ملفك'})
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Reply Composer with File Attachment */}
          {isClosed ? (
            <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 text-center text-[11px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
              هذه المحادثة مغلقة. يمكنك فتح استفسار جديد في أي وقت.
            </div>
          ) : (
            <form onSubmit={handleSendReply} className="space-y-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/22 pt-2.5">
              <textarea
                value={replyBody}
                onChange={(e) => setReplyBody(e.target.value)}
                rows={3}
                maxLength={3500}
                placeholder="اكتب ردك هنا أو أرفق مستنداتك (PDF، صور، Word)..."
                className="w-full rounded-xl border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11.5px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86] focus:bg-white dark:focus:bg-[#10264A]"
              />
              {replyFiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {replyFiles.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/30 bg-[#0E7C86]/10 px-2 py-1 text-[10px] font-bold text-[#142B5F] dark:text-white"
                    >
                      <FileText className="h-3 w-3 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                      <span className="truncate max-w-[140px]">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => setReplyFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[#5C707C] hover:text-rose-600 cursor-pointer"
                        aria-label="إزالة الملف"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <input
                    ref={fileInputReplyRef}
                    type="file"
                    accept={ALLOWED_EXTENSIONS}
                    multiple
                    className="hidden"
                    onChange={(e) => {
                      addValidatedFiles(e.target.files, setReplyFiles);
                      e.target.value = '';
                    }}
                  />
                  {attachmentsReady && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => fileInputReplyRef.current?.click()}
                      className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                      <span>إرفاق ملف</span>
                    </button>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={sending || (!replyBody.trim() && replyFiles.length === 0)}
                  className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg bg-[#0E7C86] hover:bg-[#0B6670] px-4 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer transition-colors"
                >
                  {sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{sending ? 'جارٍ الإرسال...' : 'إرسال الرد'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </SummarySectionCard>
    );
  }

  // Mode 2: 4-Sector Service Request Hub (including Unlisted Custom Services!)
  if (mode === 'REQUEST_SERVICE') {
    return (
      <div className="space-y-3">
        <SummarySectionCard
          title="طلب خدمة جديدة"
          icon={Sparkles}
          metaLabel="4 قطاعات"
        >
          <div className="space-y-3">
            {error && (
              <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-[11px] font-bold text-rose-700 dark:text-rose-200">
                {error}
              </div>
            )}
            {notice && (
              <div role="status" className="rounded-xl border border-[#0E7C86]/30 bg-[#0E7C86]/10 px-3 py-2 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                {notice}
              </div>
            )}

            {/* Sector Selector Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {MANARATAK_SERVICE_SECTORS.map((sec) => {
                const Icon = sec.icon;
                const active = sec.id === sectorId;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      setSectorId(sec.id);
                      setSelectedService(sec.services[0]);
                    }}
                    className={`min-w-0 rounded-xl border p-2.5 text-right transition-all cursor-pointer flex items-start gap-2.5 ${
                      active
                        ? 'border-[#0E7C86] bg-[#0E7C86]/[0.07] dark:bg-[#0E7C86]/20 shadow-2xs'
                        : 'border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:border-[#0E7C86]/45'
                    }`}
                  >
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white">
                      <Icon className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[11.5px] font-extrabold text-[#142B5F] dark:text-white leading-snug">
                        {sec.label}
                      </span>
                      <span className="mt-0.5 block text-[9.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-snug">
                        {sec.subtitle}
                      </span>
                    </span>
                    {active && (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                    )}
                  </button>
                );
              })}
            </div>

            {/* Service Request Form */}
            <form onSubmit={handleCreateServiceRequest} className="space-y-2.5 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3">
              <div>
                <label className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  اختر الخدمة المطلوبة ضمن «{currentSector.label}»
                </label>
                <select
                  value={selectedService}
                  onChange={(e) => setSelectedService(e.target.value)}
                  className="w-full rounded-xl border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-white dark:bg-[#10264A] px-3 py-2 text-[11.5px] font-bold text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86] cursor-pointer"
                >
                  {currentSector.services.map((srv) => (
                    <option key={srv} value={srv}>
                      {srv}
                    </option>
                  ))}
                  <option value="__CUSTOM__">✨ خدمة أخرى غير مدرجة في القائمة (طلب مخصص)</option>
                </select>
              </div>

              {selectedService === '__CUSTOM__' && (
                <div>
                  <label className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                    اسم الخدمة المخصصة المطلوبة *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={customServiceName}
                    onChange={(e) => setCustomServiceName(e.target.value)}
                    placeholder="اكتب اسم الخدمة التي تحتاجها حتى لو لم تكن مدرجة..."
                    className="w-full rounded-xl border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-white dark:bg-[#10264A] px-3 py-2 text-[11.5px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-bold text-[#142B5F] dark:text-white mb-1">
                  تفاصيل الطلب والمتطلبات *
                </label>
                <textarea
                  required
                  rows={4}
                  maxLength={3500}
                  value={serviceDetails}
                  onChange={(e) => setServiceDetails(e.target.value)}
                  placeholder="اشرح هدفك، الدولة أو الجهة المطلوبة، الموعد المستهدف، وأي تفاصيل تساعد فريقنا على الرد عليك بسرعة ودقة..."
                  className="w-full rounded-xl border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-white dark:bg-[#10264A] px-3 py-2 text-[11.5px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                />
              </div>

              {/* Optional Files */}
              <div>
                <input
                  ref={fileInputServiceRef}
                  type="file"
                  accept={ALLOWED_EXTENSIONS}
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    addValidatedFiles(e.target.files, setServiceFiles);
                    e.target.value = '';
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {attachmentsReady && (
                    <button
                      type="button"
                      disabled={sending}
                      onClick={() => fileInputServiceRef.current?.click()}
                      className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-[#0E7C86]/30 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer"
                    >
                      <Paperclip className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                      <span>إرفاق ملفات أو مستندات (اختياري)</span>
                    </button>
                  )}
                  <button
                    type="submit"
                    disabled={sending}
                    className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg bg-[#0E7C86] hover:bg-[#0B6670] px-4 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer transition-colors"
                  >
                    {sending ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>{sending ? 'جارٍ إرسال الطلب...' : 'إرسال طلب الخدمة للإدارة'}</span>
                  </button>
                </div>
                {serviceFiles.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {serviceFiles.map((file, idx) => (
                      <span
                        key={`${file.name}-${idx}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/30 bg-white dark:bg-[#10264A] px-2 py-1 text-[10px] font-bold text-[#142B5F] dark:text-white"
                      >
                        <FileText className="h-3 w-3 text-[#0E7C86]" aria-hidden="true" />
                        <span className="truncate max-w-[150px]">{file.name}</span>
                        <button
                          type="button"
                          onClick={() => setServiceFiles((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-[#5C707C] hover:text-rose-600 cursor-pointer"
                          aria-label="إزالة الملف"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </form>

            {/* Operational Principles Transparency Note */}
            <div className="flex items-start gap-2 rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/20 bg-white dark:bg-[#10264A] px-3 py-2 text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
              <span>
                خدمات منارتك مدفوعة مقابل التنفيذ والمتابعة المهنية؛ لا نضمن نتائج القبول أو المنح أو التأشيرات لخضوعها للجهات الرسمية، وتُنفذ الإجراءات المنظمة عبر شركاء مرخصين.
              </span>
            </div>
          </div>
        </SummarySectionCard>
      </div>
    );
  }

  // Mode 1: Direct Messages Inbox + Quick "اسألنا سؤالاً" Composer
  return (
    <div className="space-y-3">
      <SummarySectionCard
        title="مراسلاتي"
        icon={MessageSquare}
        metaLabel={`${cases.length} محادثة`}
        action={
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadCases()}
              disabled={loading}
              aria-label="تحديث المحادثات"
              className="mn-workspace-btn-sm inline-flex items-center justify-center rounded-lg border border-[#0E7C86]/28 dark:border-[#38C6D4]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2 text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setComposerOpen((prev) => !prev)}
              className="mn-workspace-btn-sm inline-flex items-center gap-1 rounded-lg bg-[#0E7C86] hover:bg-[#0B6670] px-2.5 text-[10px] sm:text-[10.5px] font-bold text-white cursor-pointer transition-colors whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 text-white shrink-0" aria-hidden="true" />
              <span>{composerOpen ? 'إغلاق' : 'اسألنا سؤالاً'}</span>
            </button>
          </div>
        }
      >
        <div className="space-y-3">
          {error && (
            <div role="alert" className="rounded-xl border border-rose-300 bg-rose-50 dark:bg-rose-950/30 px-3 py-2 text-[11px] font-bold text-rose-700 dark:text-rose-200">
              {error}
            </div>
          )}
          {notice && (
            <div role="status" className="rounded-xl border border-[#0E7C86]/30 bg-[#0E7C86]/10 px-3 py-2 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
              {notice}
            </div>
          )}

          {composerOpen && (
            <form
              onSubmit={handleCreateInquiry}
              className="space-y-2.5 rounded-xl border border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3"
            >
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white">
                  <HelpCircle className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                </span>
                <h4 className="text-[12px] font-extrabold text-[#142B5F] dark:text-white">
                  اسألنا سؤالاً أو أرسل ملفاتك للإدارة مباشرة
                </h4>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={150}
                  value={inquiryTitle}
                  onChange={(e) => setInquiryTitle(e.target.value)}
                  placeholder="عنوان سؤالك أو موضوع المحادثة *"
                  className="w-full rounded-xl border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-white dark:bg-[#10264A] px-3 py-2 text-[11.5px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
                />
                <select
                  value={inquiryCategory}
                  onChange={(e) => setInquiryCategory(e.target.value)}
                  className="w-full rounded-xl border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-white dark:bg-[#10264A] px-3 py-2 text-[11.5px] font-bold text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86] cursor-pointer"
                >
                  {QUICK_INQUIRY_CATEGORIES.map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.label}
                    </option>
                  ))}
                </select>
              </div>
              <textarea
                required
                minLength={3}
                maxLength={3500}
                rows={3}
                value={inquiryBody}
                onChange={(e) => setInquiryBody(e.target.value)}
                placeholder="اكتب استفسارك بالتفصيل... وسيرد عليك فريق إدارة منارتك في نفس المحادثة مع إمكانية تبادل الملفات."
                className="w-full rounded-xl border border-[#142B5F]/14 dark:border-[#7EAEE5]/28 bg-white dark:bg-[#10264A] px-3 py-2 text-[11.5px] font-medium text-[#142B5F] dark:text-white outline-none focus:border-[#0E7C86]"
              />
              <input
                ref={fileInputNewRef}
                type="file"
                accept={ALLOWED_EXTENSIONS}
                multiple
                className="hidden"
                onChange={(e) => {
                  addValidatedFiles(e.target.files, setInquiryFiles);
                  e.target.value = '';
                }}
              />
              {inquiryFiles.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {inquiryFiles.map((file, idx) => (
                    <span
                      key={`${file.name}-${idx}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/30 bg-white dark:bg-[#10264A] px-2 py-1 text-[10px] font-bold text-[#142B5F] dark:text-white"
                    >
                      <FileText className="h-3 w-3 text-[#0E7C86]" aria-hidden="true" />
                      <span className="truncate max-w-[140px]">{file.name}</span>
                      <button
                        type="button"
                        onClick={() => setInquiryFiles((prev) => prev.filter((_, i) => i !== idx))}
                        className="text-[#5C707C] hover:text-rose-600 cursor-pointer"
                        aria-label="إزالة الملف"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2">
                {attachmentsReady && (
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => fileInputNewRef.current?.click()}
                    className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg border border-[#0E7C86]/30 bg-white dark:bg-[#10264A] px-3 text-[10.5px] font-bold text-[#142B5F] dark:text-white hover:border-[#0E7C86] cursor-pointer"
                  >
                    <Paperclip className="h-3.5 w-3.5 text-[#0E7C86] dark:text-[#38C6D4]" aria-hidden="true" />
                    <span>إرفاق ملف (اختياري)</span>
                  </button>
                )}
                <button
                  type="submit"
                  disabled={sending}
                  className="mn-workspace-btn-sm inline-flex items-center gap-1.5 rounded-lg bg-[#0E7C86] hover:bg-[#0B6670] px-4 text-[11px] font-bold text-white disabled:opacity-50 cursor-pointer"
                >
                  {sending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{sending ? 'جارٍ الإرسال...' : 'إرسال للإدارة'}</span>
                </button>
              </div>
            </form>
          )}

          {loading && cases.length === 0 ? (
            <div className="space-y-2">
              {[0, 1].map((i) => (
                <div
                  key={i}
                  className="h-14 animate-pulse rounded-xl border border-[#142B5F]/10 bg-[#F6F8FA] dark:bg-[#0B1529]/70"
                />
              ))}
            </div>
          ) : cases.length === 0 ? (
            <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-4 py-5 text-center">
              <span className="mx-auto mb-2 grid h-8 w-8 place-items-center rounded-xl bg-[#0E7C86] text-white">
                <MessageSquare className="h-4 w-4 text-white" aria-hidden="true" />
              </span>
              <h4 className="text-[12px] font-bold text-[#142B5F] dark:text-white">
                لا توجد محادثات مع الإدارة بعد
              </h4>
              <p className="mt-1 text-[10.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                اضغط «اسألنا سؤالاً» لبدء محادثة مباشرة وتبادل الملفات مع فريق منارتك.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {cases.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedCaseId(item.id)}
                  className="w-full min-w-0 flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] hover:bg-white dark:bg-[#0B1529]/70 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 p-3 text-right transition-all cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-[#0E7C86] text-white">
                      <MessageSquare className="h-3.5 w-3.5 text-white" aria-hidden="true" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <h4 className="text-[11.5px] sm:text-[12.5px] font-bold text-[#142B5F] dark:text-white truncate">
                        {item.title}
                      </h4>
                      <p className="mt-0.5 text-[10px] font-medium text-[#5C707C] dark:text-[#9BB4C7] truncate">
                        <span dir="ltr">{item.publicId}</span> · {new Date(item.updatedAt).toLocaleDateString('ar')}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full border border-[#0E7C86]/25 bg-[#0E7C86]/10 px-2.5 py-0.5 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] whitespace-nowrap">
                    {STATUS_LABELS_AR[item.status] || item.status}
                  </span>
                </button>
              ))}
            </div>
          )}
        </div>
      </SummarySectionCard>
    </div>
  );
}
