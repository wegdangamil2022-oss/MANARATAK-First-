import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowUpLeft,
  BookOpen,
  Building2,
  Check,
  Compass,
  Copy,
  ExternalLink,
  Heart,
  Layers3,
  Link2,
} from 'lucide-react';
import { ImportedCourse, type FavoriteToggleMeta } from '../types';
import { DetailBackButton, useDetailSearchTarget } from './DetailUi';
import { CourseProviderLogo, resolveCourseBilingualTitle } from './CoursesSearchPage';

interface ImportedCourseDetailProps {
  course: ImportedCourse;
  onBack?: () => void;
  onOpenMajor?: (majorId: string) => void;
  onOpenUniversity?: (universityId: string) => void;
  onOpenScholarship?: (scholarshipId: string) => void;
  onOpenCountry?: (countryId: string) => void;
  onOpenExam?: (examId: string) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  searchAnchor?: string;
  searchTerm?: string;
}

const PROVIDER_BILINGUAL_MAP: Array<{ match: RegExp; ar: string; en: string }> = [
  { match: /edraak|إدراك/i, ar: 'منصة إدراك', en: 'Edraak' },
  { match: /mahara\s*tech|مهارة\s*تك/i, ar: 'منصة مهارة تك (ITI)', en: 'MaharaTech — ITI' },
  { match: /fao/i, ar: 'أكاديمية الفاو للتعلم الإلكتروني', en: 'FAO eLearning Academy' },
  { match: /ibm\s*skillsbuild/i, ar: 'منصة IBM SkillsBuild', en: 'IBM SkillsBuild' },
  { match: /iaea/i, ar: 'منصة الوكالة الدولية للطاقة الذرية', en: 'IAEA e-Learning' },
  { match: /ifrc/i, ar: 'منصة الاتحاد الدولي لجمعيات الصليب الأحمر والهلال الأحمر', en: 'IFRC Learning Platform' },
  { match: /unodc/i, ar: 'منصة مكتب الأمم المتحدة المعني بالمخدرات والجريمة', en: 'UNODC SPARK' },
  { match: /unicef/i, ar: 'منصة يونيسف أغورا للتعلم', en: 'UNICEF Agora' },
  { match: /wipo/i, ar: 'أكاديمية الويبو (المنظمة العالمية للملكية الفكرية)', en: 'WIPO Academy' },
  { match: /itu/i, ar: 'أكاديمية الاتحاد الدولي للاتصالات', en: 'ITU Academy' },
  { match: /disasterready/i, ar: 'منصة DisasterReady للتأهب الإنساني', en: 'DisasterReady' },
  { match: /world\s*bank/i, ar: 'منصة البنك الدولي للتعلم المفتوح', en: 'World Bank Open Learning Campus' },
  { match: /ifc\s*iq-healthcare|iq-healthcare/i, ar: 'منصة مؤسسة التمويل الدولية للرعاية الصحية', en: 'IFC IQ-Healthcare' },
  { match: /itcilo/i, ar: 'مركز التدريب الدولي لمنظمة العمل الدولية', en: 'ITCILO' },
  { match: /^kaya$/i, ar: 'منصة كايا للتعلم الإنساني', en: 'Kaya' },
  { match: /futurelearn/i, ar: 'منصة فيوتشر ليرن', en: 'FutureLearn' },
  { match: /atingi/i, ar: 'منصة أتينجي للتعلم الرقمي', en: 'atingi' },
  { match: /unitar/i, ar: 'معهد الأمم المتحدة للتدريب والبحث (UNITAR)', en: 'UNITAR' },
  { match: /^pmi$|project management institute/i, ar: 'معهد إدارة المشاريع (PMI)', en: 'PMI' },
  { match: /undp/i, ar: 'منصة برنامج الأمم المتحدة الإنمائي', en: 'UNDP Learning for Nature' },
  { match: /who\s*academy|openwho/i, ar: 'منصة منظمة الصحة العالمية للتعلم', en: 'WHO Academy' },
  { match: /cursa/i, ar: 'منصة كورسا التعليمية', en: 'Cursa' },
  { match: /linkedin/i, ar: 'منصة لينكدإن للتعلم', en: 'LinkedIn Learning' },
  { match: /forage/i, ar: 'منصة فوراج للتدريب العملي', en: 'Forage' },
  { match: /salesforce|trailhead/i, ar: 'منصة سيلزفورس تريل هيد', en: 'Salesforce Trailhead' },
  { match: /sap\s*learning|opensap/i, ar: 'منصة ساب للتعلم', en: 'SAP Learning' },
  { match: /hubspot/i, ar: 'أكاديمية هب سبوت', en: 'HubSpot Academy' },
  { match: /cisco/i, ar: 'أكاديمية سيسكو للشبكات', en: 'Cisco Networking Academy' },
  { match: /aws/i, ar: 'منصة أمازون لتطوير المهارات السحابية', en: 'AWS Skill Builder' },
  { match: /openlearn/i, ar: 'منصة أوبن ليرن — الجامعة المفتوحة', en: 'OpenLearn — The Open University' },
  { match: /simplilearn/i, ar: 'منصة سيمبلي ليرن', en: 'Simplilearn SkillUp' },
  { match: /uipath/i, ar: 'أكاديمية UiPath للأتمتة', en: 'UiPath Academy' },
  { match: /elsevier/i, ar: 'أكاديمية إلسيفير للباحثين', en: 'Elsevier Researcher Academy' },
  { match: /medscape/i, ar: 'منصة ميدسكيب للتعليم الطبي', en: 'Medscape Education' },
  { match: /saylor/i, ar: 'أكاديمية سايلور', en: 'Saylor Academy' },
  { match: /freecodecamp|free code camp/i, ar: 'أكاديمية فري كود كامب', en: 'freeCodeCamp' },
  { match: /google\s*cloud/i, ar: 'منصة مهارات جوجل السحابية', en: 'Google Cloud Skills' },
  { match: /google\s*skillshop/i, ar: 'منصة مهارات جوجل', en: 'Google Skillshop' },
  { match: /google/i, ar: 'أكاديمية جوجل', en: 'Google' },
  { match: /un\s*cc:e-learn|unccelearn|united nations/i, ar: 'منصة الأمم المتحدة للتعلم الإلكتروني', en: 'UN CC:e-Learn' },
  { match: /coursera/i, ar: 'منصة كورسيرا', en: 'Coursera' },
  { match: /edx/i, ar: 'منصة إيدكس', en: 'edX' },
  { match: /harvard/i, ar: 'جامعة هارفارد (CS50)', en: 'Harvard CS50' },
  { match: /university of michigan/i, ar: 'جامعة ميشيغان', en: 'University of Michigan' },
  { match: /helsinki|mooc\.fi/i, ar: 'جامعة هلسنكي (MOOC.fi)', en: 'University of Helsinki (MOOC.fi)' },
  { match: /stanford\s*medicine/i, ar: 'كلية الطب بجامعة ستانفورد', en: 'Stanford Medicine' },
  { match: /yale\s*medicine/i, ar: 'كلية الطب بجامعة ييل', en: 'Yale Medicine' },
  { match: /johns\s*hopkins/i, ar: 'كلية جونز هوبكنز للصحة العامة', en: 'Johns Hopkins Bloomberg School of Public Health' },
  { match: /penn\s*medicine/i, ar: 'كلية الطب بجامعة بنسلفانيا', en: 'Penn Medicine' },
  { match: /brown\s*university/i, ar: 'كلية الطب بجامعة براون', en: 'Brown University Medicine' },
  { match: /university\s*of\s*chicago/i, ar: 'كلية الطب بجامعة شيكاغو', en: 'University of Chicago Medicine' },
  { match: /uc\s*irvine/i, ar: 'جامعة كاليفورنيا إيرفاين للصحة', en: 'UC Irvine Health' },
  { match: /ucsf/i, ar: 'جامعة كاليفورنيا سان فرانسيسكو (UCSF)', en: 'UCSF Health Education' },
  { match: /uc\s*san\s*diego/i, ar: 'جامعة كاليفورنيا سان دييغو للصحة', en: 'UC San Diego Health' },
  { match: /ucla/i, ar: 'جامعة كاليفورنيا لوس أنجلوس للصحة (UCLA)', en: 'UCLA Health' },
  { match: /boston\s*university/i, ar: 'جامعة بوسطن للصحة العامة', en: 'Boston University (NEPHTC)' },
  { match: /kaggle/i, ar: 'منصة كاغل لعلوم البيانات', en: 'Kaggle Learn' },
  { match: /hugging\s*face/i, ar: 'أكاديمية Hugging Face للذكاء الاصطناعي', en: 'Hugging Face Learn' },
  { match: /linux\s*foundation/i, ar: 'مؤسسة لينكس التعليمية', en: 'Linux Foundation Education' },
  { match: /oracle/i, ar: 'جامعة أوراكل التقنية', en: 'Oracle University' },
  { match: /mongodb/i, ar: 'جامعة MongoDB لقواعد البيانات', en: 'MongoDB University' },
  { match: /redis/i, ar: 'جامعة Redis لقواعد البيانات', en: 'Redis University' },
  { match: /snowflake/i, ar: 'جامعة Snowflake لبيانات السحابة', en: 'Snowflake University' },
  { match: /matlab/i, ar: 'أكاديمية MATLAB للحوسبة والهندسة', en: 'MATLAB Academy' },
  { match: /fortinet/i, ar: 'معهد فورتينت للأمن السيبراني', en: 'Fortinet Training Institute' },
  { match: /cognitive\s*class/i, ar: 'منصة IBM Cognitive Class', en: 'IBM Cognitive Class' },
  { match: /microsoft/i, ar: 'منصة مايكروسوفت التعليمية', en: 'Microsoft Learn' },
  { match: /mit/i, ar: 'معهد ماساتشوستس للتكنولوجيا', en: 'MIT OpenCourseWare' },
  { match: /stanford/i, ar: 'جامعة ستانفورد', en: 'Stanford Online' },
];

