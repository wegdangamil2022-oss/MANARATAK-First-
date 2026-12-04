import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import { ChevronLeft, GraduationCap, Heart, MapPin } from 'lucide-react';
import { Scholarship, type FavoriteToggleMeta } from '../types';
import type { PublicLiveDomainStatus } from '../publicLiveDataSource';
import {
  HOME_INNER_CARD_CLASS,
  HomeSectionCta,
  HomeSectionHeader,
  HomeSectionShell,
} from './HomeSectionPrimitives';

interface FeaturedScholarshipsProps {
  selection?: 'featured' | 'published-preview';
  scholarships?: Scholarship[];
  status?: PublicLiveDomainStatus;
  onRetry?: () => void;
  onSelectScholarship?: (scholarship: Scholarship) => void;
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  favoriteIds?: string[];
  onViewAllClick: () => void;
}

const HOME_SCHOLARSHIP_VISUALS = [
  '/home-visuals/scholarship-1.jpg',
  '/home-visuals/scholarship-2.jpg',
  '/home-visuals/scholarship-3.jpg',
  '/home-visuals/scholarship-4.jpg',
  '/home-visuals/scholarship-5.jpg',
];

export const FeaturedScholarships: React.FC<FeaturedScholarshipsProps> = ({
  scholarships,
  status = 'ready',
  selection = 'featured',
  onSelectScholarship,
  onToggleFavorite,
  favoriteIds = [],
  onViewAllClick,
}) => {
  const { t: publicT } = usePublicTemplateTranslation();
  const [failedImages, setFailedImages] = React.useState<Record<string, boolean>>({});
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const [activeSlideIndex, setActiveSlideIndex] = React.useState(0);

  const allOrdered =
    selection === 'featured'
      ? [
          ...(scholarships ?? []).filter((scholarship) => scholarship.featured),
          ...(scholarships ?? []).filter((scholarship) => !scholarship.featured),
        ]
      : (scholarships ?? []);
  const cards = allOrdered.slice(0, 5);
  const showSkeleton = status === 'loading' && cards.length === 0;

  const handleCardClick = (scholarship: Scholarship) => {
    if (onSelectScholarship) onSelectScholarship(scholarship);
    else onViewAllClick();
  };

  const handleSwipeScroll = () => {
    const el = scrollContainerRef.current;
    if (!el || cards.length <= 1) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;
    const ratio = Math.min(1, Math.max(0, Math.abs(el.scrollLeft) / maxScroll));
    setActiveSlideIndex(Math.round(ratio * (cards.length - 1)));
  };

  return (
    <HomeSectionShell id="featured-scholarships-section">
      <HomeSectionHeader
        title={publicT('public_scholarships_3')}
        subtitle={publicT('public_browse_prominent_funded_scholarships_and_discover_opportunities_to')}
        icon={<GraduationCap className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.1]" />}
      />

      {/* Horizontal Swipeable 5-Scholarship Editorial Showcase (Natural Navy-Petrol Photography) */}
      <div
        ref={scrollContainerRef}
        onScroll={handleSwipeScroll}
        className="flex gap-2 sm:gap-3 md:gap-4 w-full overflow-x-auto snap-x snap-mandatory hide-scrollbar no-scrollbar scroll-smooth pb-0.5 items-stretch"
      >
        {showSkeleton
          ? [0, 1, 2, 3, 4].map((idx) => (
              <div
                key={`sch-skeleton-${idx}`}
                className="flex flex-col h-full w-[calc(50%-4px)] sm:w-[calc(44%-6px)] md:w-[calc(28%-10px)] lg:w-[calc(23.5%-10px)] shrink-0 snap-start rounded-xl sm:rounded-2xl overflow-hidden border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] animate-pulse"
              >
                <div className="aspect-[16/10] w-full bg-gradient-to-br from-[#142B5F]/20 via-[#0E7C86]/15 to-[#142B5F]/25 dark:from-[#142B5F]/60 dark:to-[#0E7C86]/35" />
                <div className="p-2 sm:p-3 space-y-2">
                  <div className="h-3.5 w-4/5 rounded bg-[#142B5F]/12 dark:bg-white/15" />
                  <div className="h-3 w-3/5 rounded bg-[#0E7C86]/15 dark:bg-white/10" />
                </div>
              </div>
            ))
          : cards.map((scholarship, idx) => {
          const isFav = favoriteIds.includes(scholarship.id);
          const curatedLocalPhoto = HOME_SCHOLARSHIP_VISUALS[idx % HOME_SCHOLARSHIP_VISUALS.length];
          const resolvedImage = !failedImages[scholarship.id]
            ? curatedLocalPhoto
            : '/preview-art/scholarships.svg';
          return (
            <div
              key={scholarship.id}
              role="button"
              tabIndex={0}
              onKeyDown={function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  handleCardClick(scholarship);
                }
              }}
              onClick={() => handleCardClick(scholarship)}
              className={`flex group relative flex-col h-full w-[calc(50%-4px)] sm:w-[calc(44%-6px)] md:w-[calc(28%-10px)] lg:w-[calc(23.5%-10px)] shrink-0 snap-start rounded-xl sm:rounded-2xl overflow-hidden cursor-pointer hover:-translate-y-0.5 active:scale-[0.98] ${HOME_INNER_CARD_CLASS}`}
            >
              {/* Wide Compact 16:10 Natural Editorial Photo Header */}
              <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#142B5F]">
                <img
                  src={resolvedImage}
                  alt={scholarship.title}
                  loading={idx < 2 ? 'eager' : 'lazy'}
                  decoding="async"
                  onError={() => setFailedImages((prev) => ({ ...prev, [scholarship.id]: true }))}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />

                {/* Subtle Bottom Legibility Vignette Only (Natural Colors Preserved) */}
                <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#0A1836]/45 to-transparent" />

                {/* Favorite Button */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (onToggleFavorite)
                      onToggleFavorite(scholarship.id, {
                        title: scholarship.title,
                        subtitle: [scholarship.countryFlag ? `${scholarship.countryFlag} ${scholarship.country}` : scholarship.country, scholarship.university].filter(Boolean).join(' · '),
                        meta: scholarship.fundingType,
                        slug: scholarship.slug || scholarship.id,
                      });
                  }}
                  className={`absolute top-1.5 left-1.5 sm:top-2 sm:left-2 p-1.5 rounded-full backdrop-blur-xs border transition-colors z-10 cursor-pointer ${
                    isFav
                      ? 'bg-white/95 dark:bg-[#10264A]/95 border-[#0E7C86]/45 dark:border-[#DFC276]/65 shadow-xs'
                      : 'bg-[#142B5F]/70 hover:bg-[#0E7C86] text-white border-white/25'
                  }`}
                  aria-label={publicT('public_add_to_favorites_2')}
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      isFav
                        ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#DFC276] dark:text-[#DFC276]'
                        : 'text-white'
                    }`}
                  />
                </button>

                <span className="pointer-events-none absolute bottom-0 inset-x-0 h-[2px] bg-gradient-to-l from-[#0E7C86] via-[#142B5F] to-[#DFC276] dark:from-[#0E7C86] dark:via-[#38C6D4] dark:to-[#0E7C86] opacity-90" />
              </div>

              {/* Clean Frost/White Card Body */}
              <div className="flex flex-1 flex-col justify-between p-2 sm:p-3 text-start">
                <div className="flex items-start justify-between gap-1">
                  <h4 className="font-extrabold text-[10.5px] sm:text-[12px] md:text-[13px] leading-snug text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] line-clamp-2 break-words transition-colors font-['Cairo',sans-serif] flex-1 min-w-0">
                    {scholarship.title}
                  </h4>
                  <ChevronLeft className="w-3 h-3 sm:w-3.5 sm:h-3.5 mt-0.5 text-[#0E7C86]/80 dark:text-[#38C6D4]/90 group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] group-hover:-translate-x-0.5 shrink-0 stroke-[2.2] transition-all" />
                </div>

                <div className="mt-1.5 pt-1 sm:mt-2 sm:pt-1.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[9.5px] sm:text-[10.5px] md:text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] truncate">
                    <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 stroke-[2.2]" />
                    <span className="truncate">{scholarship.country}</span>
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Real Swipe Indicator Only: Navy-Petrol in Light Mode, Petrol in Dark Mode */}
      {cards.length > 2 && (
        <div className="mt-2 sm:mt-2.5 flex items-center justify-center gap-1.5" aria-hidden="true">
          {cards.map((c, idx) => (
            <span
              key={`sch-dot-${c.id}`}
              className={`h-1.5 rounded-full transition-all duration-200 ${
                idx === activeSlideIndex
                  ? 'w-7 bg-gradient-to-l from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]'
                  : 'w-2 bg-[#142B5F]/22 dark:bg-[#38C6D4]/32'
              }`}
            />
          ))}
        </div>
      )}

      {/* Full-Width View All Button */}
      <div className="mt-2.5 sm:mt-3.5 md:mt-4 w-full">
        <HomeSectionCta
          id="btn-view-all-scholarships"
          label={publicT('public_browse_all_scholarships')}
          onClick={onViewAllClick}
        />
      </div>
    </HomeSectionShell>
  );
};
