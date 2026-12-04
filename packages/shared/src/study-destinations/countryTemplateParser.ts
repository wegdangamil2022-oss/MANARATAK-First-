export interface ParsedDegreeTrackRow {
  track: string;
  duration: string;
  language: string;
  tuition: string;
}

export interface ParsedTuitionFieldRow {
  field: string;
  cost: string;
  note?: string;
}

export interface ParsedLivingBudgetRow {
  item: string;
  monthlyCost: string;
}

export interface ParsedStudentCityItem {
  nameAr: string;
  regionAr?: string;
  summaryAr: string;
}

export interface ParsedApplicationStep {
  stepNumber: number;
  titleAr: string;
  detailAr: string;
}

export interface ParsedFaqItem {
  questionAr: string;
  answerAr: string;
}

export interface ParsedOfficialSourceGroup {
  categoryAr: string;
  links: Array<{ labelAr: string; url: string }>;
}

export interface ParsedStudyDestinationGuideSections {
  templateVersion?: string;
  countryIdentity?: {
    officialNameAr?: string;
    officialNameEn?: string;
    capitalAr?: string;
    locationAr?: string;
    currencyLabelAr?: string;
    officialLanguageAr?: string;
    studyLanguageLabelAr?: string;
    lastReviewedLabelAr?: string;
  };
  degreeTracks?: {
    introAr?: string;
    rows: ParsedDegreeTrackRow[];
    notableFieldsAr?: string;
    extraNotesAr?: string;
  };
  admissionDetails?: {
    introAr?: string;
    documentsAr: string[];
    deadlinesNoteAr?: string;
    extraNotesAr?: string;
  };
  tuitionByField?: {
    introAr?: string;
    currencyHeaderAr?: string;
    rows: ParsedTuitionFieldRow[];
    footerNoteAr?: string;
  };
  livingBudget?: {
    introAr?: string;
    rows: ParsedLivingBudgetRow[];
    footerNoteAr?: string;
  };
  visaDetails?: {
    summaryAr?: string;
    requirementsAr?: string[];
    extraNotesAr?: string;
  };
  studentCities?: ParsedStudentCityItem[];
  studentLifeAndWork?: {
    lifeSummaryAr?: string;
    workRulesAr?: string;
    extraNotesAr?: string;
  };
  recognitionAndPostGrad?: {
    recognitionAr?: string;
    postGradWorkAr?: string;
    extraNotesAr?: string;
  };
  applicationRoadmap?: {
    steps: ParsedApplicationStep[];
    timelineNoteAr?: string;
  };
  faqItems?: ParsedFaqItem[];
  officialSourceGroups?: ParsedOfficialSourceGroup[];
  lastReviewedNoteAr?: string;
}

export interface ParsedCountryTemplate {
  iso2?: string;
  countryNameAr?: string;
  countryNameEn?: string;
  reviewedAt?: string;
  overviewAr: string;
  studySystemSummaryAr: string;
  admissionHighlightsAr: string[];
  visaSummaryAr: string;
  visaRequirementsAr: string[];
  visaOfficialUrl: string | null;
  costHighlightsAr: Array<{ label: string; value: string }>;
  studentLifeHighlightsAr: string[];
  officialLinks: Array<{
    labelAr: string;
    labelEn?: string;
    url: string;
    category:
      | 'GOVERNMENT_STUDY'
      | 'IMMIGRATION_VISA'
      | 'EDUCATION_AUTHORITY'
      | 'SCHOLARSHIP_PORTAL'
      | 'COST_OF_LIVING'
      | 'STUDENT_SUPPORT'
      | 'OTHER';
    noteAr?: string;
  }>;
  evidenceSources: Array<{
    label: string;
    url: string;
    sourceType:
      | 'GOVERNMENT'
      | 'OFFICIAL_EDUCATION_AUTHORITY'
      | 'OFFICIAL_IMMIGRATION'
      | 'OFFICIAL_STATISTICS'
      | 'OTHER_OFFICIAL';
  }>;
  guideSections: ParsedStudyDestinationGuideSections;
}

