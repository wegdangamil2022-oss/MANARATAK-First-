import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import {
  ArrowUpLeft,
  BookOpen,
  FileText,
  GraduationCap,
  Layers,
  Microscope,
  Award,
  Sparkles,
  ShieldAlert,
  Compass,
  Briefcase,
  UserCheck,
  GitCompare,
  ListChecks,
  FlaskConical,
  Target,
  ShieldCheck,
  Building,
  Library,
  Scale,
  HeartPulse,
  Heart,
  Check,
  Wrench,
} from 'lucide-react';
import { Major, type FavoriteToggleMeta } from '../types';
import { enrichMajorFromContentSections } from '../majorDetailTemplateParser';
import { FellowshipDetailView } from './modal/FellowshipDetailView';
import { DoctorateAcademicBackgroundsSlider } from './modal/DoctorateAcademicBackgroundsSlider';
import { MajorOpportunitiesHub } from './modal/MajorOpportunitiesHub';
import {
  MAJOR_CONTENT_WRAPPER_CLASS,
  MAJOR_INNER_BOX_CLASS,
  MAJOR_INNER_BOX_HOVER_CLASS,
  MAJOR_NAVY_PETROL_BAR_CLASS,
  MAJOR_SECTION_CARD_CLASS,
  MAJOR_SUBGROUP_ICON_CLASS,
  MAJOR_TABLE_BODY_ROW_CLASS,
  MAJOR_TABLE_HEADER_ROW_CLASS,
  MAJOR_TABLE_ROW_BAR_CLASS,
  MAJOR_TABLE_WRAPPER_CLASS,
  MajorDetailFooterActions,
  MajorDoubleCircleMarker,
  MajorDualBarMarker,
  MajorGeometricAlertMarker,
  MajorImportantNoteBox,
  MajorParagraphLeadSquare,
  MajorPetrolCheckMarker,
  MajorPetrolDiamond,
  MajorSectionHeader,
  splitMentionedMajorNames,
} from './modal/MajorDetailPrimitives';
import type { MajorPublicRelationshipGraph } from '../usePublicRelationshipGraph';
import { DetailBackButton, useDetailSearchTarget } from './DetailUi';

interface MajorDetailModalProps {
  dataMode?: 'api' | 'prototype';
  major: Major;
  relationshipGraph?: MajorPublicRelationshipGraph;
  relationshipGraphStatus?: 'loading' | 'ready' | 'unavailable';
  onClose: () => void;
  onOpenUniversity?: (universityId: string) => void;
  onOpenScholarship?: (scholarshipId: string) => void;
  onOpenCourse?: (courseQuery: string) => void;
  onOpenCourseCollection?: (field: string) => void;
  onBrowseRelatedCourses?: (major: Major) => void;
  onBrowseRelatedScholarships?: (major: Major) => void;
  onBrowseRelatedUniversities?: (major: Major) => void;
  onOpenMajor?: (
    majorId: string,
    preferredDegreeLevel?: 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP',
  ) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  searchAnchor?: string;
  searchTerm?: string;
}

