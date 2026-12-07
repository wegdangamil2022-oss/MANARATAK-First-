import type { ReactNode } from 'react';
import type { CourseContentBlockDto } from '@manaratak/domain';
import {
  Award,
  ExternalLink,
  FileText,
  Headphones,
  Image as ImageIcon,
  PlayCircle,
  Video,
} from 'lucide-react';

type Block = Omit<CourseContentBlockDto, 'courseId' | 'status'>;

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

  return (
    <div className="mt-4 space-y-3.5 font-['Cairo',sans-serif]" data-course-content-blocks>
      {blocks.map((block) => {
        const p = block.payload;
        const text = String(p.text ?? '');
        const title = String(p.title ?? p.alt ?? block.type);

        return (
          <section
            key={block.id}
            data-block-id={block.id}
            dir="auto"
            className="min-w-0 break-words"
          >
            {block.type === 'HEADING' ? (
              <div className="pt-1 pb-0.5 flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#DFC276] shrink-0"
                />
                <h4 className="text-[13px] sm:text-[14px] md:text-[15.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] leading-snug">
                  {text}
                </h4>
              </div>
            ) : block.type === 'TEXT' ? (
              <div className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 ps-4 pe-3.5 py-3">
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute top-2.5 start-0 bottom-2.5 w-[3px] rounded-e-full bg-gradient-to-b from-[#142B5F] to-[#0E7C86]"
                />
                {p.format === 'BULLETS' ? (
                  <ul className="space-y-2 text-[11.5px] sm:text-[12.5px] md:text-[13.5px] font-medium text-[#203442] dark:text-[#E2ECF4] leading-[1.85]">
                    {text
                      .split('\n')
                      .filter((line) => line.trim())
                      .map((line, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span
                            aria-hidden="true"
                            className="w-1.75 h-1.75 rotate-45 rounded-[1px] bg-[#0E7C86] dark:bg-[#38C6D4] shrink-0 mt-2"
                          />
                          <span>{line}</span>
                        </li>
                      ))}
                  </ul>
                ) : p.format === 'NUMBERED' ? (
                  <ol className="space-y-2 text-[11.5px] sm:text-[12.5px] md:text-[13.5px] font-medium text-[#203442] dark:text-[#E2ECF4] leading-[1.85]">
                    {text
                      .split('\n')
                      .filter((line) => line.trim())
                      .map((line, i) => (
                        <li key={i} className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-md bg-[#142B5F] text-[#DFC276] text-[10px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                            {i + 1}
                          </span>
                          <span>{line}</span>
                        </li>
                      ))}
                  </ol>
                ) : (
                  <p className="whitespace-pre-wrap text-[11.5px] sm:text-[12.5px] md:text-[13.5px] font-medium text-[#203442] dark:text-[#E2ECF4] leading-[1.9]">
                    {text}
                  </p>
                )}
              </div>
            ) : block.type === 'CODE' ? (
              <pre
                dir="ltr"
                className="max-w-full overflow-auto rounded-xl bg-[#0B1529] border border-[#142B5F]/30 p-3.5 md:p-4 text-[11.5px] sm:text-[12.5px] text-[#E2ECF4] leading-relaxed"
              >
                <code>{text}</code>
              </pre>
            ) : block.type === 'TABLE' ? (
              <div
                className="max-w-full overflow-x-auto rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-white dark:bg-[#0B1529]/70 shadow-2xs"
                tabIndex={0}
              >
                <table className="w-full border-collapse text-[11px] sm:text-[12px] md:text-[13px]">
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
                            <th scope="col" className="px-3 py-2.5 text-start font-extrabold" key={j}>
                              {cell}
                            </th>
                          ) : (
                            <td
                              className="border-t border-[#142B5F]/10 dark:border-[#7EAEE5]/20 px-3 py-2 font-medium text-[#203442] dark:text-[#E2ECF4]"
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
            ) : block.type === 'LINK' ? (
              <a
                className="inline-flex items-center gap-2 rounded-xl border border-[#0E7C86]/30 bg-[#F6F8FA] dark:bg-[#0B1529]/70 hover:bg-[#DDEFF2]/45 px-3.5 py-2 text-[11.5px] sm:text-[12.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4] transition-colors"
                href={String(p.url)}
                rel="noopener noreferrer"
                target="_blank"
              >
                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                <span>{title}</span>
              </a>
            ) : block.type === 'QUIZ' ? (
              <div className="rounded-xl border border-[#DFC276]/60 bg-[#FDFBF5] dark:bg-[#142B5F]/45 p-3.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex items-center gap-2">
                  <span className="w-8 h-8 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0">
                    <Award className="w-4 h-4" />
                  </span>
                  <span className="text-[12px] sm:text-[13px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9]">
                    {title === 'QUIZ' ? 'اختبار المحاضرة' : title}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-l from-[#142B5F] via-[#153B75] to-[#0E7C86] px-3.5 py-2 text-[11px] sm:text-xs font-bold text-white shadow-xs hover:opacity-95 cursor-pointer disabled:opacity-50"
                  onClick={() => onQuiz(block.quizId!)}
                >
                  <PlayCircle className="w-3.5 h-3.5 text-[#DFC276]" />
                  <span>{title === 'QUIZ' ? 'الاختبار / Assessment' : 'بدء الاختبار'}</span>
                </button>
              </div>
            ) : (
              <figure className="rounded-xl border border-[#142B5F]/12 dark:border-[#7EAEE5]/24 bg-[#F6F8FA] dark:bg-[#0B1529]/70 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-8 h-8 rounded-lg bg-[#142B5F] text-[#DFC276] flex items-center justify-center shrink-0">
                      {block.type === 'VIDEO' ? (
                        <Video className="w-4 h-4" />
                      ) : block.type === 'AUDIO' ? (
                        <Headphones className="w-4 h-4" />
                      ) : block.type === 'IMAGE' ? (
                        <ImageIcon className="w-4 h-4" />
                      ) : (
                        <FileText className="w-4 h-4" />
                      )}
                    </span>
                    <span className="text-[11.5px] sm:text-[12.5px] font-bold text-[#142B5F] dark:text-[#F1F5F9] truncate">
                      {title}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={busy}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#0E7C86]/35 bg-white dark:bg-[#10264A] hover:bg-[#DDEFF2]/45 px-3 py-1.5 text-[11px] font-bold text-[#0E7C86] dark:text-[#38C6D4] cursor-pointer disabled:opacity-50"
                    onClick={() =>
                      onAsset(
                        block.assetReferenceId!,
                        title,
                        block.type === 'VIDEO' && p.subtitleReferenceId
                          ? {
                              id: String(p.subtitleReferenceId),
                              language: String(p.subtitleLanguage),
                            }
                          : undefined,
                      )
                    }
                  >
                    <PlayCircle className="w-3.5 h-3.5" />
                    <span>{block.type === 'FILE' ? 'فتح / تنزيل الملف' : title}</span>
                  </button>
                </div>
                {media?.(block)}
                {Boolean(p.caption) && (
                  <figcaption className="text-[10.5px] sm:text-[11.5px] font-medium text-[#5C707C] dark:text-[#9BB4C7]">
                    {String(p.caption)}
                  </figcaption>
                )}
              </figure>
            )}
          </section>
        );
      })}
    </div>
  );
}
