/**
 * Shared display formatter for saved item cards across both guest FavoritesPage
 * and the signed-in StudentWorkspacePage vault.
 * Guarantees human-readable localized labels and ensures raw UPPER_SNAKE_CASE
 * programmatic enum tokens never leak into UI chips.
 */

export interface SavedItemDisplayChip {
  text: string;
  isCert?: boolean;
}

const ENUM_LABELS_AR: Record<string, string> = {
  // International Test Categories
  ENGLISH_LANGUAGE: 'اختبار لغة إنجليزية',
  NON_ENGLISH_LANGUAGE: 'اختبار لغات أخرى',
  GENERAL_UNDERGRADUATE_ADMISSION: 'اختبار قبول بكالوريوس',
  GRADUATE_ADMISSION: 'اختبار دراسات عليا',
  NATIONAL_INTERNATIONAL_ADMISSION: 'اختبار قبول وطني ودولي',
  SPECIALIZED_ADMISSION: 'اختبار قبول تخصصي',
  PROFESSIONAL_LICENSING_CERTIFICATION: 'ترخيص وشهادة مهنية',

  // Funding & Degrees
  FULL_FUNDING: 'تمويل كامل',
  FULLY_FUNDED: 'تمويل كامل',
  PARTIAL_FUNDING: 'تمويل جزئي',
  PARTIALLY_FUNDED: 'تمويل جزئي',
  TUITION_WAIVER: 'إعفاء من الرسوم',
  SELF_FUNDED: 'تمويل ذاتي',
  BACHELOR: 'بكالوريوس',
  UNDERGRADUATE: 'بكالوريوس',
  MASTER: 'ماجستير',
  MASTERS: 'ماجستير',
  PHD: 'دكتوراه',
  DOCTORATE: 'دكتوراه',
  DIPLOMA: 'دبلوم',
  POSTDOC: 'ما بعد الدكتوراه',
  POSTDOCTORAL: 'ما بعد الدكتوراه',
  RESEARCH_FELLOWSHIP: 'زمالة بحثية',
  FELLOWSHIP: 'زمالة بحثية',

  // University Ownership / Types
  PUBLIC: 'جامعة حكومية',
  PRIVATE: 'جامعة خاصة',
  NON_PROFIT: 'غير ربحية',
  NONPROFIT: 'غير ربحية',

  // Career Opportunity Types & Modes
  INTERNSHIP: 'تدريب عملي',
  FULL_TIME: 'دوام كامل',
  PART_TIME: 'دوام جزئي',
  REMOTE: 'عن بُعد',
  HYBRID: 'هجين',
  ONSITE: 'حضوري',
  ON_SITE: 'حضوري',
  JOB: 'وظيفة',
  JOB_OPPORTUNITY: 'فرصة وظيفية',
  VOLUNTEER: 'تطوع',
  FREELANCE: 'عمل حر',

  // Courses & Levels
  BEGINNER: 'مبتدئ',
  INTERMEDIATE: 'متوسط',
  ADVANCED: 'متقدم',
  ALL_LEVELS: 'جميع المستويات',
  FREE_CERTIFICATE: 'شهادة مجانية',
  SELF_PACED: 'تعلّم ذاتي',
  INSTRUCTOR_LED: 'بإشراف مدرب',

  // CMS Content Types
  ARTICLE: 'مقال إرشادي',
  STUDY_GUIDE: 'دليل دراسي',
  NEWS: 'خبر أكاديمي',
  CHECKLIST: 'قائمة تحقق',
  FAQ: 'أسئلة شائعة',
  STATIC_PAGE: 'دليل مرجعي',
  LANDING_PAGE: 'صفحة تعريفية',

  // Entity Types & Service Sectors
  SCHOLARSHIP: 'منحة دراسية',
  UNIVERSITY: 'جامعة',
  MAJOR: 'تخصص دراسي',
  STUDY_DESTINATION: 'وجهة دراسية',
  COURSE: 'دورة تدريبية',
  INTERNATIONAL_TEST: 'اختبار دولي',
  CAREER: 'فرصة مهنية',
  CERTIFICATE: 'شهادة',
  CMS_CONTENT: 'مقال ودليل',
  SERVICE: 'خدمة',
  STUDENT_TOOL: 'أداة طالب',
  STUDENT_SERVICES: 'الخدمات الطلابية',
  GENERAL_SERVICES: 'الخدمات العامة والأعمال',
  TRAVEL_SERVICES: 'السفر والسياحة',
};

