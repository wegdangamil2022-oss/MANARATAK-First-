import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRightLeft,
  Award,
  BookOpen,
  Calculator,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ClipboardCheck,
  Compass,
  FileCheck,
  FileText,
  Globe,
  GraduationCap,
  Landmark,
  Languages,
  MapPin,
  PlaneTakeoff,
  Scale,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { CmsRichText } from '@manaratak/ui';
import { MajorSectionHeader } from './modal/MajorDetailPrimitives';
import { CulturalExchangeGovernoratesAccordion } from './CulturalExchangeGovernoratesAccordion';

type IconComp = React.ComponentType<{ className?: string }>;

interface ParsedBlock {
  kind: 'subheading' | 'card_title' | 'paragraph' | 'bullets' | 'numbered' | 'callout' | 'table';
  html?: string;
  text?: string;
  items?: string[];
  headers?: string[];
  rows?: string[][];
}

interface ParsedSection {
  id: string;
  title: string;
  blocks: ParsedBlock[];
  rawText: string;
}

function stripTags(value: string): string {
  return value
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function tryParsePipeTable(innerHtml: string): { headers: string[]; rows: string[][] } | null {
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
    rows: parsed.slice(1).map((row) => Array.from({ length: colCount }, (_, i) => row[i] ?? '—')),
  };
}

function parsePublishedSections(body: string): ParsedSection[] {
  if (!/<h2\b/i.test(body)) return [];

  const tokenRegex =
    /<h2\b[^>]*>([\s\S]*?)<\/h2>|<h3\b[^>]*>([\s\S]*?)<\/h3>|<h4\b[^>]*>([\s\S]*?)<\/h4>|<blockquote\b[^>]*>([\s\S]*?)<\/blockquote>|<ul\b[^>]*>([\s\S]*?)<\/ul>|<ol\b[^>]*>([\s\S]*?)<\/ol>|<p\b[^>]*>([\s\S]*?)<\/p>/gi;

  const sections: ParsedSection[] = [];
  let current: ParsedSection | null = null;
  let match: RegExpExecArray | null;

  while ((match = tokenRegex.exec(body)) !== null) {
    const [, h2, h3, h4, quote, ul, ol, p] = match;
    if (h2 !== undefined) {
      const title = stripTags(h2);
      current = {
        id: `cms-sec-${sections.length + 1}`,
        title,
        blocks: [],
        rawText: title,
      };
      sections.push(current);
      continue;
    }

    if (!current) {
      current = {
        id: `cms-sec-${sections.length + 1}`,
        title: 'مقدمة المقال',
        blocks: [],
        rawText: '',
      };
      sections.push(current);
    }

    if (h3 !== undefined) {
      const text = stripTags(h3);
      current.blocks.push({ kind: 'subheading', text });
      current.rawText += ' ' + text;
    } else if (h4 !== undefined) {
      const text = stripTags(h4);
      current.blocks.push({ kind: 'card_title', text });
      current.rawText += ' ' + text;
    } else if (quote !== undefined) {
      const cleanQuote = quote.replace(/<\/?p>/gi, '').trim();
      current.blocks.push({ kind: 'callout', html: cleanQuote });
      current.rawText += ' ' + stripTags(cleanQuote);
    } else if (ul !== undefined || ol !== undefined) {
      const rawList = ul ?? ol ?? '';
      const items = Array.from(rawList.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)).map((m) =>
        m[1].trim(),
      );
      if (items.length) {
        current.blocks.push({
          kind: ul !== undefined ? 'bullets' : 'numbered',
          items,
        });
        current.rawText += ' ' + items.map(stripTags).join(' ');
      }
    } else if (p !== undefined) {
      const table = tryParsePipeTable(p);
      if (table) {
        current.blocks.push({ kind: 'table', headers: table.headers, rows: table.rows });
        current.rawText += ' ' + table.headers.join(' ') + ' ' + table.rows.flat().join(' ');
      } else {
        current.blocks.push({ kind: 'paragraph', html: p.trim() });
        current.rawText += ' ' + stripTags(p);
      }
    }
  }

  return sections;
}

