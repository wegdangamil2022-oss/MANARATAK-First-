import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RefreshCw, Plus, Search, Inbox, MessageSquare, Send, Loader2 } from 'lucide-react';
import { adminApiClient, createAdminIdempotencyKey } from '../../api/client';
import { useTranslation } from '../../i18n/I18nProvider';
import { useAdminAuthorization } from '../../security/AdminAuthorizationContext';
import { OperationsNotice } from '../../features/operations/OperationsWorkspace';
import { SupportTicketDetail } from './SupportTicketDetail';
import {
  supportError,
  supportLabel,
  supportStates,
  type SupportTicket,
  type SupportPage,
} from './SupportModel';
const views = [
  ['ALL', 'الكل', 'All'],
  ['NEEDS_REPLY', 'تحتاج ردًا', 'Needs reply'],
  ['MINE', 'مسندة لي', 'Mine'],
  ['UNASSIGNED', 'غير مسندة', 'Unassigned'],
  ['WAITING', 'بانتظار الطالب', 'Waiting'],
  ['OVERDUE', 'متأخرة', 'Overdue'],
  ['REOPENED', 'معاد فتحها', 'Reopened'],
  ['RESOLVED', 'محلولة', 'Resolved'],
];
export function SupportInbox() {
  const { language } = useTranslation(),
    { hasPermission } = useAdminAuthorization(),
    [params, setParams] = useSearchParams();
  const c = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const [query, setQuery] = useState(params.get('q') ?? ''),
    [items, setItems] = useState<SupportTicket[]>([]),
    [next, setNext] = useState<string | null>(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(''),
    [ready, setReady] = useState<boolean | null>(null),
    [creating, setCreating] = useState(false),
    [revision, setRevision] = useState(0);
  const [inboxMode, setInboxMode] = useState<'CASES' | 'UNIFIED'>(() =>
    params.get('mode') === 'cases' ? 'CASES' : 'UNIFIED',
  );
  const [unifiedSearch, setUnifiedSearch] = useState(params.get('q') ?? '');
  const [unifiedPage, setUnifiedPage] = useState(1);
  const [unifiedTotalPages, setUnifiedTotalPages] = useState(1);
  const [unifiedRequestFilter, setUnifiedRequestFilter] = useState('');
  const [unifiedRows, setUnifiedRows] = useState<
    Array<{
      studentId: string;
      studentDisplayName: string | null;
      studentEmail: string | null;
      lastMessagePreview: string;
      lastMessageAt: string | null;
      staffUnreadCount: number;
      activeServiceRequestsCount: number;
      totalServiceRequestsCount: number;
    }>
  >([]);
  const [unifiedLoading, setUnifiedLoading] = useState(false);
  const [selectedUnifiedStudentId, setSelectedUnifiedStudentId] = useState<string | null>(
    () => params.get('studentId') || null,
  );
  const [unifiedThread, setUnifiedThread] = useState<{
    studentId: string;
    studentDisplayName: string | null;
    studentEmail?: string | null;
    linkedRequests?: Array<{
      id: string;
      publicId: string;
      serviceTitle: string;
      status: string;
    }>;
    messages: Array<{
      id: string;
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
    }>;
  } | null>(null);
  const [unifiedReply, setUnifiedReply] = useState('');
  const [unifiedInternal, setUnifiedInternal] = useState(false);
  const [unifiedSending, setUnifiedSending] = useState(false);

  const loadUnifiedInboxes = useCallback(async () => {
    setUnifiedLoading(true);
    try {
      const qs = new URLSearchParams({ page: String(unifiedPage), limit: '25' });
      if (unifiedSearch.trim()) qs.set('q', unifiedSearch.trim());
      const res = await adminApiClient.request<{
        items: typeof unifiedRows;
        totalPages?: number;
      }>(`/admin/support/students?${qs.toString()}`);
      setUnifiedRows(res.items ?? []);
      setUnifiedTotalPages(res.totalPages ?? 1);
    } catch (e) {
      setError(supportError(e, language));
    } finally {
      setUnifiedLoading(false);
    }
  }, [unifiedPage, unifiedSearch, language]);

  const openUnifiedStudent = useCallback(
    async (sid: string, reqFilter = '') => {
      setSelectedUnifiedStudentId(sid);
      try {
        const qs = reqFilter ? `?requestId=${encodeURIComponent(reqFilter)}` : '';
        const res = await adminApiClient.request<{ thread: NonNullable<typeof unifiedThread> }>(
          `/admin/support/students/${encodeURIComponent(sid)}/thread${qs}`,
        );
        setUnifiedThread(res.thread);
        await adminApiClient.request(
          `/admin/support/students/${encodeURIComponent(sid)}/thread/read`,
          { method: 'POST', headers: { 'Idempotency-Key': createAdminIdempotencyKey() }, body: '{}' },
        );
        setUnifiedRows((prev) =>
          prev.map((row) => (row.studentId === sid ? { ...row, staffUnreadCount: 0 } : row)),
        );
      } catch (e) {
        setError(supportError(e, language));
      }
    },
    [language],
  );

  useEffect(() => {
    const preSid = params.get('studentId');
    if (inboxMode === 'UNIFIED' && preSid && !unifiedThread) {
      void openUnifiedStudent(preSid);
    }
  }, [inboxMode, params, unifiedThread, openUnifiedStudent]);

  const sendUnifiedReply = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedUnifiedStudentId || !unifiedReply.trim() || unifiedSending) return;
    setUnifiedSending(true);
    try {
      const res = await adminApiClient.request<{
        message: NonNullable<typeof unifiedThread>['messages'][number];
      }>(
        `/admin/support/students/${encodeURIComponent(selectedUnifiedStudentId)}/thread/messages`,
        {
          method: 'POST',
          headers: { 'Idempotency-Key': createAdminIdempotencyKey() },
          body: JSON.stringify({ body: unifiedReply.trim(), internal: unifiedInternal }),
        },
      );
      setUnifiedThread((prev) =>
        prev ? { ...prev, messages: [...prev.messages, res.message] } : prev,
      );
      setUnifiedReply('');
    } catch (e) {
      setError(supportError(e, language));
    } finally {
      setUnifiedSending(false);
    }
  };

  useEffect(() => {
    if (inboxMode === 'UNIFIED') void loadUnifiedInboxes();
  }, [inboxMode, loadUnifiedInboxes]);
  const generation = useRef(0),
    view = params.get('view') ?? 'NEEDS_REPLY',
    status = params.get('status') ?? '',
    applied = params.get('q') ?? '',
    studentId = params.get('studentId') ?? '',
    ticket = params.get('ticket');
  const load = useCallback(
    async (cursor?: string) => {
      const current = ++generation.current;
      setLoading(true);
      setError('');
      try {
        const health = await adminApiClient.request<{ ready: boolean }>('/admin/support/readiness');
        if (current !== generation.current) return;
        setReady(health.ready);
        if (!health.ready) {
          setItems([]);
          setNext(null);
          return;
        }
        const q = new URLSearchParams({ limit: '25', view });
        if (studentId) q.set('studentId', studentId);
        if (applied) q.set('q', applied);
        if (status) q.set('status', status);
        if (cursor) q.set('cursor', cursor);
        const result = await adminApiClient.request<SupportPage<SupportTicket>>(
          '/admin/support/cases?' + q,
        );
        if (current !== generation.current) return;
        setItems((old) =>
          cursor
            ? [...old, ...result.items.filter((row) => !old.some((item) => item.id === row.id))]
            : result.items,
        );
        setNext(result.nextCursor);
      } catch (e) {
        if (current === generation.current) {
          setError(supportError(e, language));
          if (!cursor) setItems([]);
        }
      } finally {
        if (current === generation.current) setLoading(false);
      }
    },
    [view, status, applied, studentId, language],
  );
  useEffect(() => {
    void load();
    return () => {
      ++generation.current;
    };
  }, [load, revision]);
  const update = (key: string, value: string) => {
    const q = new URLSearchParams(params);
    value ? q.set(key, value) : q.delete(key);
    if (key !== 'ticket') q.delete('ticket');
    q.set('tab', 'inbox');
    setParams(q);
  };
  if (ticket)
    return <SupportTicketDetail id={ticket} onChanged={() => setRevision((value) => value + 1)} />;
  return (
    <>
      <div className="operations-actions">
        <button
          className={'operations-button ' + (inboxMode === 'UNIFIED' ? 'primary' : '')}
          onClick={() => setInboxMode('UNIFIED')}
        >
          <MessageSquare size={15} />
          {c('المحادثات الموحدة للطلاب', 'Unified student threads')}
        </button>
        <button
          className={'operations-button ' + (inboxMode === 'CASES' ? 'primary' : '')}
          onClick={() => {
            setInboxMode('CASES');
            setSelectedUnifiedStudentId(null);
          }}
        >
          <Inbox size={15} />
          {c('تذاكر الدعم', 'Support cases')}
        </button>
        <button
          className="operations-button"
          disabled={loading || unifiedLoading}
          onClick={() => (inboxMode === 'UNIFIED' ? void loadUnifiedInboxes() : void load())}
        >
          <RefreshCw size={15} />
          {c('تحديث', 'Refresh')}
        </button>
        {ready &&
          hasPermission('admin:students:support:cases:create') &&
          hasPermission('admin:students:support:cases:all') &&
          hasPermission('admin:students:support') && (
            <button
              className="operations-button primary"
              onClick={() => setCreating((value) => !value)}
            >
              <Plus size={15} />
              {c('تذكرة بالنيابة عن طالب', 'Create by proxy')}
            </button>
          )}
      </div>
      {ready === false && (
        <OperationsNotice>
          {c(
            'تذاكر الدعم غير مفعلة على هذه القاعدة: يلزم اعتماد جداولها أولًا. دليل الطلاب والتشخيص يعملان بصورة مستقلة.',
            'Support storage needs its approved schema. The student directory and diagnostics remain independent.',
          )}
        </OperationsNotice>
      )}
      {error && <OperationsNotice error>{error}</OperationsNotice>}
      {creating && (
        <ProxyCaseForm
          onSaved={(id) => {
            setCreating(false);
            update('ticket', id);
          }}
        />
      )}
      {inboxMode === 'UNIFIED' ? (
        <section className="operations-panel space-y-3">
          {selectedUnifiedStudentId && unifiedThread ? (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2">
                <div>
                  <strong className="text-sm">
                    {unifiedThread.studentDisplayName || unifiedThread.studentId}
                  </strong>
                  {unifiedThread.studentEmail && (
                    <span className="mr-2 text-xs text-slate-500" dir="ltr">
                      ({unifiedThread.studentEmail})
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {(unifiedThread.linkedRequests?.length ?? 0) > 0 && (
                    <select
                      value={unifiedRequestFilter}
                      onChange={(e) => {
                        setUnifiedRequestFilter(e.target.value);
                        void openUnifiedStudent(selectedUnifiedStudentId, e.target.value);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                    >
                      <option value="">{c('جميع رسائل المحادثة', 'All messages')}</option>
                      {unifiedThread.linkedRequests?.map((r) => (
                        <option key={r.id} value={r.id}>
                          #{r.publicId} · {r.serviceTitle}
                        </option>
                      ))}
                    </select>
                  )}
                  <Link
                    className="operations-button text-xs"
                    to={`/students?student=${encodeURIComponent(unifiedThread.studentId)}`}
                  >
                    {c('ملف الطالب', 'Student profile')}
                  </Link>
                  <Link
                    className="operations-button text-xs"
                    to={`/services?tab=requests&studentReferenceId=${encodeURIComponent(unifiedThread.studentId)}`}
                  >
                    {c('طلبات خدمات الطالب', 'Service requests')}
                  </Link>
                  <button
                    type="button"
                    className="operations-button"
                    onClick={() => {
                      setSelectedUnifiedStudentId(null);
                      setUnifiedRequestFilter('');
                    }}
                  >
                    {c('العودة لصندوق الطلاب', 'Back to students inbox')}
                  </button>
                </div>
              </div>
              <div className="max-h-96 overflow-y-auto space-y-2 rounded-xl border border-slate-200 bg-white p-3">
                {unifiedThread.messages.map((m) => (
                  <div
                    key={m.id}
                    className={`rounded-lg border p-2.5 text-xs ${
                      m.visibility === 'INTERNAL'
                        ? 'border-amber-300 bg-amber-50'
                        : m.authorKind === 'AGENT'
                          ? 'border-teal-200 bg-teal-50/50'
                          : 'border-slate-200 bg-slate-50'
                    }`}
                  >
                    <div className="flex justify-between font-bold text-[11px]">
                      <span>
                        {m.visibility === 'INTERNAL'
                          ? c('ملاحظة داخلية', 'Internal note')
                          : m.authorKind === 'AGENT'
                            ? c('فريق منارتك', 'Manaratak team')
                            : unifiedThread.studentDisplayName || c('الطالب', 'Student')}
                      </span>
                      <span>{new Date(m.createdAt).toLocaleString(language)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-wrap">{m.body}</p>
                    {m.contextCard && (
                      <div className="mt-1.5 rounded border border-teal-200 bg-white px-2 py-1 text-[11px] font-semibold text-teal-900">
                        {m.contextCard.cardKind}
                        {m.contextCard.serviceRequestPublicId
                          ? ` · #${m.contextCard.serviceRequestPublicId}`
                          : ''}
                        {m.contextCard.serviceTitle ? ` · ${m.contextCard.serviceTitle}` : ''}
                        {m.contextCard.filename ? ` · ${m.contextCard.filename}` : ''}
                      </div>
                    )}
                  </div>
                ))}
              </div>
              {hasPermission('admin:students:support:cases:reply') && (
                <form onSubmit={sendUnifiedReply} className="space-y-2">
                  {hasPermission('admin:students:support:cases:notes') && (
                    <label className="inline-flex items-center gap-1.5 text-xs font-bold">
                      <input
                        type="checkbox"
                        checked={unifiedInternal}
                        onChange={(e) => setUnifiedInternal(e.target.checked)}
                      />
                      <span>{c('ملاحظة داخلية فقط', 'Internal note only')}</span>
                    </label>
                  )}
                  <textarea
                    rows={3}
                    value={unifiedReply}
                    onChange={(e) => setUnifiedReply(e.target.value)}
                    placeholder={c('اكتب ردك في محادثة الطالب الموحدة...', 'Write your reply...')}
                    className="w-full rounded-lg border border-slate-300 p-2 text-xs"
                  />
                  <button
                    type="submit"
                    disabled={unifiedSending || !unifiedReply.trim()}
                    className="operations-button primary"
                  >
                    {unifiedSending ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                    {c('إرسال', 'Send')}
                  </button>
                </form>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <form
                className="operations-filters"
                onSubmit={(e) => {
                  e.preventDefault();
                  setUnifiedPage(1);
                  void loadUnifiedInboxes();
                }}
              >
                <label>
                  {c('بحث باسم الطالب أو البريد أو الرقم المرجعي', 'Search student, email or request')}
                  <input
                    maxLength={120}
                    value={unifiedSearch}
                    onChange={(e) => setUnifiedSearch(e.target.value)}
                  />
                </label>
                <button type="submit" className="operations-button">
                  <Search size={15} />
                  {c('بحث', 'Search')}
                </button>
              </form>
              <div className="operations-table-scroll" aria-busy={unifiedLoading}>
                <table>
                  <thead>
                    <tr>
                      <th>{c('الطالب (الاسم المسجل)', 'Student')}</th>
                      <th>{c('آخر رسالة', 'Latest message')}</th>
                      <th>{c('آخر نشاط', 'Last activity')}</th>
                      <th>{c('غير مقروء', 'Unread')}</th>
                      <th>{c('طلبات نشطة', 'Active requests')}</th>
                      <th>{c('الإجراء', 'Action')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unifiedRows.map((row) => (
                      <tr key={row.studentId}>
                        <td>
                          <strong>{row.studentDisplayName || row.studentId}</strong>
                          {row.studentEmail && (
                            <small className="block text-slate-500" dir="ltr">
                              {row.studentEmail}
                            </small>
                          )}
                        </td>
                        <td>{row.lastMessagePreview}</td>
                        <td>
                          {row.lastMessageAt
                            ? new Date(row.lastMessageAt).toLocaleString(language)
                            : '—'}
                        </td>
                        <td>
                          {row.staffUnreadCount > 0 ? (
                            <strong className="text-teal-700">{row.staffUnreadCount}</strong>
                          ) : (
                            0
                          )}
                        </td>
                        <td>
                          {row.activeServiceRequestsCount} / {row.totalServiceRequestsCount}
                        </td>
                        <td>
                          <button
                            type="button"
                            className="operations-button primary"
                            onClick={() => void openUnifiedStudent(row.studentId)}
                          >
                            {c('فتح المحادثة', 'Open chat')}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {!unifiedRows.length && !unifiedLoading && (
                  <p className="operations-empty">
                    {c('لا توجد محادثات طلاب موحدة بعد.', 'No unified student threads yet.')}
                  </p>
                )}
              </div>
              {unifiedTotalPages > 1 && (
                <div className="operations-actions">
                  <button
                    type="button"
                    className="operations-button"
                    disabled={unifiedLoading || unifiedPage <= 1}
                    onClick={() => setUnifiedPage((p) => Math.max(1, p - 1))}
                  >
                    {c('السابق', 'Previous')}
                  </button>
                  <span className="text-xs font-bold">
                    {unifiedPage} / {unifiedTotalPages}
                  </span>
                  <button
                    type="button"
                    className="operations-button"
                    disabled={unifiedLoading || unifiedPage >= unifiedTotalPages}
                    onClick={() => setUnifiedPage((p) => p + 1)}
                  >
                    {c('التالي', 'Next')}
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      ) : (
      <section className="operations-panel">
        <div className="operations-actions" aria-label={c('قوائم التذاكر', 'Inbox views')}>
          {views.map(([id, ar, en]) => (
            <button
              key={id}
              aria-pressed={view === id}
              className={'operations-button ' + (view === id ? 'selected' : '')}
              onClick={() => update('view', id)}
            >
              {c(ar, en)}
            </button>
          ))}
        </div>
        <form
          className="operations-filters"
          onSubmit={(event) => {
            event.preventDefault();
            update('q', query.trim());
          }}
        >
          <label>
            {c('رقم التذكرة أو العنوان', 'Case reference or subject')}
            <input maxLength={120} value={query} onChange={(e) => setQuery(e.target.value)} />
          </label>
          <label>
            {c('الحالة', 'Status')}
            <select value={status} onChange={(e) => update('status', e.target.value)}>
              <option value="">{c('كل الحالات', 'All statuses')}</option>
              {supportStates.map((s) => (
                <option key={s} value={s}>
                  {supportLabel(s, language)}
                </option>
              ))}
            </select>
          </label>
          <div className="operations-actions">
            <button className="operations-button">
              <Search size={15} />
              {c('بحث', 'Search')}
            </button>
            <button
              className="operations-button"
              type="button"
              onClick={() => {
                setQuery('');
                setParams({ tab: 'inbox' });
              }}
            >
              {c('مسح المرشحات', 'Clear filters')}
            </button>
          </div>
        </form>
        <div className="operations-table-scroll" aria-busy={loading}>
          <table>
            <thead>
              <tr>
                {['التذكرة|Case', 'الحالة|Status', 'الأولوية|Priority', 'آخر تحديث|Updated'].map(
                  (label) => (
                    <th key={label}>{label.split('|')[language === 'ar' ? 0 : 1]}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <Link
                      to={
                        '/students/support?' +
                        new URLSearchParams({
                          ...Object.fromEntries(params),
                          tab: 'inbox',
                          ticket: item.id,
                        })
                      }
                    >
                      <strong>{item.title}</strong>
                      <br />
                      <span dir="ltr">{item.publicId}</span>
                    </Link>
                  </td>
                  <td>
                    {supportLabel(item.status, language)}
                    {item.slaBreached && (
                      <small className="block text-rose-700">
                        {c('تجاوز مسجل لمستوى الخدمة', 'Recorded SLA breach')}
                      </small>
                    )}
                  </td>
                  <td>{supportLabel(item.priority, language)}</td>
                  <td>{new Date(item.updatedAt).toLocaleString(language)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!items.length && !loading && ready && (
          <p className="operations-empty">
            <Inbox size={20} className="mx-auto mb-2" />
            {c(
              'لا توجد تذاكر ضمن النطاق والمرشحات الحالية.',
              'No cases in your current scope and filters.',
            )}
          </p>
        )}
        {loading && <p role="status">{c('جارٍ التحميل…', 'Loading…')}</p>}
        {next && (
          <button className="operations-button" disabled={loading} onClick={() => void load(next)}>
            {c('تحميل المزيد', 'Load more')}
          </button>
        )}
      </section>
      )}
    </>
  );
}
function ProxyCaseForm({ onSaved }: { onSaved: (id: string) => void }) {
  const { language } = useTranslation(),
    c = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const [q, setQ] = useState(''),
    [students, setStudents] = useState<Array<{ studentReferenceId: string; displayName?: string }>>(
      [],
    ),
    [student, setStudent] = useState(''),
    [title, setTitle] = useState(''),
    [body, setBody] = useState(''),
    [category, setCategory] = useState('OTHER'),
    [reason, setReason] = useState(''),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [uncertain, setUncertain] = useState(false);
  const pending = useRef<{ signature: string; key: string } | null>(null);
  const search = async () => {
    setBusy(true);
    try {
      const r = await adminApiClient.request<{ items: typeof students }>(
        '/admin/students/support?' +
          new URLSearchParams({ query: q, limit: '20', status: 'ACTIVE' }),
      );
      setStudents(r.items);
    } catch (e) {
      setError(supportError(e, language));
    } finally {
      setBusy(false);
    }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    const payload = { studentId: student, title, body, category, reason },
      signature = JSON.stringify(payload);
    if (!pending.current || pending.current.signature !== signature)
      pending.current = { signature, key: createAdminIdempotencyKey() };
    setBusy(true);
    setError('');
    try {
      const r = await adminApiClient.request<{ record: SupportTicket }>('/admin/support/cases', {
        method: 'POST',
        body: signature,
        idempotencyKey: pending.current.key,
      });
      onSaved(r.record.id);
    } catch (e) {
      setError(supportError(e, language));
      if (e instanceof Error && /^\[4(?:00|01|03|04|09|22)\]/.test(e.message))
        pending.current = null;
      else setUncertain(true);
    } finally {
      setBusy(false);
    }
  };
  const recover = async () => {
    const attempt = pending.current;
    if (!attempt) return;
    setBusy(true);
    try {
      const status = await adminApiClient.request<{ state: 'SAVED' | 'UNKNOWN'; caseId?: string }>(
        '/admin/support/command-status',
        { headers: { 'Idempotency-Key': attempt.key } },
      );
      if (status.state === 'SAVED' && status.caseId) {
        onSaved(status.caseId);
        return;
      }
      const result = await adminApiClient.request<{ record: SupportTicket }>(
        '/admin/support/cases',
        { method: 'POST', body: attempt.signature, idempotencyKey: attempt.key },
      );
      onSaved(result.record.id);
    } catch (e) {
      setError(supportError(e, language));
      if (e instanceof Error && /^\[4(?:00|01|03|04|09|22)\]/.test(e.message)) {
        pending.current = null;
        setUncertain(false);
      }
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      {uncertain && (
        <OperationsNotice>
          {c(
            'تحقق من نتيجة الحفظ قبل إنشاء طلب آخر.',
            'Check the save outcome before another command.',
          )}{' '}
          <button className="operations-button" disabled={busy} onClick={() => void recover()}>
            {c('التحقق وإعادة نفس الطلب عند الحاجة', 'Verify and safely retry the same command')}
          </button>
        </OperationsNotice>
      )}
      <fieldset disabled={busy || uncertain} className="contents">
        <form className="operations-panel" onSubmit={submit}>
          <h2>{c('تذكرة بالنيابة عن الطالب', 'Proxy case')}</h2>
          <div className="operations-actions">
            <input
              aria-label={c('ابحث عن الطالب', 'Find student')}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              maxLength={120}
            />
            <button
              type="button"
              className="operations-button"
              disabled={busy}
              onClick={() => void search()}
            >
              {c('البحث عن طالب', 'Find student')}
            </button>
          </div>
          <label>
            {c('الطالب', 'Student')}
            <select required value={student} onChange={(e) => setStudent(e.target.value)}>
              <option value="">{c('اختر نتيجة البحث', 'Choose search result')}</option>
              {students.map((s) => (
                <option key={s.studentReferenceId} value={s.studentReferenceId}>
                  {s.displayName || s.studentReferenceId}
                </option>
              ))}
            </select>
          </label>
          <label>
            {c('العنوان', 'Subject')}
            <input
              required
              minLength={3}
              maxLength={160}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </label>
          <label>
            {c('التصنيف', 'Category')}
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {[
                'ACCOUNT',
                'SCHOLARSHIPS',
                'UNIVERSITIES',
                'APPLICATIONS',
                'COURSES',
                'CERTIFICATES',
                'SERVICES',
                'FILES',
                'TECHNICAL',
                'OTHER',
              ].map((key) => (
                <option key={key} value={key}>
                  {supportLabel(key, language)}
                </option>
              ))}
            </select>
          </label>
          <label>
            {c('رسالة ظاهرة للطالب', 'Message visible to student')}
            <textarea
              required
              rows={4}
              minLength={3}
              maxLength={4000}
              value={body}
              onChange={(e) => setBody(e.target.value)}
            />
          </label>
          <label>
            {c('سبب الإنشاء بالنيابة', 'Proxy reason')}
            <input
              required
              minLength={3}
              maxLength={2000}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </label>
          <button disabled={busy} className="operations-button primary">
            {c('حفظ التذكرة', 'Save case')}
          </button>
          {error && <OperationsNotice error>{error}</OperationsNotice>}
        </form>
      </fieldset>
    </div>
  );
}
