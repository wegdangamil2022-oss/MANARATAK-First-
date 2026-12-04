import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { ar } from '../../../i18n/ar';
import { formatTranslation } from '../../../i18n/formatTranslation';
import type { PublicMajorDto } from '../../../api/client';
import { mapPublicMajorDto } from '../publicLiveDataSource';
import { MajorCard } from './MajorCard';
import { MajorDetailModal } from './MajorDetailModal';

vi.mock('../../../i18n/I18nProvider', () => ({
  useTranslation: () => ({
    language: 'ar',
    dir: 'rtl',
    isRTL: true,
    t: (key: string, values?: Record<string, string | number>) => {
      const dictionary: Record<string, string> = ar;
      return formatTranslation(dictionary[key] ?? key, values);
    },
  }),
}));

const noop = () => {};

const baseMeta = {
  sourceClassificationSystem: 'ISCED-F-2013',
  updatedAt: '2026-11-25T00:00:00.000Z',
};

const bachelorDto: PublicMajorDto = {
  ...baseMeta,
  publicId: 'MJR-0390',
  slug: 'وقاية-النبات',
  canonicalName: 'وقاية النبات',
  displayName: 'وقاية النبات',
  classificationCode: 'MJR-0390',
  degreeLevel: 'BACHELOR',
  academicFieldOrDiscipline: 'كلية الزراعة والموارد الطبيعية',
  collegeOrFaculty: 'كلية الزراعة والموارد الطبيعية',
  studyDuration: '4 سنوات غالبًا، وقد تكون 3 سنوات أو 4 إلى 5 سنوات بحسب الدولة والجامعة ونظام التدريب.',
  description: 'تخصص يعنى بحماية المحاصيل الزراعية من الآفات والأمراض النباتية.',
  contentSections: [
    {
      sectionKey: '01-معلومات-التخصص-الأساسية',
      title: 'معلومات التخصص الأساسية',
      content: `| العنصر | التفاصيل |
| --- | --- |
| الرمز المرجعي | MJR-0390 |
| الاسم بالعربية | وقاية النبات |
| الاسم بالإنجليزية | Plant Protection |
| الكلية أو المجال الأكاديمي | كلية الزراعة والموارد الطبيعية |
| مستوى الدرجة | بكالوريوس — درجة جامعية أولى |
| الدرجة الشائعة | بكالوريوس العلوم (BSc) في وقاية النبات |
| المدة الشائعة للدراسة | 4 سنوات غالبًا، وقد تكون 3 سنوات أو 4 إلى 5 سنوات بحسب الدولة والجامعة ونظام التدريب. |
| الوصف المختصر | تخصص يعنى بحماية المحاصيل الزراعية من الآفات والأمراض النباتية. |`,
    },
    {
      sectionKey: '02-نبذة-عن-التخصص',
      title: 'نبذة عن التخصص',
      content: 'يدرس الطالب علم الحشرات الزراعية وأمراض النبات والمكافحة المتكاملة للآفات.',
    },
    {
      sectionKey: '03-ماذا-يدرس-الطالب-المواد-التأسيسية',
      title: 'المواد التأسيسية',
      content: '- علم النبات العام\n- الكيمياء الزراعية',
    },
    {
      sectionKey: '03-ماذا-يدرس-الطالب-المواد-الأساسية',
      title: 'المواد الأساسية',
      content: '- علم الحشرات الاقتصادية\n- أمراض النبات\n\n**الجانب العملي:**\nيتضمن زيارات حقلية وتشخيص مخبري لعينات الآفات.',
    },
    {
      sectionKey: '04-المسارات-والتخصصات-الدقيقة',
      title: 'المسارات والتخصصات الدقيقة',
      content: '- المكافحة الحيوية\n- علم المبيدات والسمية',
    },
    {
      sectionKey: '05-المهارات-التخصصية-التي-يكتسبها-الطالب',
      title: 'المهارات التخصصية',
      content: '- تشخيص الآفات الحقلية\n- تصميم برامج المكافحة المتكاملة',
    },
    {
      sectionKey: '06-مجالات-العمل-بعد-التخرج',
      title: 'مجالات العمل بعد التخرج',
      content: '- وزارات الزراعة والحجر الزراعي\n- شركات البذور والمبيدات',
    },
    {
      sectionKey: '07-أهم-الوظائف-المرتبطة-بالتخصص',
      title: 'أهم الوظائف المرتبطة',
      content: `| الوظيفة | ملاءمة الدرجة | ملاحظة |
| --- | --- | --- |
| مهندس وقاية نبات | مباشرة | في المزارع الكبرى ومراكز الإرشاد |`,
    },
    {
      sectionKey: '08-فرص-الدراسات-العليا',
      title: 'فرص الدراسات العليا',
      content: 'يفتح التخصص الباب لدرجتي الماجستير والدكتوراه في العلوم الزراعية والبيئية.',
    },
    {
      sectionKey: '08-فرص-الدراسات-العليا-أهم-تخصصات-الماجستير-المرتبطة',
      title: 'أهم تخصصات الماجستير المرتبطة',
      content: '- ماجستير أمراض النبات\n- ماجستير علم الحشرات الزراعية',
    },
    {
      sectionKey: '09-التخصصات-المشابهة',
      title: 'التخصصات المشابهة',
      content: `| التخصص | الفرق الأساسي |
| --- | --- |
| الإنتاج النباتي | يركز على زراعة المحاصيل وإنتاجيتها بشكل عام |`,
    },
    {
      sectionKey: '10-التنبيه-المهني',
      title: 'التنبيه المهني',
      content: 'تتطلب بعض وظائف تداول المبيدات أو الحجر الزراعي تراخيص مهنية محلية.',
    },
  ],
};