const HAS_ARABIC_REGEX = /[\u0600-\u06FF]/;

function resolveProviderBilingual(rawProvider: string): { ar: string; en: string } {
  const cleaned = (rawProvider || '').trim();
  for (const entry of PROVIDER_BILINGUAL_MAP) {
    if (entry.match.test(cleaned)) {
      return { ar: entry.ar, en: entry.en };
    }
  }
  if (HAS_ARABIC_REGEX.test(cleaned)) {
    return { ar: cleaned, en: 'Official Platform' };
  }
  return {
    ar: cleaned ? `منصة ${cleaned}` : 'جامعة سايلور',
    en: cleaned || 'Saylor University',
  };
}

const LANGUAGE_AR_MAP: Record<string, string> = {
  english: 'الإنجليزية',
  arabic: 'العربية',
  multilingual: 'متعددة اللغات',
  french: 'الفرنسية',
  german: 'الألمانية',
  spanish: 'الإسبانية',
};

const LEVEL_AR_MAP: Record<string, string> = {
  beginner: 'مبتدئ',
  intermediate: 'متوسط',
  advanced: 'متقدم',
  'all levels': 'جميع المستويات',
};

const TOPIC_AR_FALLBACK_MAP: Record<string, string> = {
  'programming fundamentals': 'أساسيات البرمجة',
  'variables & data types': 'المتغيرات وأنواع البيانات',
  'conditions & loops': 'الشروط والحلقات التكرارية',
  'functions & practical applications': 'الدوال والتطبيقات العملية',
  'python programming': 'برمجة بايثون الأساسية',
  'core language features': 'ميزات اللغة الأساسية',
  'problem solving': 'حل المشكلات البرمجية',
  'practical projects': 'مشاريع تطبيقية',
  'course core concepts': 'المفاهيم الأساسية للدورة',
  'fundamental principles': 'المبادئ الأساسية',
  'practical applications': 'تطبيقات عملية',
  'projects & exercises': 'مشاريع وتمارين تطبيقية',
  'climate change': 'أساسيات تغير المناخ',
  'climate change fundamentals': 'أساسيات تغير المناخ',
  'net zero emissions': 'مفهوم صافي الانبعاثات الصفري',
  'net zero emissions concept': 'مفهوم صافي الانبعاثات الصفري',
  'renewable energy': 'الطاقة المتجددة والتحول الأخضر',
  'renewable energy & green transition': 'الطاقة المتجددة والتحول الأخضر',
  'carbon footprint': 'قياس وخفض البصمة الكربونية',
  'carbon footprint reduction': 'قياس وخفض البصمة الكربونية',
  'ai core concepts': 'مفاهيم الذكاء الاصطناعي',
  'fundamental principles & llms': 'المبادئ الأساسية والنماذج اللغوية',
  'practical applications & ethics': 'تطبيقات عملية وأخلاقيات الاستخدام',
  'interactive projects & exercises': 'مشاريع وتمارين تفاعلية',
  'google ads measurement': 'قياس أداء إعلانات جوجل',
  'conversion tracking': 'تتبّع التحويلات والنتائج',
  'attribution models': 'نماذج الإسناد التحليلية',
  'google analytics & audience solutions': 'تحليلات جوجل وحلول الجمهور',
};

