import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useEffect, useState } from 'react';
import { ApiClient } from '../../../api/client';
import { mapPublicUniversityDto, type PublicLiveDomainStatus } from '../publicLiveDataSource';
import { University } from '../types';
import { Landmark, ChevronLeft } from 'lucide-react';
import { CountryFlagImage } from './CountryFlagImage';
import {
  HOME_INNER_CARD_CLASS,
  HOME_INNER_ICON_CLASS,
  HomeSectionCta,
  HomeSectionHeader,
  HomeSectionShell,
} from './HomeSectionPrimitives';

interface FeaturedUniversitiesProps {
  universities: University[];
  status?: PublicLiveDomainStatus;
  onRetry?: () => void;
  onSelectUniversity: (university: University) => void;
  onViewAllClick: () => void;
}

const HOME_UNIVERSITY_PHOTOS = [
  '/home-visuals/uni-peking.jpg',
  '/home-visuals/uni-tsinghua.jpg',
  '/home-visuals/uni-oxford.jpg',
];

function resolveFeaturedUniversityPhoto(uni: University, idx: number): string {
  if (uni.imageUrl) return uni.imageUrl;
  const key = `${uni.slug || ''} ${uni.name || ''} ${uni.nameEn || ''}`.toLowerCase();
  if (key.includes('ins-chn-0001') || key.includes('peking') || key.includes('بكين')) {
    return '/home-visuals/uni-peking.jpg';
  }
  if (key.includes('ins-chn-0003') || key.includes('tsinghua') || key.includes('تسينغهوا')) {
    return '/home-visuals/uni-tsinghua.jpg';
  }
  if (key.includes('ins-gbr-0126') || key.includes('oxford') || key.includes('أكسفورد') || key.includes('اكسفورد')) {
    return '/home-visuals/uni-oxford.jpg';
  }
  return HOME_UNIVERSITY_PHOTOS[idx % HOME_UNIVERSITY_PHOTOS.length];
}

