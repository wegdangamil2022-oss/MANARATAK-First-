import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Bold,
  ChevronDown,
  ChevronUp,
  Copy,
  Eye,
  FileCode2,
  FileUp,
  Heading2,
  Heading3,
  Heading4,
  Layers,
  Link2,
  List,
  ListOrdered,
  Plus,
  Quote,
  ShieldCheck,
  Sparkles,
  Table2,
  Trash2,
  Wand2,
} from 'lucide-react';
import { CmsRichText } from '@manaratak/ui';
import {
  buildStarterTemplateHtml,
  CMS_BODY_MAX_CHARS,
  CmsArticleBlock,
  CmsArticleSectionDraft,
  CmsBlockKind,
  convertLongFormTextToSafeCmsHtml,
  countArticleSections,
  countArticleWords,
  estimateReadingMinutes,
  nextDraftId,
  parseBodyToSections,
  sanitizeCmsSafeHtml,
  serializeSectionsToBody,
  validateSafeRichTextClient,
} from './cmsArticleAuthoring';

interface CmsRichArticleComposerProps {
  body: string;
  locale: 'ar' | 'en';
  uiLanguage: string;
  disabled: boolean;
  title: string;
  summary: string;
  onChangeBody: (nextBody: string) => void;
  onAutoReadingTime: (minutes: string) => void;
  onAutoFillSummaryAndSeo?: (plainExcerpt: string) => void;
}

type ComposerMode = 'sections' | 'editor' | 'import';

