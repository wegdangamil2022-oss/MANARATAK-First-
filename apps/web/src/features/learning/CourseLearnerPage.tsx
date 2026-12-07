import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  Loader2,
  LockKeyhole,
  PlayCircle,
  ShieldCheck,
} from 'lucide-react';
import {
  ApiClient,
  type CourseLearnerQuestionDto,
  type CourseLearnerWorkspaceDto,
  type StudentCourseQuizAttemptDto,
} from '../../api/client';
import { preservePostLoginReturn } from '../students/postLoginIntent';
import { CourseLessonBlocks } from './CourseLessonBlocks';
import { CourseCompletionCertificate } from './CourseCompletionCertificate';
import './course-learner.css';
import { CourseMediaPlayer, type LearningMedia } from './CourseMediaPlayer';
import { fetchCourseMediaBlob } from './course-media-delivery';

const SECTION_CARD_CLASS =
  "relative w-full bg-white dark:bg-[#10264A] rounded-2xl p-3.5 sm:p-4 md:p-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden font-['Cairo',sans-serif]";

function currentProgress(workspace: CourseLearnerWorkspaceDto | null, lessonId: string): number {
  return (
    workspace?.progress.lessons.find((row) => row.lessonId === lessonId)?.progressPercentage ?? 0
  );
}

