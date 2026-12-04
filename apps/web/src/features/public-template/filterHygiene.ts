/**
 * Shared filter option hygiene and student-demand prestige rankers
 * for all public directories (Scholarships, Courses, Universities, Majors, Exams, Careers, Articles).
 */

export function cleanFilterLabel(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/^["'«»“”\s•\-–—]+/, '')
    .replace(/["'«»“”\s.،,;؛]+$/, '')
    .replace(/\s+/g, ' ');
}

/**
 * Rejects URLs, domain names, pure numbers/years/ranges, UUIDs, internal catalog codes,
 * markdown artifacts, and long prose sentences so filter lists stay crisp and clean.
 */
export function isCleanFilterOption(raw: string | null | undefined, maxLength = 60): boolean {
  const value = cleanFilterLabel(raw);
  if (!value || value.length < 2 || value.length > maxLength) return false;
  if (/https?:\/\/|www\.|mailto:|@|\.(com|org|edu|net|gov|io|co|uk|de|fr|cn|jp|tr|sa|eg)\b/i.test(value)) {
    return false;
  }
  // Pure numbers, years, date ranges, or punctuation/symbols
  if (/^[\d\s./\-–—:+()%#،,]+$/.test(value)) return false;
  // UUIDs or internal catalog IDs
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return false;
  if (/^(INS|MJR|MAS|DOC|FEL|ITEST|course|sch|uni)-[A-Za-z0-9-]+$/i.test(value)) return false;
  // Markdown / citation artifacts or prose sentences
  if (/\*\*|__|`|\[\d+\]/.test(value)) return false;
  if (value.split(/\s+/).length > 8) return false;
  return true;
}

const MAJOR_POPULARITY_RULES: Array<{ pattern: RegExp; rank: number }> = [
  { pattern: /^(الطب البشري|الطب والجراحة|الطب العام|medicine|human medicine|general medicine)$/i, rank: 1 },
  { pattern: /^(طب الأسنان|طب وجراحة الفم والأسنان|dentistry|dental surgery)$/i, rank: 2 },
  { pattern: /^(الصيدلة|pharmacy)$/i, rank: 3 },
  { pattern: /^(التمريض|nursing)$/i, rank: 4 },
  { pattern: /^(الذكاء الاصطناعي|artificial intelligence)$/i, rank: 5 },
  { pattern: /^(علوم الحاسوب|علم الحاسوب|computer science)$/i, rank: 6 },
  { pattern: /^(هندسة البرمجيات|software engineering)$/i, rank: 7 },
  { pattern: /^(الأمن السيبراني|cybersecurity|cyber security)$/i, rank: 8 },
  { pattern: /^(علوم البيانات|علم البيانات|data science)$/i, rank: 9 },
  { pattern: /^(تقنية المعلومات|تكنولوجيا المعلومات|نظم المعلومات|information technology)$/i, rank: 10 },
  { pattern: /^(هندسة الحاسوب|هندسة الحاسب|computer engineering)$/i, rank: 11 },
  { pattern: /^(الهندسة المدنية|civil engineering)$/i, rank: 12 },
  { pattern: /^(الهندسة الكهربائية|electrical engineering)$/i, rank: 13 },
  { pattern: /^(الهندسة الميكانيكية|mechanical engineering)$/i, rank: 14 },
  { pattern: /^(العمارة|الهندسة المعمارية|architecture)$/i, rank: 15 },
  { pattern: /^(الهندسة الطبية الحيوية|الهندسة الطبية|biomedical engineering)$/i, rank: 16 },
  { pattern: /^(الهندسة الكيميائية|chemical engineering)$/i, rank: 17 },
  { pattern: /^(الهندسة الصناعية|industrial engineering)$/i, rank: 18 },
  { pattern: /^(إدارة الأعمال|business administration)$/i, rank: 19 },
  { pattern: /^(التمويل|المالية|المالية والمصرفية|finance)$/i, rank: 20 },
  { pattern: /^(المحاسبة|accounting)$/i, rank: 21 },
  { pattern: /^(الاقتصاد|economics)$/i, rank: 22 },
  { pattern: /^(القانون|الحقوق|law)$/i, rank: 23 },
  { pattern: /^(العلاقات الدولية|العلوم السياسية|international relations|political science)$/i, rank: 24 },
  { pattern: /^(الصحة العامة|العلاج الطبيعي|المختبرات الطبية|التغذية|public health)$/i, rank: 25 },
  { pattern: /^(الإدارة|التسويق|management|marketing)$/i, rank: 26 },
  { pattern: /^(الرياضيات|الفيزياء|الكيمياء|الأحياء|mathematics|physics|chemistry|biology)$/i, rank: 27 },
  { pattern: /^(علم النفس|psychology)$/i, rank: 28 },
  { pattern: /^(التربية|التعليم|education)$/i, rank: 29 },
  { pattern: /^(الإعلام|الاتصال|الصحافة|communication|media)$/i, rank: 30 },
  { pattern: /^(التصميم|التصميم الجرافيكي|design)$/i, rank: 31 },
  { pattern: /^(اللغة الإنجليزية|الترجمة|english|translation)$/i, rank: 32 },
  { pattern: /الذكاء الاصطناعي|artificial intelligence/i, rank: 40 },
  { pattern: /علوم الحاسوب|computer science|برمجيات|cybersecurity|data science/i, rank: 42 },
  { pattern: /هندسة|engineering/i, rank: 45 },
  { pattern: /الصيدلة|التمريض|الأسنان|العلاج الطبيعي/i, rank: 48 },
];

export function rankMajorPopularity(label: string, secondary?: string): number {
  const a = cleanFilterLabel(label);
  const b = cleanFilterLabel(secondary);
  for (const rule of MAJOR_POPULARITY_RULES) {
    if (rule.pattern.test(a) || (b && rule.pattern.test(b))) return rule.rank;
  }
  return 100;
}

const ACADEMIC_FIELD_POPULARITY_RULES: Array<{ pattern: RegExp; rank: number }> = [
  { pattern: /الطب البشري|الطب والجراحة|الطب العام|الطب والعلوم الطبية|medicine/i, rank: 1 },
  { pattern: /طب الأسنان|طب الفم|dentistry/i, rank: 2 },
  { pattern: /الصيدلة|pharmacy/i, rank: 3 },
  { pattern: /التمريض|nursing/i, rank: 4 },
  { pattern: /العلوم الطبية التطبيقية|الصحة والرفاه|الصحة العامة|health/i, rank: 5 },
  { pattern: /الذكاء الاصطناعي|artificial intelligence/i, rank: 6 },
  { pattern: /تكنولوجيا المعلومات|علوم الحاسوب|الحوسبة|information and communication|computer/i, rank: 7 },
  { pattern: /الهندسة والتصنيع|الهندسة|engineering/i, rank: 8 },
  { pattern: /العمارة|architecture/i, rank: 9 },
  { pattern: /الأعمال والإدارة|إدارة الأعمال|business/i, rank: 10 },
  { pattern: /الاقتصاد|التمويل|المحاسبة|economics|finance|accounting/i, rank: 11 },
  { pattern: /القانون|العلوم السياسية|law|political/i, rank: 12 },
  { pattern: /العلوم الطبيعية|الرياضيات|الفيزياء|الكيمياء|الأحياء|natural sciences/i, rank: 13 },
  { pattern: /العلوم الاجتماعية|الصحافة|الإعلام|علم النفس|social sciences/i, rank: 14 },
  { pattern: /التربية والتعليم|التربية|education/i, rank: 15 },
  { pattern: /الفنون والعلوم الإنسانية|اللغات|التصميم|arts and humanities/i, rank: 16 },
  { pattern: /الزراعة|البيطرة|agriculture/i, rank: 17 },
  { pattern: /الخدمات|السياحة|الضيافة|services/i, rank: 18 },
];

export function rankAcademicFieldPopularity(label: string, secondary?: string): number {
  const combined = `${label || ''} ${secondary || ''}`.trim();
  for (const rule of ACADEMIC_FIELD_POPULARITY_RULES) {
    if (rule.pattern.test(combined)) return rule.rank;
  }
  return 50;
}

const COURSE_PLATFORM_PRESTIGE_RULES: Array<{ pattern: RegExp; rank: number }> = [
  { pattern: /^harvard/i, rank: 1 },
  { pattern: /^microsoft learn/i, rank: 2 },
  { pattern: /^google cloud/i, rank: 3 },
  { pattern: /^stanford/i, rank: 4 },
  { pattern: /^ibm skillsbuild/i, rank: 5 },
  { pattern: /^aws skill builder/i, rank: 6 },
  { pattern: /^johns hopkins/i, rank: 7 },
  { pattern: /^yale/i, rank: 8 },
  { pattern: /^cisco networking/i, rank: 9 },
  { pattern: /^who academy/i, rank: 10 },
  { pattern: /^google skillshop/i, rank: 11 },
  { pattern: /^ibm cognitive/i, rank: 12 },
  { pattern: /^oracle university/i, rank: 13 },
  { pattern: /^linux foundation/i, rank: 14 },
  { pattern: /^unicef/i, rank: 15 },
  { pattern: /^world bank/i, rank: 16 },
  { pattern: /^unesco/i, rank: 17 },
  { pattern: /^freecodecamp/i, rank: 18 },
  { pattern: /^linkedin learning/i, rank: 19 },
  { pattern: /^openlearn/i, rank: 20 },
  { pattern: /^futurelearn/i, rank: 21 },
  { pattern: /^penn medicine/i, rank: 22 },
  { pattern: /^university of chicago/i, rank: 23 },
  { pattern: /^university of michigan/i, rank: 24 },
  { pattern: /^ucla health/i, rank: 25 },
  { pattern: /^boston university/i, rank: 26 },
  { pattern: /^dartmouth/i, rank: 27 },
  { pattern: /^edraak/i, rank: 28 },
  { pattern: /^maharatech/i, rank: 29 },
  { pattern: /^sap learning/i, rank: 30 },
  { pattern: /^salesforce trailhead/i, rank: 31 },
  { pattern: /^hubspot academy/i, rank: 32 },
  { pattern: /^atlassian university/i, rank: 33 },
  { pattern: /^elsevier/i, rank: 34 },
  { pattern: /^medscape/i, rank: 35 },
  { pattern: /^eu academy/i, rank: 36 },
  { pattern: /^fao elearning/i, rank: 37 },
  { pattern: /^wto e-learning/i, rank: 38 },
  { pattern: /^iaea e-learning/i, rank: 39 },
  { pattern: /^saylor academy/i, rank: 40 },
  { pattern: /^simplilearn/i, rank: 41 },
  { pattern: /^forage/i, rank: 42 },
  { pattern: /^codesignal/i, rank: 43 },
  { pattern: /^uipath academy/i, rank: 44 },
  { pattern: /^openhpi/i, rank: 45 },
  { pattern: /^fun mooc/i, rank: 46 },
  { pattern: /^polimi/i, rank: 47 },
  { pattern: /^stepik/i, rank: 48 },
  { pattern: /^k-mooc/i, rank: 49 },
  { pattern: /^cursa/i, rank: 60 },
];

export function rankCoursePlatformPrestige(platform: string): number {
  const norm = cleanFilterLabel(platform);
  for (const rule of COURSE_PLATFORM_PRESTIGE_RULES) {
    if (rule.pattern.test(norm)) return rule.rank;
  }
  if (/university|institute|college|medicine|health|academy/i.test(norm)) return 80;
  return 100;
}

export const EXAM_FAME_PRIORITY: Record<string, number> = {
  ielts: 1,
  'toefl-ibt': 2,
  'duolingo-english-test': 3,
  sat: 4,
  gre: 5,
  gmat: 6,
  act: 7,
  'pte-academic': 8,
  'cambridge-english-qualifications': 9,
  'toefl-itp': 10,
  oet: 11,
  mcat: 12,
  lsat: 13,
  ucat: 14,
  gamsat: 15,
  hsk: 16,
  testdaf: 17,
  'goethe-zertifikat': 18,
  'delf-dalf': 19,
  jlpt: 20,
  topik: 21,
  'tr-yos': 22,
  tomer: 23,
  'gat-qudurat': 24,
  'saat-tahsili': 25,
  step: 26,
  celpip: 27,
  cael: 28,
  'pte-core': 29,
  'toefl-essentials': 30,
  'gre-subject-tests': 31,
  tcf: 32,
  dsh: 33,
  dele: 34,
  cils: 35,
  torfl: 36,
  'ib-diploma': 37,
  'ap-exams': 38,
  'gce-a-levels': 39,
  igcse: 40,
  abitur: 41,
  baccalaureat: 42,
  gaokao: 43,
  'jee-advanced': 44,
  'jee-main': 45,
  'neet-ug': 46,
  'csat-south-korea': 47,
  eju: 48,
  'enem-brazil': 49,
};

export function rankExamFame(slugOrId?: string, title?: string): number {
  const key = (slugOrId || '').trim().toLowerCase();
  if (key && EXAM_FAME_PRIORITY[key] !== undefined) return EXAM_FAME_PRIORITY[key];
  const lower = (title || '').trim().toLowerCase();
  if (lower.startsWith('ielts')) return 1;
  if (lower.startsWith('toefl ibt')) return 2;
  if (lower.includes('duolingo')) return 3;
  if (lower === 'sat' || lower.startsWith('sat ')) return 4;
  if (lower === 'gre' || lower.startsWith('gre ')) return 5;
  if (lower === 'gmat' || lower.startsWith('gmat ')) return 6;
  if (lower === 'act' || lower.startsWith('act ')) return 7;
  if (lower.includes('pte academic') || lower === 'pte') return 8;
  if (lower.includes('cambridge')) return 9;
  if (lower.includes('toefl itp')) return 10;
  if (lower === 'oet' || lower.startsWith('oet ')) return 11;
  if (lower.includes('mcat')) return 12;
  if (lower.includes('lsat')) return 13;
  if (lower.includes('ucat')) return 14;
  if (lower.includes('gamsat')) return 15;
  if (lower === 'hsk' || lower.startsWith('hsk ')) return 16;
  if (lower.includes('testdaf')) return 17;
  if (lower.includes('goethe')) return 18;
  if (lower.includes('delf') || lower.includes('dalf')) return 19;
  if (lower.includes('jlpt')) return 20;
  if (lower.includes('topik')) return 21;
  if (lower.includes('yös') || lower.includes('yos')) return 22;
  if (lower.includes('tömer') || lower.includes('tomer')) return 23;
  return 1000;
}

const EMPLOYMENT_TYPE_AR_MAP: Record<string, string> = {
  FULL_TIME: 'دوام كامل',
  PART_TIME: 'دوام جزئي',
  INTERNSHIP: 'تدريب مهني',
  CONTRACT: 'عقد مؤقت',
  FREELANCE: 'عمل حر',
  VOLUNTEER: 'تطوع',
  TEMPORARY: 'مؤقت',
  GRADUATE: 'برنامج خريجين',
};

export function localizeEmploymentTypeLabel(raw: string): string {
  const cleaned = cleanFilterLabel(raw);
  const key = cleaned.toUpperCase().replace(/[\s-]+/g, '_');
  return EMPLOYMENT_TYPE_AR_MAP[key] ?? cleaned;
}