const DEFAULT_RELATED_MAJORS_POOL: Array<{ id: string; name: string }> = [
  { id: 'mjr-demo-software-engineering', name: 'هندسة البرمجيات' },
  { id: 'mjr-demo-computer-science', name: 'علوم الحاسب' },
  { id: 'mjr-demo-artificial-intelligence', name: 'الذكاء الاصطناعي' },
  { id: 'mjr-demo-computer-science', name: 'علم البيانات والتحليلات' },
  { id: 'mjr-demo-software-engineering', name: 'الأمن السيبراني والشبكات' },
  { id: 'mjr-demo-computer-science', name: 'نظم المعلومات الحاسوبية' },
];

interface ResolvedCourseData {
  providerNameEn: string;
  providerNameAr: string;
  titleAr: string;
  titleEn: string;
  fieldAr: string;
  studyFreeLabel: string;
  freeCertificateLabel: string;
  certificateTypeAr: string;
  languageAr: string;
  levelAr: string;
  durationLabel: string;
  arabicTopics: string[];
  relatedMajors: Array<{ id?: string; slug?: string; name: string }>;
  directCourseUrl: string;
}

function resolveImportedCourseFullData(course: ImportedCourse): ResolvedCourseData {
  const { titleAr, titleEn } = resolveCourseBilingualTitle(course);

  const rawProvider = (course.provider || course.platform || 'Saylor University').trim();
  const { ar: providerNameAr, en: providerNameEn } = resolveProviderBilingual(rawProvider);

  const isPrototype = import.meta.env.VITE_PUBLIC_TEMPLATE_DATA_MODE === 'prototype';
  const fieldAr = (course.field || (isPrototype ? 'البرمجة وتطوير البرمجيات' : 'غير محدد رسميًا')).trim();

  const studyFreeLabel = course.studyFree ? 'مجانية' : 'مدفوعة';
  const freeCertificateLabel =
    course.freeCertificate === true
      ? 'مجانية'
      : course.freeCertificate === false
        ? 'غير مجانية'
        : 'غير محدد';

  const rawCert = (course.certificateTypeAr || course.certificateType || '').trim();
  let certificateTypeAr = rawCert;
  if (!certificateTypeAr) {
    certificateTypeAr = course.freeCertificate ? 'شهادة إتمام مجانية' : 'بدون شهادة مجانية';
  }

  const rawLang = (course.language || 'العربية').replace(/\s*\([^)]*\)/g, '').trim();
  const languageAr = LANGUAGE_AR_MAP[rawLang.toLowerCase()] || rawLang || 'العربية';

  const rawLevel = (course.level || '').replace(/\s*\([^)]*\)/g, '').trim();
  const levelLower = rawLevel.toLowerCase();
  const isUnspecifiedLevel = !rawLevel || levelLower.includes('غير محدد') || levelLower.includes('not officially specified');
  const levelAr = isUnspecifiedLevel ? 'مبتدئ / متوسط' : (LEVEL_AR_MAP[levelLower] || rawLevel);

  const durationLabel = (course.duration || (isPrototype ? '41 ساعة' : 'غير محدد رسميًا')).trim();

  const rawTopicsSource =
    course.topics && course.topics.length > 0
      ? course.topics
      : isPrototype
        ? [
            'أساسيات البرمجة',
            'المتغيرات وأنواع البيانات',
            'الشروط والحلقات التكرارية',
            'الدوال والتطبيقات العملية',
          ]
        : [];

  const rawTopics = rawTopicsSource
    .flatMap((item) => {
      const t = String(item || '').trim();
      if (!t) return [];
      if (/[;؛•·▪●◆|\n\r]/.test(t)) {
        return t.split(/[;؛•·▪●◆|\n\r]+/).map((part) => part.trim()).filter(Boolean);
      }
      return [t];
    })
    .filter(Boolean);

  const arabicTopics = rawTopics.map((topicItem) => {
    const cleaned = topicItem.trim();
    const separatorMatch = cleaned.split(/\s*(?:—|–|\||(?:\s-\s))\s*/);
    if (separatorMatch.length >= 2) {
      const firstPart = separatorMatch[0].trim();
      if (HAS_ARABIC_REGEX.test(firstPart)) {
        return firstPart;
      }
      const arPart = separatorMatch.find((part) => HAS_ARABIC_REGEX.test(part));
      if (arPart) {
        return arPart.trim();
      }
    }
    const lowerKey = cleaned.toLowerCase();
    if (TOPIC_AR_FALLBACK_MAP[lowerKey]) {
      return TOPIC_AR_FALLBACK_MAP[lowerKey];
    }
    return cleaned;
  });

  const existingMajors = (course.relatedMajors ?? [])
    .filter((item) => item && item.name)
    .map((item) => ({
      id: item.id,
      slug: item.slug,
      name: item.name.trim(),
    }));

  const relatedMajors: Array<{ id?: string; slug?: string; name: string }> = [...existingMajors];
  for (const fallbackMajor of (import.meta.env.VITE_PUBLIC_TEMPLATE_DATA_MODE === 'prototype' ? DEFAULT_RELATED_MAJORS_POOL : [])) {
    if (relatedMajors.length >= 6) break;
    if (!relatedMajors.some((m) => m.id === fallbackMajor.id)) {
      relatedMajors.push(fallbackMajor);
    }
  }

  return {
    providerNameEn,
    providerNameAr,
    titleAr,
    titleEn,
    fieldAr,
    studyFreeLabel,
    freeCertificateLabel,
    certificateTypeAr,
    languageAr,
    levelAr,
    durationLabel,
    arabicTopics,
    relatedMajors: relatedMajors.slice(0, 6),
    directCourseUrl: course.directCourseUrl || 'https://learn.saylor.org/course/view.php?id=1282',
  };
}

