import { publicEnumLabel } from '../publicEnumCopy';
import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import React from 'react';
import {
  Heart,
  Clock,
  GraduationCap,
  School,
  Cpu,
  Microscope,
  BookOpen,
  Scale,
  Compass,
  Building2,
  Atom,
  Stethoscope,
  HeartPulse,
  Brain,
  Briefcase,
  TrendingUp,
  Sprout,
  Leaf,
  Globe,
  Palette,
  ChevronLeft,
} from 'lucide-react';
import { Major, type FavoriteToggleMeta } from '../types';
import { stripFacultyPrefix } from '../majorDetailTemplateParser';

interface MajorCardProps {
  major: Major;
  isFavorited?: boolean;
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  onSelectMajor?: (major: Major) => void;
  designStyle?: 'classic' | 'bento' | 'minimalist';
}

export const MajorCard: React.FC<MajorCardProps> = ({
  major,
  isFavorited = false,
  onToggleFavorite,
  onSelectMajor,
}) => {
  const { t: publicT, dir: publicDir } = usePublicTemplateTranslation();

  // Select domain-accurate specialty icon matching the academic or clinical field
  const renderSpecialtyIcon = (iconSizeClass?: string) => {
    const iconClass =
      iconSizeClass ||
      'w-6 h-6 sm:w-7 sm:h-7 text-[#DFC276] dark:text-[var(--mn-accent)] stroke-[1.75]';
    const primaryTitle = `${major.name} ${major.nameEn || ''}`.toLowerCase();
    const fieldText = `${major.academicField || ''} ${major.professionalOrResearchField || ''} ${major.category || ''}`.toLowerCase();
    const combined = `${primaryTitle} ${fieldText}`;
    const hasAny = (haystack: string, terms: string[]) => terms.some((term) => haystack.includes(term));

    // 1. Neuroscience / Psychiatry / Psychology / Behavioral Sciences (checked before general Medicine; avoid "mental" matching "environmental"!)
    if (
      hasAny(combined, [
        'نفس',
        'عصب',
        'سلوك',
        'دماغ',
        'إدراك',
        'psych',
        'neuro',
        'mental health',
        'cognit',
      ])
    ) {
      return <Brain className={iconClass} />;
    }

    // 2. Public Health / Epidemiology / Nutrition / Nursing / Cardiology / Wellness & Rehabilitation
    if (
      hasAny(combined, [
        'صحة عامة',
        'الصحة العامة',
        'صحة',
        'وقائ',
        'وبائ',
        'تغذية',
        'تمريض',
        'قلب',
        'تأهيل',
        'علاج طبيعي',
        'رفاه',
        'public health',
        'epidemiol',
        'cardio',
        'nurs',
        'nutrition',
        'rehab',
        'wellness',
      ])
    ) {
      return <HeartPulse className={iconClass} />;
    }

    // 3. Medicine / Surgery / Dentistry / Pharmacy / Veterinary (use word-safe matching so "الطبيعية" or "التطبيقية" never match Medicine!)
    const isMedicalWord =
      /(?:^|[\s،\-/])(?:ال)?طب(?:[\s،\-/]|$)/.test(combined) ||
      hasAny(combined, [
        'الطب البشري',
        'الطب العام',
        'كلية الطب',
        'العلوم الطبية',
        'جراحة',
        'أسنان',
        'صيدل',
        'دواء',
        'سريري',
        'بيطر',
        'medicine',
        'surgery',
        'dental',
        'pharm',
        'clinical',
        'vet',
      ]);
    if (isMedicalWord) {
      return <Stethoscope className={iconClass} />;
    }

    // 4. Architecture & Urban Planning
    if (hasAny(primaryTitle, ['عمارة', 'معمار', 'عمران', 'تخطيط حضري', 'architect', 'urban'])) {
      return <Building2 className={iconClass} />;
    }

    // 5. Engineering / Energy / Mechanics / Electronics (checked on primary title first so Environmental Engineering gets Compass)
    if (
      hasAny(primaryTitle, [
        'هندس',
        'ميكانيك',
        'كهربا',
        'إلكترون',
        'طاقة',
        'صناع',
        'طيران',
        'تعدين',
        'بترول',
        'مدني',
        'كيميائ',
        'engineer',
        'mechan',
        'electr',
        'energy',
        'civil',
      ])
    ) {
      return <Compass className={iconClass} />;
    }

    // 6. Computing / AI / Data Science / Cybersecurity / Information Systems (avoid "ai" matching "dairy" or "tech" matching "dairy technology"!)
    if (
      /\bai\b/.test(combined) ||
      hasAny(combined, [
        'حاسوب',
        'برمج',
        'ذكاء اصطناعي',
        'الذكاء الاصطناعي',
        'علوم البيانات',
        'تحليل البيانات',
        'سيبران',
        'شبكات',
        'نظم المعلومات',
        'تقنية المعلومات',
        'computer',
        'software',
        'artificial intelligence',
        'data science',
        'cyber',
        'information technology',
        'information systems',
      ])
    ) {
      return <Cpu className={iconClass} />;
    }

    // 7. Dairy / Food Science / Biology / Biotechnology / Genetics / Lab Sciences (checked before general Agriculture faculty!)
    if (
      hasAny(primaryTitle, [
        'ألبان',
        'أغذية',
        'غذاء',
        'أحياء',
        'بيولوج',
        'جين',
        'وراث',
        'مختبر',
        'ميكروب',
        'حيوي',
        'كيمياء حيوية',
        'dairy',
        'food',
        'biolog',
        'genet',
        'microb',
        'biotech',
        'lab',
      ])
    ) {
      return <Microscope className={iconClass} />;
    }

    // 8. Plant Protection / Agriculture / Crops / Forestry / Soil
    if (
      hasAny(combined, [
        'نبات',
        'زراع',
        'محاصيل',
        'تربة',
        'غابات',
        'بستن',
        'ري',
        'ثروة حيوانية',
        'plant',
        'agric',
        'crop',
        'agro',
        'forest',
        'horticult',
      ])
    ) {
      return <Sprout className={iconClass} />;
    }

    // 9. Environmental, Climate & Sustainability Sciences
    if (hasAny(combined, ['بيئ', 'مناخ', 'استدامة', 'تلوث', 'موارد طبيعية', 'environ', 'climat', 'ecolog', 'sustain'])) {
      return <Leaf className={iconClass} />;
    }

    // 10. Physics / Chemistry / Mathematics / Astronomy / Earth Sciences
    if (
      hasAny(combined, [
        'فيزياء',
        'كيمياء',
        'رياضيات',
        'إحصاء',
        'فلك',
        'جيولوج',
        'علوم الأرض',
        'ذري',
        'نووي',
        'physic',
        'chem',
        'math',
        'stat',
        'astro',
        'geol',
      ])
    ) {
      return <Atom className={iconClass} />;
    }

    // 11. Marketing / Economics / Finance / Accounting / Banking / Trade (checked on primary title before Business faculty)
    if (
      hasAny(primaryTitle, [
        'تسويق',
        'اقتصاد',
        'تمويل',
        'محاسب',
        'مصارف',
        'بنوك',
        'استثمار',
        'تجار',
        'مالي',
        'جمرك',
        'تأمين',
        'market',
        'econom',
        'financ',
        'account',
        'bank',
        'trade',
      ])
    ) {
      return <TrendingUp className={iconClass} />;
    }

    // 12. Business Administration / Management / HR / Logistics / Entrepreneurship
    if (
      hasAny(combined, [
        'إدار',
        'أعمال',
        'موارد بشرية',
        'لوجست',
        'سلاسل إمداد',
        'ريادة',
        'مشاريع',
        'مال',
        'business',
        'manag',
        'entrepreneur',
        'logist',
        'finance',
      ])
    ) {
      return <Briefcase className={iconClass} />;
    }

    // 13. Law / Sharia / Political Science / Diplomacy
    if (
      hasAny(combined, [
        'قانون',
        'حقوق',
        'شريعة',
        'قضاء',
        'جنائ',
        'سياس',
        'دبلوماس',
        'علاقات دولية',
        'law',
        'legal',
        'politic',
        'diplom',
      ])
    ) {
      return <Scale className={iconClass} />;
    }

    // 14. Arts / Design / Visual & Performing Arts (checked before Humanities so "الفنون والعلوم الإنسانية" gets Palette)
    if (hasAny(combined, ['فنون', 'تصميم', 'جرافيك', 'موسيق', 'مسرح', 'سينما', 'بصري', 'art', 'design', 'graphic', 'film', 'music'])) {
      return <Palette className={iconClass} />;
    }

    // 15. Media / Languages / Translation / Humanities / Social Sciences
    if (
      hasAny(combined, [
        'إعلام',
        'صحاف',
        'اتصال',
        'لغ',
        'ترجم',
        'أدب',
        'سياح',
        'جغراف',
        'تاريخ',
        'آثار',
        'اجتماع',
        'دولي',
        'media',
        'journal',
        'languag',
        'translat',
        'sociol',
        'histor',
      ])
    ) {
      return <Globe className={iconClass} />;
    }

    // 16. Education & Pedagogy
    if (hasAny(combined, ['تربية', 'تعليم', 'مناهج', 'تدريس', 'مكتبات', 'educat', 'pedagog', 'teach'])) {
      return <BookOpen className={iconClass} />;
    }

    if (hasAny(fieldText, ['هندس', 'engineer'])) {
      return <Compass className={iconClass} />;
    }
    if (hasAny(fieldText, ['أحياء', 'بيولوج', 'علوم طبية حيوية', 'biolog', 'microscope'])) {
      return <Microscope className={iconClass} />;
    }

    return <GraduationCap className={iconClass} />;
  };

  // Primary degree display: prefer canonical data, then infer from the catalog code.
  const code = (major.code || '').toUpperCase();
  const inferredDegree = code.startsWith('MAS-')
    ? 'ماجستير'
    : code.startsWith('DOC-')
      ? 'دكتوراه'
      : code.startsWith('FEL-')
        ? 'زمالة أبحاث'
        : code.startsWith('MJR-')
          ? 'بكالوريوس'
          : 'غير محدد';
  const rawPrimaryDegree =
    major.degreeLevels && major.degreeLevels.length > 0 ? major.degreeLevels[0] : inferredDegree;
  const primaryDegree =
    rawPrimaryDegree === 'زمالة أبحاث'
      ? publicDir === 'rtl'
        ? 'الزمالة'
        : publicEnumLabel(rawPrimaryDegree, publicT)
      : publicEnumLabel(rawPrimaryDegree, publicT);

  // Format exact study duration from the dossier without fabricating numbers when absent.
  const formatDurationYears = (dur?: string) => {
    if (!dur?.trim()) return publicT('public_duration_depends_on_program');

    const normalized = dur
      .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
      .replace(/[–—]/g, '-')
      .trim();

    // 1. Leading typical single-year count (e.g. "4 سنوات غالبًا، وقد تكون 3 سنوات أو 4 إلى 5 سنوات...")
    const leadingSingle = normalized.match(/^(\d+)\s*(?:سنوات|سنة)(?![\u0621-\u064A])/);
    if (leadingSingle) {
      const n = leadingSingle[1];
      if (n === '1') {
        return publicDir === 'rtl'
          ? 'سنة واحدة'
          : publicT('public_duration_year_count', { v0: '1', v1: publicT('public_year_singular') });
      }
      return publicT('public_duration_year_count', {
        v0: n,
        v1: publicT('public_year_plural'),
      });
    }

    // 2. Leading or explicit word range: "سنة إلى سنتين" / "عام إلى عامين" / "سنة إلى ثلاث سنوات" / "سنتين إلى ثلاث سنوات"
    if (/(?:سنة|عام)\s*(?:-|إلى|الى)\s*(?:سنتين|عامين)/.test(normalized)) {
      return publicT('public_duration_range_years', { v0: '1', v1: '2' });
    }
    if (/(?:سنة|عام)\s*(?:-|إلى|الى)\s*(?:ثلاث|3)\s*(?:سنوات|أعوام)?/.test(normalized)) {
      return publicT('public_duration_range_years', { v0: '1', v1: '3' });
    }
    if (/(?:سنتين|عامين)\s*(?:-|إلى|الى)\s*(?:ثلاث|3)/.test(normalized)) {
      return publicT('public_duration_range_years', { v0: '2', v1: '3' });
    }

    // 3. Numeric range (e.g. "3 إلى 5 سنوات غالبًا...", "1-2 سنوات", "1–2 سنة")
    const numericRange = normalized.match(/(\d+)\s*(?:-|إلى|الى)\s*(\d+)\s*(?:سنوات|سنة|أعوام|عامًا|عام)?/);
    if (numericRange) {
      return publicT('public_duration_range_years', { v0: numericRange[1], v1: numericRange[2] });
    }

    // 4. Single year count anywhere in the phrase
    const singleYear = normalized.match(/(\d+)\s*(?:سنوات|سنة|أعوام|عامًا|عام)/);
    if (singleYear) {
      const n = singleYear[1];
      if (n === '1') {
        return publicDir === 'rtl'
          ? 'سنة واحدة'
          : publicT('public_duration_year_count', { v0: '1', v1: publicT('public_year_singular') });
      }
      return publicT('public_duration_year_count', {
        v0: n,
        v1: publicT('public_year_plural'),
      });
    }

    // 5. Arabic word durations ("سنة واحدة", "عامان", "سنتان", "سنة إضافية", "ثلاث سنوات", etc.)
    if (/(?:^|[\s،\-/])(?:سنت(?:ان|ين)|عام(?:ان|ين))(?![\u0621-\u064A])/.test(normalized)) {
      return publicDir === 'rtl' ? 'سنتان' : '2 years';
    }
    if (
      /(?:سنة|عام)\s+(?:واحدة|واحد|إضافية|اضافية|تقريبًا|تقريبا|شائعة|تدريب)|(?:نحو|قرابة|لمدة|عادة|غالبًا|قد\s+تكون)\s+(?:سنة|عام)(?![\u0621-\u064A])|^سنة$|^عام$/.test(
        normalized,
      )
    ) {
      return publicDir === 'rtl' ? 'سنة واحدة' : '1 year';
    }
    const wordYears: Array<[RegExp, string]> = [
      [/ثلاث\s+سنوات/, '3'],
      [/أربع\s+سنوات|اربع\s+سنوات/, '4'],
      [/خمس\s+سنوات/, '5'],
      [/ست\s+سنوات/, '6'],
    ];
    for (const [pattern, num] of wordYears) {
      if (pattern.test(normalized)) {
        return publicT('public_duration_year_count', { v0: num, v1: publicT('public_year_plural') });
      }
    }

    // 6. Month-based fellowship / short program durations
    const monthsMatch = normalized.match(/(\d+)\s*(?:أشهر|شهور|شهرًا|شهرا|شهر)/);
    if (monthsMatch) {
      return publicDir === 'rtl' ? `${monthsMatch[1]} أشهر` : `${monthsMatch[1]} months`;
    }

    return publicT('public_duration_depends_on_program');
  };

  const durationText = formatDurationYears(major.duration);

  // Academic field display without generic placeholder labels ("تخصص أكاديمي") or the word "كلية".
  const cleanField = (val?: string) => stripFacultyPrefix(val);
  const facultyCategory =
    cleanField(major.academicField) ||
    cleanField(major.professionalOrResearchField) ||
    cleanField(major.category) ||
    publicEnumLabel('غير مصنف', publicT);

  return (
    <div
      role="button"
      tabIndex={0}
      onKeyDown={function (event) {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onSelectMajor?.(major);
        }
      }}
      onClick={() => onSelectMajor && onSelectMajor(major)}
      className="h-full bg-white dark:bg-[#10264A] rounded-r-[4px] rounded-l-2xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 border-r-3 border-r-[#142B5F] dark:border-r-[#DFC276] hover:border-[#142B5F]/28 dark:hover:border-[#38C6D4]/75 shadow-[0_4px_16px_rgba(20,43,95,0.04)] hover:shadow-[0_8px_24px_rgba(20,43,95,0.08)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.28)] transition-all duration-150 active:scale-[0.985] p-2.5 sm:p-3 md:p-4 relative overflow-hidden group cursor-pointer flex flex-col justify-between gap-2 sm:gap-2.5 text-start select-none mn-panel "
      dir={publicDir}
    >
      {/* Top Row: Right Info & Circular Specialty Badge | Left Favorite Button */}
      <div className="flex items-center justify-between gap-2">
        {/* Visual Right (RTL): Circular Specialty Emblem + Major Names */}
        <div className="flex items-center gap-2 sm:gap-2.5 text-start min-w-0 flex-1">
          {/* Circular Badge matching Scholarships gradient ring */}
          <div className="w-9.5 h-9.5 sm:w-10.5 sm:h-10.5 rounded-full p-0.5 bg-gradient-to-br from-[#142B5F] to-[#0E7C86] dark:from-[#0E7C86] dark:to-[#21A7B4] shadow-xs shrink-0 flex items-center justify-center mn-inverse ">
            <div className="w-full h-full rounded-full bg-[#142B5F] dark:bg-[#0B1529]/70 border border-white dark:border-[#10264A] flex items-center justify-center shadow-inner">
              {renderSpecialtyIcon('w-4.5 h-4.5 sm:w-5 sm:h-5 text-[#DFC276] stroke-[1.9]')}
            </div>
          </div>

          <div className="flex flex-col items-start text-start min-w-0 flex-1">
            <h3 className="text-[11.5px] sm:text-[12.5px] md:text-[14px] font-bold text-[#142B5F] dark:text-[#F1F5F9] font-['Cairo',sans-serif] leading-snug line-clamp-2 break-words w-full">
              {major.name}
            </h3>
            {major.nameEn && (
              <span className="text-[10px] sm:text-[11px] font-medium text-[#5C707C] dark:text-[#9BB4C7] font-['Cairo',sans-serif] truncate w-full mt-0.5">
                {major.nameEn}
              </span>
            )}
          </div>
        </div>

        {/* Visual Left (RTL): Favorite Button */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onToggleFavorite)
              onToggleFavorite(major.id, {
                title: major.name,
                subtitle: major.nameEn || major.category,
                meta: major.category,
                slug: major.slug || major.id,
              });
          }}
          className="w-8 h-8 rounded-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-[#DDEFF2]/75 dark:hover:bg-[#152E56] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex items-center justify-center transition-all active:scale-90 cursor-pointer shadow-2xs shrink-0"
          title={publicT('public_add_to_favorites')}
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              isFavorited
                ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#34BFC9] dark:text-[#34BFC9]'
                : 'text-[#5C707C] dark:text-[#7E96AA]'
            }`}
          />
        </button>
      </div>

      {/* Bottom Row: 4 Structured Tiles (Faculty, Degree, Duration + View Details CTA) in 2x2 Grid matching Scholarships */}
      <div className="grid grid-cols-2 gap-1.5 pt-1.5 border-t border-[#142B5F]/8 dark:border-[#7EAEE5]/22 mt-auto">
        {/* 1. الكلية / المجال الأكاديمي */}
        <div
          className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif]"
          title={facultyCategory}
        >
          <School className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
          <span className="min-w-0 leading-tight line-clamp-2 break-words">{facultyCategory}</span>
        </div>

        {/* 2. الدرجة العلمية */}
        <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif]">
          <GraduationCap className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
          <span className="min-w-0 truncate">{primaryDegree}</span>
        </div>

        {/* 3. المدة الدراسية */}
        <div className="min-w-0 overflow-hidden bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 rounded-lg px-2 py-1.5 flex items-center justify-start gap-1.5 text-[9.5px] sm:text-[10.5px] font-bold text-[#203442] dark:text-[#DCE7F0] font-['Cairo',sans-serif]">
          <Clock className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#34BFC9] shrink-0" />
          <span className="min-w-0 truncate">{durationText}</span>
        </div>

        {/* 4. زر عرض التفاصيل */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (onSelectMajor) onSelectMajor(major);
          }}
          className="min-w-0 overflow-hidden bg-[#142B5F] hover:bg-[#0E7C86] dark:bg-gradient-to-l dark:from-[#142B5F] dark:via-[#133A6A] dark:to-[#0E7C86] dark:hover:opacity-95 text-white dark:text-white border border-transparent dark:border-[#38C6D4]/35 rounded-lg px-2 py-1.5 flex items-center justify-center gap-1 transition-all active:scale-95 cursor-pointer shadow-2xs dark:shadow-[0_2px_10px_rgba(14,124,134,0.28)]"
          data-mn-design="26ecd1db9e"
        >
          <span className="text-[10px] sm:text-[11px] font-extrabold text-center font-['Cairo',sans-serif] leading-tight text-white dark:text-white truncate">
            {publicT('public_view_details')}
          </span>
          <ChevronLeft className="w-3.5 h-3.5 rotate-180 text-[#DFC276] dark:text-[#DFC276] shrink-0" />
        </button>
      </div>
    </div>
  );
};
