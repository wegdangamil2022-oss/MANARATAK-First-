import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import { Major } from '../types';
import { ArrowUpLeft, GraduationCap } from 'lucide-react';
import {
  HOME_INNER_CARD_CLASS,
  HomeSectionCta,
  HomeSectionHeader,
  HomeSectionShell,
} from './HomeSectionPrimitives';

interface FeaturedMajorsProps {
  majors: Major[];
  dataMode?: 'api' | 'prototype';
  onSelectMajor: (major: Major) => void;
  onSelectDegree?: (degreeCode: string) => void;
  onViewAllClick: () => void;
}

interface DegreeCategory {
  id: string;
  degreeCode: 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP';
  title: string;
  count: number;
  imageUrl: string;
}

export const FeaturedMajors: React.FC<FeaturedMajorsProps> = ({
  onSelectDegree,
  onViewAllClick,
}) => {
  const { t: publicT } = usePublicTemplateTranslation();
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [activeSlideIndex, setActiveSlideIndex] = React.useState(0);

  const DEGREE_CATEGORIES: DegreeCategory[] = [
    {
      id: 'bachelors',
      degreeCode: 'BACHELOR',
      title: publicT('public_bachelors_2'),
      count: 843,
      imageUrl: '/home-visuals/major-bachelor.jpg',
    },
    {
      id: 'masters',
      degreeCode: 'MASTER',
      title: publicT('public_masters_2'),
      count: 1116,
      imageUrl: '/home-visuals/major-master.jpg',
    },
    {
      id: 'phd',
      degreeCode: 'DOCTORATE',
      title: publicT('public_doctorate_2'),
      count: 1114,
      imageUrl: '/home-visuals/major-phd.jpg',
    },
    {
      id: 'fellowships',
      degreeCode: 'FELLOWSHIP',
      title: publicT('public_fellowships'),
      count: 330,
      imageUrl: '/home-visuals/major-fellowship.jpg',
    },
  ];

  const handleOpenDegree = (category: DegreeCategory) => {
    if (onSelectDegree) onSelectDegree(category.degreeCode);
    else onViewAllClick();
  };

  const handleSwipeScroll = () => {
    const el = scrollRef.current;
    if (!el || DEGREE_CATEGORIES.length <= 1) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;
    const ratio = Math.min(1, Math.max(0, Math.abs(el.scrollLeft) / maxScroll));
    setActiveSlideIndex(Math.round(ratio * (DEGREE_CATEGORIES.length - 1)));
  };

  return (
    <HomeSectionShell id="featured-majors-section">
      <HomeSectionHeader
        title={publicT('public_find_your_major')}
        subtitle={publicT('public_choose_the_degree_you_aspire_to_and_explore')}
        icon={<GraduationCap className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.1]" />}
      />

      {/* Wide Compact 1-Row Horizontal Swipeable Showcase on Mobile, 4-Col Grid on Desktop */}
      <div
        ref={scrollRef}
        onScroll={handleSwipeScroll}
        className="flex md:grid md:grid-cols-4 gap-2 sm:gap-3 md:gap-4 w-full overflow-x-auto md:overflow-visible snap-x snap-mandatory hide-scrollbar no-scrollbar scroll-smooth pb-0.5 items-stretch"
      >
        {DEGREE_CATEGORIES.map((category) => (
          <div
            key={category.id}
            role="button"
            tabIndex={0}
            onKeyDown={function (event) {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                handleOpenDegree(category);
              }
            }}
            onClick={() => handleOpenDegree(category)}
            className={`group relative flex flex-col h-full w-[calc(50%-4px)] sm:w-[calc(50%-6px)] md:w-auto shrink-0 snap-start rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer hover:-translate-y-0.5 active:scale-[0.98] ${HOME_INNER_CARD_CLASS}`}
          >
            {/* Wide Compact 16:10 Natural Next-Gen Photo Header (No Artificial Color Filter) */}
            <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#142B5F]">
              <img
                src={category.imageUrl}
                alt={category.title}
                loading="lazy"
                decoding="async"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0A1836]/40 to-transparent" />

              {/* Direct Navigation Arrow Badge — Petrol in Dark Mode */}
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-1.5 right-1.5 sm:bottom-2 sm:right-2 w-6 h-6 sm:w-6.5 sm:h-6.5 rounded-full bg-[#142B5F]/85 group-hover:bg-[#0E7C86] dark:bg-gradient-to-br dark:from-[#0E7C86] dark:to-[#22A8B6] backdrop-blur-xs border border-white/25 dark:border-[#38C6D4]/75 text-white dark:text-white flex items-center justify-center shadow-[0_2px_6px_rgba(20,43,95,0.28)] transition-all duration-200 z-10"
              >
                <ArrowUpLeft className="w-3.5 h-3.5 stroke-[2.4] transition-transform group-hover:-translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>

              <span className="pointer-events-none absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-l from-[#0E7C86] via-[#142B5F] to-[#DFC276] dark:from-[#0E7C86] dark:via-[#38C6D4] dark:to-[#0E7C86] opacity-90" />
            </div>

            {/* Compact Single-Row Frost Body: Degree Title (Right) + Major Count Pill (Far Left) */}
            <div className="flex flex-1 items-center justify-between gap-1.5 px-2 py-2 sm:px-3 sm:py-2.5 text-start">
              <h4 className="font-extrabold text-[11px] sm:text-[12.5px] md:text-[13.5px] leading-snug text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] truncate transition-colors font-['Cairo',sans-serif]">
                {category.title}
              </h4>

              <span className="text-[9.5px] sm:text-[10.5px] md:text-[11px] font-extrabold text-[#0E7C86] dark:text-[#38C6D4] bg-[#DDEFF2]/80 dark:bg-[#0E7C86]/22 border border-[#0E7C86]/20 dark:border-[#38C6D4]/30 px-1.5 sm:px-2 py-0.5 rounded-md tabular-nums whitespace-nowrap shrink-0">
                {category.count} {publicT('public_major')}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Mobile Swipe Indicator Only: Navy-Petrol in Light Mode, Petrol in Dark Mode */}
      <div className="mt-2 flex md:hidden items-center justify-center gap-1.5" aria-hidden="true">
        {DEGREE_CATEGORIES.map((cat, idx) => (
          <span
            key={`maj-dot-${cat.id}`}
            className={`h-1.5 rounded-full transition-all duration-200 ${
              idx === activeSlideIndex
                ? 'w-7 bg-gradient-to-l from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]'
                : 'w-2 bg-[#142B5F]/22 dark:bg-[#38C6D4]/32'
            }`}
          />
        ))}
      </div>

      {/* Full-Width View All Button */}
      <div className="mt-2.5 sm:mt-3.5 md:mt-4 w-full">
        <HomeSectionCta
          id="btn-view-all-majors"
          label={publicT('public_browse_all_majors')}
          onClick={onViewAllClick}
        />
      </div>
    </HomeSectionShell>
  );
};
