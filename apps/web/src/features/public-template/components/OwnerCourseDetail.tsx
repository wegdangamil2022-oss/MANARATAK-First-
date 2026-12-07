import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ApiClient } from '../../../api/client';
import {
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  DollarSign,
  ExternalLink,
  GraduationCap,
  Heart,
  Layers3,
  ListChecks,
  PlayCircle,
  QrCode,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import type { Course } from '../types';
import { courseLearnerPath } from '../courseLearningNavigation';
import { DetailBackButton } from './DetailUi';

const SECTION_CARD_CLASS =
  "relative w-full bg-white dark:bg-[#10264A] rounded-2xl p-3.5 sm:p-4 md:p-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden font-['Cairo',sans-serif] mn-panel";

function CourseDetailSectionHeader({
  id,
  icon: Icon,
  title,
  dir = 'rtl',
}: {
  id: string;
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  dir?: 'rtl' | 'ltr';
}) {
  const underlineGradient =
    dir === 'ltr'
      ? 'bg-[linear-gradient(90deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(90deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]'
      : 'bg-[linear-gradient(270deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]';

  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/32 dark:via-[#DFC276]/35 to-transparent"
      />
      <div id={id} className="scroll-mt-24 flex items-center gap-2 md:gap-2.5 mb-3 md:mb-3.5">
        <span
          aria-hidden="true"
          className="relative overflow-hidden w-6.5 h-6.5 md:w-7.5 md:h-7.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(20,43,95,0.2)]"
        >
          <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 bg-[#DFC276] rounded-bl-[4px]" />
          <Icon className="w-3.25 h-3.25 md:w-3.75 md:h-3.75 relative z-10 text-[#DFC276]" />
        </span>
        <span className="inline-flex flex-col items-start min-w-0">
          <h3 className="text-[12.5px] sm:text-[13.5px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug tracking-tight">
            {title}
          </h3>
          <span
            aria-hidden="true"
            className={`w-full min-w-[64px] h-[1.5px] mt-1 rounded-full ${underlineGradient}`}
          />
        </span>
      </div>
    </>
  );
}

export function OwnerCourseDetail({
  course,
  onBack,
  onStartStudy,
  isFavorite = false,
  onToggleFavorite,
  dataMode = 'api',
}: {
  course: Course;
  dataMode?: 'api' | 'prototype';
  track: 'native' | 'paid';
  isFavorite?: boolean;
  onToggleFavorite?: () => void;
  onBack: () => void;
  onStartStudy?: () => void;
}) {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  const isEn = language === 'en';
  const { locale = 'ar' } = useParams<{ locale?: string }>();
  const [hydratedMeta, setHydratedMeta] = useState<{
    lessonsCount?: number | null;
    courseModules?: Array<{ title: string; description: string }>;
  } | null>(null);

  useEffect(() => {
    setHydratedMeta(null);
    if (dataMode === 'prototype') return;
    if (!course.slug || (course.lessonsCount && course.courseModules?.length)) return;
    let active = true;
    ApiClient.getCourseBySlug(course.slug, isEn ? 'en' : 'ar')
      .then((dto) => {
        if (!active) return;
        setHydratedMeta({
          lessonsCount: dto.lessonsCount ?? null,
          courseModules: dto.curriculumModules,
        });
      })
      .catch(() => {
        // Non-blocking enrichment
      });
    return () => {
      active = false;
    };
  }, [course.slug, course.lessonsCount, course.courseModules?.length, dataMode, isEn]);

  const effectiveLessonsCount = course.lessonsCount ?? hydratedMeta?.lessonsCount ?? null;
  const effectiveModules =
    course.courseModules && course.courseModules.length > 0
      ? course.courseModules
      : hydratedMeta?.courseModules;
  const learnerPath = courseLearnerPath(course, locale);

  const handleStartStudy = () => {
    if (onStartStudy) onStartStudy();
  };

  const renderPrimaryCta = (compact = false) => {
    const cls = `${
      compact ? 'px-4 py-2 text-[11px] sm:text-xs' : 'w-full py-3 md:py-3.5 px-5 text-[12px] sm:text-[13px] md:text-[14px]'
    } inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] hover:opacity-95 text-white font-extrabold shadow-[0_4px_14px_rgba(20,43,95,0.2)] transition-all active:scale-[0.98] cursor-pointer`;

    if (dataMode === 'prototype' && onStartStudy) {
      return (
        <button type="button" onClick={handleStartStudy} className={cls}>
          <PlayCircle className="w-4 h-4 text-[#DFC276]" />
          <span>{publicT('public_study_the_course_now')}</span>
        </button>
      );
    }
    if (learnerPath) {
      return (
        <Link to={learnerPath} className={cls}>
          <PlayCircle className="w-4 h-4 text-[#DFC276]" />
          <span>{publicT('public_study_the_course_now')}</span>
        </Link>
      );
    }
    if (course.originType === 'EXTERNAL_LINKED_COURSE' && course.directCourseUrl) {
      return (
        <a href={course.directCourseUrl} target="_blank" rel="noreferrer" className={cls}>
          <ExternalLink className="w-4 h-4 text-[#DFC276]" />
          <span>{publicT('public_study_the_course_now')}</span>
        </a>
      );
    }
    return (
      <button type="button" onClick={handleStartStudy} className={cls}>
        <PlayCircle className="w-4 h-4 text-[#DFC276]" />
        <span>{publicT('public_study_the_course_now')}</span>
      </button>
    );
  };

  const quickStats = [
    {
      icon: Clock,
      label: publicT('public_total_duration'),
      value:
        course.duration ||
        (course.ownerId ? publicT('public_not_specified_3') : publicT('public_25_hours')),
    },
    {
      icon: BookOpen,
      label: publicT('public_lectures_2'),
      value: effectiveLessonsCount
        ? publicT('public_lecture_count', { v0: effectiveLessonsCount })
        : course.ownerId
          ? publicT('public_review_the_course_syllabus')
          : publicT('public_8_lectures'),
    },
    {
      icon: GraduationCap,
      label: publicT('public_level'),
      value: course.level || publicT('public_all_levels_2'),
    },
    {
      icon: DollarSign,
      label: publicT('public_fees_2'),
      value: course.isFree ? publicT('public_available_to_everyone') : publicT('public_paid'),
      accent: true,
    },
  ];

  return (
    <div
      className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto pt-0 pb-16 text-start font-['Cairo',sans-serif] animate-in fade-in duration-200 bg-[#F6F8FA] dark:bg-[#09152F] min-h-screen mn-panel"
      dir={publicDir}
    >
      {/* 1. TOP CURVED HERO (Matches Scholarship & IELTS Detail Language) */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute top-2.5 left-2.5 md:top-3.5 md:left-4 z-30 flex flex-col md:flex-row items-center gap-1.5 md:gap-2 scale-85 md:scale-100 origin-top-left">
          <DetailBackButton onBack={onBack} mode="back" />
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onToggleFavorite?.();
            }}
            className="mn-detail-close transition-all active:scale-95 cursor-pointer"
            aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            title={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          >
            <Heart
              className={`h-3.5 w-3.5 md:h-4 md:w-4 ${
                isFavorite
                  ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#34BFC9] dark:text-[#34BFC9]'
                  : 'text-[#142B5F] dark:text-[#EDF5F5]'
              }`}
            />
          </button>
        </div>

        <div className="relative w-full h-[126px] sm:h-[136px] md:h-[158px]">
          <svg
            viewBox="0 0 500 120"
            preserveAspectRatio="none"
            className="w-full h-full absolute inset-0 block"
          >
            <defs>
              <linearGradient id="ownerCourseHeroNavyRight" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#142B5F" />
                <stop offset="52%" stopColor="#153B75" />
                <stop offset="100%" stopColor="#0E7C86" />
              </linearGradient>
            </defs>

            <path d="M 0,0 L 500,0 L 500,96 Q 250,116 0,96 Z" fill="url(#ownerCourseHeroNavyRight)" />

            <g opacity="0.18">
              <path
                d="M -50,30 Q 120,-10 260,35 T 550,20"
                stroke="#DFC276"
                strokeWidth="1.25"
                fill="none"
              />
              <path
                d="M -30,64 Q 150,24 320,58 T 560,38"
                stroke="#DFC276"
                strokeWidth="0.9"
                fill="none"
              />
              <circle cx="42" cy="24" r="1.4" fill="#DFC276" />
              <circle cx="58" cy="18" r="1" fill="#DFC276" />
              <circle cx="448" cy="22" r="1.4" fill="#DFC276" />
              <circle cx="462" cy="36" r="1" fill="#DFC276" />
            </g>

            <path
              d="M 0,96 Q 250,116 500,96"
              fill="none"
              stroke="#DFC276"
              strokeOpacity="0.68"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>

          <div
            className="absolute inset-0 flex items-center gap-3 md:gap-4 px-4 sm:px-6 md:px-8 pt-1 pb-4 z-10"
            dir={publicDir}
          >
            <div className="w-11 h-11 md:w-14 md:h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-[#DFC276]/45 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.18)] shrink-0">
              <GraduationCap className="w-6 h-6 md:w-7 md:h-7 text-[#DFC276]" strokeWidth={1.85} />
            </div>

            <div className="flex flex-col text-start min-w-0 flex-1 pl-10 sm:pl-12 md:pl-20">
              <span className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10.5px] md:text-[11px] font-bold text-[#DFC276]">
                <Sparkles className="w-3 h-3 shrink-0" />
                <span>{publicT('public_presented_by_manaratak')}</span>
              </span>
              <h1
                className="text-[14px] sm:text-[15.5px] md:text-xl lg:text-2xl font-extrabold text-white leading-snug line-clamp-2 break-words drop-shadow-2xs mt-0.5"
                data-mn-design="827f35e03a"
              >
                {course.title}
              </h1>
              {course.titleEn && (
                <p className="text-[10px] sm:text-[11px] md:text-xs font-semibold text-[#DDEFF2] mt-0.5 tracking-wide truncate">
                  {course.titleEn}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. MAIN CONTENT BODY */}
      <div className="px-2 sm:px-3 md:px-5 space-y-3 md:space-y-4 z-20 relative -mt-2 sm:-mt-2.5 md:mt-2">
        {/* Quick Info 4-Card Strip */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2 md:gap-3">
          {quickStats.map((stat) => {
            const StatIcon = stat.icon;
            return (
              <div
                key={stat.label}
                className="bg-white dark:bg-[#10264A] rounded-2xl p-2.5 sm:p-3 md:p-3.5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_10px_rgba(20,43,95,0.04)] flex items-center gap-2.5 min-w-0"
              >
                <span className="w-8 h-8 md:w-9 md:h-9 rounded-xl bg-[#142B5F]/8 dark:bg-[#DFC276]/15 border border-[#142B5F]/15 dark:border-[#DFC276]/40 text-[#142B5F] dark:text-[#DFC276] flex items-center justify-center shrink-0">
                  <StatIcon className="w-4 h-4 md:w-4.5 md:h-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <span className="block text-[9.5px] sm:text-[10.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] truncate">
                    {stat.label}
                  </span>
                  <strong
                    className={`block text-[11px] sm:text-[12px] md:text-[13px] font-extrabold truncate mt-0.5 ${
                      stat.accent
                        ? 'text-[#0E7C86] dark:text-[#38C6D4]'
                        : 'text-[#142B5F] dark:text-[#F1F5F9]'
                    }`}
                  >
                    {stat.value}
                  </strong>
                </div>
              </div>
            );
          })}
        </div>

        {/* Certificate Eligibility + Top Quick CTA Strip */}
        <section className={SECTION_CARD_CLASS}>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-[#142B5F] via-[#DFC276] to-[#0E7C86]"
          />
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
            <div className="flex items-start gap-2.5 sm:gap-3 min-w-0">
              <span className="w-9 h-9 md:w-10 md:h-10 rounded-xl bg-gradient-to-br from-[#142B5F] via-[#153B75] to-[#0E7C86] text-[#DFC276] flex items-center justify-center shrink-0 shadow-xs">
                <Award className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-[12.5px] sm:text-[13.5px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                  {course.certificateAvailable
                    ? isEn
                      ? 'Official Verified MANARATAK Certificate Included'
                      : 'تمنح شهادة إتمام رسمية موثّقة من منصة منارتك'
                    : isEn
                      ? 'Self-Paced MANARATAK Course'
                      : 'دورة تدريبية ذاتية على منصة منارتك'}
                </h2>
                <p className="mt-0.5 text-[10.5px] sm:text-[11.5px] md:text-[12.5px] font-semibold text-[#5C707C] dark:text-[#9BB4C7] leading-relaxed">
                  {course.certificateAvailable
                    ? isEn
                      ? 'Complete 100% of lessons and score 80%+ across course exams to automatically unlock your QR-verified certificate in your student account.'
                      : 'أكمل 100% من المحاضرات واجتز الاختبارات بنسبة 80% فأكثر للحصول تلقائياً على شهادتك الرسمية الموقّعة والموثّقة برمز QR في حسابك.'
                    : publicT('public_no_certificate_is_enabled_for_this_course')}
                </p>
                {course.certificateAvailable && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DDEFF2]/70 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/20 text-[9.5px] sm:text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>{isEn ? '100% Lesson Progress' : 'إكمال الدروس 100%'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#FDFBF5] dark:bg-[#142B5F]/60 border border-[#DFC276]/60 text-[9.5px] sm:text-[10.5px] font-bold text-[#142B5F] dark:text-[#DFC276]">
                      <ShieldCheck className="w-3 h-3 text-[#C99E3D]" />
                      <span>{isEn ? '80%+ Exam Pass Score' : 'اجتياز الاختبارات ≥ 80%'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/12 text-[9.5px] sm:text-[10.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5]">
                      <QrCode className="w-3 h-3 text-[#0E7C86]" />
                      <span>{isEn ? 'Instant QR Verification' : 'تحقق فوري عبر QR'}</span>
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="shrink-0">{renderPrimaryCta(true)}</div>
          </div>
        </section>

        {/* Overview / Description */}
        {course.description && (
          <section className={SECTION_CARD_CLASS}>
            <CourseDetailSectionHeader
              id="course-description-header"
              icon={BookOpen}
              title={publicT('public_course_overview')}
              dir={publicDir}
            />
            <div className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 ps-4 pe-3.5 py-3">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 start-0 bottom-2.5 w-[3px] rounded-e-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86]"
              />
              <p className="text-[11.5px] sm:text-[12.5px] md:text-[13.5px] font-semibold text-[#203442] dark:text-[#E2ECF4] leading-[1.9] whitespace-pre-wrap">
                {course.description}
              </p>
            </div>
          </section>
        )}

        {/* Course Content Summary (IELTS / Cultural Exchange nested cards) */}
        {course.courseContent && (
          <section className={SECTION_CARD_CLASS}>
            <CourseDetailSectionHeader
              id="course-content-header"
              icon={ListChecks}
              title={publicT('public_course_content')}
              dir={publicDir}
            />
            {(() => {
              const lines = course.courseContent
                .split(/\r?\n/)
                .map((l) => l.trim())
                .filter(Boolean);
              if (lines.length <= 1) {
                return (
                  <div className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 ps-4 pe-3.5 py-3">
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-2.5 start-0 bottom-2.5 w-[3px] rounded-e-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86]"
                    />
                    <p className="text-[11px] sm:text-[12px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify">
                      {course.courseContent}
                    </p>
                  </div>
                );
              }
              return (
                <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-2.5 sm:p-3 space-y-2">
                  {lines.map((line, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 px-3 py-2 flex items-start gap-2 shadow-2xs"
                    >
                      <span
                        aria-hidden="true"
                        className="inline-block w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#38C6D4] shrink-0 mt-1.5"
                      />
                      <span className="text-[11px] sm:text-[12px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85] text-justify flex-1">
                        {line}
                      </span>
                    </div>
                  ))}
                </div>
              );
            })()}
          </section>
        )}

        {/* Course Modules / Syllabus */}
        {effectiveModules && effectiveModules.length > 0 && (
          <section className={SECTION_CARD_CLASS}>
            <CourseDetailSectionHeader
              id="course-modules-header"
              icon={Layers3}
              title={publicT('public_course_topics')}
              dir={publicDir}
            />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3">
              {effectiveModules.map((module, idx) => (
                <div
                  key={idx}
                  className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 hover:border-[#0E7C86]/35 ps-4 pe-3.5 py-3 transition-colors"
                >
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute top-2.5 start-0 bottom-2.5 w-[3px] rounded-e-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86]"
                  />
                  <div className="flex items-center gap-2 mb-1.5">
                    <span className="w-6 h-6 rounded-lg bg-[#0E7C86] border border-[#142B5F]/30 text-white text-[10.5px] font-extrabold flex items-center justify-center shrink-0">
                      {idx + 1}
                    </span>
                    <h4 className="text-[11.5px] sm:text-[12.5px] md:text-[13.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                      {module.title}
                    </h4>
                  </div>
                  {module.description && (
                    <p className="text-[10.5px] sm:text-[11.5px] md:text-[12.5px] font-medium text-[#3D5166] dark:text-[#CBD5E1] leading-[1.8]">
                      {module.description}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Learning Outcomes (IELTS / Cultural Exchange nested cards) */}
        {(() => {
          const outcomeLines = Array.isArray(course.learningOutcomes)
            ? course.learningOutcomes.map((s) => String(s ?? '').replace(/^[•\-*]\s*/, '').trim()).filter(Boolean)
            : typeof course.learningOutcomes === 'string'
              ? course.learningOutcomes
                  .split(/\r?\n/)
                  .map((s) => s.replace(/^[•\-*]\s*/, '').trim())
                  .filter(Boolean)
              : [];
          if (!outcomeLines.length) return null;
          return (
            <section className={SECTION_CARD_CLASS}>
              <CourseDetailSectionHeader
                id="course-outcomes-header"
                icon={Target}
                title={publicT('public_what_will_students_learn_by_the_end_of')}
                dir={publicDir}
              />
              <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-2.5 sm:p-3 space-y-2">
                {outcomeLines.map((line, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 px-3 py-2 flex items-start gap-2 shadow-2xs"
                  >
                    <span
                      aria-hidden="true"
                      className="inline-block w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#38C6D4] shrink-0 mt-1.5"
                    />
                    <span className="text-[11px] sm:text-[12px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85] text-justify flex-1">
                      {line}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          );
        })()}

        {/* Prerequisites & Target Audience */}
        {(() => {
          const toList = (val: unknown): string[] => {
            if (Array.isArray(val)) return val.map((v) => String(v ?? '').trim()).filter(Boolean);
            if (typeof val === 'string') {
              return val
                .split(/\r?\n|•/)
                .map((s) => s.trim())
                .filter(Boolean);
            }
            return [];
          };
          const sections = [
            { id: 'prerequisites', icon: ListChecks, title: isEn ? 'Prerequisites' : 'متطلبات الالتحاق', items: toList(course.prerequisites) },
            { id: 'audience', icon: Users, title: isEn ? 'Target Audience' : 'الفئات المستهدفة', items: toList(course.targetAudience) },
          ].filter((s) => s.items.length > 0);
          if (!sections.length) return null;
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
              {sections.map((section) => (
                <section key={section.id} className={SECTION_CARD_CLASS}>
                  <CourseDetailSectionHeader
                    id={`course-${section.id}`}
                    icon={section.icon}
                    title={section.title}
                    dir={publicDir}
                  />
                  <ul className="space-y-2">
                    {section.items.map((item, index) => (
                      <li
                        key={index}
                        className="flex items-start gap-2 rounded-xl border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-3 py-2 text-[11px] sm:text-[12px] md:text-[13px] font-bold text-[#142B5F] dark:text-[#E2ECF4]"
                      >
                        <span
                          aria-hidden="true"
                          className="w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#34BFC9] shrink-0 mt-1.5"
                        />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          );
        })()}

        {/* Acquired Skills Chips */}
        {(() => {
          const skills = Array.isArray(course.acquiredSkills)
            ? course.acquiredSkills.map((s) => String(s ?? '').trim()).filter(Boolean)
            : typeof course.acquiredSkills === 'string'
              ? String(course.acquiredSkills)
                  .split(/[،,\n•]+/)
                  .map((s) => s.trim())
                  .filter(Boolean)
              : [];
          if (!skills.length) return null;
          return (
            <section className={SECTION_CARD_CLASS}>
              <CourseDetailSectionHeader
                id="course-skills-header"
                icon={Sparkles}
                title={publicT('public_skills_gained')}
                dir={publicDir}
              />
              <div className="flex flex-wrap gap-1.5 sm:gap-2">
                {skills.map((skill, index) => (
                  <span
                    key={index}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#0E7C86]/25 text-[#142B5F] dark:text-[#E2ECF4] text-[10.5px] sm:text-[11.5px] md:text-[12.5px] font-bold"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                    <span>{skill}</span>
                  </span>
                ))}
              </div>
            </section>
          );
        })()}

        {/* Bottom Primary CTA */}
        <div className="pt-1">{renderPrimaryCta(false)}</div>
      </div>
    </div>
  );
}
