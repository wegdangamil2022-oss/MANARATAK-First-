import { useTranslation as usePublicTemplateTranslation } from '../../../../i18n/I18nProvider';
import React, { useState } from 'react';
import {
  ArrowUpLeft,
  GraduationCap,
  Dna,
  Zap,
  Scale,
  Layers,
  BookOpen,
  ListChecks,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Major } from '../../types';
import {
  MAJOR_INNER_BOX_CLASS,
  MAJOR_SECTION_CARD_CLASS,
  MAJOR_TABLE_BODY_ROW_CLASS,
  MAJOR_TABLE_HEADER_ROW_CLASS,
  MAJOR_TABLE_ROW_BAR_CLASS,
  MAJOR_TABLE_WRAPPER_CLASS,
  MajorPetrolCheckMarker,
  MajorSectionHeader,
  splitMentionedMajorNames,
} from './MajorDetailPrimitives';

interface DoctorateAcademicBackgroundsSliderProps {
  major: Major;
  mode?: 'doctorate' | 'master';
  onOpenMajor?: (
    majorQueryOrId: string,
    preferredDegreeLevel?: 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP',
  ) => void;
}

export const DoctorateAcademicBackgroundsSlider: React.FC<
  DoctorateAcademicBackgroundsSliderProps
> = ({ major, mode = 'doctorate', onOpenMajor }) => {
  const { t: publicT, dir: publicDir } = usePublicTemplateTranslation();

  const [activeTab, setActiveTab] = useState<number>(0);
  const [direction, setDirection] = useState<number>(0);

  const isMaster = mode === 'master';

  const allTabs = isMaster
    ? [
        {
          id: 0,
          title:
            publicDir === 'rtl'
              ? 'تخصصات بكالوريوس مرتبطة مباشرة'
              : 'Directly Related Bachelor Majors',
          tabLabel: publicDir === 'rtl' ? 'بكالوريوس مرتبطة' : 'Direct Bachelor',
          icon: GraduationCap,
          items: major.targetBackgrounds || [],
          description:
            publicDir === 'rtl'
              ? 'التخصصات الجامعية المؤهلة مباشرة للالتحاق ببرنامج الماجستير.'
              : 'Undergraduate majors directly eligible for master admission.',
        },
        {
          id: 1,
          title: publicT('public_related_majors_that_may_be_accepted'),
          tabLabel: publicT('public_related_majors_3'),
          icon: Dna,
          items: major.closeBackgrounds || [],
          description:
            publicDir === 'rtl'
              ? 'تخصصات قريبة أو بينية قد تُقبل وفق الخلفية الأكاديمية ومعايير الجامعة.'
              : 'Closely related or interdisciplinary majors that may be accepted.',
        },
        {
          id: 2,
          title:
            publicDir === 'rtl'
              ? 'تخصصات قد تحتاج مقررات استدراكية'
              : 'Majors Requiring Bridging Courses',
          tabLabel: publicDir === 'rtl' ? 'تحتاج استدراكية' : 'Bridging Needed',
          icon: BookOpen,
          items: major.remedialBackgrounds || [],
          description:
            publicDir === 'rtl'
              ? 'خلفيات أكاديمية قد يُطلب منها استكمال مقررات تمهيدية أو استدراكية.'
              : 'Backgrounds that may require prerequisite or bridging coursework.',
        },
        {
          id: 3,
          title:
            publicDir === 'rtl'
              ? 'المتطلبات التأسيسية أو الاستدراكية'
              : 'Foundational & Prerequisite Requirements',
          tabLabel: publicDir === 'rtl' ? 'المتطلبات التأسيسية' : 'Prerequisites',
          icon: ListChecks,
          items: major.foundationPrerequisites || [],
          description:
            publicDir === 'rtl'
              ? 'المهارات أو المقررات التأسيسية المطلوبة للنجاح في دراسة الماجستير.'
              : 'Foundational knowledge or coursework required for the program.',
        },
      ]
    : [
        {
          id: 0,
          title: publicT('public_related_masters_specializations'),
          tabLabel: publicT('public_related_masters'),
          icon: GraduationCap,
          items: major.targetBackgrounds || [],
          description: publicT('public_academic_backgrounds_directly_eligible_for_doctoral_admission'),
        },
        {
          id: 1,
          title: publicT('public_related_majors_that_may_be_accepted'),
          tabLabel: publicT('public_related_majors_3'),
          icon: Dna,
          items: major.closeBackgrounds || [],
          description: publicT('public_closely_related_interdisciplinary_or_applied_majors_that_may'),
        },
        {
          id: 2,
          title: publicT('public_direct_entry_after_a_bachelors'),
          tabLabel: publicT('public_direct_entry'),
          icon: Zap,
          items: major.directEntryInfo || [],
          description: publicT('public_direct_entry_for_outstanding_applicants_or_integrated_bs'),
        },
        {
          id: 3,
          title: publicT('public_required_experience_or_license'),
          tabLabel: publicT('public_experience_and_licensing'),
          icon: Scale,
          items: major.experienceOrLicensing || [],
          description: publicT('public_clinical_professional_and_licensing_entry_requirements'),
        },
      ];

  const tabs = allTabs.filter((tab) => tab.items.length > 0);
  const bachelorRelationRows = isMaster ? major.bachelorRelationRows || [] : [];

  if (tabs.length === 0 && bachelorRelationRows.length === 0) {
    return null;
  }

  const safeActiveTab = Math.min(activeTab, Math.max(0, tabs.length - 1));
  const currentTab = tabs[safeActiveTab];

  const handleSelectTab = (index: number) => {
    setDirection(index > safeActiveTab ? 1 : -1);
    setActiveTab(index);
  };

  const handleDragEnd = (_: unknown, info: { offset: { x: number } }) => {
    const swipeThreshold = 40;
    if (info.offset.x > swipeThreshold) {
      if (safeActiveTab < tabs.length - 1) {
        setDirection(1);
        setActiveTab(safeActiveTab + 1);
      }
    } else if (info.offset.x < -swipeThreshold) {
      if (safeActiveTab > 0) {
        setDirection(-1);
        setActiveTab(safeActiveTab - 1);
      }
    }
  };

  const tabGridColsClass =
    tabs.length === 1
      ? 'grid-cols-1'
      : tabs.length === 2
        ? 'grid-cols-2'
        : tabs.length === 3
          ? 'grid-cols-2 sm:grid-cols-3'
          : 'grid-cols-2 sm:grid-cols-4';

  return (
    <div className={MAJOR_SECTION_CARD_CLASS} dir={publicDir}>
      <MajorSectionHeader
        id={isMaster ? 'major-target-backgrounds' : 'major-academic-backgrounds'}
        icon={Layers}
        title={
          isMaster
            ? publicT('public_3_target_academic_backgrounds_for_admission')
            : publicT('public_4_suitable_academic_backgrounds_and_entry_paths')
        }
      />

      {tabs.length > 0 && currentTab && (
        <>
          {/* Clean Segmented Tab Buttons — Official White / #F6F8FA / Navy-Petrol */}
          {tabs.length > 1 && (
            <div
              className={`relative mb-3 rounded-xl ${MAJOR_INNER_BOX_CLASS} p-1.5 font-['Cairo',sans-serif]`}
            >
              <div className={`grid ${tabGridColsClass} gap-1.5`}>
                {tabs.map((tab, idx) => {
                  const Icon = tab.icon;
                  const isActive = safeActiveTab === idx;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => handleSelectTab(idx)}
                      className={`py-2 px-2.5 rounded-xl flex items-center justify-center gap-1.5 transition-all duration-200 cursor-pointer select-none text-center font-['Cairo',sans-serif] ${
                        isActive
                          ? 'bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] text-white border border-[#142B5F]/20 shadow-[0_3px_10px_rgba(20,43,95,0.18)] font-bold mn-inverse'
                          : 'bg-white dark:bg-[#10264A] text-[#142B5F] dark:text-[#EDF5F5] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/40 hover:bg-[#DDEFF2]/25 dark:hover:bg-[#152E56] font-bold mn-panel'
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 transition-colors ${
                          isActive
                            ? 'bg-white/15 text-[#DFC276]'
                            : 'bg-[#DDEFF2]/70 dark:bg-[#0E7C86]/20 text-[#0E7C86] dark:text-[#34BFC9]'
                        }`}
                      >
                        <Icon className="w-3 h-3" />
                      </span>
                      <span className="text-[10.5px] sm:text-[11px] leading-tight truncate font-['Cairo',sans-serif]">
                        {tab.tabLabel}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Swipeable Slide Content Container */}
          <div
            className={`relative overflow-hidden rounded-xl ${MAJOR_INNER_BOX_CLASS} p-3 sm:p-3.5 font-['Cairo',sans-serif]`}
          >
            <AnimatePresence mode="wait" initial={false} custom={direction}>
              <motion.div
                key={currentTab.id}
                custom={direction}
                initial={{ opacity: 0, x: direction > 0 ? -30 : 30 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: direction > 0 ? 30 : -30 }}
                transition={{ duration: 0.22, ease: [0.25, 1, 0.5, 1] }}
                drag={tabs.length > 1 ? 'x' : false}
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.2}
                onDragEnd={handleDragEnd}
                className="w-full space-y-2.5 text-start cursor-grab active:cursor-grabbing font-['Cairo',sans-serif]"
              >
                {/* Slide Header */}
                <div className="flex items-center gap-2.5 pb-2.5 border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                  <div className="w-8 h-8 rounded-xl bg-[#142B5F] text-[#DFC276] flex items-center justify-center shadow-[0_2px_8px_rgba(20,43,95,0.18)] shrink-0">
                    {React.createElement(currentTab.icon, { className: 'w-4 h-4 text-[#DFC276]' })}
                  </div>
                  <div className="flex-1 min-w-0">
                    <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug font-['Cairo',sans-serif]">
                      {currentTab.title}
                    </h3>
                    <p className="text-[10.5px] sm:text-[11px] text-[#5C707C] dark:text-[#9BB4C7] font-bold mt-0.5 leading-relaxed font-['Cairo',sans-serif]">
                      {currentTab.description}
                    </p>
                  </div>
                </div>

                {/* Slide Items Content */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 font-['Cairo',sans-serif]">
                  {currentTab.items.map((item, idx) => {
                    const isClickableMajorTab =
                      Boolean(onOpenMajor) &&
                      (currentTab.id === 0 || currentTab.id === 1 || (isMaster && currentTab.id === 2));
                    const targetDegreeLevel: 'BACHELOR' | 'MASTER' = isMaster ? 'BACHELOR' : 'MASTER';
                    const colSpanClass =
                      idx === currentTab.items.length - 1 && currentTab.items.length % 2 === 1
                        ? 'sm:col-span-2'
                        : '';
                    if (isClickableMajorTab) {
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onOpenMajor?.(item, targetDegreeLevel)}
                          className={`group flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/45 hover:bg-[#DDEFF2]/25 dark:hover:bg-[#152E56] transition-all duration-200 text-start h-full mn-panel font-['Cairo',sans-serif] cursor-pointer ${colSpanClass}`}
                        >
                          <div className="flex items-center gap-2 min-w-0 flex-1">
                            <MajorPetrolCheckMarker />
                            <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] group-hover:text-[#0E7C86] dark:group-hover:text-[#34BFC9] leading-snug flex-1 font-['Cairo',sans-serif] transition-colors">
                              {item}
                            </span>
                          </div>
                          <ArrowUpLeft className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] group-hover:scale-110 transition-transform shrink-0" />
                        </button>
                      );
                    }
                    return (
                      <div
                        key={idx}
                        className={`group flex items-center justify-between gap-2 p-2.5 rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/40 hover:bg-[#DDEFF2]/20 dark:hover:bg-[#152E56] transition-all duration-200 text-start h-full mn-panel font-['Cairo',sans-serif] ${colSpanClass}`}
                      >
                        <div className="flex items-center gap-2 min-w-0 flex-1">
                          <MajorPetrolCheckMarker />
                          <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1 font-['Cairo',sans-serif]">
                            {item}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </>
      )}

      {/* Fallback only when no navigation tabs exist — never duplicate below the tabs */}
      {tabs.length === 0 && bachelorRelationRows.length > 0 && (
        <div className={`mt-3.5 space-y-2 font-['Cairo',sans-serif]`}>
          <h3 className="text-[11.5px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
            {publicDir === 'rtl' ? 'العلاقة بتخصصات البكالوريوس' : 'Relation to Bachelor Majors'}
          </h3>
          <div className={MAJOR_TABLE_WRAPPER_CLASS}>
            <table className="w-full text-start border-collapse table-fixed font-['Cairo',sans-serif]">
              <thead>
                <tr className={MAJOR_TABLE_HEADER_ROW_CLASS}>
                  <th className="py-2.5 px-3 text-[11px] sm:text-[11.5px] font-bold text-white w-[36%] sm:w-[32%] border-l border-white/15">
                    {publicDir === 'rtl' ? 'نوع العلاقة' : 'Relationship Type'}
                  </th>
                  <th className="py-2.5 pr-3 pl-3.5 text-[11px] sm:text-[11.5px] font-bold text-white w-[64%] sm:w-[68%]">
                    {publicDir === 'rtl' ? 'التخصصات المرتبطة' : 'Related Majors'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#142B5F]/8 dark:divide-white/10">
                {bachelorRelationRows.map((row, idx) => (
                  <tr key={idx} className={MAJOR_TABLE_BODY_ROW_CLASS}>
                    <td className="relative py-2.5 pr-3.5 pl-2.5 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 align-middle break-words">
                      <span aria-hidden="true" className={MAJOR_TABLE_ROW_BAR_CLASS} />
                      {row.relationType}
                    </td>
                    <td className="py-2.5 pr-3 pl-3.5 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#DCE8F2] leading-relaxed align-middle">
                      {onOpenMajor && splitMentionedMajorNames(row.majors).length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {splitMentionedMajorNames(row.majors).map((majorName, mIdx) => (
                            <button
                              key={mIdx}
                              type="button"
                              onClick={() => onOpenMajor(majorName, 'BACHELOR')}
                              className="inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/25 dark:border-[#34BFC9]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2 py-0.5 text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86] hover:text-[#0E7C86] dark:hover:text-[#34BFC9] transition-colors cursor-pointer"
                            >
                              <span>{majorName}</span>
                              <ArrowUpLeft className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                            </button>
                          ))}
                        </div>
                      ) : (
                        row.majors
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
