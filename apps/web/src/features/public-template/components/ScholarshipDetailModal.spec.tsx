import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { INITIAL_SCHOLARSHIPS } from '../data/mockData';
import { mapPublicScholarshipDto } from '../publicScholarshipDataSource';
import { ScholarshipDetailModal } from './ScholarshipDetailModal';

vi.mock('../../../i18n/I18nProvider', () => ({
  useTranslation: () => ({
    language: 'ar',
    dir: 'rtl',
    t: (key: string, params?: Record<string, string | number>) => {
      const map: Record<string, string> = {
        public_study_country: 'دولة الدراسة',
        public_degrees: 'الدرجات العلمية',
        public_application_deadline: 'انتهاء التقديم',
        public_funding_type: 'نوع التمويل',
        public_study_language: 'لغة الدراسة',
        public_funding_organization: 'الجهة المانحة',
        public_scholarship_overview: 'نبذة عن المنحة',
        public_benefits_and_funding: 'المميزات والتمويل',
        public_available_majors_2: 'التخصصات المتاحة',
        public_bachelors: 'بكالوريوس',
        public_masters: 'ماجستير',
        public_doctorate: 'دكتوراه',
        public_fellowships: 'الزمالات',
        public_participating_universities: 'الجامعات المشاركة',
        public_separator: '،',
        public_application_requirements_and_criteria: 'الشروط ومعايير التقديم',
        public_required_documents: 'المستندات المطلوبة',
        public_language_evidence: 'إثبات اللغة:',
        public_important_note: 'ملاحظة مهمة',
        public_how_to_apply: 'طريقة التقديم',
        public_apply_through_the_official_scholarship_website: 'التقديم عن طريق الموقع الرسمي للمنحة',
        public_apply_through_manaratak: 'التقديم عن طريق منصة منارتك',
        public_applications_through_manaratak_are_currently_unavailable: 'التقديم غير متاح',
        public_similar_scholarships_you_may_like: 'منح مشابهة قد تهمك',
        public_related_articles_and_guides: 'مقالات وأدلة مرتبطة',
        public_share_scholarship: 'مشاركة المنحة',
        public_save_scholarship: 'حفظ المنحة',
        public_saved_3: 'تم الحفظ',
        public_academic_year: 'السنة الدراسية',
        public_applications_accepted_throughout_the_year: 'مفتوح طوال العام',
        public_not_specified_in_published_information: 'غير محدد في المعلومات المنشورة',
      };
      if (key === 'public_open_major_page' && params?.v0) return `فتح تخصص ${params.v0}`;
      return map[key] ?? key;
    },
  }),
}));

const noop = () => {};

