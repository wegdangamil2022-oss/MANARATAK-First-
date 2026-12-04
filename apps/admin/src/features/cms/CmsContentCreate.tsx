import { Plus, Wand2 } from 'lucide-react';
import { AssetPicker } from '../../components/AssetPicker';
import { CmsWorkspace } from './useCmsWorkspace';
import { contentTypes, labelOf } from './cmsModels';
import { Panel, Field, TextArea, Select, PrimaryButton } from './CmsControls';
import { generateSafeCmsSlug } from './cmsArticleAuthoring';

export function CmsContentCreate({ workspace }: { workspace: CmsWorkspace }) {
  const { tr, create, setCreate, createContent, uiLanguage, categories, canAuthor, busy } =
    workspace;
  const ar = uiLanguage === 'ar';
  const slugValid = !create.slug.trim() || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(create.slug.trim());

  return (
    <Panel title={tr('إنشاء مسودة')} icon={<Plus className="h-5 w-5" />}>
      <p className="cms-note mb-3">
        {ar
          ? 'أنشئ بيانات المقال الأساسية أولًا، ثم ستنتقل مباشرة إلى المحرر المتقدم لبناء الأقسام الطويلة، الجداول، القواعد الذهبية، أو لصق/استيراد محتوى كامل بضغطة زر.'
          : 'Create the article metadata first, then move directly into the multi-section composer to add sections, tables, callouts, or bulk-import long-form content.'}
      </p>
      <form onSubmit={createContent} className="space-y-3">
        <Field
          label={tr('العنوان العربي')}
          value={create.title}
          onChange={(v) => setCreate({ ...create, title: v })}
          required
        />
        <div className="space-y-1.5">
          <div className="cms-slug-row">
            <Field
              label={tr('الرابط الثابت بالإنجليزية')}
              dir="ltr"
              value={create.slug}
              onChange={(v) =>
                setCreate({
                  ...create,
                  slug: v.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, ''),
                })
              }
              required
            />
            <button
              type="button"
              className="cms-mini-btn cms-slug-gen-btn"
              disabled={!canAuthor || busy || !create.title.trim()}
              onClick={() => setCreate({ ...create, slug: generateSafeCmsSlug(create.title) })}
            >
              <Wand2 size={14} />
              {ar ? 'توليد تلقائي' : 'Auto-slug'}
            </button>
          </div>
          {!slugValid && (
            <p className="text-xs font-bold text-red-700">
              {tr('الرابط يجب أن يستخدم حروفًا لاتينية صغيرة وأرقامًا وشرطات.')}
            </p>
          )}
        </div>
        <TextArea
          label={ar ? 'ملخص تمهيدي (اختياري)' : 'Short summary (optional)'}
          dir={ar ? 'rtl' : 'ltr'}
          value={create.summary}
          onChange={(v) => setCreate({ ...create, summary: v })}
          rows={3}
        />
        <Select
          label={tr('نوع المحتوى')}
          value={create.contentType}
          onChange={(v) => setCreate({ ...create, contentType: v })}
          options={contentTypes.map((x) => ({ value: x, label: labelOf(x, uiLanguage) }))}
        />
        <Select
          label={tr('التصنيف')}
          value={create.categoryId}
          onChange={(v) => setCreate({ ...create, categoryId: v })}
          options={[
            { value: '', label: tr('اختر لاحقًا') },
            ...categories.map((x) => ({
              value: x.id,
              label: ar ? x.nameAr : x.nameEn,
            })),
          ]}
        />
        <AssetPicker
          label={tr('الصورة البارزة')}
          purpose="CMS_FEATURED_ASSET"
          mimeTypePrefix="image/"
          value={create.featuredAssetId}
          onChange={(featuredAssetId) => setCreate({ ...create, featuredAssetId })}
        />
        <PrimaryButton
          disabled={!canAuthor || busy || !create.title.trim() || !create.slug.trim() || !slugValid}
        >
          <Plus className="h-4 w-4" />
          {tr('إنشاء المسودة')}{' '}
        </PrimaryButton>
      </form>
    </Panel>
  );
}
