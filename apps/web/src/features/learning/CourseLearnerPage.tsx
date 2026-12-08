import '../public-template/template.css';
import React, { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { resolveBilingualStudentName } from '@manaratak/shared';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  Clock,
  FileText,
  GraduationCap,
  Languages,
  Layers,
  Loader2,
  Lock,
  Play,
  PlayCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  ApiClient,
  type CourseLearnerWorkspaceDto,
  type StudentCourseQuizAttemptDto,
} from '../../api/client';
import { preservePostLoginReturn } from '../students/postLoginIntent';
import { Header } from '../public-template/components/Header';
import { BottomNavBar } from '../public-template/components/BottomNavBar';
import { NavigationDrawer } from '../public-template/components/NavigationDrawer';
import { readStored, writeStored } from '../public-template/storage';
import type { UserProfile } from '../public-template/types';
import { CourseCompletionCertificate } from './CourseCompletionCertificate';
import { CourseLessonBlocks } from './CourseLessonBlocks';
import { CourseMediaPlayer, type LearningMedia } from './CourseMediaPlayer';

function currentProgress(workspace: CourseLearnerWorkspaceDto | null, lessonId: string): number {
  return (
    workspace?.progress.lessons.find((row) => row.lessonId === lessonId)?.progressPercentage ?? 0
  );
}

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
function toArabicNum(n: number): string {
  return String(n)
    .split('')
    .map((d) => ARABIC_INDIC[Number(d)] ?? d)
    .join('');
}

