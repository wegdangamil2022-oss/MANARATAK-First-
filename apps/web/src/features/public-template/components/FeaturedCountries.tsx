import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import { Globe } from 'lucide-react';

import type { CountryDestination } from '../types';
import type { PublicLiveDomainStatus } from '../publicLiveDataSource';
import { CountryFlagImage } from './CountriesSearchPage';
import { HomeSectionCta, HomeSectionHeader, HomeSectionShell } from './HomeSectionPrimitives';

interface FeaturedCountriesProps {
  countries: CountryDestination[];
  status?: PublicLiveDomainStatus;
  onRetry?: () => void;
  dataMode?: 'api' | 'prototype';
  onSelectCountry: (countryName: string) => void;
  onViewAllClick: () => void;
}

export const FeaturedCountries: React.FC<FeaturedCountriesProps> = ({
  onSelectCountry,
  onViewAllClick,
  countries,
  dataMode = 'prototype',
}) => {
  const { t: publicT } = usePublicTemplateTranslation();
  const featuredCountries = countries.filter((item) => dataMode === 'prototype' || item.isFeatured);
  const visibleCountries = (featuredCountries.length ? featuredCountries : countries).slice(0, 8);

  return (
    <HomeSectionShell id="featured-countries-section">
      <HomeSectionHeader
        title={publicT('public_popular_study_abroad_destinations')}
        subtitle={publicT('public_discover_leading_countries_for_studying_abroad_their_cultures')}
        icon={<Globe className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.1]" />}
      />

      {/* Pure Clean Circular Destination Portraits — Petrol ring in Dark Mode, gently settled downward without shrinking circle diameter */}
      <div className="grid grid-cols-4 lg:grid-cols-8 gap-y-2.5 md:gap-y-3 gap-x-2 sm:gap-x-3 md:gap-x-4 w-full pt-2 pb-0.5">
        {visibleCountries.map((item) => (
          <div
            key={item.id}
            role="button"
            tabIndex={0}
            onKeyDown={function (event) {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                onSelectCountry(item.slug || item.id);
              }
            }}
            onClick={() => onSelectCountry(item.slug || item.id)}
            className="group flex flex-col items-center cursor-pointer active:scale-95 transition-all text-center min-w-0"
          >
            {/* Clean Navy-Petrol Ring in Light Mode, Crisp Petrol Ring in Dark Mode */}
            <div className="relative mt-0.5 mb-1 sm:mb-1.5">
              <div className="w-[56px] h-[56px] sm:w-[64px] sm:h-[64px] md:w-[70px] md:h-[70px] rounded-full p-[2.2px] bg-gradient-to-br from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:via-[#38C6D4] dark:to-[#0E7C86] shadow-[0_2px_6px_rgba(20,43,95,0.11)] dark:shadow-[0_2px_7px_rgba(14,124,134,0.20)] group-hover:shadow-[0_5px_14px_rgba(14,124,134,0.26)] group-hover:scale-105 transition-all duration-300">
                <div className="w-full h-full rounded-full overflow-hidden border-[1.5px] border-white dark:border-[#10264A] bg-[#142B5F]">
                  {item.imageUrl ? (
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                      referrerPolicy="no-referrer"
                      loading="eager"
                      decoding="async"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-[#142B5F] to-[#0E7C86]">
                      <CountryFlagImage
                        countryId={item.id}
                        countryName={item.name}
                        flagEmoji={item.flagEmoji}
                        flagUrl={item.flag}
                        iso2Code={item.iso2Code}
                        loading="eager"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                </div>
              </div>

              {/* Country Flag Badge Pin */}
              <div className="absolute -bottom-0.5 -right-0.5 bg-white dark:bg-[#10264A] rounded-full w-5 h-5 sm:w-5.5 sm:h-5.5 md:w-6 md:h-6 shadow-xs border border-[#142B5F]/15 dark:border-white/20 overflow-hidden p-[1.5px] flex items-center justify-center">
                <CountryFlagImage
                  countryId={item.id}
                  countryName={item.name}
                  flagEmoji={item.flagEmoji}
                  flagUrl={item.flag}
                  iso2Code={item.iso2Code}
                  loading="eager"
                />
              </div>
            </div>

            {/* Clean Navy Country Name */}
            <h4 className="font-extrabold text-[9.5px] sm:text-[11.5px] md:text-[12.5px] text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] transition-colors w-full leading-snug break-words text-center font-['Cairo',sans-serif]">
              {item.name}
            </h4>
          </div>
        ))}
      </div>

      {/* Clean Full-Width View All Button */}
      <div className="mt-2.5 sm:mt-3.5 md:mt-4 w-full">
        <HomeSectionCta
          id="btn-view-all-countries"
          label={publicT('public_browse_all_destinations_and_countries')}
          onClick={onViewAllClick}
        />
      </div>
    </HomeSectionShell>
  );
};
