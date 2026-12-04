import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowRight,
  RefreshCw,
  School,
  Layers,
  BookOpen,
  Coins,
  Award,
  ShieldCheck,
  Archive,
  RotateCcw,
  Globe,
  ExternalLink,
  MapPin,
  Building2,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Database,
  ClipboardCheck,
  Hash,
} from 'lucide-react';
import {
  UNIVERSITY_STAGE_CARDS,
  UNIVERSITY_STAGE_NAMES,
  type UniversityStageEvidence,
} from '@manaratak/domain';
import { adminApiClient, createAdminIdempotencyKey } from '../api/client';
import { reviewReasonHeaders } from '@manaratak/shared';
import { useTranslation } from '../i18n/I18nProvider';
import { useAdminAuthorization } from '../security/AdminAuthorizationContext';
import { useOwnerOperationScope } from '../security/useOwnerOperationScope';
import {
  UniversityStageCard,
  universityField,
  universityUrl,
  type UniversityData,
  type Commit,
} from '../features/universities/UniversityStageCard';
import { UniversityNormalizedCard } from '../features/universities/UniversityNormalizedCard';
import { UniversityLocationCard } from '../features/universities/UniversityLocationCard';
import { UniversityProgramsCard } from '../features/universities/UniversityProgramsCard';
import { UniversityPublicTemplatePanel, extractPublicProfile } from '../features/universities/UniversityPublicTemplatePanel';
import { evaluateUniversityProfile, tierMeta } from '../features/universities/UniversityProfileTier';
import { registerUniversityHistoryGuard } from '../features/universities/UniversityHistoryGuard';
import { universityIssueLabels } from '../features/universities/UniversityLabels';
import '../features/universities/university-stages.css';
interface Snapshot {
  university: UniversityData;
  stages: UniversityStageEvidence[];
  publicHref: string | null;
}
interface Readiness {
  ready: boolean;
  blockingIssues: Array<{ code: string; message: string; field?: string }>;
  warnings: Array<{ code: string; message: string }>;
}
type Confirmation = {
  message: string;
  action: (reason: string) => void | Promise<void>;
  reasonRequired: boolean;
};
const specialTuition = (row: Record<string, unknown>) =>
  /MEDIC|ENGINEER|SPECIAL/i.test(
    String(row.profileType ?? '') + ' ' + String(row.organizationUnitName ?? ''),
  );