function pickSectionIcon(title: string): IconComp {
  if (/الأهلية|التعريف|منح التبادل/i.test(title)) return GraduationCap;
  if (/الفرق|الخارجية|المقارنة/i.test(title)) return ArrowRightLeft;
  if (/اختبار المفاضلة|الحاسبة|الوزن/i.test(title)) return Calculator;
  if (/الخارج|الصين|الدولية/i.test(title)) return Globe;
  if (/التسجيل|الوثائق|المستندات|مواد/i.test(title)) return ClipboardCheck;
  if (/قبل|بعد اختبار/i.test(title)) return Compass;
  if (/المجر|مصر|الجزائر|جامعة/i.test(title)) return Landmark;
  if (/الأمير محمد|التمويل|المزايا|المنحة/i.test(title)) return Award;
  if (/حصص|المحافظات|المقاعد|توزيع/i.test(title)) return Scale;
  if (/النتائج|التظلمات|تنبيه/i.test(title)) return ShieldAlert;
  if (/السفر|الإيفاد|ما بعد القبول/i.test(title)) return PlaneTakeoff;
  if (/كوبا|باكستان|الموقع/i.test(title)) return MapPin;
  return BookOpen;
}

function pickSubsectionIcon(title: string): IconComp {
  if (/الوثائق|التسجيل|استمارة|ملف/i.test(title)) return FileCheck;
  if (/التمويل|التغطية|المزايا|مخصصات|رسوم/i.test(title)) return Award;
  if (/المجر|مصر|الجزائر|كوبا|باكستان|الصين|جامعة|الأمير/i.test(title)) return Landmark;
  if (/اختبار|معادلة|الأركان|المفاضلة|درجة/i.test(title)) return Calculator;
  if (/التظلمات|استثناء|الخطأ|تحذير|تنبيه|ممنوع/i.test(title)) return ShieldAlert;
  if (/السفر|الوصول|التأشيرة|الإيفاد/i.test(title)) return PlaneTakeoff;
  if (/حصص|المحافظات|المقاعد|توزيع/i.test(title)) return Scale;
  if (/الأهلية|دفعتين|التخرج|السن|الشروط/i.test(title)) return ShieldCheck;
  if (/مواعيد|زمن|دورة|تاريخ/i.test(title)) return Calendar;
  if (/لغة|إنجليزية|تحضيرية/i.test(title)) return Languages;
  if (/المقارنة|الفرق|مسار/i.test(title)) return ArrowRightLeft;
  if (/طلاب|خريج|فئة/i.test(title)) return Users;
  if (/نصائح|خطوات|استعداد/i.test(title)) return Target;
  if (/المستندات|مواد|منهج/i.test(title)) return FileText;
  return BookOpen;
}

/** Exact IELTS sub-header icon badge (`w-6 h-6` Navy-to-Petrol rounded-md with crisp white icon) */
const SubheadingIconBadge: React.FC<{ icon: IconComp }> = ({ icon: Icon }) => (
  <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#142B5F] to-[#0E7C86] border border-[#0E7C86]/40 text-white inline-flex items-center justify-center shrink-0 shadow-2xs">
    <Icon className="w-3.5 h-3.5 text-white" />
  </span>
);

/** Exact IELTS Petrol diamond marker */
const PetrolDiamond: React.FC<{ inline?: boolean }> = ({ inline = false }) => (
  <span
    aria-hidden="true"
    className={`inline-block w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#38C6D4] shrink-0 ${
      inline ? 'align-middle ml-2' : 'mt-1.5'
    }`}
  />
);

/** Exact IELTS Petrol double-ring bullet dot (`w-3 h-3` ring + `w-1 h-1` inner Petrol dot) */
const PetrolDoubleDot: React.FC = () => (
  <span
    aria-hidden="true"
    className="inline-flex w-3 h-3 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 border-[1.5px] border-[#0E7C86] dark:border-[#38C6D4] items-center justify-center shrink-0 mt-1"
  >
    <span className="w-1 h-1 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
  </span>
);

/** Exact IELTS dual vertical bar accent (`w-[3px] h-3.5` navy/gold + `w-[3px] h-2.5` petrol) */
const IeltsDualBar: React.FC = () => (
  <span aria-hidden="true" className="inline-flex items-end gap-[2.5px] shrink-0">
    <span className="w-[3px] h-3.5 rounded-full bg-[#142B5F] dark:bg-[#DFC276]" />
    <span className="w-[3px] h-2.5 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
  </span>
);