function cleanInlineMarkdown(value: string): string {
  return value
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanParagraphKeepBreaks(value: string): string {
  return value
    .split(/\n{2,}/)
    .map((block) =>
      block
        .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '$1')
        .replace(/\*\*([^*]+)\*\*/g, '$1')
        .replace(/\*([^*]+)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/\s*\n\s*/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean)
    .join('\n\n');
}

function sanitizeHttpsUrl(rawUrl: string): string | null {
  try {
    const cleaned = rawUrl.trim().replace(/[).,؛،]+$/, '');
    const parsed = new URL(cleaned);
    if (parsed.protocol !== 'https:' || parsed.username || parsed.password) return null;
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

function extractMarkdownLinks(text: string): Array<{ labelAr: string; url: string }> {
  const results: Array<{ labelAr: string; url: string }> = [];
  const seen = new Set<string>();
  const regex = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const url = sanitizeHttpsUrl(match[2]);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    results.push({ labelAr: cleanInlineMarkdown(match[1]) || url, url });
  }
  return results;
}

function parseFirstMarkdownTable(sectionBody: string): {
  headers: string[];
  rows: string[][];
  beforeTable: string;
  afterTable: string;
} {
  const lines = sectionBody.split(/\r?\n/);
  let start = -1;
  let end = -1;
  for (let i = 0; i < lines.length - 1; i += 1) {
    if (
      lines[i].trim().startsWith('|') &&
      /^\|\s*[-:]+(?:\s*\|\s*[-:]+)+\s*\|?$/.test(lines[i + 1].trim())
    ) {
      start = i;
      end = i + 2;
      while (end < lines.length && lines[end].trim().startsWith('|')) {
        end += 1;
      }
      break;
    }
  }
  if (start === -1) {
    return { headers: [], rows: [], beforeTable: sectionBody.trim(), afterTable: '' };
  }
  const splitRow = (line: string) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((cell) => cleanInlineMarkdown(cell));

  const headers = splitRow(lines[start]);
  const rows = lines
    .slice(start + 2, end)
    .map(splitRow)
    .filter((cells) => cells.some((c) => c.length > 0));

  return {
    headers,
    rows,
    beforeTable: lines.slice(0, start).join('\n').trim(),
    afterTable: lines.slice(end).join('\n').trim(),
  };
}

function parseNumberedList(text: string): Array<{ num: number; raw: string }> {
  const items: Array<{ num: number; raw: string }> = [];
  const regex = /(?:^|\n)\s*(\d+)\.\s+([\s\S]*?)(?=(?:\n\s*\d+\.\s+)|(?:\n###\s)|(?:\n\*\*[^*]+\*\*\s*$)|\s*$)/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const num = Number(match[1]);
    const raw = match[2].trim();
    if (raw) items.push({ num, raw });
  }
  return items;
}

function parseYamlFrontmatter(markdown: string): {
  meta: Record<string, string>;
  body: string;
} {
  const match = markdown.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!match) return { meta: {}, body: markdown };
  const meta: Record<string, string> = {};
  for (const line of match[1].split(/\r?\n/)) {
    const kv = line.match(/^([a-zA-Z0-9_]+)\s*:\s*"?(.+?)"?\s*$/);
    if (kv) meta[kv[1]] = kv[2].replace(/^"|"$/g, '').trim();
  }
  return { meta, body: match[2] };
}

function inferLinkCategory(
  categoryLabel: string,
  url: string,
): ParsedCountryTemplate['officialLinks'][number]['category'] {
  const hay = `${categoryLabel} ${url}`.toLowerCase();
  if (/تأشير|إقامة|هجرة|visa|immig|migri|mfa|nia\.gov|imi\.gov|consular|embassy/.test(hay))
    return 'IMMIGRATION_VISA';
  if (/منح|scholar|csc|cgs|funding|biasiswa|mtcp/.test(hay)) return 'SCHOLARSHIP_PORTAL';
  if (/رسوم|تكاليف|معيش|ميزان|fee|cost|living|tuition/.test(hay)) return 'COST_OF_LIVING';
  if (/اعتراف|معادل|اعتماد|chsi|mqa|oph|recognition|moe/.test(hay)) return 'EDUCATION_AUTHORITY';
  if (/قبول|برامج|دراسة|studyin|education|admiss/.test(hay)) return 'GOVERNMENT_STUDY';
  return 'OTHER';
}

function inferEvidenceSourceType(
  category: ParsedCountryTemplate['officialLinks'][number]['category'],
  url: string,
): ParsedCountryTemplate['evidenceSources'][number]['sourceType'] {
  const host = (() => {
    try {
      return new URL(url).hostname.toLowerCase();
    } catch {
      return '';
    }
  })();
  if (category === 'IMMIGRATION_VISA') return 'OFFICIAL_IMMIGRATION';
  if (category === 'EDUCATION_AUTHORITY') return 'OFFICIAL_EDUCATION_AUTHORITY';
  if (/\.gov(?:\.[a-z]{2})?$|\.gouv\.|\.go\.[a-z]{2}$/.test(host)) return 'GOVERNMENT';
  return 'OTHER_OFFICIAL';
}

function normalizeIsoDateFromArabicOrIso(value?: string): string | undefined {
  if (!value) return undefined;
  const isoMatch = value.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch) return isoMatch[1];
  const months: Record<string, string> = {
    يناير: '01',
    فبراير: '02',
    مارس: '03',
    أبريل: '04',
    ابريل: '04',
    مايو: '05',
    يونيو: '06',
    يوليو: '07',
    أغسطس: '08',
    اغسطس: '08',
    سبتمبر: '09',
    أكتوبر: '10',
    اكتوبر: '10',
    نوفمبر: '11',
    ديسمبر: '12',
  };
  const arMatch = value.match(/(\d{1,2})\s+([\u0600-\u06FF]+)\s+(20\d{2})/);
  if (arMatch && months[arMatch[2]]) {
    return `${arMatch[3]}-${months[arMatch[2]]}-${arMatch[1].padStart(2, '0')}`;
  }
  return undefined;
}

