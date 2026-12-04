import React, { useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Briefcase,
  Building2,
  CalendarCheck,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Compass,
  ExternalLink,
  FileCheck,
  FileText,
  Globe,
  GraduationCap,
  Headphones,
  Heart,
  HelpCircle,
  Info,
  Languages,
  Laptop,
  Layers,
  MapPin,
  Mic,
  Monitor,
  PenTool,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Target,
  Users,
} from 'lucide-react';
import { useTranslation as usePublicTemplateTranslation } from '../../../i18n/I18nProvider';
import type { Exam, FavoriteToggleMeta } from '../types';
import { ExamVectorLogo } from './FeaturedExams';
import { getCanonicalExamCardTitle, getCanonicalExamSubtitle } from './ExamBranding';
import { MajorSectionHeader } from './modal/MajorDetailPrimitives';
import { ExamRelatedCoursesCard } from './ExamRelatedCoursesCard';
import {
  cleanExamSectionMarkdown,
  extractBoldFeatureBlocks,
  extractExamKeyValueRows,
  extractExamLinkCards,
  parseExamSubsections,
  splitExamFaqContent,
  type CalloutVariant,
  type ParsedFeatureCard,
  type ParsedSubsection,
} from './examGuideParser';

interface DynamicExamGuideViewProps {
  exam: Exam;
  onClose: () => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  onOpenCourse?: (courseSlugOrId: string) => void;
  onBrowseRelatedCourses?: (searchTerm: string) => void;
}

type IconComp = React.ComponentType<{ className?: string }>;

/**
 * Semantic section kind shared across ALL 5 international exam categories:
 *  - 16-section English & General Undergraduate Admission guides
 *  - 17-section Non-English Language guides
 *  - 19-section Graduate Admission guides
 *  - 22-section National & International Admission guides
 * Ensures EVERY single exam mirrors IELTS 1:1 regardless of numbering.
 */
type ExamSectionKind =
  | 'overview'
  | 'governance'
  | 'uses'
  | 'types'
  | 'eligibility'
  | 'recognition'
  | 'delivery'
  | 'structure'
  | 'sectionsQuestions'
  | 'scoring'
  | 'resultsInterpretation'
  | 'preparation'
  | 'centers'
  | 'fees'
  | 'registration'
  | 'testDay'
  | 'accessibility'
  | 'results'
  | 'retake'
  | 'combinedFaqSources'
  | 'faq'
  | 'sources'
  | 'notes'
  | 'generic';

function classifyExamSectionKind(title: string, num: number): ExamSectionKind {
  const t = (title || '').trim();
  if (/نظرة عامة|معلومات الاختبار أو المؤهل الأساسية|overview/i.test(t)) return 'overview';
  if (/النظام التعليمي والجهات المنظمة|الحوكمة/i.test(t)) return 'governance';
  if (/استخدامات الاختبار|الغرض والاستخدامات|الفئات المستهدفة|مميزاته/i.test(t)) return 'uses';
  if (/أنواع الاختبار|أنواع اختبار|النسخة الحالية|العائلة والمسارات|مسارات|مستوياته وكيفية اختيار/i.test(t)) return 'types';
  if (/الأهلية والمتطلبات التعليمية/i.test(t)) return 'eligibility';
  if (/إعادة الاختبار والأسئلة الشائعة/i.test(t)) return 'combinedFaqSources';
  if (/الاعتراف|القبول الجامعي والتفضيلات|متطلبات التخصصات|متطلبات الجهات المستقبلة|متطلبات القبول|متطلبات الجامعات والمنح/i.test(t)) return 'recognition';
  if (/طرق تقديم الاختبار|طرق أداء الاختبار|نظام التكيف وواجهة الاختبار|المتطلبات التقنية/i.test(t)) return 'delivery';
  if (/هيكل الاختبار|بنية الاختبار|ومدته/i.test(t)) return 'structure';
  if (/أقسام الاختبار|أنواع الأسئلة|الاستدلال اللفظي|الاستدلال الكمي|المهارة الثالثة|المواد والمجالات|المناهج والمحتوى|التقييم المدرسي/i.test(t)) return 'sectionsQuestions';
  if (/دلالة النتائج|تفسير الدرجات|حساب النتيجة النهائية|مستويات الكفاءة والمقارنات/i.test(t)) return 'resultsInterpretation';
  if (/نظام الدرجات|التصحيح والتوحيد|تقييم الأداء/i.test(t)) return 'scoring';
  if (/المنح والتحضير والمصادر/i.test(t)) return 'sources';
  if (/التحضير للاختبار|التحضير لاختبار|الخطة الدراسية|المواد التدريبية/i.test(t)) return 'preparation';
  if (/الرسوم والدفع|التعديل والإلغاء|السياسات المالية/i.test(t) && !/التسجيل والحجز/i.test(t)) return 'fees';
  if (/مراكز الاختبار|مراكز اختبار|المواعيد والدورات/i.test(t)) return 'centers';
  if (/التسجيل والحجز|التسجيل والمرشح الخاص/i.test(t)) return 'registration';
  if (/التسهيلات والظروف الخاصة/i.test(t)) return 'accessibility';
  if (/يوم الاختبار|التعليمات والتسهيلات|الأدوات والأمن/i.test(t)) return 'testDay';
  if (/إعادة الاختبار|مراجعة الدرجات/i.test(t)) return 'retake';
  if (/النتائج والشهادات|النتائج والتقارير|نتائج الاختبار/i.test(t)) return 'results';
  if (/الأسئلة الشائعة|faq/i.test(t)) return 'faq';
  if (/المصادر الرسمية|آخر التحديثات/i.test(t)) return 'sources';
  if (/^الملاحظات$/i.test(t)) return 'notes';

  const fallbackByNumber: ExamSectionKind[] = [
    'overview',
    'uses',
    'types',
    'recognition',
    'delivery',
    'structure',
    'sectionsQuestions',
    'scoring',
    'preparation',
    'centers',
    'registration',
    'testDay',
    'results',
    'retake',
    'faq',
    'sources',
  ];
  return fallbackByNumber[num - 1] ?? 'generic';
}

const SECTION_KIND_ICONS: Record<ExamSectionKind, IconComp> = {
  overview: BookOpen,
  governance: Building2,
  uses: Compass,
  types: Layers,
  eligibility: ShieldCheck,
  recognition: Globe,
  delivery: Monitor,
  structure: Clock,
  sectionsQuestions: BookOpen,
  scoring: BarChart3,
  resultsInterpretation: Award,
  preparation: GraduationCap,
  centers: MapPin,
  fees: CalendarCheck,
  registration: CalendarCheck,
  testDay: ShieldAlert,
  accessibility: Heart,
  results: FileCheck,
  retake: Layers,
  combinedFaqSources: HelpCircle,
  faq: HelpCircle,
  sources: Globe,
  notes: Info,
  generic: FileText,
};

