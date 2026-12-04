import React, { useEffect, useState } from 'react';
import { BookOpen, ChevronLeft, GraduationCap } from 'lucide-react';
import { ApiClient, type PublicCourseDto } from '../../../api/client';
import type { Exam } from '../types';
import { MajorSectionHeader } from './modal/MajorDetailPrimitives';

interface ExamRelatedCoursesCardProps {
  exam: Exam;
  locale: 'ar' | 'en';
  onOpenCourse?: (courseSlugOrId: string) => void;
  onBrowseRelatedCourses?: (searchTerm: string) => void;
}

const examCoursesCache = new Map<string, PublicCourseDto[]>();

function resolveExamSearchKeyword(exam: Exam): string {
  const candidates = [exam.nameEn, exam.name, exam.slug]
    .map((v) => (v || '').trim())
    .filter(Boolean);
  for (const raw of candidates) {
    const shortMatch = raw.match(/\b(IELTS|TOEFL|GRE|GMAT|SAT|ACT|HSK|DELF|DALF|TestDaF|JLPT|TOPIK|PTE|Duolingo|OET|MCAT|LSAT|CSCA)\b/i);
    if (shortMatch) return shortMatch[1].toUpperCase();
  }
  return candidates[0] || '';
}

export const ExamRelatedCoursesCard: React.FC<ExamRelatedCoursesCardProps> = ({
  exam,
  locale,
  onOpenCourse,
  onBrowseRelatedCourses,
}) => {
  const keyword = resolveExamSearchKeyword(exam);
  const cacheKey = `${locale}:${exam.ownerId || exam.id}:${keyword}`;
  const [courses, setCourses] = useState<PublicCourseDto[]>(() => examCoursesCache.get(cacheKey) ?? []);
  const [loading, setLoading] = useState(() => !examCoursesCache.has(cacheKey));

  useEffect(() => {
    if (examCoursesCache.has(cacheKey)) {
      setCourses(examCoursesCache.get(cacheKey) ?? []);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void (async () => {
      try {
        let matched: PublicCourseDto[] = [];
        if (exam.ownerId) {
          const linked = await ApiClient.getCourses(
            { internationalTestId: exam.ownerId, limit: 4 },
            locale,
          ).catch(() => null);
          if (linked?.data?.length) matched = linked.data;
        }
        if (matched.length === 0 && keyword) {
          const bySearch = await ApiClient.getCourses(
            { search: keyword, limit: 4 },
            locale,
          ).catch(() => null);
          if (bySearch?.data?.length) matched = bySearch.data;
        }
        if (!cancelled) {
          examCoursesCache.set(cacheKey, matched);
          setCourses(matched);
          setLoading(false);
        }
      } catch {
        if (!cancelled) {
          setCourses([]);
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [cacheKey, exam.ownerId, keyword, locale]);

  if (!loading && courses.length === 0 && !onBrowseRelatedCourses) return null;

  return (
    <section
      aria-label={locale === 'en' ? 'Preparation courses' : 'دورات التحضير المرتبطة بالاختبار'}
      className="relative overflow-hidden rounded-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] p-3.5 sm:p-4 shadow-[0_2px_10px_rgba(20,43,95,0.04)] mn-panel font-['Cairo',sans-serif]"
    >
      <div className="flex items-center justify-between gap-2 mb-3">
        <MajorSectionHeader
          icon={BookOpen}
          title={locale === 'en' ? 'Related Preparation Courses' : 'دورات التحضير المرتبطة بالاختبار'}
        />
        {onBrowseRelatedCourses && keyword && (
          <button
            type="button"
            onClick={() => onBrowseRelatedCourses(keyword)}
            className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-[#0E7C86]/30 dark:border-[#38C6D4]/35 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-gradient-to-l hover:from-[#142B5F] hover:to-[#0E7C86] hover:text-white hover:border-transparent px-2.5 py-1.5 text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] transition-all cursor-pointer"
          >
            <span>{locale === 'en' ? 'Browse all' : 'جميع الدورات'}</span>
            <ChevronLeft className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276]" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[0, 1].map((idx) => (
            <div
              key={idx}
              className="h-[74px] animate-pulse rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/20 bg-[#F6F8FA] dark:bg-[#0B1529]/70"
            />
          ))}
        </div>
      ) : courses.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {courses.slice(0, 4).map((course) => {
            const title = course.displayName || course.canonicalName;
            const provider = course.platformName || course.providerName || (locale === 'en' ? 'Global Course' : 'دورة تدريبية');
            return (
              <button
                key={course.publicId || course.slug}
                type="button"
                onClick={() => onOpenCourse?.(course.slug || course.publicId)}
                className="group w-full text-start flex items-center justify-between gap-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 dark:hover:border-[#38C6D4]/45 p-2.5 sm:p-3 transition-all cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white flex items-center justify-center shrink-0 shadow-2xs">
                    <GraduationCap className="w-4 h-4 text-[#DFC276]" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h4 className="text-[11px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] leading-snug line-clamp-2 transition-colors">
                      {title}
                    </h4>
                    <p className="mt-0.5 text-[10px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] truncate">
                      {provider}
                    </p>
                  </div>
                </div>
                <ChevronLeft className="w-4 h-4 text-[#0E7C86] dark:text-[#DFC276] shrink-0 group-hover:-translate-x-0.5 transition-transform" />
              </button>
            );
          })}
        </div>
      ) : (
        <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <p className="text-[11px] font-semibold text-[#5C707C] dark:text-[#9BB4C7]">
            {locale === 'en'
              ? `Explore published training courses to prepare for ${keyword || exam.name}.`
              : `استكشف الدورات التدريبية المنشورة للاستعداد لاختبار ${keyword || exam.name}.`}
          </p>
          {onBrowseRelatedCourses && (
            <button
              type="button"
              onClick={() => onBrowseRelatedCourses(keyword || exam.name)}
              className="shrink-0 inline-flex items-center justify-center gap-1 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] px-3 py-1.5 text-[10.5px] font-bold text-white cursor-pointer"
            >
              <span>{locale === 'en' ? 'Open Courses' : 'تصفح دورات التحضير'}</span>
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      )}
    </section>
  );
};