export function CmsRichArticleComposer({
  body,
  locale,
  uiLanguage,
  disabled,
  title,
  summary,
  onChangeBody,
  onAutoReadingTime,
  onAutoFillSummaryAndSeo,
}: CmsRichArticleComposerProps) {
  const ar = uiLanguage === 'ar';
  const [mode, setMode] = useState<ComposerMode>('sections');
  const [showLivePreview, setShowLivePreview] = useState(false);
  const [collapsedIds, setCollapsedIds] = useState<Record<string, boolean>>({});
  const [importDraft, setImportDraft] = useState('');
  const [importMergeMode, setImportMergeMode] = useState<'replace' | 'append'>('replace');
  const [importStatus, setImportStatus] = useState('');
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const defaultSectionTitle = locale === 'ar' ? 'القسم الأول' : 'Section 1';
  const sections = useMemo(
    () => parseBodyToSections(body, defaultSectionTitle),
    [body, defaultSectionTitle],
  );
  const wordCount = useMemo(() => countArticleWords(body), [body]);
  const sectionCount = useMemo(() => countArticleSections(body), [body]);
  const estimatedMinutes = useMemo(() => estimateReadingMinutes(body), [body]);
  const safety = useMemo(() => validateSafeRichTextClient(body), [body]);

  const commitSections = (next: CmsArticleSectionDraft[]) => {
    onChangeBody(serializeSectionsToBody(next));
  };

  const toggleCollapse = (id: string) => {
    setCollapsedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const setAllCollapsed = (collapsed: boolean) => {
    const map: Record<string, boolean> = {};
    for (const sec of sections) map[sec.id] = collapsed;
    setCollapsedIds(map);
  };

  const addSection = () => {
    const num = sections.length + 1;
    const next: CmsArticleSectionDraft[] = [
      ...sections,
      {
        id: nextDraftId('sec'),
        title: locale === 'ar' ? `قسم جديد (${num})` : `New Section (${num})`,
        blocks: [{ id: nextDraftId('blk'), kind: 'paragraph', text: '' }],
      },
    ];
    commitSections(next);
  };

  const updateSectionTitle = (secIndex: number, nextTitle: string) => {
    const next = sections.map((sec, idx) => (idx === secIndex ? { ...sec, title: nextTitle } : sec));
    commitSections(next);
  };

  const moveSection = (secIndex: number, direction: -1 | 1) => {
    const target = secIndex + direction;
    if (target < 0 || target >= sections.length) return;
    const next = [...sections];
    const [moved] = next.splice(secIndex, 1);
    next.splice(target, 0, moved);
    commitSections(next);
  };

  const duplicateSection = (secIndex: number) => {
    const source = sections[secIndex];
    if (!source) return;
    const clone: CmsArticleSectionDraft = {
      id: nextDraftId('sec'),
      title: `${source.title} (${ar ? 'نسخة' : 'Copy'})`,
      blocks: source.blocks.map((blk) => ({
        ...blk,
        id: nextDraftId('blk'),
        items: blk.items ? [...blk.items] : undefined,
        tableHeaders: blk.tableHeaders ? [...blk.tableHeaders] : undefined,
        tableRows: blk.tableRows ? blk.tableRows.map((row) => [...row]) : undefined,
      })),
    };
    const next = [...sections];
    next.splice(secIndex + 1, 0, clone);
    commitSections(next);
  };

  const deleteSection = (secIndex: number) => {
    if (sections.length <= 1) {
      commitSections([
        {
          id: nextDraftId('sec'),
          title: defaultSectionTitle,
          blocks: [{ id: nextDraftId('blk'), kind: 'paragraph', text: '' }],
        },
      ]);
      return;
    }
    commitSections(sections.filter((_, idx) => idx !== secIndex));
  };

  const addBlock = (secIndex: number, kind: CmsBlockKind) => {
    const newBlock: CmsArticleBlock =
      kind === 'table'
        ? {
            id: nextDraftId('blk'),
            kind: 'table',
            text: '',
            tableHeaders:
              locale === 'ar'
                ? ['المعيار', 'التفاصيل']
                : ['Criteria', 'Details'],
            tableRows:
              locale === 'ar'
                ? [['البند الأول', 'الوصف التفصيلي هنا']]
                : [['Item 1', 'Detailed description']],
          }
        : kind === 'bullets' || kind === 'numbered'
          ? {
              id: nextDraftId('blk'),
              kind,
              text: locale === 'ar' ? 'النقطة الأولى\nالنقطة الثانية' : 'First item\nSecond item',
              items: locale === 'ar' ? ['النقطة الأولى', 'النقطة الثانية'] : ['First item', 'Second item'],
            }
          : {
              id: nextDraftId('blk'),
              kind,
              text: '',
            };
    const next = sections.map((sec, idx) =>
      idx === secIndex ? { ...sec, blocks: [...sec.blocks, newBlock] } : sec,
    );
    commitSections(next);
  };

  const updateBlock = (secIndex: number, blkIndex: number, patch: Partial<CmsArticleBlock>) => {
    const next = sections.map((sec, sIdx) =>
      sIdx === secIndex
        ? {
            ...sec,
            blocks: sec.blocks.map((blk, bIdx) => (bIdx === blkIndex ? { ...blk, ...patch } : blk)),
          }
        : sec,
    );
    commitSections(next);
  };

  const moveBlock = (secIndex: number, blkIndex: number, direction: -1 | 1) => {
    const sec = sections[secIndex];
    if (!sec) return;
    const target = blkIndex + direction;
    if (target < 0 || target >= sec.blocks.length) return;
    const blocks = [...sec.blocks];
    const [moved] = blocks.splice(blkIndex, 1);
    blocks.splice(target, 0, moved);
    const next = sections.map((s, idx) => (idx === secIndex ? { ...s, blocks } : s));
    commitSections(next);
  };

  const deleteBlock = (secIndex: number, blkIndex: number) => {
    const next = sections.map((sec, sIdx) =>
      sIdx === secIndex
        ? { ...sec, blocks: sec.blocks.filter((_, bIdx) => bIdx !== blkIndex) }
        : sec,
    );
    commitSections(next);
  };

  const insertSnippet = (before: string, after = '', placeholder = '') => {
    const el = textareaRef.current;
    if (!el) {
      const addition = `${before}${placeholder}${after}`;
      onChangeBody(body ? `${body}\n${addition}` : addition);
      return;
    }
    const start = el.selectionStart ?? body.length;
    const end = el.selectionEnd ?? body.length;
    const selectedText = body.slice(start, end) || placeholder;
    const next = `${body.slice(0, start)}${before}${selectedText}${after}${body.slice(end)}`;
    onChangeBody(next);
  };

  const handleApplyImport = () => {
    if (!importDraft.trim()) return;
    const converted = convertLongFormTextToSafeCmsHtml(importDraft);
    const nextBody =
      importMergeMode === 'append' && body.trim()
        ? `${body.trim()}\n${converted}`
        : converted;
    onChangeBody(nextBody);
    const minutes = String(estimateReadingMinutes(nextBody));
    onAutoReadingTime(minutes);
    if (onAutoFillSummaryAndSeo) {
      const plain = converted.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      onAutoFillSummaryAndSeo(plain.slice(0, 165));
    }
    setImportStatus(
      ar
        ? `تم تحويل المحتوى بنجاح (${countArticleSections(converted)} قسم، ${countArticleWords(converted)} كلمة) وتحديث مدة القراءة إلى ${minutes} دقيقة.`
        : `Converted cleanly (${countArticleSections(converted)} sections, ${countArticleWords(converted)} words) and updated reading time to ${minutes} min.`,
    );
    setImportDraft('');
    setMode('sections');
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      setImportDraft(text);
      setImportStatus(
        ar
          ? `تم تحميل الملف "${file.name}" (${text.length.toLocaleString()} حرف). راجعه ثم اضغط «تحويل وإدراج في المقال».`
          : `Loaded "${file.name}" (${text.length.toLocaleString()} chars). Review and click Convert & Insert.`,
      );
    };
    reader.readAsText(file);
    event.target.value = '';
  };

  const blockLabel = (kind: CmsBlockKind) => {
    const labels: Record<CmsBlockKind, [string, string]> = {
      subheading: ['عنوان فرعي (H3)', 'Subheading (H3)'],
      card_title: ['عنوان بطاقة فرعية (H4)', 'Card heading (H4)'],
      paragraph: ['فقرة نصية', 'Paragraph'],
      bullets: ['قائمة نقطية', 'Bullet list'],
      numbered: ['قائمة مرقمة / خطوات', 'Numbered steps'],
      callout: ['قاعدة ذهبية / تنبيه مهم', 'Golden rule / callout'],
      table: ['جدول بيانات منظم', 'Structured table'],
    };
    return ar ? labels[kind][0] : labels[kind][1];
  };

  return (
    <div className="cms-composer">
      {/* Top Mode Bar + Live Stats */}
      <div className="cms-composer-header">
        <div className="cms-composer-modes" role="tablist" aria-label={ar ? 'أوضاع تحرير المحتوى' : 'Content editor modes'}>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'sections'}
            className={mode === 'sections' ? 'active' : ''}
            onClick={() => setMode('sections')}
          >
            <Layers size={15} />
            {ar ? 'بناء بالأقسام (للمقالات الطويلة)' : 'Section builder'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'editor'}
            className={mode === 'editor' ? 'active' : ''}
            onClick={() => setMode('editor')}
          >
            <FileCode2 size={15} />
            {ar ? 'المحرر النصي وشريط التنسيق' : 'Rich HTML editor'}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'import'}
            className={mode === 'import' ? 'active' : ''}
            onClick={() => setMode('import')}
          >
            <FileUp size={15} />
            {ar ? 'استيراد / لصق محتوى طويل' : 'Bulk import (MD / TXT)'}
          </button>
        </div>

        <button
          type="button"
          className={`cms-mini-btn ${showLivePreview ? 'active' : ''}`}
          onClick={() => setShowLivePreview((prev) => !prev)}
        >
          <Eye size={14} />
          {showLivePreview
            ? ar ? 'إخفاء المعاينة السريعة' : 'Hide preview'
            : ar ? 'معاينة سريعة' : 'Quick preview'}
        </button>
      </div>

      {/* Live Metrics & Safety Strip */}
      <div className="cms-stats-bar">
        <span>
          <strong>{sectionCount}</strong> {ar ? 'قسم رئيسي' : 'sections'}
        </span>
        <span>
          <strong>{wordCount.toLocaleString()}</strong> {ar ? 'كلمة' : 'words'}
        </span>
        <span>
          <strong>{body.length.toLocaleString()}</strong> / {CMS_BODY_MAX_CHARS.toLocaleString()}{' '}
          {ar ? 'حرف' : 'chars'}
        </span>
        <button
          type="button"
          className="cms-mini-link"
          disabled={disabled}
          onClick={() => onAutoReadingTime(String(estimatedMinutes))}
        >
          <Sparkles size={13} />
          {ar
            ? `تحديث مدة القراءة (${estimatedMinutes} دقيقة)`
            : `Set reading time (${estimatedMinutes} min)`}
        </button>

        {safety.valid ? (
          <span className="cms-safety-ok">
            <ShieldCheck size={14} />
            {ar ? 'تنسيق آمن ومعتمد للنشر' : 'Safe CMS HTML verified'}
          </span>
        ) : (
          <span className="cms-safety-warn">
            {ar
              ? `يوجد وسم أو رمز غير مسموح (${safety.sample ?? safety.reason})`
              : `Unsupported tag or bracket (${safety.sample ?? safety.reason})`}
            <button
              type="button"
              className="cms-mini-btn"
              disabled={disabled}
              onClick={() => onChangeBody(sanitizeCmsSafeHtml(body))}
            >
              <Wand2 size={13} />
              {ar ? 'تنظيف تلقائي' : 'Auto-fix'}
            </button>
          </span>
        )}
      </div>

      {importStatus && <p className="cms-note">{importStatus}</p>}

      {/* MODE 1: VISUAL MULTI-SECTION BUILDER */}
      {mode === 'sections' && (
        <div className="cms-sections-builder">
          <div className="cms-builder-toolbar">
            <button
              type="button"
              className="cms-mini-btn primary"
              disabled={disabled}
              onClick={addSection}
            >
              <Plus size={14} />
              {ar ? 'إضافة قسم رئيسي جديد' : 'Add section'}
            </button>
            <button
              type="button"
              className="cms-mini-btn"
              onClick={() => setAllCollapsed(true)}
            >
              {ar ? 'طي جميع الأقسام' : 'Collapse all'}
            </button>
            <button
              type="button"
              className="cms-mini-btn"
              onClick={() => setAllCollapsed(false)}
            >
              {ar ? 'فتح جميع الأقسام' : 'Expand all'}
            </button>
            <button
              type="button"
              className="cms-mini-btn"
              disabled={disabled}
              onClick={() => {
                if (
                  body.trim() &&
                  !window.confirm(
                    ar
                      ? 'سيُضاف قالب دليل متعدد الأقسام إلى نهاية المحتوى الحالي. هل تريد المتابعة؟'
                      : 'Append a multi-section study guide template to the current draft?',
                  )
                )
                  return;
                const tpl = buildStarterTemplateHtml('study_guide', locale);
                onChangeBody(body.trim() ? `${body.trim()}\n${tpl}` : tpl);
              }}
            >
              <Sparkles size={14} />
              {ar ? 'إدراج قالب دليل جاهز' : 'Insert guide template'}
            </button>
          </div>

          <div className="cms-section-list">
            {sections.map((sec, secIdx) => {
              const collapsed = Boolean(collapsedIds[sec.id]);
              return (
                <div key={sec.id} className="cms-section-card">
                  <div className="cms-section-card-head">
                    <span className="cms-section-num">{secIdx + 1}</span>
                    <input
                      type="text"
                      dir={locale === 'ar' ? 'rtl' : 'ltr'}
                      disabled={disabled}
                      value={sec.title}
                      placeholder={ar ? 'عنوان القسم الرئيسي (H2)...' : 'Section heading (H2)...'}
                      onChange={(e) => updateSectionTitle(secIdx, e.target.value)}
                    />
                    <div className="cms-section-card-actions">
                      <button
                        type="button"
                        disabled={disabled || secIdx === 0}
                        title={ar ? 'تحريك لأعلى' : 'Move up'}
                        onClick={() => moveSection(secIdx, -1)}
                      >
                        <ArrowUp size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={disabled || secIdx === sections.length - 1}
                        title={ar ? 'تحريك لأسفل' : 'Move down'}
                        onClick={() => moveSection(secIdx, 1)}
                      >
                        <ArrowDown size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        title={ar ? 'تكرار القسم' : 'Duplicate section'}
                        onClick={() => duplicateSection(secIdx)}
                      >
                        <Copy size={14} />
                      </button>
                      <button
                        type="button"
                        disabled={disabled}
                        title={ar ? 'حذف القسم' : 'Delete section'}
                        onClick={() => deleteSection(secIdx)}
                      >
                        <Trash2 size={14} />
                      </button>
                      <button
                        type="button"
                        title={collapsed ? (ar ? 'توسيع' : 'Expand') : ar ? 'طي' : 'Collapse'}
                        onClick={() => toggleCollapse(sec.id)}
                      >
                        {collapsed ? <ChevronDown size={15} /> : <ChevronUp size={15} />}
                      </button>
                    </div>
                  </div>

                  {!collapsed && (
                    <div className="cms-section-card-body">
                      {sec.blocks.map((blk, blkIdx) => (
                        <div key={blk.id} className={`cms-block-item kind-${blk.kind}`}>
                          <div className="cms-block-head">
                            <span className="cms-block-badge">{blockLabel(blk.kind)}</span>
                            <div className="cms-block-actions">
                              <button
                                type="button"
                                disabled={disabled || blkIdx === 0}
                                onClick={() => moveBlock(secIdx, blkIdx, -1)}
                                title={ar ? 'أعلى' : 'Up'}
                              >
                                <ArrowUp size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={disabled || blkIdx === sec.blocks.length - 1}
                                onClick={() => moveBlock(secIdx, blkIdx, 1)}
                                title={ar ? 'أسفل' : 'Down'}
                              >
                                <ArrowDown size={13} />
                              </button>
                              <button
                                type="button"
                                disabled={disabled}
                                onClick={() => deleteBlock(secIdx, blkIdx)}
                                title={ar ? 'حذف' : 'Delete'}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>

                          {(blk.kind === 'subheading' || blk.kind === 'card_title') && (
                            <input
                              type="text"
                              dir={locale === 'ar' ? 'rtl' : 'ltr'}
                              disabled={disabled}
                              value={blk.text}
                              placeholder={
                                blk.kind === 'subheading'
                                  ? ar ? 'مثال: أولًا: شروط الأهلية والتقديم' : 'Subheading...'
                                  : ar ? 'عنوان البطاقة الداخلية...' : 'Card title...'
                              }
                              onChange={(e) => updateBlock(secIdx, blkIdx, { text: e.target.value })}
                            />
                          )}

                          {(blk.kind === 'paragraph' || blk.kind === 'callout') && (
                            <textarea
                              dir={locale === 'ar' ? 'rtl' : 'ltr'}
                              disabled={disabled}
                              rows={blk.kind === 'callout' ? 3 : 4}
                              value={blk.text}
                              placeholder={
                                blk.kind === 'callout'
                                  ? ar ? 'القاعدة الذهبية أو التنبيه المهم...' : 'Golden rule or key highlight...'
                                  : ar ? 'اكتب الفقرة هنا...' : 'Write paragraph text...'
                              }
                              onChange={(e) => updateBlock(secIdx, blkIdx, { text: e.target.value })}
                            />
                          )}

                          {(blk.kind === 'bullets' || blk.kind === 'numbered') && (
                            <textarea
                              dir={locale === 'ar' ? 'rtl' : 'ltr'}
                              disabled={disabled}
                              rows={4}
                              value={(blk.items ?? blk.text.split('\n')).join('\n')}
                              placeholder={
                                ar
                                  ? 'اكتب كل بند في سطر مستقل...'
                                  : 'Write each item on its own line...'
                              }
                              onChange={(e) => {
                                const raw = e.target.value;
                                updateBlock(secIdx, blkIdx, {
                                  text: raw,
                                  items: raw.split('\n'),
                                });
                              }}
                            />
                          )}

                          {blk.kind === 'table' && (
                            <div className="cms-table-editor">
                              <div className="cms-table-editor-actions">
                                <button
                                  type="button"
                                  className="cms-mini-btn"
                                  disabled={disabled}
                                  onClick={() => {
                                    const headers = [...(blk.tableHeaders ?? ['Col 1', 'Col 2'])];
                                    const rows = [...(blk.tableRows ?? [])];
                                    rows.push(headers.map(() => ''));
                                    updateBlock(secIdx, blkIdx, { tableHeaders: headers, tableRows: rows });
                                  }}
                                >
                                  <Plus size={12} />
                                  {ar ? 'إضافة صف' : 'Add row'}
                                </button>
                                <button
                                  type="button"
                                  className="cms-mini-btn"
                                  disabled={disabled || (blk.tableHeaders?.length ?? 0) >= 6}
                                  onClick={() => {
                                    const headers = [
                                      ...(blk.tableHeaders ?? ['Col 1', 'Col 2']),
                                      ar ? 'عمود جديد' : 'New column',
                                    ];
                                    const rows = (blk.tableRows ?? []).map((row) => [...row, '']);
                                    updateBlock(secIdx, blkIdx, { tableHeaders: headers, tableRows: rows });
                                  }}
                                >
                                  <Plus size={12} />
                                  {ar ? 'إضافة عمود' : 'Add column'}
                                </button>
                              </div>

                              <div className="cms-table-grid-wrap">
                                <table>
                                  <thead>
                                    <tr>
                                      {(blk.tableHeaders ?? []).map((header, hIdx) => (
                                        <th key={hIdx}>
                                          <input
                                            type="text"
                                            dir={locale === 'ar' ? 'rtl' : 'ltr'}
                                            disabled={disabled}
                                            value={header}
                                            onChange={(e) => {
                                              const headers = [...(blk.tableHeaders ?? [])];
                                              headers[hIdx] = e.target.value;
                                              updateBlock(secIdx, blkIdx, { tableHeaders: headers });
                                            }}
                                          />
                                        </th>
                                      ))}
                                      <th />
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {(blk.tableRows ?? []).map((row, rIdx) => (
                                      <tr key={rIdx}>
                                        {(blk.tableHeaders ?? []).map((_, cIdx) => (
                                          <td key={cIdx}>
                                            <input
                                              type="text"
                                              dir={locale === 'ar' ? 'rtl' : 'ltr'}
                                              disabled={disabled}
                                              value={row[cIdx] ?? ''}
                                              onChange={(e) => {
                                                const rows = (blk.tableRows ?? []).map((r, idx) =>
                                                  idx === rIdx
                                                    ? (blk.tableHeaders ?? []).map((__, col) =>
                                                        col === cIdx ? e.target.value : (r[col] ?? ''),
                                                      )
                                                    : r,
                                                );
                                                updateBlock(secIdx, blkIdx, { tableRows: rows });
                                              }}
                                            />
                                          </td>
                                        ))}
                                        <td>
                                          <button
                                            type="button"
                                            disabled={disabled}
                                            onClick={() => {
                                              const rows = (blk.tableRows ?? []).filter((_, idx) => idx !== rIdx);
                                              updateBlock(secIdx, blkIdx, { tableRows: rows });
                                            }}
                                            title={ar ? 'حذف الصف' : 'Remove row'}
                                          >
                                            <Trash2 size={13} />
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          )}
                        </div>
                      ))}

                      <div className="cms-add-block-bar">
                        <span>{ar ? 'أضف عنصرًا داخل هذا القسم:' : 'Add block:'}</span>
                        <button type="button" disabled={disabled} onClick={() => addBlock(secIdx, 'subheading')}>
                          <Heading3 size={13} />
                          {ar ? 'عنوان فرعي' : 'Subheading'}
                        </button>
                        <button type="button" disabled={disabled} onClick={() => addBlock(secIdx, 'card_title')}>
                          <Heading4 size={13} />
                          {ar ? 'عنوان بطاقة' : 'Card title'}
                        </button>
                        <button type="button" disabled={disabled} onClick={() => addBlock(secIdx, 'paragraph')}>
                          <Plus size={13} />
                          {ar ? 'فقرة' : 'Paragraph'}
                        </button>
                        <button type="button" disabled={disabled} onClick={() => addBlock(secIdx, 'bullets')}>
                          <List size={13} />
                          {ar ? 'نقاط' : 'Bullets'}
                        </button>
                        <button type="button" disabled={disabled} onClick={() => addBlock(secIdx, 'numbered')}>
                          <ListOrdered size={13} />
                          {ar ? 'خطوات مرقمة' : 'Numbered'}
                        </button>
                        <button type="button" disabled={disabled} onClick={() => addBlock(secIdx, 'callout')}>
                          <Quote size={13} />
                          {ar ? 'قاعدة ذهبية' : 'Callout'}
                        </button>
                        <button type="button" disabled={disabled} onClick={() => addBlock(secIdx, 'table')}>
                          <Table2 size={13} />
                          {ar ? 'جدول' : 'Table'}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* MODE 2: DIRECT RICH HTML EDITOR WITH FORMATTING TOOLBAR */}
      {mode === 'editor' && (
        <div className="cms-direct-editor">
          <div className="cms-toolbar-btns">
            <button
              type="button"
              disabled={disabled}
              onClick={() => insertSnippet('<h2>', '</h2>\n', ar ? 'عنوان القسم الرئيسي' : 'Section Title')}
            >
              <Heading2 size={14} /> H2
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => insertSnippet('<h3>', '</h3>\n', ar ? 'عنوان فرعي' : 'Subheading')}
            >
              <Heading3 size={14} /> H3
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => insertSnippet('<h4>', '</h4>\n', ar ? 'عنوان بطاقة' : 'Card Heading')}
            >
              <Heading4 size={14} /> H4
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => insertSnippet('<strong>', '</strong>', ar ? 'نص مهم' : 'Bold text')}
            >
              <Bold size={14} /> {ar ? 'عريض' : 'Bold'}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                insertSnippet('<ul>\n<li>', '</li>\n</ul>\n', ar ? 'بند قائمة' : 'List item')
              }
            >
              <List size={14} /> {ar ? 'قائمة نقطية' : 'Bullets'}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                insertSnippet('<ol>\n<li>', '</li>\n</ol>\n', ar ? 'الخطوة الأولى' : 'Step one')
              }
            >
              <ListOrdered size={14} /> {ar ? 'قائمة مرقمة' : 'Numbered'}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                insertSnippet(
                  '<blockquote><p><strong>',
                  '</strong></p></blockquote>\n',
                  ar ? 'القاعدة الذهبية: ...' : 'Golden Rule: ...',
                )
              }
            >
              <Quote size={14} /> {ar ? 'تنبيه / قاعدة ذهبية' : 'Callout'}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                insertSnippet(
                  '<p>| المعيار | التفاصيل |<br>| --- | --- |<br>| البند 1 | الوصف |</p>\n',
                )
              }
            >
              <Table2 size={14} /> {ar ? 'جدول' : 'Table'}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() =>
                insertSnippet(
                  '<a href="https://example.org" target="_blank" rel="noopener noreferrer">',
                  '</a>',
                  ar ? 'الرابط الرسمي' : 'Official link',
                )
              }
            >
              <Link2 size={14} /> HTTPS
            </button>
          </div>
          <label className="block">
            <span className="mb-1 block text-sm font-bold">
              {ar ? 'نص المحتوى المنسّق' : 'Content body'}
            </span>
            <textarea
              ref={textareaRef}
              dir={locale === 'ar' ? 'rtl' : 'ltr'}
              required
              disabled={disabled}
              value={body}
              rows={20}
              onChange={(e) => onChangeBody(e.target.value)}
              className="input resize-y leading-7"
            />
          </label>
        </div>
      )}

      {/* MODE 3: LONG-FORM BULK IMPORT (PASTE MARKDOWN/WORD OR UPLOAD FILE) */}
      {mode === 'import' && (
        <div className="cms-import-panel">
          <p className="cms-note">
            {ar
              ? 'الصق مقالًا كاملًا من Word أو Google Docs أو Markdown (بعناوين ## و ### ونقاط - وجداول |...|) أو ارفع ملف .md / .txt، وسيحوّله النظام تلقائيًا إلى أقسام منارتك الآمنة دون أي أخطاء HTML.'
              : 'Paste a long Markdown or plain-text article (with ## / ### headings, bullets, and |...| tables) or upload a .md/.txt file to convert it automatically into safe structured CMS sections.'}
          </p>

          <div className="cms-builder-toolbar">
            <input
              ref={fileInputRef}
              type="file"
              accept=".md,.txt,.html,text/plain,text/markdown"
              className="cms-hidden-input"
              onChange={handleFileUpload}
            />
            <button
              type="button"
              className="cms-mini-btn"
              disabled={disabled}
              onClick={() => fileInputRef.current?.click()}
            >
              <FileUp size={14} />
              {ar ? 'اختيار ملف (.md / .txt)' : 'Upload .md / .txt file'}
            </button>

            <label className="cms-inline-radio">
              <input
                type="radio"
                name="cms-import-merge"
                checked={importMergeMode === 'replace'}
                onChange={() => setImportMergeMode('replace')}
              />
              {ar ? 'استبدال المحتوى الحالي' : 'Replace current body'}
            </label>
            <label className="cms-inline-radio">
              <input
                type="radio"
                name="cms-import-merge"
                checked={importMergeMode === 'append'}
                onChange={() => setImportMergeMode('append')}
              />
              {ar ? 'إضافة في نهاية المحتوى الحالي' : 'Append to current body'}
            </label>
          </div>

          <textarea
            dir={locale === 'ar' ? 'rtl' : 'ltr'}
            disabled={disabled}
            rows={14}
            value={importDraft}
            onChange={(e) => setImportDraft(e.target.value)}
            placeholder={
              ar
                ? '## ١. عنوان القسم الأول\nاكتب الفقرة هنا...\n- نقطة أولى\n- نقطة ثانية\n\n## ٢. القسم الثاني\n| العمود 1 | العمود 2 |\n| --- | --- |\n| قيمة 1 | قيمة 2 |'
                : '## 1. First Section\nWrite your paragraph...\n- Bullet one\n- Bullet two'
            }
          />

          <div className="cms-builder-toolbar">
            <button
              type="button"
              className="cms-mini-btn primary"
              disabled={disabled || !importDraft.trim()}
              onClick={handleApplyImport}
            >
              <Wand2 size={14} />
              {ar ? 'تحويل ذكي وإدراج في المقال' : 'Convert and insert into article'}
            </button>
            <span className="cms-import-meta">
              {importDraft.trim()
                ? ar
                  ? `سيُضاف نحو ${countArticleWords(importDraft)} كلمة`
                  : `About ${countArticleWords(importDraft)} words ready to convert`
                : ''}
            </span>
          </div>
        </div>
      )}

      {/* QUICK LIVE PREVIEW */}
      {showLivePreview && (
        <article
          dir={locale === 'ar' ? 'rtl' : 'ltr'}
          lang={locale}
          className="cms-quick-preview"
        >
          <p className="cms-quick-preview-badge">
            {ar ? 'معاينة فورية للمقال' : 'Instant article preview'}
          </p>
          <h3>{title || (ar ? 'عنوان المقال' : 'Article title')}</h3>
          {summary && <p className="cms-quick-preview-summary">{summary}</p>}
          <CmsRichText
            body={body || (ar ? 'ابدأ بإضافة الأقسام أو لصق المحتوى...' : 'Add sections or paste content...')}
            className="cms-rich-text"
          />
        </article>
      )}
    </div>
  );
}