const SEMANTIC_ICONS: Array<{ match: RegExp; icon: IconComp }> = [
  { match: /الاستماع|فهم المسموع|listening|hörverstehen|compréhension.*orale/i, icon: Headphones },
  { match: /القراءة|المقروء|المفردات|فهم المقروء|reading|leseverstehen|compréhension.*écrite|vocabulary/i, icon: BookOpen },
  { match: /الكتابة|التعبير الكتابي|التراكيب|القواعد|writing|schriftlicher|production.*écrite|grammar/i, icon: PenTool },
  { match: /المحادثة|التحدث|الشفهي|التعبير الشفهي|speaking|mündlicher|production.*orale|life skills/i, icon: Mic },
  { match: /القبول الجامعي|الجامعات|الدراسة|بكالوريوس|ماجستير|دكتوراه|academic|تعليم عال/i, icon: GraduationCap },
  { match: /المنح|الابتعاث|الجوائز|scholarship|award/i, icon: Award },
  { match: /العمل|الوظائف|المهني|التوظيف|التدريب|الصحي|الطبي|الأعمال|career|work|business|general/i, icon: Briefcase },
  { match: /الهجرة|التأشير|الإقامة|الجنسية|الاعتراف|الدول|العالم|ukvi|recognition|global|سفر/i, icon: Globe },
  { match: /التسجيل المهني|الترخيص|شهادات|نتائج|تقرير|تحقق|صلاحية|دبلوم|certificate|results|licensed/i, icon: FileCheck },
  { match: /اللغة|التسكين|التحضير|التبادل|بدائل|بديل|cefr|language/i, icon: Languages },
  { match: /أونلاين|المنزل|الإنترنت|عن بُعد|online|home|remote/i, icon: Laptop },
  { match: /طرق تقديم|كمبيوتر|حوسب|تقني|أجهزة|كاميرا|رقمي|digital|delivery|computer/i, icon: Monitor },
  { match: /ورقي|paper/i, icon: FileText },
  { match: /أنواع|نسخ|مستويات|وحدات|variants|types|levels|modules/i, icon: Layers },
  { match: /هيكل|بنية|مدة|الوقت|زمن|structure|duration|timing/i, icon: Clock },
  { match: /درجات|تقييم|مقياس|score|scoring|band/i, icon: BarChart3 },
  { match: /فيمَ يُستخدم|لماذا يحتاج|استخدامات|متى يكون|خطط|خطة|تدريب|هدف|preparation|target/i, icon: Target },
  { match: /مراكز|مدن|مواعيد|رسوم|سعر|تكلفة|دفع|centers|fees/i, icon: MapPin },
  { match: /تسجيل|حجز|مالية|خطوات|إلغاء|استرداد|تعديل|registration|booking/i, icon: CalendarCheck },
  { match: /أخطاء|تنبيه|تحذير|تحديات|ممنوعات|فروق|مقارنة|mistakes|warning/i, icon: ShieldAlert },
  { match: /يوم الاختبار|تعليمات|هوية|أمن|خصوصية|نزاهة|test day|security|selt/i, icon: ShieldCheck },
  { match: /تسهيلات|إعاقة|طبية|health|medical/i, icon: Heart },
  { match: /الفئات|الطلاب|المدارس|الأطفال|اليافعين|الناشئة|schools|young|primary|junior/i, icon: Users },
  { match: /مؤسسات|جهات|هيئات|جهة|organization|provider/i, icon: Building2 },
  { match: /أسئلة شائعة|ما هو|ما هي|هل |faq/i, icon: HelpCircle },
  { match: /مصادر رسمية|روابط|مواقع|تحديثات|sources|links/i, icon: Globe },
  { match: /مميزات|مزايا|كيف تختار|uses|benefits/i, icon: Compass },
  { match: /نظرة عامة|معلومات سريعة|overview/i, icon: Info },
];

function iconForHeading(title: string, fallback: IconComp = Sparkles): IconComp {
  const found = SEMANTIC_ICONS.find((entry) => entry.match.test(title || ''));
  return found ? found.icon : fallback;
}

/** Exact IELTS double-dot teal bullet marker (`w-3 h-3` ring + `w-1 h-1` dot). */
const IeltsDoubleDot: React.FC<{ inline?: boolean }> = ({ inline = false }) => (
  <span
    aria-hidden="true"
    className={`inline-flex w-3 h-3 rounded-full bg-[#0E7C86]/12 dark:bg-[#38C6D4]/15 border-[1.5px] border-[#0E7C86] dark:border-[#38C6D4] items-center justify-center shrink-0 ${
      inline ? 'align-middle ml-1.5' : 'mt-1'
    }`}
  >
    <span className="w-1 h-1 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
  </span>
);

/** Exact IELTS dual vertical bar accent (`w-[3px] h-3.5` navy/gold + `w-[3px] h-2.5` teal). */
const IeltsDualBar: React.FC = () => (
  <span aria-hidden="true" className="inline-flex items-end gap-[2.5px] shrink-0">
    <span className="w-[3px] h-3.5 rounded-full bg-[#142B5F] dark:bg-[#DFC276]" />
    <span className="w-[3px] h-2.5 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4]" />
  </span>
);

/** Exact IELTS rotated teal diamond inline marker. */
const IeltsDiamond: React.FC = () => (
  <span
    aria-hidden="true"
    className="inline-block w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#38C6D4] align-middle ml-2 shrink-0"
  />
);

/** Exact IELTS teal circular check badge. */
const IeltsCheckBadge: React.FC<{ size?: 'sm' | 'md' }> = ({ size = 'sm' }) =>
  size === 'md' ? (
    <span
      aria-hidden="true"
      className="w-4 h-4 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4] text-white dark:text-[#0A1326] flex items-center justify-center shrink-0"
    >
      <Check className="w-2.5 h-2.5 stroke-[3]" />
    </span>
  ) : (
    <span
      aria-hidden="true"
      className="inline-flex w-3.5 h-3.5 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4] text-white dark:text-[#0A1326] items-center justify-center align-middle ml-1.5 shrink-0"
    >
      <Check className="w-2.5 h-2.5 stroke-[3]" />
    </span>
  );

function friendlyHostLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return 'المصدر الرسمي';
  }
}

