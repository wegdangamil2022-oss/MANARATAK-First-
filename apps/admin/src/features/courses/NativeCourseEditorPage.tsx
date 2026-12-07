import { CourseAdmissionsPanel } from '../../components/CourseAdmissionsPanel';
import { useCallback, useEffect, useRef, useState } from 'react';
import { NativeCourseDeliveryPanel } from './NativeCourseDeliveryPanel';
import { NativeCourseCertificatePanel } from './NativeCourseCertificatePanel';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import type {
  CourseDto,
  CourseCurriculumSnapshotDto,
  CourseEnrollmentPolicyDto,
} from '@manaratak/domain';
import { reviewReasonHeaders } from '@manaratak/shared';
import {
  BookOpen,
  Layers,
  Users,
  ClipboardCheck,
  Award,
  Save,
  ArrowLeft,
  RefreshCw,
  Eye,
  ShieldCheck,
  FileQuestion,
} from 'lucide-react';
import { adminApiClient } from '../../api/client';
import { useAdminAuthorization } from '../../security/AdminAuthorizationContext';
import { useOwnerOperationScope } from '../../security/useOwnerOperationScope';
import { CourseQuestionBanksPanel } from '../../components/CourseQuestionBanksPanel';
import { AssessmentReviewPanel } from '../../components/AssessmentReviewPanel';
import { OwnerDescriptionTranslationPanel } from '../../components/OwnerDescriptionTranslationPanel';
import { AssetPicker } from '../../components/AssetPicker';
import {
  NativeCourseCurriculumPanel,
  type NativeCourseCommand,
} from './NativeCourseCurriculumPanel';
import { NativeCourseStudentsPanel } from './NativeCourseStudentsPanel';
import { NativeCourseReportsPanel } from './NativeCourseReportsPanel';
import { ExternalCourseRelationships } from './ExternalCourseRelationships';
import { useCourseCopy } from './useCourseCopy';
import './courses.css';
import { NativeCourseCopyDialog } from './NativeCourseCopyDialog';
import { NativeAssessmentAuthoring as NativeAssessments } from './NativeAssessmentAuthoring';
type Readiness = {
  ready: boolean;
  percentage: number;
  checks: Array<{ key: string; label: string; state: string; message?: string }>;
};
type CourseAccess=Record<'manage'|'read'|'edit'|'review'|'publish'|'grade'|'learners',boolean>;
type EditorData = {
  access:CourseAccess;
  course: CourseDto;
  curriculum: CourseCurriculumSnapshotDto;
  policy: CourseEnrollmentPolicyDto | null;
  readiness: Readiness;
};
export function NativeCourseEditorPage() {
  const { id = '' } = useParams(),
    [params, setParams] = useSearchParams(),
    navigate = useNavigate();
  const { tr, ar, status: statusLabel, number } = useCourseCopy();
  const {permissions}=useAdminAuthorization();
  const scope=useOwnerOperationScope(`${id}:${[...(permissions??[])].sort().join('|')}`);
  const mutation=useRef(false);
  const [data, setData] = useState<EditorData>(),
    [busy, setBusy] = useState(false),
    [loading, setLoading] = useState(true),
    [dirty, setDirty] = useState(false);
  const [reason, setReason] = useState(''),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const loadGeneration = useRef(0);
  const [copyOpen, setCopyOpen] = useState(false);
  const requestedTab = params.get('tab') ?? 'basics';
  const allowedTab = (key: string) =>
    !data ||
    data.access.manage ||
    (['curriculum', 'delivery'].includes(key) && data.access.edit) ||
    (key === 'assessments' && (data.access.edit || data.access.grade)) ||
    key === 'publication' ||
    (['students', 'reports'].includes(key) && data.access.learners);
  const tab=allowedTab(requestedTab)?requestedTab:data?.access.edit?'curriculum':data?.access.grade?'assessments':'publication';
  const returnTo =
    params.get('returnTo')?.startsWith('/courses') && !params.get('returnTo')?.startsWith('//')
      ? params.get('returnTo')!
      : data && !data.access.manage ? '/courses/assigned' : '/courses/native';
  const load = useCallback(async () => {
    if(!scope.isCurrent())return;
    const generation = ++loadGeneration.current;
    setLoading(true);
    setError('');
    try {
      const [course, curriculum, policy, readiness, access] = await Promise.all([
        adminApiClient.request<CourseDto>(`/admin/courses/${id}`),
        adminApiClient.request<CourseCurriculumSnapshotDto>(`/admin/courses/${id}/curriculum`),
        adminApiClient.request<CourseEnrollmentPolicyDto | null>(
          `/admin/courses/${id}/enrollment-policy`,
        ),
        adminApiClient.request<Readiness>(`/admin/courses/${id}/readiness`),
        adminApiClient.request<CourseAccess>(`/admin/courses/${id}/access`),
      ]);
      if (generation !== loadGeneration.current || !scope.isCurrent()) return;
      if(course.id!==id)throw Error('COURSE_OWNER_READ_MISMATCH');
      if (course.originType !== 'NATIVE_MANARATAK_COURSE') throw Error('NATIVE_COURSE_REQUIRED');
      setData({ course, curriculum, policy, readiness, access });
      setDirty(false);
      return {course,curriculum,policy,readiness,access};
    } catch (error) {
      if (generation === loadGeneration.current && scope.isCurrent())
        setError(error instanceof Error ? error.message : 'COURSE_READ_FAILED');
      throw error;
    } finally {
      if (generation === loadGeneration.current) setLoading(false);
    }
  }, [id,scope]);
  const reload=useCallback(async()=>{await load();},[load]);
  useEffect(() => {
    const requests = loadGeneration;
    setData(undefined);
    setBusy(false);mutation.current=false;setDirty(false);setReason('');setNotice('');setCopyOpen(false);
    void load().catch(() => undefined);
    return () => {
      ++requests.current;
    };
  }, [load]);
  useEffect(() => {
    if (!dirty) return;
    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    const links = (event: MouseEvent) => {
      const link = (event.target as Element).closest?.('a[href]');
      if (
        link &&
        !window.confirm(tr('تجاهل التعديلات غير المحفوظة؟', 'Discard unsaved changes?'))
      ) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    const navigation = (window as unknown as { navigation?: EventTarget }).navigation;
    const traverse = (event: Event) => {
      if (
        (event as Event & { navigationType?: string }).navigationType === 'traverse' &&
        event.cancelable &&
        !window.confirm(tr('تجاهل التعديلات غير المحفوظة؟', 'Discard unsaved changes?'))
      )
        event.preventDefault();
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', links, true);
    navigation?.addEventListener('navigate', traverse);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', links, true);
      navigation?.removeEventListener('navigate', traverse);
    };
  }, [dirty, tr]);
  const changeDirty = (value: boolean) => {
    setDirty(value);
    if (value) setNotice('');
  };
  const confirmDiscard = () =>
    !dirty || window.confirm(tr('تجاهل التعديلات غير المحفوظة؟', 'Discard unsaved changes?'));
  const command: NativeCourseCommand = async (path, body, method = 'POST') => {
    if (!data || data.course.id !== id || mutation.current || !scope.isCurrent() || busy || loading) throw Error('COURSE_COMMAND_BUSY');
    if (reason.trim().length < 3) {
      setError(tr('اكتب مبرر الإجراء قبل الحفظ.', 'Enter a reason before saving.'));
      throw Error('COURSE_REASON_REQUIRED');
    }
    setBusy(true);
    mutation.current=true;
    setError('');
    setNotice('');
    let committed = false;
    try {
      const result = await adminApiClient.request(`/admin/courses/${id}${path ? '/' + path : ''}`, {
        method,
        headers: { ...reviewReasonHeaders(reason.trim()), 'If-Match': String(data.course.version) },
        body: JSON.stringify(body ?? {}),
      });
      committed = true;
      if(!scope.isCurrent())return result;
      const checked=await load();
      if(!scope.isCurrent())return result;
      const expected:Record<string,string>={publish:'PUBLISHED',unpublish:'READY_TO_REVIEW',archive:'ARCHIVED','mark-ready':'READY_TO_REVIEW','mark-publishable':'READY_TO_PUBLISH'};
      if(!checked||checked.course.version<=data.course.version||(expected[path]&&checked.course.status!==expected[path]))throw Error('COURSE_COMMAND_READBACK_MISMATCH');
      setNotice(tr('حُفظت التغييرات في نسخة جديدة.', 'Changes saved in a new version.'));
      return result;
    } catch (error) {
      if(!scope.isCurrent())throw error;
      if(committed)setData(undefined);
      const message = error instanceof Error ? error.message : '';
      setError(
        committed
          ? tr(
              'تم الحفظ، لكن تعذرت قراءة النسخة الجديدة. أعد القراءة قبل أي إجراء آخر.',
              'Saved, but reloading failed. Reload before another action.',
            )
          : /VERSION|409|CONFLICT/.test(message)
            ? tr(
                'تغيرت نسخة الدورة. تعديلاتك باقية؛ راجع النسخة الأحدث قبل إعادة الحفظ.',
                'The course version changed. Your draft is retained; review the current version before saving again.',
              )
            : message,
      );
      throw error;
    } finally {
      if(scope.isCurrent()){mutation.current=false;setBusy(false);}
    }
  };
  const tabs = [
    ['basics', tr('المعلومات الأساسية', 'Basics'), BookOpen],
    ['enrollment', tr('التسجيل والإتاحة', 'Enrollment and access'), ShieldCheck],
    ['curriculum', tr('المنهج والمحاضرات', 'Curriculum and lectures'), Layers],
    ['delivery', tr('المعاينات والجدولة', 'Previews and scheduling'), Eye],
    ['assessments', tr('التقييمات', 'Assessments'), FileQuestion],
    ['completion', tr('الإكمال والشهادة', 'Completion and certificate'), Award],
    ['certificate', tr('ربط الشهادة', 'Certificate binding'), Award],
    ['publication', tr('المعاينة والنشر', 'Preview and publication'), Eye],
    ['students', tr('الطلاب والتقدم', 'Learners and progress'), Users],
    ['reports', tr('التقارير', 'Reports'), ClipboardCheck],
  ] as const;
  const readonly = !data || ['PUBLISHED', 'ARCHIVED', 'REJECTED'].includes(data.course.status);
  return (
    <main key={scope.epoch} className="courses-workspace native-editor" dir={ar ? 'rtl' : 'ltr'}>
      <section className="course-hero">
        <span>
          <BookOpen size={18} />
          {tr('محرر دورات منارتك', 'Manaratak course editor')}
        </span>
        <h1>{data?.course.displayName ?? tr('الدورة', 'Course')}</h1>
        <div className="course-drawer-toolbar">
          <span>{data ? statusLabel(data.course.status) : '—'}</span>
          <span>
            {tr('النسخة', 'Version')}: {data ? number(data.course.version) : '—'}
          </span>
          <span>{dirty ? tr('تعديلات غير محفوظة', 'Unsaved changes') : tr('محفوظ', 'Saved')}</span>
        </div>
        {data && (
          <div className="native-hero-stats">
            <div>
              <strong>{number(data.curriculum.modules.filter((m) => m.status !== 'ARCHIVED').length)}</strong>
              <span>{tr('الوحدات', 'Modules')}</span>
            </div>
            <div>
              <strong>{number(data.curriculum.lessons.filter((l) => l.status !== 'ARCHIVED').length)}</strong>
              <span>{tr('المحاضرات', 'Lectures')}</span>
            </div>
            <div>
              <strong>{number(data.curriculum.assets.length)}</strong>
              <span>{tr('ملفات ووسائط', 'Media & files')}</span>
            </div>
            <div>
              <strong>{number(data.curriculum.quizzes.filter((q) => q.status !== 'ARCHIVED').length)}</strong>
              <span>{tr('الاختبارات', 'Quizzes')}</span>
            </div>
            <div>
              <strong>{number(data.readiness.percentage)}%</strong>
              <span>{tr('جاهزية النشر', 'Readiness')}</span>
            </div>
          </div>
        )}
      </section>
      <div className="course-toolbar">
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            if (confirmDiscard()) navigate(returnTo);
          }}
        >
          <ArrowLeft size={16} />
          {tr('العودة للدورات', 'Back to courses')}
        </button>
        <button
          type="button"
          disabled={busy || loading}
          onClick={() => {
            if (confirmDiscard()) void load().catch(() => undefined);
          }}
        >
          <RefreshCw size={16} />
          {tr('قراءة النسخة الأحدث', 'Reload current version')}
        </button>
        {data?.access.manage && (
          <Link to={`/courses/${id}?returnTo=${encodeURIComponent(returnTo)}`}>
            {tr('أدوات الإدارة المتقدمة الحالية', 'Existing advanced administration')}
          </Link>
        )}
        {data?.access.manage && (
          <button type="button" disabled={busy || loading || !data} onClick={() => { if (confirmDiscard()) setCopyOpen(true); }}>
            {tr('نسخ الدورة', 'Copy course')}
          </button>
        )}
      </div>
      {copyOpen && data && (
        <NativeCourseCopyDialog course={data.course} onClose={() => setCopyOpen(false)} onCreated={copyId => { setCopyOpen(false); setDirty(false); navigate(`/courses/${copyId}/editor`); }}/>
      )}
      <label className="course-field course-reason-field">
        <span>{tr('مبرر الإجراء (مطلوب لحفظ أي تعديل في سجل النسخ)', 'Action reason (required to save versioned changes)')}</span>
        <input
          value={reason}
          maxLength={2000}
          onChange={(event) => setReason(event.target.value)}
          placeholder={tr('سبب واضح للحفظ أو المراجعة', 'Reason for editing or reviewing')}
        />
        <div className="native-reason-chips">
          {[
            tr('تحديث بيانات ومنهج الدورة', 'Update course details and curriculum'),
            tr('إضافة محاضرات وملفات ووسائط', 'Add lectures, files, and media'),
            tr('إعداد الاختبارات وبنك الأسئلة (80%)', 'Configure exams and 80% question bank'),
            tr('تفعيل الشهادة ومراجعة النشر', 'Enable certificate and review publication'),
          ].map((preset) => (
            <button
              key={preset}
              type="button"
              className="native-reason-chip"
              onClick={() => setReason(preset)}
            >
              {preset}
            </button>
          ))}
        </div>
      </label>
      {error && (
        <p role="alert" className="course-error">
          {error}
        </p>
      )}
      {notice && (
        <p role="status" className="course-success">
          {notice}
        </p>
      )}
      <nav
        className="native-editor-tabs admin-section-navigation"
        aria-label={tr('أقسام محرر الدورة', 'Course editor sections')}
      >
        {tabs
          .filter(([key]) => allowedTab(key))
          .map(([key, label, Icon]) => (
            <button
            key={key}
            type="button"
            aria-current={tab === key ? 'page' : undefined}
            disabled={busy}
            onClick={() => {
              if (!confirmDiscard()) return;
              if (dirty) void load().catch(() => undefined);
              setDirty(false);
              setParams((previous) => {
                const next = new URLSearchParams(previous);
                next.set('tab', key);
                return next;
              });
            }}
          >
              <Icon size={17} />
              {label}
            </button>
          ))}
      </nav>
      {loading && !data ? (
        <p role="status">{tr('جارٍ قراءة الدورة…', 'Loading course…')}</p>
      ) : (
        data && (
          <fieldset
            className="native-editor-content"
            key={data.course.version}
            disabled={busy || loading}
          >
            {readonly && (
              <p className="course-hint">
                {tr(
                  'المحتوى المنشور محفوظ للطلاب. ألغِ النشر قبل تحرير نسخة لاحقة؛ النسخ التاريخية والتقدم محفوظان.',
                  'Published learning content is preserved. Unpublish before editing a later version; historical versions and progress remain.',
                )}
              </p>
            )}
            {tab === 'basics' && (
              <>
                <NativeBasics
                  course={data.course}
                  busy={busy}
                  readonly={readonly}
                  onDirty={changeDirty}
                  command={command}
                />
                <div onChangeCapture={() => changeDirty(true)}>
                  <OwnerDescriptionTranslationPanel
                  domain="COURSE"
                  ownerId={id}
                  endpoint="/admin/courses"
                  optionalFields={data.course.optionalFields}
                  status={data.course.status}
                  onSaved={reload}
                />
                </div>
                <ExternalCourseRelationships
                  id={id}
                  editable={!readonly}
                  busy={busy}
                  command={async (path, body) => { await command(path, body); }}
                />
              </>
            )}
            {tab === 'enrollment' && (
              <NativeEnrollment
                policy={data.policy}
                course={data.course}
                busy={busy}
                readonly={readonly}
                onDirty={changeDirty}
                command={command}
              />
            )}
            {tab === 'curriculum' && (
              <NativeCourseCurriculumPanel
                canEdit={data.access.edit}
                id={id}
                version={data.course.version}
                status={data.course.status}
                reason={reason}
                snapshot={data.curriculum}
                busy={busy}
                dirty={dirty}
                onDirty={changeDirty}
                command={command}
                reload={reload}
              />
            )}
            {tab === 'delivery' && (
              <NativeCourseDeliveryPanel
                key={`delivery-${data.course.version}`}
                course={data.course}
                snapshot={data.curriculum}
                command={command}
                disabled={busy || readonly || !data.access.edit}
                onDirty={changeDirty}
              />
            )}
            {tab === 'assessments' && (
              <>
                <NativeAssessments
                  snapshot={data.curriculum}
                  busy={busy}
                  readonly={readonly || !data.access.edit}
                  command={command}
                  onDirty={changeDirty}
                />
                {data.access.manage && (
                  <div onChangeCapture={() => changeDirty(true)}>
                    <CourseQuestionBanksPanel
                  courseId={id}
                  version={data.course.version}
                  status={data.course.status}
                  snapshot={data.curriculum}
                  onSaved={reload}
                />
                  </div>
                )}
                {data.access.grade && <AssessmentReviewPanel courseId={id} onDirty={changeDirty}/>}
              </>
            )}
            {tab === 'completion' && (
              <>
                <NativeCompletion
                  course={data.course}
                  readonly={readonly}
                  busy={busy}
                  onDirty={changeDirty}
                  command={command}
                />
                <NativeCourseCertificatePanel
                  key={`certificate-inline-${data.course.version}`}
                  id={id}
                  command={command}
                  disabled={busy || readonly}
                  onDirty={changeDirty}
                />
              </>
            )}
            {tab === 'certificate' && (
              <NativeCourseCertificatePanel
                key={`certificate-${data.course.version}`}
                id={id}
                command={command}
                disabled={busy || readonly}
                onDirty={changeDirty}
              />
            )}
            {tab === 'publication' && (
              <section className="course-panel native-publication">
                <h2>
                  <Eye size={18} />
                  {tr('المعاينة والجاهزية', 'Preview and readiness')}
                </h2>
                <p>
                  {tr(
                    'المعاينة إدارية وليست رابطًا عامًا لمسودة.',
                    'This is an administrative preview, not a public draft URL.',
                  )}
                </p>
                <div className="native-preview-grid">
                  {data.curriculum.modules
                    .filter((module) => module.status !== 'ARCHIVED')
                    .map((module) => (
                      <section key={module.id}>
                        <h3>{module.title}</h3>
                        {data.curriculum.lessons
                          .filter(
                            (lesson) =>
                              lesson.moduleId === module.id && lesson.status !== 'ARCHIVED',
                          )
                          .map((lesson) => (
                            <article key={lesson.id}>
                              <h4>{lesson.title}</h4>
                              {lesson.contentText && (
                                <p className="native-preserved-text">{lesson.contentText}</p>
                              )}
                              {(data.curriculum.contentBlocks ?? [])
                                .filter((block) => block.lessonId === lesson.id)
                                .sort((a, b) => a.position - b.position)
                                .map((block) => (
                                  <div className="native-preview-block" key={block.id}>
                                    <small>{block.type}</small>
                                    {block.type === 'TABLE' ? (
                                      <pre>
                                        {(block.payload.rows as string[][])
                                          .map((row) => row.join(' | '))
                                          .join('\n')}
                                      </pre>
                                    ) : (
                                      <p className="native-preserved-text">
                                        {String(
                                          block.payload.text ??
                                            block.payload.title ??
                                            block.payload.alt ??
                                            '',
                                        )}
                                      </p>
                                    )}
                                    {block.assetReferenceId && (
                                      <p>
                                        {data.curriculum.assets.find(
                                          (asset) => asset.id === block.assetReferenceId,
                                        )?.title ?? tr('ملف محمي', 'Protected attachment')}
                                      </p>
                                    )}
                                  </div>
                                ))}
                            </article>
                          ))}
                      </section>
                    ))}
                </div>
                <h3>
                  {tr('فحص النشر', 'Publication checks')} — {number(data.readiness.percentage)}%
                </h3>
                <ul className="native-readiness-list">
                  {data.readiness.checks.map((check) => (
                    <li key={check.key} data-state={check.state}>
                      <strong>{check.label}</strong>
                      <span>{check.message ?? check.state}</span>
                    </li>
                  ))}
                </ul>
                <div className="course-drawer-toolbar">
                  {data.access.edit && data.course.status !== 'PUBLISHED' && data.course.status !== 'ARCHIVED' && (
                      <button
                      type="button"
                      disabled={busy}
                      onClick={() => void command('mark-ready', {}).catch(() => undefined)}
                    >
                        {tr('إرسال للمراجعة', 'Submit for review')}
                      </button>
                    )}
                  {data.access.review && data.course.status === 'READY_TO_REVIEW' && (
                    <button
                      type="button"
                      disabled={busy || !data.readiness.ready}
                      onClick={() => void command('mark-publishable', {}).catch(() => undefined)}
                    >
                      {tr('اعتماد الجاهزية', 'Approve readiness')}
                    </button>
                  )}
                  {data.access.publish && data.course.status === 'READY_TO_PUBLISH' && (
                    <button
                      type="button"
                      className="course-primary"
                      disabled={busy || !data.readiness.ready}
                      onClick={() => void command('publish', {}).catch(() => undefined)}
                    >
                      {tr('نشر الدورة', 'Publish course')}
                    </button>
                  )}
                  {data.access.publish && data.course.status === 'PUBLISHED' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            tr(
                              'إلغاء النشر؟ تبقى النسخ التاريخية والتقدم.',
                              'Unpublish? Historical versions and progress remain.',
                            ),
                          )
                        )
                          void command('unpublish', {}).catch(() => undefined);
                      }}
                    >
                      {tr('إلغاء النشر', 'Unpublish')}
                    </button>
                  )}
                  {data.access.manage && !['ARCHIVED', 'REJECTED'].includes(data.course.status) && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        if (
                          window.confirm(
                            tr(
                              'أرشفة الدورة؟ لن تقبل تسجيلات جديدة.',
                              'Archive this course? New enrollments will be closed.',
                            ),
                          )
                        )
                          void command('archive', {}).catch(() => undefined);
                      }}
                    >
                      {tr('أرشفة', 'Archive')}
                    </button>
                  )}
                </div>
              </section>
            )}
            {tab === 'students' && <><CourseAdmissionsPanel key={`${id}:${data.course.version}`} id={id} version={data.course.version} /><NativeCourseStudentsPanel id={id} /></>}
            {tab === 'reports' && <NativeCourseReportsPanel id={id} />}
          </fieldset>
        )
      )}
    </main>
  );
}