describe('ScholarshipDetailModal unified conditional CSC template', () => {
  it('renders full CSC scholarship with all rich sections (tiers, 2 languages, universities, notes, articles)', () => {
    const csc = INITIAL_SCHOLARSHIPS.find((item) => item.id === 'csc-china')!;
    const html = renderToStaticMarkup(
      <ScholarshipDetailModal
        scholarship={csc}
        allScholarships={INITIAL_SCHOLARSHIPS}
        onClose={noop}
        onToggleFavorite={noop}
        isFavorite={false}
      />,
    );

    expect(html).toContain('مميزات المنحة الكاملة');
    expect(html).toContain('مميزات المنحة الجزئية');
    expect(html).toContain('التخصصات المتاحة');
    expect(html).toContain('تخصصات تُدرّس باللغة الإنجليزية');
    expect(html).toContain('تخصصات تُدرّس باللغة الصينية');
    expect(html).toContain('الجامعات المشاركة');
    expect(html).toContain('جامعة تسينغهوا');
    expect(html).toContain('نموذج طلب منحة CSC');
    expect(html).toContain('الفئة A:');
    expect(html).toContain('منح مشابهة قد تهمك');
  });

  it('renders published multilingual Silk Road DTO using CSC layout without participating universities', () => {
    const silkRoad = mapPublicScholarshipDto({
      publicId: 'sch-sr',
      slug: 'silk-road-multilingual-china',
      canonicalName: 'Silk Road Central South',
      displayName: 'منحة طريق الحرير الصينية – جامعة سنترال ساوث',
      providerName: 'مجلس المنح الدراسية الصيني وجامعة سنترال ساوث',
      studyCountryLabel: 'الصين',
      fundingTypeCode: 'FULLY_FUNDED',
      fundingCoverage: 'ممولة بالكامل',
      coverageDetails: 'إعفاء من الرسوم الدراسية، سكن مجاني',
      eligibleMajorsOrFields: [],
      degreeLevel: 'Master, PhD',
      fundedProgramPairs: [],
      degreeTargets: [
        { degreeLevelId: 'deg-m', sourceLabel: 'ماجستير', resolutionStatus: 'RESOLVED' },
        { degreeLevelId: 'deg-p', sourceLabel: 'دكتوراه', resolutionStatus: 'RESOLVED' },
      ],
      publishedStudyOptions: [
        { language: 'zh', programs: ['علوم الحاسوب والتقنية'], institution: 'جامعة سنترال ساوث' },
        { language: 'en', programs: ['الهندسة المدنية'], institution: 'جامعة سنترال ساوث' },
      ],
      updatedAt: '2026-11-23T00:00:00.000Z',
    });

    const html = renderToStaticMarkup(
      <ScholarshipDetailModal
        scholarship={silkRoad}
        onClose={noop}
        onToggleFavorite={noop}
        isFavorite={false}
      />,
    );

    expect(html).toContain('منحة طريق الحرير الصينية – جامعة سنترال ساوث');
    expect(html).toContain('تخصصات تُدرّس باللغة الصينية');
    expect(html).toContain('تخصصات تُدرّس باللغة الإنجليزية');
    expect(html).toContain('ماجستير');
    expect(html).toContain('دكتوراه');
    expect(html).not.toContain('بكالوريوس');
    expect(html).not.toContain('الزمالات');
    expect(html).not.toContain('الجامعات المشاركة');
    expect(html).not.toContain('نموذج طلب منحة CSC');
    expect(html).not.toContain('غير محدد في المعلومات المنشورة');
    expect(html).not.toContain('ملاحظة مهمة');
    expect(html).not.toContain('منح مشابهة قد تهمك');
  });

  it('renders published dual-tier benefit scholarship without majors or participating universities', () => {
    const joint = mapPublicScholarshipDto({
      publicId: 'sch-joint',
      slug: 'china-university-provincial-joint',
      canonicalName: 'Joint Provincial',
      displayName: 'منحة الجامعات والمقاطعات الصينية المشتركة',
      providerName: 'مجالس التعليم بالمقاطعات والجامعات الصينية المعتمدة',
      studyCountryLabel: 'الصين',
      fundingCoverage: 'ممولة بالكامل / جزئياً',
      coverageDetails: '',
      eligibleMajorsOrFields: [],
      degreeLevel: '',
      fundedProgramPairs: [],
      benefits: [
        { benefitTypeCode: 'TUITION', coverageTypeCode: 'FULL', valueText: 'إعفاء 100% من الرسوم الدراسية' },
        { benefitTypeCode: 'TUITION', coverageTypeCode: 'PARTIAL', valueText: 'إعفاء 50% من الرسوم الدراسية' },
      ],
      updatedAt: '2026-11-23T00:00:00.000Z',
    });

    const html = renderToStaticMarkup(
      <ScholarshipDetailModal
        scholarship={joint}
        onClose={noop}
        onToggleFavorite={noop}
        isFavorite={false}
      />,
    );

    expect(html).toContain('مميزات المنحة الكاملة');
    expect(html).toContain('مميزات المنحة الجزئية');
    expect(html).toContain('إعفاء 100% من الرسوم الدراسية');
    expect(html).toContain('إعفاء 50% من الرسوم الدراسية');
    expect(html).not.toContain('التخصصات المتاحة');
    expect(html).not.toContain('الجامعات المشاركة');
    expect(html).not.toContain('المستندات المطلوبة');
    expect(html).not.toContain('غير محدد في المعلومات المنشورة');
    expect(html).not.toContain('أؤكد أنني قدّمت خارج منارتك');
    expect(html).not.toContain('اختيار خدمة تقديم معتمدة');
  });

  it('keeps multi-line eligibility/documents intact and never locks major chip font to 10.5px', () => {
    const jointWithDocs = mapPublicScholarshipDto({
      publicId: 'sch-joint-docs',
      slug: 'china-university-provincial-joint',
      canonicalName: 'Joint Provincial',
      displayName: 'منحة الجامعات والمقاطعات الصينية المشتركة',
      providerName: 'مجالس التعليم بالمقاطعات والجامعات الصينية المعتمدة',
      studyCountryLabel: 'الصين',
      fundingCoverage: 'ممولة بالكامل / جزئياً',
      coverageDetails: '',
      eligibleMajorsOrFields: [],
      degreeLevel: 'بكالوريوس، ماجستير، دكتوراه',
      fundedProgramPairs: [],
      majorTargets: [
        { majorId: 'mjr-env', sourceLabel: 'الهندسة البيئية — المرونة أمام آثار تغير المناخ', resolutionStatus: 'RESOLVED' },
      ],
      eligibilityCriteria:
        'أقل من 25 عامًا للبكالوريوس، و35 عامًا للماجستير، و40 عامًا للدكتوراه.\nمعدل تراكمي لا يقل عن 85%.',
      requiredDocuments: 'جواز سفر ساري المفعول\nآخر شهادة دراسية مصدقة وكشف الدرجات',
      applicationUrl: 'https://www.campuschina.org/',
      updatedAt: '2026-11-23T00:00:00.000Z',
    });

    const html = renderToStaticMarkup(
      <ScholarshipDetailModal
        scholarship={jointWithDocs}
        onClose={noop}
        onToggleFavorite={noop}
        isFavorite={false}
      />,
    );

    expect(html).toContain('أقل من 25 عامًا للبكالوريوس، و35 عامًا للماجستير، و40 عامًا للدكتوراه.');
    expect(html).toContain('المستندات المطلوبة');
    expect(html).toContain('جواز سفر ساري المفعول');
    expect(html).toContain('آخر شهادة دراسية مصدقة وكشف الدرجات');
    expect(html).toContain('الهندسة البيئية — المرونة أمام آثار تغير المناخ');
    expect(html).not.toContain('data-mn-design="98e8ac3671"');
    expect(html).not.toContain('أؤكد أنني قدّمت خارج منارتك');
    expect(html).not.toContain('الرابط المباشر ينقلك للجهة');
  });

  it('never leaks hardcoded CSC defaults onto a minimal scholarship (DAAD / minimal)', () => {
    const minimal = mapPublicScholarshipDto({
      publicId: 'sch-min',
      slug: 'minimal-test-scholarship',
      canonicalName: 'Minimal Scholarship',
      displayName: 'منحة بحثية محددة',
      providerName: 'مؤسسة بحثية ألمانية',
      studyCountryLabel: 'ألمانيا',
      studyLanguageSourceLabel: 'الألمانية فقط',
      fundingCoverage: 'ممولة جزئياً',
      fundingTypeCode: 'PARTIAL',
      coverageDetails: 'مساهمة بحثية شهرية',
      eligibleMajorsOrFields: [],
      degreeLevel: '',
      updatedAt: '2026-11-23T00:00:00.000Z',
    });

    const html = renderToStaticMarkup(
      <ScholarshipDetailModal
        scholarship={minimal}
        onClose={noop}
        onToggleFavorite={noop}
        isFavorite={false}
      />,
    );

    expect(html).toContain('منحة بحثية محددة');
    expect(html).toContain('الألمانية');
    expect(html).toContain('مساهمة بحثية شهرية');
    expect(html).not.toContain('نموذج طلب منحة CSC');
    expect(html).not.toContain('2500¥');
    expect(html).not.toContain('الإنجليزية / الصينية');
    expect(html).not.toContain('ألا يكون المتقدم حاملاً للجنسية الصينية');
    expect(html).not.toContain('الجامعات المشاركة');
    expect(html).not.toContain('التخصصات المتاحة');
    expect(html).not.toContain('ملاحظة مهمة');
    expect(html).not.toContain('مقالات وأدلة مرتبطة');
  });

  it('renders only the 5 core summary boxes without academic year or status and preserves all majors for closed scholarships', () => {
    const closedComplete = mapPublicScholarshipDto({
      publicId: 'sch-closed-complete',
      slug: 'closed-complete-scholarship',
      canonicalName: 'Closed Complete Fellowship',
      officialEnglishName: 'Closed Complete Fellowship',
      displayName: 'منحة الزمالة الدولية الكاملة',
      providerName: 'مؤسسة المنح الدولية',
      studyCountryLabel: 'ألمانيا',
      studyLanguageSourceLabel: 'الإنجليزية',
      fundingTypeCode: 'FULLY_FUNDED',
      fundingCoverage: 'تمويل كامل',
      coverageDetails: 'إعفاء كامل من الرسوم',
      isFullyFunded: true,
      applicationDeadline: '2026-01-15T00:00:00.000Z',
      deadlineText: '15 يناير 2026',
      academicYear: '2026/2027',
      applicationStatusLabel: 'مغلقة',
      description: 'نبذة كاملة عن المنحة الدولية.',
      degreeLevel: 'ماجستير',
      degreeTargets: [{ degreeLevelId: 'deg-m', sourceLabel: 'ماجستير', resolutionStatus: 'RESOLVED' }],
      majorTargets: [{ majorId: 'mjr-cs', sourceLabel: 'علوم الحاسوب', resolutionStatus: 'RESOLVED' }],
      eligibleMajorsOrFields: ['علوم الحاسوب', 'هندسة الطاقة المتجددة'],
      benefits: [{ benefitTypeCode: 'TUITION', coverageTypeCode: 'FULL', valueText: 'إعفاء كامل من الرسوم' }],
      eligibilityCriteria: 'الحصول على درجة البكالوريوس.',
      requiredDocuments: 'جواز سفر ساري المفعول',
      applicationUrl: 'https://example.org/apply',
      updatedAt: '2026-11-29T00:00:00.000Z',
    });

    const html = renderToStaticMarkup(
      <ScholarshipDetailModal
        scholarship={closedComplete}
        onClose={noop}
        onToggleFavorite={noop}
        isFavorite={false}
      />,
    );

    expect(html).toContain('دولة الدراسة');
    expect(html).toContain('الدرجات العلمية');
    expect(html).toContain('نوع التمويل');
    expect(html).toContain('لغة الدراسة');
    expect(html).toContain('انتهاء التقديم');
    expect(html).toContain('15 يناير 2026');
    expect(html).not.toContain('السنة الدراسية');
    expect(html).not.toContain('2026/2027');
    expect(html).not.toContain('حالة المنحة');
    expect(html).toContain('علوم الحاسوب');
    expect(html).toContain('هندسة الطاقة المتجددة');
  });

  it('renders degree tabs, language sub-headers, bottom majors notes, grouped benefit tiers, and unavailable deadline cleanly', () => {
    const structured = mapPublicScholarshipDto({
      publicId: 'sch-structured-tiers',
      slug: 'structured-tiers-scholarship',
      canonicalName: 'Structured Tiers Scholarship',
      officialEnglishName: 'Structured Tiers Scholarship',
      displayName: 'منحة التميز متعددة الفئات والدرجات',
      providerName: 'مجلس المنح الدولي',
      studyCountryLabel: 'الصين',
      studyLanguageSourceLabel: 'الإنجليزية والصينية',
      fundingTypeCode: 'MIXED',
      fundingCoverage: 'كامل وجزئي',
      coverageDetails: '',
      isFullyFunded: false,
      deadlineText: 'غير متاح',
      deadlineType: 'NOT_STATED_IN_SOURCE',
      description: 'نبذة شاملة عن المنحة.',
      degreeLevel: 'بكالوريوس، ماجستير',
      eligibleMajorsOrFields: [],
      degreeTargets: [
        { degreeLevelId: 'deg-b', sourceLabel: 'بكالوريوس', resolutionStatus: 'RESOLVED' },
        { degreeLevelId: 'deg-m', sourceLabel: 'ماجستير', resolutionStatus: 'RESOLVED' },
      ],
      majorTargets: [
        { majorId: 'mjr-cs', sourceLabel: 'علوم الحاسوب', resolutionStatus: 'RESOLVED' },
        { majorId: 'mjr-ai', sourceLabel: 'الذكاء الاصطناعي', resolutionStatus: 'RESOLVED' },
      ],
      majorStructure: {
        tabs: [
          {
            degreeKey: 'bachelor',
            degreeLabel: 'بكالوريوس',
            groups: [
              { languageId: 'en', languageLabel: 'تخصصات تُدرّس باللغة الإنجليزية', showHeader: true, majors: ['علوم الحاسوب', 'الذكاء الاصطناعي'] },
              { languageId: 'zh', languageLabel: 'تخصصات تُدرّس باللغة الصينية', showHeader: true, majors: ['الهندسة المدنية'] },
            ],
          },
          {
            degreeKey: 'master',
            degreeLabel: 'ماجستير',
            groups: [
              { languageId: 'en', languageLabel: 'تخصصات تُدرّس باللغة الإنجليزية', showHeader: true, majors: ['علوم البيانات'] },
            ],
          },
        ],
        notes: ['تشمل المنحة جميع الكليات باستثناء الطب البشري.'],
      },
      benefitGroups: [
        { id: 'tier-1', title: 'أولًا: المنح الكاملة', badge: 'تمويل كامل', items: ['إعفاء 100% من الرسوم الدراسية'] },
        { id: 'tier-2', title: 'ثانيًا: المنح الجزئية', badge: 'تمويل جزئي', items: ['إعفاء 50% من الرسوم الدراسية'] },
      ],
      eligibilityCriteria: 'الحصول على شهادة الثانوية.',
      requiredDocuments: 'جواز سفر ساري المفعول',
      applicationUrl: 'https://example.org/apply',
      updatedAt: '2026-11-30T00:00:00.000Z',
    });

    const html = renderToStaticMarkup(
      <ScholarshipDetailModal
        scholarship={structured}
        onClose={noop}
        onToggleFavorite={noop}
        isFavorite={false}
      />,
    );

    expect(html).toContain('غير متاح');
    expect(html).toContain('أولًا: المنح الكاملة');
    expect(html).toContain('ثانيًا: المنح الجزئية');
    expect(html).toContain('تخصصات تُدرّس باللغة الإنجليزية');
    expect(html).toContain('تخصصات تُدرّس باللغة الصينية');
    expect(html).toContain('علوم الحاسوب');
    expect(html).toContain('الذكاء الاصطناعي');
    expect(html).toContain('تشمل المنحة جميع الكليات باستثناء الطب البشري.');
  });

  it('condenses verbose studyLanguageSourceLabel to clean language names only for mobile summary boxes', () => {
    const verboseLang = mapPublicScholarshipDto({
      publicId: 'sch-id-lang',
      slug: 'indonesia-verbose-lang',
      canonicalName: 'Indonesia Scholarship',
      officialEnglishName: 'Indonesia Scholarship',
      displayName: 'منحة جامعية في إندونيسيا',
      providerName: 'جامعة إيرلانغا',
      studyCountryLabel: 'إندونيسيا',
      studyLanguageSourceLabel: 'اللغة الإندونيسية أساسًا، مع توافر برامج باللغة الإنجليزية وفق الكلية والبرنامج.',
      fundingTypeCode: 'FULLY_FUNDED',
      fundingCoverage: 'تمويل كامل',
      coverageDetails: 'تغطية الرسوم',
      isFullyFunded: true,
      deadlineText: 'غير متاح',
      degreeLevel: 'بكالوريوس',
      eligibleMajorsOrFields: [],
      updatedAt: '2026-11-30T00:00:00.000Z',
    });

    const html = renderToStaticMarkup(
      <ScholarshipDetailModal
        scholarship={verboseLang}
        onClose={noop}
        onToggleFavorite={noop}
        isFavorite={false}
      />,
    );

    expect(html).toContain('الإندونيسية / الإنجليزية');
    expect(html).not.toContain('أساسًا، مع توافر برامج');
  });

  it('renders «التقديم عن طريق منصة منارتك» as an active interactive button without coming-soon placeholder', () => {
    const csc = INITIAL_SCHOLARSHIPS.find((item) => item.id === 'csc-china')!;
    const html = renderToStaticMarkup(
      <ScholarshipDetailModal
        scholarship={csc}
        allScholarships={INITIAL_SCHOLARSHIPS}
        onClose={noop}
        onToggleFavorite={noop}
        isFavorite={false}
      />,
    );

    expect(html).toContain('التقديم عن طريق منصة منارتك');
    expect(html).toContain('<button type="button"');
    expect(html).not.toContain('التقديم غير متاح');
    expect(html).not.toContain('>قريباً<');
  });
});
