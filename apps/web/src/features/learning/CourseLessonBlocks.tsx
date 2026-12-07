import type { ReactNode } from 'react';
import type { CourseContentBlockDto } from '@manaratak/domain';
import {
  Award,
  BookOpen,
  ClipboardCheck,
  ExternalLink,
  FileText,
  Headphones,
  HelpCircle,
  Image as ImageIcon,
  Layers,
  Lightbulb,
  PlayCircle,
  Sparkles,
  Target,
  Video,
} from 'lucide-react';

type Block = Omit<CourseContentBlockDto, 'courseId' | 'status'>;

type SemanticKind = 'example' | 'activity' | 'check' | 'summary' | 'concept';

function detectSemanticKind(headingText: string): SemanticKind {
  const t = headingText.trim();
  if (/مثال|تطبيقي|حالة عملية|example/i.test(t)) return 'example';
  if (/نشاط|تمرين|تطبيق|واجب|activity|practice/i.test(t)) return 'activity';
  if (/تحقق من فهمك|سؤال|اختبر فهمك|تساؤل|check|question/i.test(t)) return 'check';
  if (/خلاصة|الخلاصة|قاعدة|القاعدة|ملخص|summary|takeaway/i.test(t)) return 'summary';
  return 'concept';
}

function pickHeadingIcon(headingText: string, kind: SemanticKind) {
  if (kind === 'example') return Lightbulb;
  if (kind === 'activity') return ClipboardCheck;
  if (kind === 'check') return HelpCircle;
  if (kind === 'summary') return Sparkles;
  if (/هدف|أهداف|مفهوم|ما المقصود|تعريف/i.test(headingText)) return Target;
  if (/مقارنة|الفرق|مصفوفة|أنواع|تقنية|مبدأ/i.test(headingText)) return Layers;
  return BookOpen;
}

/** IELTS / Cultural Exchange Petrol square icon badge */
function SubheadingIconBadge({
  icon: Icon,
  tone = 'petrol',
}: {
  icon: React.ComponentType<{ className?: string }>;
  tone?: 'petrol' | 'navy' | 'gold';
}) {
  const cls =
    tone === 'navy'
      ? 'bg-[#142B5F] border-[#142B5F] text-white'
      : tone === 'gold'
        ? 'bg-[#142B5F] border-[#DFC276]/60 text-[#DFC276]'
        : 'bg-[#0E7C86] border-[#0E7C86] text-white';
  return (
    <span
      className={`w-7 h-7 rounded-lg border inline-flex items-center justify-center shrink-0 shadow-2xs ${cls}`}
    >
      <Icon className="w-3.5 h-3.5" />
    </span>
  );
}

/** Selective vertical Petrol -> Navy accent rail (used only on key highlight cards like Cultural Exchange / IELTS) */
function SelectiveAccentRail() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute top-2.5 bottom-2.5 start-0 w-[3.5px] rounded-e-full bg-[linear-gradient(180deg,#0E7C86_0%,#0E7C86_72%,#142B5F_100%)]"
    />
  );
}

/** Petrol diamond inline marker (IELTS style) */
function PetrolDiamond() {
  return (
    <span
      aria-hidden="true"
      className="inline-block w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#38C6D4] shrink-0 mt-1.5"
    />
  );
}

interface GroupedSection {
  id: string;
  heading?: Block;
  kind: SemanticKind;
  items: Block[];
}

function groupBlocksIntoSections(blocks: Block[]): GroupedSection[] {
  const sections: GroupedSection[] = [];
  let current: GroupedSection | null = null;

  for (const block of blocks) {
    if (block.type === 'HEADING') {
      const headingText = String(block.payload?.text ?? '');
      current = {
        id: block.id,
        heading: block,
        kind: detectSemanticKind(headingText),
        items: [],
      };
      sections.push(current);
      continue;
    }

    if (block.type === 'QUIZ') {
      sections.push({
        id: block.id,
        kind: 'concept',
        items: [block],
      });
      current = null;
      continue;
    }

    if (!current) {
      current = {
        id: `intro-${block.id}`,
        kind: 'concept',
        items: [],
      };
      sections.push(current);
    }
    current.items.push(block);
  }

  return sections;
}

