import { describe, expect, it } from 'vitest';
import {
  buildStarterTemplateHtml,
  convertLongFormTextToSafeCmsHtml,
  countArticleSections,
  countArticleWords,
  estimateReadingMinutes,
  generateSafeCmsSlug,
  parseBodyToSections,
  sanitizeCmsSafeHtml,
  serializeSectionsToBody,
  validateSafeRichTextClient,
} from '../../src/features/cms/cmsArticleAuthoring';

describe('CMS rich article authoring helpers', () => {
  it('generates valid lowercase Latin CMS slugs from Arabic and English titles', () => {
    const arSlug = generateSafeCmsSlug('الدليل الشامل لمنح التبادل الثقافي اليمني 2026');
    expect(arSlug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(arSlug).toContain('yemen');
    expect(arSlug).toContain('2026');

    const enSlug = generateSafeCmsSlug('  Oxford University — Study Guide 2026!  ');
    expect(enSlug).toBe('oxford-university-study-guide-2026');
  });

  it('converts long Markdown text with headings, bullets, callouts, and tables into safe CMS HTML', () => {
    const markdown = [
      '## ١. شروط الأهلية',
      'المعدل المطلوب >= 85% للبكالوريوس.',
      '### أولًا: الوثائق',
      '- جواز السفر',
      '- شهادة الثانوية',
      '> القاعدة الذهبية: قدّم مبكرًا قبل إغلاق المنصة.',
      '| الدولة | المقاعد |',
      '| --- | --- |',
      '| المجر | 62 |',
      '| الصين | 32 |',
    ].join('\n');

    const html = convertLongFormTextToSafeCmsHtml(markdown);
    expect(validateSafeRichTextClient(html).valid).toBe(true);
    expect(html).toContain('<h2>١. شروط الأهلية</h2>');
    expect(html).toContain('≥ 85%');
    expect(html).toContain('<h3>أولًا: الوثائق</h3>');
    expect(html).toContain('<ul>');
    expect(html).toContain('<blockquote>');
    expect(html).toContain('| المجر | 62 |');
    expect(countArticleSections(html)).toBe(1);
    expect(countArticleWords(html)).toBeGreaterThan(15);
    expect(estimateReadingMinutes(html)).toBe(1);
  });

  it('round-trips multi-section HTML with tables, lists, and callouts without losing structure', () => {
    const starter = buildStarterTemplateHtml('study_guide', 'ar');
    expect(validateSafeRichTextClient(starter).valid).toBe(true);

    const parsed = parseBodyToSections(starter);
    expect(parsed.length).toBe(4);
    expect(parsed[2].blocks.some((b) => b.kind === 'table')).toBe(true);

    const serialized = serializeSectionsToBody(parsed);
    expect(validateSafeRichTextClient(serialized).valid).toBe(true);
    expect(countArticleSections(serialized)).toBe(4);
    expect(serialized).toContain('<blockquote>');
    expect(serialized).toContain('| المعيار | المسار الأول | المسار الثاني |');
  });

  it('sanitizes unsafe tags and stray angle brackets safely', () => {
    const dirty = '<h2>عنوان</h2><script>alert(1)</script><p>الدرجة >= 90 و <= 100</p><div onclick="x()">نص آمن</div>';
    const clean = sanitizeCmsSafeHtml(dirty);
    expect(validateSafeRichTextClient(clean).valid).toBe(true);
    expect(clean).not.toContain('<script');
    expect(clean).not.toContain('onclick');
    expect(clean).toContain('≥ 90');
    expect(clean).toContain('≤ 100');
    expect(clean).toContain('نص آمن');
  });
});