const icons = [School, Layers, BookOpen, Coins, Award];
function status(value: string, ar: boolean) {
  const labels: Record<string, string> = {
    IMPORTED: 'مستوردة',
    READY_TO_REVIEW: 'جاهزة للمراجعة',
    READY_TO_PUBLISH: 'جاهزة للنشر',
    PUBLISHED: 'منشورة',
    ARCHIVED: 'مؤرشفة',
    REJECTED: 'مرفوضة',
    COMPLETE: 'مكتملة وفق عقد الجامعة',
    INCOMPLETE: 'غير مكتملة وفق عقد الجامعة',
    NEEDS_REVIEW: 'تحتاج مراجعة',
  };
  return ar ? (labels[value] ?? 'حالة تتطلب مراجعة') : value.replaceAll('_', ' ');
}
export function UniversityRelationshipEditorPage() {
  const { id = '' } = useParams(),
    [params, setParams] = useSearchParams(),
    { language, dir } = useTranslation(),
    { hasPermission } = useAdminAuthorization();
  const ar = language === 'ar';
  const scope = useOwnerOperationScope(`${id}:${hasPermission('admin:universities:manage')}:${hasPermission('admin:universities:publish')}`);
  const [verificationPending, setVerificationPending] = useState(false);
  const requestedView = params.get('view');
  const requestedStageParam = params.get('stage');
  const requested = Number(requestedStageParam ?? 1),
    stage = Number.isInteger(requested) && requested >= 1 && requested <= 5 ? requested : 1;
  const activeSection: 'public' | 'internal' =
    requestedView === 'internal' || (requestedView !== 'public' && requestedStageParam !== null)
      ? 'internal'
      : 'public';
  const [data, setData] = useState<Snapshot | null>(null),
    [readiness, setReadiness] = useState<Readiness | null>(null),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(''),
    [message, setMessage] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null),
    [dirty, setDirtyState] = useState(false),
    dirtyRef = useRef(false),
    savingLock = useRef(false),
    generation = useRef(0),
    approvedLeave = useRef(false);
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null),
    [pending, setPending] = useState<(() => void) | null>(null),
    [decisionReason, setDecisionReason] = useState(''),
    [dialogError, setDialogError] = useState(''),
    [tool, setTool] = useState<string | null>(null);
  const setDirty = useCallback((value: boolean) => {
    dirtyRef.current = value;
    setDirtyState(value);
  }, []);
  const externalBusy = useRef(false);
  const setProgramBusy = useCallback((value: boolean) => {
    externalBusy.current = value;
    setBusy(value);
  }, []);
  const read = useCallback(async () => {
    const snapshot = await adminApiClient.request<Snapshot>(
      `/admin/universities/${encodeURIComponent(id)}/source-stages`,
      { cache: 'no-store' },
    );
    if (snapshot.university.id !== id) throw Error('UNIVERSITY_OWNER_READ_MISMATCH');
    return snapshot;
  }, [id]);
  const refresh = useCallback(async () => {
    if (!scope.isCurrent()) return;
    const current = ++generation.current;
    setLoading(true);
    setError('');
    try {
      const [snapshot, gate] = await Promise.all([
        read(),
        adminApiClient
          .request<Readiness>(
            `/admin/universities/${encodeURIComponent(id)}/publication-readiness`,
            { cache: 'no-store' },
          )
          .catch(() => null),
      ]);
      if (current !== generation.current || !scope.isCurrent()) return;
      setData(snapshot);
      setReadiness(gate);
      setVerificationPending(false);
    } catch (e) {
      if (current === generation.current && scope.isCurrent()) { setData(null); setReadiness(null); setError(e instanceof Error ? e.message : String(e)); }
    } finally {
      if (current === generation.current) setLoading(false);
    }
  }, [id, read, scope]);
  const cancelReads = useCallback(() => {
    generation.current++;
  }, []);
  useEffect(() => {
    setData(null);
    setEditingId(null);
    setDirty(false);
    setBusy(false); savingLock.current = false; externalBusy.current = false;
    setConfirmation(null); setPending(null); setMessage(''); setReadiness(null); setTool(null);
    setVerificationPending(false);
    void refresh();
    return cancelReads;
  }, [refresh, setDirty, cancelReads]);
  const transition = (action: () => void) => {
    if (!scope.isCurrent()) return;
    if (externalBusy.current || savingLock.current) return;
    if (dirtyRef.current) setPending(() => action);
    else action();
  };
  const cancel = () =>
    transition(() => {
      setDirty(false);
      setEditingId(null);
    });
  const requestEdit = (key: string) => {
    transition(() => {
      setDirty(false);
      setEditingId(key);
    });
  };
  const confirm = (
    text: string,
    action: (reason: string) => void | Promise<void>,
    reasonRequired = false,
  ) => {
    const open = () => {
      setDecisionReason('');
      setDialogError('');
      setConfirmation({ message: text, action, reasonRequired });
    };
    if (reasonRequired) transition(open);
    else open();
  };
  const commit: Commit = async (path, method, body, reason) => {
    if (!data || verificationPending || !scope.isCurrent() || savingLock.current || !hasPermission('admin:universities:manage'))
      throw Error('UNIVERSITY_OPERATION_UNAVAILABLE');
    const revision = data.university.revision;
    if (!Number.isSafeInteger(revision)) throw Error('UNIVERSITY_EXPECTED_REVISION_REQUIRED');
    savingLock.current = true;
    setBusy(true);
    setMessage('');
    let accepted = false;
    try {
      const saved = await adminApiClient.request<Partial<UniversityData>>(
        `/admin/universities/${encodeURIComponent(id)}${path}`,
        {
          method,
          headers: { 'If-Match': String(revision), ...reviewReasonHeaders(reason) },
          idempotencyKey: createAdminIdempotencyKey(),
          ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        },
      );
      accepted = true;
      if (!scope.isCurrent()) return;
      const snapshot = await read();
      if (!scope.isCurrent()) return;
      if (
        snapshot.university.revision === revision ||
        (saved.revision !== undefined && snapshot.university.revision !== saved.revision)
      )
        throw Error(
          ar
            ? 'أُرسل الحفظ وتعذر إثبات آخر نسخة؛ أعد قراءة السجل قبل المحاولة.'
            : 'Save sent but latest revision could not be verified; reload before retrying.',
        );
      if (path.startsWith('/stage-cards/') && body && typeof body === 'object')
        for (const [key, value] of Object.entries(
          (body as { values: Record<string, unknown> }).values,
        ))
          if (JSON.stringify(universityField(snapshot.university, key)) !== JSON.stringify(value))
            throw Error('UNIVERSITY_CARD_READBACK_MISMATCH');
      const expectedStatus: Record<string, string> = { '/publish': 'PUBLISHED', '/unpublish': 'READY_TO_REVIEW', '/mark-ready': 'READY_TO_REVIEW', '/mark-publishable': 'READY_TO_PUBLISH', '/archive': 'ARCHIVED', '/reject': 'REJECTED', '/restore': 'READY_TO_REVIEW' };
      if (expectedStatus[path] && snapshot.university.status !== expectedStatus[path]) throw Error('UNIVERSITY_COMMAND_READBACK_MISMATCH');
      setData(snapshot);
      setDirty(false);
      setEditingId(null);
      setMessage(
        ar
          ? 'تم حفظ الوحدة وإعادة قراءتها؛ لم تُحفظ بطاقات أخرى ولم يحدث نشر تلقائي.'
          : 'Unit saved and read back; other cards were not saved and publication was not automatic.',
      );
      const gate = await adminApiClient
          .request<Readiness>(
            `/admin/universities/${encodeURIComponent(id)}/publication-readiness`,
            { cache: 'no-store' },
          )
          .catch(() => null);
      if (scope.isCurrent()) setReadiness(gate);
    } catch (e) {
      if (!scope.isCurrent()) return;
      if (accepted) { setVerificationPending(true); setReadiness(null); setError(ar ? 'تعذر التحقق من الحفظ؛ أعد قراءة الجامعة قبل أي تعديل أو نشر.' : 'Save could not be verified; reload the university before editing or publishing.'); }
      throw e;
    } finally {
      if (scope.isCurrent()) { savingLock.current = false; setBusy(false); }
    }
  };
  useEffect(() => {
    if (!dirty) return;
    const historyIndex = window.history?.state?.idx;
    let restoring = false;
    const unload = (event: BeforeUnloadEvent) => {
      if (!approvedLeave.current) {
        event.preventDefault();
        event.returnValue = '';
      }
    };
    const pop = (event: PopStateEvent) => {
      if (
        approvedLeave.current ||
        !Number.isSafeInteger(historyIndex) ||
        !Number.isSafeInteger(event.state?.idx)
      )
        return;
      event.stopImmediatePropagation();
      if (restoring && event.state.idx === historyIndex) {
        restoring = false;
        return;
      }
      const delta = historyIndex - event.state.idx;
      if (!delta) return;
      restoring = true;
      window.history.go(delta);
      setPending(() => () => {
        approvedLeave.current = true;
        window.history.go(-delta);
      });
    };
    const link = (event: MouseEvent) => {
      const anchor = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.target === '_blank' ||
        event.defaultPrevented ||
        event.ctrlKey ||
        event.metaKey ||
        event.shiftKey ||
        anchor.href === location.href
      )
        return;
      event.preventDefault();
      event.stopPropagation();
      setPending(() => () => {
        approvedLeave.current = true;
        window.location.assign(anchor.href);
      });
    };
    const unregister = registerUniversityHistoryGuard(pop);
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', link, true);
    return () => {
      unregister();
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', link, true);
    };
  }, [dirty]);
  useEffect(() => {
    if (!confirmation && !pending) return;
    const previous = document.activeElement as HTMLElement | null,
      dialog = document.querySelector<HTMLElement>('[data-university-dialog]');
    dialog?.focus();
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !savingLock.current) {
        event.preventDefault();
        setConfirmation(null);
        setPending(null);
      }
      if (event.key !== 'Tab' || !dialog) return;
      const nodes = [
          ...dialog.querySelectorAll<HTMLElement>('button:not(:disabled),input:not(:disabled)'),
        ],
        first = nodes[0],
        last = nodes.at(-1);
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === dialog)
      ) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last || document.activeElement === dialog)
      ) {
        event.preventDefault();
        first?.focus();
      }
    };
    document.addEventListener('keydown', keyboard);
    return () => {
      document.removeEventListener('keydown', keyboard);
      previous?.focus();
    };
  }, [confirmation, pending]);
  if (!data)
    return (
      <main className="university-stages" dir={dir}>
        {error ? (
          <>
            <p role="alert">{error}</p>
            <button onClick={() => void refresh()}>{ar ? 'إعادة المحاولة' : 'Retry'}</button>
          </>
        ) : (
          <p>
            {ar ? 'جارٍ تحميل الجامعة ومصادر مراحلها…' : 'Loading university and source stages…'}
          </p>
        )}
      </main>
    );
  const u = data.university,
    immutable = ['PUBLISHED', 'ARCHIVED', 'REJECTED'].includes(u.status),
    disabled = immutable || verificationPending || !hasPermission('admin:universities:manage'),
    evidence = data.stages.find((s) => s.stage === stage);
  const sourceLabel = (item?: UniversityStageEvidence) =>
    !item
      ? ar
        ? 'حالة المصدر غير متاحة'
        : 'Source unavailable'
      : item.sourceState === 'NOT_SUPPLIED'
        ? ar
          ? 'ملف المرحلة غير موفّر'
          : 'Stage file not supplied'
        : item.sourceState === 'AVAILABLE'
          ? ar
            ? 'ملف مصدر متوفر'
            : 'Source file available'
          : ar
            ? 'تعذر التحقق من المصدر'
            : 'Source check unavailable';
  const common = (key: string) => ({
    university: u,
    ar,
    busy: busy || verificationPending,
    disabled,
    editing: editingId === key,
    onEdit: () => requestEdit(key),
    onCancel: cancel,
    onDirty: setDirty,
    commit,
  });
  const normalized = (
    key: string,
    kind: string,
    title: string,
    options: Partial<React.ComponentProps<typeof UniversityNormalizedCard>> = {},
  ) => (
    <UniversityNormalizedCard
      key={`${scope.epoch}:${key}`}
      {...common(key)}
      kind={kind}
      title={title}
      confirm={confirm}
      {...options}
    />
  );
  const action = (command: string, label: string) =>
    confirm(
      (ar ? 'تنفيذ «' : 'Run “') +
        label +
        (ar
          ? '» على الجامعة كاملة. يتطلب سببًا ويسجل في التدقيق.'
          : '” for the entire university. A reason and audit record are required.'),
      (reason) => commit('/' + command, 'POST', {}, reason),
      true,
    );
  const profile = evaluateUniversityProfile(u, data.stages);
  const publicCard = extractPublicProfile(u, data.stages);
  const tierInfo = tierMeta(profile.tier, ar);
  const localizedHeading = String(
    (ar && publicCard.nameAr) ||
      (u.localizedNames as Record<string, string> | undefined)?.[language] ||
      u.displayName,
  );
  const secondaryHeading =
    localizedHeading && u.displayName && localizedHeading !== u.displayName ? u.displayName : null;
  return (
    <main key={scope.epoch} className="university-stages university-mn-workspace" dir={dir}>
      <div className="university-links university-mn-topbar">
        <Link className="university-mn-back-link" to="/universities">
          <ArrowRight size={16} /> {ar ? 'العودة إلى الجامعات' : 'Back to universities'}
        </Link>
        <div className="university-mn-topbar-actions">
          {data.publicHref && universityUrl(location.origin + data.publicHref) && (
            <a className="university-mn-public-link" href={data.publicHref} target="_blank" rel="noopener noreferrer">
              <ExternalLink size={15} />
              {ar ? 'فتح الصفحة العامة' : 'Open public page'}
            </a>
          )}
          <button
            type="button"
            disabled={busy || loading}
            onClick={() =>
              transition(() => {
                setEditingId(null);
                setDirty(false);
                void refresh();
              })
            }
          >
            <RefreshCw size={15} />
            {ar ? 'تحديث السجل' : 'Refresh record'}
          </button>
        </div>
      </div>
      <header className="university-top university-mn-hero">
        <div className="university-mn-hero-main">
          <div className="university-mn-hero-emblem" aria-hidden="true">
            <School size={26} />
          </div>
          <div className="university-mn-hero-info">
            <div className="university-mn-hero-pills">
              <span className="university-mn-hero-pill university-mn-hero-pill-status">
                <span className="university-mn-dot" aria-hidden="true" />
                {status(u.status, ar)}
              </span>
              <span className="university-mn-hero-pill university-mn-hero-pill-gold" dir="ltr">
                <Hash size={12} aria-hidden="true" />
                {u.publicId}
              </span>
              <span className="university-mn-hero-pill">
                <MapPin size={12} aria-hidden="true" />
                {String(u.country ?? (ar ? 'دولة غير محددة' : 'Country unspecified'))}
                {u.city ? ` · ${String(u.city)}` : ''}
              </span>
              <span className={`university-mn-hero-pill university-mn-tier-${tierInfo.tone}`}>
                <Sparkles size={12} aria-hidden="true" />
                {tierInfo.badge}
              </span>
            </div>
            <h1>{localizedHeading}</h1>
            {secondaryHeading && (
              <p className="university-mn-hero-subtitle" dir="ltr">
                {secondaryHeading}
              </p>
            )}
            <small className="university-mn-hero-completeness">
              {status(String(u.completenessStatus ?? ''), ar)}
            </small>
          </div>
        </div>
        <div className="university-actions university-mn-hero-actions">
          {u.status === 'IMPORTED' && (
            <button
              className="university-mn-hero-primary"
              disabled={busy || verificationPending || dirty || u.completenessStatus === 'INCOMPLETE'}
              onClick={() => action('mark-ready', ar ? 'جاهزة للمراجعة' : 'Ready for review')}
            >
              <ShieldCheck size={16} />
              {ar ? 'جاهزة للمراجعة' : 'Ready for review'}
            </button>
          )}
          {u.status === 'READY_TO_REVIEW' && (
            <button
              className="university-mn-hero-primary"
              disabled={busy || verificationPending || dirty || u.completenessStatus !== 'COMPLETE'}
              onClick={() => action('mark-publishable', ar ? 'جاهزة للنشر' : 'Ready to publish')}
            >
              <ShieldCheck size={16} />
              {ar ? 'جاهزة للنشر' : 'Ready to publish'}
            </button>
          )}
          {u.status === 'READY_TO_PUBLISH' && (
            <button
              className="university-mn-hero-primary"
              disabled={busy || verificationPending || dirty || readiness?.ready !== true}
              onClick={() => action('publish', ar ? 'نشر الجامعة' : 'Publish university')}
            >
              <Globe size={16} />
              {ar ? 'نشر الجامعة' : 'Publish university'}
            </button>
          )}
          {u.status === 'PUBLISHED' && (
            <button
              disabled={busy || dirty}
              onClick={() => action('unpublish', ar ? 'إلغاء النشر' : 'Unpublish')}
            >
              <RotateCcw size={16} />
              {ar ? 'إلغاء النشر' : 'Unpublish'}
            </button>
          )}
          {!['PUBLISHED', 'ARCHIVED', 'REJECTED'].includes(u.status) && (
            <>
              <button
                disabled={busy || dirty}
                onClick={() => action('archive', ar ? 'أرشفة الجامعة' : 'Archive university')}
              >
                <Archive size={16} />
                {ar ? 'أرشفة الجامعة' : 'Archive university'}
              </button>
              <button
                disabled={busy || dirty}
                onClick={() => action('reject', ar ? 'رفض وإيقاف المراجعة' : 'Reject review')}
              >
                {ar ? 'رفض المراجعة' : 'Reject review'}
              </button>
            </>
          )}
          {['ARCHIVED', 'REJECTED'].includes(u.status) && (
            <button
              className="university-mn-hero-primary"
              disabled={busy || dirty}
              onClick={() => action('restore', ar ? 'استعادة للمراجعة' : 'Restore to review')}
            >
              <RotateCcw size={16} />
              {ar ? 'استعادة للمراجعة' : 'Restore to review'}
            </button>
          )}
        </div>
      </header>
      {immutable && (
        <p className="university-notice university-mn-lock-banner">
          {ar
            ? 'تعديل المحتوى مقفل وفق حالة الجامعة. إلغاء النشر أو الاستعادة يتم بإجراء صريح دون نشر تلقائي.'
            : 'Content editing is locked by the university state. Unpublishing or restoration requires an explicit action; publication is never automatic.'}
        </p>
      )}
      <div className="university-mn-overview-grid">
        <section
          className="university-stage-status university-mn-summary-card"
          aria-label={ar ? 'جاهزية الجامعة' : 'University readiness'}
        >
          <div className="university-mn-summary-head">
            <span className="university-mn-mini-icon" aria-hidden="true">
              {readiness?.ready ? <CheckCircle2 size={16} /> : <ShieldCheck size={16} />}
            </span>
            <h2>{ar ? 'الجاهزية' : 'Readiness'}</h2>
          </div>
          {readiness ? (
            <>
              <p className={readiness.ready ? 'university-mn-ready-ok' : 'university-mn-ready-pending'}>
                {readiness.ready
                  ? ar
                    ? 'اجتازت فحص الجاهزية الحالي؛ لا يعني ذلك نشرها.'
                    : 'Current readiness check passed; this does not publish the record.'
                  : ar
                    ? 'غير جاهزة للنشر؛ راجع البنود التالية.'
                    : 'Not ready for publication; review the following items.'}
              </p>
              {readiness.blockingIssues.length > 0 && (
                <div className="university-mn-issues-list">
                  {readiness.blockingIssues.map((issue) => (
                    <p key={issue.code + issue.field} className="university-mn-issue-chip">
                      <AlertTriangle size={14} aria-hidden="true" />
                      <span>
                        {ar ? 'يتطلب مراجعة: ' : 'Review required: '}
                        {ar ? (universityIssueLabels[issue.code] ?? issue.code) : issue.message}
                      </span>
                    </p>
                  ))}
                </div>
              )}
              {readiness.warnings.length > 0 && (
                <div className="university-mn-warnings-list">
                  {readiness.warnings.map((issue) => (
                    <p key={issue.code} className="university-mn-warn-chip">
                      {ar ? 'تنبيه: ' + (universityIssueLabels[issue.code] ?? issue.code) : issue.message}
                    </p>
                  ))}
                </div>
              )}
            </>
          ) : (
            <p>
              {ar
                ? 'تعذر التحقق من الجاهزية؛ النشر غير متاح.'
                : 'Readiness unavailable; publication is disabled.'}
            </p>
          )}
        </section>

        <section
          className="university-stage-status university-mn-summary-card university-mn-tier-card"
          aria-label={ar ? 'مستوى اكتمال القالب الرسمي' : 'Official template completeness'}
        >
          <div className="university-mn-summary-head">
            <span className="university-mn-mini-icon university-mn-mini-gold" aria-hidden="true">
              <Sparkles size={16} />
            </span>
            <h2>{ar ? 'القالب الرسمي ومستوى الاكتمال' : 'Official template maturity'}</h2>
            <strong className="university-mn-percent">{profile.percent}%</strong>
          </div>
          <progress className="university-mn-progress" max={100} value={profile.percent} />
          <div className="university-mn-tier-row">
            <span className={`university-mn-tier-badge university-mn-tier-${tierInfo.tone}`}>
              {tierInfo.badge}
            </span>
            <span className="university-mn-core-score">
              {ar
                ? `الأساسيات: ${profile.filledCore}/${profile.totalCore}`
                : `Core fields: ${profile.filledCore}/${profile.totalCore}`}
            </span>
          </div>
          <p className="university-mn-tier-hint">{tierInfo.hint}</p>
        </section>
      </div>
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
      {dirty && (
        <p className="university-notice university-mn-dirty-banner">
          {ar ? 'تعديلات غير محفوظة في البطاقة الحالية.' : 'Unsaved changes in the current card.'}
        </p>
      )}
      <nav
        className="university-ox-main-tabs"
        role="tablist"
        aria-label={ar ? 'أقسام إدارة الجامعة' : 'University management sections'}
      >
        <button
          type="button"
          role="tab"
          id="university-section-public"
          aria-controls="university-section-panel"
          aria-selected={activeSection === 'public'}
          disabled={busy}
          onClick={() =>
            transition(() => {
              setDirty(false);
              setEditingId(null);
              const next = new URLSearchParams(params);
              next.set('view', 'public');
              next.delete('stage');
              setParams(next);
            })
          }
        >
          <span className="university-ox-main-tab-icon" aria-hidden="true">
            <Globe size={18} />
          </span>
          <span className="university-ox-main-tab-text">
            <strong>
              {ar ? '1. قالب الواجهة العامة (بطاقة الجامعة)' : '1. Public Template (University Card)'}
            </strong>
            <small>
              {ar
                ? 'نفس بطاقة جامعة أكسفورد (11 قسماً قابلاً للإضافة والتعديل) — المعبّأ يُنشر والفارغ يُخفى'
                : 'Matches the public university template (11 editable cards) — empty cards hide automatically'}
            </small>
          </span>
        </button>
        <button
          type="button"
          role="tab"
          id="university-section-internal"
          aria-controls="university-section-panel"
          aria-selected={activeSection === 'internal'}
          disabled={busy}
          onClick={() =>
            transition(() => {
              setDirty(false);
              setEditingId(null);
              const next = new URLSearchParams(params);
              next.set('view', 'internal');
              setParams(next);
            })
          }
        >
          <span className="university-ox-main-tab-icon" aria-hidden="true">
            <Database size={18} />
          </span>
          <span className="university-ox-main-tab-text">
            <strong>
              {ar ? '2. البيانات الداخلية ومرجع الاستيراد' : '2. Internal Data & Import Reference'}
            </strong>
            <small>
              {ar
                ? 'الاسم المحلي، بيانات المرحلتين 1 و2، مرجع الجغرافيا، البرامج والأحرام — محفوظة بدون حذف ولا تُعرض للعامة'
                : 'Local name, Stage 1–5 import records, geography references, campuses & programs — internal only'}
            </small>
          </span>
        </button>
      </nav>

      <div
        id="university-section-panel"
        role="tabpanel"
        aria-labelledby={activeSection === 'public' ? 'university-section-public' : 'university-section-internal'}
      >
        {activeSection === 'public' ? (
          <UniversityPublicTemplatePanel
            university={u}
            stages={data.stages}
            ar={ar}
            editingId={editingId}
            busy={busy}
            disabled={disabled}
            requestEdit={requestEdit}
            cancel={cancel}
            onDirty={setDirty}
            commit={commit}
            confirm={confirm}
          />
        ) : (
          <div className="university-ox-internal-wrap">
            <div className="university-ox-internal-banner">
              <Database size={18} aria-hidden="true" />
              <div>
                <strong>{ar ? 'قسم البيانات الداخلية ومرجع الاستيراد (مخفي عن الواجهة العامة)' : 'Internal Data & Import Archive (Not shown publicly)'}</strong>
                <p>
                  {ar
                    ? 'هنا تُحفظ بيانات المرحلتين 1 و2 المستوردة (الاسم المحلي، معرّف المصدر، سبب مراجعة الجغرافيا، دفعات الاستيراد) مع أدوات الربط الجغرافي والأكاديمي دون حذف أي بيانات.'
                    : 'Preserves all imported source fields, geography provenance, and canonical linking tools without cluttering the public card.'}
                </p>
              </div>
            </div>

            <section className="university-card university-mn-card">
              <UniversityLocationCard {...common('location')} />
            </section>

            <nav
              className="university-stage-tabs admin-section-navigation"
              aria-label={ar ? 'ملفات مراحل الاستيراد المحفوظة' : 'Saved import source stages'}
            >
              {UNIVERSITY_STAGE_NAMES.map((name, index) => {
                const number = index + 1,
                  Icon = icons[index],
                  counts = profile.stageCounts[number];
                return (
                  <button
                    type="button"
                    key={number}
                    id={'university-stage-' + number}
                    aria-pressed={stage === number}
                    disabled={busy}
                    onClick={() =>
                      transition(() => {
                        setDirty(false);
                        setEditingId(null);
                        const next = new URLSearchParams(params);
                        next.set('view', 'internal');
                        next.set('stage', String(number));
                        setParams(next);
                      })
                    }
                  >
                    <span className="university-mn-tab-top">
                      <span className="university-mn-tab-num">{String(number).padStart(2, '0')}</span>
                      <Icon size={16} />
                      {counts && (
                        <span className="university-mn-tab-count">
                          {counts.filled}/{counts.total}
                        </span>
                      )}
                    </span>
                    <strong>
                      {name[ar ? 0 : 1]}
                      {dirty && stage === number ? ' •' : ''}
                    </strong>
                    <small>{sourceLabel(data.stages.find((s) => s.stage === number))}</small>
                  </button>
                );
              })}
            </nav>

            <div className="university-stage-status university-mn-source-bar">
              <div className="university-mn-source-bar-main">
                <h2>
                  <Database size={16} aria-hidden="true" />
                  {UNIVERSITY_STAGE_NAMES[stage - 1][ar ? 0 : 1]}
                </h2>
                <p>
                  {sourceLabel(evidence)} ·{' '}
                  {evidence?.importState === 'IMPORTED'
                    ? ar
                      ? 'يوجد دليل استيراد لهذا القسم'
                      : 'Owner import evidence exists'
                    : ar
                      ? 'قابل للإضافة والتعديل اليدوي أو عبر الاستيراد'
                      : 'Ready for manual entry or future import'}
                </p>
                {evidence?.sourceFile && (
                  <p>
                    {ar ? 'الملف: ' : 'File: '}
                    {evidence.sourceFile.split('/').at(-1)}
                  </p>
                )}
                {evidence?.importedAt && (
                  <p>
                    {ar ? 'آخر استيراد موثق: ' : 'Last evidenced import: '}
                    {evidence.importedAt}
                  </p>
                )}
                {evidence?.issues.map((code) => (
                  <p key={code} role="alert">
                    {ar ? 'ملاحظة مصدر تحتاج مراجعة: ' : 'Source review issue: '}
                    {ar ? (universityIssueLabels[code] ?? code) : code}
                  </p>
                ))}
              </div>
              <div className="university-mn-source-links">
                <Link to="/review-queue?domain=universities" state={{ reviewSearch: u.publicId }}>
                  <ClipboardCheck size={14} aria-hidden="true" />
                  {ar ? 'فتح سجل المراجعة' : 'Open review workspace'}
                </Link>
                <Link to="/imports/universities">
                  <Database size={14} aria-hidden="true" />
                  {ar ? 'مركز استيراد الجامعات' : 'University import center'}
                </Link>
              </div>
            </div>

            <div id="university-stage-content">
              {UNIVERSITY_STAGE_CARDS.filter((card) => card.stage === stage).map((card) => (
                <UniversityStageCard
                  key={card.id}
                  definition={card}
                  evidence={evidence}
                  {...common(card.id)}
                >
                  {card.id === 'fees-general' &&
                    normalized(
                      'tuition-general',
                      'tuitionProfiles',
                      ar ? 'الرسوم العامة المعتمدة' : 'Canonical general tuition',
                      { embedded: true, filter: (row) => !specialTuition(row) },
                    )}
                  {card.id === 'fees-special' &&
                    normalized(
                      'tuition-special',
                      'tuitionProfiles',
                      ar ? 'الرسوم التخصصية المعتمدة' : 'Canonical specialized tuition',
                      { embedded: true, filter: specialTuition },
                    )}
                  {card.id === 'accommodation' &&
                    normalized(
                      'canonical-accommodation',
                      'accommodationProfiles',
                      ar ? 'السكن المعتمد' : 'Canonical accommodation',
                      {
                        embedded: true,
                        fieldKeys: [
                          'accommodationAvailable',
                          'internationalEligible',
                          'typicalCost',
                          'currencyCode',
                          'currencyReferenceId',
                        ],
                      },
                    )}
                  {card.id === 'living' &&
                    normalized(
                      'canonical-living',
                      'accommodationProfiles',
                      ar ? 'المعيشة المعتمدة' : 'Canonical living costs',
                      {
                        embedded: true,
                        fieldKeys: [
                          'averageMonthlyLivingCost',
                          'livingCostCurrencyCode',
                          'livingCostCurrencyReferenceId',
                          'costVariationNote',
                        ],
                      },
                    )}
                </UniversityStageCard>
              ))}
              {stage === 3 && (
                <UniversityProgramsCard
                  university={u}
                  ar={ar}
                  editingId={editingId}
                  busy={busy}
                  disabled={disabled}
                  requestEdit={requestEdit}
                  cancel={cancel}
                  onDirty={setDirty}
                  commit={commit}
                  confirm={confirm}
                  onSaved={async () => {
                    setDirty(false);
                    setEditingId(null);
                    await refresh();
                  }}
                  onBusyChange={setProgramBusy}
                />
              )}
              {stage === 5 &&
                ['QS', 'THE', 'ARWU'].map((provider) =>
                  normalized('rank-' + provider, 'rankings', provider, { provider }),
                )}
            </div>

            <section className="university-stage-status university-mn-institutional-panel">
              <div className="university-mn-summary-head">
                <span className="university-mn-mini-icon" aria-hidden="true">
                  <Building2 size={16} />
                </span>
                <h2>
                  {ar
                    ? 'الوحدات المؤسسية المهيكلة (الحرم، الكليات، الاعتمادات)'
                    : 'Structured institutional modules (campuses, faculties, accreditations)'}
                </h2>
              </div>
              <div className="university-actions university-mn-tool-pills">
                {(
                  [
                    ['campuses', 'الحرم الجامعي', 'Campuses', MapPin, profile.institutionalCounts.campuses],
                    ['organizationUnits', 'الكليات والأقسام', 'Faculties and departments', Building2, profile.institutionalCounts.organizationUnits],
                    ['accreditations', 'الاعتمادات المؤسسية', 'Institutional accreditations', ShieldCheck, profile.institutionalCounts.accreditations],
                  ] as const
                ).map(([key, label, en, ToolIcon, count]) => (
                  <button
                    type="button"
                    key={key}
                    className={`university-mn-tool-btn ${tool === key ? 'university-mn-tool-active' : ''}`}
                    aria-pressed={tool === key}
                    onClick={() =>
                      transition(() => {
                        setDirty(false);
                        setEditingId(null);
                        setTool(tool === key ? null : key);
                      })
                    }
                  >
                    <ToolIcon size={15} aria-hidden="true" />
                    <span>{ar ? label : en}</span>
                    <span className="university-mn-tool-count">{count}</span>
                  </button>
                ))}
              </div>
            </section>
            {tool &&
              normalized(
                'tool-' + tool,
                tool,
                ar
                  ? tool === 'campuses'
                    ? 'الحرم الجامعي'
                    : tool === 'organizationUnits'
                      ? 'الكليات والأقسام'
                      : 'الاعتمادات المؤسسية'
                  : tool,
              )}

            <details className="university-mn-tech-details">
              <summary>{ar ? 'سجل المصادر والأدلة التقنية للاستيراد' : 'Technical stage evidence'}</summary>
              <div className="university-mn-tech-list">
                {data.stages.map((row) => (
                  <p key={row.stage}>
                    <strong>{ar ? `المرحلة ${row.stage}` : `Stage ${row.stage}`}</strong> · {row.sourceHash ?? '—'} ·{' '}
                    {ar ? 'صف المصدر: ' : 'Source row: '}
                    {row.sourceRow ?? '—'} · {row.sourceRecordId ?? '—'}
                  </p>
                ))}
              </div>
            </details>
          </div>
        )}
      </div>
      {(pending || confirmation) && (
        <div className="university-dialog-backdrop">
          <section
            className="university-dialog university-mn-dialog"
            data-university-dialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="university-dialog-title"
            tabIndex={-1}
          >
            <header className="university-mn-dialog-header">
              <h2 id="university-dialog-title">
                {pending
                  ? ar
                    ? 'تغييرات غير محفوظة'
                    : 'Unsaved changes'
                  : ar
                    ? 'تأكيد الإجراء'
                    : 'Confirm action'}
              </h2>
            </header>
            <div className="university-mn-dialog-body">
              <p>
                {pending
                  ? ar
                    ? 'هل تريد تجاهل مسودة البطاقة والمتابعة؟ لن تتغير النسخة المحفوظة.'
                    : 'Discard this card draft and continue? The saved version remains unchanged.'
                  : confirmation?.message}
              </p>
              {confirmation?.reasonRequired && (
                <label>
                  {ar ? 'سبب القرار' : 'Decision reason'}
                  <input
                    value={decisionReason}
                    onChange={(e) => setDecisionReason(e.target.value)}
                    maxLength={2000}
                  />
                </label>
              )}
              {dialogError && <p role="alert">{dialogError}</p>}
              <div className="university-actions">
                <button
                  className="university-mn-save-btn"
                  disabled={busy || (!!confirmation?.reasonRequired && !decisionReason.trim())}
                  onClick={() => {
                    if (pending) {
                      const action = pending;
                      setPending(null);
                      setDirty(false);
                      setEditingId(null);
                      action();
                    } else if (confirmation) {
                      void Promise.resolve()
                        .then(() => confirmation.action(decisionReason))
                        .then(() => setConfirmation(null))
                        .catch((e) => setDialogError(e instanceof Error ? e.message : String(e)));
                    }
                  }}
                >
                  {pending
                    ? ar
                      ? 'تجاهل والمتابعة'
                      : 'Discard and continue'
                    : ar
                      ? 'تأكيد'
                      : 'Confirm'}
                </button>
                <button
                  disabled={busy}
                  onClick={() => {
                    setPending(null);
                    setConfirmation(null);
                  }}
                >
                  {pending ? (ar ? 'متابعة التحرير' : 'Keep editing') : ar ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>
          </section>
        </div>
      )}
    </main>
  );
}