const ENUM_LABELS_EN: Record<string, string> = {
  ENGLISH_LANGUAGE: 'English Language Exam',
  NON_ENGLISH_LANGUAGE: 'Foreign Language Exam',
  GENERAL_UNDERGRADUATE_ADMISSION: 'Undergraduate Admission',
  GRADUATE_ADMISSION: 'Graduate Admission',
  NATIONAL_INTERNATIONAL_ADMISSION: 'International Admission',
  SPECIALIZED_ADMISSION: 'Specialized Admission',
  PROFESSIONAL_LICENSING_CERTIFICATION: 'Professional Licensing',

  FULL_FUNDING: 'Full Funding',
  FULLY_FUNDED: 'Full Funding',
  PARTIAL_FUNDING: 'Partial Funding',
  PARTIALLY_FUNDED: 'Partial Funding',
  TUITION_WAIVER: 'Tuition Waiver',
  SELF_FUNDED: 'Self-Funded',
  BACHELOR: 'Bachelor',
  UNDERGRADUATE: 'Undergraduate',
  MASTER: 'Master',
  MASTERS: 'Master',
  PHD: 'PhD',
  DOCTORATE: 'Doctorate',
  DIPLOMA: 'Diploma',
  POSTDOC: 'Postdoctoral',
  POSTDOCTORAL: 'Postdoctoral',
  RESEARCH_FELLOWSHIP: 'Research Fellowship',
  FELLOWSHIP: 'Fellowship',

  PUBLIC: 'Public University',
  PRIVATE: 'Private University',
  NON_PROFIT: 'Non-Profit',
  NONPROFIT: 'Non-Profit',

  INTERNSHIP: 'Internship',
  FULL_TIME: 'Full-Time',
  PART_TIME: 'Part-Time',
  REMOTE: 'Remote',
  HYBRID: 'Hybrid',
  ONSITE: 'On-Site',
  ON_SITE: 'On-Site',
  JOB: 'Job',
  JOB_OPPORTUNITY: 'Job Opportunity',
  VOLUNTEER: 'Volunteer',
  FREELANCE: 'Freelance',

  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
  ALL_LEVELS: 'All Levels',
  FREE_CERTIFICATE: 'Free Certificate',
  SELF_PACED: 'Self-Paced',
  INSTRUCTOR_LED: 'Instructor-Led',

  ARTICLE: 'Article',
  STUDY_GUIDE: 'Study Guide',
  NEWS: 'News',
  CHECKLIST: 'Checklist',
  FAQ: 'FAQ',
  STATIC_PAGE: 'Reference Guide',
  LANDING_PAGE: 'Guide',

  SCHOLARSHIP: 'Scholarship',
  UNIVERSITY: 'University',
  MAJOR: 'Major',
  STUDY_DESTINATION: 'Study Destination',
  COURSE: 'Course',
  INTERNATIONAL_TEST: 'International Test',
  CAREER: 'Career Opportunity',
  CERTIFICATE: 'Certificate',
  CMS_CONTENT: 'Guide & Article',
  SERVICE: 'Service',
  STUDENT_TOOL: 'Student Tool',
  STUDENT_SERVICES: 'Student Services',
  GENERAL_SERVICES: 'Business Services',
  TRAVEL_SERVICES: 'Travel & Tourism',
};

const RAW_UPPER_SNAKE_PATTERN = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/;
const RAW_LOWER_SNAKE_PATTERN = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/;
const INTERNAL_SOURCE_TOKENS = new Set([
  'public-discovery',
  'guest-favorites-auto-sync',
  'workspace',
  'auth-sync',
]);

