import { CourseSourceApprovalPanel } from '../../components/CourseSourceApprovalPanel';
import { useEffect, useRef, useState, type FormEvent } from 'react';

import {
  BookOpen,
  ShieldCheck,
  ExternalLink,
  Pencil,
  RefreshCw,
  Save,
  X,
  CheckCircle2,
  Send,
  Archive,
  Undo2,
  XCircle,
  Hash,
  Building2,
  Globe,
  Languages,
  BarChart3,
  Clock,
  Award,
  BadgeCheck,
  FileBadge,
  Tags,
  Link2,
  Sparkles,
} from 'lucide-react';
import { reviewReasonHeaders } from '@manaratak/shared';
import type { CourseDto, ImportedCourseAdminDetail } from '@manaratak/domain';
import { adminApiClient } from '../../api/client';
import { courseProviderRegistryApi } from '../../api/courseProviders';
import { useAdminAuthorization } from '../../security/AdminAuthorizationContext';
import { useOwnerOperationScope } from '../../security/useOwnerOperationScope';
import { CourseDialog } from './CourseDialog';
import { CourseLookup } from './CourseLookup';
import { CourseAcademicLinks } from './CourseAcademicLinks';
import { courseNames, courseProviderNames, arabicCourseValue, extractCourseArabicLocalization } from './coursePresentation';
import { useCourseCopy } from './useCourseCopy';

import { externalFields, externalForm, externalDetailsPayload, manualExternalPayload, externalIssue } from './externalCourseFields';

type Readiness = { version: number; eligible: boolean; blockers: string[] };

function fieldIcon(key: string) {
  switch (key) {
    case 'sourceOrder': return <Hash size={15} />;
    case 'displayName': return <BookOpen size={15} />;
    case 'originalSourceTitle': return <Globe size={15} />;
    case 'providerName': return <Building2 size={15} />;
    case 'platformName': return <Globe size={15} />;
    case 'directCourseUrl': return <Link2 size={15} />;
    case 'isStudyFree': return <BadgeCheck size={15} />;
    case 'isFreeCertificate': return <Award size={15} />;
    case 'certificateType': return <FileBadge size={15} />;
    case 'learningLanguageRaw': return <Languages size={15} />;
    case 'studyLevelRaw': return <BarChart3 size={15} />;
    case 'studyDurationRaw': return <Clock size={15} />;
    case 'shortCourseTopicsRaw': return <Tags size={15} />;
    default: return <Sparkles size={15} />;
  }
}

function fieldIconTone(key: string): string {
  switch (key) {
    case 'sourceOrder':
    case 'isFreeCertificate':
    case 'certificateType':
    case 'shortCourseTopicsRaw':
      return 'gold';
    case 'displayName':
    case 'originalSourceTitle':
    case 'studyLevelRaw':
      return 'navy';
    default:
      return 'petrol';
  }
}

function statusTone(courseStatus?: string): string {
  switch (courseStatus) {
    case 'PUBLISHED': return 'published';
    case 'READY_TO_PUBLISH': return 'ready';
    case 'READY_TO_REVIEW': return 'review';
    case 'REJECTED': return 'rejected';
    case 'ARCHIVED': return 'archived';
    default: return 'imported';
  }
}

function splitTopics(raw: string): string[] | null {
  if (!/[•·|؛\n]/.test(raw)) return null;
  const parts = raw
    .split(/[•·|؛\n]+/)
    .map(part => part.trim())
    .filter(Boolean);
  if (parts.length < 2 || parts.some(part => part.length > 140)) return null;
  return parts;
}