export function CourseLearnerPage() {
  const { courseId = '', locale = 'ar' } = useParams<{ courseId: string; locale?: string }>();
  const isAr = locale !== 'en';
  const dir = isAr ? 'rtl' : 'ltr';
  const location = useLocation();
  const [workspace, setWorkspace] = useState<CourseLearnerWorkspaceDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [enrollmentRequired, setEnrollmentRequired] = useState(false);
  const workspaceRequest = useRef(0);
  const [error, setError] = useState<string | null>(null);
  const [activeAttempt, setActiveAttempt] = useState<StudentCourseQuizAttemptDto | null>(null);
  const [activeQuizId, setActiveQuizId] = useState<string | null>(null);
  const [selectedQuizPanelId, setSelectedQuizPanelId] = useState<string | null>(null);
  const assetRequest = useRef(0);
  const [media, setMedia] = useState<LearningMedia | null>(null);
  const [openedLesson, setOpenedLesson] = useState<string | null>(null);
  const [mobileSyllabusOpen, setMobileSyllabusOpen] = useState(false);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});

  async function openLesson(lessonId: string) {
    setError(null);
    setSelectedQuizPanelId(null);
    setOpenedLesson(lessonId);
    setMobileSyllabusOpen(false);
    try {
      await ApiClient.saveStudentCourseResume(courseId, lessonId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'COURSE_RESUME_FAILED');
    }
  }

  useEffect(
    () => () => {
      if (media) {
        URL.revokeObjectURL(media.url);
        if (media.subtitleUrl) URL.revokeObjectURL(media.subtitleUrl);
      }
    },
    [media],
  );
  useEffect(() => {
    setMedia(null);
    return () => {
      ++assetRequest.current;
    };
  }, [courseId]);

  const loginPath = `/${locale}/login`;
  const returnPath = `${location.pathname}${location.search}${location.hash}`;

  const load = useCallback(async () => {
    const request = ++workspaceRequest.current;
    setLoading(true);
    setWorkspace(null);
    setAuthRequired(false);
    setEnrollmentRequired(false);
    setError(null);
    try {
      const result = await ApiClient.getStudentCourseWorkspace(courseId);
      if (request !== workspaceRequest.current) return;
      setWorkspace(result);
      setOpenedLesson((prev) =>
        prev && result.curriculum.lessons.some((l) => l.id === prev)
          ? prev
          : (result.resumeLessonId ?? result.curriculum.lessons[0]?.id ?? null),
      );
    } catch (cause) {
      if (request !== workspaceRequest.current) return;
      const message = cause instanceof Error ? cause.message : 'LEARNER_WORKSPACE_UNAVAILABLE';
      if (message === 'STUDENT_AUTHENTICATION_REQUIRED') {
        preservePostLoginReturn(returnPath);
        setAuthRequired(true);
      } else if (message === 'COURSE_ENROLLMENT_REQUIRED') {
        setEnrollmentRequired(true);
      } else {
        setError(message);
      }
    } finally {
      if (request === workspaceRequest.current) setLoading(false);
    }
  }, [courseId, returnPath]);

  useEffect(() => {
    setBusy(false);
    setActiveAttempt(null);
    setActiveQuizId(null);
    setSelectedQuizPanelId(null);
    setAnswers({});
    void load();
    const requestCounter = workspaceRequest;
    return () => {
      ++requestCounter.current;
    };
  }, [load]);

  const questionsByQuiz = useMemo(() => {
    const grouped = new Map<string, CourseLearnerQuestionDto[]>();
    for (const question of workspace?.curriculum.questions ?? []) {
      if (!question.quizId) continue;
      grouped.set(question.quizId, [...(grouped.get(question.quizId) ?? []), question]);
    }
    return grouped;
  }, [workspace]);

  const orderedModules = useMemo(() => {
    if (!workspace) return [];
    const base: Array<{ id: string; title: string; description?: string | null; position: number }> = [
      ...workspace.curriculum.modules,
    ].sort((a, b) => a.position - b.position);
    if (workspace.curriculum.quizzes.some((quiz) => !quiz.moduleId)) {
      base.push({
        id: '__course_assessments',
        title: isAr ? 'التقييم النهائي واختبارات الدورة' : 'Final Exam & Course Assessments',
        description: isAr
          ? 'اجتز الاختبار النهائي بنسبة 80% فأكثر لاستحقاق شهادة منارتك الرسمية.'
          : 'Pass the final assessment with 80%+ to earn your official Manaratak certificate.',
        position: Number.MAX_SAFE_INTEGER,
      });
    }
    return base;
  }, [workspace, isAr]);

  const orderedLessons = useMemo(() => {
    if (!workspace) return [];
    const modPos = new Map(workspace.curriculum.modules.map((m) => [m.id, m.position]));
    return [...workspace.curriculum.lessons].sort(
      (a, b) => (modPos.get(a.moduleId) ?? 0) - (modPos.get(b.moduleId) ?? 0) || a.position - b.position,
    );
  }, [workspace]);

  async function enroll() {
    const request = workspaceRequest.current;
    setBusy(true);
    setError(null);
    try {
      await ApiClient.enrollStudentCourse(courseId);
      if (request !== workspaceRequest.current) return;
      setBusy(false);
      await load();
    } catch (cause) {
      if (request !== workspaceRequest.current) return;
      const message = cause instanceof Error ? cause.message : 'COURSE_ENROLLMENT_FAILED';
      if (message.includes('STUDENT_AUTHENTICATION_REQUIRED')) {
        preservePostLoginReturn(returnPath);
        setAuthRequired(true);
      } else setError(message);
    } finally {
      if (request === workspaceRequest.current) setBusy(false);
    }
  }

  async function completeLesson(lessonId: string) {
    setBusy(true);
    setError(null);
    try {
      await ApiClient.markStudentCourseLessonComplete(courseId, lessonId);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'LESSON_PROGRESS_FAILED');
    } finally {
      setBusy(false);
    }
  }

  async function startQuiz(quizId: string) {
    setBusy(true);
    setError(null);
    setAnswers({});
    setSelectedQuizPanelId(quizId);
    setMobileSyllabusOpen(false);
    try {
      const attempt = await ApiClient.startStudentCourseQuiz(courseId, quizId);
      setActiveAttempt(attempt);
      setActiveQuizId(quizId);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'QUIZ_ATTEMPT_FAILED');
    } finally {
      setBusy(false);
    }
  }

  async function submitQuiz(event: FormEvent) {
    event.preventDefault();
    if (!activeAttempt) return;
    setBusy(true);
    setError(null);
    try {
      await ApiClient.submitStudentCourseQuiz(courseId, activeAttempt.id, answers);
      setActiveAttempt(null);
      setActiveQuizId(null);
      setAnswers({});
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'QUIZ_SUBMISSION_FAILED');
    } finally {
      setBusy(false);
    }
  }

  async function openLessonAsset(
    lessonId: string,
    assetReferenceId: string,
    title: string,
    subtitle?: { id: string; language: string },
  ) {
    setBusy(true);
    setError(null);
    const request = ++assetRequest.current;
    try {
      const grant = await ApiClient.getStudentCourseAssetDeliveryGrant(
        courseId,
        lessonId,
        assetReferenceId,
      );
      const blob = await fetchCourseMediaBlob(grant);
      let subtitleUrl: string | undefined;
      if (subtitle) {
        const captionGrant = await ApiClient.getStudentCourseAssetDeliveryGrant(
          courseId,
          lessonId,
          subtitle.id,
        );
        const caption = await fetchCourseMediaBlob(captionGrant, 2 * 1024 * 1024);
        if (!['text/vtt', 'text/plain'].includes(caption.type))
          throw Error('COURSE_MEDIA_SUBTITLE_TYPE_INVALID');
        if (request !== assetRequest.current) return;
        subtitleUrl = URL.createObjectURL(new Blob([caption], { type: 'text/vtt' }));
      }
      if (request !== assetRequest.current) return;
      const assetUrl = URL.createObjectURL(blob);
      const type = blob.type.startsWith('video/')
        ? 'video'
        : blob.type.startsWith('audio/')
          ? 'audio'
          : blob.type.startsWith('image/')
            ? 'image'
            : null;
      if (type) {
        setMedia({
          url: assetUrl,
          type,
          title,
          referenceId: assetReferenceId,
          subtitleUrl,
          subtitleLanguage: subtitle?.language,
        });
        return;
      }
      const link = document.createElement('a');
      link.href = assetUrl;
      link.download = `${title || 'course-content'}${blob.type === 'application/pdf' ? '.pdf' : ''}`;
      link.click();
      if (subtitleUrl) URL.revokeObjectURL(subtitleUrl);
      setTimeout(() => URL.revokeObjectURL(assetUrl), 60000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذر فتح محتوى الدرس');
    } finally {
      setBusy(false);
    }
  }

  async function completeCourse() {
    setBusy(true);
    setError(null);
    try {
      await ApiClient.completeStudentCourse(courseId);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'COURSE_COMPLETION_FAILED');
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="mn-course-learner min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] grid place-items-center font-['Cairo',sans-serif]">
        <div className="flex flex-col items-center gap-3">
          <Loader2 className="h-7 w-7 animate-spin text-[#0E7C86]" />
          <p className="text-xs font-bold text-[#142B5F] dark:text-[#F1F5F9]">
            {isAr ? 'جارٍ تجهيز قاعة المحاضرات…' : 'Loading your learning room…'}
          </p>
        </div>
      </div>
    );
  }

  if (authRequired) {
    return (
      <main
        dir={dir}
        className="mn-course-learner min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] grid place-items-center px-4 py-12 font-['Cairo',sans-serif]"
      >
        <div className={`${SECTION_CARD_CLASS} max-w-md text-center py-8 px-6`}>
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#142B5F] text-[#DFC276] flex items-center justify-center mb-4 shadow-md">
            <LockKeyhole className="h-7 w-7" />
          </div>
          <h1 className="text-base md:text-lg font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
            {isAr ? 'سجّل الدخول لمتابعة التعلم' : 'Sign in to continue learning'}
          </h1>
          <p className="mt-2 text-xs md:text-sm font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
            {isAr
              ? 'سيتم حفظ تقدمك ونتائج اختباراتك وإصدار شهادتك الرسمية باسمك في حساب الطالب.'
              : 'Your progress, exam scores, and official certificate will be linked to your student account.'}
          </p>
          <Link
            to={loginPath}
            onClick={() => preservePostLoginReturn(returnPath)}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-6 py-2.5 text-xs md:text-sm font-extrabold text-white shadow-sm hover:opacity-95"
          >
            {isAr ? 'تسجيل الدخول' : 'Sign in'}
          </Link>
        </div>
      </main>
    );
  }

  if (!workspace) {
    return (
      <main
        dir={dir}
        className="mn-course-learner min-h-screen bg-[#F6F8FA] dark:bg-[#09152F] grid place-items-center px-4 py-12 font-['Cairo',sans-serif]"
      >
        <div className={`${SECTION_CARD_CLASS} max-w-md text-center py-8 px-6`}>
          <div className="mx-auto w-14 h-14 rounded-2xl bg-gradient-to-br from-[#142B5F] to-[#0E7C86] text-[#DFC276] flex items-center justify-center mb-4 shadow-md">
            <GraduationCap className="h-7 w-7" />
          </div>
          <h1 className="text-base md:text-lg font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
            {enrollmentRequired
              ? isAr
                ? 'ابدأ هذه الدورة على منصة منارتك'
                : 'Start this course on MANARATAK'
              : isAr
                ? 'تعذر فتح قاعة التعلم'
                : 'Learning room unavailable'}
          </h1>
          <p className="mt-2 text-xs md:text-sm font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
            {isAr
              ? 'سجّل الآن لمتابعة المحاضرات، اجتياز الاختبارات بنسبة 80%+، واستخراج شهادتك الرسمية الموثّقة برمز QR.'
              : 'Enroll now to study lectures, pass quizzes at 80%+, and earn your official QR-verified certificate.'}
          </p>
          {error && (
            <p role="alert" className="mt-3 rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs font-bold text-rose-700">
              {error}
            </p>
          )}
          <button
            disabled={busy}
            onClick={() => (enrollmentRequired ? void enroll() : void load())}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-6 py-2.5 text-xs md:text-sm font-extrabold text-white shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
          >
            <PlayCircle className="w-4 h-4 text-[#DFC276]" />
            <span>
              {busy
                ? isAr
                  ? 'جارٍ التسجيل…'
                  : 'Enrolling…'
                : enrollmentRequired
                  ? isAr
                    ? 'التسجيل والبدء في الدورة'
                    : 'Enroll & Start Course'
                  : isAr
                    ? 'إعادة المحاولة'
                    : 'Retry'}
            </span>
          </button>
        </div>
      </main>
    );
  }

  const progress = workspace.progress.enrollment.progressPercentage;
  const completedLessonsCount = orderedLessons.filter((l) => currentProgress(workspace, l.id) >= 100).length;
  const activeQuizzes = workspace.curriculum.quizzes;
  const quizSummary = activeQuizzes.map((quiz) => {
    const attempts = workspace.progress.quizAttempts.filter((a) => a.quizId === quiz.id);
    const passed = attempts.some((a) => a.passed === true);
    const bestScore = attempts.reduce<number | null>(
      (best, a) => (typeof a.score === 'number' && (best === null || a.score > best) ? a.score : best),
      null,
    );
    return { quiz, passed, bestScore, attempts };
  });
  const passedQuizzesCount = quizSummary.filter((q) => q.passed).length;
  const scoredQuizzes = quizSummary.filter((q) => q.bestScore !== null);
  const averageQuizScore =
    activeQuizzes.length > 0 && scoredQuizzes.length === activeQuizzes.length
      ? Math.round(
          (scoredQuizzes.reduce((sum, q) => sum + (q.bestScore ?? 0), 0) / activeQuizzes.length) *
            10,
        ) / 10
      : null;
  const allQuizzesPassed = activeQuizzes.length === 0 || passedQuizzesCount === activeQuizzes.length;
  const meets80Threshold = averageQuizScore === null || averageQuizScore >= 80;

  const currentLesson =
    orderedLessons.find((l) => l.id === openedLesson) ?? orderedLessons[0] ?? null;
  const currentLessonIndex = currentLesson
    ? orderedLessons.findIndex((l) => l.id === currentLesson.id)
    : -1;
  const prevLesson = currentLessonIndex > 0 ? orderedLessons[currentLessonIndex - 1] : null;
  const nextLesson =
    currentLessonIndex >= 0 && currentLessonIndex < orderedLessons.length - 1
      ? orderedLessons[currentLessonIndex + 1]
      : null;

  const focusedQuiz = selectedQuizPanelId
    ? activeQuizzes.find((q) => q.id === selectedQuizPanelId) ?? null
    : null;

  const lessonRelatedQuizzes = currentLesson
    ? activeQuizzes.filter((q) => q.lessonId === currentLesson.id)
    : [];

  const formatCompletionError = (raw: string): string => {
    if (raw.startsWith('COURSE_CERTIFICATE_SCORE_BELOW_THRESHOLD:')) {
      const [, actual = '', required = '80'] = raw.split(':');
      return isAr
        ? `متوسط درجاتك في الاختبارات (${actual}%) أقل من الدرجة المطلوبة لاستحقاق الشهادة (${required}%). أعد المحاولة لرفع درجتك.`
        : `Your exam average (${actual}%) is below the required certificate passing score (${required}%). Please retake the quiz to raise your score.`;
    }
    if (raw.startsWith('COURSE_ASSESSMENT_NOT_PASSED:')) {
      return isAr
        ? 'يجب اجتياز جميع اختبارات الدورة المطلوبة بنسبة النجاح المحددة قبل إنهاء الدورة واستخراج الشهادة.'
        : 'You must pass all required course assessments before completing the course and earning your certificate.';
    }
    if (raw === 'Course progress must reach 100% before completion') {
      return isAr
        ? 'يجب إكمال 100% من دروس الدورة قبل إنهاء الدورة واستخراج الشهادة.'
        : 'You must complete 100% of course lessons before finishing and requesting your certificate.';
    }
    return raw;
  };

  const renderQuizCard = (quiz: (typeof activeQuizzes)[number]) => {
    const summary = quizSummary.find((q) => q.quiz.id === quiz.id);
    const quizAttempts = summary?.attempts ?? [];
    const passed = summary?.passed ?? false;
    const isTaking = activeQuizId === quiz.id;

    return (
      <article
        key={quiz.id}
        data-course-quiz-id={quiz.id}
        className="rounded-2xl border border-[#DFC276]/60 bg-[#FDFBF5] dark:bg-[#142B5F]/45 p-4 md:p-5 space-y-3"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-2.5 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0">
              <Award className="w-4.5 h-4.5" />
            </span>
            <div className="min-w-0">
              <h3 className="text-[13px] sm:text-[14px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                {quiz.title}
              </h3>
              {quiz.instructions && (
                <p className="mt-0.5 text-[11px] sm:text-[12px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                  {quiz.instructions}
                </p>
              )}
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px]">
                {quiz.passingScore != null && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white dark:bg-[#0B1529]/70 border border-[#0E7C86]/25 font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                    <ShieldCheck className="w-3 h-3" />
                    <span>
                      {isAr
                        ? `درجة النجاح: ${quiz.passingScore}%`
                        : `Passing score: ${quiz.passingScore}%`}
                    </span>
                  </span>
                )}
                {passed && summary?.bestScore != null && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#0E7C86] text-white font-bold">
                    <CheckCircle2 className="w-3 h-3" />
                    <span>
                      {isAr ? `ناجح (${summary.bestScore}%)` : `Passed (${summary.bestScore}%)`}
                    </span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>

        {quizAttempts.length > 0 && (
          <div className="space-y-1.5">
            {quizAttempts.map((attempt) => (
              <p
                key={attempt.id}
                role="status"
                className={`rounded-xl px-3 py-2 text-[11px] sm:text-[12px] font-bold border ${
                  attempt.passed
                    ? 'bg-[#DDEFF2]/50 dark:bg-[#0E7C86]/20 border-[#0E7C86]/25 text-[#142B5F] dark:text-[#EDF5F5]'
                    : 'bg-white dark:bg-[#0B1529]/70 border-[#142B5F]/10 text-[#5C707C] dark:text-[#9BB4C7]'
                }`}
              >
                {isAr ? `المحاولة ${attempt.attemptNumber}: ` : `Attempt ${attempt.attemptNumber}: `}
                {attempt.status === 'SUBMITTED'
                  ? isAr
                    ? 'بانتظار التصحيح اليدوي'
                    : 'Pending manual grading'
                  : attempt.score != null
                    ? `${attempt.score}% — ${attempt.passed ? (isAr ? 'ناجح' : 'Passed') : isAr ? 'لم يجتز' : 'Not passed'}`
                    : isAr
                      ? 'قيد الحل'
                      : 'In progress'}
                {attempt.metadata?.assessmentGrade?.feedback && (
                  <span className="block mt-1 font-medium text-[#0E7C86]">
                    {isAr ? 'ملاحظات المصحّح: ' : 'Reviewer feedback: '}
                    {attempt.metadata.assessmentGrade.feedback}
                  </span>
                )}
              </p>
            ))}
          </div>
        )}

        {!isTaking ? (
          <button
            type="button"
            disabled={busy}
            onClick={() => void startQuiz(quiz.id)}
            className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-4 py-2 text-[11.5px] sm:text-[12.5px] font-extrabold text-white shadow-xs hover:opacity-95 disabled:opacity-50 cursor-pointer"
          >
            <PlayCircle className="w-4 h-4 text-[#DFC276]" />
            <span>
              {quiz.assessmentType === 'ASSIGNMENT'
                ? isAr
                  ? 'بدء الواجب'
                  : 'Start Assignment'
                : quizAttempts.length > 0
                  ? isAr
                    ? 'إعادة المحاولة في الاختبار'
                    : 'Retake Quiz'
                  : isAr
                    ? 'بدء الاختبار الآن'
                    : 'Start Quiz Now'}
            </span>
          </button>
        ) : (
          <form onSubmit={submitQuiz} className="space-y-3.5 pt-2 border-t border-[#DFC276]/40">
            {(questionsByQuiz.get(quiz.id) ?? []).map((question, qIndex) => {
              const choices =
                question.questionType === 'TRUE_FALSE'
                  ? [true, false]
                  : Array.isArray(question.choices)
                    ? question.choices
                    : [];
              return (
                <fieldset
                  key={question.id}
                  className="rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 p-3.5 space-y-2"
                >
                  <legend className="text-[12px] sm:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] px-1">
                    {qIndex + 1}. {question.prompt}
                  </legend>
                  {choices.length ? (
                    <div className="space-y-1.5 pt-1">
                      {choices.map((choice, index) => {
                        const isSelected = answers[question.id] === choice;
                        const labelText = String(
                          typeof choice === 'object' && choice && 'label' in choice
                            ? (choice as { label: unknown }).label
                            : typeof choice === 'boolean'
                              ? choice
                                ? isAr
                                  ? 'صح'
                                  : 'True'
                                : isAr
                                  ? 'خطأ'
                                  : 'False'
                              : choice,
                        );
                        return (
                          <label
                            key={index}
                            className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-[11.5px] sm:text-[12.5px] font-bold cursor-pointer transition-colors ${
                              isSelected
                                ? 'bg-[#DDEFF2]/55 dark:bg-[#0E7C86]/25 border-[#0E7C86] text-[#142B5F] dark:text-white'
                                : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 border-[#142B5F]/10 text-[#203442] dark:text-[#E2ECF4] hover:border-[#0E7C86]/45'
                            }`}
                          >
                            <input
                              type="radio"
                              name={question.id}
                              required
                              checked={isSelected}
                              onChange={() =>
                                setAnswers((value) => ({ ...value, [question.id]: choice }))
                              }
                              className="accent-[#0E7C86]"
                            />
                            <span>{labelText}</span>
                          </label>
                        );
                      })}
                    </div>
                  ) : (
                    <textarea
                      aria-label={question.prompt}
                      maxLength={10000}
                      className="mt-2 w-full rounded-xl border border-[#142B5F]/15 bg-[#F6F8FA] dark:bg-[#0B1529]/80 p-3 text-xs font-medium outline-none focus:border-[#0E7C86]"
                      required
                      onChange={(event) =>
                        setAnswers((value) => ({
                          ...value,
                          [question.id]: event.target.value,
                        }))
                      }
                    />
                  )}
                </fieldset>
              );
            })}
            <button
              disabled={busy}
              type="submit"
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-5 py-2.5 text-xs sm:text-sm font-extrabold text-white shadow-sm hover:opacity-95 disabled:opacity-60 cursor-pointer"
            >
              <CheckCircle2 className="w-4 h-4 text-[#DFC276]" />
              <span>{isAr ? 'إرسال الإجابات وتصحيح الاختبار' : 'Submit Answers'}</span>
            </button>
          </form>
        )}
      </article>
    );
  };

  return (
    <div
      dir={dir}
      className="mn-course-learner min-h-screen w-full bg-[#F6F8FA] dark:bg-[#09152F] pb-14 font-['Cairo',sans-serif]"
    >
      <div className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto">
        {/* 1. SIGNATURE MANARATAK CURVED LEARNING STUDIO HERO */}
        <div className="relative w-full overflow-hidden">
          <div className="absolute top-2.5 left-2.5 md:top-3.5 md:left-4 z-30">
            <Link
              to={`/${locale}/student?tab=LEARNING`}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white/14 hover:bg-white/22 backdrop-blur-md border border-white/25 px-2.5 py-1.5 md:px-3.5 md:py-2 text-[10.5px] sm:text-[11.5px] md:text-xs font-bold text-white transition-all"
            >
              <ArrowRight className={`h-3.5 w-3.5 text-[#DFC276] ${dir === 'ltr' ? 'rotate-180' : ''}`} />
              <span>{isAr ? 'دوراتي' : 'My Courses'}</span>
            </Link>
          </div>

          <div className="relative w-full h-[132px] sm:h-[144px] md:h-[164px]">
            <svg
              viewBox="0 0 500 124"
              preserveAspectRatio="none"
              className="w-full h-full absolute inset-0 block"
            >
              <defs>
                <linearGradient id="courseStudioHeroGrad" x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#142B5F" />
                  <stop offset="52%" stopColor="#153B75" />
                  <stop offset="100%" stopColor="#0E7C86" />
                </linearGradient>
              </defs>
              <path d="M 0,0 L 500,0 L 500,100 Q 250,120 0,100 Z" fill="url(#courseStudioHeroGrad)" />
              <g opacity="0.18">
                <path d="M -50,30 Q 120,-10 260,35 T 550,20" stroke="#DFC276" strokeWidth="1.25" fill="none" />
                <path d="M -30,66 Q 150,26 320,60 T 560,40" stroke="#DFC276" strokeWidth="0.9" fill="none" />
              </g>
              <path
                d="M 0,100 Q 250,120 500,100"
                fill="none"
                stroke="#DFC276"
                strokeOpacity="0.68"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>

            <div className="absolute inset-0 flex items-center gap-3 md:gap-4 px-4 sm:px-6 md:px-8 pt-1 pb-5 z-10">
              <div className="w-11 h-11 md:w-14 md:h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-[#DFC276]/45 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.18)] shrink-0">
                <BookOpen className="w-6 h-6 md:w-7 md:h-7 text-[#DFC276]" strokeWidth={1.85} />
              </div>

              <div className="flex flex-col text-start min-w-0 flex-1 pe-16 sm:pe-20">
                <span className="text-[9.5px] sm:text-[10.5px] md:text-[11px] font-bold text-[#DFC276]">
                  {isAr ? 'قاعة المحاضرات والتعلم — منصة منارتك' : 'MANARATAK Learning Studio'}
                </span>
                <h1 className="text-[14px] sm:text-[16px] md:text-xl font-extrabold text-white leading-snug line-clamp-2 mt-0.5">
                  {workspace.course?.displayName ?? (isAr ? 'دورة منارتك' : 'Manaratak Course')}
                </h1>
                <div className="mt-2 flex items-center gap-2.5 max-w-md">
                  <div className="flex-1 h-2 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#DFC276] to-[#38C6D4] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>
                  <span className="text-[11px] font-extrabold text-white tabular-nums shrink-0">
                    {progress}%
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 2. PROGRESS & CERTIFICATE ELIGIBILITY STRIP */}
        <div className="px-2 sm:px-3 md:px-5 -mt-2 sm:-mt-2.5 md:mt-2 relative z-20 space-y-3.5 md:space-y-4">
          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-3">
            <div className="bg-white dark:bg-[#10264A] rounded-2xl p-2.5 sm:p-3 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex items-center justify-between gap-2 shadow-2xs">
              <div className="min-w-0">
                <span className="block text-[9.5px] sm:text-[10.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                  {isAr ? 'تقدم المحاضرات' : 'Lectures Progress'}
                </span>
                <strong className="text-[12px] sm:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                  {completedLessonsCount}/{orderedLessons.length} ({progress}%)
                </strong>
              </div>
              <CheckCircle2
                className={`w-5 h-5 shrink-0 ${progress >= 100 ? 'text-[#0E7C86]' : 'text-[#142B5F]/25'}`}
              />
            </div>

            <div className="bg-white dark:bg-[#10264A] rounded-2xl p-2.5 sm:p-3 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex items-center justify-between gap-2 shadow-2xs">
              <div className="min-w-0">
                <span className="block text-[9.5px] sm:text-[10.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                  {isAr ? 'الاختبارات (≥ 80%)' : 'Exams (≥ 80%)'}
                </span>
                <strong className="text-[12px] sm:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                  {activeQuizzes.length
                    ? `${passedQuizzesCount}/${activeQuizzes.length}${averageQuizScore !== null ? ` · ${averageQuizScore}%` : ''}`
                    : isAr
                      ? 'لا توجد اختبارات'
                      : 'No exams'}
                </strong>
              </div>
              <ShieldCheck
                className={`w-5 h-5 shrink-0 ${allQuizzesPassed && meets80Threshold ? 'text-[#0E7C86]' : 'text-[#DFC276]'}`}
              />
            </div>

            <div className="col-span-2 md:col-span-1 bg-white dark:bg-[#10264A] rounded-2xl p-2.5 sm:p-3 border border-[#DFC276]/55 flex items-center justify-between gap-2 shadow-2xs">
              <div className="min-w-0">
                <span className="block text-[9.5px] sm:text-[10.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                  {isAr ? 'حالة الشهادة الرسمية' : 'Certificate Status'}
                </span>
                <strong className="text-[12px] sm:text-[13px] font-extrabold text-[#0E7C86] dark:text-[#38C6D4]">
                  {workspace.progress.completion
                    ? isAr
                      ? 'مؤهل — راجع الشهادة بالأسفل'
                      : 'Completed — See below'
                    : progress >= 100 && allQuizzesPassed && meets80Threshold
                      ? isAr
                        ? 'جاهز لاستخراج الشهادة!'
                        : 'Ready to claim!'
                      : isAr
                        ? 'أكمل الدروس والاختبارات'
                        : 'Complete lessons & exams'}
                </strong>
              </div>
              <Award className="w-5 h-5 shrink-0 text-[#C99E3D]" />
            </div>
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-200 dark:border-rose-500/35 bg-rose-50/90 dark:bg-rose-950/40 p-3.5 text-[11.5px] sm:text-[12.5px] font-bold text-rose-800 dark:text-rose-200"
            >
              {formatCompletionError(error)}
            </p>
          )}

          {/* 3. MOBILE CURRICULUM TOGGLE */}
          <button
            type="button"
            onClick={() => setMobileSyllabusOpen((prev) => !prev)}
            className="lg:hidden w-full flex items-center justify-between rounded-2xl bg-white dark:bg-[#10264A] border border-[#142B5F]/15 dark:border-[#7EAEE5]/24 px-4 py-3 text-[12px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] shadow-2xs cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <Layers className="w-4 h-4 text-[#0E7C86]" />
              <span>{isAr ? 'فهرس الوحدات والمحاضرات والاختبارات' : 'Course Syllabus & Exams'}</span>
            </span>
            {mobileSyllabusOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          {/* 4. MAIN 2-COLUMN STUDIO GRID */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* CURRICULUM SIDEBAR */}
            <aside
              className={`lg:col-span-4 space-y-3 lg:sticky lg:top-4 ${
                mobileSyllabusOpen ? 'block' : 'hidden lg:block'
              }`}
            >
              <div className={SECTION_CARD_CLASS}>
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/32 dark:via-[#DFC276]/35 to-transparent"
                />
                <h2 className="text-[13px] md:text-[14px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-2 mb-3">
                  <span className="w-6.5 h-6.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0">
                    <Layers className="w-3.5 h-3.5" />
                  </span>
                  <span>{isAr ? 'محتوى الدورة والاختبارات' : 'Curriculum & Assessments'}</span>
                </h2>

                <div className="space-y-3 max-h-[68vh] overflow-y-auto pe-0.5">
                  {orderedModules.map((module, mIndex) => {
                    const modLessons = workspace.curriculum.lessons
                      .filter((l) => l.moduleId === module.id)
                      .sort((a, b) => a.position - b.position);
                    const modQuizzes = workspace.curriculum.quizzes
                      .filter((q) =>
                        module.id === '__course_assessments' ? !q.moduleId : q.moduleId === module.id,
                      )
                      .sort((a, b) => a.position - b.position);

                    return (
                      <div
                        key={module.id}
                        className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/20 bg-[#F6F8FA] dark:bg-[#0B1529]/60 p-2.5 space-y-1.5"
                      >
                        <div className="flex items-center gap-2 px-1 pb-1 border-b border-[#142B5F]/8 dark:border-[#7EAEE5]/18">
                          <span className="w-5 h-5 rounded-md bg-[#0E7C86] text-white text-[10px] font-extrabold flex items-center justify-center shrink-0">
                            {module.id === '__course_assessments' ? '★' : mIndex + 1}
                          </span>
                          <h3 className="text-[11.5px] sm:text-[12px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                            {module.title}
                          </h3>
                        </div>

                        {modLessons.map((lesson) => {
                          const done = currentProgress(workspace, lesson.id) >= 100;
                          const active = !focusedQuiz && currentLesson?.id === lesson.id;
                          return (
                            <button
                              key={lesson.id}
                              type="button"
                              aria-pressed={active}
                              onClick={() => void openLesson(lesson.id)}
                              className={`w-full text-start flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[11px] sm:text-[11.5px] font-bold transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#142B5F] text-white shadow-xs'
                                  : 'bg-white dark:bg-[#10264A] hover:bg-[#DDEFF2]/45 text-[#142B5F] dark:text-[#E2ECF4] border border-[#142B5F]/8'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                {lesson.locked ? (
                                  <LockKeyhole className="w-3.5 h-3.5 shrink-0 opacity-60" />
                                ) : done ? (
                                  <CheckCircle2
                                    className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#DFC276]' : 'text-[#0E7C86]'}`}
                                  />
                                ) : (
                                  <PlayCircle
                                    className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#DFC276]' : 'text-[#0E7C86]'}`}
                                  />
                                )}
                                <span className="truncate">{lesson.title}</span>
                              </span>
                              {lesson.estimatedDurationMinutes && (
                                <span className={`text-[9.5px] shrink-0 ${active ? 'text-[#DDEFF2]' : 'text-[#5C707C]'}`}>
                                  {lesson.estimatedDurationMinutes} {isAr ? 'د' : 'm'}
                                </span>
                              )}
                            </button>
                          );
                        })}

                        {modQuizzes.map((quiz) => {
                          const qSum = quizSummary.find((s) => s.quiz.id === quiz.id);
                          const active = focusedQuiz?.id === quiz.id;
                          return (
                            <button
                              key={quiz.id}
                              type="button"
                              onClick={() => {
                                setSelectedQuizPanelId(quiz.id);
                                setMobileSyllabusOpen(false);
                              }}
                              className={`w-full text-start flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-[11px] sm:text-[11.5px] font-bold transition-all cursor-pointer ${
                                active
                                  ? 'bg-[#0E7C86] text-white shadow-xs'
                                  : 'bg-[#FDFBF5] dark:bg-[#142B5F]/50 hover:bg-[#F5EBD0]/50 text-[#142B5F] dark:text-[#DFC276] border border-[#DFC276]/55'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <Award className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-[#DFC276]' : 'text-[#C99E3D]'}`} />
                                <span className="truncate">{quiz.title}</span>
                              </span>
                              {qSum?.passed ? (
                                <span className="text-[9.5px] font-extrabold shrink-0">
                                  {qSum.bestScore != null ? `${qSum.bestScore}% ✓` : '✓'}
                                </span>
                              ) : (
                                <span className="text-[9.5px] opacity-80 shrink-0">
                                  {quiz.passingScore ?? 80}%
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}
                </div>
              </div>
            </aside>

            {/* FOCUSED LECTURE / EXAM STAGE */}
            <main className="lg:col-span-8 space-y-4">
              {focusedQuiz ? (
                <section className={SECTION_CARD_CLASS}>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#142B5F] via-[#DFC276] to-[#0E7C86]"
                  />
                  <div className="mb-3 flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold text-[#0E7C86]">
                      {isAr ? 'قاعة الاختبار والتقييم' : 'Assessment Room'}
                    </span>
                    {currentLesson && (
                      <button
                        type="button"
                        onClick={() => setSelectedQuizPanelId(null)}
                        className="text-[11px] font-bold text-[#142B5F] dark:text-[#DFC276] underline cursor-pointer"
                      >
                        {isAr ? 'العودة إلى المحاضرة' : 'Back to lecture'}
                      </button>
                    )}
                  </div>
                  {renderQuizCard(focusedQuiz)}
                </section>
              ) : currentLesson ? (
                <article
                  id={`lecture-${currentLesson.id}`}
                  data-lesson-id={currentLesson.id}
                  className={SECTION_CARD_CLASS}
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#142B5F] via-[#DFC276] to-[#0E7C86]"
                  />

                  {/* Lecture Header */}
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/20">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2 text-[10px] sm:text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                        <span>
                          {isAr
                            ? `المحاضرة ${currentLessonIndex + 1} من ${orderedLessons.length}`
                            : `Lecture ${currentLessonIndex + 1} of ${orderedLessons.length}`}
                        </span>
                        {currentLesson.estimatedDurationMinutes && (
                          <span className="inline-flex items-center gap-1 text-[#5C707C] dark:text-[#9BB4C7]">
                            <Clock className="w-3 h-3" />
                            <span>
                              {currentLesson.estimatedDurationMinutes} {isAr ? 'دقيقة' : 'min'}
                            </span>
                          </span>
                        )}
                      </div>
                      <h2 className="mt-1 text-[14.5px] sm:text-[16px] md:text-[18px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                        {currentLesson.title}
                      </h2>
                      {currentLesson.summary && (
                        <p className="mt-1 text-[11.5px] sm:text-[12.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                          {currentLesson.summary}
                        </p>
                      )}
                    </div>

                    {currentProgress(workspace, currentLesson.id) >= 100 && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DDEFF2]/70 dark:bg-[#0E7C86]/25 border border-[#0E7C86]/30 px-3 py-1 text-[11px] font-extrabold text-[#0E7C86] dark:text-[#38C6D4] shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>{isAr ? 'مكتملة' : 'Completed'}</span>
                      </span>
                    )}
                  </div>

                  {/* Locked vs Unlocked Content */}
                  {currentLesson.locked ? (
                    <div className="my-5 rounded-2xl border border-[#DFC276]/55 bg-[#FDFBF5] dark:bg-[#142B5F]/40 p-5 text-center space-y-2">
                      <LockKeyhole className="mx-auto w-7 h-7 text-[#142B5F] dark:text-[#DFC276]" />
                      <p className="text-[12px] sm:text-[13px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                        {currentLesson.lockReason === 'SCHEDULED'
                          ? (isAr ? 'تتاح هذه المحاضرة في ' : 'Available at ') +
                            (currentLesson.availableAt
                              ? new Date(currentLesson.availableAt).toLocaleString(isAr ? 'ar' : 'en')
                              : '')
                          : isAr
                            ? 'أكمل المحاضرة السابقة لفتح هذه المحاضرة.'
                            : 'Complete the previous lecture to unlock this lecture.'}
                      </p>
                    </div>
                  ) : (
                    <>
                      {currentLesson.contentText && (
                        <div className="mt-4 relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 ps-4 pe-3.5 py-3.5">
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute top-2.5 start-0 bottom-2.5 w-[3px] rounded-e-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86]"
                          />
                          <div className="whitespace-pre-wrap text-[11.5px] sm:text-[12.5px] md:text-[14px] font-medium text-[#203442] dark:text-[#E2ECF4] leading-[1.95]">
                            {currentLesson.contentText}
                          </div>
                        </div>
                      )}

                      <CourseLessonBlocks
                        blocks={(workspace.curriculum.contentBlocks ?? []).filter(
                          (block) => block.lessonId === currentLesson.id,
                        )}
                        busy={busy}
                        onAsset={(reference, title, subtitle) =>
                          void openLessonAsset(currentLesson.id, reference, title, subtitle)
                        }
                        onQuiz={(quizId) => void startQuiz(quizId)}
                        media={(block) =>
                          media && media.referenceId === block.assetReferenceId ? (
                            <CourseMediaPlayer
                              media={media}
                              alt={String(block.payload.alt ?? media.title)}
                              onError={() =>
                                setError(
                                  isAr
                                    ? 'تعذر تشغيل الملف؛ أعد فتحه للحصول على إذن جديد.'
                                    : 'Playback failed; reopen the file to obtain a fresh grant.',
                                )
                              }
                            />
                          ) : null
                        }
                      />

                      {/* Attached Lecture Files (Handouts / Slides / Worksheets) */}
                      {workspace.curriculum.assets.some(
                        (asset) =>
                          asset.lessonId === currentLesson.id &&
                          !(workspace.curriculum.contentBlocks ?? []).some(
                            (block) => block.assetReferenceId === asset.id,
                          ),
                      ) && (
                        <div className="mt-4 pt-3.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/20 space-y-2">
                          <h3 className="text-[11.5px] sm:text-[12.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-1.5">
                            <FileText className="w-3.5 h-3.5 text-[#0E7C86]" />
                            <span>{isAr ? 'مرفقات ومواد المحاضرة' : 'Lecture Attachments & Resources'}</span>
                          </h3>
                          <div className="flex flex-wrap gap-2">
                            {workspace.curriculum.assets
                              .filter(
                                (asset) =>
                                  asset.lessonId === currentLesson.id &&
                                  !(workspace.curriculum.contentBlocks ?? []).some(
                                    (block) => block.assetReferenceId === asset.id,
                                  ),
                              )
                              .map((asset) => (
                                <button
                                  key={asset.id}
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    void openLessonAsset(
                                      currentLesson.id,
                                      asset.id,
                                      asset.title || currentLesson.title,
                                    )
                                  }
                                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-[#DDEFF2]/45 px-3 py-2 text-[11px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#E2ECF4] cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5 text-[#0E7C86]" />
                                  <span>{asset.title || asset.assetType}</span>
                                </button>
                              ))}
                          </div>
                        </div>
                      )}

                      {media &&
                        !(workspace.curriculum.contentBlocks ?? []).some(
                          (block) => block.assetReferenceId === media.referenceId,
                        ) && (
                          <div className="mt-4 rounded-2xl border border-[#142B5F]/15 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3.5 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <h3 className="text-xs font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                                {media.title}
                              </h3>
                              <button
                                type="button"
                                onClick={() => setMedia(null)}
                                className="text-xs font-bold text-[#0E7C86] underline cursor-pointer"
                              >
                                {isAr ? 'إغلاق المشغّل' : 'Close player'}
                              </button>
                            </div>
                            <CourseMediaPlayer
                              media={media}
                              onError={() =>
                                setError(
                                  isAr
                                    ? 'تعذر تشغيل الملف؛ أعد فتحه للحصول على إذن جديد.'
                                    : 'Playback failed; reopen the file to obtain a fresh grant.',
                                )
                              }
                            />
                          </div>
                        )}

                      {/* Lesson-scoped quizzes */}
                      {lessonRelatedQuizzes.length > 0 && (
                        <div className="mt-5 space-y-3">
                          {lessonRelatedQuizzes.map((quiz) => renderQuizCard(quiz))}
                        </div>
                      )}

                      {/* Lecture Footer Navigation & Mark Complete */}
                      <div className="mt-5 pt-4 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20 flex flex-wrap items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2">
                          {prevLesson && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void openLesson(prevLesson.id)}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#142B5F]/15 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11px] sm:text-xs font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86]/50 cursor-pointer"
                            >
                              {isAr ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
                              <span>{isAr ? 'المحاضرة السابقة' : 'Previous'}</span>
                            </button>
                          )}
                          {nextLesson && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => void openLesson(nextLesson.id)}
                              className="inline-flex items-center gap-1 rounded-xl border border-[#142B5F]/15 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11px] sm:text-xs font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86]/50 cursor-pointer"
                            >
                              <span>{isAr ? 'المحاضرة التالية' : 'Next'}</span>
                              {isAr ? <ChevronLeft className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                            </button>
                          )}
                        </div>

                        {currentProgress(workspace, currentLesson.id) < 100 && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void completeLesson(currentLesson.id)}
                            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-4 py-2 text-[11.5px] sm:text-xs font-extrabold text-white shadow-xs hover:opacity-95 disabled:opacity-60 cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4 text-[#DFC276]" />
                            <span>{isAr ? 'تحديد المحاضرة كمكتملة' : 'Mark Lecture Complete'}</span>
                          </button>
                        )}
                      </div>
                    </>
                  )}
                </article>
              ) : null}

              {/* Course-level & Module-level Quizzes Quick Bar */}
              {!focusedQuiz && activeQuizzes.some((q) => !q.lessonId) && (
                <section className={SECTION_CARD_CLASS}>
                  <h2 className="text-[13px] md:text-[14.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-2 mb-3">
                    <span className="w-6.5 h-6.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0">
                      <Award className="w-3.5 h-3.5" />
                    </span>
                    <span>{isAr ? 'اختبارات الوحدات والتقييم النهائي' : 'Module & Final Exams'}</span>
                  </h2>
                  <div className="space-y-3">
                    {activeQuizzes
                      .filter((q) => !q.lessonId)
                      .map((quiz) => renderQuizCard(quiz))}
                  </div>
                </section>
              )}

              {/* Completion & Official Certificate Section */}
              {workspace.progress.completion && (
                <CourseCompletionCertificate
                  key={courseId}
                  courseId={courseId}
                  locale={locale}
                  courseDisplayName={workspace.course?.displayName}
                />
              )}

              <section className={`${SECTION_CARD_CLASS} text-center space-y-2.5`}>
                <button
                  type="button"
                  disabled={
                    busy ||
                    progress < 100 ||
                    !allQuizzesPassed ||
                    !meets80Threshold ||
                    !!workspace.progress.completion
                  }
                  onClick={() => void completeCourse()}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-6 py-3 text-[12px] sm:text-[13.5px] font-extrabold text-white shadow-sm hover:opacity-95 disabled:opacity-50 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Award className="w-4.5 h-4.5 text-[#DFC276]" />
                  <span>
                    {workspace.progress.completion
                      ? isAr
                        ? 'تم إكمال الدورة وإصدار استحقاق الشهادة'
                        : 'Course Completed & Certificate Requested'
                      : isAr
                        ? 'إنهاء الدورة واستخراج الشهادة الرسمية'
                        : 'Complete Course & Issue Official Certificate'}
                  </span>
                </button>
                {!workspace.progress.completion &&
                  (progress < 100 || !allQuizzesPassed || !meets80Threshold) && (
                    <p className="text-[11px] sm:text-[12px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
                      {isAr
                        ? 'لاستخراج الشهادة الرسمية: أكمل 100% من المحاضرات واجتز الاختبارات بمعدل 80% فأكثر.'
                        : 'To earn your official certificate: complete 100% of lectures and pass exams with 80%+.'}
                    </p>
                  )}
              </section>
            </main>
          </div>
        </div>
      </div>
    </div>
  );
}