export const ImportedCourseDetail: React.FC<ImportedCourseDetailProps> = ({
  course,
  onBack,
  onOpenMajor,
  onOpenUniversity,
  onOpenScholarship,
  onOpenCountry,
  onOpenExam,
  isFavorite = false,
  onToggleFavorite,
  searchAnchor,
  searchTerm,
}) => {
  const { dir: publicDir } = usePublicTemplateTranslation();
  const [copiedUrl, setCopiedUrl] = useState(false);

  useDetailSearchTarget(searchAnchor, searchTerm);

  const resolved = resolveImportedCourseFullData(course);

  const handleCopyUrl = () => {
    if (!resolved.directCourseUrl) return;
    navigator.clipboard?.writeText(resolved.directCourseUrl).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2000);
  };

  const SECTION_CARD_CLASS =
    "relative w-full bg-white dark:bg-[#10264A] rounded-2xl p-3.5 sm:p-4 md:p-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden mn-panel font-['Cairo',sans-serif]";

  const renderSectionHeader = ({
    id,
    icon: Icon,
    title,
  }: {
    id: string;
    icon: React.ComponentType<{ className?: string }>;
    title: string;
  }) => {
    const underlineGradient =
      publicDir === 'ltr'
        ? 'bg-[linear-gradient(90deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(90deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]'
        : 'bg-[linear-gradient(270deg,rgba(20,43,95,0.52)_0%,rgba(14,124,134,0.38)_58%,transparent_100%)] dark:bg-[linear-gradient(270deg,rgba(223,194,118,0.92)_0%,rgba(223,194,118,0.55)_58%,transparent_100%)]';
    return (
      <>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#142B5F]/32 dark:via-[#DFC276]/35 to-transparent"
        />
        <div
          id={id}
          className="scroll-mt-28 flex items-center justify-center mb-3.5 md:mb-4"
        >
          <div className="inline-flex items-center gap-2 md:gap-2.5 min-w-0 max-w-full">
            <span
              aria-hidden="true"
              className="relative overflow-hidden w-6.5 h-6.5 md:w-7.5 md:h-7.5 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_8px_rgba(20,43,95,0.2)]"
            >
              <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 md:w-2.25 md:h-2.25 bg-[#DFC276] rounded-bl-[4px]" />
              <Icon className="w-3.25 h-3.25 md:w-3.75 md:h-3.75 relative z-10 text-[#DFC276]" />
            </span>
            <span className="inline-flex flex-col items-start min-w-0">
              <h3 className="text-[13.5px] sm:text-[14px] md:text-[15px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug tracking-tight text-start font-['Cairo',sans-serif]">
                {title}
              </h3>
              <span
                aria-hidden="true"
                className={`w-full min-w-[68px] h-[1.5px] mt-1 rounded-full ${underlineGradient}`}
              />
            </span>
          </div>
        </div>
      </>
    );
  };

  const basicInfoRows: Array<{ label: string; value: string; highlight?: boolean }> = [
    { label: 'اسم الدورة', value: resolved.titleAr },
    { label: 'اسم المنصة', value: resolved.providerNameAr },
    { label: 'الدراسة', value: resolved.studyFreeLabel, highlight: course.studyFree },
    { label: 'الشهادة', value: resolved.freeCertificateLabel, highlight: Boolean(course.freeCertificate) },
    { label: 'اللغة', value: resolved.languageAr },
    { label: 'نوع الشهادة', value: resolved.certificateTypeAr },
    { label: 'مدة الدورة', value: resolved.durationLabel },
    { label: 'المستوى الدراسي', value: resolved.levelAr },
    { label: 'المجال', value: resolved.fieldAr },
  ];

  return (
    <div
      className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto pt-0 pb-20 text-start font-['Cairo',sans-serif] animate-in fade-in duration-200 bg-[var(--mn-page)] min-h-screen mn-panel"
      dir={publicDir}
    >
      {/* ========================================================================= */}
      {/* 1. TOP HERO CONTAINER — متوازن تماماً مع أزرار الرجوع والمفضلة واسم المنصة */}
      {/* ========================================================================= */}
      <div className="relative w-full overflow-hidden bg-[linear-gradient(135deg,#142B5F_0%,#153B75_52%,#0E7C86_100%)] border-b-[2px] border-[#DFC276]/60 pt-3.5 pb-3.5 md:py-5 px-3.5 sm:px-4 md:px-8 text-white shadow-md">
        {/* أزرار الرجوع والمفضلة في الأعلى واضحة وظاهرة تماماً دون أن تغطي اسم المنصة */}
        <div className="absolute top-2 left-2 z-30 flex flex-col items-center gap-1 scale-75 origin-top-left mn-panel">
          {onBack && <DetailBackButton onBack={onBack} mode="back" />}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                onToggleFavorite(course.id, {
                  title: course.title,
                  subtitle: [course.provider, course.language || course.level].filter(Boolean).join(' · '),
                  meta: course.field,
                  slug: course.slug || course.id,
                });
              }}
              className="mn-detail-close transition-all active:scale-95 cursor-pointer"
              aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              title={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
            >
              <Heart
                className={`h-3.5 w-3.5 ${
                  isFavorite
                    ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#38C6D4] dark:text-[#38C6D4]'
                    : 'text-[var(--mn-heading)]'
                }`}
              />
            </button>
          )}
        </div>

        {/* Decorative Background Waves matching ScholarshipDetailModal */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <svg
            className="w-full h-full opacity-25"
            viewBox="0 0 500 180"
            fill="none"
            preserveAspectRatio="none"
          >
            <path
              d="M -40,38 Q 130,-15 280,42 T 540,22"
              stroke="var(--mn-accent)"
              strokeWidth="1.5"
              fill="none"
            />
            <path
              d="M -25,105 Q 160,48 330,100 T 550,72"
              stroke="var(--mn-accent)"
              strokeWidth="1"
              fill="none"
            />
            <circle cx="38" cy="24" r="1.5" fill="var(--mn-accent)" />
            <circle cx="54" cy="18" r="1" fill="var(--mn-accent)" />
            <circle cx="455" cy="28" r="1.5" fill="var(--mn-accent)" />
            <circle cx="438" cy="42" r="1.2" fill="var(--mn-accent)" />
          </svg>
        </div>

        {/* Hero Main Content: الشعار الدائري للمزود + اسم الدورة بالعربية وتحته بالإنجليزية */}
        <div className="relative z-10 flex items-center gap-3 pl-10 pt-2">
          <div className="h-12 w-12 shrink-0 rounded-full overflow-hidden bg-[var(--mn-surface)] border border-[#DFC276]/80 shadow-sm flex items-center justify-center">
            <CourseProviderLogo provider={resolved.providerNameEn} className="w-full h-full" />
          </div>

          <div className="min-w-0 flex-1 text-start">
            <h1 className="text-[14.5px] sm:text-[15.5px] font-bold leading-snug text-white drop-shadow-xs font-['Cairo',sans-serif] focus:outline-none">
              {resolved.titleAr}
            </h1>
            {resolved.titleEn && (
              <p
                dir="ltr"
                className="mt-0.5 text-[10.5px] sm:text-[11px] font-bold text-[#DFC276] text-right truncate font-['Cairo',sans-serif]"
              >
                {resolved.titleEn}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Hero Strip: اسم المنصة بالعربي (يمين) + اسم المنصة بالإنجليزي (يسار) */}
        <div className="relative z-10 mt-4 flex items-center justify-between gap-2 rounded-xl border border-white/15 bg-black/15 px-3 py-1.5 backdrop-blur-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <Building2 className="h-3.5 w-3.5 text-[#DFC276] shrink-0" />
            <span className="text-[11px] font-bold text-white truncate font-['Cairo',sans-serif]">
              {resolved.providerNameAr}
            </span>
          </div>

          <span
            dir="ltr"
            className="inline-flex items-center gap-1.5 rounded-lg bg-white/12 border border-[#DFC276]/40 px-2.5 py-0.5 text-[10.5px] font-bold text-[#DFC276] font-['Cairo',sans-serif] shrink-0"
          >
            <Building2 className="h-3 w-3 shrink-0" />
            <span>{resolved.providerNameEn}</span>
          </span>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MAIN STRUCTURED SECTIONS — القالب الرسمي الموحّد (MANARATAK22)              */}
      {/* ========================================================================= */}
      <div className="px-2.5 sm:px-3 md:px-4 pt-3 md:pt-4 space-y-3.5 md:space-y-4.5 relative z-20">
        {/* --------------------------------------------------------------------- */}
        {/* 1. جدول البيانات والمواصفات الأساسية للدورة                            */}
        {/* --------------------------------------------------------------------- */}
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          {renderSectionHeader({
            id: 'course-basic-specs',
            icon: BookOpen,
            title: 'البيانات والمواصفات الأساسية للدورة',
          })}

          <div className="w-full overflow-x-auto no-scrollbar rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-2xs bg-white dark:bg-[#10264A] font-['Cairo',sans-serif]">
            <table className="w-full text-start border-collapse table-fixed font-['Cairo',sans-serif]">
              <thead>
                <tr className="bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/24 font-['Cairo',sans-serif]">
                  <th className="py-2.5 px-3 text-[11px] sm:text-[11.5px] font-bold text-white w-[33%] sm:w-[31%] border-l border-white/15 font-['Cairo',sans-serif]">
                    البيان
                  </th>
                  <th className="py-2.5 pr-3 pl-3.5 text-[11px] sm:text-[11.5px] font-bold text-white w-[67%] sm:w-[69%] font-['Cairo',sans-serif]">
                    التفاصيل
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#142B5F]/8 dark:divide-white/8 font-['Cairo',sans-serif]">
                {basicInfoRows.map((row, idx) => (
                  <tr
                    key={`${row.label}-${idx}`}
                    className="odd:bg-white dark:odd:bg-[#111E38] even:bg-[#F6F8FA] dark:even:bg-[#0B1529]/75 hover:bg-[#DDEFF2]/35 dark:hover:bg-[#152E56]/90 transition-colors group font-['Cairo',sans-serif]"
                  >
                    <td className="relative py-2.5 pr-3.5 pl-2.5 text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/22 align-middle break-words font-['Cairo',sans-serif]">
                      <span className="pointer-events-none absolute top-2 right-0 bottom-2 w-[2.5px] rounded-l-full bg-[#0E7C86] dark:bg-[#34BFC9] opacity-85" />
                      <span>{row.label}</span>
                    </td>
                    <td
                      className={`py-2.5 pr-3 pl-3.5 text-[11px] sm:text-[11.5px] font-bold leading-relaxed align-middle font-['Cairo',sans-serif] ${
                        row.highlight
                          ? 'text-[#0E7C86] dark:text-[#34BFC9]'
                          : 'text-[#203442] dark:text-[#E2ECF4]'
                      }`}
                    >
                      {row.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* --------------------------------------------------------------------- */}
        {/* 2. مواضيع ومحاور الدورة — مربعات منفصلة بألوان القالب الرسمي للمنح     */}
        {/* --------------------------------------------------------------------- */}
        {resolved.arabicTopics.length > 0 && (
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          {renderSectionHeader({
            id: 'course-topics',
            icon: Layers3,
            title: 'مواضيع ومحاور الدورة',
          })}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 md:gap-3 items-stretch font-['Cairo',sans-serif]">
            {resolved.arabicTopics.map((topicAr, idx) => (
              <div
                key={`${topicAr}-${idx}`}
                className="group relative overflow-hidden rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] hover:border-[#0E7C86]/45 px-3.5 py-2.5 md:px-4 md:py-3 transition-all flex items-center gap-2.5 h-full font-['Cairo',sans-serif]"
              >
                {/* الأيقونة الدائرية المزدوجة بتدرج نيلي بترولي */}
                <span className="w-4 h-4 rounded-full bg-gradient-to-l from-[#142B5F] to-[#0E7C86] p-[2px] flex items-center justify-center shrink-0 shadow-2xs">
                  <span className="w-full h-full rounded-full bg-white dark:bg-[#10264A] flex items-center justify-center">
                    <span className="w-1.5 h-1.5 rounded-full bg-gradient-to-l from-[#142B5F] to-[#0E7C86]" />
                  </span>
                </span>

                <span className="text-[11px] sm:text-[11.5px] font-bold text-[#203442] dark:text-[#E2ECF4] leading-snug text-start flex-1 font-['Cairo',sans-serif]">
                  {topicAr}
                </span>
              </div>
            ))}
          </div>
        </section>
        )}

        {/* --------------------------------------------------------------------- */}
        {/* 3. رابط الدورة المباشر — بألوان القالب الرسمي للمنح                    */}
        {/* --------------------------------------------------------------------- */}
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          {renderSectionHeader({
            id: 'course-direct-link',
            icon: Link2,
            title: 'رابط الدورة المباشر',
          })}

          <div className="space-y-2.5 font-['Cairo',sans-serif]">
            {/* صندوق عرض الرابط المباشر مع زر النسخ */}
            <div className="relative rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 pl-2.5 pr-3.5 py-2.5 flex items-center justify-between gap-2 overflow-hidden">
              <div className="absolute top-2 right-0 bottom-2 w-[3px] rounded-l-full bg-[#0E7C86] dark:bg-[#34BFC9]" />

              <button
                type="button"
                onClick={handleCopyUrl}
                className="shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/20 dark:border-white/15 text-[#142B5F] dark:text-[#F1F5F9] px-2.5 py-1.5 text-[10.5px] font-bold hover:border-[#0E7C86] hover:text-[#0E7C86] transition-all cursor-pointer active:scale-95 shadow-2xs font-['Cairo',sans-serif]"
                title="نسخ رابط الدورة المباشر"
              >
                {copiedUrl ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>

              <a
                href={resolved.directCourseUrl}
                target="_blank"
                rel="noopener noreferrer"
                dir="ltr"
                className="min-w-0 flex-1 truncate text-end text-[10.5px] font-bold text-[#0E7C86] dark:text-[#34BFC9] hover:underline font-['Cairo',sans-serif]"
              >
                {resolved.directCourseUrl}
              </a>
            </div>

            {/* زر الانتقال الرئيسي لبدء الدورة */}
            <a
              href={resolved.directCourseUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full flex items-center justify-between gap-2 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-3.5 py-2.5 text-white shadow-2xs hover:opacity-95 transition-all active:scale-[0.99] mn-inverse font-['Cairo',sans-serif]"
            >
              <span className="flex items-center gap-2 min-w-0">
                <ExternalLink className="h-3.5 w-3.5 text-[#DFC276] shrink-0" />
                <span className="text-[11px] sm:text-[11.5px] font-bold text-white truncate font-['Cairo',sans-serif]">
                  الانتقال إلى صفحة الدورة الرسمية وبدء الدراسة
                </span>
              </span>
              <ArrowLeft className="h-3.5 w-3.5 text-[#DFC276] shrink-0" />
            </a>
          </div>
        </section>

        {/* --------------------------------------------------------------------- */}
        {/* 4. تخصصات مرتبطة — قالب رسمي بلمسة بترولية في بداية كل مربع            */}
        {/* --------------------------------------------------------------------- */}
        {resolved.relatedMajors.length > 0 && (
        <section className={SECTION_CARD_CLASS} dir={publicDir}>
          {renderSectionHeader({
            id: 'course-related',
            icon: Compass,
            title: 'تخصصات مرتبطة',
          })}

          <div className="grid grid-cols-2 md:grid-cols-3 gap-2 md:gap-3 font-['Cairo',sans-serif]">
            {resolved.relatedMajors.map((major, idx) => {
              const majorTarget = major.slug || major.id;
              return (
              <button
                key={`${majorTarget || major.name}-${idx}`}
                type="button"
                disabled={!majorTarget || !onOpenMajor}
                onClick={() => majorTarget && onOpenMajor?.(majorTarget)}
                className={`relative overflow-hidden w-full flex items-center justify-between gap-1.5 pr-3.5 pl-2.5 py-2.5 bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[#142B5F] dark:text-[#E2ECF4] text-[10.5px] sm:text-[11px] font-bold rounded-xl transition-all group min-w-0 text-start font-['Cairo',sans-serif] ${
                  majorTarget && onOpenMajor
                    ? 'hover:bg-[#DDEFF2]/45 dark:hover:bg-[#152E56] hover:border-[#0E7C86]/50 hover:shadow-[0_3px_10px_rgba(20,43,95,0.06)] active:scale-95 cursor-pointer'
                    : 'hover:border-[#0E7C86]/40 cursor-default'
                }`}
              >
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2 right-0 bottom-2 w-[3.5px] rounded-l-full bg-[#0E7C86] dark:bg-[#34BFC9]"
                />
                <span className="truncate">{major.name}</span>
                <span className="w-5 h-5 rounded-full bg-[#DDEFF2]/85 dark:bg-[#142B5F] border border-[#0E7C86]/25 dark:border-[#DFC276]/45 text-[#0E7C86] dark:text-[#DFC276] group-hover:bg-[#0E7C86] group-hover:text-white flex items-center justify-center shrink-0 transition-all">
                  <ArrowUpLeft className="w-3 h-3 stroke-[2.3]" />
                </span>
              </button>
              );
            })}
          </div>
        </section>
        )}
      </div>
    </div>
  );
};