export const FeaturedUniversities: React.FC<FeaturedUniversitiesProps> = ({
  universities,
  status = 'ready',
  onSelectUniversity,
  onViewAllClick,
}) => {
  const { t: publicT, language } = usePublicTemplateTranslation();
  const [featuredOverride, setFeaturedOverride] = useState<University[] | null>(null);

  useEffect(() => {
    const completeInProp = universities.filter((u) => u.hasFullDetails === true);
    if (completeInProp.length >= 3 || universities.length === 0) return;
    let active = true;
    void ApiClient.getUniversities({
      locale: language === 'en' ? 'en' : 'ar',
      page: 1,
      limit: 3,
      summary: true,
    })
      .then((res) => {
        if (!active || !Array.isArray(res.data) || res.data.length === 0) return;
        setFeaturedOverride(res.data.map(mapPublicUniversityDto));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [universities, language]);

  const sourceList = featuredOverride && featuredOverride.length > 0 ? featuredOverride : universities;

  const topRanked = [...sourceList]
    .sort((a, b) => {
      const aComplete = a.hasFullDetails ? 0 : 1;
      const bComplete = b.hasFullDetails ? 0 : 1;
      if (aComplete !== bComplete) return aComplete - bComplete;
      return (a.globalRank ?? Number.POSITIVE_INFINITY) - (b.globalRank ?? Number.POSITIVE_INFINITY);
    })
    .slice(0, 3);

  return (
    <HomeSectionShell id="featured-universities-section">
      <HomeSectionHeader
        title={publicT('public_find_any_university_worldwide')}
        subtitle={publicT('public_explore_universities_around_the_world_and_discover_their')}
        icon={<Landmark className="w-4 h-4 sm:w-4.5 sm:h-4.5 stroke-[2.1]" />}
      />

      {/* Leaderboard Ranking Cards on Approved Frost #F6F8FA */}
      <div className="space-y-2 md:space-y-0 md:grid md:grid-cols-3 md:gap-3.5 items-stretch w-full font-['Cairo',sans-serif]">
        {status === 'loading' && topRanked.length === 0
          ? [0, 1, 2].map((idx) => (
              <div
                key={`uni-skeleton-${idx}`}
                className="h-[68px] rounded-xl sm:rounded-2xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] animate-pulse p-3 flex items-center gap-3"
              >
                <div className="w-11 h-11 rounded-xl bg-[#142B5F]/12 dark:bg-white/15 shrink-0" />
                <div className="flex-1 space-y-2">
                  <div className="h-3.5 w-3/4 rounded bg-[#142B5F]/12 dark:bg-white/15" />
                  <div className="h-3 w-1/2 rounded bg-[#0E7C86]/15 dark:bg-white/10" />
                </div>
              </div>
            ))
          : topRanked.map((uni, idx) => {
          const srScholarshipLabel =
            uni.scholarshipCount == null
              ? publicT('public_scholarships_unavailable')
              : publicT('public_scholarship_count', { v0: uni.scholarshipCount });
          const srRankLabel =
            uni.globalRank == null
              ? publicT('public_ranking_unavailable')
              : publicT('public_rank_number', { v0: uni.globalRank });

          const shortNameEn = (uni.nameEn || '')
            .replace(/^University of\s+/i, '')
            .replace(/\s+University$/i, '')
            .trim();

          return (
            <div
              key={uni.id}
              role="button"
              tabIndex={0}
              aria-label={`${uni.name} — ${srRankLabel} — ${srScholarshipLabel}`}
              onKeyDown={function (event) {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  onSelectUniversity(uni);
                }
              }}
              onClick={() => onSelectUniversity(uni)}
              className={`group relative h-full min-h-[62px] overflow-hidden flex items-center justify-between gap-2.5 py-2 sm:py-2.5 pl-3 pr-3.5 md:pl-3.5 md:pr-4 rounded-xl sm:rounded-2xl cursor-pointer hover:-translate-y-0.5 active:scale-[0.99] ${HOME_INNER_CARD_CLASS}`}
            >
              {/* Petrol/Turquoise Vertical Accent Bar (Balanced in Light & Dark Modes) */}
              <span className="pointer-events-none absolute top-2.5 right-0 bottom-2.5 w-[3px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#38C6D4]" />

              {/* Right Side: Natural University Campus Image + Info */}
              <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                <div className="w-11 h-11 sm:w-12 sm:h-12 md:w-12.5 md:h-12.5 rounded-xl overflow-hidden shrink-0 border border-[#142B5F]/12 dark:border-[#38C6D4]/35 bg-[#142B5F] flex items-center justify-center shadow-2xs">
                  <img
                    src={resolveFeaturedUniversityPhoto(uni, idx)}
                    alt={uni.name}
                    className="w-full h-full object-cover group-hover:scale-106 transition-transform duration-300"
                    loading="lazy"
                    decoding="async"
                  />
                </div>

                <div className="min-w-0 flex-1 text-start rtl:text-start">
                  <div className="flex items-baseline gap-1 min-w-0">
                    <h4 className="font-extrabold text-[10.5px] sm:text-[12px] md:text-[13px] text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] transition-colors truncate leading-snug">
                      {uni.name}
                    </h4>
                    {shortNameEn && (
                      <span
                        dir="ltr"
                        className="text-[9px] sm:text-[10px] text-[#5C707C] dark:text-[#9BB4C7] font-semibold shrink-0 max-w-[84px] truncate"
                      >
                        ({shortNameEn})
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1.5 text-[9.5px] sm:text-[10.5px] md:text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] mt-0.5 sm:mt-1">
                    <span className="w-3.5 h-3.5 rounded-full overflow-hidden shrink-0 border border-[#142B5F]/10 inline-flex items-center justify-center">
                      <CountryFlagImage
                        countryName={uni.country}
                        flagEmoji={uni.countryFlag}
                        iso2Code={uni.countryIso2Code}
                        className="w-full h-full object-cover rounded-full"
                      />
                    </span>
                    <span className="truncate">{uni.country}</span>
                  </div>
                </div>
              </div>

              {/* Left Side: Solid Petrol/Turquoise Rank Badge in Dark Mode + Details */}
              <div className="flex flex-col items-center justify-center gap-1 shrink-0 pl-0.5">
                <div
                  className={`min-w-[26px] h-5.5 px-1.5 rounded-lg flex items-center justify-center text-[9.5px] sm:text-[10.5px] md:text-[11px] font-extrabold tabular-nums leading-none shrink-0 ${HOME_INNER_ICON_CLASS} dark:from-[#0E7C86] dark:via-[#1496A3] dark:to-[#38C6D4] dark:border-[#38C6D4]/60`}
                >
                  <span className="text-[#DFC276] dark:text-white">
                    #{uni.globalRank == null ? idx + 1 : uni.globalRank}
                  </span>
                </div>
                <span className="text-[9.5px] sm:text-[10.5px] font-bold text-[#142B5F] dark:text-[#DDEFF2] group-hover:text-[#0E7C86] dark:group-hover:text-[#DFC276] inline-flex items-center gap-0.5 leading-none transition-colors">
                  <span>{publicT('public_details')}</span>
                  <ChevronLeft className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-[#0E7C86] dark:text-[#38C6D4] transform group-hover:-translate-x-0.5 transition-transform" />
                </span>
              </div>
            </div>
          );
        })}
      </div>

      {/* Full-Width View All Universities Button */}
      <div className="mt-2.5 sm:mt-3.5 md:mt-4 w-full">
        <HomeSectionCta
          id="btn-view-all-universities"
          label={publicT('public_view_the_full_university_directory')}
          onClick={onViewAllClick}
        />
      </div>
    </HomeSectionShell>
  );
};