const masterDto: PublicMajorDto = {
  ...baseMeta,
  publicId: 'MAS-0554',
  slug: 'إدارة-الأعمال',
  canonicalName: 'إدارة الأعمال',
  displayName: 'إدارة الأعمال',
  classificationCode: 'MAS-0554',
  degreeLevel: 'MASTER',
  academicFieldOrDiscipline: 'كلية إدارة الأعمال',
  studyDuration: 'سنة إلى سنتين غالبًا بحسب الدولة ونوع البرنامج والتفرغ.',
  contentSections: [
    {
      sectionKey: '01-معلومات-تخصص-الماجستير-الأساسية',
      title: 'معلومات تخصص الماجستير الأساسية',
      content: `| العنصر | التفاصيل |
| --- | --- |
| الرمز المرجعي | MAS-0554 |
| الاسم بالعربية | إدارة الأعمال |
| الاسم بالإنجليزية | Business Administration |
| المجال الأكاديمي | كلية إدارة الأعمال |
| مستوى الدرجة | ماجستير — درجة دراسات عليا |
| المدة الشائعة للدراسة | سنة إلى سنتين غالبًا بحسب الدولة ونوع البرنامج والتفرغ. |`,
    },
    {
      sectionKey: '02-نبذة-عن-تخصص-الماجستير',
      title: 'نبذة عن تخصص الماجستير',
      content: 'برنامج متقدم لتطوير القيادات الإدارية والتحليل الاستراتيجي والمالي.',
    },
    {
      sectionKey: '03-أنواع-البرنامج-الشائعة',
      title: 'أنواع البرنامج الشائعة',
      content: '- ماجستير إدارة الأعمال المهني (MBA)\n- ماجستير العلوم في الإدارة (MSc)',
    },
    {
      sectionKey: '04-الخلفيات-الأكاديمية-المناسبة-للقبول-تخصصات-بكالوريوس-مرتبطة-مباشرة',
      title: 'تخصصات بكالوريوس مرتبطة مباشرة',
      content: '- إدارة الأعمال\n- المالية والمحاسبة',
    },
    {
      sectionKey: '04-الخلفيات-الأكاديمية-المناسبة-للقبول-تخصصات-قد-تحتاج-مقررات-استدراكية',
      title: 'تخصصات قد تحتاج مقررات استدراكية',
      content: '- التخصصات الهندسية والطبية',
    },
    {
      sectionKey: '05-العلاقة-بتخصصات-البكالوريوس',
      title: 'العلاقة بتخصصات البكالوريوس',
      content: `| نوع العلاقة | التخصصات المرتبطة |
| --- | --- |
| امتداد مباشر | إدارة الأعمال، التسويق، التمويل |`,
    },
    {
      sectionKey: '06-ماذا-يدرس-الطالب-المقررات-الأساسية',
      title: 'المقررات الأساسية',
      content: '- الإدارة الاستراتيجية\n- التمويل المؤسسي المتقدم',
    },
    {
      sectionKey: '08-مكونات-التخرج',
      title: 'مكونات التخرج',
      content: '- مشروع تطبيقي أو رسالة ماجستير بحثية',
    },
    {
      sectionKey: '12-المسارات-الأكاديمية-والمهنية-اللاحقة-الدكتوراه-المرتبطة',
      title: 'الدكتوراه المرتبطة',
      content: '- دكتوراه إدارة الأعمال (DBA / PhD)',
    },
    {
      sectionKey: '12-المسارات-الأكاديمية-والمهنية-اللاحقة-الزمالات-أو-الاعتمادات-المهنية-المرتبطة',
      title: 'الزمالات أو الاعتمادات المهنية المرتبطة',
      content: '- شهادة PMP لإدارة المشاريع\n- زمالة CFA للتحليل المالي',
    },
  ],
};

