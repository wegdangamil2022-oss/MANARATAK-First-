export interface ParsedSubsection {
  title: string;
  body: string;
}

export interface ParsedKeyValueRow {
  label: string;
  value: string;
}

export interface ParsedLinkCard {
  label: string;
  url: string;
  note?: string;
}

export interface ParsedFaqItem {
  question: string;
  answer: string;
}

export interface ParsedFeatureCard {
  title: string;
  body: string;
}

export type CalloutVariant = 'accent' | 'check' | 'diamond';

export type SemanticBlock =
  | { kind: 'cards'; items: ParsedFeatureCard[] }
  | { kind: 'labeledList'; items: ParsedFeatureCard[] }
  | { kind: 'callout'; title: string; body: string; variant: CalloutVariant }
  | { kind: 'markdown'; content: string };

const ACCENT_CALLOUT_TITLE_RE =
  /^(?:هل يوجد نجاح|هل يناسبك|هل تناسبك|متى يكون مناسب|متى تكون مناسب|لمن يكون مناسب|لمن يدرس|قبل الحجز|قبل أن تسجل|قبل أن تبدأ|قبل أن تشتري|قبل الشراء|قبل الدفع|مهم قبل|تنبيه|تحذير|مهم|من الأخطاء الشائعة|أخطاء شائعة|حماية الخصوصية|النجاح والقبول|قواعد مهمة|قاعدة مهمة|ما الذي لا يضمنه|ما لا يعد|تصحيح مهم|شرط مهم|توضيح مهم|نتيجة التحقق المرجعي|آخر مراجعة|مرجع التحرير)/i;

const CHECK_CALLOUT_TITLE_RE =
  /^(?:ما الذي يميز|ما مميزات|أبرز المميزات|المميزات|المزايا|ميزة عملية|ميزة مهمة|التحقق النهائي|التحقق الرسمي|مشاركة النتائج)/i;

const DIAMOND_CALLOUT_TITLE_RE =
  /^(?:انتبه|ملاحظة|ملاحظات|الفرق عن|الفرق بين|مقارنة سريعة|نصيحة|معلومة مهمة)/i;

function classifyCalloutVariant(title: string): CalloutVariant | null {
  const clean = title.replace(/[:：؟?]+$/, '').trim();
  if (ACCENT_CALLOUT_TITLE_RE.test(clean)) return 'accent';
  if (CHECK_CALLOUT_TITLE_RE.test(clean)) return 'check';
  if (DIAMOND_CALLOUT_TITLE_RE.test(clean)) return 'diamond';
  return null;
}

function stripInternalArtifacts(line: string): boolean {
  // Never leak internal markdown repository filenames, HTML template tags, or project source notes to end users
  if (/^\s*<!--\s*MANARATAK-[^>]*-->\s*$/i.test(line)) return true;
  if (/^\s*\*\*القالب[:：]\*\*\s*MANARATAK-/i.test(line)) return true;
  if (/^\s*`[^`]+\.md`\s*$/i.test(line)) return true;
  if (/في مشروع منارتك/i.test(line) && /\.md/i.test(line)) return true;
  return false;
}

function sanitizeInlineArtifacts(text: string): string {
  return text
    .replace(/<!--\s*MANARATAK-[^>]*-->/gi, '')
    .replace(/\s*(?:وإلى المصدر الأصلي|وعلى الملف الأصلي|وملف المصدر الأصلي|ملف المصدر الأصلي في مستودع منارتك[:：]?)\s*`[^`]+\.md`(?:\s*في مستودع منارتك)?\.?/gi, '')
    .replace(/`[A-Za-z0-9_\-.]+\.md`/g, '');
}

/**
 * Cleans redundant document banners, duplicate Section 1 preambles, internal `.md`
 * source notes, and repeated leading H2 headings while preserving every genuine student alert.
 */
