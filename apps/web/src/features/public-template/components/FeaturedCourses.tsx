import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useState } from 'react';
import { type HomeCoursePreviews } from '../homeCatalogState';
import type { PublicLiveDomainStatus } from '../publicLiveDataSource';
import { Course } from '../types';
import { PlayCircle, ChevronLeft, BookOpen, Award, Globe2 } from 'lucide-react';
import {
  HOME_INNER_CARD_CLASS,
  HomeSectionCta,
  HomeSectionHeader,
  HomeSectionShell,
} from './HomeSectionPrimitives';

interface FeaturedCoursesProps {
  courses: Course[];
  dataMode?: 'api' | 'prototype';
  status?: PublicLiveDomainStatus;
  previews?: HomeCoursePreviews;
  onRetry?: () => void;
  onSelectCourse?: (course: Course) => void;
  onViewAllClick: () => void;
  onRestrictedCourse?: () => void;
}

function CoursePlatformLogo({ provider, title, isNative }: { provider: string; title: string; isNative: boolean }) {
  const haystack = `${provider} ${title}`.toLowerCase();

  if (haystack.includes('microsoft') || haystack.includes('مايكروسوفت')) {
    return (
      <div className="w-full h-full bg-white dark:bg-[#0D1E3D] flex flex-col items-center justify-center gap-0.5 p-1">
        <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" aria-hidden="true">
          <rect x="2" y="2" width="9.2" height="9.2" rx="1" fill="#F25022" />
          <rect x="12.8" y="2" width="9.2" height="9.2" rx="1" fill="#7FBA00" />
          <rect x="2" y="12.8" width="9.2" height="9.2" rx="1" fill="#00A4EF" />
          <rect x="12.8" y="12.8" width="9.2" height="9.2" rx="1" fill="#FFB900" />
        </svg>
        <span className="text-[7px] sm:text-[8px] font-extrabold text-[#142B5F] dark:text-[#EDF5F5] leading-none tracking-tight">
          Microsoft
        </span>
      </div>
    );
  }

  if (haystack.includes('harvard') || haystack.includes('cs50') || haystack.includes('هارفارد')) {
    return (
      <div className="w-full h-full bg-[#A51C30] flex flex-col items-center justify-center gap-0.5 p-1">
        <svg viewBox="0 0 28 28" className="w-5 h-5 sm:w-5.5 sm:h-5.5 shrink-0" aria-hidden="true">
          <path
            d="M4 4h20v10.5c0 5.4-4.2 8.7-10 10.5-5.8-1.8-10-5.1-10-10.5V4z"
            fill="#8C1628"
            stroke="#DFC276"
            strokeWidth="1.6"
          />
          <text x="14" y="16.5" textAnchor="middle" fill="#FFFFFF" fontSize="9.5" fontWeight="900" fontFamily="serif">
            H
          </text>
        </svg>
        <span className="text-[7px] sm:text-[8px] font-extrabold text-white leading-none tracking-wider">
          HARVARD
        </span>
      </div>
    );
  }

  if (haystack.includes('google') || haystack.includes('جوجل')) {
    return (
      <div className="w-full h-full bg-white dark:bg-[#0D1E3D] flex flex-col items-center justify-center gap-0.5 p-1">
        <svg viewBox="0 0 24 24" className="w-5 h-5 sm:w-6 sm:h-6 shrink-0" aria-hidden="true">
          <path
            fill="#4285F4"
            d="M21.8 12.23c0-.72-.06-1.41-.18-2.08H12v3.94h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.5z"
          />
          <path
            fill="#34A853"
            d="M12 22c2.76 0 5.07-.91 6.76-2.47l-3.3-2.56c-.91.61-2.08.97-3.46.97-2.66 0-4.92-1.8-5.72-4.22H2.87v2.64A10.22 10.22 0 0 0 12 22z"
          />
          <path
            fill="#FBBC05"
            d="M6.28 13.72a6.12 6.12 0 0 1 0-3.44V7.64H2.87a10.22 10.22 0 0 0 0 8.72l3.41-2.64z"
          />
          <path
            fill="#EA4335"
            d="M12 6.06c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.06 3 14.76 2 12 2a10.22 10.22 0 0 0-9.13 5.64l3.41 2.64C7.08 7.86 9.34 6.06 12 6.06z"
          />
        </svg>
        <span className="text-[7px] sm:text-[8px] font-extrabold text-[#142B5F] dark:text-[#EDF5F5] leading-none tracking-tight">
          Google
        </span>
      </div>
    );
  }

  if (isNative || haystack.includes('منارتك') || haystack.includes('manaratak')) {
    return (
      <div className="w-full h-full bg-[#142B5F] flex items-center justify-center p-1.5">
        <img
          src="/brand/manaratak-logo.png?v=20261201b"
          alt="MANARATAK"
          className="w-full h-full object-contain rounded-full"
          loading="lazy"
        />
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-gradient-to-br from-[#142B5F] to-[#0E7C86] flex flex-col items-center justify-center gap-0.5 p-1">
      <BookOpen className="w-4.5 h-4.5 text-[#DFC276]" />
      <span className="text-[7px] font-extrabold text-white/95 truncate max-w-full leading-none">
        {provider.split(' ')[0] || 'Course'}
      </span>
    </div>
  );
}

export const FeaturedCourses: React.FC<FeaturedCoursesProps> = ({
  courses,
  dataMode = 'prototype',
  status = 'ready',
  previews,
  onSelectCourse,
  onViewAllClick,
}) => {
  const { t: publicT } = usePublicTemplateTranslation();

  const [activeCourseTab, setActiveCourseTab] = useState<'global' | 'native'>('global');

  const globalCourses = courses.filter((course) =>
    dataMode === 'prototype'
      ? !course.provider.includes('منارتك')
      : course.originType === 'EXTERNAL_LINKED_COURSE'
  );
  const nativeCourses = courses.filter((course) =>
    dataMode === 'prototype'
      ? course.provider.includes('منارتك')
      : ['NATIVE_MANARATAK_COURSE', 'PAID_COURSE'].includes(course.originType ?? '')
  );
  const preview = dataMode === 'api' ? previews?.[activeCourseTab] : undefined;
  const currentCourses = (
    preview?.courses ?? (activeCourseTab === 'global' ? globalCourses : nativeCourses)
  ).slice(0, 3);
  const showSkeleton =
    (preview ? preview.status === 'loading' : status === 'loading') &&
    currentCourses.length === 0;

  const handleCourseClick = (course: Course) => {
    onSelectCourse?.(course);
  };

  return (
    <HomeSectionShell id="featured-courses-section">
      <HomeSectionHeader
        title={publicT('public_training_and_preparation_courses')}
        subtitle={publicT('public_develop_your_skills_through_specialized_training_from_leading')}
        icon={<BookOpen className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.1]" />}
      />

      {/* Sleek Compact Toggle Boxes with Moving Accent Line Directly ON the Rim */}
      <div className="flex flex-col items-center mb-2.5 md:mb-3.5">
        <div className="relative overflow-hidden inline-grid grid-cols-2 w-full max-w-[236px] sm:max-w-[268px] md:max-w-[296px] p-0.5 pb-1 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/90 border border-[#142B5F]/14 dark:border-[#DFC276]/40 gap-1 shadow-2xs">
          <button
            type="button"
            aria-pressed={activeCourseTab === 'global'}
            aria-controls="home-course-cards"
            onClick={() => setActiveCourseTab('global')}
            className={`!min-h-[30px] h-[30px] sm:!min-h-[32px] sm:h-[32px] py-0 px-2 sm:px-3 rounded-lg text-[10px] sm:text-[11px] font-bold transition-all duration-200 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap font-['Cairo',sans-serif] ${
              activeCourseTab === 'global'
                ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-[0_2px_6px_rgba(20,43,95,0.2)]'
                : 'text-[#142B5F]/75 dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/5'
            }`}
          >
            <Globe2
              className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 transition-colors ${
                activeCourseTab === 'global'
                  ? 'text-white dark:text-[#DFC276]'
                  : 'text-[#0E7C86] dark:text-[#38C6D4]'
              }`}
            />
            <span>{publicT('public_global_platforms')}</span>
          </button>
          <button
            type="button"
            aria-pressed={activeCourseTab === 'native'}
            aria-controls="home-course-cards"
            onClick={() => setActiveCourseTab('native')}
            className={`!min-h-[30px] h-[30px] sm:!min-h-[32px] sm:h-[32px] py-0 px-2 sm:px-3 rounded-lg text-[10px] sm:text-[11px] font-bold transition-all duration-200 flex items-center justify-center gap-1 cursor-pointer whitespace-nowrap font-['Cairo',sans-serif] ${
              activeCourseTab === 'native'
                ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-[0_2px_6px_rgba(20,43,95,0.2)]'
                : 'text-[#142B5F]/75 dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/5'
            }`}
          >
            <Award
              className={`w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0 transition-colors ${
                activeCourseTab === 'native'
                  ? 'text-white dark:text-[#DFC276]'
                  : 'text-[#0E7C86] dark:text-[#38C6D4]'
              }`}
            />
            <span>{publicT('public_manaratak_courses')}</span>
          </button>

          {/* Moving Accent Line Directly ON the Toggle Box Bottom Edge (Navy-Petrol Light, Gold Dark) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 inset-x-0 h-[2px] bg-[#142B5F]/10 dark:bg-[#DFC276]/18 overflow-hidden"
          >
            <div className="absolute inset-y-0 w-2/5 rounded-full bg-gradient-to-l from-transparent via-[#142B5F] to-[#0E7C86] dark:from-transparent dark:via-[#DFC276] dark:to-[#DFC276] animate-swipe-line shadow-[0_0_8px_rgba(20,43,95,0.45)] dark:shadow-[0_0_8px_rgba(223,194,118,0.65)]" />
          </div>
        </div>
      </div>

      {/* Courses List Wrapper on Approved Frost Cards with Platform Logo Squares */}
      <div
        id="home-course-cards"
        className="space-y-2 md:space-y-0 md:grid md:grid-cols-3 md:gap-3.5 items-stretch w-full"
      >
        {showSkeleton
          ? [0, 1, 2].map((idx) => (
              <div
                key={`course-skeleton-${idx}`}
                className={`h-full min-h-[60px] sm:min-h-[68px] flex items-center justify-between gap-2 md:gap-3 py-2 sm:py-2.5 px-2.5 sm:px-3.5 rounded-xl sm:rounded-2xl animate-pulse ${HOME_INNER_CARD_CLASS}`}
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <div className="w-12 h-11 sm:w-14 sm:h-12 md:w-16 md:h-14 rounded-lg sm:rounded-xl bg-[#142B5F]/12 dark:bg-white/12 shrink-0" />
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="h-3 w-4/5 rounded bg-[#142B5F]/12 dark:bg-white/15" />
                    <div className="h-2.5 w-2/5 rounded bg-[#0E7C86]/18 dark:bg-white/10" />
                  </div>
                </div>
                <div className="w-6 h-6 md:w-7 md:h-7 rounded-full bg-[#142B5F]/10 dark:bg-white/10 shrink-0" />
              </div>
            ))
          : currentCourses.map((course) => {
          const isNativeCourse =
            activeCourseTab === 'native' ||
            ['NATIVE_MANARATAK_COURSE', 'PAID_COURSE'].includes(course.originType ?? '');
          return (
            <div
              key={course.id}
              role="button"
              tabIndex={0}
              onKeyDown={function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleCourseClick(course);
                }
              }}
              onClick={() => handleCourseClick(course)}
              className={`group relative h-full min-h-[60px] sm:min-h-[68px] flex items-center justify-between gap-2 md:gap-3 py-2 sm:py-2.5 px-2.5 sm:px-3.5 rounded-xl sm:rounded-2xl hover:-translate-y-0.5 cursor-pointer active:scale-[0.99] ${HOME_INNER_CARD_CLASS}`}
            >
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                {/* Official Platform Logo Box (Exact Same Compact Square Dimensions) */}
                <div className="relative w-12 h-11 sm:w-14 sm:h-12 md:w-16 md:h-14 rounded-lg sm:rounded-xl overflow-hidden shrink-0 border border-[#142B5F]/14 dark:border-[#DFC276]/45 shadow-2xs flex items-center justify-center">
                  <CoursePlatformLogo
                    provider={course.provider}
                    title={course.title}
                    isNative={isNativeCourse}
                  />
                  <div className="absolute inset-0 flex items-center justify-center bg-[#142B5F]/30 opacity-0 group-hover:opacity-100 transition-opacity">
                    <PlayCircle className="w-5 h-5 text-white drop-shadow-md" />
                  </div>
                </div>

                <div className="min-w-0 flex-1 text-start">
                  <h4 className="font-extrabold text-[10.5px] sm:text-[12px] md:text-[13px] text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#DFC276] transition-colors line-clamp-2 leading-snug font-['Cairo',sans-serif]">
                    {course.title}
                  </h4>
                  <p className="text-[9.5px] sm:text-[10.5px] md:text-[11px] text-[#0E7C86] dark:text-[#38C6D4] mt-0.5 font-bold truncate font-['Cairo',sans-serif]">
                    {course.provider}
                  </p>
                </div>
              </div>

              <div className="shrink-0 flex items-center justify-center w-6 h-6 md:w-7 md:h-7 rounded-full bg-white dark:bg-[#162749] border border-[#142B5F]/10 dark:border-[#DFC276]/35 group-hover:bg-[#0E7C86] dark:group-hover:bg-[#DFC276] group-hover:border-[#0E7C86] dark:group-hover:border-[#DFC276] text-[#142B5F] group-hover:text-white dark:text-[#DFC276] dark:group-hover:text-[#142B5F] transition-colors">
                <ChevronLeft className="w-3 h-3 md:w-4 md:h-4 transition-transform group-hover:-translate-x-0.5" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Full-Width View All Button */}
      <div className="mt-2.5 md:mt-4 w-full">
        <HomeSectionCta
          id="btn-view-all-courses"
          label={publicT('public_browse_all_courses')}
          onClick={onViewAllClick}
        />
      </div>
    </HomeSectionShell>
  );
};