const doctorateDto: PublicMajorDto = {
  ...baseMeta,
  publicId: 'DOC-0136',
  slug: 'الصحة-العامة',
  canonicalName: 'الصحة العامة',
  displayName: 'الصحة العامة',
  classificationCode: 'DOC-0136',
  degreeLevel: 'DOCTORATE',
  academicFieldOrDiscipline: 'كلية الصحة العامة والإدارة الصحية',
  studyDuration: '3 إلى 5 سنوات غالبًا بحسب الدولة، وجود المقررات، وطبيعة البحث.',
  contentSections: [
    {
      sectionKey: '01-معلومات-تخصص-الدكتوراه-الأساسية',
      title: 'معلومات تخصص الدكتوراه الأساسية',
      content: `| العنصر | التفاصيل |
| --- | --- |
| الرمز المرجعي | DOC-0136 |
| الاسم بالعربية | الصحة العامة |
| الاسم بالإنجليزية | Public Health |
| تخصصات الماجستير المرتبطة | ماجستير الصحة العامة (MPH)، الوبائيات، السياسات الصحية |
| المجال الأكاديمي | كلية الصحة العامة والإدارة الصحية |
| مستوى الدرجة | دكتوراه — أعلى درجة أكاديمية وبحثية |
| المدة الشائعة للدراسة | 3 إلى 5 سنوات غالبًا بحسب الدولة، وجود المقررات، وطبيعة البحث. |`,
    },
    {
      sectionKey: '02-طبيعة-الدكتوراه-وهدفها',
      title: 'طبيعة الدكتوراه وهدفها',
      content: 'تؤهل دكتوراه الصحة العامة باحثين وقيادات لصياغة السياسات الصحية وإنتاج أبحاث وبائية أصيلة.',
    },
    {
      sectionKey: '03-أنواع-الدكتوراه-الشائعة',
      title: 'أنواع الدكتوراه الشائعة',
      content: '- PhD في الصحة العامة\n- DrPH الدكتوراه المهنية في الصحة العامة',
    },
    {
      sectionKey: '04-الخلفيات-الأكاديمية-المناسبة-تخصصات-الماجستير-المرتبطة',
      title: 'تخصصات الماجستير المرتبطة',
      content: '- ماجستير الصحة العامة\n- ماجستير الإحصاء الحيوي',
    },
    {
      sectionKey: '05-مراحل-برنامج-الدكتوراه',
      title: 'مراحل برنامج الدكتوراه',
      content: '1. المقررات المتقدمة\n2. الامتحان التأهيلي\n3. مناقشة الأطروحة',
    },
    {
      sectionKey: '06-المعرفة-والمقررات-المتقدمة-المعرفة-النظرية-المتقدمة',
      title: 'المعرفة النظرية المتقدمة',
      content: '- الوبائيات التحليلية المتقدمة\n- اقتصاديات الصحة العالمية',
    },
    {
      sectionKey: '18-التنبيه-الأكاديمي-والمهني',
      title: 'التنبيه الأكاديمي والمهني',
      content: 'دكتوراه الصحة العامة درجة بحثية وقيادية ولا تمنح ترخيصًا لممارسة الطب السريري.',
    },
  ],
};