export function parseCountryTemplateMarkdown(rawMarkdown: string): ParsedCountryTemplate {
  const normalizedInput = rawMarkdown.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const { meta, body } = parseYamlFrontmatter(normalizedInput);

  // Split into header (before first ##) and H2 sections
  const sectionRegex = /^##\s+(.+)$/gm;
  const matches = [...body.matchAll(sectionRegex)];
  const headerBlock = matches.length ? body.slice(0, matches[0].index).trim() : body.trim();

  const sectionsByNumber = new Map<number, { heading: string; content: string }>();
  let overviewSection = '';

  for (let i = 0; i < matches.length; i += 1) {
    const heading = matches[i][1].trim();
    const start = (matches[i].index ?? 0) + matches[i][0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? body.length) : body.length;
    const content = body.slice(start, end).trim();
    const numMatch = heading.match(/^(\d+)\.\s*/);
    if (numMatch) {
      sectionsByNumber.set(Number(numMatch[1]), { heading, content });
    } else if (/نبذة|عن\s+الدولة|لماذا/.test(heading) && !overviewSection) {
      overviewSection = content;
    }
  }

  // Parse country identity from header block + frontmatter
  const identity: NonNullable<ParsedStudyDestinationGuideSections['countryIdentity']> = {};
  let iso2 = meta.iso2?.trim().toUpperCase();
  const destIdMatch = headerBlock.match(/MANARATAK-DEST-\d+-([A-Z]{2})/);
  if (!iso2 && destIdMatch) iso2 = destIdMatch[1];

  const h1Match = headerBlock.match(/^#\s+(.+)$/m);
  let countryNameAr = meta.country?.trim();
  if (!countryNameAr && h1Match) {
    const cleanedH1 = cleanInlineMarkdown(h1Match[1]);
    const inMatch = cleanedH1.match(/الدراسة\s+في\s+(.+)$/);
    if (inMatch) countryNameAr = inMatch[1].trim();
  }

  const officialExplicit = headerBlock.match(/\*\*الاسم الرسمي:\*\*\s*([^\n]+)/);
  if (officialExplicit) {
    const parts = cleanInlineMarkdown(officialExplicit[1]).split(/\s*[—–-]\s*/);
    identity.officialNameAr = parts[0]?.trim() || undefined;
    if (parts[1]) identity.officialNameEn = parts.slice(1).join(' - ').trim();
  } else {
    const boldDashLine = headerBlock.match(/^\*\*([^*\n]+?)\s*[—–]\s*([^*\n]+?)\*\*$/m);
    if (boldDashLine) {
      identity.officialNameAr = boldDashLine[1].trim();
      identity.officialNameEn = boldDashLine[2].trim();
    }
  }

  const extractInlineField = (patterns: RegExp[]): string | undefined => {
    for (const pattern of patterns) {
      const m = headerBlock.match(pattern);
      if (m?.[1]) return cleanInlineMarkdown(m[1]).replace(/\s*\|\s*$/, '').trim();
    }
    return undefined;
  };

  identity.capitalAr = extractInlineField([/\*\*العاصمة:\*\*\s*([^|\n]+)/]);
  identity.locationAr = extractInlineField([
    /\*\*الموقع:\*\*\s*([^|\n]+)/,
    /\*\*المنطقة:\*\*\s*([^|\n]+)/,
    /\*\*الإقليم:\*\*\s*([^|\n]+)/,
  ]);
  identity.currencyLabelAr = extractInlineField([/\*\*العملة:\*\*\s*([^|\n]+)/]);
  identity.officialLanguageAr = extractInlineField([
    /\*\*اللغة الرسمية:\*\*\s*([^|\n]+)/,
    /\*\*اللغتان الرسميتان:\*\*\s*([^|\n]+)/,
    /\*\*اللغات الرسمية:\*\*\s*([^|\n]+)/,
  ]);
  identity.studyLanguageLabelAr = extractInlineField([
    /\*\*لغة الدراسة الدولية:\*\*\s*([^|\n]+)/,
    /\*\*لغات الدراسة:\*\*\s*([^|\n]+)/,
    /\*\*لغة الدراسة:\*\*\s*([^|\n]+)/,
  ]);
  identity.lastReviewedLabelAr = extractInlineField([
    /\*\*تاريخ التحقق:\*\*\s*([^|\n]+)/,
    /\*\*آخر مراجعة:\*\*\s*([^|\n]+)/,
  ]);

  const overviewAr = cleanParagraphKeepBreaks(overviewSection);

  // Section 1: Degree tracks & education system
  const sec1 = sectionsByNumber.get(1)?.content ?? '';
  const sec1Table = parseFirstMarkdownTable(sec1);
  const degreeRows: ParsedDegreeTrackRow[] = sec1Table.rows.map((cells) => ({
    track: cells[0] ?? '',
    duration: cells[1] ?? '',
    language: cells[2] ?? '',
    tuition: cells[3] ?? '',
  }));
  let notableFieldsAr: string | undefined;
  let sec1ExtraNotesAr: string | undefined;
  if (sec1Table.afterTable) {
    const afterParas = sec1Table.afterTable.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    const extraParts: string[] = [];
    for (const para of afterParas) {
      if (/^\*\*(?:أبرز المجالات|مجالات جديرة|أهم المجالات)/.test(para)) {
        notableFieldsAr = cleanInlineMarkdown(
          para.replace(/^\*\*[^*]+:\*\*\s*/, ''),
        );
      } else {
        extraParts.push(cleanParagraphKeepBreaks(para));
      }
    }
    if (extraParts.length) sec1ExtraNotesAr = extraParts.join('\n\n');
  }
  const degreeIntroAr = cleanParagraphKeepBreaks(sec1Table.beforeTable) || undefined;
  const studySystemSummaryAr = [degreeIntroAr, notableFieldsAr ? `أبرز المجالات الدراسية: ${notableFieldsAr}` : '']
    .filter(Boolean)
    .join('\n\n');

  // Section 2: Study & Admissions
  const sec2 = sectionsByNumber.get(2)?.content ?? '';
  const sec2Parts = sec2.split(/^###\s+/m);
  const sec2Main = sec2Parts[0]?.trim() ?? '';
  const sec2Subsections = sec2Parts.slice(1);
  const sec2AllText = sec2;

  const numberedDocs = parseNumberedList(sec2AllText).map((item) => cleanInlineMarkdown(item.raw));
  let deadlinesNoteAr: string | undefined;
  const sec2IntroParas: string[] = [];
  const sec2ExtraParas: string[] = [];
  const extractedAdmissionHighlights: string[] = [...numberedDocs];

  for (const para of sec2Main.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)) {
    if (/^\d+\.\s/.test(para)) continue;
    if (/^\*\*(?:مواعيد|المواعيد)/.test(para)) {
      deadlinesNoteAr = cleanParagraphKeepBreaks(para);
    } else if (!sec2IntroParas.length) {
      sec2IntroParas.push(cleanParagraphKeepBreaks(para));
    } else {
      const cleaned = cleanParagraphKeepBreaks(para);
      sec2ExtraParas.push(cleaned);
      if (!numberedDocs.length) extractedAdmissionHighlights.push(cleaned);
    }
  }

  for (const sub of sec2Subsections) {
    const lines = sub.split('\n');
    const subTitle = cleanInlineMarkdown(lines[0] ?? '');
    const subBody = lines.slice(1).join('\n').trim();
    const withoutNumbered = subBody
      .split(/\n{2,}/)
      .filter((p) => !/^\s*\d+\.\s/.test(p))
      .map((p) => p.trim())
      .filter(Boolean);
    for (const p of withoutNumbered) {
      if (/^\*\*(?:مواعيد|المواعيد)/.test(p)) {
        deadlinesNoteAr = cleanParagraphKeepBreaks(p);
      } else {
        sec2ExtraParas.push(
          subTitle && !/المستندات ومتطلبات التقديم/.test(subTitle)
            ? `${subTitle}: ${cleanParagraphKeepBreaks(p)}`
            : cleanParagraphKeepBreaks(p),
        );
      }
    }
  }

  // Section 3: Tuition by field
  const sec3 = sectionsByNumber.get(3)?.content ?? '';
  const sec3Table = parseFirstMarkdownTable(sec3);
  const tuitionRows: ParsedTuitionFieldRow[] = sec3Table.rows.map((cells) => ({
    field: cells[0] ?? '',
    cost: cells[1] ?? '',
    ...(cells[2] ? { note: cells[2] } : {}),
  }));
  const tuitionByField: ParsedStudyDestinationGuideSections['tuitionByField'] = {
    introAr: cleanParagraphKeepBreaks(sec3Table.beforeTable) || undefined,
    currencyHeaderAr: sec3Table.headers[1] || undefined,
    rows: tuitionRows,
    footerNoteAr: cleanParagraphKeepBreaks(sec3Table.afterTable) || undefined,
  };

  // Section 4: Living costs & budget
  const sec4 = sectionsByNumber.get(4)?.content ?? '';
  const sec4Table = parseFirstMarkdownTable(sec4);
  const livingRows: ParsedLivingBudgetRow[] = sec4Table.rows.map((cells) => ({
    item: cells[0] ?? '',
    monthlyCost: cells[1] ?? '',
  }));
  const livingBudget: ParsedStudyDestinationGuideSections['livingBudget'] = {
    introAr: cleanParagraphKeepBreaks(sec4Table.beforeTable) || undefined,
    rows: livingRows,
    footerNoteAr: cleanParagraphKeepBreaks(sec4Table.afterTable) || undefined,
  };
  const costHighlightsAr = livingRows.map((row) => ({
    label: row.item.slice(0, 155),
    value: row.monthlyCost.slice(0, 235),
  }));

  // Section 7: Visa & residence
  const sec7 = sectionsByNumber.get(7)?.content ?? '';
  const sec7Numbered = parseNumberedList(sec7).map((item) => cleanInlineMarkdown(item.raw));
  const sec7SubParts = sec7.split(/^###\s+/m);
  const sec7Lead = cleanParagraphKeepBreaks(sec7SubParts[0] ?? '');
  const sec7ExtraChunks: string[] = [];
  for (const sub of sec7SubParts.slice(1)) {
    const lines = sub.split('\n');
    const title = cleanInlineMarkdown(lines[0] ?? '');
    const rest = lines
      .slice(1)
      .join('\n')
      .split(/\n{2,}/)
      .filter((p) => !/^\s*\d+\.\s/.test(p))
      .map((p) => cleanParagraphKeepBreaks(p))
      .filter(Boolean)
      .join('\n\n');
    if (rest) sec7ExtraChunks.push(title ? `${title}\n${rest}` : rest);
  }
  const visaSummaryAr =
    sec7Lead ||
    sec7ExtraChunks[0] ||
    cleanParagraphKeepBreaks(sec7);
  const visaRequirementsAr = sec7Numbered.length
    ? sec7Numbered
    : visaSummaryAr
        .split(/(?<=[.!؟])\s+/)
        .map((s) => s.trim())
        .filter((s) => s.length > 12)
        .slice(0, 8);
  const visaExtraNotesAr = sec7Lead
    ? sec7ExtraChunks.join('\n\n') || undefined
    : sec7ExtraChunks.slice(1).join('\n\n') || undefined;

  // Section 8: Five student cities
  const sec8 = sectionsByNumber.get(8)?.content ?? '';
  const sec8Table = parseFirstMarkdownTable(sec8);
  const studentCities: ParsedStudentCityItem[] = [];
  if (sec8Table.rows.length > 0) {
    for (const cells of sec8Table.rows) {
      const nameParts = (cells[0] ?? '').split(/\s*[—–-]\s*/);
      const summary = cells.slice(1).filter(Boolean).join(' — ');
      if (nameParts[0]) {
        studentCities.push({
          nameAr: nameParts[0].trim(),
          ...(nameParts[1] ? { regionAr: nameParts[1].trim() } : {}),
          summaryAr: summary || nameParts[0].trim(),
        });
      }
    }
  } else {
    const numberedCities = parseNumberedList(sec8);
    if (numberedCities.length > 0) {
      for (const item of numberedCities) {
        const cityMatch = item.raw.match(/^\*\*([^*]+?)(?::)?\*\*:?\s*([\s\S]+)$/);
        if (cityMatch) {
          const label = cleanInlineMarkdown(cityMatch[1]).replace(/[:：]$/, '').trim();
          const summaryAr = cleanParagraphKeepBreaks(cityMatch[2]);
          const labelParts = label.split(/\s*[—–]\s*/);
          studentCities.push({
            nameAr: labelParts[0].trim(),
            ...(labelParts[1] ? { regionAr: labelParts.slice(1).join(' — ').trim() } : {}),
            summaryAr,
          });
        }
      }
    }
    if (!studentCities.length) {
      for (const para of sec8.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)) {
        const cityMatch = para.match(/^(?:[-*]\s*)?\*\*([^*]+?)(?::)?\*\*:?\s*([\s\S]+)$/);
        if (cityMatch) {
          const label = cleanInlineMarkdown(cityMatch[1]).replace(/[:：]$/, '').trim();
          const summaryAr = cleanParagraphKeepBreaks(cityMatch[2]);
          const labelParts = label.split(/\s*[—–]\s*/);
          studentCities.push({
            nameAr: labelParts[0].trim(),
            ...(labelParts[1] ? { regionAr: labelParts.slice(1).join(' — ').trim() } : {}),
            summaryAr,
          });
        }
      }
    }
  }

  // Section 9: Student life & work during study
  const sec9 = sectionsByNumber.get(9)?.content ?? '';
  const sec9Paras = sec9.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  let lifeSummaryAr = '';
  let workRulesAr = '';
  const lifeExtra: string[] = [];
  for (const para of sec9Paras) {
    const cleaned = cleanParagraphKeepBreaks(para);
    if (/^\*\*(?:العمل|التدريب|العمل الجزئي|الواقع العملي)/.test(para) || (!workRulesAr && /العمل والتدريب:|العمل أثناء الدراسة|ساعة أسبوعيًا/.test(cleaned))) {
      workRulesAr = workRulesAr ? `${workRulesAr}\n\n${cleaned}` : cleaned;
    } else if (!lifeSummaryAr) {
      lifeSummaryAr = cleaned;
    } else {
      lifeExtra.push(cleaned);
    }
  }
  const studentLifeHighlightsAr = [lifeSummaryAr, workRulesAr, ...lifeExtra].filter(Boolean);

  // Section 10: Degree recognition & post-graduation
  const sec10 = sectionsByNumber.get(10)?.content ?? '';
  const sec10Paras = sec10.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
  const recognitionParts: string[] = [];
  const postGradParts: string[] = [];
  for (const para of sec10Paras) {
    const cleaned = cleanParagraphKeepBreaks(para);
    if (/^\*\*(?:العمل بعد التخرج|بعد التخرج|الإقامة بعد التخرج)/.test(para)) {
      postGradParts.push(cleaned);
    } else {
      recognitionParts.push(cleaned);
    }
  }

  // Section 11: Application roadmap & deadlines
  const sec11 = sectionsByNumber.get(11)?.content ?? '';
  const sec11Table = parseFirstMarkdownTable(sec11);
  const steps: ParsedApplicationStep[] = [];
  let timelineNoteAr: string | undefined;
  if (sec11Table.rows.length > 0) {
    sec11Table.rows.forEach((cells, idx) => {
      const stepNum = Number(cells[0]) || idx + 1;
      const titleAr = cells[1] || `الخطوة ${stepNum}`;
      const detailAr = cells.slice(2).filter(Boolean).join(' — ');
      steps.push({ stepNumber: stepNum, titleAr, detailAr });
    });
    timelineNoteAr = cleanParagraphKeepBreaks(sec11Table.afterTable) || undefined;
  } else {
    const numberedSteps = parseNumberedList(sec11);
    for (const item of numberedSteps) {
      const splitMatch = item.raw.match(/^\*\*([^*]+?)(?::)?\*\*:?\s*([\s\S]*)$/);
      if (splitMatch) {
        steps.push({
          stepNumber: item.num,
          titleAr: cleanInlineMarkdown(splitMatch[1]).replace(/[:：]$/, '').trim(),
          detailAr: cleanParagraphKeepBreaks(splitMatch[2]),
        });
      } else {
        const cleaned = cleanInlineMarkdown(item.raw);
        steps.push({
          stepNumber: item.num,
          titleAr: cleaned.slice(0, 120),
          detailAr: cleaned.length > 120 ? cleaned : '',
        });
      }
    }
    const trailingParas = sec11
      .split(/\n{2,}/)
      .filter((p) => !/^\s*\d+\.\s/.test(p))
      .map((p) => cleanParagraphKeepBreaks(p))
      .filter(Boolean);
    if (trailingParas.length) timelineNoteAr = trailingParas.join('\n\n');
  }

  // Section 12: FAQ + Official sources + Last reviewed note
  const sec12 = sectionsByNumber.get(12)?.content ?? '';
  const sec12SubSplit = sec12.split(/^###\s+/m);
  const faqItems: ParsedFaqItem[] = [];
  const officialSourceGroups: ParsedOfficialSourceGroup[] = [];
  let lastReviewedNoteAr: string | undefined;

  const parseSourcesBlock = (block: string, defaultCategory: string) => {
    for (const line of block.split('\n')) {
      const trimmed = line.trim();
      if (!trimmed) continue;
      if (/^\*\*آخر مراجعة|^\*\*ضبط الجودة/.test(trimmed)) {
        lastReviewedNoteAr = cleanInlineMarkdown(trimmed);
        continue;
      }
      const links = extractMarkdownLinks(trimmed);
      if (!links.length) continue;
      const catMatch = trimmed.match(/^(?:[-*]|\d+\.)\s*\*\*([^*]+?):\*\*/);
      const categoryAr = catMatch ? cleanInlineMarkdown(catMatch[1]) : defaultCategory;
      const existing = officialSourceGroups.find((g) => g.categoryAr === categoryAr);
      if (existing) {
        for (const link of links) {
          if (!existing.links.some((l) => l.url === link.url)) existing.links.push(link);
        }
      } else {
        officialSourceGroups.push({ categoryAr, links });
      }
    }
  };

  // Parse FAQ in main part of Section 12
  const sec12Lead = sec12SubSplit[0] ?? '';
  for (const para of sec12Lead.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean)) {
    if (/^\*\*آخر مراجعة|^\*\*ضبط الجودة/.test(para)) {
      lastReviewedNoteAr = cleanInlineMarkdown(para);
      continue;
    }
    const qaMatch = para.match(/^\*\*([^*]+?[؟?])\*\*\s*([\s\S]+)$/);
    if (qaMatch) {
      faqItems.push({
        questionAr: cleanInlineMarkdown(qaMatch[1]),
        answerAr: cleanParagraphKeepBreaks(qaMatch[2]),
      });
    } else if (/\]\(https?:\/\//.test(para)) {
      parseSourcesBlock(para, 'المصادر الرسمية');
    }
  }

  for (const sub of sec12SubSplit.slice(1)) {
    const lines = sub.split('\n');
    const subHeading = cleanInlineMarkdown(lines[0] ?? '') || 'المصادر الرسمية';
    parseSourcesBlock(lines.slice(1).join('\n'), subHeading);
  }

  // Fallback: collect links across the document if Section 12 had none
  if (!officialSourceGroups.length) {
    const allDocLinks = extractMarkdownLinks(body).slice(0, 20);
    if (allDocLinks.length) {
      officialSourceGroups.push({ categoryAr: 'المصادر الرسمية', links: allDocLinks });
    }
  }

  // Flatten officialLinks & evidenceSources (unique URLs, max 45)
  const officialLinks: ParsedCountryTemplate['officialLinks'] = [];
  const evidenceSources: ParsedCountryTemplate['evidenceSources'] = [];
  const seenUrls = new Set<string>();
  for (const group of officialSourceGroups) {
    for (const link of group.links) {
      if (seenUrls.has(link.url) || officialLinks.length >= 45) continue;
      seenUrls.add(link.url);
      const category = inferLinkCategory(group.categoryAr, link.url);
      const sourceType = inferEvidenceSourceType(category, link.url);
      officialLinks.push({
        labelAr: link.labelAr.slice(0, 155),
        labelEn: link.labelAr.slice(0, 155),
        url: link.url,
        category,
        noteAr: group.categoryAr.slice(0, 480),
      });
      evidenceSources.push({
        label: `${group.categoryAr}: ${link.labelAr}`.slice(0, 195),
        url: link.url,
        sourceType,
      });
    }
  }

  const visaOfficialUrl =
    officialLinks.find((l) => l.category === 'IMMIGRATION_VISA')?.url ??
    extractMarkdownLinks(sec7)[0]?.url ??
    officialLinks[0]?.url ??
    null;

  const reviewedAt =
    normalizeIsoDateFromArabicOrIso(meta.reviewed_at) ??
    normalizeIsoDateFromArabicOrIso(identity.lastReviewedLabelAr) ??
    normalizeIsoDateFromArabicOrIso(lastReviewedNoteAr);

  const guideSections: ParsedStudyDestinationGuideSections = {
    templateVersion: meta.template || 'MANARATAK_COUNTRY_PUBLIC_V2',
    countryIdentity: Object.values(identity).some(Boolean) ? identity : undefined,
    degreeTracks:
      degreeIntroAr || degreeRows.length || notableFieldsAr || sec1ExtraNotesAr
        ? {
            ...(degreeIntroAr ? { introAr: degreeIntroAr } : {}),
            rows: degreeRows,
            ...(notableFieldsAr ? { notableFieldsAr } : {}),
            ...(sec1ExtraNotesAr ? { extraNotesAr: sec1ExtraNotesAr } : {}),
          }
        : undefined,
    admissionDetails:
      sec2IntroParas.length || extractedAdmissionHighlights.length || deadlinesNoteAr || sec2ExtraParas.length
        ? {
            ...(sec2IntroParas.length ? { introAr: sec2IntroParas.join('\n\n') } : {}),
            documentsAr: extractedAdmissionHighlights,
            ...(deadlinesNoteAr ? { deadlinesNoteAr } : {}),
            ...(sec2ExtraParas.length ? { extraNotesAr: sec2ExtraParas.join('\n\n') } : {}),
          }
        : undefined,
    tuitionByField:
      tuitionByField.introAr || tuitionByField.rows.length || tuitionByField.footerNoteAr
        ? tuitionByField
        : undefined,
    livingBudget:
      livingBudget.introAr || livingBudget.rows.length || livingBudget.footerNoteAr
        ? livingBudget
        : undefined,
    visaDetails:
      visaSummaryAr || visaRequirementsAr.length || visaExtraNotesAr
        ? {
            ...(visaSummaryAr ? { summaryAr: visaSummaryAr } : {}),
            ...(visaRequirementsAr.length ? { requirementsAr: visaRequirementsAr } : {}),
            ...(visaExtraNotesAr ? { extraNotesAr: visaExtraNotesAr } : {}),
          }
        : undefined,
    studentCities: studentCities.length ? studentCities : undefined,
    studentLifeAndWork:
      lifeSummaryAr || workRulesAr || lifeExtra.length
        ? {
            ...(lifeSummaryAr ? { lifeSummaryAr } : {}),
            ...(workRulesAr ? { workRulesAr } : {}),
            ...(lifeExtra.length ? { extraNotesAr: lifeExtra.join('\n\n') } : {}),
          }
        : undefined,
    recognitionAndPostGrad:
      recognitionParts.length || postGradParts.length
        ? {
            ...(recognitionParts.length ? { recognitionAr: recognitionParts.join('\n\n') } : {}),
            ...(postGradParts.length ? { postGradWorkAr: postGradParts.join('\n\n') } : {}),
          }
        : undefined,
    applicationRoadmap:
      steps.length || timelineNoteAr
        ? {
            steps,
            ...(timelineNoteAr ? { timelineNoteAr } : {}),
          }
        : undefined,
    faqItems: faqItems.length ? faqItems : undefined,
    officialSourceGroups: officialSourceGroups.length ? officialSourceGroups : undefined,
    ...(lastReviewedNoteAr ? { lastReviewedNoteAr } : {}),
  };

  return {
    iso2,
    countryNameAr,
    countryNameEn: meta.country_en?.trim() || identity.officialNameEn,
    reviewedAt,
    overviewAr,
    studySystemSummaryAr,
    admissionHighlightsAr: extractedAdmissionHighlights,
    visaSummaryAr,
    visaRequirementsAr,
    visaOfficialUrl,
    costHighlightsAr,
    studentLifeHighlightsAr,
    officialLinks,
    evidenceSources,
    guideSections,
  };
}