export function cleanExamSectionMarkdown(
  raw: string,
  sectionTitle: string,
  sectionNumber: number,
): { markdown: string; reviewNotes: Array<{ title: string; body: string; variant: CalloutVariant }> } {
  const normalizedRaw = sanitizeInlineArtifacts((raw || '').replace(/\r\n/g, '\n'));
  const reviewNotes: Array<{ title: string; body: string; variant: CalloutVariant }> = [];

  // Section 1 across all 41 exams often includes a full document banner preamble BEFORE `## 1. نظرة عامة على الاختبار`.
  // Extract any genuine student warning/callout from that preamble and use the clean Section 1 body after `## 1.`.
  if (sectionNumber === 1) {
    const h2Sec1Match = normalizedRaw.match(/^##\s+1\s*[.\-ـ:)]\s*[^\n]*$/m);
    if (h2Sec1Match && typeof h2Sec1Match.index === 'number') {
      const preamble = normalizedRaw.slice(0, h2Sec1Match.index).trim();
      const afterH2 = normalizedRaw.slice(h2Sec1Match.index + h2Sec1Match[0].length).trim();

      if (afterH2.length >= 250) {
        // Harvest genuine student callouts from the preamble (e.g. `**مهم قبل أن تبدأ:** ...`, `**تنبيه أساسي:** ...`, `> ...`)
        const preBlocks = preamble.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
        for (const block of preBlocks) {
          if (stripInternalArtifacts(block)) continue;
          if (/^#\s+/.test(block) || block === '---' || block === '***') continue;
          // Skip multi-field metadata header blocks (`**الاسم الرسمي:** ... **الجهة:** ...`)
          if ((block.match(/\*\*[^*\n]{2,45}[:：]\*\*/g) || []).length >= 2) continue;

          // Blockquote callout (`> هذا الدليل خاص بـ...`)
          if (/^>\s+/.test(block)) {
            const cleanQuote = block.replace(/^>\s*/gm, '').replace(/\*\*/g, '').trim();
            if (cleanQuote && !stripInternalArtifacts(cleanQuote)) {
              reviewNotes.push({ title: 'تنبيه مهم', body: cleanQuote, variant: 'accent' });
            }
            continue;
          }

          // Explicit alert paragraph (`**تنبيه أساسي:** ...`, `**مهم قبل أن تبدأ:** ...`)
          const alertMatch =
            block.match(/^\*\*([^*:：]{2,65})[:：]\*\*\s+(.+)$/s) ||
            block.match(/^\*\*([^*]{2,65})\*\*\s*[:：]\s*(.+)$/s);
          if (alertMatch) {
            const title = alertMatch[1].replace(/[:：]$/, '').trim();
            const body = alertMatch[2].replace(/\s+/g, ' ').trim();
            const variant = classifyCalloutVariant(title);
            if (variant && body) {
              reviewNotes.push({ title, body, variant });
            }
          }
        }

        const cleanedAfter = afterH2
          .replace(/^---\s*\n+/g, '')
          .replace(/\n+---\s*$/g, '')
          .trim();
        return { markdown: cleanedAfter, reviewNotes };
      }
    }
  }

  const lines = normalizedRaw.split('\n');
  const norm = (s: string) =>
    s
      .replace(/^#+\s*/, '')
      .replace(/^\d+\s*[.\-ـ:)]\s*/, '')
      .replace(/[*_`]/g, '')
      .trim()
      .toLowerCase();
  const targetNorm = norm(sectionTitle);

  const kept: string[] = [];
  let inHeaderZone = true;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const trimmed = line.trim();

    if (stripInternalArtifacts(trimmed)) {
      continue;
    }

    if (inHeaderZone) {
      if (!trimmed || trimmed === '---' || trimmed === '***') {
        continue;
      }
      if (/^#\s+/.test(trimmed)) {
        continue;
      }
      if (sectionNumber === 1 && /^\*\*[^*]+\|[^*]+\*\*$/.test(trimmed)) {
        continue;
      }
      const noteMatch =
        sectionNumber === 1 &&
        trimmed.match(
          /^\*\*(آخر مراجعة[^*:：]*|مرجع التحرير|تنبيه مهم|تنبيه أساسي|مهم قبل[^*:：]*|ملاحظة مهمة|تاريخ التحقق[^*:：]*)[:：]?\*\*\s*(.+)$/,
        );
      if (noteMatch) {
        reviewNotes.push({
          title: noteMatch[1].replace(/[:：]$/, '').trim(),
          body: noteMatch[2].trim(),
          variant: 'accent',
        });
        continue;
      }
      if (/^##\s+/.test(trimmed)) {
        const headingNorm = norm(trimmed);
        if (
          headingNorm === targetNorm ||
          headingNorm.includes(targetNorm) ||
          targetNorm.includes(headingNorm)
        ) {
          continue;
        }
      }
      inHeaderZone = false;
    }

    if (sectionNumber === 1 && /^##\s+1\s*[.\-ـ:]/.test(trimmed)) {
      continue;
    }
    if (trimmed === '---' && kept.length === 0) {
      continue;
    }

    kept.push(line);
  }

  // Strip trailing standalone `---` separator
  while (kept.length > 0 && (kept[kept.length - 1].trim() === '' || kept[kept.length - 1].trim() === '---')) {
    kept.pop();
  }

  return {
    markdown: kept.join('\n').trim(),
    reviewNotes,
  };
}

/** Splits markdown into an intro plus structured `##` / `###` subsections. */
export function parseExamSubsections(markdown: string): {
  intro: string;
  subsections: ParsedSubsection[];
} {
  const lines = markdown.split('\n');
  const introLines: string[] = [];
  const subsections: ParsedSubsection[] = [];
  let current: { title: string; lines: string[] } | null = null;

  for (const line of lines) {
    const m = line.trim().match(/^#{2,3}\s+(.+)$/);
    if (m) {
      if (current) {
        subsections.push({ title: current.title, body: current.lines.join('\n').trim() });
      }
      current = {
        title: m[1].replace(/^\d+\s*[.\-ـ:)]\s*/, '').replace(/\*\*/g, '').trim(),
        lines: [],
      };
    } else if (current) {
      current.lines.push(line);
    } else {
      introLines.push(line);
    }
  }
  if (current) {
    subsections.push({ title: current.title, body: current.lines.join('\n').trim() });
  }
  return {
    intro: introLines.join('\n').trim(),
    subsections: subsections.filter((s) => s.body.length > 0),
  };
}

/** Extracts consecutive `**Key:** Value` lines into a 2-column IELTS Quick Info table. */
export function extractExamKeyValueRows(markdown: string): {
  rows: ParsedKeyValueRow[];
  rest: string;
} {
  const lines = markdown.split('\n');
  const rows: ParsedKeyValueRow[] = [];
  const restLines: string[] = [];
  let capturing = true;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      if (!capturing) restLines.push(line);
      continue;
    }
    const kv =
      trimmed.match(/^(?:[-*]\s*)?\*\*([^*:：]{2,44})[:：]\*\*\s*(.+)$/) ||
      trimmed.match(/^(?:[-*]\s*)?\*\*([^*]{2,44})\*\*\s*[:：]\s*(.+)$/);
    if (capturing && kv && kv[2].trim().length <= 160 && !/[؟?]$/.test(kv[1].trim())) {
      rows.push({
        label: kv[1].replace(/[:：]$/, '').trim(),
        value: kv[2].trim(),
      });
    } else {
      if (rows.length > 0) capturing = false;
      restLines.push(line);
    }
  }

  if (rows.length < 3) {
    return { rows: [], rest: markdown };
  }
  return { rows, rest: restLines.join('\n').trim() };
}

/**
 * Splits a single paragraph containing 2+ inline `**Title:** description.` pairs
 * (e.g. Duolingo / TOEFL / PTE Section 2 Uses, Section 9 Skills, etc.) into structured items.
 */
export function splitInlineBoldItems(paragraph: string): {
  prefix: string;
  items: ParsedFeatureCard[];
} | null {
  const trimmed = paragraph.trim();
  if (!trimmed || trimmed.includes('\n')) return null;
  if (/^(?:\||[-*•]\s+|\d+[.)]\s+|#|>)/.test(trimmed)) return null;
  if (/https?:\/\//i.test(trimmed)) return null;

  // Match `**Title:**` or `**Title**:` (excluding questions with `؟`/`?` which belong to FAQs)
  const re = /\*\*([^*\n]{2,65}?)(?:[:：]\*\*|\*\*\s*[:：])/g;
  const matches = [...trimmed.matchAll(re)];
  if (matches.length < 2) return null;

  const firstIdx = matches[0].index ?? 0;
  const prefix = trimmed.slice(0, firstIdx).trim();
  // Prefix must either be empty or a concise lead-in sentence ending in `:` / `.`
  if (prefix.length > 220) return null;
  if (prefix.length > 0 && !/[:：.]$/.test(prefix)) return null;

  const items: ParsedFeatureCard[] = [];
  for (let i = 0; i < matches.length; i++) {
    const m = matches[i];
    const title = m[1].replace(/[:：]$/, '').trim();
    const start = (m.index ?? 0) + m[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? trimmed.length) : trimmed.length;
    const body = trimmed.slice(start, end).trim();
    if (title && body.length >= 8) {
      items.push({ title, body });
    }
  }

  if (items.length < 2) return null;
  return { prefix, items };
}

/**
 * Extracts bold-titled bullet lists (`- **Title:** body`) when >= 2 items match.
 * Used to promote Section 2/3/9 bulleted uses into IELTS icon-badged cards, or Section 7 tasks into clean labeled lists.
 */
function parseBoldBulletBlock(paragraph: string): ParsedFeatureCard[] | null {
  const lines = paragraph
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return null;
  if (!lines.every((l) => /^[-*•]\s+/.test(l))) return null;
  if (lines.some((l) => /https?:\/\//i.test(l))) return null;

  const parsed: ParsedFeatureCard[] = [];
  for (const line of lines) {
    const m =
      line.match(/^[-*•]\s+\*\*([^*:：]{2,70})[:：]\*\*\s*(.+)$/) ||
      line.match(/^[-*•]\s+\*\*([^*]{2,70})\*\*\s*[:：—–-]\s*(.+)$/);
    if (!m) return null;
    const title = m[1].replace(/[:：]$/, '').trim();
    const body = m[2].trim();
    if (!title || !body) return null;
    parsed.push({ title, body });
  }
  return parsed.length >= 2 ? parsed : null;
}

export interface ExtractFeatureOptions {
  /** Promote `- **Title:** body` bullet lists to structured cards (Section 2 Uses, Section 3 Types, Section 9 Skills). */
  promoteBoldBulletsToCards?: boolean;
  /** Group consecutive single-line `**Title:** body` paragraphs as unified labeled list instead of cards (Section 7 tasks). */
  preferLabeledList?: boolean;
}

/**
 * Extracts structured IELTS blocks from markdown:
 *  - Inline packed `**Title:** desc. **Title2:** desc2.` -> cards (or labeledList)
 *  - Consecutive `**Title:** desc` paragraphs -> cards (or labeledList)
 *  - Bold-titled bullet lists (`- **Title:** desc`) -> cards when enabled
 *  - Alert/Verification/Feature lead paragraphs -> exact IELTS Callouts (accent / check / diamond)
 *  - Everything else -> clean markdown fragments (tables, unified lists, paragraphs)
 */
export function extractBoldFeatureBlocks(
  markdown: string,
  options: ExtractFeatureOptions = {},
): SemanticBlock[] {
  const { promoteBoldBulletsToCards = false, preferLabeledList = false } = options;
  const paragraphs = markdown
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const blocks: SemanticBlock[] = [];
  let cardBuffer: ParsedFeatureCard[] = [];
  let mdBuffer: string[] = [];

  const flushCards = () => {
    if (cardBuffer.length >= 2) {
      blocks.push({
        kind: preferLabeledList ? 'labeledList' : 'cards',
        items: [...cardBuffer],
      });
    } else if (cardBuffer.length === 1) {
      const single = cardBuffer[0];
      const variant = classifyCalloutVariant(single.title);
      if (variant) {
        blocks.push({ kind: 'callout', title: single.title, body: single.body, variant });
      } else {
        mdBuffer.push(`**${single.title}:** ${single.body}`);
      }
    }
    cardBuffer = [];
  };

  const flushMd = () => {
    if (mdBuffer.length > 0) {
      blocks.push({ kind: 'markdown', content: mdBuffer.join('\n\n') });
      mdBuffer = [];
    }
  };

  for (const para of paragraphs) {
    // 1. Check inline packed `**Title:** desc. **Title2:** desc2.` paragraph
    const inlineSplit = splitInlineBoldItems(para);
    if (inlineSplit) {
      flushCards();
      if (inlineSplit.prefix) {
        mdBuffer.push(inlineSplit.prefix);
      }
      flushMd();
      blocks.push({
        kind: preferLabeledList ? 'labeledList' : 'cards',
        items: inlineSplit.items,
      });
      continue;
    }

    // 2. Check bold-titled bullet list when section wants icon cards (e.g. Section 2 Uses for OET/Oxford/Cambridge)
    if (promoteBoldBulletsToCards) {
      const bulletCards = parseBoldBulletBlock(para);
      if (bulletCards) {
        flushCards();
        flushMd();
        blocks.push({ kind: 'cards', items: bulletCards });
        continue;
      }
    }

    // 3. Check standalone single-paragraph `**Title:** body` or `**Title؟** body`
    const isSinglePara = !para.includes('\n');
    const boldLead =
      isSinglePara &&
      (para.match(/^\*\*([^*:：]{2,70})[:：؟?]\*\*\s+(.+)$/) ||
        para.match(/^\*\*([^*]{2,70})\*\*\s*[:：]\s*(.+)$/));

    if (
      boldLead &&
      !/^(?:\||[-*•]\s+|\d+[.)]\s+|#|>)/.test(para) &&
      !para.includes('http://') &&
      !para.includes('https://')
    ) {
      const rawTitle = boldLead[1].replace(/[:：]$/, '').trim();
      const body = boldLead[2].trim();
      const variant = classifyCalloutVariant(rawTitle);

      if (variant && cardBuffer.length === 0) {
        flushMd();
        blocks.push({ kind: 'callout', title: rawTitle, body, variant });
      } else if (variant && cardBuffer.length >= 2) {
        flushCards();
        flushMd();
        blocks.push({ kind: 'callout', title: rawTitle, body, variant });
      } else {
        flushMd();
        cardBuffer.push({ title: rawTitle, body });
      }
      continue;
    }

    // 4. Everything else (tables, normal paragraphs, normal lists, links)
    flushCards();
    mdBuffer.push(para);
  }

  flushCards();
  flushMd();
  return blocks;
}

/**
 * Extracts official links across ALL formats used in the 42 exams:
 *  - Bullet markdown links: `- [Label](https://...)`
 *  - Numbered markdown links: `1. [Label](https://...)`
 *  - Bullet/numbered bold-label bare URLs: `- **Label:** https://...`
 *  - Bullet/numbered plain-label bare URLs: `- Label: https://...`
 *  - Bare standalone URLs: `- https://...`
 */
export function extractExamLinkCards(markdown: string): {
  links: ParsedLinkCard[];
  rest: string;
} {
  const lines = markdown.split('\n');
  const links: ParsedLinkCard[] = [];
  const restLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) {
      restLines.push(line);
      continue;
    }

    const mdLink = trimmed.match(
      /^(?:[-*•]|\d+[.)])\s+(?:\*\*)?\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)(?:\*\*)?\.?(?:\s*[—–\-:]\s*(.+))?$/,
    );
    if (mdLink) {
      links.push({
        label: mdLink[1].replace(/\*\*/g, '').trim(),
        url: mdLink[2].trim(),
        note: mdLink[3]?.trim(),
      });
      continue;
    }

    const boldBare = trimmed.match(
      /^(?:[-*•]|\d+[.)])\s+\*\*([^*]+)\*\*\s*[:：—–-]?\s*(https?:\/\/\S+)(.*)$/,
    );
    if (boldBare) {
      links.push({
        label: boldBare[1].replace(/[:：]$/, '').trim(),
        url: boldBare[2].replace(/[).,؛،]+$/, '').trim(),
        note: boldBare[3]?.replace(/^[\s—–\-:.]+/, '').trim() || undefined,
      });
      continue;
    }

    const plainBare = trimmed.match(
      /^(?:[-*•]|\d+[.)])\s+(.{2,160}?)\s*[:：—–-]\s*(https?:\/\/\S+)(.*)$/,
    );
    if (plainBare) {
      links.push({
        label: plainBare[1].replace(/\*\*/g, '').trim(),
        url: plainBare[2].replace(/[).,؛،]+$/, '').trim(),
        note: plainBare[3]?.replace(/^[\s—–\-:.]+/, '').trim() || undefined,
      });
      continue;
    }

    const bareOnly = trimmed.match(/^(?:[-*•]|\d+[.)])\s+(https?:\/\/\S+)$/);
    if (bareOnly) {
      const cleanUrl = bareOnly[1].replace(/[).,؛،]+$/, '').trim();
      let hostLabel = cleanUrl;
      try {
        hostLabel = new URL(cleanUrl).hostname.replace(/^www\./, '');
      } catch {
        // keep cleanUrl
      }
      links.push({ label: hostLabel, url: cleanUrl });
      continue;
    }

    const paraBare = trimmed.match(/^\*\*([^*]{2,90})\*\*\s*[:：—–-]?\s*(https?:\/\/\S+)$/);
    if (paraBare) {
      links.push({
        label: paraBare[1].replace(/[:：]$/, '').trim(),
        url: paraBare[2].replace(/[).,؛،]+$/, '').trim(),
      });
      continue;
    }

    // 2-column markdown table rows containing official source URLs (e.g. Graduate Sec 18 `| المصدر | [Label](https://...) |`)
    if (/^\|.+\|$/.test(trimmed)) {
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      if (cells.length === 2) {
        const mdInCell = cells[1].match(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/);
        const bareInCell = !mdInCell ? cells[1].match(/^(https?:\/\/\S+)$/) : null;
        if (mdInCell) {
          links.push({
            label: cells[0].replace(/\*\*/g, '').trim() || mdInCell[1].replace(/\*\*/g, '').trim(),
            url: mdInCell[2].trim(),
          });
          continue;
        }
        if (bareInCell) {
          links.push({
            label: cells[0].replace(/\*\*/g, '').trim(),
            url: bareInCell[1].replace(/[).,؛،]+$/, '').trim(),
          });
          continue;
        }
      }
    }

    restLines.push(line);
  }

  // If we extracted links from a 2-column link table, drop any orphaned empty header/separator lines from that table
  const cleanedRest: string[] = [];
  for (let i = 0; i < restLines.length; i++) {
    const cur = restLines[i].trim();
    const next = restLines[i + 1]?.trim() || '';
    if (
      links.length > 0 &&
      /^\|[^|]+\|[^|]+\|$/.test(cur) &&
      /^\|[\s:|-]+\|[\s:|-]+\|$/.test(next)
    ) {
      const afterSep = restLines[i + 2]?.trim() || '';
      if (!/^\|.+\|$/.test(afterSep)) {
        i++; // skip both header & separator of now-emptied link table
        continue;
      }
    }
    cleanedRest.push(restLines[i]);
  }

  return {
    links,
    rest: cleanedRest.join('\n').trim(),
  };
}

