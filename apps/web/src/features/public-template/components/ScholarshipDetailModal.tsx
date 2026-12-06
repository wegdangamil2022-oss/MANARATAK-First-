import React, { useState } from 'react';
import { Check, GraduationCap, Heart } from 'lucide-react';
import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import { Scholarship, Service, type FavoriteToggleMeta } from '../types';
import { DetailBackButton, useDetailSearchTarget } from './DetailUi';
import { renderOfficialScholarshipSections } from './PublishedScholarshipDetails';
import { buildScholarshipDetailViewModel } from './scholarshipDetailViewModel';

interface ScholarshipDetailModalProps {
  scholarship: Scholarship | null;
  allScholarships?: Scholarship[];
  onClose: () => void;
  onToggleFavorite: (id: string, meta?: FavoriteToggleMeta) => void;
  isFavorite: boolean;
  onAddToTracker?: (scholarship: Scholarship) => void;
  onOpenAiLetter?: (scholarshipTitle: string) => void;
  onOpenUniversity?: (universityId: string) => void;
  onOpenMajor?: (majorId: string, preferredDegreeLevel?: string) => void;
  onOpenCountry?: (countryId: string) => void;
  onOpenExam?: (examId: string) => void;
  onOpenScholarship?: (scholarshipId: string) => void;
  onOpenArticle?: (articleId: string) => void;
  onOpenService?: (service: Service) => void;
  onApplyThroughManaratak?: (scholarship: Scholarship, activeCycleId?: string | null) => void;
  contextualServices?: Service[];
  isLoadingDetails?: boolean;
  searchAnchor?: string;
  searchTerm?: string;
}

export const ScholarshipDetailModal: React.FC<ScholarshipDetailModalProps> = ({
  scholarship,
  allScholarships = [],
  onClose,
  onToggleFavorite,
  isFavorite,
  onOpenUniversity,
  onOpenMajor,
  onOpenCountry,
  onOpenExam,
  onOpenScholarship,
  onOpenArticle,
  onOpenService,
  onApplyThroughManaratak,
  contextualServices = [],
  isLoadingDetails = false,
  searchAnchor,
  searchTerm,
}) => {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  const [saveToast, setSaveToast] = useState(false);

  useDetailSearchTarget(searchAnchor, searchTerm);

  if (!scholarship) return null;

  const vm = buildScholarshipDetailViewModel(scholarship, allScholarships, language, publicT);

  const handleSaveClick = (targetId?: string) => {
    onToggleFavorite(targetId || scholarship.id, {
      title: scholarship.title,
      subtitle: [scholarship.countryFlag ? `${scholarship.countryFlag} ${scholarship.country}` : scholarship.country, scholarship.university].filter(Boolean).join(' · '),
      meta: scholarship.fundingType,
      slug: scholarship.slug || scholarship.id,
    });
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2000);
  };

  return (
    <div className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto pt-0 pb-12 text-start font-['Cairo',sans-serif] animate-in fade-in duration-200 bg-[#F6F8FA] dark:bg-[#09152F] min-h-screen mn-panel mn-scholarship-detail">
      {/* 1. TOP HERO CONTAINER (MANARATAK22: Navy Right -> Petrol Left with Refined Glass Emblem & Muted Champagne Accent) */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute top-2.5 left-2.5 md:top-3.5 md:left-4 z-30 flex flex-col md:flex-row items-center gap-1.5 md:gap-2 scale-85 md:scale-100 origin-top-left">
          <DetailBackButton onBack={onClose} mode="back" />
          <button
            type="button"
            onClick={() => handleSaveClick(scholarship.id)}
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

        {/* SVG Hero Background: Navy (#142B5F) on Right -> Petrol (#0E7C86) on Left */}
        <div className="relative w-full h-[116px] sm:h-[124px] md:h-[146px]">
          <svg
            viewBox="0 0 500 116"
            preserveAspectRatio="none"
            className="w-full h-full absolute inset-0 block"
          >
            <defs>
              <linearGradient id="scholarshipHeroNavyRight" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#142B5F" />
                <stop offset="52%" stopColor="#153B75" />
                <stop offset="100%" stopColor="#0E7C86" />
              </linearGradient>
            </defs>

            <path d="M 0,0 L 500,0 L 500,92 Q 250,112 0,92 Z" fill="url(#scholarshipHeroNavyRight)" />

            <g opacity="0.18">
              <path
                d="M -50,30 Q 120,-10 260,35 T 550,20"
                stroke="#DFC276"
                strokeWidth="1.25"
                fill="none"
              />
              <path
                d="M -30,62 Q 150,22 320,56 T 560,36"
                stroke="#DFC276"
                strokeWidth="0.9"
                fill="none"
              />
              <circle cx="40" cy="24" r="1.4" fill="#DFC276" />
              <circle cx="56" cy="18" r="1" fill="#DFC276" />
              <circle cx="448" cy="22" r="1.4" fill="#DFC276" />
              <circle cx="462" cy="36" r="1" fill="#DFC276" />
            </g>

            <path
              d="M 0,92 Q 250,112 500,92"
              fill="none"
              stroke="#DFC276"
              strokeOpacity="0.65"
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          </svg>

          {/* Hero Content: Clean Glass Emblem + Scholarship Title */}
          <div
            className="absolute inset-0 flex items-center gap-3 md:gap-4 px-4 sm:px-6 md:px-8 pt-1 pb-4 z-10"
            dir={publicDir}
          >
            <div className="w-11 h-11 md:w-14 md:h-14 rounded-2xl bg-white/10 backdrop-blur-md border border-[#DFC276]/45 flex items-center justify-center shadow-[0_6px_18px_rgba(0,0,0,0.18)] shrink-0">
              <GraduationCap className="w-6 h-6 md:w-7 md:h-7 text-[#DFC276]" strokeWidth={1.85} />
            </div>

            <div className="flex flex-col text-start min-w-0 flex-1 pl-8 sm:pl-9 md:pl-16">
              <h1 className="text-[13.5px] sm:text-[14.5px] md:text-lg lg:text-xl font-bold text-white leading-snug line-clamp-2 break-words drop-shadow-2xs">
                {vm.heroTitle}
              </h1>
              {vm.heroTitleEn && (
                <p className="text-[9.5px] sm:text-[10.5px] md:text-xs font-semibold text-[#DDEFF2] font-['Cairo',sans-serif] mt-0.5 tracking-wide truncate">
                  {vm.heroTitleEn}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* UNIFIED OFFICIAL CSC CONDITIONAL TEMPLATE BODY (Prototype & Live DB) */}
      {renderOfficialScholarshipSections(
        {
          scholarship,
          allScholarships,
          contextualServices,
          isFavorite,
          onToggleFavorite: handleSaveClick,
          onOpenUniversity,
          onOpenMajor,
          onOpenCountry,
          onOpenExam,
          onOpenScholarship,
          onOpenArticle,
          onOpenService,
          onApplyThroughManaratak,
          isLoadingDetails,
          showActionButtons: true,
        },
        publicT,
        publicDir,
        language,
      )}

      {/* Save Notification Toast */}
      {saveToast && (
        <div className="fixed bottom-6 inset-x-4 max-w-xs mx-auto bg-[#142B5F] border border-[#DFC276]/35 text-white px-4 py-2.5 rounded-full shadow-2xl z-50 flex items-center justify-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-bottom-2">
          <Check className="w-3.5 h-3.5 text-[#DFC276]" />
          <span>
            {isFavorite
              ? publicT('public_scholarship_added_to_my_favorites')
              : publicT('public_scholarship_removed_from_my_favorites')}
          </span>
        </div>
      )}
    </div>
  );
};