/** Renders inline `**bold**`, `` `code` ``, `[label](url)`, and bare `https://...` cleanly as IELTS pills. */
const InlineRichText: React.FC<{ text: string }> = ({ text }) => {
  const tokens = useMemo(() => {
    const out: Array<
      | { t: 'text'; v: string }
      | { t: 'bold'; v: string }
      | { t: 'code'; v: string }
      | { t: 'link'; label: string; url: string }
    > = [];
    const re = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\[[^\]]+\]\(https?:\/\/[^\s)]+\)|https?:\/\/[^\s)\]>،؛"'`]+)/g;
    let last = 0;
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      if (m.index > last) out.push({ t: 'text', v: text.slice(last, m.index) });
      const raw = m[0];
      if (raw.startsWith('**')) {
        out.push({ t: 'bold', v: raw.slice(2, -2) });
      } else if (raw.startsWith('`')) {
        out.push({ t: 'code', v: raw.slice(1, -1) });
      } else if (raw.startsWith('[')) {
        const lm = raw.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
        if (lm) out.push({ t: 'link', label: lm[1], url: lm[2] });
        else out.push({ t: 'text', v: raw });
      } else {
        const cleanUrl = raw.replace(/[.,;:]+$/, '');
        out.push({ t: 'link', label: friendlyHostLabel(cleanUrl), url: cleanUrl });
      }
      last = m.index + raw.length;
    }
    if (last < text.length) out.push({ t: 'text', v: text.slice(last) });
    return out;
  }, [text]);

  return (
    <>
      {tokens.map((tok, idx) => {
        if (tok.t === 'bold') {
          return (
            <strong key={idx} className="font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
              {tok.v}
            </strong>
          );
        }
        if (tok.t === 'code') {
          return (
            <code
              key={idx}
              dir="ltr"
              className="rounded bg-[#142B5F]/8 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-[#142B5F] dark:text-[#DFC276]"
            >
              {tok.v}
            </code>
          );
        }
        if (tok.t === 'link') {
          return (
            <a
              key={idx}
              href={tok.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md bg-[#0E7C86]/10 border border-[#0E7C86]/40 text-[#0E7C86] dark:text-[#38C6D4] text-[9.5px] font-bold hover:border-[#0E7C86] transition-colors align-middle"
            >
              <span>{tok.label}</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" />
            </a>
          );
        }
        return <React.Fragment key={idx}>{tok.v}</React.Fragment>;
      })}
    </>
  );
};

/** Exact IELTS Sub-header (`w-6 h-6` navy-petrol rounded-md icon + bold heading). */
const IeltsSubHeader: React.FC<{ title: string; icon?: IconComp }> = ({ title, icon }) => {
  const Icon = icon ?? iconForHeading(title);
  return (
    <div className="flex items-center gap-2">
      <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#142B5F] to-[#0E7C86] border border-[#0E7C86]/40 text-white flex items-center justify-center shrink-0 shadow-2xs">
        <Icon className="w-3.5 h-3.5 text-white" />
      </span>
      <h3 className="text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
        {title}
      </h3>
    </div>
  );
};

/** Exact IELTS Callout Box matching ExamDetailModal.tsx (`accent` / `check` / `diamond`). */
const IeltsCalloutBox: React.FC<{
  title: string;
  body: string;
  variant?: CalloutVariant;
}> = ({ title, body, variant = 'accent' }) => {
  if (variant === 'check') {
    return (
      <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 shadow-2xs w-full overflow-hidden">
        <div className="flex items-center gap-2 mb-1.5">
          <IeltsCheckBadge size="md" />
          <h3 className="text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
            {title}
          </h3>
        </div>
        <p className="w-full text-[10.5px] sm:text-[11px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify">
          <InlineRichText text={body} />
        </p>
      </div>
    );
  }

  if (variant === 'diamond') {
    return (
      <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 shadow-2xs w-full overflow-hidden">
        <p className="w-full text-[10.5px] sm:text-[11px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify">
          <IeltsDiamond />
          <strong className="font-extrabold text-[#142B5F] dark:text-[#F1F5F9] ml-1">{title}:</strong>
          <InlineRichText text={body} />
        </p>
      </div>
    );
  }

  return (
    <div className="relative rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 pr-3.5 shadow-2xs w-full overflow-hidden">
      <span className="pointer-events-none absolute top-3 bottom-3 right-0 w-[2.5px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#34BFC9] dark:to-[#142B5F]" />
      <div className="flex items-center gap-2 mb-1.5">
        <IeltsDualBar />
        <h3 className="text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
          {title}
        </h3>
      </div>
      <p className="w-full text-[10.5px] sm:text-[11px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify">
        <InlineRichText text={body} />
      </p>
    </div>
  );
};

/** Exact IELTS Section 2 Uses 2-Row Horizontal Swipeable Icon-Badged Cards Grid (ExamDetailModal.tsx L3118-3182). */
const IeltsUsesSwipeGrid: React.FC<{ items: ParsedFeatureCard[] }> = ({ items }) => {
  const useTwoRowSwipe = items.length >= 3;
  return (
    <div
      className={
        useTwoRowSwipe
          ? 'grid grid-rows-2 grid-flow-col auto-cols-[84%] sm:auto-cols-[260px] md:grid-rows-none md:grid-flow-row md:grid-cols-2 lg:grid-cols-3 md:auto-cols-auto gap-2 md:gap-3 overflow-x-auto md:overflow-visible pb-1.5 md:pb-0 mn-gold-scroll snap-x snap-mandatory items-stretch w-full'
          : 'grid grid-cols-1 sm:grid-cols-2 gap-2 md:gap-3 w-full'
      }
    >
      {items.map((item, idx) => {
        const UseIcon = iconForHeading(item.title, Sparkles);
        return (
          <div
            key={`${item.title}-${idx}`}
            className="snap-start rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 md:p-3.5 overflow-hidden flex flex-col justify-start h-full shadow-2xs"
          >
            <div className="flex items-center gap-2 mb-1.5 shrink-0">
              <span className="w-5 h-5 rounded-md bg-[#0E7C86] border border-[#142B5F] flex items-center justify-center shrink-0">
                <UseIcon className="w-2.5 h-2.5 text-white" />
              </span>
              <h4 className="text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug truncate">
                {item.title}
              </h4>
            </div>
            <p className="w-full text-[10.5px] sm:text-[11px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.8] text-justify">
              <InlineRichText text={item.body} />
            </p>
          </div>
        );
      })}
    </div>
  );
};

/** Exact IELTS Section 3 Horizontal Snap Exam Types Cards Row (ExamDetailModal.tsx L3250-3302). */
const IeltsTypeCardsRow: React.FC<{ items: ParsedFeatureCard[] }> = ({ items }) => (
  <div className="flex items-stretch gap-2 overflow-x-auto pb-1.5 mn-gold-scroll snap-x snap-mandatory md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-3 md:overflow-visible md:pb-0 w-full">
    {items.map((item, idx) => {
      const fallbackIcon = [GraduationCap, Briefcase, ShieldCheck, Mic][idx % 4] || Layers;
      const TypeIcon = iconForHeading(item.title, fallbackIcon);
      return (
        <div
          key={`${item.title}-${idx}`}
          className="snap-start shrink-0 w-[82%] sm:w-[265px] md:w-full rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 md:p-3.5 overflow-hidden flex flex-col justify-start shadow-2xs"
        >
          <div className="flex items-center gap-2 mb-1.5 shrink-0">
            <span className="w-5 h-5 rounded-md bg-[#0E7C86] border border-[#142B5F] flex items-center justify-center shrink-0">
              <TypeIcon className="w-2.5 h-2.5 text-white" />
            </span>
            <h4 className="text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug line-clamp-2">
              {item.title}
            </h4>
          </div>
          <div className="flex-1 max-h-[168px] md:max-h-none overflow-y-auto md:overflow-visible no-scrollbar">
            <p className="w-full text-[10.5px] sm:text-[11px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.8] text-justify">
              <InlineRichText text={item.body} />
            </p>
          </div>
        </div>
      );
    })}
  </div>
);

/** Exact IELTS Section 9 2x2 Dual-Bar Skill Training Cards Grid (ExamDetailModal.tsx L4566-4603). */
const IeltsDualBarCardsGrid: React.FC<{ items: ParsedFeatureCard[] }> = ({ items }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 w-full">
    {items.map((item, idx) => (
      <div
        key={`${item.title}-${idx}`}
        className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 space-y-1.5 overflow-hidden shadow-2xs flex flex-col"
      >
        <div className="flex items-center gap-1.5">
          <IeltsDualBar />
          <h4 className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
            {item.title}
          </h4>
        </div>
        <p className="w-full text-[10px] sm:text-[10.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85] text-justify flex-1">
          <InlineRichText text={item.body} />
        </p>
      </div>
    ))}
  </div>
);

/** Exact IELTS Unified Divided Labeled List (`بدون مربع داخل مربع` — ExamDetailModal.tsx L3910-3951). */
const IeltsUnifiedLabeledList: React.FC<{ items: ParsedFeatureCard[] }> = ({ items }) => (
  <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 overflow-hidden shadow-2xs divide-y divide-[#142B5F]/8 dark:divide-white/8 w-full">
    {items.map((item, idx) => (
      <div key={`${item.title}-${idx}`} className="py-1.5 first:pt-0 last:pb-0 w-full">
        <p className="w-full text-[10px] sm:text-[10.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.8] text-justify">
          <IeltsDoubleDot inline />
          <strong className="font-extrabold text-[#142B5F] dark:text-[#F1F5F9] ml-1">{item.title}:</strong>{' '}
          <InlineRichText text={item.body} />
        </p>
      </div>
    ))}
  </div>
);

/** Exact IELTS Quick-Info 2-Column Table (`العنصر | التفاصيل`, ExamDetailModal.tsx L3025-3050). */
const IeltsKeyValueTable: React.FC<{ rows: Array<{ label: string; value: string }> }> = ({ rows }) => (
  <div className="rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] overflow-hidden shadow-2xs font-['Cairo',sans-serif]">
    <div className="grid grid-cols-12 bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/24 items-center mn-inverse">
      <div className="col-span-4 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-white text-start border-l border-white/15">
        العنصر
      </div>
      <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[11px] sm:text-[11.5px] font-bold text-white text-start">
        التفاصيل
      </div>
    </div>
    <div className="divide-y divide-[#142B5F]/8 dark:divide-white/8">
      {rows.map((row, idx) => (
        <div
          key={`${row.label}-${idx}`}
          className="grid grid-cols-12 items-stretch odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#111E38] dark:even:bg-[#0B1529]/75 hover:bg-[#DDEFF2]/35 dark:hover:bg-[#152E56] transition-colors"
        >
          <div className="col-span-4 py-2.5 px-3 sm:px-4 text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9] border-l border-[#142B5F]/10 dark:border-[#7EAEE5]/24 flex items-center">
            {row.label}
          </div>
          <div className="col-span-8 py-2.5 px-3 sm:px-4 text-[10.5px] sm:text-[11px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-relaxed flex items-center break-words">
            <InlineRichText text={row.value} />
          </div>
        </div>
      ))}
    </div>
  </div>
);

function extractPlainText(node: React.ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(extractPlainText).join('');
  if (React.isValidElement(node)) {
    const props = node.props as { children?: React.ReactNode };
    return extractPlainText(props.children);
  }
  return '';
}

/** Detects IELTS skill icon for Structure/Duration table cells (supports Language + Graduate + Admission skills). */
function getSkillBadgeIcon(text: string): IconComp | null {
  const clean = text.trim();
  if (!clean || clean.length > 65) return null;
  if (/(?:listening|الاستماع|فهم المسموع|hörverstehen|compréhension.*orale)/i.test(clean)) return Headphones;
  if (/(?:reading|verbal|القراءة|اللفظي|الاستدلال اللفظي|فهم المقروء|leseverstehen|compréhension.*écrite)/i.test(clean)) return BookOpen;
  if (/(?:writing|essay|analytical|الكتابة|المقال|التعبير الكتابي|schriftlicher|production.*écrite)/i.test(clean)) return PenTool;
  if (/(?:speaking|المحادثة|التحدث|التعبير الشفهي|mündlicher|production.*orale)/i.test(clean)) return Mic;
  if (/(?:quant|math|الكمي|الرياضيات|الاستدلال الكمي|الحساب)/i.test(clean)) return BarChart3;
  if (/(?:data insights|logical|logic|المنطق|تحليل البيانات|البيانات|الاستدلال المنطقي)/i.test(clean)) return Compass;
  if (/(?:science|physics|chemistry|biology|العلوم|الفيزياء|الكيمياء|الأحياء|الطبي)/i.test(clean)) return Sparkles;
  return null;
}

/**
 * Core Markdown fragment renderer styled 1:1 with ExamDetailModal.tsx:
 *  - Unified `#F6F8FA` `divide-y` list boxes with double-dot teal markers (NO boxed-tile clutter)
 *  - Exact IELTS gradient `<thead>` + `<tbody>` zebra striping + teal accent cells + skill badges
 *  - Bare surface mode (`bareSurface`) for rendering directly inside check-circle / accent callout cards (`بدون مربع داخل مربع`)
 */
const IeltsMarkdownFragment: React.FC<{
  content: string;
  sectionKind: ExamSectionKind;
  bareSurface?: boolean;
}> = ({ content, sectionKind, bareSurface = false }) => {
  const highlightSecondCol =
    sectionKind !== 'overview' &&
    [
      'types',
      'recognition',
      'structure',
      'scoring',
      'resultsInterpretation',
      'centers',
      'fees',
      'registration',
      'results',
    ].includes(sectionKind);
  const attachSkillBadges = sectionKind === 'structure';

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        h1: ({ children }) => <IeltsSubHeader title={extractPlainText(children)} />,
        h2: ({ children }) => (
          <div className="pt-2.5 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 first:border-t-0 first:pt-0">
            <IeltsSubHeader title={extractPlainText(children)} />
          </div>
        ),
        h3: ({ children }) => (
          <div className="pt-2.5 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 first:border-t-0 first:pt-0">
            <IeltsSubHeader title={extractPlainText(children)} />
          </div>
        ),
        h4: ({ children }) => (
          <div className="flex items-center gap-1.5 pt-1.5">
            <IeltsDualBar />
            <h5 className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
              {children}
            </h5>
          </div>
        ),
        p: ({ children }) =>
          bareSurface ? (
            <p className="w-full text-[10.5px] sm:text-[11px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify">
              {children}
            </p>
          ) : (
            <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 shadow-2xs w-full overflow-hidden">
              <p className="w-full text-[10.5px] sm:text-[11px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify">
                {children}
              </p>
            </div>
          ),
        strong: ({ children }) => (
          <strong className="font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">{children}</strong>
        ),
        blockquote: ({ children }) => (
          <div className="relative rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 pr-3.5 shadow-2xs overflow-hidden space-y-1 [&>div]:bg-transparent [&>div]:border-0 [&>div]:p-0 [&>div]:shadow-none">
            <span className="pointer-events-none absolute top-3 bottom-3 right-0 w-[2.5px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#34BFC9] dark:to-[#142B5F]" />
            {children}
          </div>
        ),
        ul: ({ children }) =>
          bareSurface ? (
            <ul className="divide-y divide-[#142B5F]/8 dark:divide-white/8 w-full">{children}</ul>
          ) : (
            <ul className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 shadow-2xs divide-y divide-[#142B5F]/8 dark:divide-white/8 w-full overflow-hidden">
              {children}
            </ul>
          ),
        ol: ({ children }) =>
          bareSurface ? (
            <ol className="divide-y divide-[#142B5F]/8 dark:divide-white/8 w-full">{children}</ol>
          ) : (
            <ol className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 shadow-2xs divide-y divide-[#142B5F]/8 dark:divide-white/8 w-full overflow-hidden">
              {children}
            </ol>
          ),
        li: ({ children }) => (
          <li className="py-1.5 first:pt-0 last:pb-0 text-[10px] sm:text-[10.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.8] flex items-start gap-2 w-full [&>div]:bg-transparent [&>div]:border-0 [&>div]:p-0 [&>div]:shadow-none">
            <IeltsDoubleDot />
            <span className="min-w-0 flex-1 break-words text-justify">{children}</span>
          </li>
        ),
        table: ({ children }) => (
          <div className="w-full overflow-x-auto rounded-xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#10264A] shadow-2xs font-['Cairo',sans-serif]">
            <table className="w-full border-collapse text-start">{children}</table>
          </div>
        ),
        thead: ({ children }) => (
          <thead className="bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] text-white mn-inverse">
            {children}
          </thead>
        ),
        th: ({ children }) => (
          <th className="py-2.5 px-2.5 sm:px-3.5 text-[10.5px] sm:text-[11.5px] font-bold text-white bg-transparent border-l border-white/15 last:border-l-0 text-start">
            {children}
          </th>
        ),
        tbody: ({ children }) => (
          <tbody
            className={`divide-y divide-[#142B5F]/8 dark:divide-white/8 [&>tr:nth-child(odd)]:bg-white [&>tr:nth-child(even)]:bg-[#F6F8FA] dark:[&>tr:nth-child(odd)]:bg-[#111E38] dark:[&>tr:nth-child(even)]:bg-[#0B1529]/75 [&>tr>td:first-child]:text-[#142B5F] dark:[&>tr>td:first-child]:text-[#F1F5F9] ${
              highlightSecondCol
                ? '[&>tr>td:nth-child(2)]:text-[#0E7C86] dark:[&>tr>td:nth-child(2)]:text-[#38C6D4]'
                : ''
            }`}
          >
            {children}
          </tbody>
        ),
        tr: ({ children }) => (
          <tr className="hover:bg-[#DDEFF2]/35 dark:hover:bg-[#152E56] transition-colors">
            {children}
          </tr>
        ),
        td: ({ children }) => {
          const plain = attachSkillBadges ? extractPlainText(children) : '';
          const SkillIcon = attachSkillBadges ? getSkillBadgeIcon(plain) : null;
          return (
            <td className="py-2.5 px-2.5 sm:px-3.5 text-[10px] sm:text-[11px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] border-l border-[#142B5F]/10 dark:border-[#7EAEE5]/24 last:border-l-0 align-middle leading-snug">
              {SkillIcon ? (
                <div className="flex items-center gap-1.5">
                  <span className="w-5 h-5 rounded-md bg-[#0E7C86] border border-[#142B5F] flex items-center justify-center shrink-0">
                    <SkillIcon className="w-2.5 h-2.5 text-white" />
                  </span>
                  <span>{children}</span>
                </div>
              ) : (
                children
              )}
            </td>
          );
        },
        a: ({ href, children }) => (
          <a
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-md bg-[#0E7C86]/10 border border-[#0E7C86]/40 px-1.5 py-0.5 text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] hover:border-[#0E7C86] transition-colors align-middle break-all"
          >
            <span>{children}</span>
            <ExternalLink className="w-2.5 h-2.5 shrink-0" />
          </a>
        ),
        hr: () => <hr className="border-[#142B5F]/10 dark:border-[#7EAEE5]/24 my-2" />,
        code: ({ children }) => (
          <code
            dir="ltr"
            className="rounded bg-[#142B5F]/8 dark:bg-white/10 px-1.5 py-0.5 text-[10px] font-bold text-[#142B5F] dark:text-[#DFC276]"
          >
            {children}
          </code>
        ),
      }}
    >
      {content}
    </ReactMarkdown>
  );
};

type CardStyleMode = 'usesSwipe' | 'typesRow' | 'dualBarGrid' | 'labeledList';

/** Full semantic IELTS block renderer: Key-Value tables + Section-specific Cards + Callouts + Link Cards + Markdown. */
const IeltsSemanticContent: React.FC<{
  content: string;
  sectionKind: ExamSectionKind;
  cardMode?: CardStyleMode;
  promoteBoldBulletsToCards?: boolean;
  bareSurface?: boolean;
}> = ({
  content,
  sectionKind,
  cardMode = 'usesSwipe',
  promoteBoldBulletsToCards = false,
  bareSurface = false,
}) => {
  const { rows: kvRows, rest: afterKv } = useMemo(() => extractExamKeyValueRows(content), [content]);
  const { links: linkCards, rest: afterLinks } = useMemo(() => extractExamLinkCards(afterKv), [afterKv]);
  const blocks = useMemo(
    () =>
      extractBoldFeatureBlocks(afterLinks, {
        promoteBoldBulletsToCards,
        preferLabeledList: cardMode === 'labeledList',
      }),
    [afterLinks, promoteBoldBulletsToCards, cardMode],
  );

  return (
    <div className={bareSurface ? 'space-y-2 text-start' : "space-y-2.5 text-start font-['Cairo',sans-serif]"}>
      {kvRows.length >= 3 && <IeltsKeyValueTable rows={kvRows} />}

      {blocks.map((block, idx) => {
        if (block.kind === 'cards') {
          if (cardMode === 'typesRow') {
            return <IeltsTypeCardsRow key={`types-${idx}`} items={block.items} />;
          }
          if (cardMode === 'dualBarGrid') {
            return <IeltsDualBarCardsGrid key={`dual-${idx}`} items={block.items} />;
          }
          return <IeltsUsesSwipeGrid key={`uses-${idx}`} items={block.items} />;
        }
        if (block.kind === 'labeledList') {
          return <IeltsUnifiedLabeledList key={`list-${idx}`} items={block.items} />;
        }
        if (block.kind === 'callout') {
          return (
            <IeltsCalloutBox
              key={`callout-${idx}`}
              title={block.title}
              body={block.body}
              variant={block.variant}
            />
          );
        }
        return (
          <IeltsMarkdownFragment
            key={`md-${idx}`}
            content={block.content}
            sectionKind={sectionKind}
            bareSurface={bareSurface}
          />
        );
      })}

      {linkCards.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 w-full">
          {linkCards.map((link, idx) => (
            <a
              key={`${link.url}-${idx}`}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="relative rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86] p-2.5 flex items-center justify-between gap-2 shadow-2xs transition-colors overflow-hidden group"
            >
              <div className="flex items-center gap-2 min-w-0">
                <IeltsDoubleDot />
                <span className="text-[10px] sm:text-[10.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                  {link.label}
                </span>
              </div>
              <ExternalLink className="w-3.5 h-3.5 text-[#0E7C86] dark:text-[#DFC276] shrink-0" />
            </a>
          ))}
        </div>
      )}
    </div>
  );
};

/** Reusable Exact IELTS FAQ Accordion (used for standalone FAQ sections AND embedded FAQ subsections in Graduate Sec 18 & National Sec 22). */
const IeltsFaqAccordionBlock: React.FC<{
  sectionKey: string;
  headerTitle?: string;
  faqs: Array<{ question: string; answer: string }>;
}> = ({ sectionKey, headerTitle = 'أكثر الاستفسارات شيوعًا', faqs }) => {
  const [openIndices, setOpenIndices] = useState<number[]>([]);
  const toggle = (idx: number) => {
    setOpenIndices((prev) => (prev.includes(idx) ? prev.filter((i) => i !== idx) : [...prev, idx]));
  };

  return (
    <div className="space-y-2.5 w-full">
      <div className="flex items-center justify-between gap-2">
        <IeltsSubHeader title={headerTitle} icon={HelpCircle} />
        <span className="text-[9.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] shrink-0">
          اضغط على السؤال لعرض الإجابة
        </span>
      </div>

      <div className="space-y-2 w-full">
        {faqs.map((faq, idx) => {
          const isOpen = openIndices.includes(idx);
          return (
            <div
              key={`${sectionKey}-faq-${idx}`}
              className={`rounded-xl border transition-colors overflow-hidden shadow-2xs w-full bg-[#F6F8FA] dark:bg-[#0B1529]/70 ${
                isOpen
                  ? 'border-[#0E7C86]/60'
                  : 'border-[#142B5F]/10 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/40'
              }`}
            >
              <button
                type="button"
                onClick={() => toggle(idx)}
                aria-expanded={isOpen}
                className="w-full px-3 py-2.5 flex items-center justify-between gap-2.5 text-start cursor-pointer"
              >
                <div className="flex items-center gap-2 min-w-0 flex-1">
                  <IeltsDualBar />
                  <span className="text-[10.5px] sm:text-[11px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                    {faq.question}
                  </span>
                </div>
                <span
                  className={`w-6 h-6 rounded-lg border flex items-center justify-center shrink-0 transition-transform duration-200 ${
                    isOpen
                      ? 'bg-[#0E7C86] border-[#142B5F] text-white rotate-180'
                      : 'bg-white dark:bg-[#10264A] border-[#142B5F]/10 dark:border-[#7EAEE5]/24 text-[#0E7C86] dark:text-[#38C6D4]'
                  }`}
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </span>
              </button>

              {isOpen && (
                <div className="px-3 pb-3 pt-2 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 w-full">
                  <IeltsSemanticContent
                    content={faq.answer}
                    sectionKind="faq"
                    cardMode="labeledList"
                    bareSurface
                  />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

function isTypeCardCandidate(sub: ParsedSubsection): boolean {
  if (/^\|.+\|/m.test(sub.body)) return false;
  if (/https?:\/\//i.test(sub.body)) return false;
  if (sub.body.length > 1000) return false;
  if (/كيف تختار|مقارنة|أخطاء|انتبه|الفرق|هل توجد نسخة/i.test(sub.title)) return false;
  return true;
}

function isDeliveryCardCandidate(sub: ParsedSubsection): boolean {
  if (/^\|.+\|/m.test(sub.body)) return false;
  if (sub.body.length > 1100) return false;
  if (/أي طريقة تختار|قبل اختيار|مقارنة/i.test(sub.title)) return false;
  return true;
}

function isPrepSkillCardCandidate(sub: ParsedSubsection): boolean {
  if (/^\|.+\|/m.test(sub.body)) return false;
  if (sub.body.length > 650) return false;
  return /(?:القراءة|الاستماع|الكتابة|المحادثة|التحدث|المفردات|reading|listening|writing|speaking)/i.test(sub.title);
}

/**
 * Renders ANY exam section (both 16-section English AND 17-section Non-English)
 * with EXACT 1:1 IELTS visual parity — zero tab bars, zero nested boxes, exact icons, fonts, and colors.
 */
const IeltsDynamicSectionCard: React.FC<{
  section: { sectionKey: string; number: number; title: string; content: string };
  examShortName: string;
  publicDir: 'rtl' | 'ltr';
}> = ({ section, examShortName, publicDir }) => {
  const cleanTitle = section.title.replace(/^\d+\s*[.\-ـ:]\s*/, '');
  const sectionKind = useMemo(
    () => classifyExamSectionKind(cleanTitle, section.number),
    [cleanTitle, section.number],
  );
  const SectionIcon = SECTION_KIND_ICONS[sectionKind] ?? iconForHeading(cleanTitle, FileText);

  const { markdown: cleanedMd, reviewNotes } = useMemo(
    () => cleanExamSectionMarkdown(section.content, cleanTitle, sectionKind === 'overview' ? 1 : section.number),
    [section.content, cleanTitle, sectionKind, section.number],
  );

  const isFaqSection = sectionKind === 'faq';
  const faqSplit = useMemo(() => (isFaqSection ? splitExamFaqContent(cleanedMd) : null), [isFaqSection, cleanedMd]);

  const parsed = useMemo(() => parseExamSubsections(cleanedMd), [cleanedMd]);

  // Overview section framing for exams without `###` headings: split intro before quick-info table
  const overviewParts = useMemo(() => {
    if (sectionKind !== 'overview' || parsed.subsections.length > 0) return null;
    const tableIdx = cleanedMd.search(/\n\|[^\n]+\|\n\|[\s:|-]+\|/);
    if (tableIdx === -1) return null;
    const beforeTable = cleanedMd.slice(0, tableIdx).trim();
    const fromTable = cleanedMd.slice(tableIdx).trim();
    return { beforeTable, fromTable };
  }, [sectionKind, parsed.subsections.length, cleanedMd]);

  // Types section: group consecutive variant subsections into IELTS horizontal snap cards row
  const typesPartition = useMemo(() => {
    if (sectionKind !== 'types' || parsed.subsections.length < 2) return null;
    const typeSubs: ParsedSubsection[] = [];
    const otherSubs: ParsedSubsection[] = [];
    let collecting = true;
    for (const sub of parsed.subsections) {
      if (collecting && isTypeCardCandidate(sub)) {
        typeSubs.push(sub);
      } else {
        collecting = false;
        otherSubs.push(sub);
      }
    }
    if (typeSubs.length < 2 || typeSubs.length > 6) return null;
    return { typeSubs, otherSubs };
  }, [sectionKind, parsed.subsections]);

  // Delivery section (Sec 5 in English, Sec 9 in Non-English): IELTS 2-col header-divided cards
  const deliveryPartition = useMemo(() => {
    if (sectionKind !== 'delivery' || parsed.subsections.length < 2) return null;
    const cardSubs: ParsedSubsection[] = [];
    const otherSubs: ParsedSubsection[] = [];
    for (const sub of parsed.subsections) {
      if (isDeliveryCardCandidate(sub) && cardSubs.length < 4) {
        cardSubs.push(sub);
      } else {
        otherSubs.push(sub);
      }
    }
    if (cardSubs.length < 2) return null;
    return { cardSubs, otherSubs };
  }, [sectionKind, parsed.subsections]);

  // Preparation section (Sec 9 in English, Sec 10 in Non-English): IELTS 2x2 dual-bar skill training cards
  const prepGroups = useMemo(() => {
    if (sectionKind !== 'preparation' || parsed.subsections.length < 3) return null;
    const skillCount = parsed.subsections.filter(isPrepSkillCardCandidate).length;
    if (skillCount < 3) return null;
    const out: Array<
      | { kind: 'sub'; sub: ParsedSubsection }
      | { kind: 'skills'; subs: ParsedSubsection[] }
    > = [];
    let buf: ParsedSubsection[] = [];
    const flush = () => {
      if (buf.length >= 2) {
        out.push({ kind: 'skills', subs: [...buf] });
      } else {
        for (const s of buf) out.push({ kind: 'sub', sub: s });
      }
      buf = [];
    };
    for (const sub of parsed.subsections) {
      if (isPrepSkillCardCandidate(sub)) buf.push(sub);
      else {
        flush();
        out.push({ kind: 'sub', sub });
      }
    }
    flush();
    return out;
  }, [sectionKind, parsed.subsections]);

  return (
    <section
      id={`exam-section-${section.number}`}
      dir={publicDir}
      className="relative w-full bg-white dark:bg-[#10264A] rounded-2xl px-3 sm:px-3.5 md:px-6 py-3.5 sm:py-4 md:py-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_12px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_18px_rgba(0,0,0,0.24)] overflow-hidden mn-panel font-['Cairo',sans-serif] scroll-mt-4"
    >
      <MajorSectionHeader
        id={`exam-sec-header-${section.number}`}
        icon={SectionIcon}
        className="mb-3"
        title={cleanTitle}
        titleClassName="text-[12.5px] sm:text-[13px] md:text-[14.5px]"
      />

      {/* OVERVIEW SECTION (EXACT IELTS Section 1 Flow) */}
      {sectionKind === 'overview' && overviewParts ? (
        <div className="space-y-3 text-start w-full">
          {overviewParts.beforeTable && (
            <div className="space-y-2 w-full">
              <IeltsSubHeader title={`ما هو اختبار ${examShortName}؟`} icon={HelpCircle} />
              <IeltsSemanticContent content={overviewParts.beforeTable} sectionKind="overview" />
            </div>
          )}

          <div className="space-y-2 w-full">
            <IeltsSubHeader title="معلومات سريعة" icon={Info} />
            <IeltsSemanticContent content={overviewParts.fromTable} sectionKind="overview" />
          </div>

          {reviewNotes.map((note, idx) => (
            <IeltsCalloutBox
              key={`rev-${idx}`}
              title={note.title}
              body={note.body}
              variant={note.variant}
            />
          ))}
        </div>
      ) : /* USES SECTION (EXACT IELTS Section 2!) */
      sectionKind === 'uses' ? (
        <div className="space-y-3 text-start w-full">
          {parsed.intro && (
            <IeltsSemanticContent
              content={parsed.intro}
              sectionKind="uses"
              cardMode="usesSwipe"
              promoteBoldBulletsToCards
            />
          )}

          {parsed.subsections.map((sub, idx) => {
            const isFeatureBox = /ما الذي يميز|أبرز المميزات|ما مميزات|المزايا|أبرز ما يميز/i.test(sub.title);
            const isSuitabilityBox = /هل يناسبك|هل تناسبك|هل .+ مناسب|متى يكون مناسب|لمن يكون مناسب|ما الذي لا يضمنه/i.test(sub.title);

            if (isFeatureBox) {
              return (
                <div
                  key={`${section.sectionKey}-sec2-feat-${idx}`}
                  className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 shadow-2xs w-full overflow-hidden space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <IeltsCheckBadge size="md" />
                    <h3 className="text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                      {sub.title}
                    </h3>
                  </div>
                  <IeltsSemanticContent
                    content={sub.body}
                    sectionKind="uses"
                    cardMode="labeledList"
                    bareSurface
                  />
                </div>
              );
            }

            if (isSuitabilityBox) {
              return (
                <div
                  key={`${section.sectionKey}-sec2-suit-${idx}`}
                  className="relative rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 pr-3.5 shadow-2xs w-full overflow-hidden space-y-1.5"
                >
                  <span className="pointer-events-none absolute top-3 bottom-3 right-0 w-[2.5px] rounded-l-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86] dark:from-[#34BFC9] dark:to-[#142B5F]" />
                  <div className="flex items-center gap-2">
                    <IeltsDualBar />
                    <h3 className="text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9]">
                      {sub.title}
                    </h3>
                  </div>
                  <IeltsSemanticContent
                    content={sub.body}
                    sectionKind="uses"
                    cardMode="labeledList"
                    bareSurface
                  />
                </div>
              );
            }

            return (
              <div key={`${section.sectionKey}-sec2-uses-${idx}`} className="space-y-2 w-full">
                <IeltsSubHeader title={sub.title} icon={Target} />
                <IeltsSemanticContent
                  content={sub.body}
                  sectionKind="uses"
                  cardMode="usesSwipe"
                  promoteBoldBulletsToCards
                />
              </div>
            );
          })}
        </div>
      ) : /* TYPES SECTION (EXACT IELTS Section 3 Horizontal Cards) */
      sectionKind === 'types' && typesPartition ? (
        <div className="space-y-3.5 text-start w-full">
          {parsed.intro && (
            <IeltsSemanticContent
              content={parsed.intro}
              sectionKind="types"
              cardMode="typesRow"
              promoteBoldBulletsToCards
            />
          )}

          <div className="space-y-2 w-full">
            <IeltsSubHeader title={`أنواع ومسارات ${examShortName}`} icon={Layers} />
            <IeltsTypeCardsRow
              items={typesPartition.typeSubs.map((s) => ({
                title: s.title,
                body: s.body.replace(/\n{2,}/g, ' '),
              }))}
            />
          </div>

          {typesPartition.otherSubs.map((sub, idx) => (
            <div
              key={`${section.sectionKey}-sec3-other-${idx}`}
              className="pt-2.5 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 space-y-2.5 w-full"
            >
              <IeltsSubHeader title={sub.title} icon={iconForHeading(sub.title, Compass)} />
              <IeltsSemanticContent
                content={sub.body}
                sectionKind="types"
                cardMode="typesRow"
                promoteBoldBulletsToCards
              />
            </div>
          ))}
        </div>
      ) : /* DELIVERY SECTION (EXACT IELTS Section 5 2-Col Cards — works on Sec 5 English & Sec 9 Non-English!) */
      sectionKind === 'delivery' && deliveryPartition ? (
        <div className="space-y-3 text-start w-full">
          {parsed.intro && <IeltsSemanticContent content={parsed.intro} sectionKind="delivery" />}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 w-full">
            {deliveryPartition.cardSubs.map((sub, idx) => {
              const isLastOdd =
                deliveryPartition.cardSubs.length % 2 === 1 &&
                idx === deliveryPartition.cardSubs.length - 1;
              const DeliveryIcon = iconForHeading(sub.title, [Monitor, PenTool, Laptop, FileText][idx % 4]);
              return (
                <div
                  key={`${section.sectionKey}-delivery-card-${idx}`}
                  className={`rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 p-3 overflow-hidden shadow-2xs flex flex-col ${
                    isLastOdd ? 'sm:col-span-2' : ''
                  }`}
                >
                  <div className="flex items-center gap-2 mb-1.5 pb-1.5 border-b border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
                    <span className="w-6 h-6 rounded-md bg-gradient-to-br from-[#142B5F] to-[#0E7C86] border border-[#0E7C86]/40 text-white flex items-center justify-center shrink-0 shadow-2xs">
                      <DeliveryIcon className="w-3.5 h-3.5 text-white" />
                    </span>
                    <h3 className="text-[11px] sm:text-[11.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                      {sub.title}
                    </h3>
                  </div>
                  <div className="flex-1">
                    <IeltsSemanticContent
                      content={sub.body}
                      sectionKind="delivery"
                      cardMode="labeledList"
                      bareSurface
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {deliveryPartition.otherSubs.map((sub, idx) => (
            <div
              key={`${section.sectionKey}-delivery-other-${idx}`}
              className="pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 space-y-2.5 w-full"
            >
              <IeltsSubHeader title={sub.title} icon={iconForHeading(sub.title, Monitor)} />
              <IeltsSemanticContent content={sub.body} sectionKind="delivery" />
            </div>
          ))}
        </div>
      ) : /* PREPARATION SECTION (EXACT IELTS Section 9 2x2 Dual-Bar Cards — works on Sec 9 English & Sec 10 Non-English!) */
      sectionKind === 'preparation' && prepGroups ? (
        <div className="space-y-4 text-start w-full">
          {parsed.intro && (
            <IeltsSemanticContent
              content={parsed.intro}
              sectionKind="preparation"
              cardMode="dualBarGrid"
              promoteBoldBulletsToCards
            />
          )}

          {prepGroups.map((grp, idx) => {
            if (grp.kind === 'skills') {
              return (
                <div
                  key={`${section.sectionKey}-prep-skills-${idx}`}
                  className="pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 first:border-t-0 first:pt-0 space-y-2.5 w-full"
                >
                  <IeltsSubHeader title="كيف تتدرب على المهارات؟" icon={BookOpen} />
                  <IeltsDualBarCardsGrid
                    items={grp.subs.map((s) => ({
                      title: s.title.replace(/^كيف تتدرب على\s*/i, '').replace(/[؟?]+$/, '').trim(),
                      body: s.body.replace(/\n{2,}/g, ' '),
                    }))}
                  />
                </div>
              );
            }
            return (
              <div
                key={`${section.sectionKey}-prep-sub-${idx}`}
                className="pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 first:border-t-0 first:pt-0 space-y-2.5 w-full"
              >
                <IeltsSubHeader title={grp.sub.title} icon={iconForHeading(grp.sub.title, GraduationCap)} />
                <IeltsSemanticContent
                  content={grp.sub.body}
                  sectionKind="preparation"
                  cardMode="dualBarGrid"
                  promoteBoldBulletsToCards
                />
              </div>
            );
          })}
        </div>
      ) : /* FAQ SECTION (EXACT IELTS Section 15 Accordion — works on Sec 15 English/Undergrad & Sec 16 Non-English!) */
      isFaqSection && faqSplit && faqSplit.faqs.length > 0 ? (
        <div className="space-y-4 text-start w-full">
          <IeltsFaqAccordionBlock
            sectionKey={section.sectionKey}
            headerTitle="أكثر الاستفسارات شيوعًا"
            faqs={faqSplit.faqs}
          />

          {faqSplit.remainder && (
            <div className="pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 space-y-2.5 w-full">
              {(() => {
                const remParsed = parseExamSubsections(faqSplit.remainder);
                return (
                  <>
                    {remParsed.intro && (
                      <IeltsSemanticContent content={remParsed.intro} sectionKind="faq" />
                    )}
                    {remParsed.subsections.map((sub, idx) => (
                      <div
                        key={`${section.sectionKey}-alt-${idx}`}
                        className="pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 first:border-t-0 first:pt-0 space-y-2.5 w-full"
                      >
                        <IeltsSubHeader title={sub.title} icon={Languages} />
                        <IeltsSemanticContent content={sub.body} sectionKind="faq" />
                      </div>
                    ))}
                  </>
                );
              })()}
            </div>
          )}
        </div>
      ) : (
        /* ALL OTHER SECTIONS — Open, clean, rhythmic IELTS layout (ZERO tabs, ZERO nested boxes) */
        <div className="space-y-4 text-start w-full">
          {parsed.intro && (
            <IeltsSemanticContent
              content={parsed.intro}
              sectionKind={sectionKind}
              cardMode={
                sectionKind === 'types'
                  ? 'typesRow'
                  : sectionKind === 'sectionsQuestions'
                    ? 'labeledList'
                    : sectionKind === 'preparation'
                      ? 'dualBarGrid'
                      : 'usesSwipe'
              }
              promoteBoldBulletsToCards={sectionKind === 'types' || sectionKind === 'preparation'}
            />
          )}

          {parsed.subsections.map((sub, idx) => {
            // Subsection-level FAQ Accordion (handles Graduate Sec 18 `### الأسئلة الشائعة` AND National Sec 22 `### أسئلة شائعة`)
            if (/^(?:الأسئلة الشائعة|أسئلة شائعة|أكثر الاستفسارات|FAQ)/i.test(sub.title.trim())) {
              const subFaq = splitExamFaqContent(sub.body);
              if (subFaq.faqs.length > 0) {
                return (
                  <div
                    key={`${section.sectionKey}-subfaq-${idx}`}
                    className="pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 first:border-t-0 first:pt-0 space-y-2.5 w-full"
                  >
                    <IeltsFaqAccordionBlock
                      sectionKey={`${section.sectionKey}-sub-${idx}`}
                      headerTitle={sub.title}
                      faqs={subFaq.faqs}
                    />
                    {subFaq.remainder && (
                      <IeltsSemanticContent content={subFaq.remainder} sectionKind={sectionKind} />
                    )}
                  </div>
                );
              }
            }

            const subCardMode: CardStyleMode =
              sectionKind === 'types'
                ? 'typesRow'
                : sectionKind === 'sectionsQuestions' || sectionKind === 'overview'
                  ? 'labeledList'
                  : sectionKind === 'preparation'
                    ? 'dualBarGrid'
                    : 'usesSwipe';

            const subIcon =
              sectionKind === 'overview' && /ما هو|ما هي|التعريف الرسمي/i.test(sub.title)
                ? HelpCircle
                : sectionKind === 'overview' && /معلومات سريعة|بطاقة/i.test(sub.title)
                  ? Info
                  : (sectionKind === 'registration' || sectionKind === 'centers') && /خطوات التسجيل|كيف تسجل/i.test(sub.title)
                    ? CheckCircle2
                    : iconForHeading(sub.title, SectionIcon);

            return (
              <div
                key={`${section.sectionKey}-sub-${idx}`}
                className="pt-3 border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/24 first:border-t-0 first:pt-0 space-y-2.5 w-full"
              >
                <IeltsSubHeader title={sub.title} icon={subIcon} />
                <IeltsSemanticContent
                  content={sub.body}
                  sectionKind={sectionKind}
                  cardMode={subCardMode}
                  promoteBoldBulletsToCards={sectionKind === 'types' || sectionKind === 'preparation'}
                />
              </div>
            );
          })}

          {sectionKind === 'overview' &&
            reviewNotes.map((note, idx) => (
              <IeltsCalloutBox
                key={`rev-overview-${idx}`}
                title={note.title}
                body={note.body}
                variant={note.variant}
              />
            ))}
        </div>
      )}
    </section>
  );
};

export const DynamicExamGuideView: React.FC<DynamicExamGuideViewProps> = ({
  exam,
  onClose,
  isFavorite = false,
  onToggleFavorite,
  onOpenCourse,
  onBrowseRelatedCourses,
}) => {
  const { t: publicT, dir: publicDir, language } = usePublicTemplateTranslation();
  const [saveToast, setSaveToast] = useState(false);

  const orderedSections = useMemo(
    () => [...(exam.contentSections ?? [])].sort((a, b) => a.number - b.number),
    [exam.contentSections],
  );

  const officialRegistrationUrl =
    exam.officialLinks?.find((l) => /^https?:\/\//i.test(l.url))?.url || '';

  const handleSaveClick = () => {
    if (!onToggleFavorite) return;
    onToggleFavorite(exam.id, {
      title: exam.name,
      subtitle: exam.nameEn || exam.category,
      meta: exam.category,
      slug: exam.slug || exam.id,
    });
    setSaveToast(true);
    setTimeout(() => setSaveToast(false), 2000);
  };

  const englishHeroTitle = getCanonicalExamCardTitle(exam);
  const englishHeroSubtitle = getCanonicalExamSubtitle(exam);
  const logoKey = `${englishHeroTitle} ${exam.slug || ''} ${exam.abbreviation || ''} ${exam.nameEn || exam.name}`;

  return (
    <div
      className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto pt-0 pb-14 text-start font-['Cairo',sans-serif] animate-in fade-in duration-200 bg-[#F6F8FA] dark:bg-[#09152F] min-h-screen select-none relative"
      dir={publicDir}
    >
      {/* 1. TOP HERO SECTION — Identical to Official IELTS Detail View */}
      <div className="relative w-full overflow-hidden bg-gradient-to-bl from-[#142B5F] via-[#153B75] to-[#0E7C86] text-white px-3.5 sm:px-4 md:px-8 py-4 md:py-6 border-b-2 border-[#DFC276] shadow-md mn-inverse">
        <div className="absolute inset-0 pointer-events-none overflow-hidden">
          <svg
            viewBox="0 0 500 140"
            preserveAspectRatio="none"
            className="w-full h-full absolute inset-0 block"
          >
            <g opacity="0.2">
              <path d="M -50,30 Q 120,-10 260,35 T 550,20" stroke="#DFC276" strokeWidth="1.3" fill="none" />
              <path d="M -30,70 Q 150,25 320,60 T 560,40" stroke="#DFC276" strokeWidth="1" fill="none" />
              <circle cx="42" cy="22" r="1.5" fill="#DFC276" />
              <circle cx="445" cy="26" r="1.5" fill="#DFC276" />
            </g>
          </svg>
        </div>

        <div className="relative z-10 flex items-center justify-between gap-3 md:gap-5">
          {/* Logo Box + Titles */}
          <div className="flex items-center gap-3 md:gap-4 min-w-0 flex-1">
            <div className="w-14 h-14 sm:w-15 sm:h-15 md:w-18 md:h-18 rounded-2xl p-[2px] bg-gradient-to-br from-[#FFEAA7] via-[#DFC276] to-[#C99E3D] shadow-[0_2px_12px_rgba(0,0,0,0.22)] shrink-0">
              <div className="w-full h-full rounded-[14px] bg-white flex items-center justify-center overflow-hidden">
                <ExamVectorLogo name={logoKey} className="w-full h-full object-cover" />
              </div>
            </div>

            <div className="flex flex-col text-start min-w-0 flex-1">
              <h1 className="text-[15px] sm:text-[16.5px] md:text-2xl lg:text-[26px] font-extrabold text-white leading-snug drop-shadow-xs outline-none focus:outline-none">
                {englishHeroTitle}
              </h1>
              {englishHeroSubtitle && (
                <p
                  dir="ltr"
                  className="text-[10px] sm:text-[10.5px] md:text-sm font-semibold text-white/90 font-['Cairo',sans-serif] tracking-wide text-end sm:text-start leading-tight mt-0.5 truncate"
                >
                  {englishHeroSubtitle}
                </p>
              )}
            </div>
          </div>

          {/* Stacked Back & Favorite Buttons */}
          <div className="flex flex-col items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="رجوع"
              title="رجوع"
              className="w-9 h-9 md:w-10 md:h-10 rounded-xl border border-[#DFC276]/80 bg-[#142B5F]/45 hover:bg-[#142B5F]/75 text-[#DFC276] flex items-center justify-center shadow-xs backdrop-blur-xs transition-all active:scale-95 cursor-pointer"
            >
              <ArrowRight className="w-4 h-4 md:w-5 md:h-5 text-[#DFC276]" />
            </button>

            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation();
                handleSaveClick();
              }}
              aria-label={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              title={isFavorite ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
              className={`w-9 h-9 md:w-10 md:h-10 rounded-xl border flex items-center justify-center shadow-xs backdrop-blur-xs transition-all active:scale-95 cursor-pointer ${
                isFavorite
                  ? 'border-[#38C6D4]/75 bg-[#142B5F]/85 text-[#38C6D4]'
                  : 'border-white/25 bg-[#142B5F]/55 hover:bg-[#142B5F]/80 text-white'
              }`}
            >
              <Heart
                className={`w-4 h-4 md:w-5 md:h-5 transition-transform ${
                  isFavorite ? 'fill-[#38C6D4] text-[#38C6D4]' : 'text-white'
                }`}
              />
            </button>
          </div>
        </div>
      </div>

      {/* 2. UNIFIED CONTENT CONTAINER (التسجيل الرسمي + جميع الأقسام بنفس قالب الآيلتس تمامًا) */}
      <div className="px-2.5 sm:px-3 md:px-4 pt-3 space-y-3 md:space-y-4">
        {officialRegistrationUrl && (
          <div className="w-full" dir={publicDir}>
            <a
              href={officialRegistrationUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full md:max-w-md md:mx-auto py-2.5 md:py-3 px-4 rounded-2xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] hover:opacity-95 text-white border border-[#DFC276] shadow-sm flex items-center justify-center gap-2 transition-all active:scale-98 cursor-pointer mn-inverse"
            >
              <ExternalLink className="w-3.5 h-3.5 md:w-4 md:h-4 text-[#DFC276] shrink-0" />
              <span className="text-[12px] sm:text-[12.5px] md:text-sm font-extrabold leading-none text-white">
                التسجيل الرسمي
              </span>
            </a>
          </div>
        )}

        {orderedSections.map((sec) => (
          <IeltsDynamicSectionCard
            key={sec.sectionKey}
            section={sec}
            examShortName={englishHeroTitle}
            publicDir={publicDir === 'ltr' ? 'ltr' : 'rtl'}
          />
        ))}

        <ExamRelatedCoursesCard
          exam={exam}
          locale={language === 'en' ? 'en' : 'ar'}
          onOpenCourse={onOpenCourse}
          onBrowseRelatedCourses={onBrowseRelatedCourses}
        />
      </div>

      {/* Save Toast */}
      {saveToast && (
        <div className="fixed bottom-6 inset-x-4 max-w-xs mx-auto bg-[var(--mn-primary)] text-white px-4 py-2 rounded-full shadow-2xl z-50 flex items-center justify-center gap-2 text-xs font-bold animate-in fade-in slide-in-from-bottom-2 mn-inverse">
          <Check className="w-3.5 h-3.5 text-[var(--mn-accent-text)]" />
          <span>
            {isFavorite
              ? publicT('public_added_to_favorites') || 'تمت إضافة الاختبار إلى المفضلة'
              : publicT('public_removed_from_favorites') || 'تمت إزالة الاختبار من المفضلة'}
          </span>
        </div>
      )}
    </div>
  );
};