const fellowshipDto: PublicMajorDto = {
  ...baseMeta,
  publicId: 'FEL-0001',
  slug: 'زمالة-الطب-النفسي-العصبي-والأعصاب-السلوكية',
  canonicalName: 'زمالة الطب النفسي العصبي والأعصاب السلوكية',
  displayName: 'زمالة الطب النفسي العصبي والأعصاب السلوكية',
  classificationCode: 'FEL-0001',
  degreeLevel: 'FELLOWSHIP',
  academicFieldOrDiscipline: 'الصحة والرفاه',
  studyDuration: 'سنة واحدة',
  contentSections: [
    {
      sectionKey: 'identity',
      title: 'هوية الزمالة',
      content: 'زمالة إكلينيكية معتمدة من UCNS في الطب النفسي العصبي والأعصاب السلوكية في جامعة ستانفورد.',
    },
    {
      sectionKey: 'overview',
      title: 'نظرة عامة',
      content: 'برنامج تدريبي سريري متقدم يجمع بين الطب النفسي وعلم الأعصاب السلوكي.',
    },
    {
      sectionKey: 'requirements',
      title: 'متطلبات الالتحاق',
      content: '- إكمال برنامج الإقامة في الطب النفسي أو طب الأعصاب\n- أهلية الترخيص الطبي في ولاية كاليفورنيا',
    },
    {
      sectionKey: 'benefits',
      title: 'التدريب والمزايا',
      content: 'تدريب سريري وبحثي مكثف لمدة سنة واحدة بإشراف أساتذة ستانفورد.',
    },
    {
      sectionKey: 'sources',
      title: 'المصادر ونطاق الاعتماد',
      content: 'المصدر الرسمي: https://med.stanford.edu/psychiatry/education/fellowships/neuropsychiatry.html',
    },
  ],
};