function NativeBasics({
  course,
  busy,
  readonly,
  onDirty,
  command,
}: {
  course: CourseDto;
  busy: boolean;
  readonly: boolean;
  onDirty: (value: boolean) => void;
  command: NativeCourseCommand;
}) {
  const { tr } = useCourseCopy(),
    extras = course.optionalFields ?? {};
  const [form, setForm] = useState<Record<string, string>>(() =>
      Object.fromEntries(
        [
          'displayName',
          'description',
          'instructor',
          'learningLanguage',
          'category',
          'difficultyLevel',
          'studyDuration',
          'prerequisites',
          'targetAudience',
          'learningOutcomes',
          'acquiredSkills',
        ].map((key) => {
          const value =
            key in course ? (course as unknown as Record<string, unknown>)[key] : extras[key];
          return [
            key,
            Array.isArray(value) ? value.join('\n') : typeof value === 'string' ? value : '',
          ];
        }),
      ),
    ),
    [cover, setCover] = useState(course.thumbnailAssetId ?? '');
  const lists = ['prerequisites', 'targetAudience', 'learningOutcomes', 'acquiredSkills'];
  const fields = [
    ['displayName', tr('اسم الدورة', 'Course name')],
    ['description', tr('الوصف', 'Description')],
    ['instructor', tr('المدرب أو الفريق', 'Instructor or team')],
    ['learningLanguage', tr('لغة التدريس', 'Learning language')],
    ['category', tr('المجال', 'Field')],
    ['difficultyLevel', tr('المستوى', 'Level')],
    ['studyDuration', tr('المدة التقديرية', 'Estimated duration')],
    ['prerequisites', tr('المتطلبات — عنصر لكل سطر', 'Prerequisites — one per line')],
    ['targetAudience', tr('الفئة المستهدفة — عنصر لكل سطر', 'Audience — one per line')],
    ['learningOutcomes', tr('مخرجات التعلم — عنصر لكل سطر', 'Outcomes — one per line')],
    ['acquiredSkills', tr('المهارات — عنصر لكل سطر', 'Skills — one per line')],
  ];
  return (
    <form
      className="course-panel course-section-form native-basics"
      onSubmit={(event) => {
        event.preventDefault();
        void command(
          '',
          {
            ...form,
            ...Object.fromEntries(
              lists.map((key) => [
                key,
                form[key]
                  .split('\n')
                  .map((value) => value.trim())
                  .filter(Boolean),
              ]),
            ),
            thumbnailAssetId: cover || null,
          },
          'PATCH',
        ).catch(() => undefined);
      }}
    >
      <h2>
        <BookOpen size={18} />
        {tr('المعلومات الأساسية', 'Basic information')}
      </h2>
      <fieldset disabled={busy || readonly}>
        <div className="course-filter-grid">
          {fields.map(([key, label]) => (
            <label className="course-field" key={key}>
              <span>{label}</span>
              {key === 'description' || lists.includes(key) ? (
                <textarea
                  value={form[key]}
                  maxLength={50000}
                  onChange={(event) => {
                    setForm({ ...form, [key]: event.target.value });
                    onDirty(true);
                  }}
                />
              ) : (
                <input
                  required={key === 'displayName'}
                  maxLength={500}
                  value={form[key]}
                  onChange={(event) => {
                    setForm({ ...form, [key]: event.target.value });
                    onDirty(true);
                  }}
                />
              )}
            </label>
          ))}
        </div>
        <AssetPicker
          purpose="COURSE_THUMBNAIL"
          value={cover}
          onChange={(value) => {
            setCover(value);
            onDirty(true);
          }}
          mimeTypePrefix="image/"
        />
        <button className="course-primary" type="submit">
          <Save size={16} />
          {tr('حفظ المعلومات', 'Save information')}
        </button>
      </fieldset>
    </form>
  );
}

