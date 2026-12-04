import React from 'react';
import { ArrowUpLeft, Compass } from 'lucide-react';
import { useTranslation as usePublicTemplateTranslation } from '../../../../i18n/I18nProvider';
import type { Major } from '../../types';
import type { MajorPublicRelationshipGraph } from '../../usePublicRelationshipGraph';
import {
  MAJOR_INNER_BOX_CLASS,
  MAJOR_NAVY_PETROL_BAR_CLASS,
  MAJOR_SECTION_CARD_CLASS,
  MajorSectionHeader,
} from './MajorDetailPrimitives';

export interface MajorOpportunitiesHubProps {
  major: Major;
  relationshipGraph?: MajorPublicRelationshipGraph;
  relationshipGraphStatus?: 'loading' | 'ready' | 'unavailable';
  onBrowseRelatedCourses?: (major: Major) => void;
  onBrowseRelatedScholarships?: (major: Major) => void;
  onBrowseRelatedUniversities?: (major: Major) => void;
  onOpenCourse?: (courseId: string) => void;
  onOpenScholarship?: (scholarshipId: string) => void;
  onOpenUniversity?: (universityId: string) => void;
  onOpenMajor?: (majorId: string) => void;
}

export const MajorOpportunitiesHub: React.FC<MajorOpportunitiesHubProps> = ({
  major,
  onBrowseRelatedCourses,
  onBrowseRelatedScholarships,
  onBrowseRelatedUniversities,
}) => {
  const { dir: publicDir, language } = usePublicTemplateTranslation();
  const isAr = language !== 'en';
  const displayMajorName = isAr ? major.name : major.nameEn || major.name;

  const links = [
    {
      key: 'courses',
      imageSrc: '/home-visuals/major-master.jpg',
      imageAlt: isAr ? 'الدورات التدريبية المرتبطة' : 'Related courses',
      title: isAr
        ? `الدورات المرتبطة بتخصص ${displayMajorName}`
        : `Courses Related to ${displayMajorName}`,
      onBrowse: () => onBrowseRelatedCourses?.(major),
    },
    {
      key: 'scholarships',
      imageSrc: '/home-visuals/scholarship-1.jpg',
      imageAlt: isAr ? 'المنح الدراسية المرتبطة' : 'Related scholarships',
      title: isAr
        ? `المنح الدراسية المرتبطة بتخصص ${displayMajorName}`
        : `Scholarships Related to ${displayMajorName}`,
      onBrowse: () => onBrowseRelatedScholarships?.(major),
    },
    {
      key: 'universities',
      imageSrc: '/home-visuals/uni-oxford.jpg',
      imageAlt: isAr ? 'الجامعات المرتبطة' : 'Related universities',
      title: isAr
        ? `الجامعات المرتبطة بتخصص ${displayMajorName}`
        : `Universities Offering ${displayMajorName}`,
      onBrowse: () => onBrowseRelatedUniversities?.(major),
    },
  ];

  return (
    <section
      id="major-related-opportunities"
      dir={publicDir}
      className={MAJOR_SECTION_CARD_CLASS}
    >
      <MajorSectionHeader
        id="major-related-opportunities-heading"
        icon={Compass}
        title={isAr ? 'الفرص المرتبطة بهذا التخصص' : 'Opportunities Related to This Major'}
      />

      <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 items-stretch font-['Cairo',sans-serif]">
        {links.map((item) => {
          return (
            <button
              key={item.key}
              type="button"
              onClick={item.onBrowse}
              data-major-opportunity={item.key}
              className={`group relative w-full h-full text-start rounded-2xl ${MAJOR_INNER_BOX_CLASS} pl-2.5 pr-3.5 py-2.5 md:py-3 overflow-hidden transition-all duration-200 hover:border-[#0E7C86]/45 dark:hover:border-[#DFC276]/55 hover:bg-white dark:hover:bg-[#152E56] hover:shadow-[0_6px_18px_rgba(20,43,95,0.08)] active:scale-[0.99] flex items-center justify-between gap-2.5 cursor-pointer`}
            >
              <span aria-hidden="true" className={MAJOR_NAVY_PETROL_BAR_CLASS} />

              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <span className="w-9.5 h-9.5 sm:w-10 sm:h-10 rounded-full overflow-hidden border-[1.5px] border-[#0E7C86]/50 dark:border-[#DFC276]/75 bg-[#142B5F] shrink-0 shadow-[0_2px_8px_rgba(20,43,95,0.16)] group-hover:scale-105 transition-transform">
                  <img
                    src={item.imageSrc}
                    alt={item.imageAlt}
                    loading="lazy"
                    className="w-full h-full object-cover"
                  />
                </span>
                <span className="text-[10.5px] sm:text-[11.5px] md:text-[12.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug group-hover:text-[#0E7C86] dark:group-hover:text-[#DFC276] transition-colors">
                  {item.title}
                </span>
              </div>

              <span className="w-7 h-7 rounded-full bg-[#142B5F] dark:bg-[#193B61] border border-[#DFC276]/55 dark:border-[#DFC276]/55 flex items-center justify-center shrink-0 shadow-2xs group-hover:bg-[#0E7C86] group-hover:border-[#0E7C86] transition-all">
                <ArrowUpLeft className="w-3.5 h-3.5 text-[#DFC276] group-hover:text-white group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 transition-transform stroke-[2.4]" />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
};