const AccentRail: React.FC = () => (
  <span
    aria-hidden="true"
    className="pointer-events-none absolute top-2.5 bottom-2.5 right-0 w-[3px] rounded-l-full bg-[linear-gradient(180deg,#0E7C86_0%,#142B5F_100%)] dark:bg-[linear-gradient(180deg,#38C6D4_0%,#0E7C86_100%)]"
  />
);

function CohortEligibilityCheckerWidget() {
  const [checkGradYear, setCheckGradYear] = useState<string>('2026');
  return (
    <div className="rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 p-3 space-y-2.5 shadow-2xs w-full">
      <div className="flex items-center gap-1.5">
        <Sparkles className="w-3.5 h-3.5 text-[#142B5F] dark:text-[#DFC276] shrink-0" />
        <span className="text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
          فاحص أهليتك بحسب سنة التخرج (دورة 2027 كمثال):
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7]">سنة تخرجك:</span>
        {['2026', '2025', '2024', '2023'].map((yr) => {
          const isSelected = checkGradYear === yr;
          return (
            <button
              key={yr}
              type="button"
              onClick={() => setCheckGradYear(yr)}
              className={
                'px-2.5 py-1 rounded-lg text-[11.5px] font-bold transition-all border cursor-pointer leading-tight ' +
                (isSelected
                  ? 'bg-[#142B5F] text-white border-[#142B5F] shadow-2xs'
                  : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 text-[#203442] dark:text-[#DCE7F0] border-[#142B5F]/12 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/50')
              }
            >
              عام {yr}
            </button>
          );
        })}
      </div>
      <div className="pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[11.5px] sm:text-[12px] font-bold flex items-center gap-2">
        {checkGradYear === '2026' || checkGradYear === '2025' ? (
          <>
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#0E7C86] dark:text-[#38C6D4]" />
            <span className="text-[#0E7C86] dark:text-[#38C6D4]">
              أنت مؤهل! خريجو سنة {checkGradYear} هم ضمن أحدث دفعتين مقبولتين للمفاضلة العامة وفق المثال.
            </span>
          </>
        ) : (
          <>
            <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#142B5F] dark:text-[#DFC276]" />
            <span className="text-[#142B5F] dark:text-[#F1F5F9]">
              غير مشمول بالمفاضلة لحديثي التخرج لعام {checkGradYear}؛ فالشرط يقتصر على آخر دفعتين، ويُنصح بالتقديم على المنح الخارجية المباشرة.
            </span>
          </>
        )}
      </div>
    </div>
  );
}

function WeightedScoreCalculatorWidget() {
  const [calcHsGrade, setCalcHsGrade] = useState<number>(92);
  const [calcExamGrade, setCalcExamGrade] = useState<number>(85);
  const hsPart = calcHsGrade * 0.3;
  const examPart = calcExamGrade * 0.7;
  const total = hsPart + examPart;

  return (
    <div className="rounded-xl bg-white dark:bg-[#10264A] border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 p-3 space-y-2.5 shadow-2xs">
      <div className="flex items-center justify-between flex-wrap gap-1.5">
        <span className="text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-[#142B5F] dark:text-[#DFC276] shrink-0" />
          حاسبة نتيجة المفاضلة التفاعلية (احسب درجاتك الموزونة):
        </span>
        <span className="text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
          معادلة معتمدة (30% + 70%)
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px] font-bold">
            <span className="text-[#203442] dark:text-[#DCE7F0]">معدل الثانوية العامة (30%):</span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min="50"
                max="100"
                step="0.5"
                value={calcHsGrade}
                onChange={(e) => setCalcHsGrade(Math.min(100, Math.max(0, Number(e.target.value))))}
                className="w-14 px-1 py-0.5 text-center text-[11.5px] font-bold bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/15 dark:border-white/15 rounded text-[#142B5F] dark:text-[#F1F5F9]"
              />
              <span className="text-[#142B5F] dark:text-[#F1F5F9] text-[11.5px]">%</span>
            </div>
          </div>
          <input
            type="range"
            min="50"
            max="100"
            step="0.5"
            value={calcHsGrade}
            onChange={(e) => setCalcHsGrade(Number(e.target.value))}
            className="w-full accent-[#142B5F] cursor-pointer h-1.5"
          />
          <div className="text-[11px] text-[#5C707C] dark:text-[#9BB4C7] font-bold flex justify-between">
            <span>المساهمة الفعلية:</span>
            <strong className="text-[#142B5F] dark:text-[#F1F5F9]">{hsPart.toFixed(1)} درجة</strong>
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11.5px] font-bold">
            <span className="text-[#203442] dark:text-[#DCE7F0]">درجة اختبار المفاضلة (70%):</span>
            <div className="flex items-center gap-1">
              <input
                type="number"
                min="0"
                max="100"
                step="0.5"
                value={calcExamGrade}
                onChange={(e) => setCalcExamGrade(Math.min(100, Math.max(0, Number(e.target.value))))}
                className="w-14 px-1 py-0.5 text-center text-[11.5px] font-bold bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/15 dark:border-white/15 rounded text-[#0E7C86] dark:text-[#38C6D4]"
              />
              <span className="text-[#0E7C86] dark:text-[#38C6D4] text-[11.5px]">%</span>
            </div>
          </div>
          <input
            type="range"
            min="0"
            max="100"
            step="0.5"
            value={calcExamGrade}
            onChange={(e) => setCalcExamGrade(Number(e.target.value))}
            className="w-full accent-[#0E7C86] cursor-pointer h-1.5"
          />
          <div className="text-[11px] text-[#5C707C] dark:text-[#9BB4C7] font-bold flex justify-between">
            <span>المساهمة الفعلية:</span>
            <strong className="text-[#0E7C86] dark:text-[#38C6D4]">{examPart.toFixed(1)} درجة</strong>
          </div>
        </div>
      </div>

      <div className="pt-2.5 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex flex-col sm:flex-row items-center justify-between gap-2.5">
        <div>
          <span className="text-[11px] font-bold text-[#5C707C] dark:text-[#9BB4C7] block">
            النتيجة النهائية المركبة:
          </span>
          <div className="text-[18px] font-extrabold text-[#142B5F] dark:text-[#DFC276] leading-tight">
            {total.toFixed(1)}%
          </div>
        </div>
        <div className="w-full sm:w-48 space-y-0.5">
          <div className="h-2 w-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 rounded-full overflow-hidden flex">
            <svg
              className="w-full h-full"
              viewBox="0 0 100 1"
              preserveAspectRatio="none"
              role="img"
              aria-label={`الثانوية ${hsPart.toFixed(1)}% والاختبار ${examPart.toFixed(1)}%`}
            >
              <rect x={100 - Number(hsPart.toFixed(1))} width={hsPart.toFixed(1)} height="1" className="fill-[#142B5F]" />
              <rect
                x={100 - Number(hsPart.toFixed(1)) - Number(examPart.toFixed(1))}
                width={examPart.toFixed(1)}
                height="1"
                className="fill-[#0E7C86]"
              />
            </svg>
          </div>
          <div className="flex items-center justify-between text-[10.5px] text-[#5C707C] dark:text-[#9BB4C7] font-bold">
            <span>ثانوية ({hsPart.toFixed(1)}%)</span>
            <span>اختبار ({examPart.toFixed(1)}%)</span>
          </div>
        </div>
      </div>
    </div>
  );
}