function NativeEnrollment({
  course,
  policy,
  busy,
  readonly,
  command,
  onDirty,
}: {
  course: CourseDto;
  policy: CourseEnrollmentPolicyDto | null;
  busy: boolean;
  readonly: boolean;
  command: NativeCourseCommand;
  onDirty: (value: boolean) => void;
}) {
  const { tr } = useCourseCopy();
  const [limited, setLimited] = useState(policy?.isCapacityLimited ?? false),
    [seats, setSeats] = useState(String(policy?.maximumSeats ?? '')),
    [waitlist, setWaitlist] = useState(policy?.waitlistEnabled ?? false);
  return (
    <form
      className="course-panel course-section-form"
      onSubmit={(event) => {
        event.preventDefault();
        void command(
          'enrollment-policy',
          {
            isCapacityLimited: limited,
            maximumSeats: limited ? Number(seats) : null,
            waitlistEnabled: waitlist,
            requiresApproval: policy?.requiresApproval ?? false,
            eligibilityRules: policy?.eligibilityRules ?? null,
            prerequisiteCourseIds: policy?.prerequisiteCourseIds ?? [],
            requiresFinancialClearance:
              policy?.requiresFinancialClearance ?? course.accessType === 'PAID',
          },
          'PUT',
        ).catch(() => undefined);
      }}
    >
      <h2>
        <ShieldCheck size={18} />
        {tr('سياسة التسجيل والإتاحة', 'Enrollment and access policy')}
      </h2>
      <p>
        {tr(
          'بوابات الاستحقاق المالي الحالية محفوظة. الأسعار والخصومات والتحصيل مؤجلة إلى نطاق المالية؛ لا تمنح هذه الشاشة وصولًا مدفوعًا.',
          'Existing financial clearance gates remain. Pricing, discounts and collections are deferred to Finance; this screen does not grant paid access.',
        )}
      </p>
      <fieldset disabled={busy || readonly}>
        <label>
          <input
            type="checkbox"
            checked={limited}
            onChange={(event) => {
              setLimited(event.target.checked);
              onDirty(true);
            }}
          />
          {tr('تحديد عدد المقاعد', 'Limit seats')}
        </label>
        {limited && (
          <label className="course-field">
            <span>{tr('المقاعد', 'Seats')}</span>
            <input
              type="number"
              min={1}
              required
              value={seats}
              onChange={(event) => {
                setSeats(event.target.value);
                onDirty(true);
              }}
            />
          </label>
        )}
        <label>
          <input
            type="checkbox"
            checked={waitlist}
            onChange={(event) => {
              setWaitlist(event.target.checked);
              onDirty(true);
            }}
          />
          {tr('قائمة انتظار عند امتلاء المقاعد', 'Waitlist when seats are full')}
        </label>
        <p className="course-hint">
          {tr(
            'الموافقة اليدوية وشروط الأهلية المتقدمة لا تُفعّل من هذه الشاشة لعدم اكتمال سير القبول. أي سياسة قائمة تبقى محفوظة وتطبقها البوابة الحالية.',
            'Manual approval and advanced eligibility cannot be enabled here until acceptance workflows are complete. Existing policies remain intact and are enforced.',
          )}
        </p>
        <button type="submit" className="course-primary">
          <Save size={16} />
          {tr('حفظ سياسة التسجيل', 'Save enrollment policy')}
        </button>
      </fieldset>
    </form>
  );
}