export function CourseLearnerPage() {
  const { courseId = '', locale = 'ar' } = useParams<{ courseId: string; locale?: string }>();
  const isAr = locale !== 'en';
  const dir = isAr ? 'rtl' : 'ltr';
  const location = useLocation();
  const routerNavigate = useNavigate();
  const returnPath = `${location.pathname}${location.search}${location.hash}`;

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    const saved = readStored('manaratak_dark_mode');
    if (saved !== null) return saved === 'true';
    return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches;
  });
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [studentProfile, setStudentProfile] = useState<UserProfile | null>(null);

  useEffect(() => {
    writeStored('manaratak_dark_mode', String(isDarkMode));
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
  }, [isDarkMode]);

  const navigatePlatform = useCallback(
    (target: string) => {
      const prefix = `/${locale}`;
      const routeMap: Record<string, string> = {
        home: prefix,
        all: prefix,
        search: `${prefix}/search`,
        favorites: `${prefix}/favorites`,
        channels: `${prefix}/channels`,
        notifications: `${prefix}/notifications`,
        account: `${prefix}/student`,
        chat: `${prefix}/student?tab=messaging`,
        tracker: `${prefix}/tracker`,
        scholarships: `${prefix}/scholarships`,
        courses: `${prefix}/courses`,
        exams: `${prefix}/international-tests`,
        universities: `${prefix}/universities`,
        majors: `${prefix}/majors`,
        countries: `${prefix}/countries`,
        services: `${prefix}/services`,
        articles: `${prefix}/articles`,
        'ai-tools': `${prefix}/tools`,
        tools: `${prefix}/tools`,
        jobs: `${prefix}/careers`,
        careers: `${prefix}/careers`,
      };
      routerNavigate(routeMap[target] ?? prefix);
    },
    [locale, routerNavigate],
  );

  const handleToggleLanguage = useCallback(() => {
    const nextLocale = isAr ? 'en' : 'ar';
    routerNavigate(`/${nextLocale}/student/courses/${encodeURIComponent(courseId)}`);
  }, [isAr, courseId, routerNavigate]);

  const [workspace, setWorkspace] = useState<CourseLearnerWorkspaceDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [completingLessonId, setCompletingLessonId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [notEnrolled, setNotEnrolled] = useState(false);

  // Two-view architecture matching prototype CourseStudyRoomView:
  // 'syllabus' (Overview + Collapsible Module Accordions) | 'lesson' (Dedicated Classroom) | 'quiz' (Dedicated Quiz)
  const [activeView, setActiveView] = useState<'syllabus' | 'lesson' | 'quiz'>('syllabus');
  const [openModuleId, setOpenModuleId] = useState<string | null>(null);
  const [openedLessonId, setOpenedLessonId] = useState<string | null>(null);
  const [selectedQuizId, setSelectedQuizId] = useState<string | null>(null);

  const [activeAttempt, setActiveAttempt] = useState<StudentCourseQuizAttemptDto | null>(null);
  const [answers, setAnswers] = useState<Record<string, unknown>>({});
  const [media, setMedia] = useState<LearningMedia | null>(null);

  // Bilingual student certificate name confirmation state
  const [certNameAr, setCertNameAr] = useState('');
  const [certNameEn, setCertNameEn] = useState('');
  const [nameAutoHint, setNameAutoHint] = useState<{ arAuto: boolean; enAuto: boolean }>({
    arAuto: false,
    enAuto: false,
  });
  const [showNameEditorEarly, setShowNameEditorEarly] = useState(false);

  const workspaceRequest = useRef(0);
  const assetRequest = useRef(0);
  const certificateSectionRef = useRef<HTMLDivElement | null>(null);

  // Load authenticated student's displayName to prefill Arabic + English certificate names and drawer profile
  useEffect(() => {
    let active = true;
    ApiClient.getCurrentStudentIdentity()
      .then((identity) => {
        if (!active || !identity) return;
        const displayName = identity.displayName?.trim() || '';
        if (displayName) {
          setStudentProfile({
            name: displayName,
            email: identity.primaryEmail || '',
            degreeLevel: '',
            targetMajor: '',
            gpa: '',
            englishLevel: '',
            targetCountries: [],
            notificationsEnabled: true,
          });
          const resolved = resolveBilingualStudentName({ primaryName: displayName });
          setCertNameAr((prev) => prev || resolved.ar);
          setCertNameEn((prev) => prev || resolved.en);
          setNameAutoHint({
            arAuto: resolved.arAutoGenerated,
            enAuto: resolved.enAutoGenerated,
          });
        }
      })
      .catch(() => {
        // Ignore if unauthenticated; login prompt will show.
      });
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async (options?: { silent?: boolean }) => {
    const silent = options?.silent === true;
    const request = ++workspaceRequest.current;
    if (!silent) {
      setLoading(true);
      setError(null);
      setAuthRequired(false);
      setNotEnrolled(false);
    }
    try {
      const result = await ApiClient.getStudentCourseWorkspace(courseId);
      if (request !== workspaceRequest.current) return;
      setWorkspace(result);
      // Open first incomplete module by default (or first module)
      setOpenModuleId((prev) => {
        if (prev && result.curriculum.modules.some((m) => m.id === prev)) return prev;
        const sortedModules = [...result.curriculum.modules].sort((a, b) => a.position - b.position);
        const firstIncomplete = sortedModules.find((mod) => {
          const modLessons = result.curriculum.lessons.filter((l) => l.moduleId === mod.id);
          return modLessons.some(
            (l) =>
              (result.progress.lessons.find((p) => p.lessonId === l.id)?.progressPercentage ?? 0) <
              100,
          );
        });
        return firstIncomplete?.id ?? sortedModules[0]?.id ?? null;
      });
      setOpenedLessonId((prev) =>
        prev && result.curriculum.lessons.some((l) => l.id === prev)
          ? prev
          : (result.resumeLessonId ?? result.curriculum.lessons[0]?.id ?? null),
      );
    } catch (cause) {
      if (request !== workspaceRequest.current) return;
      if (silent) return;
      const message = cause instanceof Error ? cause.message : 'LEARNER_WORKSPACE_UNAVAILABLE';
      if (message === 'STUDENT_AUTHENTICATION_REQUIRED') {
        preservePostLoginReturn(returnPath);
        setAuthRequired(true);
      } else if (message === 'COURSE_ENROLLMENT_REQUIRED') {
        setNotEnrolled(true);
      } else {
        setError(message);
      }
      setWorkspace(null);
    } finally {
      if (!silent && request === workspaceRequest.current) setLoading(false);
    }
  }, [courseId, returnPath]);

  useEffect(() => {
    setMedia(null);
    setActiveAttempt(null);
    setActiveView('syllabus');
    setSelectedQuizId(null);
    setAnswers({});
    void load();
    const requestCounter = workspaceRequest;
    return () => {
      ++requestCounter.current;
    };
  }, [load]);

  const sortedModules = useMemo(
    () => [...(workspace?.curriculum.modules ?? [])].sort((a, b) => a.position - b.position),
    [workspace],
  );

  const orderedLessons = useMemo(() => {
    if (!workspace) return [];
    const moduleOrder = new Map(sortedModules.map((m) => [m.id, m.position]));
    return [...workspace.curriculum.lessons].sort(
      (a, b) =>
        (moduleOrder.get(a.moduleId) ?? 0) - (moduleOrder.get(b.moduleId) ?? 0) ||
        a.position - b.position,
    );
  }, [workspace, sortedModules]);

  const lessonsByModule = useMemo(() => {
    const map = new Map<string, typeof orderedLessons>();
    for (const lesson of orderedLessons) {
      const list = map.get(lesson.moduleId) ?? [];
      list.push(lesson);
      map.set(lesson.moduleId, list);
    }
    return map;
  }, [orderedLessons]);

  const questionsByQuiz = useMemo(() => {
    const map = new Map<string, CourseLearnerWorkspaceDto['curriculum']['questions']>();
    for (const question of workspace?.curriculum.questions ?? []) {
      if (!question.quizId) continue;
      const list = map.get(question.quizId) ?? [];
      list.push(question);
      map.set(question.quizId, list);
    }
    for (const list of map.values()) list.sort((a, b) => a.position - b.position);
    return map;
  }, [workspace]);

  const sortedQuizzes = useMemo(
    () => [...(workspace?.curriculum.quizzes ?? [])].sort((a, b) => a.position - b.position),
    [workspace],
  );

  const courseLevelQuizzes = useMemo(
    () => sortedQuizzes.filter((q) => !q.moduleId && !q.lessonId),
    [sortedQuizzes],
  );

  const attemptsByQuiz = useMemo(() => {
    const map = new Map<string, StudentCourseQuizAttemptDto[]>();
    for (const attempt of workspace?.progress.quizAttempts ?? []) {
      const list = map.get(attempt.quizId) ?? [];
      list.push(attempt);
      map.set(attempt.quizId, list);
    }
    return map;
  }, [workspace]);

  const totalLessonsCount = orderedLessons.length;
  const completedLessonsCount = orderedLessons.filter(
    (l) => currentProgress(workspace, l.id) >= 100,
  ).length;
  const totalQuizzesCount = sortedQuizzes.length;
  const passedQuizzesCount = sortedQuizzes.filter((q) =>
    (attemptsByQuiz.get(q.id) ?? []).some((a) => a.passed === true),
  ).length;
  const progressPercentage = workspace?.progress.enrollment.progressPercentage ?? 0;

  const canCompleteCourse =
    Boolean(workspace) &&
    !workspace?.progress.completion &&
    progressPercentage >= 100 &&
    (totalQuizzesCount === 0 || passedQuizzesCount >= totalQuizzesCount);

  const currentLesson = useMemo(
    () => orderedLessons.find((l) => l.id === openedLessonId) ?? orderedLessons[0] ?? null,
    [orderedLessons, openedLessonId],
  );
  const currentLessonIndex = currentLesson
    ? orderedLessons.findIndex((l) => l.id === currentLesson.id)
    : -1;
  const nextLesson =
    currentLessonIndex >= 0 && currentLessonIndex < orderedLessons.length - 1
      ? orderedLessons[currentLessonIndex + 1]
      : null;

  const currentModule = useMemo(
    () => sortedModules.find((m) => m.id === currentLesson?.moduleId) ?? null,
    [sortedModules, currentLesson],
  );

  const activeQuizObj = useMemo(
    () => sortedQuizzes.find((q) => q.id === selectedQuizId) ?? null,
    [sortedQuizzes, selectedQuizId],
  );

  const resumeLesson = useMemo(() => {
    if (!orderedLessons.length) return null;
    if (workspace?.resumeLessonId) {
      const found = orderedLessons.find((l) => l.id === workspace.resumeLessonId);
      if (found) return found;
    }
    return orderedLessons.find((l) => currentProgress(workspace, l.id) < 100) ?? orderedLessons[0];
  }, [orderedLessons, workspace]);

  async function openLesson(lessonId: string) {
    setError(null);
    setOpenedLessonId(lessonId);
    setSelectedQuizId(null);
    setActiveAttempt(null);
    setMedia(null);
    setActiveView('lesson');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    try {
      await ApiClient.saveStudentCourseResume(courseId, lessonId);
    } catch {
      // Non-blocking resume bookmark save
    }
  }

  function openQuizView(quizId: string) {
    setError(null);
    setSelectedQuizId(quizId);
    setActiveAttempt(null);
    setAnswers({});
    setActiveView('quiz');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }

  function backToSyllabus() {
    setError(null);
    setActiveAttempt(null);
    setSelectedQuizId(null);
    setMedia(null);
    setActiveView('syllabus');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }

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
      } else {
        setError(message);
      }
    } finally {
      if (request === workspaceRequest.current) setBusy(false);
    }
  }

  async function completeLesson(lessonId: string) {
    if (completingLessonId === lessonId) return;
    const previousWorkspace = workspace;
    const hasLockedLessons = Boolean(workspace?.curriculum.lessons.some((l) => l.locked === true));
    setCompletingLessonId(lessonId);
    setError(null);

    // Optimistically mark lesson complete immediately so the UI feels instant with zero full-page reload.
    setWorkspace((prev) => {
      if (!prev) return prev;
      const existingLessons = prev.progress.lessons;
      const exists = existingLessons.some((row) => row.lessonId === lessonId);
      const nextLessons = exists
        ? existingLessons.map((row) =>
            row.lessonId === lessonId
              ? { ...row, status: 'COMPLETED', progressPercentage: 100 }
              : row,
          )
        : [
            ...existingLessons,
            {
              id: `optimistic-${lessonId}`,
              courseId,
              lessonId,
              studentReferenceId: prev.progress.enrollment.studentReferenceId,
              status: 'COMPLETED',
              progressPercentage: 100,
              completedAt: new Date().toISOString(),
            },
          ];
      const trackableCount = prev.curriculum.lessons.filter((l) => l.lessonType !== 'QUIZ').length;
      const doneCount = prev.curriculum.lessons.filter(
        (l) =>
          l.lessonType !== 'QUIZ' &&
          (nextLessons.find((p) => p.lessonId === l.id)?.progressPercentage ?? 0) >= 100,
      ).length;
      const nextPct = trackableCount > 0 ? Math.floor((doneCount / trackableCount) * 100) : prev.progress.enrollment.progressPercentage;
      return {
        ...prev,
        progress: {
          ...prev.progress,
          enrollment: {
            ...prev.progress.enrollment,
            progressPercentage: Math.max(prev.progress.enrollment.progressPercentage, nextPct),
          },
          lessons: nextLessons,
        },
      };
    });

    try {
      const updatedSnapshot = await ApiClient.markStudentCourseLessonComplete(courseId, lessonId);
      setWorkspace((prev) => (prev ? { ...prev, progress: updatedSnapshot } : prev));
      if (hasLockedLessons) {
        void load({ silent: true });
      }
    } catch (cause) {
      setWorkspace(previousWorkspace);
      setError(cause instanceof Error ? cause.message : 'LESSON_PROGRESS_FAILED');
    } finally {
      setCompletingLessonId((current) => (current === lessonId ? null : current));
    }
  }

  async function startQuiz(quizId: string) {
    setBusy(true);
    setError(null);
    setAnswers({});
    setSelectedQuizId(quizId);
    setActiveView('quiz');
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    try {
      const attempt = await ApiClient.startStudentCourseQuiz(courseId, quizId);
      setActiveAttempt(attempt);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'QUIZ_ATTEMPT_FAILED');
    } finally {
      setBusy(false);
    }
  }

  async function submitQuiz(event: FormEvent) {
    event.preventDefault();
    if (!activeAttempt || busy) return;
    const hasLockedLessons = Boolean(workspace?.curriculum.lessons.some((l) => l.locked === true));
    setBusy(true);
    setError(null);
    try {
      const submittedAttempt = await ApiClient.submitStudentCourseQuiz(
        courseId,
        activeAttempt.id,
        answers,
      );
      setWorkspace((prev) => {
        if (!prev) return prev;
        const existing = prev.progress.quizAttempts ?? [];
        const replaced = existing.some((a) => a.id === submittedAttempt.id)
          ? existing.map((a) => (a.id === submittedAttempt.id ? submittedAttempt : a))
          : [...existing, submittedAttempt];
        return {
          ...prev,
          progress: {
            ...prev.progress,
            quizAttempts: replaced,
          },
        };
      });
      setActiveAttempt(null);
      setAnswers({});
      if (hasLockedLessons) {
        void load({ silent: true });
      }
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
      let subtitleGrant: { url: string; language: string } | undefined;
      if (subtitle) {
        try {
          const track = await ApiClient.getStudentCourseAssetDeliveryGrant(
            courseId,
            lessonId,
            subtitle.id,
          );
          subtitleGrant = { url: track.url, language: subtitle.language };
        } catch {
          // Subtitles are optional
        }
      }
      if (request !== assetRequest.current) return;
      const mime = (grant.mimeType || '').toLowerCase();
      const mediaType: LearningMedia['type'] | null = mime.startsWith('video/')
        ? 'video'
        : mime.startsWith('audio/')
          ? 'audio'
          : mime.startsWith('image/')
            ? 'image'
            : null;
      if (!mediaType) {
        window.open(grant.url, '_blank', 'noopener,noreferrer');
        return;
      }
      setMedia({
        referenceId: assetReferenceId,
        title,
        url: grant.url,
        type: mediaType,
        subtitleUrl: subtitleGrant?.url,
        subtitleLanguage: subtitleGrant?.language,
      });
    } catch (cause) {
      if (request !== assetRequest.current) return;
      setError(cause instanceof Error ? cause.message : 'COURSE_ASSET_DELIVERY_FAILED');
    } finally {
      if (request === assetRequest.current) setBusy(false);
    }
  }

  async function completeCourse() {
    setBusy(true);
    setError(null);
    try {
      const completedSnapshot = await ApiClient.completeStudentCourse(courseId, {
        recipientNameAr: certNameAr.trim() || undefined,
        recipientNameEn: certNameEn.trim() || undefined,
      });
      setWorkspace((prev) => (prev ? { ...prev, progress: completedSnapshot } : prev));
      setActiveView('syllabus');
      window.setTimeout(() => {
        certificateSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'COURSE_COMPLETION_FAILED');
    } finally {
      setBusy(false);
    }
  }

  const formatError = (code: string): string => {
    if (code.startsWith('COURSE_CERTIFICATE_SCORE_BELOW_THRESHOLD:')) {
      const [, avg, req] = code.split(':');
      return isAr
        ? `معدل اختباراتك الحالي (${avg}%) أقل من النسبة المطلوبة للشهادة (${req}%). أعد محاولة الاختبارات لتحقيق ${req}% فأكثر.`
        : `Your current quiz average (${avg}%) is below the ${req}% threshold required for the certificate.`;
    }
    if (code.startsWith('COURSE_ASSESSMENT_NOT_PASSED:')) {
      return isAr
        ? 'يجب اجتياز جميع اختبارات المحاضرات والاختبار النهائي بنسبة 80% فأكثر قبل إصدار الشهادة.'
        : 'All module quizzes and the final exam must be passed (80%+) before completing the course.';
    }
    if (code === 'Course progress must reach 100% before completion') {
      return isAr
        ? 'أكمل جميع الدروس أولاً حتى تصل نسبة التقدم إلى 100%.'
        : 'Complete all lessons (100% progress) first.';
    }
    if (code === 'COURSE_QUIZ_MAX_ATTEMPTS_REACHED') {
      return isAr ? 'استنفدت الحد الأقصى لمحاولات هذا الاختبار.' : 'Maximum quiz attempts reached.';
    }
    return code;
  };

  const withPlatformShell = (content: React.ReactNode) => (
    <div
      className="manaratak-public flex flex-col min-h-screen w-full bg-[#F6F8FA] dark:bg-[#09152F] text-[#142B5F] dark:text-[#F1F5F9] pb-[72px] sm:pb-24 font-['Cairo',sans-serif] transition-colors mn-panel"
      dir={dir}
    >
      <Header
        language={isAr ? 'ar' : 'en'}
        onToggleLanguage={handleToggleLanguage}
        onOpenMenu={() => setIsMenuOpen(true)}
        onOpenNotifications={() => navigatePlatform('notifications')}
        onOpenProfile={() => navigatePlatform('account')}
        activeTab="courses"
        onTabChange={(tab) => navigatePlatform(String(tab))}
        onSelectCategory={(category) => navigatePlatform(String(category))}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
      />

      <main className="w-full flex-1 flex flex-col">{content}</main>

      <BottomNavBar
        activeTab="more"
        onTabChange={(tab) => navigatePlatform(tab)}
        favoritesCount={0}
        unreadNotificationsCount={0}
      />

      <NavigationDrawer
        isOpen={isMenuOpen}
        onClose={() => setIsMenuOpen(false)}
        userProfile={studentProfile}
        language={isAr ? 'ar' : 'en'}
        onToggleLanguage={handleToggleLanguage}
        isDarkMode={isDarkMode}
        onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
        onNavigate={(target) => {
          navigatePlatform(String(target));
          setIsMenuOpen(false);
        }}
        unreadCount={0}
      />
    </div>
  );

  /* ========================================================================= */
  /* LOADING / AUTH / NOT-ENROLLED STATES                                      */
  /* ========================================================================= */
  if (loading) {
    return withPlatformShell(
      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#10264A] border border-[#142B5F]/12 p-6 text-center shadow-sm space-y-2.5">
          <div className="mx-auto w-11 h-11 rounded-xl bg-[#142B5F] text-[#DFC276] flex items-center justify-center animate-pulse">
            <BookOpen className="w-5 h-5" />
          </div>
          <p className="text-xs sm:text-sm font-bold text-[#142B5F] dark:text-[#F1F5F9]">
            {isAr ? 'جارٍ تحميل قاعة الدراسة والمنهج…' : 'Loading course study room…'}
          </p>
        </div>
      </div>,
    );
  }

  if (authRequired) {
    return withPlatformShell(
      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#10264A] border border-[#142B5F]/15 p-6 text-center shadow-md space-y-3.5">
          <span className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-[#142B5F] to-[#0E7C86] text-[#DFC276] flex items-center justify-center shadow-sm">
            <GraduationCap className="w-6 h-6" />
          </span>
          <h1 className="text-base font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
            {isAr ? 'سجّل الدخول لمتابعة التعلم' : 'Sign in to continue learning'}
          </h1>
          <p className="text-xs font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
            {isAr
              ? 'سيتم حفظ تقدمك ونتائج اختباراتك وإصدار شهادتك الرسمية باسمك في حساب الطالب.'
              : 'Your progress, quiz scores, and official certificate will be linked to your student account.'}
          </p>
          <Link
            to={`/${locale}/login?returnTo=${encodeURIComponent(returnPath)}`}
            className="inline-flex items-center justify-center gap-2 w-full rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-5 py-2.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:opacity-95"
          >
            <span>{isAr ? 'تسجيل الدخول' : 'Sign In'}</span>
          </Link>
        </div>
      </div>,
    );
  }

  if (notEnrolled) {
    return withPlatformShell(
      <div className="w-full">
        <div className="relative mn-search-hero bg-[linear-gradient(250deg,#142B5F_0%,#142B5F_42%,#0E7C86_82%,#0E7C86_100%)] text-white px-3 sm:px-4 pt-5 pb-8 overflow-hidden shadow-xs border-b border-[#DFC276]/25 mn-inverse">
          <div className="max-w-xl mx-auto text-center relative z-10 space-y-3 pt-2">
            <span className="inline-flex w-12 h-12 rounded-2xl bg-white/10 border border-[#DFC276]/45 text-[#DFC276] items-center justify-center mx-auto">
              <GraduationCap className="w-6 h-6" />
            </span>
            <h1 className="text-base sm:text-lg md:text-xl font-bold text-white leading-snug">
              {isAr ? 'ابدأ رحلتك التعليمية الآن' : 'Start Your Learning Journey'}
            </h1>
            <p className="text-[12px] font-bold text-[#DFC276]">
              {isAr ? 'منصة منارتك التعليمية' : 'MANARATAK Educational Platform'}
            </p>
            <div className="bg-white/10 border border-white/20 backdrop-blur-md rounded-2xl p-4 space-y-3 text-center">
              <p className="text-xs font-medium text-white/90 leading-relaxed">
                {isAr
                  ? 'سجّل مجاناً لفتح جميع المحاضرات والدروس والاختبارات والحصول على الشهادة الرسمية الموثّقة عند تحقيق 80% فأكثر.'
                  : 'Enroll for free to access all lectures, quizzes, and earn your official verified certificate (80%+ pass).'}
              </p>
              {error && (
                <p role="alert" className="text-xs font-bold text-amber-200">
                  {formatError(error)}
                </p>
              )}
              <button
                type="button"
                disabled={busy}
                onClick={() => void enroll()}
                className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-white hover:bg-[#F2F8FA] text-[#142B5F] border border-[#38C6D4]/50 text-xs sm:text-sm font-extrabold shadow-md transition-all active:scale-95 cursor-pointer disabled:opacity-50"
              >
                <span className="w-5 h-5 rounded-full bg-gradient-to-l from-[#142B5F] to-[#0E7C86] flex items-center justify-center shrink-0">
                  <Play className="w-2.5 h-2.5 text-white fill-white rotate-180" />
                </span>
                <span>
                  {busy
                    ? isAr
                      ? 'جارٍ التسجيل…'
                      : 'Enrolling…'
                    : isAr
                      ? 'التسجيل والبدء في الدورة الآن'
                      : 'Enroll & Start Course'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>,
    );
  }

  if (!workspace) {
    return withPlatformShell(
      <div className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md rounded-2xl bg-white dark:bg-[#10264A] border border-rose-200 p-6 text-center shadow-sm space-y-3">
          <AlertCircle className="w-8 h-8 text-rose-600 mx-auto" />
          <p className="text-xs sm:text-sm font-bold text-rose-700 dark:text-rose-300">
            {error ? formatError(error) : isAr ? 'تعذر فتح قاعة الدورة حالياً.' : 'Unable to open course.'}
          </p>
          <button
            type="button"
            onClick={() => void load()}
            className="px-4 py-2 rounded-xl bg-[#142B5F] text-white text-xs font-bold cursor-pointer"
          >
            {isAr ? 'إعادة المحاولة' : 'Retry'}
          </button>
        </div>
      </div>,
    );
  }

  /* ========================================================================= */
  /* VIEW 2: DEDICATED LESSON CLASSROOM (Matches CourseStudyRoomView + IELTS)  */
  /* ========================================================================= */
  if (activeView === 'lesson' && currentLesson) {
    const modLessons = currentModule ? lessonsByModule.get(currentModule.id) ?? [] : [];
    const modCompletedCount = modLessons.filter((l) => currentProgress(workspace, l.id) >= 100).length;
    const isLessonCompleted = currentProgress(workspace, currentLesson.id) >= 100;
    const lessonBlocks = (workspace.curriculum.contentBlocks ?? []).filter(
      (b) => b.lessonId === currentLesson.id,
    );
    const lessonAssets = workspace.curriculum.assets.filter(
      (asset) =>
        asset.lessonId === currentLesson.id &&
        !lessonBlocks.some((b) => b.assetReferenceId === asset.id),
    );
    const modQuiz = currentModule
      ? sortedQuizzes.find((q) => q.moduleId === currentModule.id) ?? null
      : null;
    const isLastLessonInModule =
      modLessons.length > 0 && modLessons[modLessons.length - 1]?.id === currentLesson.id;

    return withPlatformShell(
      <div className="w-full">
        {/* Top Navy Sub-bar inside Platform */}
        <div className="bg-[#142B5F] text-white border-b border-[#DFC276]/25 shadow-sm">
          <div className="w-full max-w-3xl mx-auto px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={backToSyllabus}
              className="flex items-center gap-1.5 text-[11.5px] sm:text-[12.5px] font-bold text-white hover:text-[#DFC276] transition-all bg-white/10 hover:bg-white/15 px-2.5 py-1.5 rounded-lg border border-white/15 cursor-pointer shrink-0"
            >
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              <span className="leading-none">
                {isAr ? 'قائمة المحاضرات' : 'Lectures'}
              </span>
            </button>

            <div className="min-w-0 flex-1 text-center">
              <span className="text-[10.5px] sm:text-[11.5px] text-white/85 block font-bold truncate">
                {currentModule?.title ?? workspace.course?.displayName ?? ''}
              </span>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
              <span className="text-[10px] font-bold text-emerald-300 bg-emerald-500/15 px-2 py-0.5 rounded-md border border-emerald-400/25">
                {isAr
                  ? `مكتمل ${modCompletedCount}/${modLessons.length}`
                  : `${modCompletedCount}/${modLessons.length}`}
              </span>
            </div>
          </div>
        </div>

        {/* Dedicated Single-Column Classroom Container */}
        <div className="w-full max-w-3xl mx-auto px-0 sm:px-4 py-3.5 space-y-3.5">
          {error && (
            <div
              role="alert"
              className="mx-3 sm:mx-0 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-200"
            >
              {formatError(error)}
            </div>
          )}

          {/* Lesson Header Card (RequirementHeaderCard style from CourseStudyRoomView) */}
          <div className="w-full relative overflow-hidden rounded-none sm:rounded-2xl bg-gradient-to-l from-[#10224D] via-[#142B5F] to-[#10224D] text-white shadow-md border-y sm:border border-[#DFC276]/35">
            <div className="absolute top-0 inset-x-0 h-[1px] bg-gradient-to-r from-transparent via-[#DFC276] to-transparent" />
            <div className="absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#C6A44E]/20 via-[#DFC276] to-[#DFC276]/20" />
            <div className="relative z-10 py-3.5 px-3.5 sm:px-5 flex items-center gap-3.5">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[#DFC276]/75 flex items-center justify-center shrink-0 shadow-[0_0_10px_rgba(223,194,118,0.3)] bg-gradient-to-br from-[#142B5F] to-[#0A1633] text-[#DFC276]">
                <BookOpen className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-[13.5px] sm:text-[15.5px] font-extrabold text-white leading-snug break-words">
                  {currentLesson.title}
                </h1>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md bg-white/10 border border-[#DFC276]/35 text-white text-[10.5px] font-bold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#DFC276]" />
                    <span>
                      {isAr
                        ? `الدرس ${currentLessonIndex + 1} من ${totalLessonsCount}`
                        : `Lesson ${currentLessonIndex + 1} of ${totalLessonsCount}`}
                    </span>
                  </span>
                  {currentLesson.estimatedDurationMinutes && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/10 border border-white/20 text-[#38C6D4] text-[10.5px] font-bold">
                      <Clock className="w-3 h-3" />
                      <span>
                        {currentLesson.estimatedDurationMinutes} {isAr ? 'دقيقة' : 'min'}
                      </span>
                    </span>
                  )}
                  {isLessonCompleted && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10.5px] font-bold">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{isAr ? 'مكتمل' : 'Completed'}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Learning Objective Box (Cultural Exchange / IELTS Definition Callout) */}
          {currentLesson.summary && (
            <div className="relative w-full bg-white dark:bg-[#10264A] rounded-none sm:rounded-2xl px-3 sm:px-4 md:px-5 py-3.5 border-y sm:border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)]">
              <div className="border-s-[3px] border-[#0E7C86] dark:border-[#38C6D4] ps-3.5 py-2 bg-[#F6F8FA] dark:bg-[#0B1529]/70 rounded-e-xl">
                <span className="text-[11px] font-extrabold text-[#0E7C86] dark:text-[#38C6D4] block mb-0.5">
                  {isAr ? 'الهدف من الدرس:' : 'Learning Objective:'}
                </span>
                <p className="text-[11.5px] sm:text-[12px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85] text-justify">
                  {currentLesson.summary}
                </p>
              </div>
            </div>
          )}

          {/* Legacy plain contentText fallback (if any lesson has no contentBlocks) */}
          {currentLesson.contentText && lessonBlocks.length === 0 && (
            <div className="relative w-full bg-white dark:bg-[#10264A] rounded-none sm:rounded-2xl px-3 sm:px-5 py-4 border-y sm:border border-[#142B5F]/10 shadow-sm">
              <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 p-3.5 whitespace-pre-wrap text-[11.5px] sm:text-[12.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify">
                {currentLesson.contentText}
              </div>
            </div>
          )}

          {/* Structured IELTS / Cultural Exchange Lesson Sections */}
          <CourseLessonBlocks
            blocks={lessonBlocks}
            busy={busy}
            onAsset={(reference, title, subtitle) =>
              void openLessonAsset(currentLesson.id, reference, title, subtitle)
            }
            onQuiz={(quizId) => openQuizView(quizId)}
            media={(block) =>
              media && media.referenceId === block.assetReferenceId ? (
                <CourseMediaPlayer
                  media={media}
                  alt={String(block.payload.alt ?? media.title)}
                  onError={() =>
                    setError(
                      isAr
                        ? 'تعذر تشغيل الملف؛ أعد فتحه للحصول على إذن جديد.'
                        : 'Playback failed; reopen the file.',
                    )
                  }
                />
              ) : null
            }
          />

          {/* Attached Lecture Files (if any unblocked attachments exist) */}
          {lessonAssets.length > 0 && (
            <section className="relative w-full bg-white dark:bg-[#10264A] rounded-none sm:rounded-2xl px-3 sm:px-5 py-3.5 border-y sm:border border-[#142B5F]/10 shadow-sm space-y-2.5">
              <h3 className="text-[12px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#0E7C86]" />
                <span>{isAr ? 'مرفقات ومواد الدرس' : 'Lesson Attachments'}</span>
              </h3>
              <div className="flex flex-wrap gap-2">
                {lessonAssets.map((asset) => (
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
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11.5px] font-bold text-[#142B5F] dark:text-[#E2ECF4] cursor-pointer"
                  >
                    <FileText className="w-3.5 h-3.5 text-[#0E7C86]" />
                    <span>{asset.title || asset.assetType}</span>
                  </button>
                ))}
              </div>
              {media && !lessonBlocks.some((b) => b.assetReferenceId === media.referenceId) && (
                <div className="pt-2">
                  <CourseMediaPlayer media={media} onError={() => setError('Playback error')} />
                </div>
              )}
            </section>
          )}

          {/* Bottom Navigation Controls Row (Exact CourseStudyRoomView lines 9168-9205) */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 bg-white dark:bg-[#10264A] border-y sm:border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 p-3 rounded-none sm:rounded-2xl shadow-xs">
            <button
              type="button"
              onClick={backToSyllabus}
              className="w-full sm:w-auto px-3.5 py-2 rounded-xl border border-[#142B5F]/15 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-[#EDF3F7] text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] transition-all cursor-pointer text-center"
            >
              {isAr ? 'العودة إلى منهج الدورة' : 'Back to Syllabus'}
            </button>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <button
                type="button"
                disabled={completingLessonId === currentLesson.id || isLessonCompleted}
                onClick={() => void completeLesson(currentLesson.id)}
                className={`flex-1 sm:flex-initial px-3.5 py-2 rounded-xl text-[11.5px] font-bold transition-all border flex items-center justify-center gap-1.5 shadow-2xs ${
                  isLessonCompleted
                    ? 'bg-emerald-50 dark:bg-emerald-950/35 text-emerald-700 dark:text-emerald-300 border-emerald-300/60 cursor-default'
                    : 'bg-[#0E7C86] hover:bg-[#0b6870] text-white border-[#0E7C86] cursor-pointer active:scale-95 disabled:opacity-70'
                }`}
              >
                {completingLessonId === currentLesson.id ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5" />
                )}
                <span>
                  {isLessonCompleted
                    ? isAr
                      ? 'تم إكمال الدرس'
                      : 'Completed'
                    : isAr
                      ? 'تحديد كمكتمل'
                      : 'Mark Completed'}
                </span>
              </button>

              {isLastLessonInModule && modQuiz ? (
                <button
                  type="button"
                  onClick={() => openQuizView(modQuiz.id)}
                  className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-gradient-to-l from-[#142B5F] to-[#1E3B7D] hover:opacity-95 text-[#DFC276] text-[11.5px] font-bold border border-[#DFC276]/40 shadow-2xs transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Award className="w-3.5 h-3.5 text-[#DFC276]" />
                  <span>{isAr ? 'اختبار المحاضرة' : 'Module Quiz'}</span>
                </button>
              ) : nextLesson ? (
                <button
                  type="button"
                  onClick={() => void openLesson(nextLesson.id)}
                  className="flex-1 sm:flex-initial px-3.5 py-2 rounded-xl bg-gradient-to-l from-[#142B5F] to-[#1E3B7D] hover:opacity-95 text-[#DFC276] text-[11.5px] font-bold border border-[#DFC276]/40 shadow-2xs transition-all active:scale-95 cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <span>{isAr ? 'الانتقال للدرس التالي' : 'Next Lesson'}</span>
                  <ArrowLeft className="w-3.5 h-3.5 text-[#DFC276]" />
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>,
    );
  }

  /* ========================================================================= */
  /* VIEW 3: DEDICATED QUIZ CLASSROOM                                          */
  /* ========================================================================= */
  if (activeView === 'quiz' && activeQuizObj) {
    const quizAttempts = attemptsByQuiz.get(activeQuizObj.id) ?? [];
    const passedAttempt = quizAttempts.find((a) => a.passed === true);
    const latestAttempt = quizAttempts[quizAttempts.length - 1] ?? null;
    const questions = questionsByQuiz.get(activeQuizObj.id) ?? [];
    const requiredPass = activeQuizObj.passingScore ?? 80;
    const maxAttempts = activeQuizObj.maxAttempts ?? 5;
    const attemptsUsed = quizAttempts.length;
    const isFinalExam = !activeQuizObj.moduleId && !activeQuizObj.lessonId;

    return withPlatformShell(
      <div className="w-full">
        {/* Top Navy Sub-bar inside Platform */}
        <div className="bg-[#142B5F] text-white border-b border-[#DFC276]/25 shadow-sm">
          <div className="w-full max-w-3xl mx-auto px-3 sm:px-5 py-2.5 flex items-center justify-between gap-2.5">
            <button
              type="button"
              onClick={backToSyllabus}
              className="flex items-center gap-1.5 text-[11.5px] sm:text-[12.5px] font-bold text-white hover:text-[#DFC276] transition-all bg-white/10 hover:bg-white/15 px-2.5 py-1.5 rounded-lg border border-white/15 cursor-pointer shrink-0"
            >
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              <span className="leading-none">{isAr ? 'قائمة المحاضرات' : 'Lectures'}</span>
            </button>
            <span className="text-[11px] sm:text-[12px] font-bold text-white/90 truncate">
              {isFinalExam ? (isAr ? 'الاختبار النهائي الشامل' : 'Final Exam') : isAr ? 'اختبار المحاضرة' : 'Module Quiz'}
            </span>
            <span className="text-[10px] font-bold text-[#DFC276] bg-white/10 px-2 py-0.5 rounded-md border border-[#DFC276]/35 shrink-0">
              {isAr ? `النجاح ≥ ${requiredPass}%` : `Pass ≥ ${requiredPass}%`}
            </span>
          </div>
        </div>

        <div className="w-full max-w-3xl mx-auto px-0 sm:px-4 py-3.5 space-y-3.5">
          {error && (
            <div
              role="alert"
              className="mx-3 sm:mx-0 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-200"
            >
              {formatError(error)}
            </div>
          )}

          {/* Quiz Header Card */}
          <div className="w-full relative overflow-hidden rounded-none sm:rounded-2xl bg-gradient-to-l from-[#10224D] via-[#142B5F] to-[#10224D] text-white shadow-md border-y sm:border border-[#DFC276]/35">
            <div className="relative z-10 py-3.5 px-3.5 sm:px-5 flex items-center gap-3.5">
              <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl border border-[#DFC276]/75 flex items-center justify-center shrink-0 bg-[#0A1633] text-[#DFC276]">
                <Award className="w-5 h-5" />
              </div>
              <div className="min-w-0 flex-1 space-y-1">
                <h1 className="text-[13.5px] sm:text-[15.5px] font-extrabold text-white leading-snug">
                  {activeQuizObj.title}
                </h1>
                <div className="flex items-center gap-2 flex-wrap text-[10.5px] font-bold">
                  <span className="px-2 py-0.5 rounded-md bg-white/10 border border-[#DFC276]/35 text-[#DFC276]">
                    {questions.length} {isAr ? 'أسئلة' : 'questions'}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/20 text-white/90">
                    {isAr
                      ? `المحاولات: ${attemptsUsed}/${maxAttempts}`
                      : `Attempts: ${attemptsUsed}/${maxAttempts}`}
                  </span>
                  {passedAttempt && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-500/20 border border-emerald-400/40 text-emerald-200">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>
                        {isAr
                          ? `تم الاجتياز (${Math.round(passedAttempt.score ?? 100)}%)`
                          : `Passed (${Math.round(passedAttempt.score ?? 100)}%)`}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Quiz Body */}
          <div className="relative w-full bg-white dark:bg-[#10264A] rounded-none sm:rounded-2xl px-3 sm:px-5 py-4 border-y sm:border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-sm space-y-4">
            {activeQuizObj.instructions && (
              <div className="border-s-[3px] border-[#0E7C86] ps-3.5 py-2 bg-[#F6F8FA] dark:bg-[#0B1529]/70 rounded-e-xl text-[11.5px] sm:text-[12px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85]">
                {activeQuizObj.instructions}
              </div>
            )}

            {/* Latest attempt result summary */}
            {latestAttempt && !activeAttempt && (
              <div
                className={`rounded-xl border p-3.5 flex flex-wrap items-center justify-between gap-2.5 ${
                  latestAttempt.passed
                    ? 'bg-emerald-50/80 dark:bg-emerald-950/30 border-emerald-300/70 text-emerald-900 dark:text-emerald-200'
                    : 'bg-amber-50/85 dark:bg-amber-950/30 border-amber-300/70 text-amber-900 dark:text-amber-200'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  {latestAttempt.passed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-5 h-5 text-amber-600 shrink-0" />
                  )}
                  <div className="text-xs font-bold">
                    <span className="block">
                      {latestAttempt.passed
                        ? isAr
                          ? `أحسنت! اجتزت الاختبار بنسبة ${Math.round(latestAttempt.score ?? 0)}%`
                          : `Passed with ${Math.round(latestAttempt.score ?? 0)}%`
                        : isAr
                          ? `درجتك في آخر محاولة: ${Math.round(latestAttempt.score ?? 0)}% (المطلوب ${requiredPass}% فأكثر)`
                          : `Last score: ${Math.round(latestAttempt.score ?? 0)}% (${requiredPass}% required)`}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={backToSyllabus}
                  className="px-3.5 py-1.5 rounded-xl bg-[#142B5F] text-white text-[11px] font-bold cursor-pointer"
                >
                  {isAr ? 'العودة لمنهج الدورة' : 'Back to Syllabus'}
                </button>
              </div>
            )}

            {/* Start / Retake Quiz CTA when no active attempt */}
            {!activeAttempt ? (
              <div className="text-center py-3 space-y-3">
                <button
                  type="button"
                  disabled={busy || attemptsUsed >= maxAttempts}
                  onClick={() => void startQuiz(activeQuizObj.id)}
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] text-white text-xs sm:text-sm font-extrabold shadow-md hover:opacity-95 cursor-pointer disabled:opacity-50"
                >
                  <PlayCircle className="w-4 h-4 text-[#DFC276]" />
                  <span>
                    {busy
                      ? isAr
                        ? 'جارٍ تجهيز الأسئلة…'
                        : 'Preparing quiz…'
                      : passedAttempt
                        ? isAr
                          ? 'إعادة الاختبار لتحسين الدرجة'
                          : 'Retake Quiz'
                        : attemptsUsed > 0
                          ? isAr
                            ? 'بدء محاولة جديدة'
                            : 'Start New Attempt'
                          : isAr
                            ? 'بدء الاختبار الآن'
                            : 'Start Quiz Now'}
                  </span>
                </button>
              </div>
            ) : (
              /* Active Interactive Quiz Form */
              <form onSubmit={submitQuiz} className="space-y-3.5">
                {questions.map((question, qIndex) => {
                  const choices =
                    question.questionType === 'TRUE_FALSE'
                      ? [true, false]
                      : Array.isArray(question.choices)
                        ? question.choices
                        : [];

                  return (
                    <fieldset
                      key={question.id}
                      className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 p-3.5 space-y-2.5"
                    >
                      <legend className="sr-only">{question.prompt}</legend>
                      <div className="flex items-start gap-2">
                        <span className="w-6 h-6 rounded-full bg-[#142B5F] text-[#DFC276] text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                          {isAr ? toArabicNum(qIndex + 1) : qIndex + 1}
                        </span>
                        <p className="text-[12px] sm:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                          {question.prompt}
                        </p>
                      </div>

                      {choices.length > 0 ? (
                        <div className="space-y-1.5 pt-0.5">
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
                                className={`flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-[11.5px] sm:text-[12.5px] font-bold cursor-pointer transition-all ${
                                  isSelected
                                    ? 'bg-[#DDEFF2]/65 dark:bg-[#0E7C86]/25 border-[#0E7C86] text-[#142B5F] dark:text-white shadow-2xs'
                                    : 'bg-white dark:bg-[#10264A] border-[#142B5F]/10 text-[#203442] dark:text-[#E2ECF4] hover:border-[#0E7C86]/45'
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
                                  className="accent-[#0E7C86] w-4 h-4 shrink-0"
                                />
                                <span className="leading-snug">{labelText}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : (
                        <textarea
                          aria-label={question.prompt}
                          maxLength={10000}
                          required
                          rows={3}
                          value={String(answers[question.id] ?? '')}
                          onChange={(e) =>
                            setAnswers((value) => ({ ...value, [question.id]: e.target.value }))
                          }
                          className="w-full rounded-xl border border-[#142B5F]/15 bg-white dark:bg-[#10264A] p-2.5 text-xs font-medium"
                        />
                      )}
                    </fieldset>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveAttempt(null);
                      setAnswers({});
                    }}
                    className="px-4 py-2 rounded-xl border border-[#142B5F]/15 bg-[#F6F8FA] text-xs font-bold text-[#142B5F] cursor-pointer"
                  >
                    {isAr ? 'إلغاء' : 'Cancel'}
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] text-white text-xs sm:text-sm font-extrabold shadow-md hover:opacity-95 cursor-pointer disabled:opacity-60"
                  >
                    {busy ? (
                      <Loader2 className="w-4 h-4 text-[#DFC276] animate-spin" />
                    ) : (
                      <CheckCircle2 className="w-4 h-4 text-[#DFC276]" />
                    )}
                    <span>{busy ? (isAr ? 'جارٍ التصحيح…' : 'Submitting…') : isAr ? 'تسليم الإجابات' : 'Submit Answers'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>,
    );
  }

  /* ========================================================================= */
  /* VIEW 1: COURSE SYLLABUS & COLLAPSIBLE LECTURES (1:1 CourseStudyRoomView)  */
  /* ========================================================================= */
  return withPlatformShell(
    <div className="w-full select-none">
      {/* 1. TOP NAVY HERO (Exact match to CourseStudyRoomView lines 9219-9302) */}
      <div className="relative mn-search-hero bg-[linear-gradient(250deg,#142B5F_0%,#142B5F_42%,#0E7C86_82%,#0E7C86_100%)] text-white px-3 sm:px-4 pt-4 pb-6 sm:pb-8 overflow-hidden shadow-xs border-b border-[#DFC276]/25 mn-inverse">
        {/* Subtle Gold Decorative SVG Waves & Dots */}
        <div className="absolute inset-0 pointer-events-none opacity-25">
          <svg className="w-full h-full" viewBox="0 0 400 200" fill="none" preserveAspectRatio="none">
            <path d="M-50,50 Q100,-20 250,60 T550,40" stroke="#DFC276" strokeWidth="1.5" fill="none" />
            <path d="M-20,120 Q150,40 300,140 T600,100" stroke="#DFC276" strokeWidth="1" fill="none" />
            <circle cx="30" cy="30" r="1" fill="#DFC276" />
            <circle cx="45" cy="30" r="1" fill="#DFC276" />
            <circle cx="60" cy="30" r="1" fill="#DFC276" />
            <circle cx="30" cy="45" r="1" fill="#DFC276" />
            <circle cx="45" cy="45" r="1" fill="#DFC276" />
            <circle cx="60" cy="45" r="1" fill="#DFC276" />
          </svg>
        </div>

        {/* Back Button */}
        <Link
          to={`/${locale}/courses`}
          className="absolute top-3.5 right-3.5 sm:top-4 sm:right-5 w-8 h-8 bg-black/25 hover:bg-black/40 border border-white/20 backdrop-blur-md rounded-full flex items-center justify-center transition-all z-30 cursor-pointer text-white shadow-xs active:scale-95"
          title={isAr ? 'العودة إلى الدورات' : 'Back to courses'}
          aria-label={isAr ? 'العودة إلى الدورات' : 'Back to courses'}
        >
          <ArrowRight className="w-4 h-4 text-white" />
        </Link>

        {/* Centered Hero Content */}
        <div className="max-w-xl mx-auto text-center relative z-10 space-y-2.5 pt-3 sm:pt-4 pb-1">
          <div className="space-y-1 px-8">
            <h1 className="text-base sm:text-lg md:text-xl font-bold text-white leading-snug">
              {workspace.course?.displayName ?? (isAr ? 'الدورة التدريبية' : 'Training Course')}
            </h1>
            <span className="text-[12px] sm:text-[13px] font-bold text-[#DFC276] block">
              {isAr ? 'منصة منارتك التعليمية' : 'MANARATAK Educational Platform'}
            </span>
          </div>

          {/* Horizon Petrol & Gold Diamond Divider */}
          <div className="flex items-center justify-center gap-2 w-full pt-0.5">
            <div className="w-16 h-0.5 bg-gradient-to-r from-transparent to-[#38C6D4]" />
            <div className="w-1.5 h-1.5 rotate-45 bg-[#DFC276] shadow-xs" />
            <div className="w-16 h-0.5 bg-gradient-to-l from-transparent to-[#38C6D4]" />
          </div>

          {/* Glass Progress & Quick Action Card Inside Hero */}
          <div className="bg-white/10 dark:bg-black/30 border border-white/20 backdrop-blur-md rounded-2xl p-3.5 sm:p-4 space-y-3 mt-2 shadow-sm">
            <div className="flex items-center justify-between gap-2 text-xs font-bold text-white flex-wrap">
              <div className="flex items-center gap-1.5">
                <span className="text-[11.5px] text-white/95">
                  {isAr ? 'نسبة التقدم:' : 'Progress:'}
                </span>
                <span className="text-[#38C6D4] font-extrabold text-xs">
                  {progressPercentage}% {isAr ? 'مكتمل' : 'Done'}
                </span>
              </div>
              <span className="text-[10.5px] font-bold text-white bg-[#142B5F]/75 border border-[#38C6D4]/45 px-2.5 py-0.5 rounded-lg">
                {isAr
                  ? `${completedLessonsCount}/${totalLessonsCount} درس • ${passedQuizzesCount}/${totalQuizzesCount} اختبارات`
                  : `${completedLessonsCount}/${totalLessonsCount} lessons • ${passedQuizzesCount}/${totalQuizzesCount} quizzes`}
              </span>
            </div>

            {/* Horizontal Horizon Petrol Progress Bar */}
            <div className="w-full h-2.5 rounded-full bg-[#0A1838]/60 border border-[#38C6D4]/30 overflow-hidden p-[1px]">
              <div
                className="h-full bg-gradient-to-l from-[#0E7C86] via-[#1598A4] to-[#38C6D4] rounded-full transition-all duration-500 shadow-[0_0_8px_rgba(14,124,134,0.65)]"
                style={{ width: `${Math.max(4, Math.min(100, progressPercentage))}%` }}
              />
            </div>

            {/* Primary Crisp White Resume / Certificate CTA Button */}
            <div className="pt-0.5 flex items-center justify-center">
              {workspace.progress.completion ? (
                <button
                  type="button"
                  onClick={() =>
                    certificateSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-white hover:bg-[#F2F8FA] text-[#142B5F] border border-[#DFC276]/70 text-[12px] sm:text-[13px] font-extrabold shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <Award className="w-4 h-4 text-[#0E7C86]" />
                  <span>{isAr ? 'عرض شهادتك الرسمية الموثّقة' : 'View Your Official Certificate'}</span>
                </button>
              ) : canCompleteCourse ? (
                <button
                  type="button"
                  onClick={() =>
                    certificateSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                  }
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-white hover:bg-[#F2F8FA] text-[#142B5F] border border-[#DFC276]/70 text-[12px] sm:text-[13px] font-extrabold shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <Award className="w-4 h-4 text-[#0E7C86]" />
                  <span>{isAr ? 'تأكيد الاسم وإصدار الشهادة الآن' : 'Confirm Name & Issue Certificate'}</span>
                </button>
              ) : resumeLesson ? (
                <button
                  type="button"
                  onClick={() => {
                    setOpenModuleId(resumeLesson.moduleId);
                    void openLesson(resumeLesson.id);
                  }}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2 rounded-xl bg-white hover:bg-[#F2F8FA] text-[#142B5F] border border-[#38C6D4]/50 text-[12px] sm:text-[13px] font-bold shadow-md transition-all active:scale-95 cursor-pointer"
                >
                  <span className="w-5 h-5 rounded-full bg-gradient-to-l from-[#142B5F] to-[#0E7C86] flex items-center justify-center shrink-0">
                    <Play className="w-2.5 h-2.5 text-white fill-white rotate-180" />
                  </span>
                  <span>
                    {completedLessonsCount > 0
                      ? isAr
                        ? 'متابعة الدرس الحالي'
                        : 'Continue Current Lesson'
                      : isAr
                        ? 'ابدأ الدرس الأول'
                        : 'Start First Lesson'}
                  </span>
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {/* 2. MAIN CONTENT CONTAINER (Lectures Accordions + Final Exam + Certificate) */}
      <div className="w-full max-w-xl md:max-w-3xl mx-auto px-0 sm:px-4 py-3 space-y-3.5">
        {error && (
          <div
            role="alert"
            className="mx-3 sm:mx-0 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 px-3.5 py-2.5 text-xs font-bold text-rose-700 dark:text-rose-200"
          >
            {formatError(error)}
          </div>
        )}

        {/* Issued Certificate Card at Top when Completed */}
        {workspace.progress.completion && (
          <div ref={certificateSectionRef} className="px-2.5 sm:px-0">
            <CourseCompletionCertificate
              courseId={courseId}
              locale={locale}
              courseDisplayName={workspace.course?.displayName}
            />
          </div>
        )}

        {/* COLLAPSIBLE LECTURES & SYLLABUS SECTION (Exact CourseStudyRoomView design) */}
        <section className="relative w-full bg-[var(--mn-surface)] rounded-none sm:rounded-2xl px-2.5 sm:px-4 py-3.5 border-y sm:border border-[var(--mn-border)] shadow-md shadow-[var(--mn-shadow-ink)]/60 mn-panel space-y-3 overflow-hidden">
          <div className="absolute top-0 inset-x-0 h-[2.5px] bg-gradient-to-r from-transparent via-[#142B5F] dark:via-[#DFC276] to-transparent" />

          {/* Section Header */}
          <div className="flex items-center justify-between border-b border-[var(--mn-border)] pb-2.5">
            <div className="flex items-center gap-2.5">
              <div className="relative w-8 h-8 rounded-lg bg-[#142B5F] flex items-center justify-center shadow-2xs shrink-0 overflow-hidden">
                <span className="pointer-events-none absolute top-0 right-0 w-2.5 h-2.5 bg-[#0E7C86] rounded-bl-md" />
                <BookOpen className="w-4 h-4 text-white relative z-10" />
              </div>
              <div className="flex flex-col">
                <h2 className="text-[13.5px] sm:text-[14.5px] font-bold text-[var(--mn-heading)] leading-tight">
                  {isAr ? 'قائمة المحاضرات والدروس' : 'Lectures & Curriculum'}
                </h2>
                <div className="w-14 h-[2px] bg-gradient-to-l from-[#142B5F] to-[#0E7C86] rounded-full mt-1" />
              </div>
            </div>

            <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#142B5F] dark:text-[#38C6D4] bg-[var(--mn-page)] px-2.5 py-1 rounded-lg border border-[#142B5F]/20 dark:border-[#38C6D4]/30">
              <Layers className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4]" />
              <span>
                {sortedModules.length} {isAr ? 'محاضرات' : 'modules'}
              </span>
            </span>
          </div>

          {/* Collapsible Module Accordion Cards */}
          <div className="space-y-2.5">
            {sortedModules.map((mod, mIdx) => {
              const isOpen = openModuleId === mod.id;
              const modLessons = lessonsByModule.get(mod.id) ?? [];
              const modQuizzes = sortedQuizzes.filter((q) => q.moduleId === mod.id);
              const modLessonsDone = modLessons.filter(
                (l) => currentProgress(workspace, l.id) >= 100,
              ).length;
              const modQuizzesDone = modQuizzes.filter((q) =>
                (attemptsByQuiz.get(q.id) ?? []).some((a) => a.passed === true),
              ).length;
              const isModuleComplete =
                modLessons.length > 0 &&
                modLessonsDone === modLessons.length &&
                modQuizzesDone === modQuizzes.length;

              return (
                <div
                  key={mod.id}
                  className={`relative rounded-xl border transition-all overflow-hidden ${
                    isOpen
                      ? 'border-[#142B5F] dark:border-[#0E7C86] bg-[var(--mn-surface)] shadow-xs'
                      : 'border-[var(--mn-border)] bg-[var(--mn-page)]/70 hover:border-[#142B5F]/50'
                  }`}
                >
                  {/* Right-edge vertical accent bar */}
                  <div
                    className={`pointer-events-none absolute top-0 right-0 bottom-0 w-[3.5px] ${
                      isOpen || isModuleComplete
                        ? 'bg-gradient-to-b from-[#142B5F] to-[#0E7C86]'
                        : 'bg-slate-300 dark:bg-slate-700'
                    }`}
                  />

                  {/* Accordion Header Toggle Button */}
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenModuleId((prev) => (prev === mod.id ? null : mod.id))}
                    className="w-full flex items-center justify-between py-2.5 pl-3 pr-3.5 text-start transition-colors cursor-pointer gap-2.5"
                  >
                    <div className="flex items-center gap-2.5 min-w-0 flex-1">
                      <span
                        className={`w-7 h-7 rounded-lg text-[11.5px] font-bold flex items-center justify-center shrink-0 ${
                          isModuleComplete
                            ? 'bg-[#0E7C86] text-white shadow-2xs'
                            : isOpen
                              ? 'bg-gradient-to-br from-[#142B5F] to-[#0E7C86] text-white shadow-2xs'
                              : 'bg-[var(--mn-surface)] text-[#142B5F] dark:text-slate-200 border border-[var(--mn-border)]'
                        }`}
                      >
                        {isModuleComplete ? <Check className="w-4 h-4" /> : mIdx + 1}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1">
                        <h3 className="text-[11.5px] sm:text-[12.5px] font-bold text-[var(--mn-heading)] leading-snug">
                          {mod.title}
                        </h3>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--mn-text-muted)]">
                            <BookOpen className="w-3 h-3 text-[#0E7C86] shrink-0" />
                            <span>
                              {modLessons.length} {isAr ? 'دروس' : 'lessons'}
                              {modQuizzes.length > 0
                                ? isAr
                                  ? ` + ${modQuizzes.length} اختبار`
                                  : ` + ${modQuizzes.length} quiz`
                                : ''}
                            </span>
                          </span>

                          {isModuleComplete ? (
                            <span className="text-[9.5px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md border border-emerald-300/60 shrink-0">
                              {isAr ? 'مكتملة ✓' : 'Completed ✓'}
                            </span>
                          ) : (
                            <span className="text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] bg-[#0E7C86]/10 px-2 py-0.5 rounded-md border border-[#0E7C86]/25 shrink-0">
                              {isAr
                                ? `مكتمل ${modLessonsDone}/${modLessons.length}`
                                : `${modLessonsDone}/${modLessons.length} done`}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border transition-colors ${
                        isOpen
                          ? 'bg-[#142B5F] text-white border-[#142B5F]'
                          : 'bg-[var(--mn-surface)] text-[#142B5F] dark:text-white border-[var(--mn-border)]'
                      }`}
                    >
                      <ChevronDown
                        className={`w-4 h-4 transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {/* Expanded Nested Lessons & Module Quiz */}
                  {isOpen && (
                    <div className="border-t border-[var(--mn-border)] bg-[var(--mn-page)] px-2.5 py-2.5 space-y-2">
                      {modLessons.map((lesson, idx) => {
                        const isLocked = lesson.locked === true;
                        const isDone = currentProgress(workspace, lesson.id) >= 100;

                        return (
                          <button
                            key={lesson.id}
                            type="button"
                            disabled={isLocked}
                            onClick={() => void openLesson(lesson.id)}
                            className={`w-full group relative overflow-hidden flex items-center justify-between gap-2.5 py-2.5 pl-2.5 pr-3.5 rounded-xl border transition-all text-start ${
                              isLocked
                                ? 'bg-[var(--mn-surface)]/70 border-[var(--mn-border)] opacity-65 cursor-not-allowed'
                                : 'bg-[var(--mn-surface)] hover:border-[#0E7C86] border-[var(--mn-border)] shadow-2xs cursor-pointer'
                            }`}
                          >
                            {/* Subtle right accent bar */}
                            <div
                              className={`pointer-events-none absolute top-2 right-0 bottom-2 w-[3px] rounded-l-full ${
                                isDone
                                  ? 'bg-[#0E7C86]'
                                  : isLocked
                                    ? 'bg-slate-300 dark:bg-slate-700'
                                    : 'bg-gradient-to-b from-[#142B5F] to-[#0E7C86]'
                              }`}
                            />

                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border bg-[#142B5F]/6 dark:bg-[#0E7C86]/15 border-[#142B5F]/15 dark:border-[#0E7C86]/30">
                                <FileText className="w-3.5 h-3.5 text-[#142B5F] dark:text-[#7EB6FF]" />
                              </span>
                              <span className="text-[11px] sm:text-[11.5px] font-bold text-[var(--mn-heading)] leading-snug break-words flex-1">
                                {idx + 1}. {lesson.title}
                              </span>
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              {lesson.estimatedDurationMinutes && (
                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border bg-[var(--mn-page)] border-[var(--mn-border)] text-[#0E7C86] dark:text-[#38C6D4] text-[9.5px] font-bold whitespace-nowrap">
                                  <Clock className="w-2.5 h-2.5 shrink-0" />
                                  <span>
                                    {lesson.estimatedDurationMinutes} {isAr ? 'د' : 'm'}
                                  </span>
                                </span>
                              )}

                              {isLocked ? (
                                <span className="w-6 h-6 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400">
                                  <Lock className="w-3 h-3" />
                                </span>
                              ) : isDone ? (
                                <span className="w-6 h-6 rounded-lg bg-[#0E7C86]/15 border border-[#0E7C86]/35 flex items-center justify-center">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4]" />
                                </span>
                              ) : (
                                <span className="w-6 h-6 rounded-lg bg-[#142B5F]/8 group-hover:bg-[#142B5F] text-[#142B5F] group-hover:text-white flex items-center justify-center transition-colors">
                                  <ChevronLeft className="w-3.5 h-3.5" />
                                </span>
                              )}
                            </div>
                          </button>
                        );
                      })}

                      {/* Module Quiz Row */}
                      {modQuizzes.map((quiz) => {
                        const qAttempts = attemptsByQuiz.get(quiz.id) ?? [];
                        const passed = qAttempts.find((a) => a.passed === true);
                        return (
                          <button
                            key={quiz.id}
                            type="button"
                            onClick={() => openQuizView(quiz.id)}
                            className="w-full group relative overflow-hidden flex items-center justify-between gap-2.5 py-2.5 pl-2.5 pr-3.5 rounded-xl border border-[#DFC276]/65 bg-[#FDFBF5] dark:bg-[#142B5F]/50 hover:border-[#0E7C86] shadow-2xs transition-all text-start cursor-pointer"
                          >
                            <div className="pointer-events-none absolute top-2 right-0 bottom-2 w-[3px] rounded-l-full bg-[#DFC276]" />
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <span className="w-7 h-7 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0">
                                <Award className="w-3.5 h-3.5" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <span className="text-[11px] sm:text-[11.5px] font-extrabold text-[#142B5F] dark:text-[#DFC276] block leading-snug">
                                  {quiz.title}
                                </span>
                              </div>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <span
                                className={`px-2 py-0.5 rounded-md border text-[9.5px] font-bold whitespace-nowrap ${
                                  passed
                                    ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                    : 'bg-white border-[#DFC276]/60 text-[#142B5F]'
                                }`}
                              >
                                {passed
                                  ? `${Math.round(passed.score ?? 100)}% ✓`
                                  : `≥ ${quiz.passingScore ?? 80}%`}
                              </span>
                              <span className="w-6 h-6 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center">
                                <ChevronLeft className="w-3.5 h-3.5" />
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Final Exam Card (Course-level Quizzes) */}
            {courseLevelQuizzes.map((quiz) => {
              const qAttempts = attemptsByQuiz.get(quiz.id) ?? [];
              const passed = qAttempts.find((a) => a.passed === true);
              const qCount = (questionsByQuiz.get(quiz.id) ?? []).length;
              return (
                <button
                  key={quiz.id}
                  type="button"
                  onClick={() => openQuizView(quiz.id)}
                  className="w-full group relative overflow-hidden rounded-xl border-2 border-[#DFC276]/75 bg-gradient-to-l from-[#FDFBF5] via-white to-[#F6F8FA] dark:from-[#142B5F]/75 dark:to-[#0E2448] py-3 pl-3 pr-4 flex items-center justify-between gap-2.5 shadow-xs hover:shadow-md transition-all text-start cursor-pointer"
                >
                  <div className="pointer-events-none absolute top-0 right-0 bottom-0 w-[4px] bg-gradient-to-b from-[#DFC276] via-[#C99E3D] to-[#142B5F]" />
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#142B5F] to-[#0E7C86] text-[#DFC276] flex items-center justify-center shrink-0 shadow-2xs">
                      <ShieldCheck className="w-4 h-4" />
                    </span>
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <span className="text-[12px] sm:text-[13px] font-extrabold text-[#142B5F] dark:text-[#DFC276] block leading-snug">
                        {quiz.title}
                      </span>
                      <span className="text-[10px] font-bold text-[#5C707C] dark:text-[#9BB4C7] block">
                        {qCount} {isAr ? 'سؤالاً' : 'questions'} •{' '}
                        {isAr
                          ? `النجاح المطلوب للشهادة ${quiz.passingScore ?? 80}% فأكثر`
                          : `Pass ${quiz.passingScore ?? 80}%+ for certificate`}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {passed ? (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-300 text-emerald-700 text-[10px] font-extrabold">
                        {Math.round(passed.score ?? 100)}% ✓
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-[#142B5F] text-[#DFC276] text-[10px] font-extrabold">
                        {isAr ? 'ابدأ الاختبار' : 'Start Exam'}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* 3. OFFICIAL CERTIFICATE ELIGIBILITY & BILINGUAL NAME CONFIRMATION CARD */}
        {!workspace.progress.completion && (
          <div ref={certificateSectionRef}>
            <section className="relative w-full bg-white dark:bg-[#10264A] rounded-none sm:rounded-2xl px-3 sm:px-5 py-4 border-y sm:border border-[#DFC276]/60 shadow-sm space-y-3.5 overflow-hidden">
              <div className="absolute top-0 inset-x-0 h-[2.5px] bg-gradient-to-r from-[#142B5F] via-[#DFC276] to-[#0E7C86]" />

              <div className="flex items-start gap-3">
                <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#142B5F] to-[#0E7C86] text-[#DFC276] flex items-center justify-center shrink-0 shadow-xs">
                  <Award className="w-5 h-5" />
                </span>
                <div className="min-w-0 flex-1 space-y-1">
                  <h2 className="text-[13px] sm:text-[14.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                    {canCompleteCourse
                      ? isAr
                        ? 'مبارك! أكملت جميع المتطلبات — أكّد اسمك لإصدار الشهادة الرسمية'
                        : 'Congratulations! Confirm Your Name to Issue Your Certificate'
                      : isAr
                        ? 'شهادة الإتمام الرسمية الموثّقة (عربي + إنجليزي)'
                        : 'Official Bilingual Certificate (Arabic + English)'}
                  </h2>
                  <p className="text-[11px] sm:text-[12px] font-medium text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                    {canCompleteCourse
                      ? isAr
                        ? 'تظهر الشهادة الرسمية باللغتين العربية والإنجليزية. راجع تهجئة اسمك في الحقلين أدناه بدقة (يمكنك تعديلها لتطابق جواز السفر) ثم اضغط إصدار الشهادة.'
                        : 'Your official certificate is bilingual (Arabic & English). Verify or edit both spellings below, then issue your certificate.'
                      : isAr
                        ? 'تُصدر الشهادة تلقائياً بختم رقمي ورمز تحقق QR فور إكمال جميع الدروس واجتياز الاختبارات بنسبة 80% فأكثر.'
                        : 'Issued automatically with a digital signature and QR code once all lessons (100%) and quizzes (80%+) are completed.'}
                  </p>
                </div>
              </div>

              {/* Compact Requirements Progress Pills */}
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 px-3 py-2 flex items-center justify-between">
                  <span className="text-[10.5px] sm:text-[11px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                    {isAr ? 'الدروس (100%)' : 'Lessons (100%)'}
                  </span>
                  <span
                    className={`text-[11.5px] font-extrabold ${
                      completedLessonsCount >= totalLessonsCount && totalLessonsCount > 0
                        ? 'text-emerald-600'
                        : 'text-[#142B5F] dark:text-white'
                    }`}
                  >
                    {completedLessonsCount}/{totalLessonsCount}
                  </span>
                </div>
                <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 px-3 py-2 flex items-center justify-between">
                  <span className="text-[10.5px] sm:text-[11px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">
                    {isAr ? 'الاختبارات (≥ 80%)' : 'Quizzes (≥ 80%)'}
                  </span>
                  <span
                    className={`text-[11.5px] font-extrabold ${
                      passedQuizzesCount >= totalQuizzesCount && totalQuizzesCount > 0
                        ? 'text-emerald-600'
                        : 'text-[#142B5F] dark:text-white'
                    }`}
                  >
                    {passedQuizzesCount}/{totalQuizzesCount}
                  </span>
                </div>
              </div>

              {/* Bilingual Name Confirmation Form (Always visible when eligible, or toggleable early) */}
              {(canCompleteCourse || showNameEditorEarly) ? (
                <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#0E7C86]/25 p-3.5 space-y-3">
                  <div className="flex items-center gap-2 text-[11.5px] font-extrabold text-[#142B5F] dark:text-[#DFC276]">
                    <Languages className="w-4 h-4 text-[#0E7C86]" />
                    <span>
                      {isAr
                        ? 'تأكيد اسم الطالب في الشهادة باللغتين (العربية والإنجليزية)'
                        : 'Confirm Bilingual Student Name (Arabic & English)'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <label className="block space-y-1">
                      <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-[#E2ECF4] flex items-center justify-between">
                        <span>{isAr ? 'الاسم الكامل بالعربية' : 'Full Name (Arabic)'}</span>
                        {nameAutoHint.arAuto && (
                          <span className="text-[9.5px] font-bold text-[#0E7C86]">
                            {isAr ? 'ترجمة تلقائية — يمكنك التعديل' : 'Auto — editable'}
                          </span>
                        )}
                      </span>
                      <input
                        type="text"
                        dir="rtl"
                        maxLength={120}
                        value={certNameAr}
                        onChange={(e) => {
                          setCertNameAr(e.target.value);
                          setNameAutoHint((h) => ({ ...h, arAuto: false }));
                        }}
                        placeholder="مثال: وجدان جميل السروري"
                        className="w-full rounded-xl border border-[#142B5F]/20 bg-white dark:bg-[#10264A] px-3 py-2 text-xs font-bold text-[#142B5F] dark:text-white focus:border-[#0E7C86] focus:outline-none"
                      />
                    </label>

                    <label className="block space-y-1">
                      <span className="text-[10.5px] font-bold text-[#142B5F] dark:text-[#E2ECF4] flex items-center justify-between">
                        <span>{isAr ? 'الاسم الكامل بالإنجليزية (Passport)' : 'Full Name (English)'}</span>
                        {nameAutoHint.enAuto && (
                          <span className="text-[9.5px] font-bold text-[#0E7C86]">
                            {isAr ? 'ترجمة تلقائية — يمكنك التعديل' : 'Auto — editable'}
                          </span>
                        )}
                      </span>
                      <input
                        type="text"
                        dir="ltr"
                        maxLength={120}
                        value={certNameEn}
                        onChange={(e) => {
                          setCertNameEn(e.target.value);
                          setNameAutoHint((h) => ({ ...h, enAuto: false }));
                        }}
                        placeholder="e.g. Wegdan Gamil Al-Srory"
                        className="w-full rounded-xl border border-[#142B5F]/20 bg-white dark:bg-[#10264A] px-3 py-2 text-xs font-bold text-[#142B5F] dark:text-white focus:border-[#0E7C86] focus:outline-none"
                      />
                    </label>
                  </div>

                  {canCompleteCourse && (
                    <button
                      type="button"
                      disabled={busy || !certNameAr.trim() || !certNameEn.trim()}
                      onClick={() => void completeCourse()}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-5 py-3 text-xs sm:text-sm font-extrabold text-white shadow-md hover:opacity-95 cursor-pointer disabled:opacity-50"
                    >
                      <Sparkles className="w-4 h-4 text-[#DFC276]" />
                      <span>
                        {busy
                          ? isAr
                            ? 'جارٍ اعتماد الإكمال وإصدار الشهادة…'
                            : 'Issuing your official certificate…'
                          : isAr
                            ? 'إتمام الدورة وإصدار شهادتي الرسمية الآن'
                            : 'Complete Course & Issue Official Certificate'}
                      </span>
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setShowNameEditorEarly(true)}
                  className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:underline cursor-pointer"
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>
                    {isAr
                      ? 'مراجعة أو تخصيص اسمك بالعربية والإنجليزية للشهادة مسبقاً'
                      : 'Review or customize your bilingual certificate name in advance'}
                  </span>
                </button>
              )}
            </section>
          </div>
        )}
      </div>
    </div>,
  );
}