/**
 * Extracts FAQ Q&A items across ALL formats found in all 234 exams:
 *  - `### Question؟` / `#### 1. Question؟`
 *  - `**Question؟** Answer` (including MULTIPLE packed inline on the same line like EF SET & National Sec 22!)
 *  - `**س1:** Question؟ Answer **س2:** Question؟ Answer` (National Sec 22 numbered inline!)
 *  - `**أسئلة شائعة:** Question؟ Answer Question؟ Answer` (National Sec 22 plain inline!)
 *  - `| سؤال | الإجابة |` 2-column Markdown FAQ tables (Graduate Sec 18!)
 *  - `1. **Question؟** Answer`
 * While cleanly preserving any "الاختبارات البديلة" / comparison table remainder.
 */
export function splitExamFaqContent(markdown: string): {
  faqs: ParsedFaqItem[];
  remainder: string;
} {
  const lines = markdown.split('\n');
  const faqs: ParsedFaqItem[] = [];
  const remainderLines: string[] = [];

  let currentQ: string | null = null;
  let currentA: string[] = [];
  let inAlternativeSection = false;
  let inFaqTable = false;

  const flushFaq = () => {
    if (currentQ && currentA.join('\n').trim()) {
      faqs.push({
        question: currentQ.replace(/\*\*/g, '').trim(),
        answer: currentA.join('\n').trim(),
      });
    }
    currentQ = null;
    currentA = [];
  };

  for (let lineIdx = 0; lineIdx < lines.length; lineIdx++) {
    const line = lines[lineIdx];
    const trimmed = line.trim();

    if (/^#{2,4}\s+.*(?:بديل|مقارنة|الاختبارات الأخرى|متى تختار)/i.test(trimmed)) {
      flushFaq();
      inFaqTable = false;
      inAlternativeSection = true;
      remainderLines.push(line);
      continue;
    }
    if (inAlternativeSection) {
      remainderLines.push(line);
      continue;
    }

    if (/^#{2,4}\s+(?:الأسئلة الشائعة|أسئلة شائعة|أكثر الاستفسارات|FAQ)\s*$/i.test(trimmed)) {
      continue;
    }

    // 1. Detect 2-column Markdown FAQ table (`| سؤال | الجواب المختصر |` or `| سؤال الطالب | الإجابة |`)
    if (/^\|.+\|$/.test(trimmed)) {
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      if (
        !inFaqTable &&
        cells.length === 2 &&
        /(?:سؤال|الاستفسار|question)/i.test(cells[0]) &&
        /(?:جواب|إجابة|الإجابة|answer)/i.test(cells[1])
      ) {
        flushFaq();
        inFaqTable = true;
        continue;
      }
      if (inFaqTable) {
        if (/^\|[\s:|-]+\|$/.test(trimmed)) continue; // separator row
        if (cells.length >= 2 && cells[0] && cells[1]) {
          faqs.push({
            question: cells[0].replace(/\*\*/g, '').trim(),
            answer: cells[1].trim(),
          });
          continue;
        }
      }
    } else if (inFaqTable) {
      inFaqTable = false;
    }

    const headingQ = trimmed.match(/^#{3,4}\s+(?:\d+[.)]\s*)?(.+[؟?])\s*$/);
    if (headingQ) {
      flushFaq();
      currentQ = headingQ[1].trim();
      continue;
    }

    // 2. Numbered bold prefix inline FAQs (`**س1:** هل ...؟ لا ... **س2:** هل ...؟ نعم ...`)
    const numberedInline = [...trimmed.matchAll(/\*\*س\d+\s*[:：]?\*\*\s*([^؟?\n]{4,180}[؟?])/g)];
    if (numberedInline.length >= 2) {
      flushFaq();
      for (let i = 0; i < numberedInline.length; i++) {
        const m = numberedInline[i];
        const qText = m[1].replace(/\*\*/g, '').trim();
        const ansStart = (m.index ?? 0) + m[0].length;
        const ansEnd =
          i + 1 < numberedInline.length ? (numberedInline[i + 1].index ?? trimmed.length) : trimmed.length;
        const ansText = trimmed.slice(ansStart, ansEnd).replace(/^[\s:：—–-]+/, '').trim();
        if (qText && ansText) {
          faqs.push({ question: qText, answer: ansText });
        }
      }
      continue;
    }

    // 3. Multiple bold inline FAQs (`**هل ...؟** الإجابة. **هل ...؟** الإجابة.`)
    const inlineMatches = [...trimmed.matchAll(/\*\*(?:س\d*\s*[:：-]?\s*)?([^*\n]{4,180}[؟?])\*\*/g)];
    if (inlineMatches.length >= 2) {
      flushFaq();
      for (let i = 0; i < inlineMatches.length; i++) {
        const m = inlineMatches[i];
        const qText = m[1].trim();
        const ansStart = (m.index ?? 0) + m[0].length;
        const ansEnd =
          i + 1 < inlineMatches.length ? (inlineMatches[i + 1].index ?? trimmed.length) : trimmed.length;
        const ansText = trimmed.slice(ansStart, ansEnd).replace(/^[\s:：—–-]+/, '').trim();
        if (qText && ansText) {
          faqs.push({ question: qText, answer: ansText });
        }
      }
      continue;
    }

    // 4. Plain inline FAQs (e.g. National Sec 22 `**أسئلة شائعة:** هل أختبر جميع مواد A-Level؟ لا، ... هل ...؟ ...`)
    const strippedFaqLead = trimmed.replace(/^\*\*(?:الأسئلة الشائعة|أسئلة شائعة)\s*[:：]?\*\*\s*/, '');
    if (
      (strippedFaqLead !== trimmed || /^(?:هل|ما|متى|كم|كيف|أين|لماذا)\s+/.test(strippedFaqLead)) &&
      (strippedFaqLead.match(/[؟?]/g) || []).length >= 2
    ) {
      const qRegex = /(?:^|[.!؟?\n]\s*)((?:هل|ما|ما هي|ما هو|متى|كم|كيف|أين|لماذا|إلى متى|من )[^.!؟?\n]{4,160}[؟?])/g;
      const plainMatches = [...strippedFaqLead.matchAll(qRegex)];
      if (plainMatches.length >= 2) {
        flushFaq();
        for (let i = 0; i < plainMatches.length; i++) {
          const m = plainMatches[i];
          const qText = m[1].replace(/\*\*/g, '').trim();
          const ansStart = (m.index ?? 0) + m[0].length;
          const ansEnd =
            i + 1 < plainMatches.length
              ? (plainMatches[i + 1].index ?? strippedFaqLead.length) +
                (plainMatches[i + 1][0].startsWith('.') || plainMatches[i + 1][0].startsWith('!') ? 1 : 0)
              : strippedFaqLead.length;
          const ansText = strippedFaqLead.slice(ansStart, ansEnd).replace(/^[\s:：—–-]+/, '').trim();
          if (qText && ansText) {
            faqs.push({ question: qText, answer: ansText });
          }
        }
        continue;
      }
    }

    const singleBoldQ = trimmed.match(
      /^(?:[-*•]\s*|\d+[.)]\s*)?\*\*(?:س\d*\s*[:：-]?\s*)?([^*\n]{4,200}[؟?])\*\*\s*(.*)$/,
    );
    if (singleBoldQ) {
      flushFaq();
      currentQ = singleBoldQ[1].trim();
      if (singleBoldQ[2]?.trim()) {
        currentA.push(singleBoldQ[2].trim());
      }
      continue;
    }

    if (currentQ) {
      currentA.push(line);
    } else {
      remainderLines.push(line);
    }
  }

  flushFaq();

  return {
    faqs,
    remainder: remainderLines.join('\n').trim(),
  };
}