function NativeCompletion({
  course,
  busy,
  readonly,
  command,
  onDirty,
}: {
  course: CourseDto;
  busy: boolean;
  readonly: boolean;
  command: NativeCourseCommand;
  onDirty: (value: boolean) => void;
}) {
  const { tr } = useCourseCopy(),
    criteria = (course.optionalFields?.completionCriteria ?? {}) as Record<string, unknown>;
  const [assessment, setAssessment] = useState(criteria.assessmentRequired === true),
    [certificate, setCertificate] = useState(course.certificateAvailable === true),
    [minScore, setMinScore] = useState(
      String(typeof criteria.minimumAssessmentScore === 'number' ? criteria.minimumAssessmentScore : 80),
    );
  return (
    <form
      className="course-panel course-section-form"
      onSubmit={(event) => {
        event.preventDefault();
        const parsedScore = Math.max(0, Math.min(100, Number(minScore) || 80));
        void command(
          '',
          {
            certificateAvailable: certificate,
            completionCriteria: {
              ...criteria,
              minimumProgress: 100,
              assessmentRequired: assessment,
              minimumAssessmentScore: parsedScore,
            },
          },
          'PATCH',
        ).catch(() => undefined);
      }}
    >
      <h2>
        <Award size={18} />
        {tr('الإكمال وأهلية الشهادة', 'Completion and certificate eligibility')}
      </h2>
      <p>
        {tr(
          'الإكمال يتطلب إتمام 100% من الدروس واجتياز الاختبارات بالنسبة المطلوبة (الافتراضي 80% لاستحقاق شهادة منارتك الرسمية الموثّقة برمز QR).',
          'Completion requires 100% lesson progress and passing assessments at the required score (default 80% for an official QR-verified Manaratak certificate).',
        )}
      </p>
      <fieldset disabled={readonly || busy}>
        <label>
          <input
            type="checkbox"
            checked={assessment}
            onChange={(event) => {
              setAssessment(event.target.checked);
              onDirty(true);
            }}
          />
          {tr('اشتراط اجتياز التقييمات والاختبارات', 'Require passing assessments')}
        </label>
        <label>
          <input
            type="checkbox"
            checked={certificate}
            onChange={(event) => {
              setCertificate(event.target.checked);
              onDirty(true);
            }}
          />
          {tr('إتاحة شهادة منارتك الرسمية عند الاستحقاق', 'Enable official Manaratak certificate upon eligibility')}
        </label>
        <label className="course-field">
          <span>{tr('الحد الأدنى لاجتياز اختبارات الشهادة (%)', 'Minimum exam pass score for certificate (%)')}</span>
          <input
            type="number"
            min={0}
            max={100}
            step={1}
            value={minScore}
            onChange={(event) => {
              setMinScore(event.target.value);
              onDirty(true);
            }}
          />
        </label>
        <button type="submit" className="course-primary">
          <Save size={16} />
          {tr('حفظ سياسة الإكمال والشهادة', 'Save completion & certificate policy')}
        </button>
      </fieldset>
    </form>
  );
}