export function ExternalCourseDrawer({ id, onClose, onSaved }: { id?: string; returnTo: string; onClose: () => void; onSaved?: (id: string) => void }) {
  const { tr, ar, status } = useCourseCopy();
  const { hasPermission } = useAdminAuthorization();
  const scope=useOwnerOperationScope(`${id??'create'}:${hasPermission('admin:courses:manage')}`);
  const mutation=useRef(false);
  const [unverifiedId,setUnverifiedId]=useState('');
  const creating = !id;
  const [course, setCourse] = useState<CourseDto>();
  const [source, setSource] = useState<ImportedCourseAdminDetail>();
  const [loadError, setLoadError] = useState('');
  const [sourceError, setSourceError] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [edit, setEdit] = useState<'details' | null>(null);
  const [form, setForm] = useState<Record<string, string>>(() => externalForm());
  const [initial, setInitial] = useState(() => JSON.stringify(externalForm()));
  const [expectedVersion, setExpectedVersion] = useState<number>();
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [readiness, setReadiness] = useState<Readiness>();
  const [actions, setActions] = useState(false);
  const dirty = !busy && (creating || edit !== null) && (JSON.stringify(form) !== initial || Boolean(reason));
  const editable = !unverifiedId && hasPermission('admin:courses:manage') && course && !['PUBLISHED', 'ARCHIVED', 'REJECTED'].includes(course.status);
  useEffect(()=>{mutation.current=false;setBusy(false);setEdit(null);setError('');setNotice('');setReason('');setUnverifiedId('');},[scope]);
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController(); setLoadError(''); setSourceError(false); setCourse(undefined); setSource(undefined); setReadiness(undefined);
    adminApiClient.request<CourseDto>(`/admin/courses/${encodeURIComponent(id)}`, { signal: controller.signal }).then(result => {
      if (controller.signal.aborted) return;
      if (result.id!==id || result.originType !== 'EXTERNAL_LINKED_COURSE') throw new Error('EXTERNAL_COURSE_REQUIRED');
      setCourse(result);setUnverifiedId('');
    }).catch(error => { if (!controller.signal.aborted) setLoadError(error.message); });
    adminApiClient.request<ImportedCourseAdminDetail>(`/admin/courses/imported/${encodeURIComponent(id)}`, { signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setSource(result);
    }).catch(() => { if (!controller.signal.aborted) setSourceError(true); });
    return () => controller.abort();
  }, [id, refresh, scope]);
  const set = (key: string, value: string) => setForm(previous => ({ ...previous, [key]: value }));
  const startEdit = () => {
    if (edit && dirty && !window.confirm(tr('تجاهل التعديلات غير المحفوظة؟', 'Discard unsaved changes?'))) return;
    const values = externalForm(course); setForm(values); setInitial(JSON.stringify(values)); setExpectedVersion(course?.version); setReason(''); setError(''); setEdit('details');
  };
  const cancel = () => { if (!dirty || window.confirm(tr('تجاهل التعديلات غير المحفوظة؟', 'Discard unsaved changes?'))) { setEdit(null); setError(''); setRefresh(value => value + 1); } };
  const afterChange = () => { setReadiness(undefined); setRefresh(value => value + 1); if (id) onSaved?.(id); };
  const save = async (event: FormEvent) => {
    event.preventDefault(); if (busy || mutation.current || unverifiedId || !scope.isCurrent() || !hasPermission('admin:courses:manage') || reason.trim().length < 3) return;
    mutation.current=true;
    setBusy(true); setError(''); setNotice('');
    let acceptedId='';
    try {
      const result = await adminApiClient.request<CourseDto | ImportedCourseAdminDetail>(creating ? '/admin/courses/imported' : `/admin/courses/imported/${encodeURIComponent(id!)}`, {
        method: creating ? 'POST' : 'PATCH', headers: { ...reviewReasonHeaders(reason.trim()), ...(!creating ? { 'If-Match': String(expectedVersion) } : {}) },
        body: JSON.stringify(creating ? manualExternalPayload(form) : externalDetailsPayload(form)),
      });
      acceptedId=result.id;
      if(!scope.isCurrent())return;
      const checked=await adminApiClient.request<CourseDto>(`/admin/courses/${encodeURIComponent(result.id)}`,{cache:'no-store'});
      if(!scope.isCurrent())return;
      if(checked.id!==result.id||(!creating&&checked.id!==id)||checked.originType!=='EXTERNAL_LINKED_COURSE'||!Number.isSafeInteger(checked.version)||checked.version<=(creating?0:expectedVersion??0))throw Error('COURSE_SAVE_READBACK_MISMATCH');
      if(!creating&&edit){const expected=externalDetailsPayload(form),actual=externalDetailsPayload(externalForm(checked));if(JSON.stringify(expected)!==JSON.stringify(actual))throw Error('COURSE_SAVE_READBACK_MISMATCH');}
      setEdit(null); setInitial(JSON.stringify(form)); setReason(''); setNotice(tr('حُفظت البيانات. لم تُنشر الدورة تلقائيًا.', 'Saved. The course was not automatically published.'));
      if (creating) onSaved?.(result.id); else afterChange();
    } catch (error) { if(scope.isCurrent()){if(acceptedId)setUnverifiedId(acceptedId);setError(error instanceof Error ? error.message : 'COURSE_SAVE_FAILED');} }
    finally { if(scope.isCurrent()){mutation.current=false;setBusy(false);} }
  };
  const command = async (action: string, base = 'imported/', body?: object) => {
    if (!id || !course || busy || mutation.current || unverifiedId || !scope.isCurrent()) return;
    if (edit) { setError('COURSE_FINISH_EDIT_FIRST'); return; }
    if (reason.trim().length < 3) { setError('COURSE_REVIEW_REASON_REQUIRED'); return; }
    if (['publish', 'unpublish', 'archive', 'reject'].includes(action) && !window.confirm(tr('تأكيد تنفيذ الإجراء على هذه الدورة فقط؟', 'Confirm this operation on this course only?'))) return;
    setBusy(true); setError(''); setNotice('');
    mutation.current=true;let accepted=false;
    try {
      await adminApiClient.request(`/admin/courses/${base}${encodeURIComponent(id)}/${action}`, { method: 'POST', headers: { ...reviewReasonHeaders(reason.trim()), 'If-Match': String(course.version) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      accepted=true;if(!scope.isCurrent())return;
      const checked=await adminApiClient.request<CourseDto>(`/admin/courses/${encodeURIComponent(id)}`,{cache:'no-store'});
      if(!scope.isCurrent())return;
      const expected:Record<string,string>={publish:'PUBLISHED',unpublish:'READY_TO_REVIEW',archive:'ARCHIVED',reject:'REJECTED','mark-ready':base===''?'READY_TO_REVIEW':'READY_TO_PUBLISH'};
      if(checked.id!==id||checked.version<=course.version||(expected[action]&&checked.status!==expected[action]))throw Error('COURSE_COMMAND_READBACK_MISMATCH');
      setNotice(tr('نُفذ الإجراء وسُجل في سجل التغييرات.', 'Operation completed and recorded in the change history.')); afterChange();
    } catch (error) { if(scope.isCurrent()){if(accepted)setUnverifiedId(id);setError(error instanceof Error ? error.message : 'COURSE_COMMAND_FAILED');} }
    finally { if(scope.isCurrent()){mutation.current=false;setBusy(false);} }
  };
  const checkReadiness = async () => {
    if (!id || busy) return; setBusy(true); setError('');
    try { const next=await adminApiClient.request<Readiness>(`/admin/courses/imported/${encodeURIComponent(id)}/readiness`);if(scope.isCurrent()){if(next.version!==course?.version)throw Error('COURSE_READINESS_VERSION_MISMATCH');setReadiness(next);} }
    catch (error) { if(scope.isCurrent())setError(error instanceof Error ? error.message : 'READINESS_FAILED'); }
    finally { if(scope.isCurrent())setBusy(false); }
  };
  const names = courseNames(course ?? {});
  const localizedAr = extractCourseArabicLocalization(course);
  const provider = courseProviderNames({ ...course, providerDisplayName: source?.provider?.canonicalName ?? course?.providerDisplayName });
  const directUrl = (() => { try { const url = new URL(course?.directCourseUrl ?? ''); return url.protocol === 'https:' && !url.username && !url.password ? url.href : undefined; } catch { return undefined; } })();
  const directHost = (() => { try { return directUrl ? new URL(directUrl).hostname.replace(/^www\./i, '') : undefined; } catch { return undefined; } })();
  const sourceOrder = String(source?.originalSourceRow?.sourceOrder ?? course?.optionalFields?.sourceOrder ?? '—');
  const reasonField = <label className="course-field course-reason-field"><span>{tr('سبب التعديل أو الإجراء', 'Operation reason')}</span><textarea aria-label={tr('سبب التعديل أو الإجراء', 'Operation reason')} required minLength={3} maxLength={2000} disabled={busy} value={reason} onChange={event => setReason(event.target.value)}/></label>;
  const fields = [...externalFields.identity, ...externalFields.certificate, ...externalFields.learning];
  const inputs = <div className="course-master-fields">{fields.map(field => {
    const label = ar ? field.ar : field.en;
    return <label className={`course-field ${field.kind === 'textarea' ? 'course-wide-field' : ''}`} key={field.key}><span>{fieldIcon(field.key)}{label}</span>
      {field.kind === 'boolean' ? <select aria-label={label} value={form[field.key]} disabled={busy} onChange={event => set(field.key, event.target.value)}><option value="">{tr('غير مذكور', 'Not stated')}</option><option value="true">{tr('نعم', 'Yes')}</option><option value="false">{tr('لا', 'No')}</option></select>
        : field.kind === 'textarea' ? <textarea aria-label={label} maxLength={20000} value={form[field.key]} disabled={busy} onChange={event => set(field.key, event.target.value)}/>
          : <input aria-label={label} dir={['originalSourceTitle', 'platformName', 'directCourseUrl'].includes(field.key) ? 'ltr' : 'auto'} type={field.key === 'directCourseUrl' ? 'url' : 'text'} required={field.required} maxLength={field.key === 'directCourseUrl' ? 4000 : 500} readOnly={!creating && field.immutable} disabled={busy || (creating && field.key === 'providerName')} value={form[field.key]} onChange={event => set(field.key, event.target.value)}/>}
      {!creating && field.immutable && <small>{tr('محفوظ من الملف؛ تصحيحه من خلال مراجعة الاستيراد.', 'Preserved source value; corrections use import review.')}</small>}
    </label>;
  })}</div>;
  const displayed: Record<string, string> = {
    displayName: names.arabic || tr('لم يُضف الاسم العربي', 'Arabic name not added'),
    originalSourceTitle: names.english || tr('غير مذكور', 'Not stated'),
    providerName: provider.arabic || tr('لم يُضف الاسم العربي للجهة', 'Arabic provider name not added'),
    platformName: provider.english || tr('غير مذكور', 'Not stated'),
    directCourseUrl: course?.directCourseUrl ?? '',
  };
  const readValue = (key: string) => {
    if (key in displayed) return displayed[key];
    const content = course?.[key as keyof CourseDto];
    if (typeof content === 'boolean') return content ? tr('نعم', 'Yes') : tr('لا', 'No');
    if (ar) {
      if (key === 'learningLanguageRaw') return localizedAr?.learningLanguageLabel || arabicCourseValue(course?.learningLanguageRaw ?? course?.learningLanguage);
      if (key === 'studyLevelRaw') return localizedAr?.difficultyLevel || arabicCourseValue(course?.studyLevelRaw ?? course?.difficultyLevel);
      if (key === 'studyDurationRaw') return localizedAr?.studyDuration || arabicCourseValue(course?.studyDurationRaw ?? course?.studyDuration);
      if (key === 'shortCourseTopicsRaw') return localizedAr?.shortTopics || localizedAr?.description || arabicCourseValue(course?.shortCourseTopicsRaw);
      if (key === 'certificateType') return localizedAr?.certificateType || arabicCourseValue(course?.certificateType);
    }
    return ar ? arabicCourseValue(typeof content === 'string' ? content : undefined) : typeof content === 'string' && content.trim() ? content : 'Not stated in the file';
  };
  const fieldByKey = Object.fromEntries(fields.map(field => [field.key, field]));
  const fieldLabel = (key: string) => {
    const field = fieldByKey[key];
    return field ? (ar ? field.ar : field.en) : '';
  };
  const renderSpecCard = (key: string) => {
    const field = fieldByKey[key];
    if (!field) return null;
    const rawBool = course?.[key as keyof CourseDto];
    const value = readValue(key);
    const tone = fieldIconTone(key);
    return (
      <div className="course-mn-info-card" key={key}>
        <span className={`course-mn-field-icon course-mn-tone-${tone}`} aria-hidden="true">{fieldIcon(key)}</span>
        <div className="course-mn-info-body">
          <dt>{fieldLabel(key)}</dt>
          <dd>
            {field.kind === 'boolean' ? (
              <span className={`course-mn-bool ${rawBool === true ? 'course-mn-bool-yes' : rawBool === false ? 'course-mn-bool-no' : 'course-mn-bool-unknown'}`}>
                {rawBool === true ? <CheckCircle2 size={14} /> : rawBool === false ? <XCircle size={14} /> : null}
                <span>{value}</span>
              </span>
            ) : (
              value
            )}
          </dd>
        </div>
      </div>
    );
  };
  const topicsValue = readValue('shortCourseTopicsRaw');
  const topicChips = splitTopics(topicsValue);
  const dialogTitle = creating
    ? tr('إضافة دورة خارجية', 'Add external course')
    : (ar ? (names.arabic || names.english) : (names.english || names.arabic)) || tr('تفاصيل الدورة', 'Course details');
  const dialogSubtitle = !creating
    ? (ar ? (names.english && names.arabic ? names.english : undefined) : (names.arabic && names.english ? names.arabic : undefined))
    : undefined;
  const dialogEyebrow = !creating && course ? (
    <>
      <span className={`course-mn-hero-pill course-mn-status-${statusTone(course.status)}`}>
        <span className="course-mn-status-dot" aria-hidden="true" />
        {status(course.status)}
      </span>
      {sourceOrder !== '—' && (
        <span className="course-mn-hero-pill course-mn-hero-pill-gold">
          <Hash size={12} />
          <span dir="ltr">{sourceOrder}</span>
        </span>
      )}
      {(provider.arabic || provider.english) && (
        <span className="course-mn-hero-pill course-mn-hero-pill-glass">
          <Building2 size={12} />
          <span>{ar ? (provider.arabic || provider.english) : (provider.english || provider.arabic)}</span>
        </span>
      )}
    </>
  ) : undefined;
  return <CourseDialog
    hero
    icon={<BookOpen size={24} />}
    title={dialogTitle}
    subtitle={dialogSubtitle}
    subtitleDir={ar ? 'ltr' : 'rtl'}
    eyebrow={dialogEyebrow}
    onClose={() => { if (!busy) onClose(); }}
    dirty={dirty}
  >
    {loadError ? <div className="course-error" role="alert">{externalIssue(loadError, tr)}<button type="button" onClick={() => setRefresh(value => value + 1)}><RefreshCw size={16}/>{tr('إعادة المحاولة', 'Retry')}</button></div> : !creating && !course ? <p className="course-mn-loading" role="status">{tr('جارٍ تحميل تفاصيل الدورة…', 'Loading course details…')}</p> : <>
      {notice && <p className="course-success" role="status"><CheckCircle2 size={17}/>{notice}</p>}
      {error && <p className="course-error" role="alert">{error === 'COURSE_REVIEW_REASON_REQUIRED' ? tr('اكتب سببًا من ثلاثة أحرف على الأقل.', 'Enter a reason of at least three characters.') : externalIssue(error, tr)}</p>}
      {unverifiedId && <div role="alert" className="course-error">{tr('قُبل الطلب وتعذر التحقق من آخر نسخة. أعد القراءة قبل أي إجراء آخر.', 'The request was accepted but its latest version could not be verified. Reload before another operation.')}<button type="button" disabled={busy} onClick={() => { if (creating) onSaved?.(unverifiedId); else setRefresh(value => value + 1); }}>{tr('إعادة قراءة السجل المحفوظ', 'Reload saved record')}</button></div>}
      {!creating && (
        <div className="course-drawer-toolbar course-details-toolbar course-mn-command-bar">
          <div className="course-mn-command-meta">
            <span className={`course-badge course-mn-status-badge course-mn-status-${statusTone(course!.status)}`}>
              <span className="course-mn-status-dot" aria-hidden="true" />
              {status(course!.status)}
            </span>
            {course?.isStudyFree === true && (
              <span className="course-badge course-teal">
                <BadgeCheck size={13} />
                {tr('دراسة مجانية', 'Free study')}
              </span>
            )}
            {course?.isFreeCertificate === true && (
              <span className="course-badge course-gold">
                <Award size={13} />
                {tr('شهادة مجانية', 'Free certificate')}
              </span>
            )}
          </div>
          <div className="course-mn-command-actions">
            {editable && !edit && (
              <button className="course-primary course-mn-btn-primary" type="button" disabled={busy} onClick={startEdit}>
                <Pencil size={15}/>
                {tr('تعديل بيانات الدورة', 'Edit course details')}
              </button>
            )}
            <button
              type="button"
              className={`course-mn-btn-outline ${actions ? 'course-mn-btn-active' : ''}`}
              onClick={() => setActions(!actions)}
              aria-expanded={actions}
            >
              <ShieldCheck size={15}/>
              {tr('إجراءات المراجعة والنشر', 'Source and review operations')}
            </button>
          </div>
        </div>
      )}
      <section className="course-panel course-source-details course-mn-card" aria-label={tr('بيانات الدورة من الملف', 'Course source fields')}>
        <div className="course-mn-section-header">
          <span className="course-mn-icon-emblem" aria-hidden="true">
            <span className="course-mn-icon-corner" />
            <BookOpen size={17} />
          </span>
          <div className="course-mn-heading-stack">
            <h3>{tr('بيانات الدورة', 'Course details')}</h3>
            <span className="course-mn-heading-rule" aria-hidden="true" />
          </div>
        </div>
        {creating || edit ? <form onSubmit={save} className="course-section-form">{inputs}
          {creating && <><CourseLookup label={tr('الجهة المقدمة للدورة', 'Course provider')} value={form.externalProviderId} onChange={value => set('externalProviderId', value)} load={async (q, page) => { const result = await courseProviderRegistryApi.list({ q, page, pageSize: 25 }); return { data: result.data.filter(item => item.status === 'APPROVED').map(item => ({ id: item.id, label: item.displayName })), hasMore: page < result.totalPages }; }}/><details className="course-extra-filters"><summary>{tr('توثيق المصدر للإضافة اليدوية', 'Manual source evidence')}</summary><div className="course-master-fields"><label className="course-field"><span>{tr('رابط دليل المصدر', 'Evidence URL')}</span><input type="url" required value={form.evidenceUrl} onChange={event => set('evidenceUrl', event.target.value)}/></label><label className="course-field"><span>{tr('تاريخ مشاهدة الدليل', 'Evidence observed at')}</span><input type="datetime-local" required value={form.evidenceObservedAt} onChange={event => set('evidenceObservedAt', event.target.value)}/></label><label className="course-field course-wide-field"><span>{tr('ملاحظات الدليل', 'Evidence notes')}</span><textarea value={form.evidenceNote} onChange={event => set('evidenceNote', event.target.value)}/></label></div></details></>}
          {reasonField}<div className="course-drawer-toolbar"><button type="submit" className="course-primary course-mn-btn-primary" disabled={busy || reason.trim().length < 3 || (creating && !form.externalProviderId)}><Save size={16}/>{tr('حفظ بيانات الدورة', 'Save course details')}</button>{!creating && <button type="button" disabled={busy} onClick={cancel}><X size={16}/>{tr('إلغاء', 'Cancel')}</button>}</div>
        </form> : (
          <dl className="course-mn-detail-layout">
            <div className="course-mn-identity-grid">
              <div className="course-mn-info-card course-mn-span-full course-mn-title-card">
                <span className="course-mn-field-icon course-mn-tone-navy" aria-hidden="true"><BookOpen size={15} /></span>
                <div className="course-mn-info-body">
                  <dt>{fieldLabel('displayName')}</dt>
                  <dd className="course-mn-title-ar">{readValue('displayName')}</dd>
                </div>
              </div>
              <div className="course-mn-info-card course-mn-span-full">
                <span className="course-mn-field-icon course-mn-tone-navy" aria-hidden="true"><Globe size={15} /></span>
                <div className="course-mn-info-body">
                  <dt>{fieldLabel('originalSourceTitle')}</dt>
                  <dd dir="ltr" className="course-mn-ltr-value">{readValue('originalSourceTitle')}</dd>
                </div>
              </div>
              <div className="course-mn-info-card">
                <span className="course-mn-field-icon course-mn-tone-petrol" aria-hidden="true"><Building2 size={15} /></span>
                <div className="course-mn-info-body">
                  <dt>{fieldLabel('providerName')}</dt>
                  <dd>{readValue('providerName')}</dd>
                </div>
              </div>
              <div className="course-mn-info-card">
                <span className="course-mn-field-icon course-mn-tone-petrol" aria-hidden="true"><Globe size={15} /></span>
                <div className="course-mn-info-body">
                  <dt>{fieldLabel('platformName')}</dt>
                  <dd dir="ltr" className="course-mn-ltr-value">{readValue('platformName')}</dd>
                </div>
              </div>
              <div className="course-mn-info-card course-mn-source-order-card">
                <span className="course-mn-field-icon course-mn-tone-gold" aria-hidden="true"><Hash size={15} /></span>
                <div className="course-mn-info-body">
                  <dt>{tr('الرقم في الملف', 'Source number')}</dt>
                  <dd dir="ltr" className="course-mn-order-num">{sourceOrder}</dd>
                </div>
              </div>
              <div className="course-mn-link-spotlight course-mn-span-full">
                <div className="course-mn-link-header">
                  <span className="course-mn-field-icon course-mn-tone-petrol" aria-hidden="true"><Link2 size={15} /></span>
                  <dt>{fieldLabel('directCourseUrl')}</dt>
                  {directHost && <span className="course-mn-host-pill" dir="ltr">{directHost}</span>}
                </div>
                <dd dir="ltr">
                  {directUrl ? (
                    <a className="course-mn-direct-link" href={directUrl} target="_blank" rel="noopener noreferrer">
                      <span className="course-mn-direct-link-url">{directUrl}</span>
                      <span className="course-mn-direct-link-cta">
                        <ExternalLink size={14} />
                      </span>
                    </a>
                  ) : (
                    <span className="course-mn-muted">{readValue('directCourseUrl')}</span>
                  )}
                </dd>
              </div>
            </div>

            <div className="course-mn-specs-grid">
              {['isStudyFree', 'isFreeCertificate', 'learningLanguageRaw', 'studyDurationRaw', 'studyLevelRaw', 'certificateType'].map(renderSpecCard)}
            </div>

            <div className="course-mn-topics-card">
              <div className="course-mn-topics-header">
                <span className="course-mn-field-icon course-mn-tone-gold" aria-hidden="true"><Tags size={15} /></span>
                <dt>{fieldLabel('shortCourseTopicsRaw')}</dt>
              </div>
              <dd>
                {topicChips ? (
                  <div className="course-mn-topic-chips">
                    {topicChips.map((chip, index) => (
                      <span className="course-mn-topic-chip" key={`${chip}-${index}`}>
                        <span className="course-mn-topic-diamond" aria-hidden="true" />
                        <span>{chip}</span>
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="course-mn-topics-text">{topicsValue}</p>
                )}
              </dd>
            </div>
          </dl>
        )}
      </section>
      {!creating && course && <CourseAcademicLinks id={course.id} editable={Boolean(editable && !edit)} busy={busy} reviewReason={!actions ? reasonField : undefined} command={(action, body) => command(action, '', body)}/>}
      {!creating && actions && <section className="course-panel course-operations course-mn-card">
        <div className="course-mn-section-header">
          <span className="course-mn-icon-emblem" aria-hidden="true">
            <span className="course-mn-icon-corner" />
            <ShieldCheck size={17} />
          </span>
          <div className="course-mn-heading-stack">
            <h3>{tr('المراجعة والنشر', 'Review and publication')}</h3>
            <span className="course-mn-heading-rule" aria-hidden="true" />
          </div>
        </div>
        {!edit && reasonField}<div className="course-drawer-toolbar">
        <button type="button" disabled={busy || !editable} onClick={() => void command('verify-source')}><ShieldCheck size={15}/>{tr('تحقق من المصدر', 'Verify source')}</button><button type="button" disabled={busy || !editable} onClick={() => void command('check-link')}><ExternalLink size={15}/>{tr('فحص الرابط', 'Check link')}</button><button type="button" disabled={busy} onClick={() => void checkReadiness()}><CheckCircle2 size={15}/>{tr('فحص جاهزية النشر', 'Check publication readiness')}</button>
        {course!.status === 'DRAFT' && <button type="button" disabled={busy} onClick={() => void command('mark-ready', '')}>{tr('إرسال للمراجعة', 'Submit for review')}</button>}
        {course!.status === 'READY_TO_REVIEW' && <button type="button" disabled={busy} onClick={() => void command('mark-ready')}>{tr('اعتماد الجاهزية', 'Approve readiness')}</button>}
        {course!.status === 'READY_TO_PUBLISH' && <button type="button" className="course-primary course-mn-btn-primary" disabled={busy || !readiness?.eligible || readiness.version !== course!.version} onClick={() => void command('publish')}><Send size={15}/>{tr('نشر الدورة', 'Publish course')}</button>}
        {course!.status === 'PUBLISHED' && <button type="button" disabled={busy} onClick={() => void command('unpublish')}><Undo2 size={15}/>{tr('إلغاء النشر', 'Unpublish')}</button>}
        {editable && <><button type="button" disabled={busy} onClick={() => void command('reject')}><XCircle size={15}/>{tr('رفض الدورة', 'Reject course')}</button><button type="button" disabled={busy} onClick={() => void command('archive')}><Archive size={15}/>{tr('أرشفة', 'Archive')}</button></>}
      </div>{sourceError && <p className="course-hint">{tr('تعذرت قراءة بيانات التحقق من المصدر.', 'Source verification details unavailable.')}</p>}{readiness && <div role="status" className={readiness.eligible ? 'course-success' : 'course-hint'}>{readiness.eligible ? tr('اجتازت الدورة سياسة الجاهزية الحالية.', 'The course passed the current readiness policy.') : <ul>{readiness.blockers.map(blocker => <li key={blocker}>{externalIssue(blocker, tr)}</li>)}</ul>}</div>}</section>}
      {!creating && actions && course && !edit && <CourseSourceApprovalPanel key={`${course.id}:${course.version}`} id={course.id} version={course.version} onSaved={() => { setReadiness(undefined); setRefresh(value => value + 1); }} />}
    </>}
  </CourseDialog>;
}
