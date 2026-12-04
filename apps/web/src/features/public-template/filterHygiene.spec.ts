import { describe, expect, it } from 'vitest';
import {
  isCleanFilterOption,
  localizeEmploymentTypeLabel,
  rankAcademicFieldPopularity,
  rankCoursePlatformPrestige,
  rankExamFame,
  rankMajorPopularity,
} from './filterHygiene';

describe('filterHygiene & prestige ranking', () => {
  it('filters out URLs, pure numbers, years, UUIDs, internal codes, and long prose', () => {
    expect(isCleanFilterOption('https://example.org/apply')).toBe(false);
    expect(isCleanFilterOption('www.university.edu')).toBe(false);
    expect(isCleanFilterOption('2026/2027')).toBe(false);
    expect(isCleanFilterOption('123456')).toBe(false);
    expect(isCleanFilterOption('MJR-0001')).toBe(false);
    expect(isCleanFilterOption('INS-USA-0123')).toBe(false);
    expect(isCleanFilterOption('550e8400-e29b-41d4-a716-446655440000')).toBe(false);
    expect(isCleanFilterOption('**الدكتوراه — الآداب والعلوم الإنسانية**')).toBe(false);
    expect(isCleanFilterOption('هذه جملة وصفية طويلة جداً لا تصلح أن تكون خيار فلترة داخل القائمة')).toBe(false);

    expect(isCleanFilterOption('الطب البشري')).toBe(true);
    expect(isCleanFilterOption('الذكاء الاصطناعي')).toBe(true);
    expect(isCleanFilterOption('Harvard CS50')).toBe(true);
    expect(isCleanFilterOption('المملكة العربية السعودية')).toBe(true);
  });

  it('orders majors by student demand (Medicine, AI, CS ahead of niche fields)', () => {
    const sample = ['علم الآثار', 'علوم الحاسوب', 'الذكاء الاصطناعي', 'الطب البشري', 'الهندسة المدنية'];
    const sorted = [...sample].sort((a, b) => rankMajorPopularity(a) - rankMajorPopularity(b));
    expect(sorted.slice(0, 4)).toEqual([
      'الطب البشري',
      'الذكاء الاصطناعي',
      'علوم الحاسوب',
      'الهندسة المدنية',
    ]);
  });

  it('orders course platforms by global prestige (Harvard, Microsoft, Google, Stanford first)', () => {
    const platforms = ['Local Site X', 'Google Cloud Skills', 'Harvard CS50', 'Microsoft Learn', 'Stanford Medicine'];
    const sorted = [...platforms].sort(
      (a, b) => rankCoursePlatformPrestige(a) - rankCoursePlatformPrestige(b),
    );
    expect(sorted).toEqual([
      'Harvard CS50',
      'Microsoft Learn',
      'Google Cloud Skills',
      'Stanford Medicine',
      'Local Site X',
    ]);
  });

  it('orders international exams strictly by global fame (IELTS, TOEFL iBT, Duolingo, SAT, GRE, GMAT)', () => {
    const slugs = ['enem-brazil', 'sat', 'duolingo-english-test', 'ielts', 'gre', 'toefl-ibt', 'gmat'];
    const sorted = [...slugs].sort((a, b) => rankExamFame(a) - rankExamFame(b));
    expect(sorted).toEqual([
      'ielts',
      'toefl-ibt',
      'duolingo-english-test',
      'sat',
      'gre',
      'gmat',
      'enem-brazil',
    ]);
  });

  it('orders academic fields by prestige and localizes raw employment enums', () => {
    expect(rankAcademicFieldPopularity('الطب والعلوم الطبية الأساسية')).toBeLessThan(
      rankAcademicFieldPopularity('الخدمات'),
    );
    expect(localizeEmploymentTypeLabel('FULL_TIME')).toBe('دوام كامل');
    expect(localizeEmploymentTypeLabel('PART_TIME')).toBe('دوام جزئي');
    expect(localizeEmploymentTypeLabel('INTERNSHIP')).toBe('تدريب مهني');
  });
});
