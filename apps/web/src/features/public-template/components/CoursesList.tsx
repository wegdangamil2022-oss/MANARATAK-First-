import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import { Course } from '../types';
import { BookOpen, Clock, GraduationCap, Award, PlayCircle } from 'lucide-react';

interface CoursesListProps {
  courses: Course[];
  onStartCourse?: (course: Course) => void;
}

export const CoursesList: React.FC<CoursesListProps> = ({ courses, onStartCourse }) => {
  const { t: publicT, language } = usePublicTemplateTranslation();
  const isEn = language === 'en';

  return (
    <div className="w-full max-w-xl md:max-w-[1120px] lg:max-w-[1160px] mx-auto px-3 sm:px-4 py-3 space-y-3 pb-20 font-['Cairo',sans-serif]">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-[13px] sm:text-sm md:text-base font-extrabold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-1.5">
            <BookOpen className="w-4 h-4 text-[#0E7C86] dark:text-[#DFC276]" />
            <span>{publicT('public_training_and_scholarship_preparation_courses')}</span>
          </h2>
          <p className="text-[10.5px] sm:text-[11.5px] text-[#5C707C] dark:text-[#9BB4C7]">
            {publicT('public_accredited_training_programs_for_language_skills_academic_letters')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 md:gap-4 items-stretch">
        {courses.map((course) => (
          <div
            key={course.id}
            role={onStartCourse ? 'button' : undefined}
            tabIndex={onStartCourse ? 0 : undefined}
            onClick={() => onStartCourse?.(course)}
            onKeyDown={(event) => {
              if (onStartCourse && (event.key === 'Enter' || event.key === ' ')) {
                event.preventDefault();
                onStartCourse(course);
              }
            }}
            className="bg-white dark:bg-[#10264A] rounded-xl sm:rounded-2xl border border-[#142B5F] dark:border-[#DFC276]/60 shadow-xs hover:shadow-md transition-all relative overflow-hidden group text-start flex flex-col cursor-pointer active:scale-[0.99]"
          >
            <div className="h-[3px] w-full bg-[#142B5F] shrink-0" />

            <div className="p-2.5 sm:p-3 md:p-4 space-y-2.5 flex-1 flex flex-col justify-between">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/12 shrink-0">
                  <img
                    src={
                      course.imageUrl ||
                      'https://images.unsplash.com/photo-1455390582262-044cdead277a?auto=format&fit=crop&w=600&q=80'
                    }
                    alt={course.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="text-[12px] sm:text-[13px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug line-clamp-2 break-words">
                    {course.title}
                  </h3>
                  <p className="text-[9.5px] sm:text-[10.5px] text-[#5C707C] dark:text-[#9BB4C7] font-bold truncate">
                    {publicT('public_presented_by')} {course.instructor || course.provider || 'منصة منارتك'}
                  </p>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20 text-[9.5px] sm:text-[10.5px]">
                <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 text-[#142B5F] dark:text-[#EDF5F5] font-bold truncate">
                    <GraduationCap className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                    <span className="truncate">{course.category || publicT('public_academic_preparation')}</span>
                  </span>
                  {course.duration && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 text-[#142B5F] dark:text-[#EDF5F5] font-bold shrink-0">
                      <Clock className="w-3 h-3 text-[#0E7C86] dark:text-[#38C6D4] shrink-0" />
                      <span>{course.duration}</span>
                    </span>
                  )}
                  {course.certificateAvailable && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#FDFBF5] dark:bg-[#142B5F]/60 border border-[#DFC276]/60 text-[#142B5F] dark:text-[#DFC276] font-bold shrink-0">
                      <Award className="w-3 h-3 text-[#C99E3D] dark:text-[#DFC276] shrink-0" />
                      <span>{isEn ? 'Certificate' : 'شهادة رسمية'}</span>
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={(event) => {
                    event.stopPropagation();
                    onStartCourse?.(course);
                  }}
                  className="shrink-0 flex items-center gap-1 px-2.5 py-1 sm:px-3 bg-[#142B5F] hover:bg-[#1a3777] text-white rounded-lg sm:rounded-xl text-[9.5px] sm:text-[10.5px] font-bold active:scale-95 transition-all shadow-2xs cursor-pointer"
                >
                  <PlayCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-[#DFC276]" />
                  <span>{publicT('public_continue_course')}</span>
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