describe('Major cards and official 4-degree detail templates in live API mode', () => {
  it('renders accurate academic field (without كلية prefix), duration, and domain-specific icons on MajorCard', () => {
    const publicHealthCard = renderToStaticMarkup(
      <MajorCard major={mapPublicMajorDto(doctorateDto)} />,
    );
    expect(publicHealthCard).toContain('الصحة العامة والإدارة الصحية');
    expect(publicHealthCard).not.toContain('كلية الصحة العامة');
    expect(publicHealthCard).toContain('3-5 سنوات');
    expect(publicHealthCard).toContain('lucide-heart-pulse');
    expect(publicHealthCard).not.toContain('تخصص أكاديمي');
    expect(publicHealthCard).not.toContain('حسب البرنامج');
    expect(publicHealthCard).not.toContain('lucide-book-open');

    const plantCard = renderToStaticMarkup(<MajorCard major={mapPublicMajorDto(bachelorDto)} />);
    expect(plantCard).toContain('الزراعة والموارد الطبيعية');
    expect(plantCard).not.toContain('كلية الزراعة');
    expect(plantCard).toContain('4 سنوات');
    expect(plantCard).toContain('lucide-sprout');

    const businessCard = renderToStaticMarkup(<MajorCard major={mapPublicMajorDto(masterDto)} />);
    expect(businessCard).toContain('إدارة الأعمال');
    expect(businessCard).not.toContain('كلية إدارة الأعمال');
    expect(businessCard).toContain('1-2 سنوات');
    expect(businessCard).toContain('lucide-briefcase');

    const neuroCard = renderToStaticMarkup(<MajorCard major={mapPublicMajorDto(fellowshipDto)} />);
    expect(neuroCard).toContain('الصحة والرفاه');
    expect(neuroCard).toContain('سنة واحدة');
    expect(neuroCard).toContain('lucide-brain');

    const envEngCard = renderToStaticMarkup(
      <MajorCard
        major={mapPublicMajorDto({
          ...baseMeta,
          publicId: 'MAS-0274',
          slug: 'environmental-engineering',
          canonicalName: 'Environmental Engineering',
          displayName: 'الهندسة البيئية',
          localizedNames: { ar: 'الهندسة البيئية', en: 'Environmental Engineering' },
          classificationCode: 'MAS-0274',
          degreeLevel: 'MASTER',
          academicFieldOrDiscipline: 'كلية الهندسة',
          studyDuration: 'سنة إلى سنتين غالبًا',
        })}
      />,
    );
    expect(envEngCard).toContain('الهندسة');
    expect(envEngCard).not.toContain('كلية الهندسة');
    expect(envEngCard).toContain('1-2 سنوات');
    expect(envEngCard).toContain('lucide-compass');
    expect(envEngCard).not.toContain('lucide-brain');

    const dairyCard = renderToStaticMarkup(
      <MajorCard
        major={mapPublicMajorDto({
          ...baseMeta,
          publicId: 'MAS-0537',
          slug: 'dairy-technology',
          canonicalName: 'Dairy Technology',
          displayName: 'علوم الألبان',
          localizedNames: { ar: 'علوم الألبان', en: 'Dairy Technology' },
          classificationCode: 'MAS-0537',
          degreeLevel: 'MASTER',
          academicFieldOrDiscipline: 'كلية الزراعة والأغذية',
          studyDuration: 'سنة إلى سنتين غالبًا',
        })}
      />,
    );
    expect(dairyCard).toContain('الزراعة والأغذية');
    expect(dairyCard).not.toContain('كلية الزراعة');
    expect(dairyCard).toContain('1-2 سنوات');
    expect(dairyCard).toContain('lucide-microscope');
    expect(dairyCard).not.toContain('lucide-cpu');
  });

  it('renders official Bachelor template with curriculum and zero prototype medicine leakage', () => {
    const html = renderToStaticMarkup(
      <MajorDetailModal dataMode="api" major={mapPublicMajorDto(bachelorDto)} onClose={noop} />,
    );
    expect(html).toContain('وقاية النبات');
    expect(html).toContain('Plant Protection');
    expect(html).toContain('ماذا يدرس الطالب؟');
    expect(html).toContain('المواد التأسيسية');
    expect(html).toContain('المواد الأساسية');
    expect(html).toContain('الجانب العملي والتدريبي');
    expect(html).toContain('ماجستير أمراض النبات');
    expect(html).toContain('مهندس وقاية نبات');
    expect(html).not.toContain('أخذ التاريخ المرضي');
    expect(html).not.toContain('الطب الباطني');
    expect(html).not.toContain('data-mn-design="827f35e03a"');
  });

  it('renders official Master template with program types, admission backgrounds, relation table, graduation components, and zero blank table rows', () => {
    const masterWithJobs = mapPublicMajorDto({
      ...masterDto,
      contentSections: [
        ...(masterDto.contentSections ?? []),
        {
          sectionKey: '18-اهم-الوظايف-المرتبطة',
          title: 'أهم الوظائف المرتبطة',
          content: `| الوظيفة | مدى مناسبة الماجستير | الملاحظة المهنية |
|---|---|---|
| مدير أو أخصائي إدارة الأعمال | مناسب مع الخبرة | الدرجة تدعم ولا تستبدل الخبرة العملية. |
| محلل أعمال أو استراتيجية | مناسب | يتطلب تحليلًا واتصالًا قويًا. |`,
        },
      ],
    });
    expect(masterWithJobs.relatedJobs).toHaveLength(2);
    expect(masterWithJobs.relatedJobs?.[0]?.job).toBe('مدير أو أخصائي إدارة الأعمال');

    const html = renderToStaticMarkup(
      <MajorDetailModal dataMode="api" major={masterWithJobs} onClose={noop} />,
    );
    expect(html).toContain('إدارة الأعمال');
    expect(html).toContain('Business Administration');
    expect(html).toContain('أنواع البرنامج الشائعة');
    expect(html).toContain('بكالوريوس مرتبطة');
    expect(html).not.toContain('العلاقة بتخصصات البكالوريوس');
    expect(html).toContain('ماذا يدرس الطالب؟');
    expect(html).toContain('مكونات التخرج');
    expect(html).toContain('شهادة PMP لإدارة المشاريع');
    expect(html).toContain('مدير أو أخصائي إدارة الأعمال');
    expect(html).not.toContain('أخذ التاريخ المرضي');
    expect(html).not.toContain('MAS-0001');
  });

  it('renders official Doctorate template with real overview, stages, related masters, and zero hardcoded medical sciences leakage', () => {
    const html = renderToStaticMarkup(
      <MajorDetailModal dataMode="api" major={mapPublicMajorDto(doctorateDto)} onClose={noop} />,
    );
    expect(html).toContain('الصحة العامة');
    expect(html).toContain('Public Health');
    expect(html).toContain('ماجستير الصحة العامة (MPH)');
    expect(html).toContain('تؤهل دكتوراه الصحة العامة باحثين');
    expect(html).toContain('DrPH الدكتوراه المهنية في الصحة العامة');
    expect(html).toContain('الوبائيات التحليلية المتقدمة');
    expect(html).toContain('دكتوراه الصحة العامة درجة بحثية وقيادية');
    expect(html).not.toContain('MAS-0001');
    expect(html).not.toContain('العلوم الطبية');
    expect(html).not.toContain('أخذ التاريخ المرضي');
  });

  it('renders official Fellowship template cleanly with zero hardcoded Adult Cardiology leakage', () => {
    const html = renderToStaticMarkup(
      <MajorDetailModal dataMode="api" major={mapPublicMajorDto(fellowshipDto)} onClose={noop} />,
    );
    expect(html).toContain('زمالة الطب النفسي العصبي والأعصاب السلوكية');
    expect(html).toContain('الصحة والرفاه');
    expect(html).toContain('سنة واحدة');
    expect(html).toContain('إكمال برنامج الإقامة في الطب النفسي أو طب الأعصاب');
    expect(html).toContain('تدريب سريري وبحثي مكثف لمدة سنة واحدة بإشراف أساتذة ستانفورد');
    expect(html).toContain('https://med.stanford.edu/psychiatry/education/fellowships/neuropsychiatry.html');
    expect(html).not.toContain('طب القلب للبالغين');
    expect(html).not.toContain('تخطيط القلب');
    expect(html).not.toContain('أمراض القلب التداخلية');
  });

  it('extracts duration from المدة وطبيعة التوفر and rejects placeholder faculty strings cleanly', () => {
    const musicDto: PublicMajorDto = {
      ...baseMeta,
      publicId: 'MJR-0693',
      slug: 'music',
      canonicalName: 'Music',
      displayName: 'الموسيقى',
      localizedNames: { ar: 'الموسيقى', en: 'Music' },
      classificationCode: 'MJR-0693',
      degreeLevel: 'BACHELOR',
      academicFieldOrDiscipline: 'الفنون',
      contentSections: [
        {
          sectionKey: '01-معلومات-التخصص-الاساسية',
          title: 'معلومات التخصص الأساسية',
          content: `| العنصر | التفاصيل |
| --- | --- |
| الرمز المرجعي | MJR-0693 |
| الاسم بالعربية | الموسيقى |
| الكلية | الكلية أو المجال الأكاديمي الأقرب بحسب الجامعة |
| المدة وطبيعة التوفر | قد يطرح تخصصًا مستقلًا في كليات الفنون؛ المدة 3–4 سنوات غالبًا |`,
        },
      ],
    };

    const cardHtml = renderToStaticMarkup(<MajorCard major={mapPublicMajorDto(musicDto)} />);
    expect(cardHtml).toContain('الفنون');
    expect(cardHtml).not.toContain('الكلية');
    expect(cardHtml).toContain('3-4 سنوات');
    expect(cardHtml).not.toContain('حسب البرنامج');
    expect(cardHtml).toContain('lucide-palette');

    const masterRangeCardHtml = renderToStaticMarkup(
      <MajorCard
        major={{
          ...mapPublicMajorDto(musicDto),
          code: 'MAS-0855',
          degreeLevels: ['ماجستير'],
          duration: 'سنة إلى ثلاث سنوات غالبًا بحسب طبيعة المسار البحثي أو السريري',
        }}
      />,
    );
    expect(masterRangeCardHtml).toContain('1-3 سنوات');

    const fellowshipTwoYearsCardHtml = renderToStaticMarkup(
      <MajorCard
        major={{
          ...mapPublicMajorDto(musicDto),
          code: 'FEL-0144',
          name: 'زمالة العناية الحرجة العصبية',
          degreeLevels: ['زمالة أبحاث'],
          academicField: 'الأعصاب والعناية الحرجة',
          duration: 'عامان شائعان في المسارات الأمريكية للالتحاق بعد طب الأعصاب',
        }}
      />,
    );
    expect(fellowshipTwoYearsCardHtml).toContain('سنتان');
    expect(fellowshipTwoYearsCardHtml).not.toContain('حسب البرنامج');
  });

  it('always renders the permanent compact Opportunities Hub (Courses, Scholarships, Universities) with exact major name across all degree templates', () => {
    for (const dto of [bachelorDto, masterDto, doctorateDto, fellowshipDto]) {
      const mapped = mapPublicMajorDto(dto);
      const html = renderToStaticMarkup(
        <MajorDetailModal dataMode="api" major={mapped} onClose={noop} />,
      );
      expect(html).toContain('الفرص المرتبطة');
      expect(html).toContain(`الدورات المرتبطة بتخصص ${mapped.name}`);
      expect(html).toContain(`المنح الدراسية المرتبطة بتخصص ${mapped.name}`);
      expect(html).toContain(`الجامعات المرتبطة بتخصص ${mapped.name}`);
    }
  });
});