export function CourseLessonBlocks({
  blocks,
  busy,
  onAsset,
  onQuiz,
  media,
}: {
  blocks: Block[];
  busy: boolean;
  onAsset: (referenceId: string, title: string, subtitle?: { id: string; language: string }) => void;
  onQuiz: (quizId: string) => void;
  media?: (block: Block) => ReactNode;
}) {
  if (!blocks.length) return null;

  const sections = groupBlocksIntoSections(blocks);

  const renderInnerBlock = (block: Block, kind: SemanticKind, isHighlightCard: boolean) => {
    const p = block.payload ?? {};
    const text = String(p.text ?? '');
    const title = String(p.title ?? p.alt ?? block.type);

    if (block.type === 'TEXT') {
      if (p.format === 'BULLETS') {
        return (
          <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-2.5 sm:p-3 shadow-2xs">
            <ul className="space-y-2">
              {text
                .split('\n')
                .filter((line) => line.trim())
                .map((line, i) => (
                  <li
                    key={i}
                    className="rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 px-3 py-2 flex items-start gap-2 shadow-2xs text-[11px] sm:text-[12px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85]"
                  >
                    <PetrolDiamond />
                    <span className="flex-1 text-justify">{line}</span>
                  </li>
                ))}
            </ul>
          </div>
        );
      }

      if (p.format === 'NUMBERED') {
        return (
          <div className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-2.5 sm:p-3 shadow-2xs">
            <ol className="space-y-2">
              {text
                .split('\n')
                .filter((line) => line.trim())
                .map((line, i) => (
                  <li
                    key={i}
                    className="rounded-lg bg-white dark:bg-[#10264A] border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 px-3 py-2 flex items-start gap-2.5 shadow-2xs text-[11px] sm:text-[12px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.85]"
                  >
                    <span className="w-5 h-5 rounded-full bg-[#142B5F]/10 dark:bg-[#7EB6FF]/15 border border-[#142B5F]/25 text-[#142B5F] dark:text-[#7EB6FF] text-[10.5px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    <span className="flex-1 text-justify">{line}</span>
                  </li>
                ))}
            </ol>
          </div>
        );
      }

      return (
        <div
          className={`relative overflow-hidden rounded-xl border p-3 sm:p-3.5 shadow-2xs ${
            kind === 'summary'
              ? 'bg-[#FDFBF5] dark:bg-[#142B5F]/45 border-[#DFC276]/60 ps-4'
              : isHighlightCard
                ? 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 border-[#0E7C86]/25 dark:border-[#38C6D4]/25 ps-4'
                : 'bg-[#F6F8FA] dark:bg-[#0B1529]/70 border-[#142B5F]/8 dark:border-[#7EAEE5]/22'
          }`}
        >
          {(isHighlightCard || kind === 'summary') && <SelectiveAccentRail />}
          <p className="whitespace-pre-wrap text-[11px] sm:text-[12px] md:text-[13px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify">
            {kind === 'summary' && (
              <span
                aria-hidden="true"
                className="inline-block w-2 h-2 rotate-45 rounded-[1.5px] bg-[#142B5F] dark:bg-[#DFC276] align-middle me-2 shrink-0"
              />
            )}
            {text}
          </p>
        </div>
      );
    }

    if (block.type === 'CODE') {
      return (
        <pre
          dir="ltr"
          className="max-w-full overflow-auto rounded-xl bg-[#0B1529] border border-[#142B5F]/30 p-3.5 text-[11.5px] sm:text-[12px] text-[#E2ECF4] leading-relaxed"
        >
          <code>{text}</code>
        </pre>
      );
    }

    if (block.type === 'TABLE') {
      return (
        <div
          className="max-w-full overflow-x-auto rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#0B1529]/70 shadow-2xs"
          tabIndex={0}
        >
          <table className="w-full border-collapse text-[11px] sm:text-[12px]">
            <tbody>
              {((p.rows as string[][]) ?? []).map((row, i) => (
                <tr
                  key={i}
                  className={
                    i === 0
                      ? 'bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] text-white'
                      : 'odd:bg-white even:bg-[#F6F8FA] dark:odd:bg-[#10264A] dark:even:bg-[#0B1529]/70'
                  }
                >
                  {row.map((cell, j) =>
                    i === 0 ? (
                      <th scope="col" className="px-3 py-2 text-start font-extrabold" key={j}>
                        {cell}
                      </th>
                    ) : (
                      <td
                        className="border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20 px-3 py-2 font-bold text-[#142B5F]/90 dark:text-[#E2ECF4]"
                        key={j}
                      >
                        {cell}
                      </td>
                    ),
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }

    if (block.type === 'LINK') {
      return (
        <a
          className="inline-flex items-center gap-2 rounded-xl border border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-[#DDEFF2]/45 px-3.5 py-2 text-[11.5px] sm:text-[12px] font-bold text-[#0E7C86] dark:text-[#38C6D4] transition-colors"
          href={String(p.url)}
          rel="noopener noreferrer"
          target="_blank"
        >
          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
          <span>{title}</span>
        </a>
      );
    }

    if (block.type === 'QUIZ') {
      return (
        <div className="relative overflow-hidden rounded-xl border border-[#DFC276]/65 bg-gradient-to-l from-[#FDFBF5] to-white dark:from-[#142B5F]/65 dark:to-[#10264A] p-3.5 flex flex-wrap items-center justify-between gap-2.5 shadow-2xs">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <span className="w-8 h-8 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0 shadow-2xs">
              <Award className="w-4 h-4" />
            </span>
            <span className="text-[11.5px] sm:text-[12.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
              {title === 'QUIZ' ? 'اختبار المحاضرة' : title}
            </span>
          </div>
          <button
            type="button"
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-3.5 py-2 text-[11px] sm:text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer disabled:opacity-50"
            onClick={() => block.quizId && onQuiz(block.quizId)}
          >
            <PlayCircle className="w-3.5 h-3.5 text-[#DFC276]" />
            <span>بدء الاختبار الآن</span>
          </button>
        </div>
      );
    }

    if (block.assetReferenceId) {
      const Icon =
        block.type === 'VIDEO'
          ? Video
          : block.type === 'AUDIO'
            ? Headphones
            : block.type === 'IMAGE'
              ? ImageIcon
              : FileText;
      return (
        <div className="space-y-2.5 rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-7 h-7 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0">
                <Icon className="w-3.5 h-3.5" />
              </span>
              <span className="text-[11.5px] sm:text-[12.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                {title}
              </span>
            </div>
            <button
              type="button"
              disabled={busy}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#142B5F] hover:bg-[#1a3777] px-3 py-1.5 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
              onClick={() =>
                onAsset(
                  block.assetReferenceId!,
                  title,
                  typeof p.subtitleAssetReferenceId === 'string'
                    ? {
                        id: p.subtitleAssetReferenceId,
                        language: String(p.subtitleLanguage ?? 'en'),
                      }
                    : undefined,
                )
              }
            >
              <PlayCircle className="w-3.5 h-3.5 text-[#DFC276]" />
              <span>{block.type === 'VIDEO' || block.type === 'AUDIO' ? 'تشغيل' : 'فتح الملف'}</span>
            </button>
          </div>
          {media?.(block)}
        </div>
      );
    }

    return null;
  };

  return (
    <div className="space-y-3 sm:space-y-3.5 font-['Cairo',sans-serif]" data-course-content-blocks>
      {sections.map((section) => {
        // Standalone Quiz CTA card
        if (!section.heading && section.items.length === 1 && section.items[0].type === 'QUIZ') {
          const blk = section.items[0];
          return (
            <section key={section.id} data-block-id={blk.id} dir="auto">
              {renderInnerBlock(blk, 'concept', false)}
            </section>
          );
        }

        const headingText = section.heading ? String(section.heading.payload?.text ?? '') : '';
        const HeadingIcon = section.heading ? pickHeadingIcon(headingText, section.kind) : BookOpen;
        const isHighlightCard =
          section.kind === 'example' ||
          section.kind === 'activity' ||
          section.kind === 'check' ||
          section.kind === 'summary';
        const badgeTone =
          section.kind === 'summary'
            ? 'gold'
            : section.kind === 'activity'
              ? 'navy'
              : 'petrol';

        return (
          <section
            key={section.id}
            data-block-id={section.heading?.id ?? section.items[0]?.id}
            dir="auto"
            className="relative w-full bg-white dark:bg-[#10264A] rounded-none sm:rounded-2xl px-3 sm:px-4 md:px-5 py-3.5 sm:py-4 border-y sm:border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden space-y-2.5 mn-panel"
          >
            {/* Subtle top IELTS hairline */}
            <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#0E7C86]/45 dark:via-[#DFC276]/40 to-transparent" />

            {section.heading && (
              <div className="flex items-center gap-2 pb-1.5 border-b border-[#142B5F]/8 dark:border-[#7EAEE5]/20">
                <SubheadingIconBadge icon={HeadingIcon} tone={badgeTone} />
                <h4 className="text-[12px] sm:text-[13px] md:text-[14px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                  {headingText}
                </h4>
              </div>
            )}

            <div className="space-y-2.5">
              {section.items.map((item) => (
                <div key={item.id} data-block-id={item.id}>
                  {renderInnerBlock(item, section.kind, isHighlightCard)}
                </div>
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}
