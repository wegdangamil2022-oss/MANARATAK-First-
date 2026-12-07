import { describe, expect, it, vi } from 'vitest';
import {
  CourseAccessType,
  CourseCompletionStatus,
  CourseEnrollmentStatus,
  CourseImportCompletenessState,
  CourseLessonType,
  CourseOriginType,
  CourseStatus,
} from '@manaratak/domain';
import { CourseProgressUseCases } from '../../src/courses/use-cases/CourseProgressUseCases';

function createHarness(attempts: Array<{ quizId: string; passed: boolean; score: number }>) {
  const outboxPayloads: unknown[] = [];
  const atomic = {
    execute: vi.fn(async (def: any, mutation: (ctx: any) => Promise<unknown>) => {
      outboxPayloads.push(def.outbox?.payload);
      return mutation({ boundaryId: 'tx-cert-80', transactionClient: {} });
    }),
  } as any;

  const course = {
    id: 'course-cert-1',
    publicId: 'CRS-CERT-1',
    slug: 'research-writing',
    canonicalName: 'research writing',
    canonicalDedupKey: 'native:research-writing',
    displayName: 'مهارات البحث العلمي والكتابة الأكاديمية',
    version: 1,
    accessType: CourseAccessType.FREE_CERTIFICATE,
    originType: CourseOriginType.NATIVE_MANARATAK_COURSE,
    directCourseUrl: '/courses/research-writing',
    status: CourseStatus.PUBLISHED,
    completenessStatus: CourseImportCompletenessState.COMPLETE,
    certificateAvailable: true,
    optionalFields: {
      completionCriteria: { minimumProgress: 100, assessmentRequired: true },
    },
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const curriculum = {
    modules: [{ id: 'm1', courseId: course.id, title: 'الوحدة 1', position: 1, status: 'PUBLISHED' }],
    lessons: [
      { id: 'l1', courseId: course.id, moduleId: 'm1', title: 'الدرس 1', lessonType: CourseLessonType.ARTICLE, position: 1, status: 'PUBLISHED' },
    ],
    assets: [],
    quizzes: [
      { id: 'q1', courseId: course.id, moduleId: 'm1', title: 'اختبار 1', passingScore: 60, position: 1, status: 'PUBLISHED' },
      { id: 'q2', courseId: course.id, moduleId: 'm1', title: 'اختبار 2', passingScore: 60, position: 2, status: 'PUBLISHED' },
    ],
    questionBanks: [],
    questions: [],
  };

  const courseRepo: any = { findById: vi.fn().mockResolvedValue(course) };
  const curriculumRepo: any = {
    getCurriculumSnapshot: vi.fn().mockResolvedValue(curriculum),
    getLearningVersion: vi.fn().mockResolvedValue({ course, curriculum }),
  };
  const progressRepo: any = {
    withTransaction: () => progressRepo,
    findEnrollment: vi.fn().mockResolvedValue({
      id: 'enr-1',
      courseId: course.id,
      studentReferenceId: 'student-1',
      status: CourseEnrollmentStatus.ACTIVE,
      progressPercentage: 100,
      enrolledAt: new Date('2026-12-01T00:00:00Z'),
    }),
    findCompletion: vi.fn().mockResolvedValue(null),
    listQuizAttempts: vi.fn().mockResolvedValue(attempts),
    lockEnrollment: vi.fn(),
    completeCourse: vi.fn().mockResolvedValue({ id: 'comp-1' }),
    markEnrollmentCompleted: vi.fn(),
    getStudentProgressSnapshot: vi.fn().mockResolvedValue({
      enrollment: { id: 'enr-1', status: CourseEnrollmentStatus.COMPLETED, progressPercentage: 100 },
      lessons: [],
      quizAttempts: attempts,
      completion: { id: 'comp-1', eligibleForCertificate: true },
    }),
  };

  return {
    uc: new CourseProgressUseCases(courseRepo, curriculumRepo, progressRepo, undefined, undefined, atomic),
    progressRepo,
    outboxPayloads,
  };
}

describe('Course certificate 80% exam passing threshold', () => {
  it('blocks completion when average exam score is below 80% on a certificate course', async () => {
    const h = createHarness([
      { quizId: 'q1', passed: true, score: 70 },
      { quizId: 'q2', passed: true, score: 80 },
    ]);
    await expect(h.uc.completeCourse('course-cert-1', 'student-1')).rejects.toThrow(
      'COURSE_CERTIFICATE_SCORE_BELOW_THRESHOLD:75:80',
    );
    expect(h.progressRepo.completeCourse).not.toHaveBeenCalled();
  });

  it('issues certificate-ready completion with achieved score and grade when exam average is >= 80%', async () => {
    const h = createHarness([
      { quizId: 'q1', passed: true, score: 85 },
      { quizId: 'q2', passed: true, score: 95 },
    ]);
    await h.uc.completeCourse('course-cert-1', 'student-1');

    expect(h.progressRepo.completeCourse).toHaveBeenCalledWith(
      expect.objectContaining({
        status: CourseCompletionStatus.CERTIFICATE_SIGNAL_READY,
        eligibleForCertificate: true,
        metadata: expect.objectContaining({
          assessmentScore: 90,
          assessmentGrade: '90%',
          passingScoreRequired: 80,
        }),
      }),
    );
    expect(h.outboxPayloads[0]).toMatchObject({
      eligibleForCertificate: true,
      assessmentScore: 90,
      assessmentGrade: '90%',
      passingScoreRequired: 80,
    });
  });
});