export function isGenericSavedPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  return (
    value.includes('اضغط لعرض التفاصيل') ||
    lower.includes('tap to view') ||
    INTERNAL_SOURCE_TOKENS.has(lower)
  );
}

/**
 * Localizes any raw programmatic enum value into natural Arabic/English.
 * Drops unmapped raw UPPER_SNAKE_CASE or internal snake_case machine codes so they never render in UI.
 */
export function localizeSavedMetaToken(raw: string | null | undefined, isAr: boolean): string | null {
  const clean = String(raw || '').trim();
  if (!clean || isGenericSavedPlaceholder(clean)) return null;

  const upperKey = clean.toUpperCase().replace(/\s+/g, '_');
  const map = isAr ? ENUM_LABELS_AR : ENUM_LABELS_EN;
  if (Object.prototype.hasOwnProperty.call(map, upperKey)) {
    return map[upperKey];
  }

  // Never leak unmapped raw UPPER_SNAKE_CASE or internal lower_snake_case tokens into UI
  if (RAW_UPPER_SNAKE_PATTERN.test(clean) || RAW_LOWER_SNAKE_PATTERN.test(clean)) {
    return null;
  }

  return clean;
}

export function buildSavedItemDisplayChips(input: {
  entityType: string;
  title?: string | null;
  typeLabel?: string | null;
  country?: string | null;
  subtitle?: string | null;
  isAr: boolean;
}): { chips: SavedItemDisplayChip[]; note: string } {
  const { entityType, title, typeLabel, country, subtitle, isAr } = input;
  const normalizedType = entityType.toUpperCase();
  const skipLower = new Set(
    [title, typeLabel]
      .map((v) => String(v || '').trim().toLowerCase())
      .filter(Boolean),
  );

  const seen = new Set<string>();
  const chips: SavedItemDisplayChip[] = [];
  const longParts: string[] = [];

  const pushChip = (raw?: string | null, isCert = false) => {
    const localized = localizeSavedMetaToken(raw, isAr);
    if (!localized) return;
    const key = localized.toLowerCase();
    if (seen.has(key) || skipLower.has(key)) return;
    seen.add(key);
    chips.push({ text: localized, isCert });
  };

  if (normalizedType === 'COURSE') {
    const certLabel = isAr ? 'شهادة مجانية' : 'Free Certificate';
    const subParts = String(subtitle || '')
      .split('·')
      .map((p) => p.trim())
      .filter(Boolean);
    subParts.slice(0, 2).forEach((part) => pushChip(part));

    const metaLocalized = localizeSavedMetaToken(country, isAr);
    if (
      metaLocalized &&
      /^(العربية|الإنجليزية|الفرنسية|الألمانية|الإسبانية|english|arabic|french|german|شهادة|free certificate)/iu.test(
        metaLocalized,
      )
    ) {
      pushChip(metaLocalized, /شهادة|certificate/iu.test(metaLocalized));
    }
    pushChip(certLabel, true);
    return { chips: chips.slice(0, 3), note: '' };
  }

  const pushCandidate = (raw?: string | null) => {
    const localized = localizeSavedMetaToken(raw, isAr);
    if (!localized) return;
    const key = localized.toLowerCase();
    if (seen.has(key) || skipLower.has(key)) return;
    if (localized.length <= 36) {
      seen.add(key);
      chips.push({ text: localized });
    } else {
      longParts.push(localized);
    }
  };

  if (country) {
    if (country.includes('·')) {
      country.split('·').forEach((part) => pushCandidate(part));
    } else {
      pushCandidate(country);
    }
  }
  if (subtitle) {
    if (subtitle.includes('·')) {
      subtitle.split('·').forEach((part) => pushCandidate(part));
    } else {
      pushCandidate(subtitle);
    }
  }

  return {
    chips: chips.slice(0, 3),
    note: longParts.join(' · '),
  };
}
