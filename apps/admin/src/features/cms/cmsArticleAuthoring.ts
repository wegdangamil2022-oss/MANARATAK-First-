export type CmsBlockKind =
  | 'subheading'
  | 'card_title'
  | 'paragraph'
  | 'bullets'
  | 'numbered'
  | 'callout'
  | 'table';

export interface CmsArticleBlock {
  id: string;
  kind: CmsBlockKind;
  text: string;
  items?: string[];
  tableHeaders?: string[];
  tableRows?: string[][];
}

export interface CmsArticleSectionDraft {
  id: string;
  title: string;
  blocks: CmsArticleBlock[];
}

export const CMS_BODY_MAX_CHARS = 250_000;

const ALLOWED_SIMPLE_TAG_PATTERN =
  /^<\/?(?:p|br|strong|em|b|i|u|ul|ol|li|blockquote|h2|h3|h4)\s*\/?>$/i;
const ALLOWED_ANCHOR_PATTERN =
  /^<a\s+href=(['"])https:\/\/[^'"<>&\s]+\1(?:\s+target=(['"])_blank\2)?(?:\s+rel=(['"])(?:noopener(?:\s+noreferrer)?|noreferrer(?:\s+noopener)?)\3)?\s*>$|^<\/a\s*>$/i;

const ARABIC_WORD_SLUGS: Record<string, string> = {
  دليل: 'guide',
  الدليل: 'guide',
  الشامل: 'comprehensive',
  منحة: 'scholarship',
  منح: 'scholarships',
  المنح: 'scholarships',
  التبادل: 'exchange',
  الثقافي: 'cultural',
  اليمني: 'yemen',
  اليمن: 'yemen',
  اختبار: 'exam',
  امتحان: 'exam',
  المفاضلة: 'selection',
  الدراسة: 'study',
  الخارج: 'abroad',
  جامعة: 'university',
  جامعات: 'universities',
  تخصص: 'major',
  تخصصات: 'majors',
  قبول: 'admission',
  القبول: 'admission',
  تاشيرة: 'visa',
  التاشيرة: 'visa',
  فيزا: 'visa',
  تركيا: 'turkey',
  التركية: 'turkey',
  الصين: 'china',
  الصينية: 'china',
  المجر: 'hungary',
  المجرية: 'hungary',
  مصر: 'egypt',
  الجزائر: 'algeria',
  المغرب: 'morocco',
  الاردن: 'jordan',
  السعودية: 'saudi',
  بريطانيا: 'uk',
  المانيا: 'germany',
  كندا: 'canada',
  امريكا: 'usa',
  خطاب: 'letter',
  الدافع: 'motivation',
  السيرة: 'cv',
  الذاتية: 'resume',
  اللغة: 'language',
  الانجليزية: 'english',
  ايلتس: 'ielts',
  توفل: 'toefl',
  بكالوريوس: 'bachelor',
  ماجستير: 'master',
  دكتوراه: 'phd',
  الطب: 'medicine',
  الهندسة: 'engineering',
  مقال: 'article',
  نصائح: 'tips',
  شروط: 'requirements',
  خطوات: 'steps',
  تقديم: 'application',
  التقديم: 'application',
};

const ARABIC_CHAR_MAP: Record<string, string> = {
  أ: 'a',
  إ: 'i',
  آ: 'a',
  ا: 'a',
  ب: 'b',
  ت: 't',
  ث: 'th',
  ج: 'j',
  ح: 'h',
  خ: 'kh',
  د: 'd',
  ذ: 'dh',
  ر: 'r',
  ز: 'z',
  س: 's',
  ش: 'sh',
  ص: 's',
  ض: 'd',
  ط: 't',
  ظ: 'z',
  ع: 'a',
  غ: 'gh',
  ف: 'f',
  ق: 'q',
  ك: 'k',
  ل: 'l',
  م: 'm',
  ن: 'n',
  ه: 'h',
  ة: 'a',
  و: 'w',
  ؤ: 'w',
  ي: 'y',
  ى: 'a',
  ئ: 'y',
  ء: '',
};

let uidCounter = 1;
export function nextDraftId(prefix: string): string {
  uidCounter += 1;
  return `${prefix}-${Date.now().toString(36)}-${uidCounter}`;
}

export function normalizeArabicDigits(value: string): string {
  return value.replace(/[٠-٩]/g, (digit) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(digit)));
}

export function generateSafeCmsSlug(input: string): string {
  const normalized = normalizeArabicDigits(input)
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ة/g, 'ة')
    .trim();

  if (!normalized) return `article-${Date.now().toString(36)}`;

  const tokens = normalized
    .split(/[\s/_.,،؛:|()[\]{}«»"'!?؟]+/)
    .map((token) => token.trim())
    .filter(Boolean);

  const mapped: string[] = [];
  for (const rawToken of tokens) {
    const asciiOnly = rawToken.toLowerCase().replace(/[^a-z0-9-]/g, '');
    if (asciiOnly && /^[a-z0-9-]+$/.test(rawToken.toLowerCase())) {
      mapped.push(asciiOnly);
      continue;
    }
    const lookupKey = rawToken.replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ة');
    const withoutAlefLam = lookupKey.startsWith('ال') ? lookupKey.slice(2) : lookupKey;
    if (ARABIC_WORD_SLUGS[lookupKey]) {
      mapped.push(ARABIC_WORD_SLUGS[lookupKey]);
    } else if (ARABIC_WORD_SLUGS[withoutAlefLam]) {
      mapped.push(ARABIC_WORD_SLUGS[withoutAlefLam]);
    } else {
      const translit = [...rawToken]
        .map((ch) => {
          if (/[a-zA-Z0-9]/.test(ch)) return ch.toLowerCase();
          return ARABIC_CHAR_MAP[ch] ?? '';
        })
        .join('');
      if (translit) mapped.push(translit);
    }
  }

  const slug = mapped
    .join('-')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80)
    .replace(/-+$/g, '');

  return slug || `article-${Date.now().toString(36)}`;
}

export function validateSafeRichTextClient(body: string): {
  valid: boolean;
  reason?: 'TOO_LONG' | 'NULL_CHAR' | 'UNBALANCED_BRACKET' | 'DISALLOWED_TAG';
  sample?: string;
} {
  if (body.length > CMS_BODY_MAX_CHARS) return { valid: false, reason: 'TOO_LONG' };
  if (body.includes('\u0000')) return { valid: false, reason: 'NULL_CHAR' };
  let tagStart = -1;
  for (let index = 0; index < body.length; index++) {
    if (body[index] === '<') {
      if (tagStart !== -1) {
        return { valid: false, reason: 'UNBALANCED_BRACKET', sample: body.slice(tagStart, index + 1) };
      }
      tagStart = index;
    } else if (body[index] === '>') {
      if (tagStart === -1) {
        return {
          valid: false,
          reason: 'UNBALANCED_BRACKET',
          sample: body.slice(Math.max(0, index - 12), index + 1),
        };
      }
      const token = body.slice(tagStart, index + 1);
      if (!ALLOWED_SIMPLE_TAG_PATTERN.test(token) && !ALLOWED_ANCHOR_PATTERN.test(token)) {
        return { valid: false, reason: 'DISALLOWED_TAG', sample: token };
      }
      tagStart = -1;
    }
  }
  if (tagStart !== -1) {
    return { valid: false, reason: 'UNBALANCED_BRACKET', sample: body.slice(tagStart, tagStart + 24) };
  }
  return { valid: true };
}

/** Escape stray < and > outside allowlisted tags and drop unsafe tags while preserving text. */
export function sanitizeCmsSafeHtml(raw: string): string {
  let text = raw
    .replace(/\u0000/g, '')
    .replace(/<\s*(script|style|iframe|object|embed|svg|math|template)[^>]*>[\s\S]*?<\/\s*\1\s*>/gi, '')
    .replace(/>=/g, '≥')
    .replace(/<=/g, '≤')
    .replace(/-->/g, '←')
    .replace(/->/g, '←')
    .replace(/<-/g, '→');

  // Map common safe structural tags from Word/HTML pastes to CMS allowlisted tags.
  text = text
    .replace(/<\/?h1(?:\s[^>]*)?>/gi, (m) => (m.startsWith('</') ? '</h2>' : '<h2>'))
    .replace(/<\/?h[56](?:\s[^>]*)?>/gi, (m) => (m.startsWith('</') ? '</h4>' : '<h4>'))
    .replace(/<\/?(?:div|section|article|header|footer|main)(?:\s[^>]*)?>/gi, '\n')
    .replace(/<hr\s*\/?>/gi, '\n');

  // Walk token by token: preserve valid allowlisted tags, strip disallowed tags, replace stray angle brackets.
  const out: string[] = [];
  let cursor = 0;
  while (cursor < text.length) {
    const open = text.indexOf('<', cursor);
    if (open === -1) {
      out.push(text.slice(cursor).replace(/>/g, '›'));
      break;
    }
    if (open > cursor) {
      out.push(text.slice(cursor, open).replace(/>/g, '›'));
    }
    const close = text.indexOf('>', open + 1);
    const nextOpen = text.indexOf('<', open + 1);
    if (close === -1 || (nextOpen !== -1 && nextOpen < close)) {
      out.push('‹');
      cursor = open + 1;
      continue;
    }
    const candidate = text.slice(open, close + 1);
    if (ALLOWED_SIMPLE_TAG_PATTERN.test(candidate) || ALLOWED_ANCHOR_PATTERN.test(candidate)) {
      out.push(candidate);
    } else {
      const simpleTagMatch = candidate.match(/^<(\/?)(p|br|strong|em|b|i|u|ul|ol|li|blockquote|h2|h3|h4)\b[^>]*>$/i);
      if (simpleTagMatch) {
        const closing = simpleTagMatch[1] === '/';
        const tag = simpleTagMatch[2].toLowerCase();
        out.push(tag === 'br' ? '<br>' : `<${closing ? '/' : ''}${tag}>`);
      } else {
        const hrefMatch = candidate.match(/^<a\b[^>]*\bhref=(['"])(https:\/\/[^'"<>&\s]+)\1[^>]*>$/i);
        if (hrefMatch) {
          out.push(`<a href="${hrefMatch[2]}" target="_blank" rel="noopener noreferrer">`);
        } else if (/^<\/a\s*>$/i.test(candidate)) {
          out.push('</a>');
        }
        // Any other HTML tag is stripped while preserving its inner text.
      }
    }
    cursor = close + 1;
  }

  return out
    .join('')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function escapeInlineTextForCms(value: string): string {
  return value
    .replace(/\u0000/g, '')
    .replace(/>=/g, '≥')
    .replace(/<=/g, '≤')
    .replace(/->/g, '←')
    .replace(/<-/g, '→')
    .replace(/</g, '‹')
    .replace(/>/g, '›');
}

function formatInlineMarkdownToSafeHtml(line: string): string {
  let safe = escapeInlineTextForCms(line);
  // Markdown HTTPS links: [label](https://...)
  safe = safe.replace(
    /\[([^\]]+)\]\((https:\/\/[^)\s"'<>]+)\)/g,
    '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>',
  );
  // Bold **text**
  safe = safe.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  // Italic *text*
  safe = safe.replace(/(^|[^*])\*([^*\n]+)\*(?!\*)/g, '$1<em>$2</em>');
  return safe;
}

/** Converts pasted Markdown, Word text, or mixed long-form content into clean CMS safe HTML. */
export function convertLongFormTextToSafeCmsHtml(input: string): string {
  const trimmed = input.trim();
  if (!trimmed) return '';

  // If the input already contains structural CMS HTML tags, sanitize and return cleanly.
  if (/<(?:h2|h3|p|ul|ol|blockquote)\b/i.test(trimmed)) {
    return sanitizeCmsSafeHtml(trimmed);
  }

  const lines = trimmed.replace(/\r\n/g, '\n').split('\n');
  const htmlParts: string[] = [];
  let listType: 'ul' | 'ol' | null = null;
  let tableBuffer: string[] = [];

  const flushList = () => {
    if (listType) {
      htmlParts.push(`</${listType}>`);
      listType = null;
    }
  };

  const flushTable = () => {
    if (!tableBuffer.length) return;
    const cleanedRows = tableBuffer
      .map((row) =>
        row
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((cell) => escapeInlineTextForCms(cell.trim())),
      )
      .filter((cells) => cells.some(Boolean));
    // Remove markdown separator line like | --- | --- |
    const dataRows = cleanedRows.filter(
      (cells) => !cells.every((cell) => /^:?-{2,}:?$/.test(cell)),
    );
    if (dataRows.length >= 2) {
      const header = dataRows[0];
      const bodyRows = dataRows.slice(1);
      const rendered = [
        `| ${header.join(' | ')} |`,
        `| ${header.map(() => '---').join(' | ')} |`,
        ...bodyRows.map((cells) => `| ${cells.join(' | ')} |`),
      ].join('<br>');
      htmlParts.push(`<p>${rendered}</p>`);
    } else if (dataRows.length === 1) {
      htmlParts.push(`<p>${dataRows[0].join(' — ')}</p>`);
    }
    tableBuffer = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      flushTable();
      continue;
    }

    // Markdown pipe table row
    if (line.startsWith('|') && line.includes('|', 1)) {
      flushList();
      tableBuffer.push(line);
      continue;
    }
    flushTable();

    // Horizontal rule
    if (/^[-_*=]{3,}$/.test(line)) {
      flushList();
      continue;
    }

    // Headings
    const h2Match = line.match(/^#{1,2}\s+(.+)$/);
    if (h2Match) {
      flushList();
      htmlParts.push(`<h2>${formatInlineMarkdownToSafeHtml(h2Match[1].trim())}</h2>`);
      continue;
    }
    const h3Match = line.match(/^###\s+(.+)$/);
    if (h3Match) {
      flushList();
      htmlParts.push(`<h3>${formatInlineMarkdownToSafeHtml(h3Match[1].trim())}</h3>`);
      continue;
    }
    const h4Match = line.match(/^#{4,6}\s+(.+)$/);
    if (h4Match) {
      flushList();
      htmlParts.push(`<h4>${formatInlineMarkdownToSafeHtml(h4Match[1].trim())}</h4>`);
      continue;
    }

    // Blockquote / callout
    const quoteMatch = line.match(/^>\s*(.+)$/);
    if (quoteMatch) {
      flushList();
      htmlParts.push(`<blockquote><p>${formatInlineMarkdownToSafeHtml(quoteMatch[1].trim())}</p></blockquote>`);
      continue;
    }

    // Bullet item
    const bulletMatch = line.match(/^(?:[-*•▪●◆])\s+(.+)$/);
    if (bulletMatch) {
      if (listType !== 'ul') {
        flushList();
        listType = 'ul';
        htmlParts.push('<ul>');
      }
      htmlParts.push(`<li>${formatInlineMarkdownToSafeHtml(bulletMatch[1].trim())}</li>`);
      continue;
    }

    // Numbered list item (1. / ١- / 2))
    const orderedMatch = line.match(/^(?:[0-9]+|[٠-٩]+)[.)\-]\s+(.+)$/);
    if (orderedMatch) {
      if (listType !== 'ol') {
        flushList();
        listType = 'ol';
        htmlParts.push('<ol>');
      }
      htmlParts.push(`<li>${formatInlineMarkdownToSafeHtml(orderedMatch[1].trim())}</li>`);
      continue;
    }

    // Regular paragraph (promote Golden Rule / Warning lines into callout blockquotes)
    flushList();
    if (/^(?:القاعدة الذهبية|ملاحظة حاسمة|تنبيه جوهري|الخلاصة الذهبية|Golden Rule|Important Note)\s*[:：]/i.test(line)) {
      htmlParts.push(`<blockquote><p>${formatInlineMarkdownToSafeHtml(line)}</p></blockquote>`);
    } else {
      htmlParts.push(`<p>${formatInlineMarkdownToSafeHtml(line)}</p>`);
    }
  }

  flushList();
  flushTable();

  return sanitizeCmsSafeHtml(htmlParts.join('\n'));
}

export function stripHtmlToPlainText(body: string): string {
  return body
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|h2|h3|h4|li|blockquote)>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim();
}

export function countArticleWords(body: string): number {
  const plain = stripHtmlToPlainText(body);
  if (!plain) return 0;
  return plain.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingMinutes(body: string): number {
  const words = countArticleWords(body);
  return Math.max(1, Math.ceil(words / 200));
}

export function countArticleSections(body: string): number {
  const matches = body.match(/<h2\b[^>]*>/gi);
  return matches ? matches.length : 0;
}

function tryParsePipeTableParagraph(innerHtml: string): { headers: string[]; rows: string[][] } | null {
  const normalized = innerHtml
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, '')
    .trim();
  const lines = normalized
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2 || !lines.every((line) => line.startsWith('|') && line.endsWith('|'))) {
    return null;
  }
  const parsed = lines
    .map((line) =>
      line
        .slice(1, -1)
        .split('|')
        .map((cell) => cell.trim()),
    )
    .filter((cells) => !cells.every((cell) => /^:?-{2,}:?$/.test(cell)));
  if (parsed.length < 2 || parsed[0].length < 2) return null;
  const colCount = parsed[0].length;
  return {
    headers: parsed[0],
    rows: parsed.slice(1).map((row) =>
      Array.from({ length: colCount }, (_, idx) => row[idx] ?? ''),
    ),
  };
}

function stripOuterTagsKeepInline(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?p>/gi, '')
    .trim();
}

/** Parse CMS HTML body into visual editable section cards. */
export function parseBodyToSections(body: string, defaultIntroTitle = 'المقدمة'): CmsArticleSectionDraft[] {
  const cleaned = body.trim();
  if (!cleaned) {
    return [
      {
        id: nextDraftId('sec'),
        title: defaultIntroTitle,
        blocks: [{ id: nextDraftId('blk'), kind: 'paragraph', text: '' }],
      },
    ];
  }

  // Match top-level allowed block elements in order.
  const tokenRegex =
    /<h2\b[^>]*>([\s\S]*?)<\/h2>|<h3\b[^>]*>([\s\S]*?)<\/h3>|<h4\b[^>]*>([\s\S]*?)<\/h4>|<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>|<ul\b[^>]*>([\s\S]*?)<\/ul>|<ol\b[^>]*>([\s\S]*?)<\/ol>|<p\b[^>]*>([\s\S]*?)<\/p>/gi;

  const sections: CmsArticleSectionDraft[] = [];
  let current: CmsArticleSectionDraft | null = null;
  let lastIndex = 0;

  const ensureSection = () => {
    if (!current) {
      current = { id: nextDraftId('sec'), title: defaultIntroTitle, blocks: [] };
      sections.push(current);
    }
    return current;
  };

  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(cleaned)) !== null) {
    const leadingText = cleaned.slice(lastIndex, match.index).replace(/<[^>]+>/g, '').trim();
    if (leadingText) {
      ensureSection().blocks.push({
        id: nextDraftId('blk'),
        kind: 'paragraph',
        text: leadingText,
      });
    }
    lastIndex = tokenRegex.lastIndex;

    const [, h2, h3, h4, quote, ul, ol, p] = match;
    if (h2 !== undefined) {
      current = {
        id: nextDraftId('sec'),
        title: stripHtmlToPlainText(h2),
        blocks: [],
      };
      sections.push(current);
    } else if (h3 !== undefined) {
      ensureSection().blocks.push({
        id: nextDraftId('blk'),
        kind: 'subheading',
        text: stripHtmlToPlainText(h3),
      });
    } else if (h4 !== undefined) {
      ensureSection().blocks.push({
        id: nextDraftId('blk'),
        kind: 'card_title',
        text: stripHtmlToPlainText(h4),
      });
    } else if (quote !== undefined) {
      ensureSection().blocks.push({
        id: nextDraftId('blk'),
        kind: 'callout',
        text: stripOuterTagsKeepInline(quote),
      });
    } else if (ul !== undefined || ol !== undefined) {
      const rawList = ul ?? ol ?? '';
      const items = Array.from(rawList.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)).map((m) =>
        stripOuterTagsKeepInline(m[1]),
      );
      ensureSection().blocks.push({
        id: nextDraftId('blk'),
        kind: ul !== undefined ? 'bullets' : 'numbered',
        text: items.join('\n'),
        items,
      });
    } else if (p !== undefined) {
      const table = tryParsePipeTableParagraph(p);
      if (table) {
        ensureSection().blocks.push({
          id: nextDraftId('blk'),
          kind: 'table',
          text: '',
          tableHeaders: table.headers,
          tableRows: table.rows,
        });
      } else {
        ensureSection().blocks.push({
          id: nextDraftId('blk'),
          kind: 'paragraph',
          text: stripOuterTagsKeepInline(p),
        });
      }
    }
  }

  const trailing = cleaned.slice(lastIndex).replace(/<[^>]+>/g, '').trim();
  if (trailing) {
    ensureSection().blocks.push({
      id: nextDraftId('blk'),
      kind: 'paragraph',
      text: trailing,
    });
  }

  if (sections.length === 0) {
    return [
      {
        id: nextDraftId('sec'),
        title: defaultIntroTitle,
        blocks: [{ id: nextDraftId('blk'), kind: 'paragraph', text: cleaned }],
      },
    ];
  }

  return sections;
}

/** Serialize visual section cards back into canonical safe CMS HTML. */
export function serializeSectionsToBody(sections: CmsArticleSectionDraft[]): string {
  const parts: string[] = [];

  for (const section of sections) {
    const title = section.title.trim();
    if (title) {
      parts.push(`<h2>${escapeInlineTextForCms(title)}</h2>`);
    }
    for (const block of section.blocks) {
      if (block.kind === 'subheading') {
        const text = block.text.trim();
        if (text) parts.push(`<h3>${escapeInlineTextForCms(text)}</h3>`);
      } else if (block.kind === 'card_title') {
        const text = block.text.trim();
        if (text) parts.push(`<h4>${escapeInlineTextForCms(text)}</h4>`);
      } else if (block.kind === 'paragraph') {
        const text = block.text.trim();
        if (text) {
          const safe = sanitizeCmsSafeHtml(text).replace(/\n+/g, '<br>');
          parts.push(`<p>${safe}</p>`);
        }
      } else if (block.kind === 'callout') {
        const text = block.text.trim();
        if (text) {
          const safe = sanitizeCmsSafeHtml(text).replace(/\n+/g, '<br>');
          parts.push(`<blockquote><p>${safe}</p></blockquote>`);
        }
      } else if (block.kind === 'bullets' || block.kind === 'numbered') {
        const lines = (block.items ?? block.text.split('\n'))
          .map((item) => item.trim())
          .filter(Boolean);
        if (lines.length) {
          const tag = block.kind === 'bullets' ? 'ul' : 'ol';
          const lis = lines.map((item) => `<li>${sanitizeCmsSafeHtml(item)}</li>`).join('');
          parts.push(`<${tag}>${lis}</${tag}>`);
        }
      } else if (block.kind === 'table') {
        const headers = (block.tableHeaders ?? []).map((h) => escapeInlineTextForCms(h.trim() || '—'));
        const rows = (block.tableRows ?? []).filter((row) => row.some((cell) => cell.trim()));
        if (headers.length >= 2 && rows.length >= 1) {
          const tableLines = [
            `| ${headers.join(' | ')} |`,
            `| ${headers.map(() => '---').join(' | ')} |`,
            ...rows.map((row) => {
              const cells = Array.from({ length: headers.length }, (_, idx) =>
                escapeInlineTextForCms((row[idx] ?? '').trim() || '—'),
              );
              return `| ${cells.join(' | ')} |`;
            }),
          ];
          parts.push(`<p>${tableLines.join('<br>')}</p>`);
        }
      }
    }
  }

  return sanitizeCmsSafeHtml(parts.join('\n'));
}

export function buildStarterTemplateHtml(
  kind: 'study_guide' | 'article' | 'checklist',
  locale: 'ar' | 'en',
): string {
  if (locale === 'en') {
    if (kind === 'study_guide') {
      return [
        '<h2>1. Overview and Key Eligibility</h2>',
        '<p>Summarize who this guide is for, the main goal, and the core requirements.</p>',
        '<blockquote><p><strong>Golden Rule:</strong> Always check the official deadline before preparing documents.</p></blockquote>',
        '<h2>2. Requirements and Documents</h2>',
        '<ul><li>Valid passport or official ID</li><li>Academic certificate and transcript</li><li>Language test certificate if required</li></ul>',
        '<h2>3. Comparison Table</h2>',
        '<p>| Track | Target Group | Notes |<br>| --- | --- | --- |<br>| Primary Track | Undergraduate applicants | Direct submission |<br>| Postgraduate Track | Master and PhD applicants | Academic merit |</p>',
        '<h2>4. Step-by-Step Application Path</h2>',
        '<ol><li>Review eligibility criteria</li><li>Prepare certified documents</li><li>Submit before the official deadline</li></ol>',
      ].join('\n');
    }
    if (kind === 'checklist') {
      return [
        '<h2>1. Essential Documents Checklist</h2>',
        '<ul><li>Valid passport</li><li>Certified academic records</li><li>Personal photos</li></ul>',
        '<h2>2. Pre-Submission Verification</h2>',
        '<ol><li>Verify spelling of full name</li><li>Check PDF quality and file size</li><li>Save the confirmation receipt</li></ol>',
      ].join('\n');
    }
    return [
      '<h2>Introduction</h2>',
      '<p>Write a clear introduction explaining why this topic matters to students.</p>',
      '<h2>Main Takeaways</h2>',
      '<ul><li>First core point</li><li>Second core point</li></ul>',
      '<h2>Practical Conclusion</h2>',
      '<p>Summarize the next actionable step for the reader.</p>',
    ].join('\n');
  }

  if (kind === 'study_guide') {
    return [
      '<h2>١. نظرة عامة وشروط الأهلية</h2>',
      '<p>قدّم تعريفًا واضحًا ومباشرًا بموضوع الدليل والفئة المستهدفة وأهم الضوابط الأساسية.</p>',
      '<blockquote><p><strong>القاعدة الذهبية:</strong> راجع المواعيد الرسمية وشروط الجهة المانحة أولًا بأول قبل بدء تجهيز الملف.</p></blockquote>',
      '<h2>٢. المتطلبات والوثائق الأساسية</h2>',
      '<h3>أولًا: الوثائق المطلوبة للتقديم</h3>',
      '<ul><li>جواز سفر ساري المفعول أو وثيقة الهوية المعتمدة.</li><li>الشهادة الدراسية وكشف الدرجات المصدق.</li><li>إثبات اللغة أو الاختبارات المطلوبة بحسب المسار.</li></ul>',
      '<h2>٣. جدول مقارنة سريع</h2>',
      '<p>| المعيار | المسار الأول | المسار الثاني |<br>| --- | --- | --- |<br>| الفئة المستهدفة | خريجو الثانوية العامة | طلاب الدراسات العليا |<br>| آلية المفاضلة | المعدل والاختبار | المؤهل الأكاديمي السابق |</p>',
      '<h2>٤. خطوات التقديم بالترتيب</h2>',
      '<ol><li>التحقق من استيفاء جميع شروط الأهلية.</li><li>تجهيز الوثائق وترجمتها وتصديقها عند الحاجة.</li><li>إرسال الطلب قبل الموعد النهائي وحفظ نسخة PDF من الاستمارة.</li></ol>',
    ].join('\n');
  }
  if (kind === 'checklist') {
    return [
      '<h2>١. قائمة الوثائق الأساسية</h2>',
      '<ul><li>جواز السفر وصور شخصية حديثة.</li><li>الشهادات وكشوف الدرجات المعتمدة.</li><li>خطاب الدافع ورسائل التوصية.</li></ul>',
      '<h2>٢. مراجعة ما قبل الإرسال</h2>',
      '<ol><li>التأكد من تطابق الاسم اللاتيني مع جواز السفر.</li><li>مراجعة وضوح ملفات PDF وحجمها.</li><li>الاحتفاظ برقم الطلب ولقطات تأكيد الإرسال.</li></ol>',
    ].join('\n');
  }
  return [
    '<h2>مقدمة المقال</h2>',
    '<p>اكتب مقدمة مركزة توضح أهمية الموضوع وما الذي سيستفيد منه الطالب.</p>',
    '<h2>أبرز النقاط العملية</h2>',
    '<ul><li>النقطة الأولى مع شرح موجز وعملي.</li><li>النقطة الثانية مع مثال توضيحي.</li></ul>',
    '<h2>الخلاصة والتوصية</h2>',
    '<blockquote><p><strong>الخلاصة:</strong> لخّص الخطوة العملية الأهم التي ينبغي للطالب البدء بها الآن.</p></blockquote>',
  ].join('\n');
}