interface PublishedRichArticleViewProps {
  body: string;
  title?: string;
}

/**
 * Renders live published CMS article HTML into the exact IELTS-aligned section cards,
 * quick navigation index, Petrol sub-heading badges, Frost boxes, gradient tables,
 * and Golden Rule callouts — strictly driven by the published DB body.
 */
export const PublishedRichArticleView: React.FC<PublishedRichArticleViewProps> = ({ body }) => {
  const sections = useMemo(() => parsePublishedSections(body), [body]);

  // Simple / short single-body published article (no <h2> sections): render clean IELTS card directly.
  if (sections.length === 0) {
    return (
      <div className="relative w-full bg-white dark:bg-[#10264A] rounded-2xl px-3 sm:px-4 md:px-5 py-3.5 sm:py-4 md:py-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] overflow-hidden mn-panel">
        <div className="absolute top-0 inset-x-0 h-[1.5px] bg-gradient-to-r from-transparent via-[#0E7C86]/45 dark:via-[#DFC276]/35 to-transparent" />
        <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-3 sm:p-3.5">
          <CmsRichText
            body={body}
            className="text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] space-y-2.5"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-3 sm:space-y-4 text-right font-['Cairo',sans-serif]" dir="rtl">
      {/* فهرس التنقل السريع بين الأقسام — بأسلوب الآيلتس والجوهرة البترولية */}
      {sections.length >= 3 && (
        <div className="relative w-full bg-white dark:bg-[#10264A] rounded-2xl px-2.5 sm:px-3.5 md:px-5 py-3.5 sm:py-4 md:py-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden space-y-3 mn-panel">
          <MajorSectionHeader
            icon={Compass}
            title="فهرس التنقل السريع بين الأقسام"
            subtitle={`${sections.length} قسمًا مرجعيًا — اختر أي قسم للانتقال المباشر`}
            className="mb-1"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 md:gap-2.5 items-stretch w-full">
            {sections.map((sec, idx) => (
              <button
                key={sec.id}
                type="button"
                onClick={() => {
                  const el = document.getElementById(sec.id);
                  if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }}
                className={`group h-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-white dark:hover:bg-[#152E56] border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/50 dark:hover:border-[#DFC276]/55 transition-all shadow-2xs text-right font-['Cairo',sans-serif] cursor-pointer w-full ${
                  sections.length % 3 === 1 && idx === sections.length - 1
                    ? 'sm:col-span-2 lg:col-span-3'
                    : ''
                }`}
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <PetrolDiamond />
                  <span className="text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#DFC276] transition-colors leading-[1.45] text-right flex-1">
                    {sec.title}
                  </span>
                </div>
                <ChevronLeft className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] opacity-80 group-hover:opacity-100 group-hover:-translate-x-0.5 transition-all shrink-0" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* أقسام المقال بنفس الترتيب الدقيق وبأسلوب مربعات وأيقونات وخطوط الآيلتس */}
      {sections.map((sec) => {
        const SectionIcon = pickSectionIcon(sec.title);
        const showCohortChecker =
          sec.rawText.includes('أحدث دفعتين') &&
          sec.rawText.includes('2026') &&
          sec.rawText.includes('2025');
        const showWeightedCalc =
          sec.rawText.includes('30%') &&
          sec.rawText.includes('70%') &&
          sec.rawText.includes('امتحان المفاضلة');
        const hasGovernoratesDataset =
          sec.rawText.includes('عدن') &&
          sec.rawText.includes('سقطرى') &&
          sec.rawText.includes('فئة الخارج');

        return (
          <div
            key={sec.id}
            id={sec.id}
            className="relative w-full bg-white dark:bg-[#10264A] rounded-2xl px-2.5 sm:px-3.5 md:px-5 py-3.5 sm:py-4 md:py-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden space-y-3 mn-panel"
          >
            <MajorSectionHeader icon={SectionIcon} title={sec.title} className="mb-1" />

            <div className="space-y-2.5 w-full">
              {sec.blocks.map((blk, blkIdx) => {
                if (blk.kind === 'subheading') {
                  const SubIcon = pickSubsectionIcon(blk.text ?? '');
                  return (
                    <div
                      key={blkIdx}
                      className={`flex items-center gap-2 ${blkIdx > 0 ? 'pt-2.5 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24' : ''}`}
                    >
                      <SubheadingIconBadge icon={SubIcon} />
                      <h3 className="text-[11.5px] sm:text-[12.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                        {blk.text}
                      </h3>
                    </div>
                  );
                }

                if (blk.kind === 'card_title') {
                  return (
                    <h4
                      key={blkIdx}
                      className="text-[11px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] flex items-center gap-2 pt-0.5"
                    >
                      <IeltsDualBar />
                      <span>{blk.text}</span>
                    </h4>
                  );
                }

                if (blk.kind === 'callout') {
                  return (
                    <div
                      key={blkIdx}
                      className="relative overflow-hidden p-3 pr-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#0E7C86]/25 dark:border-[#38C6D4]/25 shadow-2xs w-full"
                    >
                      <AccentRail />
                      <div className="flex items-start gap-2">
                        <PetrolDiamond />
                        <CmsRichText
                          body={blk.html ?? ''}
                          className="w-full text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify"
                        />
                      </div>
                    </div>
                  );
                }

                if (blk.kind === 'bullets' && blk.items) {
                  return (
                    <div
                      key={blkIdx}
                      className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-2.5 sm:p-3 shadow-2xs"
                    >
                      <ul className="space-y-2">
                        {blk.items.map((itemHtml, iIdx) => (
                          <li
                            key={iIdx}
                            className="rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 px-3 py-2 flex items-start gap-2 shadow-2xs"
                          >
                            <PetrolDoubleDot />
                            <CmsRichText
                              body={itemHtml}
                              className="text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85] text-justify flex-1"
                            />
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                }

                if (blk.kind === 'numbered' && blk.items) {
                  return (
                    <div
                      key={blkIdx}
                      className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-2.5 sm:p-3 shadow-2xs"
                    >
                      <ol className="space-y-2">
                        {blk.items.map((itemHtml, iIdx) => (
                          <li
                            key={iIdx}
                            className="rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 px-3 py-2 flex items-start gap-2.5 shadow-2xs"
                          >
                            <span className="w-5 h-5 rounded-md bg-gradient-to-br from-[#142B5F] to-[#0E7C86] dark:bg-[#142B5F] dark:border dark:border-[#DFC276]/40 text-white dark:text-[#DFC276] text-[10px] font-extrabold inline-flex items-center justify-center shrink-0 mt-0.5">
                              {iIdx + 1}
                            </span>
                            <CmsRichText
                              body={itemHtml}
                              className="text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85] text-justify flex-1"
                            />
                          </li>
                        ))}
                      </ol>
                    </div>
                  );
                }

                if (blk.kind === 'table' && blk.headers && blk.rows) {
                  // For the 22-governorates table inside the quotas section, render the interactive search/sort accordion!
                  if (hasGovernoratesDataset && blk.rows.length >= 20) {
                    return <CulturalExchangeGovernoratesAccordion key={blkIdx} />;
                  }
                  return (
                    <div
                      key={blkIdx}
                      className="overflow-x-auto no-scrollbar rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 shadow-[0_1px_4px_rgba(20,43,95,0.035)] bg-white dark:bg-[#0B1529]/70"
                    >
                      <table className="w-full min-w-[340px] text-right border-collapse">
                        <thead>
                          <tr className="bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] text-white text-[10.5px] sm:text-[11px] font-bold">
                            {blk.headers.map((head, hIdx) => (
                              <th
                                key={hIdx}
                                className="py-2 px-2.5 sm:px-3 border-l border-white/15 last:border-l-0"
                              >
                                {head}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#142B5F]/10 dark:divide-white/10 text-[10.5px] sm:text-[11.5px] font-bold">
                          {blk.rows.map((row, rIdx) => (
                            <tr
                              key={rIdx}
                              className={
                                rIdx % 2 === 0
                                  ? 'bg-white dark:bg-[#10264A]'
                                  : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70'
                              }
                            >
                              {row.map((cell, cIdx) => (
                                <td
                                  key={cIdx}
                                  className={`py-2 px-2.5 sm:px-3 border-l border-[#142B5F]/8 dark:border-[#7EAEE5]/22 last:border-l-0 leading-[1.8] ${
                                    cIdx === 0
                                      ? 'text-[#142B5F] dark:text-[#F1F5F9] font-extrabold'
                                      : 'text-[#142B5F]/90 dark:text-[#DCE8F2]'
                                  }`}
                                >
                                  {cell}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  );
                }

                // Default paragraph block in Frost inner card with Petrol diamond lead
                return (
                  <div
                    key={blkIdx}
                    className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-3 shadow-2xs w-full"
                  >
                    <div className="flex items-start gap-2">
                      <PetrolDiamond />
                      <CmsRichText
                        body={blk.html ?? ''}
                        className="w-full text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify flex-1"
                      />
                    </div>
                  </div>
                );
              })}

              {/* Interactive widgets triggered ONLY when the live published DB section contains the corresponding topic */}
              {showCohortChecker && <CohortEligibilityCheckerWidget />}
              {showWeightedCalc && <WeightedScoreCalculatorWidget />}
            </div>
          </div>
        );
      })}
    </div>
  );
};
