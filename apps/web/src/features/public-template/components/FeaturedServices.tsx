import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  BriefcaseBusiness,
  ChevronLeft,
  GraduationCap,
} from 'lucide-react';
import type { Service, ServiceAudience } from '../types';
import type { PublicLiveDomainStatus } from '../publicLiveDataSource';
import {
  UNIFIED_SERVICES_CATALOG,
  getFeaturedServicesForSector,
} from '../data/services';
import { ServiceIcon } from './serviceIcons';
import {
  HOME_INNER_CARD_CLASS,
  HOME_INNER_ICON_CLASS,
  HomeSectionCta,
  HomeSectionHeader,
  HomeSectionShell,
} from './HomeSectionPrimitives';

interface FeaturedServicesProps {
  services: Service[];
  status?: PublicLiveDomainStatus;
  onRetry?: () => void;
  onViewAllClick?: () => void;
  onSelectService?: (service: Service) => void;
}

export const FeaturedServices: React.FC<FeaturedServicesProps> = ({
  services: sourceServices,
  onViewAllClick,
  onSelectService,
}) => {
  const { t: publicT, language } = usePublicTemplateTranslation();
  const isAr = language !== 'en';

  const [activeTab, setActiveTab] = useState<ServiceAudience>('student');
  const catalog = sourceServices.length > 0 ? sourceServices : UNIFIED_SERVICES_CATALOG;

  const visibleServices = useMemo(
    () => getFeaturedServicesForSector(activeTab, 4, catalog),
    [activeTab, catalog],
  );

  const tabs: Array<{
    id: ServiceAudience;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: 'student',
      label: isAr ? 'خدمات طلابية' : 'Student Services',
      icon: GraduationCap,
    },
    {
      id: 'general',
      label: isAr ? 'أعمال وعامة' : 'Business & General',
      icon: BriefcaseBusiness,
    },
  ];

  return (
    <HomeSectionShell>
      <HomeSectionHeader
        title={publicT('public_manaratak_services')}
        subtitle={
          isAr
            ? 'خدمات طلابية وأكاديمية وخدمات أعمال وعامة متكاملة تحت سقف واحد'
            : publicT('public_student_services_and_general_support_for_your_study')
        }
        icon={<Briefcase className="w-3.5 h-3.5 sm:w-4 sm:h-4 stroke-[2.1]" />}
      />

      {/* Sleek 2-Sector Toggle (Student Services & Business/General) */}
      <div className="flex flex-col items-center mb-2.5 md:mb-3.5">
        <div className="relative overflow-hidden inline-grid grid-cols-2 w-full max-w-[270px] sm:max-w-[330px] md:max-w-[360px] p-0.5 pb-1 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/90 border border-[#142B5F]/14 dark:border-[#DFC276]/40 gap-1 shadow-2xs">
          {tabs.map((tab) => {
            const TabIcon = tab.icon;
            const isSelected = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`!min-h-[30px] h-[30px] sm:!min-h-[32px] sm:h-[32px] py-0 px-2 sm:px-3 rounded-lg text-[10.5px] sm:text-[11.5px] font-bold transition-all duration-200 flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer font-['Cairo',sans-serif] ${
                  isSelected
                    ? 'bg-gradient-to-l from-[#142B5F] via-[#133A6A] to-[#0E7C86] text-white shadow-[0_2px_6px_rgba(20,43,95,0.2)]'
                    : 'text-[#142B5F]/75 dark:text-[#9BB4C7] hover:text-[#142B5F] dark:hover:text-white hover:bg-white/70 dark:hover:bg-white/5'
                }`}
              >
                <TabIcon
                  className={`h-3.5 w-3.5 sm:h-3.5 sm:w-3.5 shrink-0 transition-colors ${
                    isSelected
                      ? 'text-white dark:text-[#DFC276]'
                      : 'text-[#0E7C86] dark:text-[#38C6D4]'
                  }`}
                />
                <span className="truncate">{tab.label}</span>
              </button>
            );
          })}

          <div
            aria-hidden="true"
            className="pointer-events-none absolute bottom-0 inset-x-0 h-[2px] bg-[#142B5F]/10 dark:bg-[#DFC276]/18 overflow-hidden"
          >
            <div className="absolute inset-y-0 w-2/5 rounded-full bg-gradient-to-l from-transparent via-[#142B5F] to-[#0E7C86] dark:from-transparent dark:via-[#DFC276] dark:to-[#DFC276] animate-swipe-line shadow-[0_0_8px_rgba(20,43,95,0.45)] dark:shadow-[0_0_8px_rgba(223,194,118,0.65)]" />
          </div>
        </div>
      </div>

      {/* Flagship 4 Service Cards (Title-Only Compact Cards Harmonized with Tools & Roadmap) */}
      <div
        key={activeTab}
        className="flex flex-col gap-1.5 sm:gap-2 md:grid md:grid-cols-2 md:gap-3 items-stretch animate-in fade-in slide-in-from-bottom-2 duration-300"
      >
        {visibleServices.map((service) => (
          <button
            type="button"
            key={service.id}
            onClick={() => onSelectService?.(service)}
            className={`group relative h-full min-h-[46px] sm:min-h-[54px] md:min-h-[58px] flex w-full items-center gap-2 sm:gap-2.5 md:gap-3 overflow-hidden rounded-xl md:rounded-2xl py-2 sm:py-2.5 px-2.5 sm:px-3.5 text-start hover:-translate-y-0.5 active:scale-[0.99] cursor-pointer ${HOME_INNER_CARD_CLASS}`}
          >
            <div
              className={`flex h-7.5 w-7.5 sm:h-9 sm:w-9 md:h-10 md:w-10 shrink-0 items-center justify-center rounded-lg sm:rounded-xl transition-transform group-hover:scale-105 ${HOME_INNER_ICON_CLASS}`}
            >
              <ServiceIcon
                name={service.iconName}
                audience={service.audience}
                className="h-3.5 w-3.5 sm:h-4.5 sm:w-4.5 md:h-5 md:w-5 text-white stroke-[2]"
              />
            </div>

            <div className="min-w-0 flex-1">
              <h4 className="text-[10.5px] sm:text-[11.5px] md:text-[12.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] transition-colors group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] leading-snug line-clamp-2 font-['Cairo',sans-serif]">
                {service.title}
              </h4>
            </div>

            <div className="flex h-6 w-6 md:h-7 md:w-7 shrink-0 items-center justify-center rounded-full bg-[#0E7C86] group-hover:bg-[#142B5F] dark:bg-[#0E7C86] dark:group-hover:bg-[#38C6D4] border border-[#0E7C86] dark:border-[#38C6D4]/45 text-white shadow-[0_2px_6px_rgba(14,124,134,0.22)] transition-colors">
              <ChevronLeft className="h-3.5 w-3.5 md:h-4 md:w-4 text-white transition-transform group-hover:-translate-x-0.5 stroke-[2.4]" />
            </div>
          </button>
        ))}
      </div>

      {onViewAllClick && (
        <div className="mt-2.5 md:mt-4 w-full">
          <HomeSectionCta
            label={publicT('public_browse_all_services')}
            onClick={onViewAllClick}
          />
        </div>
      )}
    </HomeSectionShell>
  );
};
