import React from 'react';
import {
  BookOpen,
  Building2,
  Calendar,
  Clock,
  FileText,
  Globe,
  Heart,
} from 'lucide-react';
import type { PublicArticle, FavoriteToggleMeta } from '../types';
import { DetailBackButton, useDetailSearchTarget } from './DetailUi';
import { MajorSectionHeader } from './modal/MajorDetailPrimitives';
import { CulturalExchangeArticleContent } from './CulturalExchangeArticleContent';
import { PublishedRichArticleView } from './PublishedRichArticleView';

interface ArticleDetailProps {
  article?: PublicArticle;
  relatedArticles?: PublicArticle[];
  articleId?: string;
  articleSlug?: string;
  searchAnchor?: string;
  searchTerm?: string;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string, meta?: FavoriteToggleMeta) => void;
  onBack: () => void;
  onSelectRelated?: (slug: string) => void;
  isSaved?: boolean;
  onToggleSave?: (id: string) => void;
  onOpenScholarship?: (id: string) => void;
  onOpenUniversity?: (id: string) => void;
  onOpenCountry?: (id: string) => void;
  onOpenMajor?: (id: string) => void;
  onOpenExam?: (id: string) => void;
  onOpenCourse?: (id: string) => void;
}

export const ArticleDetail: React.FC<ArticleDetailProps> = ({
  article: propArticle,
  articleId,
  articleSlug,
  isFavorite,
  onToggleFavorite,
  onBack,
  onSelectRelated,
  isSaved = false,
  relatedArticles: relatedArticleItems = [],
  onToggleSave, searchAnchor, searchTerm, onOpenScholarship, onOpenUniversity, onOpenCountry, onOpenMajor, onOpenExam, onOpenCourse,
}) => {
  useDetailSearchTarget(searchAnchor, searchTerm);
  const targetId = propArticle?.id || articleId;
  const targetSlug = propArticle?.slug || articleSlug;
  const preview = import.meta.env.VITE_PUBLIC_TEMPLATE_DATA_MODE === 'prototype';
  const article = propArticle ? {
    ...propArticle,
    authorNameAr: propArticle.author,
    authorRoleAr: propArticle.reviewer || '',
    countryAr: propArticle.countryAr || 'دولي',
    sections: propArticle.sections.map((section, index) => ({
      id: String(index),
      headingAr: section.title,
      paragraphsAr: section.paragraphs || [],
      bulletsAr: section.bullets,
      calloutAr: undefined as string | undefined,
    })),
  } : undefined;
  if (!article) return <div role="status" className="p-6 text-center">المقال غير متاح<button type="button" onClick={onBack}>رجوع</button></div>;

  const savedState = isFavorite ?? isSaved;
  const handleToggleBookmark = onToggleFavorite || onToggleSave;

  const isCulturalExchange =
    preview && (article.id === 'art_cultural_exchange' ||
    article.slug === 'yemen-cultural-exchange-scholarships-guide');

  const relatedArticles = relatedArticleItems.filter(a => a.id !== article.id).slice(0, 3);

  const authorityAr = isCulturalExchange
    ? 'وزارة التعليم العالي والبحث العلمي — قطاع البعثات والعلاقات الثقافية'
    : article.authorRoleAr
      ? `${article.authorNameAr} — ${article.authorRoleAr}`
      : article.authorNameAr;

  return (
    <div
      className="w-full max-w-md md:max-w-[1120px] lg:max-w-[1160px] mx-auto pt-0 pb-12 text-start font-['Cairo',sans-serif] animate-in fade-in duration-200 bg-[var(--mn-surface-muted)] min-h-screen mn-panel mn-article-detail"
      dir="rtl"
    >
      {/* 1. EDITORIAL ARTICLE HEADER (ترويسة خاصة بالمقالات والأدلة المرجعية) */}
      <div className="relative w-full overflow-hidden bg-gradient-to-br from-[#142B5F] via-[#153B75] to-[#0E7C86] text-white border-b-2 border-[#DFC276] shadow-md">
        <div className="relative z-10 px-3.5 sm:px-5 md:px-8 py-4 md:py-5 space-y-3">
          {/* الصف العلوي: أيقونة نيلي بذهبي + عنوان المقال الرئيسي يميناً + زر المفضلة فوق زر الرجوع يساراً */}
          <div className="flex items-start justify-between gap-2.5 pb-3 border-b border-white/15">
            <div className="flex items-start gap-2.5 flex-1 min-w-0">
              <span
                aria-hidden="true"
                className="relative overflow-hidden mt-0.5 w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#142B5F] border-[1.5px] border-[#DFC276]/80 text-[#DFC276] flex items-center justify-center shrink-0 shadow-[0_2px_10px_rgba(0,0,0,0.22)]"
              >
                <span className="pointer-events-none absolute top-0 right-0 w-2 h-2 bg-[#DFC276] rounded-bl-[4px]" />
                <BookOpen className="w-4 h-4 sm:w-[18px] sm:h-[18px] text-[#DFC276] relative z-10" />
              </span>

              <h1 className="flex-1 min-w-0 pl-1 text-[14.5px] sm:text-[16px] md:text-[22px] lg:text-[24px] font-extrabold text-white leading-[1.6] drop-shadow-xs">
                {article.titleAr}
              </h1>
            </div>

            <div className="flex flex-col items-center gap-1.5 shrink-0 mn-panel">
              {handleToggleBookmark && (
                <button
                  type="button"
                  onClick={() => {
                    if (onToggleFavorite) {
                      onToggleFavorite(article.id, {
                        title: article.titleAr,
                        subtitle: article.categoryAr || article.excerptAr,
                        meta: article.categoryAr,
                        slug: article.slug || article.id,
                      });
                    } else if (onToggleSave) {
                      onToggleSave(article.id);
                    }
                  }}
                  className="mn-detail-close transition-all active:scale-95 cursor-pointer"
                  aria-label={savedState ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                  title={savedState ? 'إزالة من المفضلة' : 'إضافة إلى المفضلة'}
                >
                  <Heart
                    className={`h-3.5 w-3.5 md:h-4 md:w-4 ${
                      savedState
                        ? 'fill-[#0E7C86] text-[#0E7C86] dark:fill-[#38C6D4] dark:text-[#38C6D4]'
                        : 'text-[#142B5F] dark:text-[#DFC276]'
                    }`}
                  />
                </button>
              )}
              <DetailBackButton onBack={onBack} mode="back" />
            </div>
          </div>

          {/* جهة الاختصاص والمرجع التحريري داخل شريط المقال العلوي */}
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-[#142B5F]/90 border border-[#DFC276]/60 flex items-center justify-center shrink-0">
              <Building2 className="w-3.5 h-3.5 text-[#DFC276]" />
            </div>
            <p className="min-w-0 flex-1 text-[11px] sm:text-[12px] font-bold text-white leading-relaxed">
              {authorityAr}
            </p>
          </div>
        </div>
      </div>

      <div className="px-2 sm:px-3 md:px-4 space-y-3 md:space-y-4 z-20 relative pt-2.5 md:pt-4">
        {/* 2. شريط بيانات المقال التحريري الموحد (أيقونات ومربعات مطابقة لقالب الآيلتس والمنح) */}
        <div
          className="w-full bg-white dark:bg-[#10264A] rounded-2xl border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_12px_rgba(20,43,95,0.04)] overflow-hidden mn-panel"
          dir="rtl"
        >
          <div className="grid grid-cols-2 md:grid-cols-4 divide-x divide-x-reverse divide-[#142B5F]/10 dark:divide-white/10">
            {/* 1. تصنيف الدليل */}
            <div className="p-2.5 sm:p-3 flex items-center gap-2 min-w-0 border-b md:border-b-0 border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
              <span className="w-8 h-8 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0">
                <BookOpen className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] leading-tight">
                  تصنيف الدليل
                </span>
                <span className="block text-[10.5px] sm:text-[11.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] truncate mt-0.5">
                  {article.categoryAr}
                </span>
              </div>
            </div>

            {/* 2. الدولة / النطاق */}
            <div className="p-2.5 sm:p-3 flex items-center gap-2 min-w-0 border-b md:border-b-0 border-[#142B5F]/10 dark:border-[#7EAEE5]/24">
              <span className="w-8 h-8 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0">
                <Globe className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] leading-tight">
                  الدولة / النطاق
                </span>
                <span className="block text-[10.5px] sm:text-[11.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] truncate mt-0.5">
                  {article.countryAr}
                </span>
              </div>
            </div>

            {/* 3. وقت القراءة */}
            <div className="p-2.5 sm:p-3 flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] leading-tight">
                  وقت القراءة
                </span>
                <span className="block text-[10.5px] sm:text-[11.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] truncate mt-0.5">
                  {article.readingTime || '5 دقائق'}
                </span>
              </div>
            </div>

            {/* 4. تاريخ التحديث */}
            <div className="p-2.5 sm:p-3 flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-xl bg-[#DDEFF2]/75 dark:bg-[#142B5F] dark:border dark:border-[#7EAEE5]/25 text-[#0E7C86] dark:text-[#DFC276] flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" />
              </span>
              <div className="min-w-0 flex-1">
                <span className="block text-[9.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] leading-tight">
                  تاريخ التحديث
                </span>
                <span className="block text-[10.5px] sm:text-[11.5px] font-extrabold text-[#142B5F] dark:text-[#F1F5F9] truncate mt-0.5">
                  {article.updatedAt}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 3. MAIN CONTENT SECTIONS */}
        <div className="px-0 space-y-3 sm:space-y-4">
          {/* مربع موحد يوضح ماذا سيشرح هذا المقال */}
          <div className="relative w-full bg-white dark:bg-[#10264A] rounded-2xl px-2.5 sm:px-3.5 md:px-5 py-3.5 sm:py-4 md:py-5 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden space-y-2.5 mn-panel">
            <MajorSectionHeader
              icon={BookOpen}
              title="ماذا سيشرح لك هذا المقال؟"
              className="mb-1"
            />
            <div className="relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#0E7C86]/25 dark:border-[#38C6D4]/25 p-3 md:p-3.5 pr-3.5 shadow-2xs w-full">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-2.5 bottom-2.5 right-0 w-[3px] rounded-l-full bg-[linear-gradient(180deg,#0E7C86_0%,#142B5F_100%)] dark:bg-[linear-gradient(180deg,#38C6D4_0%,#0E7C86_100%)]"
              />
              <p className="w-full text-[10.5px] sm:text-[11.5px] font-bold text-[#142B5F]/90 dark:text-[#DCE8F2] leading-[1.9] text-justify">
                <span
                  aria-hidden="true"
                  className="inline-block w-2 h-2 rotate-45 rounded-[1.5px] bg-[#0E7C86] dark:bg-[#38C6D4] align-middle ml-2 shrink-0"
                />
                {isCulturalExchange ? (
                  <>
                    يشرح هذا الدليل المرجعي خطوة بخطوة كل ما يحتاج الطالب اليمني معرفته حول{' '}
                    <strong className="text-[#142B5F] dark:text-[#F1F5F9]">منح التبادل الثقافي</strong> المقدمة عبر وزارة التعليم العالي؛ بدءًا من مفهوم التبادل الثقافي وشروط الأهلية لآخر دفعتين، والفرق الدقيق بينه وبين المنح الخارجية المستقلة، مرورًا بطريقة حساب معدل المفاضلة الموزون (30% للثانوية و70% للاختبار) والمواد والوحدات المقررة، وصولًا إلى ملاحق التقديم التفصيلية لكل دولة (المجر، الصين، جامعة الأمير محمد بن فهد، مصر، الجزائر، كوبا، وباكستان)، وطريقة توزيع المقاعد بين المحافظات، وإجراءات التظلمات وما بعد القبول حتى السفر.
                  </>
                ) : (
                  article.excerptAr
                )}
              </p>
            </div>
          </div>

          {/* Official Body Template: Full Cultural Exchange Guide OR Published Rich DB View OR Prototype Sections */}
          {isCulturalExchange ? (
            <CulturalExchangeArticleContent />
          ) : 'body' in article && article.body ? (
            <PublishedRichArticleView body={article.body} title={article.titleAr} />
          ) : (
            <div className="space-y-4 sm:space-y-5 md:space-y-6">
              {article.sections.map((sec, idx) => (
                <div
                  key={sec.id}
                  className="relative w-full bg-white dark:bg-[#10264A] rounded-none md:rounded-2xl px-2.5 sm:px-3.5 md:px-6 py-3.5 sm:py-4 md:py-6 border-y md:border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden space-y-3 md:space-y-4 mn-panel"
                >
                  <MajorSectionHeader
                    icon={BookOpen}
                    title={`${idx + 1}. ${sec.headingAr}`}
                    className="mb-1"
                  />

                  <div className="space-y-2.5 md:space-y-3 w-full">
                    {sec.paragraphsAr.map((p, pIdx) => (
                      <div
                        key={pIdx}
                        className="rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 p-3 md:p-4 shadow-2xs w-full"
                      >
                        <p className="w-full text-[11.5px] sm:text-[12px] font-bold text-[#203442] dark:text-[#DCE7F0] leading-[1.85] text-justify">
                          {p}
                        </p>
                      </div>
                    ))}
                  </div>

                  {sec.bulletsAr && sec.bulletsAr.length > 0 && (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 md:gap-3 pt-0.5 items-stretch w-full">
                      {sec.bulletsAr.map((b, bIdx) => (
                        <div
                          key={bIdx}
                          className="p-2.5 md:p-3.5 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/8 dark:border-[#7EAEE5]/22 shadow-2xs w-full h-full flex items-center"
                        >
                          <p className="w-full text-[11.5px] sm:text-[12px] font-bold text-[#203442] dark:text-[#DCE7F0] leading-[1.85] text-justify">
                            <span
                              aria-hidden="true"
                              className="inline-block w-2 h-2 rounded-full bg-[#0E7C86] dark:bg-[#38C6D4] align-middle ml-2 shrink-0"
                            />
                            {b}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {sec.calloutAr && (
                    <div className="relative p-3 md:p-4 pr-4 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 overflow-hidden w-full">
                      <span
                        aria-hidden="true"
                        className="pointer-events-none absolute top-2.5 bottom-2.5 right-0 w-[3.5px] rounded-l-full bg-[linear-gradient(180deg,#142B5F_0%,#0E7C86_100%)]"
                      />
                      <p className="w-full text-[11.5px] sm:text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] leading-[1.85] text-justify">
                        <span
                          aria-hidden="true"
                          className="relative inline-flex w-3.5 h-3.5 border-t-[2px] border-r-[2px] border-[#142B5F] dark:border-[#DFC276] rounded-tr-[3px] items-center justify-center align-middle ml-2 shrink-0"
                        >
                          <span className="w-1.5 h-1.5 bg-[#142B5F] dark:bg-[#DFC276]" />
                        </span>
                        {sec.calloutAr}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {propArticle?.linkedEntities?.length ? (
            <section className="relative w-full bg-white dark:bg-[#10264A] rounded-none md:rounded-2xl px-2.5 sm:px-3.5 md:px-6 py-3.5 sm:py-4 md:py-5 border-y md:border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] overflow-hidden space-y-3 mn-panel">
              <MajorSectionHeader icon={Building2} title="محتوى مرتبط" className="mb-1" />
              <div className="flex flex-wrap gap-2">
                {propArticle.linkedEntities.map((entity, index) => (
                  <button
                    type="button"
                    key={index}
                    className="px-3.5 py-2 rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/12 dark:border-[#7EAEE5]/28 hover:border-[#0E7C86]/50 text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] hover:text-[#0E7C86] dark:hover:text-[#38C6D4] transition-colors cursor-pointer"
                    disabled={!entity.id}
                    onClick={() => {
                      const open = {
                        SCHOLARSHIP: onOpenScholarship,
                        UNIVERSITY: onOpenUniversity,
                        COUNTRY: onOpenCountry,
                        MAJOR: onOpenMajor,
                        EXAM: onOpenExam,
                        COURSE: onOpenCourse,
                      }[entity.type];
                      if (entity.id) open?.(entity.id);
                    }}
                  >
                    {entity.name}
                  </button>
                ))}
              </div>
            </section>
          ) : null}

          {/* Related Articles Section */}
          {relatedArticles.length > 0 && (
            <div className="relative w-full bg-white dark:bg-[#10264A] rounded-none md:rounded-2xl px-2.5 sm:px-3.5 md:px-6 py-3.5 sm:py-4 md:py-6 border-y md:border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 shadow-[0_2px_14px_rgba(20,43,95,0.045)] dark:shadow-[0_6px_20px_rgba(0,0,0,0.25)] overflow-hidden space-y-3.5 md:space-y-4 mn-panel">
              <MajorSectionHeader
                icon={FileText}
                title="أدلة ومقالات ذات صلة"
                className="mb-1"
              />

              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 md:gap-4 items-stretch w-full">
                {relatedArticles.map((rel) => (
                  <div
                    role="button"
                    tabIndex={0}
                    onKeyDown={(event) => {
                      if (
                        event.target === event.currentTarget &&
                        (event.key === 'Enter' || event.key === ' ')
                      ) {
                        event.preventDefault();
                        event.currentTarget.click();
                      }
                    }}
                    key={rel.id}
                    onClick={() => onSelectRelated && onSelectRelated(rel.slug)}
                    className="group relative overflow-hidden rounded-xl bg-[#F6F8FA] dark:bg-[#0B1529]/70 border border-[#142B5F]/10 dark:border-[#7EAEE5]/24 hover:border-[#0E7C86]/50 p-3 md:p-4 transition-all cursor-pointer flex flex-col justify-between h-full shadow-2xs"
                  >
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 right-0 w-3.5 h-7 rounded-tr-xl border-t-[2.5px] border-r-[2.5px] border-[#0E7C86]"
                    />
                    <div className="space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-block text-[10.5px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                          {rel.categoryAr}
                        </span>
                        <span className="text-[10px] font-bold text-[#0E7C86] dark:text-[#38C6D4]">
                          {rel.readingTime}
                        </span>
                      </div>
                      <h4 className="text-[12px] font-bold text-[#142B5F] dark:text-[#F1F5F9] group-hover:text-[#0E7C86] dark:group-hover:text-[#38C6D4] transition-colors line-clamp-2 leading-[1.6]">
                        {rel.titleAr}
                      </h4>
                      <p className="text-[10.5px] font-bold text-[#5C707C] dark:text-[#9BB4C7] line-clamp-2 leading-[1.65]">
                        {rel.excerptAr}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
