import { Prisma } from '@prisma/client';
import { decodeStableCursor, encodeStableCursor } from '../api-foundation/StableCursor';

const OFFSET_CURSOR_PREFIX = 'off:';

export function decodeOffsetCursor(cursor?: string | null): { mode: 'offset'; offset: number } | { mode: 'legacy'; id: string } {
  if (!cursor) return { mode: 'offset', offset: 0 };
  const decoded = decodeStableCursor(cursor);
  if (!decoded) return { mode: 'offset', offset: 0 };
  if (decoded.startsWith(OFFSET_CURSOR_PREFIX)) {
    const parsed = Number.parseInt(decoded.slice(OFFSET_CURSOR_PREFIX.length), 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return { mode: 'offset', offset: parsed };
    }
  }
  return { mode: 'legacy', id: decoded };
}

export function encodeOffsetCursor(nextOffset: number): string {
  return encodeStableCursor(`${OFFSET_CURSOR_PREFIX}${Math.max(0, Math.floor(nextOffset))}`);
}

/**
 * Rejects URLs, domains, UUIDs, catalog IDs, pure numbers/years, markdown fragments,
 * and overly long prose sentences so filter lists stay crisp and clean.
 */
export function isCleanFacetValue(raw: string | null | undefined, maxLength = 64): boolean {
  if (typeof raw !== 'string') return false;
  const value = raw.trim();
  if (!value || value.length < 2 || value.length > maxLength) return false;
  // URLs, domains, emails
  if (/https?:\/\/|www\.|mailto:|@|\.(com|org|edu|net|gov|io|co|uk|de|fr|cn|jp|tr|sa|eg)\b/i.test(value)) {
    return false;
  }
  // Pure numbers, years, date ranges, numeric codes
  if (/^[\d\s./\-–—:+()%#،,]+$/.test(value)) return false;
  // UUIDs or internal catalog prefixes
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)) return false;
  if (/^(INS|MJR|MAS|DOC|FEL|ITEST|course|sch|uni)-[A-Za-z0-9-]+$/i.test(value)) return false;
  // Markdown artifacts or multi-clause prose
  if (/\*\*|__|`|\[\d+\]/.test(value)) return false;
  if (value.split(/\s+/).length > 8) return false;
  return true;
}

export function cleanFacetText(raw: string | null | undefined): string {
  if (typeof raw !== 'string') return '';
  return raw
    .trim()
    .replace(/^["'«»“”\s•\-–—]+/, '')
    .replace(/["'«»“”\s.،,;؛]+$/, '')
    .replace(/\s+/g, ' ');
}

// ============================================================================
// 1. COURSE PLATFORMS PRESTIGE RANKING (Global Universities & Tech Giants First)
// ============================================================================
const COURSE_PLATFORM_PATTERNS: Array<{ pattern: RegExp; sqlLike: string; rank: number; tier: 1 | 2 }> = [
  { pattern: /^harvard/i, sqlLike: 'harvard%', rank: 1, tier: 1 },
  { pattern: /^microsoft learn/i, sqlLike: 'microsoft learn%', rank: 2, tier: 1 },
  { pattern: /^google cloud/i, sqlLike: 'google cloud%', rank: 3, tier: 1 },
  { pattern: /^stanford/i, sqlLike: 'stanford%', rank: 4, tier: 1 },
  { pattern: /^ibm skillsbuild/i, sqlLike: 'ibm skillsbuild%', rank: 5, tier: 1 },
  { pattern: /^aws skill builder/i, sqlLike: 'aws skill builder%', rank: 6, tier: 1 },
  { pattern: /^johns hopkins/i, sqlLike: 'johns hopkins%', rank: 7, tier: 1 },
  { pattern: /^yale/i, sqlLike: 'yale%', rank: 8, tier: 1 },
  { pattern: /^cisco networking/i, sqlLike: 'cisco networking%', rank: 9, tier: 1 },
  { pattern: /^who academy/i, sqlLike: 'who academy%', rank: 10, tier: 1 },
  { pattern: /^google skillshop/i, sqlLike: 'google skillshop%', rank: 11, tier: 1 },
  { pattern: /^ibm cognitive/i, sqlLike: 'ibm cognitive%', rank: 12, tier: 1 },
  { pattern: /^oracle university/i, sqlLike: 'oracle university%', rank: 13, tier: 1 },
  { pattern: /^linux foundation/i, sqlLike: 'linux foundation%', rank: 14, tier: 1 },
  { pattern: /^unicef/i, sqlLike: 'unicef%', rank: 15, tier: 1 },
  { pattern: /^world bank/i, sqlLike: 'world bank%', rank: 16, tier: 1 },
  { pattern: /^unesco/i, sqlLike: 'unesco%', rank: 17, tier: 1 },
  { pattern: /^freecodecamp/i, sqlLike: 'freecodecamp%', rank: 18, tier: 1 },
  { pattern: /^linkedin learning/i, sqlLike: 'linkedin learning%', rank: 19, tier: 1 },
  { pattern: /^openlearn/i, sqlLike: 'openlearn%', rank: 20, tier: 1 },
  { pattern: /^futurelearn/i, sqlLike: 'futurelearn%', rank: 21, tier: 1 },
  { pattern: /^penn medicine/i, sqlLike: 'penn medicine%', rank: 22, tier: 1 },
  { pattern: /^university of chicago/i, sqlLike: 'university of chicago%', rank: 23, tier: 1 },
  { pattern: /^university of michigan/i, sqlLike: 'university of michigan%', rank: 24, tier: 1 },
  { pattern: /^ucla health/i, sqlLike: 'ucla health%', rank: 25, tier: 1 },
  { pattern: /^boston university/i, sqlLike: 'boston university%', rank: 26, tier: 1 },
  { pattern: /^dartmouth/i, sqlLike: 'dartmouth%', rank: 27, tier: 1 },
  { pattern: /^edraak/i, sqlLike: 'edraak%', rank: 28, tier: 2 },
  { pattern: /^maharatech/i, sqlLike: 'maharatech%', rank: 29, tier: 2 },
  { pattern: /^sap learning/i, sqlLike: 'sap learning%', rank: 30, tier: 2 },
  { pattern: /^salesforce trailhead/i, sqlLike: 'salesforce trailhead%', rank: 31, tier: 2 },
  { pattern: /^hubspot academy/i, sqlLike: 'hubspot academy%', rank: 32, tier: 2 },
  { pattern: /^atlassian university/i, sqlLike: 'atlassian university%', rank: 33, tier: 2 },
  { pattern: /^elsevier/i, sqlLike: 'elsevier%', rank: 34, tier: 2 },
  { pattern: /^medscape/i, sqlLike: 'medscape%', rank: 35, tier: 2 },
  { pattern: /^eu academy/i, sqlLike: 'eu academy%', rank: 36, tier: 2 },
  { pattern: /^fao elearning/i, sqlLike: 'fao elearning%', rank: 37, tier: 2 },
  { pattern: /^wto e-learning/i, sqlLike: 'wto e-learning%', rank: 38, tier: 2 },
  { pattern: /^iaea e-learning/i, sqlLike: 'iaea e-learning%', rank: 39, tier: 2 },
  { pattern: /^saylor academy/i, sqlLike: 'saylor academy%', rank: 40, tier: 2 },
  { pattern: /^simplilearn/i, sqlLike: 'simplilearn%', rank: 41, tier: 2 },
  { pattern: /^forage/i, sqlLike: 'forage%', rank: 42, tier: 2 },
  { pattern: /^codesignal/i, sqlLike: 'codesignal%', rank: 43, tier: 2 },
  { pattern: /^uipath academy/i, sqlLike: 'uipath academy%', rank: 44, tier: 2 },
  { pattern: /^openhpi/i, sqlLike: 'openhpi%', rank: 45, tier: 2 },
  { pattern: /^fun mooc/i, sqlLike: 'fun mooc%', rank: 46, tier: 2 },
  { pattern: /^polimi/i, sqlLike: 'polimi%', rank: 47, tier: 2 },
  { pattern: /^stepik/i, sqlLike: 'stepik%', rank: 48, tier: 2 },
  { pattern: /^k-mooc/i, sqlLike: 'k-mooc%', rank: 49, tier: 2 },
  { pattern: /^cursa/i, sqlLike: 'cursa%', rank: 60, tier: 2 },
];

export function coursePlatformPrestigeRank(platform: string): number {
  const norm = platform.trim();
  for (const item of COURSE_PLATFORM_PATTERNS) {
    if (item.pattern.test(norm)) return item.rank;
  }
  // Any other university or academy gets slightly higher priority than generic sites
  if (/university|institute|college|medicine|health|academy/i.test(norm)) return 80;
  return 100;
}

export function coursePlatformRankSql(platExpr: Prisma.Sql): Prisma.Sql {
  const whens = COURSE_PLATFORM_PATTERNS.map(
    (item) => Prisma.sql`WHEN lower(${platExpr}) LIKE ${item.sqlLike} THEN ${item.rank}`,
  );
  return Prisma.sql`CASE ${Prisma.join(whens, ' ')} WHEN lower(${platExpr}) ~ '(university|institute|medicine|academy)' THEN 80 ELSE 100 END`;
}

export function coursePlatformTierSql(platExpr: Prisma.Sql): Prisma.Sql {
  const tier1Likes = COURSE_PLATFORM_PATTERNS.filter((p) => p.tier === 1).map(
    (p) => Prisma.sql`lower(${platExpr}) LIKE ${p.sqlLike}`,
  );
  const tier2Likes = COURSE_PLATFORM_PATTERNS.filter((p) => p.tier === 2).map(
    (p) => Prisma.sql`lower(${platExpr}) LIKE ${p.sqlLike}`,
  );
  return Prisma.sql`CASE WHEN ${Prisma.join(tier1Likes, ' OR ')} THEN 1 WHEN ${Prisma.join(tier2Likes, ' OR ')} THEN 2 ELSE 3 END`;
}

// ============================================================================
// 2. ACADEMIC FIELDS & MAJORS PRESTIGE RANKING (Student Demand Priority)
// ============================================================================
const ACADEMIC_FIELD_PRESTIGE_RULES: Array<{ pattern: RegExp; rank: number }> = [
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

export function academicFieldPrestigeRank(labelAr: string, labelEn?: string): number {
  const combined = `${labelAr || ''} ${labelEn || ''}`.trim();
  for (const rule of ACADEMIC_FIELD_PRESTIGE_RULES) {
    if (rule.pattern.test(combined)) return rule.rank;
  }
  return 50;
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

export function majorPrestigeRank(labelAr: string, labelEn?: string): number {
  const ar = (labelAr || '').trim();
  const en = (labelEn || '').trim();
  for (const rule of MAJOR_POPULARITY_RULES) {
    if (rule.pattern.test(ar) || (en && rule.pattern.test(en))) return rule.rank;
  }
  return 100;
}

// ============================================================================
// 3. UNIVERSITIES GLOBAL FAME & WORLD RANKING ORDER
// ============================================================================
const TOP_UNIVERSITIES_ORDERED: string[] = [
  'Massachusetts Institute of Technology',
  'University of Oxford',
  'University of Cambridge',
  'Harvard University',
  'Stanford University',
  'Imperial College London',
  'ETH Zurich',
  'National University of Singapore',
  'University College London',
  'California Institute of Technology',
  'University of Pennsylvania',
  'University of California, Berkeley',
  'University of Melbourne',
  'Peking University',
  'Tsinghua University',
  'Nanyang Technological University',
  'Cornell University',
  'University of Chicago',
  'Princeton University',
  'Yale University',
  'Columbia University in the City of New York',
  'Columbia University',
  'University of Toronto',
  'Johns Hopkins University',
  'University of Edinburgh',
  'EPFL',
  'Technical University of Munich',
  'University of Tokyo',
  'The University of Tokyo',
  'University of Hong Kong',
  'The University of Hong Kong',
  'University of Sydney',
  'The University of Sydney',
  'University of Michigan',
  'McGill University',
  'University of Manchester',
  'The University of Manchester',
  'Australian National University',
  'University of British Columbia',
  'Delft University of Technology',
  'Seoul National University',
  'Kyoto University',
  'Fudan University',
  'Shanghai Jiao Tong University',
  'Zhejiang University',
  'New York University',
  'University of California, Los Angeles',
  'Duke University',
  'Northwestern University',
  'King\'s College London',
  'London School of Economics and Political Science',
  'University of Queensland',
  'UNSW Sydney',
  'Monash University',
  'Sorbonne University',
  'KAIST',
  'KU Leuven',
  'University of Amsterdam',
  'Heidelberg University',
  'Ludwig Maximilian University of Munich',
  'RWTH Aachen University',
  'Humboldt University of Berlin',
  'Karolinska Institutet',
  'KTH Royal Institute of Technology',
  'University of Copenhagen',
  'Politecnico di Milano',
  'University of Bologna',
  'King Abdullah University of Science and Technology',
  'King Fahd University of Petroleum and Minerals',
  'King Saud University',
  'King Abdulaziz University',
  'Qatar University',
  'Khalifa University',
  'United Arab Emirates University',
  'American University of Beirut',
  'Cairo University',
  'University of Jordan',
];

export function universityGlobalFameRankSql(canonicalNameExpr: Prisma.Sql): Prisma.Sql {
  const whens = TOP_UNIVERSITIES_ORDERED.map(
    (name, idx) => Prisma.sql`WHEN lower(${canonicalNameExpr}) = ${name.toLowerCase()} THEN ${idx + 1}`,
  );
  return Prisma.sql`CASE ${Prisma.join(whens, ' ')} ELSE 1000 END`;
}

// ============================================================================
// 4. INTERNATIONAL EXAMS GLOBAL FAME ORDER (IELTS -> TOEFL -> Duolingo -> SAT...)
// ============================================================================
export const INTERNATIONAL_TEST_FAME_SLUGS: string[] = [
  'ielts',
  'toefl-ibt',
  'duolingo-english-test',
  'sat',
  'gre',
  'gmat',
  'act',
  'pte-academic',
  'cambridge-english-qualifications',
  'toefl-itp',
  'oet',
  'mcat',
  'lsat',
  'ucat',
  'gamsat',
  'hsk',
  'testdaf',
  'goethe-zertifikat',
  'delf-dalf',
  'jlpt',
  'topik',
  'tr-yos',
  'tomer',
  'gat-qudurat',
  'saat-tahsili',
  'step',
  'celpip',
  'cael',
  'pte-core',
  'toefl-essentials',
  'gre-subject-tests',
  'tcf',
  'dsh',
  'dele',
  'cils',
  'torfl',
  'ib-diploma',
  'ap-exams',
  'gce-a-levels',
  'igcse',
  'abitur',
  'baccalaureat',
  'gaokao',
  'jee-advanced',
  'jee-main',
  'neet-ug',
  'csat-south-korea',
  'eju',
  'enem-brazil',
];

export function internationalTestFameRankSql(slugExpr: Prisma.Sql): Prisma.Sql {
  const whens = INTERNATIONAL_TEST_FAME_SLUGS.map(
    (slug, idx) => Prisma.sql`WHEN lower(${slugExpr}) = ${slug} THEN ${idx + 1}`,
  );
  return Prisma.sql`CASE ${Prisma.join(whens, ' ')} ELSE 1000 END`;
}
