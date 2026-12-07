import type { CourseDto } from './entities/Course';
export const COURSE_SOURCE_FACT_KEYS = ['directCourseUrl','externalProviderId','originalSourceTitle','sourceImportRecordId','sourceUrl','officialSourceUrl','accessType','isStudyFree','isFreeCertificate','certificateType','certificateAvailable','learningLanguageRaw','learningLanguage','studyLevelRaw','studyDurationRaw','studyDuration','shortCourseTopicsRaw'] as const;
export function courseSourceFacts(course: CourseDto): Record<string, string|boolean|null> {
  return Object.fromEntries(COURSE_SOURCE_FACT_KEYS.map(key => [key, course[key as keyof CourseDto] ?? null])) as Record<string,string|boolean|null>;
}
/** Default minimum passing percentage across course exams to earn an official certificate. */
export const DEFAULT_CERTIFICATE_PASSING_SCORE = 80;

export interface CourseAssessmentScoreEvaluation {
  requiredQuizCount: number;
  passedQuizCount: number;
  averageScore: number | null;
  minimumScoreRequired: number;
  meetsScoreThreshold: boolean;
}

/** A course with approved, active quizzes cannot opt out of them through editorial JSON. */
export function requiredCompletionQuizIds(quizzes: readonly {id:string;status:string}[], legacyAssessmentRequired: unknown): string[] {
  const ids = quizzes.filter(quiz=>quiz.status !== 'ARCHIVED').map(quiz=>quiz.id);
  if (legacyAssessmentRequired === true && !ids.length) throw new Error('COURSE_ASSESSMENT_REQUIRED_BUT_MISSING');
  return ids;
}

/**
 * Evaluates exam pass rate and average score for certificate-eligible courses.
 * Requires every required quiz to be passed and, when numeric scores are recorded,
 * an average score meeting `minimumScoreRequired` (default 80%).
 */
export function evaluateCourseCertificateAssessments(
  requiredQuizzes: readonly { id: string; passingScore?: number | null }[],
  attempts: readonly { quizId: string; passed?: boolean | null; score?: number | null }[],
  minimumScoreRequired = DEFAULT_CERTIFICATE_PASSING_SCORE,
): CourseAssessmentScoreEvaluation {
  if (!requiredQuizzes.length) {
    return {
      requiredQuizCount: 0,
      passedQuizCount: 0,
      averageScore: null,
      minimumScoreRequired,
      meetsScoreThreshold: true,
    };
  }
  let passedQuizCount = 0;
  const bestScores: number[] = [];
  for (const quiz of requiredQuizzes) {
    const passedAttempts = attempts.filter(
      (attempt) => attempt.quizId === quiz.id && attempt.passed === true,
    );
    if (passedAttempts.length > 0) {
      passedQuizCount += 1;
      const numeric = passedAttempts
        .map((attempt) => attempt.score)
        .filter((score): score is number => typeof score === 'number' && Number.isFinite(score));
      if (numeric.length > 0) {
        bestScores.push(Math.max(...numeric));
      }
    }
  }
  const averageScore =
    bestScores.length === requiredQuizzes.length
      ? Math.round((bestScores.reduce((sum, s) => sum + s, 0) / bestScores.length) * 100) / 100
      : null;
  const meetsScoreThreshold =
    passedQuizCount === requiredQuizzes.length &&
    (averageScore === null || averageScore >= minimumScoreRequired);
  return {
    requiredQuizCount: requiredQuizzes.length,
    passedQuizCount,
    averageScore,
    minimumScoreRequired,
    meetsScoreThreshold,
  };
}