export const MajorDetailModal: React.FC<MajorDetailModalProps> = ({
  major: rawMajor,
  dataMode = 'api',
  relationshipGraph,
  relationshipGraphStatus = 'ready',
  onClose,
  onOpenUniversity,
  onOpenScholarship,
  onOpenCourse,
  onBrowseRelatedCourses,
  onBrowseRelatedScholarships,
  onBrowseRelatedUniversities,
  onOpenMajor,
  isFavorite = false,
  onToggleFavorite,
  searchAnchor,
  searchTerm,
}) => {
  const { t: publicT, dir: publicDir } = usePublicTemplateTranslation();
  const isPrototype = dataMode === 'prototype';

  const major = React.useMemo(
    () => (rawMajor.contentSections?.length ? enrichMajorFromContentSections(rawMajor) : rawMajor),
    [rawMajor],
  );

  const [localFavorite, setLocalFavorite] = React.useState(isFavorite);
  const [saveToast, setSaveToast] = React.useState<string | null>(null);

  React.useEffect(() => {
    setLocalFavorite(isFavorite);
  }, [isFavorite]);

  const effectiveFavorite = onToggleFavorite ? isFavorite : localFavorite;

  const showToast = (msg: string) => {
    setSaveToast(msg);
    window.setTimeout(() => setSaveToast(null), 2000);
  };

  const handleSaveClick = () => {
    const nextState = !effectiveFavorite;
    if (onToggleFavorite) {
      onToggleFavorite(major.id, {
        title: major.name,
        subtitle: major.nameEn || major.category,
        meta: major.category,
        slug: major.slug || major.id,
      });
    } else {
      setLocalFavorite((prev) => !prev);
    }
    showToast(nextState ? 'تمت إضافة التخصص إلى مفضلتي' : 'تمت إزالة التخصص من مفضلتي');
  };

  const handleShareClick = () => {
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText && shareUrl) {
      navigator.clipboard.writeText(shareUrl).catch(() => {});
    }
    showToast('تم نسخ رابط التخصص للمشاركة');
  };

  useDetailSearchTarget(searchAnchor, searchTerm);

  const sectionCardClass = MAJOR_SECTION_CARD_CLASS;
  const innerBoxClass = MAJOR_INNER_BOX_CLASS;
  const navyPetrolBarClass = MAJOR_NAVY_PETROL_BAR_CLASS;
  const tableRowBarClass = MAJOR_TABLE_ROW_BAR_CLASS;

  const renderMajorSectionHeader = (props: {
    id?: string;
    icon: React.ComponentType<{ className?: string }>;
    title: string;
    subtitle?: string;
    className?: string;
  }) => <MajorSectionHeader {...props} />;

  // Determine degree level
  const degreeCodeUpper = (major.degreeLevelName || '').trim().toUpperCase();
  const isFellowship =
    degreeCodeUpper === 'FELLOWSHIP' ||
    major.degreeLevels?.includes('زمالة أبحاث') ||
    major.code?.toUpperCase().startsWith('FEL') ||
    major.degreeLevelDisplay?.includes('زمالة') ||
    major.degreeLevelName?.includes('زمالة');
  const isDoctorate =
    (degreeCodeUpper === 'DOCTORATE' ||
      major.degreeLevels?.includes('دكتوراه') ||
      major.code?.toUpperCase().startsWith('DOC')) &&
    !isFellowship;
  const isMaster =
    (degreeCodeUpper === 'MASTER' ||
      major.degreeLevels?.includes('ماجستير') ||
      major.code?.toUpperCase().startsWith('MAS')) &&
    !isDoctorate &&
    !isFellowship;

  // Dynamic lists — prototype fallbacks are strictly disabled in live API mode
  const skillsList =
    major.acquiredSkills && major.acquiredSkills.length > 0
      ? major.acquiredSkills
      : isPrototype
        ? [
            'أخذ التاريخ المرضي.',
            'إجراء الفحص السريري الأساسي.',
            'صياغة قائمة المشكلات الطبية.',
            'بناء التشخيص التفريقي.',
            'تفسير الفحوص المخبرية الأساسية.',
            'تفسير الصور الطبية الأساسية ضمن مستوى التدريب.',
            'تطبيق مبادئ العلاج الدوائي الآمن.',
            'التعرف على الحالات الطارئة.',
            'بدء الإجراءات الطبية الأولية.',
            'أداء المهارات والإجراءات السريرية الأساسية تحت الإشراف.',
            'الوقاية ومكافحة العدوى.',
            'سلامة المرضى.',
            'توثيق المعلومات الطبية.',
            'كتابة الملخصات السريرية.',
          ]
        : [];

  const tracksList =
    major.subSpecialties && major.subSpecialties.length > 0
      ? major.subSpecialties
      : isPrototype
        ? [
            'الطب الباطني.',
            'الجراحة والتخصصات الجراحية.',
            'طب الأطفال.',
            'النساء والولادة.',
            'طب الأسرة.',
            'طب الطوارئ.',
            'الطب النفسي.',
            'الأشعة والتصوير الطبي.',
            'علم الأمراض والمختبرات.',
            'التخدير والعناية الحرجة.',
            'الصحة العامة والطب الوقائي.',
          ]
        : [];

  const workFieldsList =
    major.workFields && major.workFields.length > 0
      ? major.workFields
      : isPrototype
        ? [
            'المستشفيات.',
            'العيادات.',
            'مراكز الرعاية الصحية الأولية.',
            'خدمات الطوارئ.',
            'الصحة العامة.',
            'الوقاية.',
            'البحث الطبي والسريري.',
            'التعليم الطبي بعد استكمال المتطلبات.',
            'الإدارة والسياسات الصحية بعد التأهيل المناسب.',
            'الصناعات الدوائية.',
            'شركات التقنيات الطبية في الأدوار الطبية والعلمية.',
          ]
        : [];

  const relatedJobsList: Array<{ job: string; entry?: string; matchRate?: string; notes?: string }> =
    major.relatedJobs && major.relatedJobs.length > 0
      ? major.relatedJobs
      : isPrototype
        ? [
            { job: 'طبيب امتياز / طبيب متدرب', matchRate: 'مباشرة', notes: 'بعد إكمال الدرجة وفق نظام الدولة' },
            { job: 'طبيب عام', matchRate: 'عالية جداً', notes: 'بعد استكمال الترخيص والمتطلبات المحلية' },
            { job: 'طبيب مقيم', matchRate: 'مباشرة', notes: 'بعد القبول في برنامج إقامة' },
            {
              job: 'باحث طبي / مساعد أبحاث سريرية',
              matchRate: 'مناسبة',
              notes: 'ممكن بعد الدرجة، مع تأهيل إضافي لبعض الوظائف',
            },
            { job: 'مسؤول طبي أو صحي', matchRate: 'متوسطة', notes: 'غالبًا يحتاج خبرة أو تأهيلًا إضافيًا' },
          ]
        : [];

  const postgradList =
    major.postDoctoralOpportunities && major.postDoctoralOpportunities.length > 0
      ? major.postDoctoralOpportunities
      : major.postgraduateOpportunities && major.postgraduateOpportunities.length > 0
        ? major.postgraduateOpportunities
        : isPrototype
          ? [
              'الصحة العامة.',
              'الوبائيات.',
              'البحث السريري.',
              'التعليم الطبي.',
              'الإدارة الصحية.',
              'العلوم الطبية الحيوية.',
              'الطب الجزيئي.',
              'المعلوماتية الصحية.',
              'الصحة العالمية.',
              'الأخلاقيات الطبية.',
            ]
          : [];

  const relationshipDemo = {
    universities: relationshipGraph?.universities ?? [],
    scholarships: relationshipGraph?.scholarships ?? [],
    courses: relationshipGraph?.courses ?? [],
    countries: [] as Array<{ id: string; name: string; meta: string }>,
    academicPath: [] as Array<{ id: string; degree: string; name: string; meta: string }>,
    similarMajorLinks: {} as Record<string, string>,
  };

  const similarMajorsList =
    major.similarMajors && major.similarMajors.length > 0
      ? major.similarMajors
      : isPrototype
        ? [
            { name: 'الطب العام', difference: 'غالبًا تسمية بديلة أو محلية للدرجة الطبية الأساسية' },
            { name: 'الطب البشري', difference: 'غالبًا اسم بديل يميز طب الإنسان عن الطب البيطري' },
            {
              name: 'العلوم الطبية',
              difference: 'يدرس العلوم الطبية لكنه لا يؤهل عادةً لممارسة مهنة الطبيب',
            },
            {
              name: 'العلوم الطبية الحيوية',
              difference: 'يركز أكثر على البحث والآليات البيولوجية والجزيئية للمرض',
            },
          ]
        : [];

  const alertPoints =
    major.academicAlertPoints && major.academicAlertPoints.length > 0
      ? major.academicAlertPoints
      : isPrototype && !major.academicAlert
        ? [
            {
              num: '١',
              title: publicT('public_professional_practice_and_licensing'),
              desc: 'الحصول على الدرجة الطبية الأولى لا يمنح الحق في الممارسة المستقلة مباشرة؛ بل يتطلب إتمام سنة الامتياز واجتياز اختبارات مزاولة المهنة والتسجيل في الهيئة الصحية المعنية.',
            },
            {
              num: '٢',
              title: publicT('public_specialist_and_surgical_titles'),
              desc: 'حمل لقب طبيب اختصاصي أو جرّاح يتطلب الالتحاق ببرنامج إقامة طبية (Residency) وتدريب سريري تخصصي بعد التخرج من كلية الطب.',
            },
          ]
        : [];

  const cleanAcademicDomain = [major.academicField, major.professionalOrResearchField, major.category]
    .map((v) =>
      (v?.trim() || '')
        .replace(/^(?:كلي[ةه]\s+|Faculty\s+of\s+|College\s+of\s+)/i, '')
        .trim(),
    )
    .find((v) => v && v !== 'تخصص أكاديمي' && v !== 'غير مصنف');

  const degreeDisplayLabel =
    major.degreeLevelDisplay ||
    (major.degreeLevels && major.degreeLevels.length > 0 ? major.degreeLevels.join('، ') : '') ||
    major.degreeLevelName ||
    '';

  const relatedMasterMajorsText =
    major.relatedMasterMajors ||
    (isPrototype ? publicT('public_mas_0001_medical_sciences_with_potential_links_to') : '');

  const aboutParagraphs = major.aboutMajor
    ? major.aboutMajor
        .split(/\n\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
    : isPrototype
      ? isDoctorate
        ? [
            publicT('public_a_medical_sciences_doctorate_trains_researchers_to_produce'),
            publicT('public_at_doctoral_level_students_lead_independent_research_address'),
          ]
        : [
            publicT(
              'public_an_advanced_academic_program_providing_comprehensive_scientific_knowledge',
            ),
          ]
      : [];

  const hasBachelorOrMasterStudyContent =
    !isDoctorate &&
    Boolean(
      major.natureOfStudy ||
        major.whatYouWillStudy?.length ||
        major.foundationSubjects?.length ||
        major.coreSubjects?.length ||
        major.electiveSubjects?.length ||
        major.researchMethodologies?.length ||
        major.practicalSide?.length ||
        major.practicalSideProse,
    );

  const hasDoctorateAdvancedCourses =
    isDoctorate &&
    Boolean(
      major.advancedTheory?.length ||
        major.researchMethodologies?.length ||
        major.ethicsAndIntegrity?.length,
    );

  const hasPostgradSection =
    postgradList.length > 0 ||
    Boolean(major.postgraduateOpportunitiesIntro) ||
    Boolean(isMaster && major.professionalCertifications?.length);

  const alertParagraphs = major.academicAlert
    ? major.academicAlert
        .split(/\n\n+/)
        .map((p) => p.trim())
        .filter(Boolean)
    : isPrototype && isDoctorate
      ? [publicT('public_a_doctorate_is_a_research_degree_and_does')]
      : [];

  const hasAlertSection = alertParagraphs.length > 0 || alertPoints.length > 0;

  return (
    <div className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto pt-0 pb-12 text-start font-['Cairo',sans-serif] animate-in fade-in duration-200 bg-[#F6F8FA] dark:bg-[#09152F] min-h-screen relative mn-panel mn-major-detail">
      {/* 1. TOP HERO CONTAINER */}
      <div className="relative w-full overflow-hidden">
        <div className="absolute top-2.5 left-2.5 md:top-3.5 md:left-4 z-30 flex flex-col md:flex-row items-center gap-1.5 md:gap-2 scale-85 md:scale-100 origin-top-left">
          <DetailBackButton onBack={onClose} mode="back" />
          <button
            type="button"
            onClick={handleSaveClick}
            className="mn-detail-close transition-all active:scale-95 cursor-pointer"
            aria-label={effectiveFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            title={effectiveFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
          >
            <Heart
              className={`h-3.5 w-3.5 md:h-4 md:w-4 ${
                effectiveFavorite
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
              <linearGradient id="majorHeroNavyRight" x1="100%" y1="0%" x2="0%" y2="100%">
                <stop offset="0%" stopColor="#142B5F" />
                <stop offset="52%" stopColor="#153B75" />
                <stop offset="100%" stopColor="#0E7C86" />
              </linearGradient>
            </defs>

            <path d="M 0,0 L 500,0 L 500,90 Q 250,112 0,90 Z" fill="url(#majorHeroNavyRight)" />

            <g opacity="0.16">
              <path
                d="M -50,30 Q 120,-10 260,35 T 550,20"
                stroke="#DDEFF2"
                strokeWidth="1.2"
                fill="none"
              />
              <path
                d="M -30,60 Q 150,20 320,55 T 560,35"
                stroke="#DFC276"
                strokeWidth="0.9"
                fill="none"
              />
              <circle cx="42" cy="26" r="1.2" fill="#DFC276" />
              <circle cx="452" cy="24" r="1.2" fill="#DDEFF2" />
            </g>

            <path
              d="M 0,90 Q 250,112 500,90"
              fill="none"
              stroke="#DFC276"
              strokeOpacity="0.85"
              strokeWidth="1.8"
              strokeLinecap="round"
            />
          </svg>

          {/* Hero Content */}
          <div
            className="absolute inset-0 flex items-center justify-between gap-3 md:gap-4 px-4 sm:px-6 md:px-10 pt-1 pb-4 z-10"
            dir={publicDir}
          >
            <div className="flex items-center gap-3 md:gap-4 min-w-0 flex-1 pl-10 md:pl-20">
              <div className="w-11 h-11 md:w-14 md:h-14 rounded-full border border-[#DFC276]/75 flex items-center justify-center p-2 shadow-[0_6px_18px_rgba(9,19,43,0.28)] bg-white/10 backdrop-blur-[2px] shrink-0">
                {isFellowship ? (
                  <HeartPulse className="w-5.5 h-5.5 md:w-6.5 md:h-6.5 text-[#DFC276]" />
                ) : isDoctorate || isMaster ? (
                  <Microscope className="w-5.5 h-5.5 md:w-6.5 md:h-6.5 text-[#DFC276]" />
                ) : (
                  <svg viewBox="0 0 40 40" className="w-full h-full">
                    <defs>
                      <linearGradient id="goldCapGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor="#F8E2A8" />
                        <stop offset="55%" stopColor="#DFC276" />
                        <stop offset="100%" stopColor="#DFC276" />
                      </linearGradient>
                    </defs>
                    <polygon
                      points="20,6 37,14 20,22 3,14"
                      fill="url(#goldCapGrad)"
                      stroke="#FFF4CC"
                      strokeWidth="0.7"
                    />
                    <path
                      d="M9,17.5 v6 c0,3.5 4.8,6.5 11,6.5 s11,-3 11,-6.5 v-6"
                      fill="url(#goldCapGrad)"
                      stroke="#FFF4CC"
                      strokeWidth="0.55"
                    />
                    <path
                      d="M20,14 L34,16.5 v8.5"
                      stroke="#F8E2A8"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                    <circle cx="34" cy="26" r="1.7" fill="#F8E2A8" />
                  </svg>
                )}
              </div>

              <div className="flex flex-col text-start min-w-0 flex-1">
                <h1 className="text-[15.5px] sm:text-[17px] md:text-xl lg:text-2xl font-extrabold text-white leading-tight truncate drop-shadow-xs font-['Cairo',sans-serif]">
                  {major.name}
                </h1>
                {major.nameEn && (
                  <p className="text-[11px] sm:text-[11.5px] md:text-sm font-semibold text-[#DDEFF2] font-['Cairo',sans-serif] mt-0.5 tracking-wide truncate">
                    {major.nameEn}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Official Degree-Specific Template Router */}
      {isFellowship ? (
        <FellowshipDetailView
          major={major}
          dataMode={dataMode}
          relationshipGraph={relationshipGraph}
          relationshipGraphStatus={relationshipGraphStatus}
          onOpenMajor={onOpenMajor}
          onOpenCourse={onOpenCourse}
          onOpenScholarship={onOpenScholarship}
          onOpenUniversity={onOpenUniversity}
          onBrowseRelatedCourses={onBrowseRelatedCourses}
          onBrowseRelatedScholarships={onBrowseRelatedScholarships}
          onBrowseRelatedUniversities={onBrowseRelatedUniversities}
          effectiveFavorite={effectiveFavorite}
          onSaveClick={handleSaveClick}
          onShareClick={handleShareClick}
        />
      ) : (
        /* MAIN CONTENT WRAPPER (Official Bachelor / Master / Doctorate Template) */
        <div className={MAJOR_CONTENT_WRAPPER_CLASS} dir={publicDir}>
          {/* 1. BASIC MAJOR INFORMATION CARD */}
          <div className={sectionCardClass}>
            {renderMajorSectionHeader({
              id: 'major-requirements',
              icon: BookOpen,
              title: isDoctorate
                ? publicT('public_basic_doctoral_specialization_information')
                : isMaster
                  ? publicT('public_basic_masters_specialization_information')
                  : publicT('public_basic_major_information'),
            })}

            <div className="space-y-3 md:space-y-3.5 font-['Cairo',sans-serif]">
              <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#0B1529]/70 overflow-hidden shadow-[0_1px_4px_rgba(20,43,95,0.035)]">
                {/* Table Header Row */}
                <div className="grid grid-cols-12 bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] border-b border-[#142B5F]/15 items-center font-['Cairo',sans-serif]">
                  <div className="col-span-4 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-white text-start border-l border-white/15">
                    {publicT('public_item')}
                  </div>
                  <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-white text-start">
                    {publicT('public_details_2')}
                  </div>
                </div>

                {/* Table Body Rows — Strictly Official White & #F6F8FA */}
                <div className="divide-y divide-[#142B5F]/8 dark:divide-white/10 font-['Cairo',sans-serif]">
                  {/* Reference Code */}
                  {major.code && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {publicT('public_reference_code')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#DDEFF2] tabular-nums tracking-wider flex items-center">
                        {major.code}
                      </div>
                    </div>
                  )}

                  {/* Arabic Name */}
                  <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                    <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                      <span aria-hidden="true" className={tableRowBarClass} />
                      {publicT('public_arabic_name')}
                    </div>
                    <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] flex items-center">
                      {major.name}
                    </div>
                  </div>

                  {/* Name in English */}
                  {major.nameEn && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {publicT('public_english_name')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#0E7C86] dark:text-[#34BFC9] tracking-wide flex items-center">
                        {major.nameEn}
                      </div>
                    </div>
                  )}

                  {/* Associated Major */}
                  {major.associatedMajor && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {isDoctorate
                          ? publicT('public_related_primary_major')
                          : publicT('public_related_major')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-relaxed flex items-center">
                        {onOpenMajor && splitMentionedMajorNames(major.associatedMajor).length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {splitMentionedMajorNames(major.associatedMajor).map((name, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => onOpenMajor(name, isMaster ? 'BACHELOR' : undefined)}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/25 dark:border-[#34BFC9]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2 py-0.5 text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86] hover:text-[#0E7C86] dark:hover:text-[#34BFC9] transition-colors cursor-pointer"
                              >
                                <span>{name}</span>
                                <ArrowUpLeft className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                              </button>
                            ))}
                          </div>
                        ) : (
                          major.associatedMajor
                        )}
                      </div>
                    </div>
                  )}

                  {/* Related Master Specializations (Doctorate) */}
                  {isDoctorate && relatedMasterMajorsText && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {publicT('public_related_masters_specializations')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-relaxed flex items-center">
                        {onOpenMajor && splitMentionedMajorNames(relatedMasterMajorsText).length > 0 ? (
                          <div className="flex flex-wrap gap-1.5">
                            {splitMentionedMajorNames(relatedMasterMajorsText).map((name, idx) => (
                              <button
                                key={idx}
                                type="button"
                                onClick={() => onOpenMajor(name, 'MASTER')}
                                className="inline-flex items-center gap-1 rounded-lg border border-[#0E7C86]/25 dark:border-[#34BFC9]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 px-2 py-0.5 text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:border-[#0E7C86] hover:text-[#0E7C86] dark:hover:text-[#34BFC9] transition-colors cursor-pointer"
                              >
                                <span>{name}</span>
                                <ArrowUpLeft className="w-3 h-3 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
                              </button>
                            ))}
                          </div>
                        ) : (
                          relatedMasterMajorsText
                        )}
                      </div>
                    </div>
                  )}

                  {/* Academic Field */}
                  {cleanAcademicDomain && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {publicT('public_academic_domain')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] flex items-center">
                        {cleanAcademicDomain}
                      </div>
                    </div>
                  )}

                  {/* Degree Level */}
                  {degreeDisplayLabel && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {publicT('public_degree_level')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] flex items-center">
                        {degreeDisplayLabel}
                      </div>
                    </div>
                  )}

                  {/* Program Type / Doctorate Type */}
                  {major.programTypes && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {isDoctorate
                          ? publicT('public_doctorate_type')
                          : publicT('public_program_type')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-relaxed flex items-center">
                        {major.programTypes}
                      </div>
                    </div>
                  )}

                  {/* Common Degrees */}
                  {(major.commonDegrees ||
                    (isPrototype && major.degreeLevels && major.degreeLevels.length > 0)) && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {publicT('public_common_degree_names')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-relaxed flex items-center">
                        {major.commonDegrees || major.degreeLevels?.join('، ')}
                      </div>
                    </div>
                  )}

                  {/* Common Duration */}
                  {major.duration && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {publicT('public_typical_duration')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-relaxed flex items-center">
                        {major.duration}
                      </div>
                    </div>
                  )}

                  {/* Study Modes / Common Entry Path */}
                  {major.studyModes && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {isDoctorate
                          ? publicT('public_common_entry_path')
                          : publicT('public_study_arrangements_2')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-relaxed flex items-center">
                        {major.studyModes}
                      </div>
                    </div>
                  )}

                  {/* Availability Nature */}
                  {major.availabilityNature && (
                    <div className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 transition-colors">
                      <div className="relative col-span-4 py-2.5 pr-3.5 pl-2.5 sm:pr-4 sm:pl-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 flex items-center">
                        <span aria-hidden="true" className={tableRowBarClass} />
                        {publicT('public_availability_2')}
                      </div>
                      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-relaxed flex items-center">
                        {major.availabilityNature}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Short Description - Standalone Box */}
              {major.description && (
                <div
                  className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} text-start overflow-hidden space-y-1.5`}
                >
                  <span aria-hidden="true" className={navyPetrolBarClass} />
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 shrink-0">
                      <span className="w-3.5 h-[2.5px] rounded-full bg-[linear-gradient(270deg,#142B5F_0%,#0E7C86_100%)]" />
                      <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C86]" />
                    </span>
                    <span className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                      {publicT('public_brief_description')}
                    </span>
                  </div>
                  <p className="w-full text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start">
                    {major.description}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* 2. NATURE AND OBJECTIVE OF DOCTORATE / OVERVIEW */}
          {aboutParagraphs.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-about',
                icon: FileText,
                title: isDoctorate
                  ? publicT('public_doctorate_nature_and_purpose')
                  : isMaster
                    ? publicT('public_masters_specialization_overview')
                    : publicT('public_major_overview'),
              })}

              <div className="space-y-2.5">
                <div
                  className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} text-start space-y-2 overflow-hidden`}
                >
                  <span aria-hidden="true" className={navyPetrolBarClass} />
                  {aboutParagraphs.map((paragraph, pIdx) => (
                    <p
                      key={pIdx}
                      className={`text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start ${
                        pIdx > 0 ? 'pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24' : ''
                      }`}
                    >
                      {pIdx === 0 && <MajorParagraphLeadSquare />}
                      {paragraph}
                    </p>
                  ))}
                </div>

                {major.aboutMajorNote && !isDoctorate && (
                  <MajorImportantNoteBox
                    label={publicT('public_important_clarification')}
                    text={major.aboutMajorNote}
                  />
                )}
              </div>
            </div>
          )}

          {/* 3A. COMMON TYPES OF DOCTORATE (For PhD) */}
          {isDoctorate && major.doctorateTypes && major.doctorateTypes.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-doctorate-types',
                icon: Layers,
                title: publicT('public_3_common_types_of_doctorate'),
              })}

              <div className="grid grid-cols-2 lg:grid-cols-4 gap-2 md:gap-2.5 text-start">
                {major.doctorateTypes.map((typeItem, tIdx) => (
                  <div
                    key={tIdx}
                    className={`flex items-start gap-2 p-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} group text-start h-full ${
                      tIdx === major.doctorateTypes!.length - 1 &&
                      major.doctorateTypes!.length % 2 === 1
                        ? 'col-span-2 lg:col-span-1'
                        : ''
                    }`}
                  >
                    <MajorDualBarMarker />
                    <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug">
                      {typeItem}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3B. COMMON MASTER PROGRAM TYPES (For Master's) */}
          {isMaster && major.masterProgramTypesList && major.masterProgramTypesList.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-program-types',
                icon: Layers,
                title: publicDir === 'rtl' ? 'أنواع البرنامج الشائعة' : 'Common Program Types',
              })}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-2.5 text-start">
                {major.masterProgramTypesList.map((typeItem, tIdx) => (
                  <div
                    key={tIdx}
                    className={`flex items-start gap-2 p-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} group text-start h-full ${
                      tIdx === major.masterProgramTypesList!.length - 1 &&
                      major.masterProgramTypesList!.length % 2 === 1
                        ? 'sm:col-span-2 lg:col-span-1'
                        : ''
                    }`}
                  >
                    <MajorDualBarMarker />
                    <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug">
                      {typeItem}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 4. ACADEMIC BACKGROUNDS AND ENTRY PATHWAYS (For PhD & Master) */}
          {isDoctorate && (
            <DoctorateAcademicBackgroundsSlider
              major={major}
              mode="doctorate"
              onOpenMajor={onOpenMajor}
            />
          )}
          {isMaster && (
            <DoctorateAcademicBackgroundsSlider
              major={major}
              mode="master"
              onOpenMajor={onOpenMajor}
            />
          )}

          {/* 5. PH.D. PROGRAM STAGES */}
          {isDoctorate && major.programStages && major.programStages.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-program-stages',
                icon: ListChecks,
                title: publicT('public_5_doctoral_program_stages'),
              })}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-2.5 text-start">
                {major.programStages.map((stage, sIdx) => {
                  const cleanText = stage.replace(/^\d+\.\s*/, '');
                  return (
                    <div
                      key={sIdx}
                      className={`flex flex-row items-start gap-2 p-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} group text-start h-full ${
                        sIdx === major.programStages!.length - 1 &&
                        major.programStages!.length % 2 === 1
                          ? 'col-span-2 sm:col-span-1'
                          : ''
                      }`}
                    >
                      <span className="w-4.5 h-4.5 rounded-md bg-[#DDEFF2]/75 dark:bg-[#0E7C86]/20 border border-[#0E7C86]/35 text-[#142B5F] dark:text-[#34BFC9] text-[10px] font-extrabold tabular-nums flex items-center justify-center shrink-0 mt-0.5 font-['Cairo',sans-serif]">
                        {sIdx + 1}
                      </span>
                      <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                        {cleanText}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* 6A. WHAT STUDENTS STUDY (Official Bachelor & Master Curriculum Section) */}
          {hasBachelorOrMasterStudyContent && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-study',
                icon: GraduationCap,
                title: publicDir === 'rtl' ? 'ماذا يدرس الطالب؟' : 'What Students Study',
              })}

              <div className="space-y-3.5 text-start">
                {major.natureOfStudy && (
                  <div
                    className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} text-start overflow-hidden`}
                  >
                    <span aria-hidden="true" className={navyPetrolBarClass} />
                    <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start">
                      <MajorParagraphLeadSquare />
                      {major.natureOfStudy}
                    </p>
                  </div>
                )}

                {major.whatYouWillStudy && major.whatYouWillStudy.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {major.whatYouWillStudy.map((item, idx) => (
                      <div
                        key={idx}
                        className={`flex items-center gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                          idx === major.whatYouWillStudy!.length - 1 &&
                          major.whatYouWillStudy!.length % 2 === 1
                            ? 'sm:col-span-2'
                            : ''
                        }`}
                      >
                        <MajorDoubleCircleMarker />
                        <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                          {item}
                        </span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Foundation Subjects (Bachelor) */}
                {major.foundationSubjects && major.foundationSubjects.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                        <BookOpen className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                        {publicDir === 'rtl' ? 'المواد التأسيسية' : 'Foundational Courses'}
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {major.foundationSubjects.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                            idx === major.foundationSubjects!.length - 1 &&
                            major.foundationSubjects!.length % 2 === 1
                              ? 'sm:col-span-2'
                              : ''
                          }`}
                        >
                          <MajorDoubleCircleMarker />
                          <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                            {item}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Core Subjects (Bachelor & Master) */}
                {major.coreSubjects && major.coreSubjects.length > 0 && (
                  <div
                    className={`space-y-2 ${
                      major.foundationSubjects?.length
                        ? 'pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                        <Layers className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                        {isMaster
                          ? publicDir === 'rtl'
                            ? 'المقررات الأساسية'
                            : 'Core Graduate Courses'
                          : publicDir === 'rtl'
                            ? 'المواد الأساسية'
                            : 'Core Major Courses'}
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {major.coreSubjects.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-start gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                            idx === major.coreSubjects!.length - 1 &&
                            major.coreSubjects!.length % 2 === 1
                              ? 'sm:col-span-2'
                              : ''
                          }`}
                        >
                          <MajorPetrolCheckMarker />
                          <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                            {item}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Elective Subjects (Master) */}
                {major.electiveSubjects && major.electiveSubjects.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                    <div className="flex items-center gap-2">
                      <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                        <Sparkles className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                        {publicDir === 'rtl' ? 'المقررات الاختيارية' : 'Elective Courses'}
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {major.electiveSubjects.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-start gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                            idx === major.electiveSubjects!.length - 1 &&
                            major.electiveSubjects!.length % 2 === 1
                              ? 'sm:col-span-2'
                              : ''
                          }`}
                        >
                          <MajorPetrolDiamond />
                          <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                            {item}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Research & Analytical Methodologies (Master) */}
                {major.researchMethodologies && major.researchMethodologies.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                    <div className="flex items-center gap-2">
                      <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                        <FlaskConical className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                        {publicT('public_research_and_analytical_methods')}
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {major.researchMethodologies.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-start gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                            idx === major.researchMethodologies!.length - 1 &&
                            major.researchMethodologies!.length % 2 === 1
                              ? 'sm:col-span-2'
                              : ''
                          }`}
                        >
                          <MajorPetrolDiamond />
                          <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                            {item}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Practical / Applied Side (Bachelor & Master) */}
                {((major.practicalSide && major.practicalSide.length > 0) || major.practicalSideProse) && (
                  <div className="space-y-2 pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                    <div className="flex items-center gap-2">
                      <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                        <Wrench className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                        {publicDir === 'rtl' ? 'الجانب العملي والتدريبي' : 'Practical & Applied Training'}
                      </h3>
                    </div>
                    {major.practicalSide && major.practicalSide.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {major.practicalSide.map((item, idx) => (
                          <div
                            key={idx}
                            className={`flex items-start gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                              idx === major.practicalSide!.length - 1 &&
                              major.practicalSide!.length % 2 === 1
                                ? 'sm:col-span-2'
                                : ''
                            }`}
                          >
                            <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0 mt-0.5" />
                            <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                              {item}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : major.practicalSideProse ? (
                      <div
                        className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} text-start overflow-hidden`}
                      >
                        <span aria-hidden="true" className={navyPetrolBarClass} />
                        <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start">
                          <MajorParagraphLeadSquare />
                          {major.practicalSideProse}
                        </p>
                      </div>
                    ) : null}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 6B. ADVANCED KNOWLEDGE & COURSES (For PhD) */}
          {hasDoctorateAdvancedCourses && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-study',
                icon: GraduationCap,
                title: publicT('public_6_advanced_knowledge_and_coursework'),
              })}

              <div className="space-y-3.5 text-start">
                {major.advancedTheory && major.advancedTheory.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                        <BookOpen className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                        {publicT('public_advanced_theoretical_knowledge')}
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {major.advancedTheory.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                            idx === major.advancedTheory!.length - 1 &&
                            major.advancedTheory!.length % 2 === 1
                              ? 'sm:col-span-2'
                              : ''
                          }`}
                        >
                          <MajorDoubleCircleMarker />
                          <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                            {item}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {major.researchMethodologies && major.researchMethodologies.length > 0 && (
                  <div
                    className={`space-y-2 ${
                      major.advancedTheory?.length
                        ? 'pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24'
                        : ''
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                        <FlaskConical className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                        {publicT('public_research_and_analytical_methods')}
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {major.researchMethodologies.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-start gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                            idx === major.researchMethodologies!.length - 1 &&
                            major.researchMethodologies!.length % 2 === 1
                              ? 'sm:col-span-2'
                              : ''
                          }`}
                        >
                          <MajorPetrolDiamond />
                          <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                            {item}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {major.ethicsAndIntegrity && major.ethicsAndIntegrity.length > 0 && (
                  <div className="space-y-2 pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                    <div className="flex items-center gap-2">
                      <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                        <Scale className="w-3.5 h-3.5" />
                      </span>
                      <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                        {publicT('public_ethics_and_academic_integrity')}
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {major.ethicsAndIntegrity.map((item, idx) => (
                        <div
                          key={idx}
                          className={`flex items-center gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                            idx === major.ethicsAndIntegrity!.length - 1 &&
                            major.ethicsAndIntegrity!.length % 2 === 1
                              ? 'sm:col-span-2'
                              : ''
                          }`}
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                          <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                            {item}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 7. RESEARCH FIELDS & CONCENTRATIONS / PATHS & SUBSPECIALTIES */}
          {tracksList.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-tracks',
                icon: Compass,
                title: isDoctorate
                  ? publicT('public_7_research_areas_and_subspecialties')
                  : isMaster
                    ? publicT('public_4_common_paths_and_subspecialties')
                    : publicT('public_3_paths_and_subspecialties'),
              })}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-2.5 text-start">
                {tracksList.map((track, index) => (
                  <div
                    key={index}
                    className={`relative flex items-center py-2.5 pr-3.5 pl-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} group text-start overflow-hidden min-h-[42px] h-full ${
                      index === tracksList.length - 1 && tracksList.length % 2 === 1
                        ? 'col-span-2 sm:col-span-1'
                        : ''
                    }`}
                  >
                    <span aria-hidden="true" className={navyPetrolBarClass} />
                    <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug">
                      {track}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 7B. MASTER GRADUATION COMPONENTS (For Master's) */}
          {isMaster && major.graduationRequirements && major.graduationRequirements.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-graduation-components',
                icon: ListChecks,
                title: publicDir === 'rtl' ? 'مكونات التخرج' : 'Graduation Components',
              })}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-2.5 text-start">
                {major.graduationRequirements.map((req, idx) => (
                  <div
                    key={idx}
                    className={`flex items-start gap-2 p-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} group text-start h-full ${
                      idx === major.graduationRequirements!.length - 1 &&
                      major.graduationRequirements!.length % 2 === 1
                        ? 'sm:col-span-2'
                        : ''
                    }`}
                  >
                    <MajorPetrolCheckMarker />
                    <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                      {req}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 8. QUALIFYING OR COMPREHENSIVE EXAM (For PhD) */}
          {isDoctorate && major.qualifyingExamInfo && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-qualifying-exam',
                icon: Award,
                title: publicT('public_8_qualifying_or_comprehensive_exam_where_applicable'),
              })}

              <div
                className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} text-start overflow-hidden`}
              >
                <span aria-hidden="true" className={navyPetrolBarClass} />
                <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start">
                  <MajorParagraphLeadSquare />
                  {major.qualifyingExamInfo}
                </p>
              </div>
            </div>
          )}

          {/* 9. RESEARCH PROPOSAL & CANDIDACY (For PhD) */}
          {isDoctorate && major.researchProposalInfo && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-research-proposal',
                icon: Target,
                title: publicT('public_9_research_proposal_and_candidacy'),
              })}

              <div
                className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} text-start overflow-hidden`}
              >
                <span aria-hidden="true" className={navyPetrolBarClass} />
                <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start">
                  <MajorParagraphLeadSquare />
                  {major.researchProposalInfo}
                </p>
              </div>
            </div>
          )}

          {/* 10. THESIS & ORIGINAL CONTRIBUTION (For PhD) */}
          {isDoctorate && major.originalContributionInfo && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-original-contribution',
                icon: Sparkles,
                title: publicT('public_10_dissertation_and_original_contribution'),
              })}

              <div
                className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} text-start overflow-hidden`}
              >
                <span aria-hidden="true" className={navyPetrolBarClass} />
                <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start">
                  <MajorParagraphLeadSquare />
                  {major.originalContributionInfo}
                </p>
              </div>
            </div>
          )}

          {/* 11. SUPERVISION & RESEARCH ENVIRONMENT (For PhD) */}
          {isDoctorate && major.supervisionEnvironment && major.supervisionEnvironment.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-supervision',
                icon: Building,
                title: publicT('public_11_supervision_and_research_environment'),
              })}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-2.5 text-start">
                {major.supervisionEnvironment.map((item, sIdx) => (
                  <div
                    key={sIdx}
                    className={`flex items-start gap-2 p-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} group text-start h-full ${
                      sIdx === major.supervisionEnvironment!.length - 1 &&
                      major.supervisionEnvironment!.length % 2 === 1
                        ? 'col-span-2 sm:col-span-1'
                        : ''
                    }`}
                  >
                    <Building className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0 mt-0.5" />
                    <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                      {item}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 12. RESEARCH, PUBLISHING & TEACHING REQUIREMENTS (For PhD) */}
          {isDoctorate &&
            major.researchPublishingTeaching &&
            major.researchPublishingTeaching.length > 0 && (
              <div className={sectionCardClass}>
                {renderMajorSectionHeader({
                  id: 'major-research-publishing',
                  icon: Library,
                  title: publicT('public_12_research_publication_and_teaching_requirements'),
                })}

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-2.5 text-start">
                  {major.researchPublishingTeaching.map((item, pIdx) => (
                    <div
                      key={pIdx}
                      className={`flex items-start gap-2 p-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} group text-start h-full ${
                        pIdx === major.researchPublishingTeaching!.length - 1 &&
                        major.researchPublishingTeaching!.length % 2 === 1
                          ? 'col-span-2 sm:col-span-1'
                          : ''
                      }`}
                    >
                      <MajorPetrolDiamond />
                      <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                        {item}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

          {/* 13. ADVANCED RESEARCH & PROFESSIONAL SKILLS */}
          {skillsList.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-skills',
                icon: Award,
                title: isDoctorate
                  ? publicT('public_13_advanced_research_and_professional_skills')
                  : isMaster
                    ? publicT('public_5_specialist_skills_gained')
                    : publicT('public_4_specialist_skills_students_acquire'),
              })}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-2.5 text-start">
                {skillsList.map((skill, index) => (
                  <div
                    key={index}
                    className={`flex items-start gap-2 p-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} group text-start h-full ${
                      index === skillsList.length - 1 && skillsList.length % 2 === 1
                        ? 'col-span-2 sm:col-span-1'
                        : ''
                    }`}
                  >
                    <MajorPetrolDiamond />
                    <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                      {skill}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 14. FIELDS OF WORK AFTER GRADUATION */}
          {workFieldsList.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-careers',
                icon: Briefcase,
                title: isDoctorate
                  ? publicT('public_14_careers_after_a_doctorate')
                  : isMaster
                    ? publicT('public_6_careers_and_opportunities_after_graduation')
                    : publicT('public_5_careers_after_graduation'),
              })}

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-2.5 text-start">
                {workFieldsList.map((job, index) => (
                  <div
                    key={index}
                    className={`flex items-center gap-2 px-3 py-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} group text-start min-h-[40px] h-full ${
                      index === workFieldsList.length - 1 && workFieldsList.length % 2 === 1
                        ? 'col-span-2 sm:col-span-1'
                        : ''
                    }`}
                  >
                    <MajorDoubleCircleMarker />
                    <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                      {job}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 15. RELATED CAREERS / JOBS TABLE */}
          {relatedJobsList.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-related-jobs',
                icon: UserCheck,
                title: isDoctorate
                  ? publicT('public_15_key_related_jobs')
                  : isMaster
                    ? publicT('public_7_key_jobs_related_to_the_degree')
                    : publicT('public_6_key_related_jobs'),
              })}

              <div className={MAJOR_TABLE_WRAPPER_CLASS}>
                <table className="w-full text-start border-collapse table-fixed font-['Cairo',sans-serif]">
                  <thead>
                    <tr className={MAJOR_TABLE_HEADER_ROW_CLASS}>
                      <th className="py-2.5 px-3 text-[11px] sm:text-[11.5px] font-bold text-white w-[34%] border-l border-white/15">
                        {publicT('public_job')}
                      </th>
                      <th className="py-2.5 px-2 sm:px-3 text-[11px] sm:text-[11.5px] font-bold text-white w-[22%] border-l border-white/15">
                        {publicT('public_degree_suitability')}
                      </th>
                      <th className="py-2.5 px-3 text-[11px] sm:text-[11.5px] font-bold text-white w-[44%]">
                        {publicT('public_note')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#142B5F]/8 dark:divide-white/10">
                    {relatedJobsList.map((row, index) => {
                      const matchText =
                        row.matchRate ||
                        (row.entry && row.entry.length <= 20 ? row.entry : 'مناسبة');
                      const notesText =
                        row.notes || (row.entry && row.entry !== matchText ? row.entry : 'ـ');

                      return (
                        <tr key={index} className={MAJOR_TABLE_BODY_ROW_CLASS}>
                          <td className="relative py-2.5 pr-3.5 pl-2.5 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 align-middle break-words">
                            <span aria-hidden="true" className={tableRowBarClass} />
                            {row.job}
                          </td>
                          <td className="py-2.5 px-2 sm:px-3 text-[11px] sm:text-[11.5px] font-bold text-[#0E7C86] dark:text-[#34BFC9] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 align-middle">
                            {matchText}
                          </td>
                          <td className="py-2.5 px-3 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#DCE8F2] leading-relaxed align-middle">
                            {notesText}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 16. POST-DOCTORATE & FUTURE PATHWAYS */}
          {hasPostgradSection && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-postgraduate',
                icon: GraduationCap,
                title: isDoctorate
                  ? publicT('public_16_postdoctoral_and_subsequent_paths')
                  : isMaster
                    ? publicT('public_8_opportunities_after_a_masters_and_future_paths')
                    : publicT('public_7_postgraduate_opportunities'),
              })}

              <div className="space-y-3 text-start">
                {major.postgraduateOpportunitiesIntro && (
                  <div
                    className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} text-start overflow-hidden`}
                  >
                    <span aria-hidden="true" className={navyPetrolBarClass} />
                    <p className="text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start">
                      <MajorParagraphLeadSquare />
                      {major.postgraduateOpportunitiesIntro}
                    </p>
                  </div>
                )}

                {postgradList.length > 0 && (
                  <div className="space-y-2">
                    {isMaster && major.professionalCertifications?.length ? (
                      <div className="flex items-center gap-2">
                        <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                          <GraduationCap className="w-3.5 h-3.5" />
                        </span>
                        <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                          {publicDir === 'rtl' ? 'الدكتوراه المرتبطة' : 'Related Doctoral Programs'}
                        </h3>
                      </div>
                    ) : null}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 md:gap-2.5 text-start">
                      {postgradList.map((item, index) => {
                        const cleanLabel = item.replace(/\.$/, '').trim();
                        const targetLevel: 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP' = isMaster
                          ? 'DOCTORATE'
                          : isDoctorate
                            ? 'FELLOWSHIP'
                            : 'MASTER';
                        return (
                          <button
                            key={index}
                            type="button"
                            onClick={() => onOpenMajor?.(cleanLabel, targetLevel)}
                            className={`relative overflow-hidden w-full h-full flex items-center justify-between gap-2 py-2.5 pr-3.5 pl-2.5 ${innerBoxClass} text-[#142B5F] dark:text-[#EDF5F5] text-[10.5px] sm:text-[11px] font-bold rounded-xl hover:bg-[#DDEFF2]/35 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/35 hover:text-[#0E7C86] dark:hover:text-[#34BFC9] transition-all group text-start cursor-pointer ${
                              index === postgradList.length - 1 && postgradList.length % 2 === 1
                                ? 'col-span-2 sm:col-span-1'
                                : ''
                            }`}
                          >
                            <span aria-hidden="true" className={navyPetrolBarClass} />
                            <span className="leading-snug">{cleanLabel}</span>
                            <ArrowUpLeft className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] group-hover:scale-110 transition-transform duration-200 shrink-0" />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {isMaster &&
                  major.professionalCertifications &&
                  major.professionalCertifications.length > 0 && (
                    <div className="space-y-2 pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                      <div className="flex items-center gap-2">
                        <span className={MAJOR_SUBGROUP_ICON_CLASS}>
                          <Award className="w-3.5 h-3.5" />
                        </span>
                        <h3 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                          {publicDir === 'rtl'
                            ? 'الزمالات أو الاعتمادات المهنية المرتبطة'
                            : 'Related Fellowships & Professional Certifications'}
                        </h3>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {major.professionalCertifications.map((cert, idx) => (
                          <div
                            key={idx}
                            className={`flex items-start gap-2 p-2.5 rounded-xl ${innerBoxClass} ${MAJOR_INNER_BOX_HOVER_CLASS} h-full ${
                              idx === major.professionalCertifications!.length - 1 &&
                              major.professionalCertifications!.length % 2 === 1
                                ? 'sm:col-span-2'
                                : ''
                            }`}
                          >
                            <MajorPetrolCheckMarker />
                            <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#EDF5F5] leading-snug flex-1">
                              {cert}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
              </div>
            </div>
          )}

          {/* 17. SIMILAR MAJORS & DIFFERENCES */}
          {similarMajorsList.length > 0 && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-similar',
                icon: GitCompare,
                title: isDoctorate
                  ? publicT('public_17_similar_doctorates_and_differences')
                  : isMaster
                    ? publicT('public_9_similar_majors_and_their_differences')
                    : publicT('public_8_similar_majors'),
              })}

              <div className={MAJOR_TABLE_WRAPPER_CLASS}>
                <table className="w-full text-start border-collapse table-fixed font-['Cairo',sans-serif]">
                  <thead>
                    <tr className={MAJOR_TABLE_HEADER_ROW_CLASS}>
                      <th className="py-2.5 px-3 text-[11px] sm:text-[11.5px] font-bold text-white w-[36%] sm:w-[30%] border-l border-white/15">
                        {isDoctorate
                          ? publicT('public_similar_major_or_degree')
                          : publicT('public_major_2')}
                      </th>
                      <th className="py-2.5 pr-3 pl-3.5 text-[11px] sm:text-[11.5px] font-bold text-white w-[64%] sm:w-[70%]">
                        {isDoctorate
                          ? publicT('public_brief_distinction')
                          : publicT('public_key_difference')}
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#142B5F]/8 dark:divide-white/10">
                    {similarMajorsList.map((row, index) => {
                      const targetMajorId = relationshipDemo.similarMajorLinks[row.name];
                      const currentDegreeLevel: 'BACHELOR' | 'MASTER' | 'DOCTORATE' | 'FELLOWSHIP' = isDoctorate
                        ? 'DOCTORATE'
                        : isMaster
                          ? 'MASTER'
                          : isFellowship
                            ? 'FELLOWSHIP'
                            : 'BACHELOR';
                      return (
                        <tr key={index} className={MAJOR_TABLE_BODY_ROW_CLASS}>
                          <td className="relative py-2.5 pr-3.5 pl-2.5 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/24 align-middle break-words">
                            <span aria-hidden="true" className={tableRowBarClass} />
                            {onOpenMajor ? (
                              <button
                                type="button"
                                onClick={() => onOpenMajor(targetMajorId || row.name, currentDegreeLevel)}
                                className="w-full flex items-center justify-between gap-1.5 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#EDF5F5] hover:text-[#0E7C86] dark:hover:text-[#34BFC9] transition-colors text-start cursor-pointer font-['Cairo',sans-serif]"
                              >
                                <span className="leading-snug">{row.name}</span>
                                <ArrowUpLeft className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] group-hover:scale-110 transition-transform shrink-0" />
                              </button>
                            ) : (
                              <span className="leading-snug">{row.name}</span>
                            )}
                          </td>
                          <td className="py-2.5 pr-3 pl-3.5 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#DCE8F2] leading-relaxed align-middle">
                            {row.difference}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 18. ACADEMIC & PROFESSIONAL ALERT */}
          {hasAlertSection && (
            <div className={sectionCardClass}>
              {renderMajorSectionHeader({
                id: 'major-alert',
                icon: ShieldAlert,
                title: isDoctorate
                  ? publicT('public_18_academic_and_professional_notice')
                  : isMaster
                    ? publicT('public_10_essential_academic_and_professional_notice')
                    : publicT('public_9_academic_and_professional_notice'),
              })}

              <div className="space-y-2.5 text-start">
                {alertParagraphs.length > 0 ? (
                  <div
                    className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} text-start overflow-hidden space-y-2`}
                  >
                    <span aria-hidden="true" className={navyPetrolBarClass} />
                    <div className="flex items-center gap-2">
                      <MajorGeometricAlertMarker />
                      <h4 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                        {isDoctorate
                          ? publicT('public_18_academic_and_professional_notice')
                          : isMaster
                            ? publicT('public_10_essential_academic_and_professional_notice')
                            : publicT('public_9_academic_and_professional_notice')}
                      </h4>
                    </div>
                    {alertParagraphs.map((paragraph, pIdx) => (
                      <p
                        key={pIdx}
                        className={`w-full text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start ${
                          pIdx > 0 ? 'pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24' : ''
                        }`}
                      >
                        {paragraph}
                      </p>
                    ))}
                  </div>
                ) : (
                  alertPoints.map((point, pIdx) => (
                    <div
                      key={pIdx}
                      className={`relative pl-3.5 pr-4 py-3 rounded-xl ${innerBoxClass} hover:bg-[#DDEFF2]/35 dark:hover:bg-[#152E56] transition-colors overflow-hidden space-y-1.5`}
                    >
                      <span aria-hidden="true" className={navyPetrolBarClass} />
                      <div className="flex items-center gap-2">
                        <MajorGeometricAlertMarker />
                        <h4 className="text-[11px] sm:text-xs md:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                          {point.title}
                        </h4>
                      </div>
                      <p className="w-full text-[11px] sm:text-[11.5px] md:text-xs font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-start">
                        {point.desc}
                      </p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* 19. PERMANENT OPPORTUNITIES HUB (Courses, Scholarships, Universities — Always Shown Across All Majors) */}
          <MajorOpportunitiesHub
            major={major}
            relationshipGraph={relationshipGraph}
            relationshipGraphStatus={relationshipGraphStatus}
            onBrowseRelatedCourses={onBrowseRelatedCourses}
            onBrowseRelatedScholarships={onBrowseRelatedScholarships}
            onBrowseRelatedUniversities={onBrowseRelatedUniversities}
            onOpenCourse={onOpenCourse}
            onOpenScholarship={onOpenScholarship}
            onOpenUniversity={onOpenUniversity}
            onOpenMajor={onOpenMajor}
          />

          {/* 20. ACTIONS BUTTONS (SAVE & SHARE) */}
          <MajorDetailFooterActions
            effectiveFavorite={effectiveFavorite}
            savedLabel={publicT('public_saved_3')}
            onSaveClick={handleSaveClick}
            onShareClick={handleShareClick}
          />
        </div>
      )}

      {/* Save / Share Notification Toast */}
      {saveToast && (
        <div className="fixed bottom-6 inset-x-4 max-w-xs mx-auto bg-[#142B5F] border border-[#DFC276]/55 text-white px-4 py-2 rounded-full shadow-2xl z-50 flex items-center justify-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-bottom-2 mn-inverse font-['Cairo',sans-serif]">
          <Check className="w-3.5 h-3.5 text-[#DFC276]" />
          <span>{saveToast}</span>
        </div>
      )}
    </div>
  );
};
