import type { Service, ServiceAudience, ServiceContextLink, ServiceFaq } from '../../types';

export interface ServiceSectorMeta {
  id: ServiceAudience;
  code: 'STUDENT' | 'GENERAL' | 'TRAVEL';
  title: string;
  titleEn: string;
  eyebrow: string;
  tagline: string;
  description: string;
  badge: string;
  iconName: string;
  highlights: string[];
  featuredDepartmentIds: string[];
}

export interface ServiceDepartmentMeta {
  id: string;
  code: string;
  sector: ServiceAudience;
  title: string;
  titleEn: string;
  shortDesc: string;
  iconName: string;
  order: number;
  highlight?: boolean;
}

export interface ServiceDraftInput {
  code: string;
  slug: string;
  sector: ServiceAudience;
  departmentId: string;
  title: string;
  shortDescription: string;
  description: string;
  targetAudience: string;
  iconName: string;
  badge?: string;
  isPopular?: boolean;
  isBundle?: boolean;
  sharedRefCode?: string;
  priceLabel?: string;
  turnaround?: string;
  deliveryMode?: string;
  includes: string[];
  excludes: string[];
  requirements: string[];
  deliverables: string[];
  steps: string[];
  faqs: ServiceFaq[];
  relatedServiceCodes?: string[];
  requestContextFields?: string[];
  contextualLinks?: ServiceContextLink[];
  cancellationPolicy?: string;
  availabilityNote?: string;
}

export const SERVICE_SECTORS: ServiceSectorMeta[] = [
  {
    id: 'student',
    code: 'STUDENT',
    title: 'الخدمات الطلابية',
    titleEn: 'Student Services',
    eyebrow: 'رحلة الطالب الكاملة من التخطيط وحتى الاستقرار',
    tagline: 'منح دراسية • قبولات • وثائق أكاديمية • تأشيرات واستقبال',
    description:
      'منظومة أكاديمية ولوجستية متكاملة ترافق الطالب في كل خطوة: الاستشارة، تجهيز الملف التنافسي، التقديم للمنح والجامعات، الاختبارات الدولية، الترجمة والتصديق، وحتى السفر والاستقبال بالخارج.',
    badge: '11 قسماً متخصصاً',
    iconName: 'graduation-cap',
    highlights: ['تقديم ومتابعة المنح', 'ملفات ووثائق أكاديمية', 'قبولات وتأشيرات واستقبال'],
    featuredDepartmentIds: ['SCH', 'DOC', 'ADM', 'CON', 'EXM', 'VIS'],
  },
  {
    id: 'general',
    code: 'GENERAL',
    title: 'الخدمات العامة وإدارة الأعمال',
    titleEn: 'Business & General Services',
    eyebrow: 'حلول احترافية للأفراد والشركات ورواد الأعمال',
    tagline: 'إدارة أعمال • تسويق وهوية • برمجة • ترجمة وتجارة دولية',
    description:
      'خدمات تنفيذية واستشارية متقدمة تشمل تأسيس وهيكلة المشاريع، التسويق والهوية البصرية، تطوير المواقع والتطبيقات، الترجمة والتصديقات الرسمية، والاستيراد والشحن التجاري من الخارج.',
    badge: '6 أقسام تنفيذية',
    iconName: 'briefcase-business',
    highlights: ['إدارة الأعمال ودراسات الجدوى', 'تسويق وبرمجة وهوية', 'استيراد وترجمة وتصديقات'],
    featuredDepartmentIds: ['BUS', 'MKT', 'DEV', 'GTR', 'GOF', 'TRD'],
  },
  {
    id: 'travel',
    code: 'TRAVEL',
    title: 'السفر والسياحة والعلاج',
    titleEn: 'Travel, Medical & Tourism',
    eyebrow: 'تنسيق سفر موثوق وتجارب سياحية وعلاجية متكاملة',
    tagline: 'تأشيرات • طيران وفنادق • حج وعمرة • سياحة علاجية وسقطرى',
    description:
      'خدمات سفر وسياحة شاملة للأفراد والعائلات والمؤسسات: استخراج وتدقيق التأشيرات، تذاكر الطيران والفنادق، برامج الحج والعمرة، تنسيق السياحة العلاجية بالخارج، ورحلات سقطرى والوجهات الدولية.',
    badge: '6 أقسام للسفر',
    iconName: 'plane',
    highlights: ['التأشيرات والطيران والفنادق', 'الحج والعمرة والسياحة العلاجية', 'رحلات سقطرى والباقات السياحية'],
    featuredDepartmentIds: ['TVS', 'FLT', 'HAJ', 'MED', 'PKG', 'HTL'],
  },
];

export const SERVICE_DEPARTMENTS: ServiceDepartmentMeta[] = [
  // Sector 1: Student Services (Chronological & Demand-First Journey Order)
  {
    id: 'SCH',
    code: 'SCH',
    sector: 'student',
    title: 'المنح الدراسية',
    titleEn: 'Scholarship Services',
    shortDesc: 'اكتشف الفرص الدراسية المناسبة واستفد من خدمات التقديم الاحترافي، الباقات الموسمية، تدقيق الطلبات، والتدريب على المقابلات.',
    iconName: 'award',
    order: 1,
    highlight: true,
  },
  {
    id: 'DOC',
    code: 'DOC',
    sector: 'student',
    title: 'الوثائق الأكاديمية والملف التنافسي',
    titleEn: 'Academic Documents & Profile',
    shortDesc: 'جهّز ملفك الأكاديمي بأعلى معايير القبول عبر صياغة السيرة الذاتية، خطاب الدافع، الخطة الدراسية ومقترح البحث.',
    iconName: 'file-pen-line',
    order: 2,
    highlight: true,
  },
  {
    id: 'ADM',
    code: 'ADM',
    sector: 'student',
    title: 'القبولات الجامعية على الحساب الشخصي',
    titleEn: 'University Admissions',
    shortDesc: 'احصل على قبول جامعي مضمون في الجامعات الدولية ومعاهد اللغة والسنة التحضيرية والجامعات الخاصة بمتابعة دقيقة.',
    iconName: 'university',
    order: 3,
    highlight: true,
  },
  {
    id: 'CON',
    code: 'CON',
    sector: 'student',
    title: 'الاستشارات والتخطيط الأكاديمي',
    titleEn: 'Academic Consulting',
    shortDesc: 'ارسم مسارك التعليمي بثقة مع خبراء منارتك في اختيار التخصص، تقييم الملف الأكاديمي، والمفاضلة بين العروض.',
    iconName: 'compass',
    order: 4,
    highlight: true,
  },
  {
    id: 'EXM',
    code: 'EXM',
    sector: 'student',
    title: 'التسجيل في الاختبارات الدولية',
    titleEn: 'International Exam Registration',
    shortDesc: 'نساعدك في حجز وتسجيل اختبارات IELTS وTOEFL وDuolingo وCSCA وHSK واختبارات القبول العالمية بسهولة.',
    iconName: 'clipboard-check',
    order: 5,
  },
  {
    id: 'TRN',
    code: 'TRN',
    sector: 'student',
    title: 'الترجمة الأكاديمية والمعتمدة',
    titleEn: 'Certified Academic Translation',
    shortDesc: 'ترجمة احترافية معتمدة للشهادات وكشوف الدرجات والوثائق الشخصية والطبية والمالية مع تدقيق لغوي دقيق.',
    iconName: 'languages',
    order: 6,
  },
  {
    id: 'OFF',
    code: 'OFF',
    sector: 'student',
    title: 'المعاملات والوثائق الرسمية للطلاب',
    titleEn: 'Student Official Documents',
    shortDesc: 'تسهيل استخراج ومتابعة جوازات السفر، خلو السوابق، الفحوصات الطبية، الإفادات الأكاديمية وبدل الفاقد.',
    iconName: 'scroll-text',
    order: 7,
  },
  {
    id: 'ATT',
    code: 'ATT',
    sector: 'student',
    title: 'التصديقات ومعادلة الشهادات',
    titleEn: 'Attestation & Equivalency',
    shortDesc: 'توثيق وتصديق الشهادات من التعليم والخارجية والسفارات ومعادلة المؤهلات والتحقق من صحة الصدور رسمياً.',
    iconName: 'stamp',
    order: 8,
  },
  {
    id: 'VIS',
    code: 'VIS',
    sector: 'student',
    title: 'التأشيرات الدراسية',
    titleEn: 'Student Visas',
    shortDesc: 'تجهيز وتدقيق ملف التأشيرة الدراسية بالكامل، حجز مواعيد السفارات، والتأهيل والتدريب على مقابلة الفيزا.',
    iconName: 'shield-check',
    order: 9,
  },
  {
    id: 'PST',
    code: 'PST',
    sector: 'student',
    title: 'السفر والاستقبال وما بعد القبول',
    titleEn: 'Post-Admission & Arrival',
    shortDesc: 'مرافقة متكاملة من حجز الطيران الطلابي والسكن الجامعي وحتى استقبال المطار وإجراءات الإقامة والتأمين.',
    iconName: 'luggage',
    order: 10,
  },
  {
    id: 'FIN',
    code: 'FIN',
    sector: 'student',
    title: 'الخدمات المالية الطلابية',
    titleEn: 'Student Financial Coordination',
    shortDesc: 'تنسيق آمن وموثوق لسداد الرسوم الجامعية والاختبارات والسكن وإرشاد الطلاب حول الحسابات البنكية الدولية.',
    iconName: 'wallet',
    order: 11,
  },

  // Sector 2: General & Business Services (Executive 6-Department Hub)
  {
    id: 'BUS',
    code: 'BUS',
    sector: 'general',
    title: 'إدارة الأعمال وتأسيس المشاريع',
    titleEn: 'Business Administration & Consulting',
    shortDesc: 'خدمات استشارية وتنفيذية لإعداد دراسات الجدوى، خطط العمل، هيكلة المشاريع، ملف الشركة وعروض المستثمرين.',
    iconName: 'briefcase-business',
    order: 1,
    highlight: true,
  },
  {
    id: 'MKT',
    code: 'MKT',
    sector: 'general',
    title: 'التسويق الرقمي والهوية البصرية',
    titleEn: 'Marketing & Brand Identity',
    shortDesc: 'ابنِ حضوراً تجارياً قوياً عبر تصميم الشعارات والهوية البصرية، إدارة الحسابات، والحملات الإعلانية الممولة.',
    iconName: 'sparkles',
    order: 2,
    highlight: true,
  },
  {
    id: 'DEV',
    code: 'DEV',
    sector: 'general',
    title: 'البرمجة وتطوير المواقع والتطبيقات',
    titleEn: 'Software & Web Development',
    shortDesc: 'تطوير مواقع إلكترونية، متاجر متكاملة، تطبيقات Android وiOS، وتصميم واجهات UI/UX حديثة وعالية الأداء.',
    iconName: 'code-2',
    order: 3,
    highlight: true,
  },
  {
    id: 'GTR',
    code: 'GTR',
    sector: 'general',
    title: 'الترجمة العامة والتجارية والقانونية',
    titleEn: 'General & Business Translation',
    shortDesc: 'ترجمة معتمدة ودقيقة للوثائق الشخصية والعائلية والعقود القانونية والتجارية والتقارير الطبية والمالية.',
    iconName: 'languages',
    order: 4,
  },
  {
    id: 'GOF',
    code: 'GOF',
    sector: 'general',
    title: 'التصديقات والمعاملات الرسمية',
    titleEn: 'Official Documents & Attestation',
    shortDesc: 'متابعة وإنجاز جوازات السفر، الوثائق العائلية، خلو السوابق، وتصديقات وزارة الخارجية والسفارات المعتمدة.',
    iconName: 'landmark',
    order: 5,
  },
  {
    id: 'TRD',
    code: 'TRD',
    sector: 'general',
    title: 'التجارة الدولية والاستيراد والشحن',
    titleEn: 'International Trade & China Import',
    shortDesc: 'حلول تجارية متكاملة للبحث عن المصانع والموردين، الاستيراد من الصين، فحص الجودة والشحن الدولي الآمن.',
    iconName: 'package-check',
    order: 6,
    highlight: true,
  },

  // Sector 3: Travel & Tourism Services (6 Polished Departments)
  {
    id: 'TVS',
    code: 'TVS',
    sector: 'travel',
    title: 'التأشيرات الدولية',
    titleEn: 'International Visas',
    shortDesc: 'استخراج وتدقيق تأشيرات السياحة، الزيارة العائلية، العمل، التجارة، العبور والعلاج مع حجز مواعيد السفارات.',
    iconName: 'globe',
    order: 1,
    highlight: true,
  },
  {
    id: 'FLT',
    code: 'FLT',
    sector: 'travel',
    title: 'حجوزات الطيران وتذاكر السفر',
    titleEn: 'Flight Reservations',
    shortDesc: 'حجز تذاكر الطيران الدولية والداخلية بأفضل المسارات، مع مرونة تعديل المواعيد ومتابعة الإلغاء والاسترداد.',
    iconName: 'plane',
    order: 2,
    highlight: true,
  },
  {
    id: 'HTL',
    code: 'HTL',
    sector: 'travel',
    title: 'الفنادق والسكن وتأمين السفر',
    titleEn: 'Hotels, Apartments & Travel Insurance',
    shortDesc: 'حجوزات مؤكدة للفنادق والشقق المفروشة داخل اليمن وخارجه إلى جانب وثائق تأمين السفر المعتمدة للسفارات.',
    iconName: 'building-2',
    order: 3,
  },
  {
    id: 'HAJ',
    code: 'HAJ',
    sector: 'travel',
    title: 'الحج والعمرة',
    titleEn: 'Hajj & Umrah Services',
    shortDesc: 'برامج عمرة وحج منظمة عبر الوكالات المعتمدة تشمل التأشيرات، فنادق الحرمين المريحة وخدمات النقل.',
    iconName: 'moon-star',
    order: 4,
    highlight: true,
  },
  {
    id: 'MED',
    code: 'MED',
    sector: 'travel',
    title: 'السياحة العلاجية بالخارج',
    titleEn: 'Medical Tourism',
    shortDesc: 'تنسيق طبي متكامل للعلاج في الهند والأردن ومصر وتركيا يشمل المواعيد، الدعوات العلاجية والاستقبال.',
    iconName: 'stethoscope',
    order: 5,
    highlight: true,
  },
  {
    id: 'PKG',
    code: 'PKG',
    sector: 'travel',
    title: 'الرحلات والبرامج السياحية وسقطرى',
    titleEn: 'Tours, Socotra & Holiday Packages',
    shortDesc: 'استمتع ببرامج سياحية منظمة ورحلات سقطرى المميزة والرحلات العائلية الدولية مع استقبال وتنسيق كامل.',
    iconName: 'palmtree',
    order: 6,
    highlight: true,
  },
];

const DEPARTMENT_BY_ID = new Map(SERVICE_DEPARTMENTS.map((dept) => [dept.id, dept]));

const DEFAULT_CONTEXT_LINKS: Record<ServiceAudience, ServiceContextLink[]> = {
  student: [
    {
      category: 'scholarships',
      label: 'استكشف المنح الدراسية المتاحة',
      description: 'تصفح أحدث المنح الممولة كلياً وجزئياً وشروطها الرسمية',
    },
    {
      category: 'universities',
      label: 'دليل الجامعات العالمية',
      description: 'قارن التصنيفات والرسوم ومتطلبات القبول في الجامعات الدولية',
    },
    {
      category: 'exams',
      label: 'دليل الاختبارات الدولية',
      description: 'تعرف على متطلبات IELTS وTOEFL وDuolingo وSAT وCSCA',
    },
    {
      category: 'articles',
      label: 'أدلة التقديم والمقالات الإرشادية',
      description: 'اقرأ خطوات تجهيز الملف وخطاب الدافع والقبول الجامعي',
    },
  ],
  general: [
    {
      category: 'articles',
      label: 'أدلة وإرشادات منارتك',
      description: 'محتوى معرفي وعملي لتطوير مهاراتك ومشاريعك',
    },
    {
      category: 'countries',
      label: 'استكشف الدول والوجهات',
      description: 'تعرف على أبرز الوجهات الدولية ومتطلباتها العامة',
    },
  ],
  travel: [
    {
      category: 'countries',
      label: 'دليل الدول والوجهات',
      description: 'اطّلع على معلومات الدول والتكاليف ومتطلبات السفر الأساسية',
    },
    {
      category: 'articles',
      label: 'مقالات وأدلة السفر والتأشيرات',
      description: 'نصائح عملية لتجهيز ملف السفر والتأشيرة بأعلى دقة',
    },
  ],
};

export function buildServiceItem(draft: ServiceDraftInput): Service {
  const dept = DEPARTMENT_BY_ID.get(draft.departmentId);
  const category = dept?.title ?? 'خدمات منارتك';
  const defaultCancellation =
    'تُحدد سياسة الإلغاء والاسترداد بوضوح قبل بدء التنفيذ وتأكيد النطاق، وبما يراعي المراحل المنجزة والرسوم الرسمية غير القابلة للاسترداد لدى الجهات الخارجية إن وجدت.';
  const defaultAvailability =
    'تتوفر هذه الخدمة وفق النطاق الجغرافي وشروط الجهة المختصة؛ ويُؤكَّد التوفر والتسعير النهائي ومدة التنفيذ بدقة بعد مراجعة تفاصيل طلبك قبل أي التزام مالي.';

  return {
    id: draft.slug,
    slug: draft.slug,
    code: draft.code,
    departmentId: draft.departmentId,
    iconName: draft.iconName,
    sharedRefCode: draft.sharedRefCode,
    targetAudience: draft.targetAudience,
    deliverables: draft.deliverables,
    steps: draft.steps,
    relatedServiceCodes: draft.relatedServiceCodes ?? [],
    isPopular: draft.isPopular ?? false,
    isBundle: draft.isBundle ?? false,
    title: draft.title,
    audience: draft.sector,
    category,
    badge:
      draft.badge ??
      (draft.isBundle ? 'باقة متكاملة' : draft.isPopular ? 'الأكثر طلباً' : draft.code),
    shortDescription: draft.shortDescription,
    description: draft.description,
    priceLabel: draft.priceLabel ?? 'يُحدد حسب النطاق بعد المراجعة',
    turnaround: draft.turnaround ?? 'يُحدد بعد مراجعة الطلب',
    deliveryMode: draft.deliveryMode ?? 'عبر الإنترنت مع متابعة مباشرة',
    includes: draft.includes,
    excludes: draft.excludes,
    requirements: draft.requirements,
    faqs: draft.faqs,
    cancellationPolicy: draft.cancellationPolicy ?? defaultCancellation,
    availabilityNote: draft.availabilityNote ?? defaultAvailability,
    requestable: true,
    requestContextFields: draft.requestContextFields ?? [
      'الاسم الكامل',
      'الدولة أو الوجهة المستهدفة',
      'ملخص الطلب والهدف',
      'تاريخ التسليم المطلوب',
    ],
    contextualLinks: draft.contextualLinks ?? DEFAULT_CONTEXT_LINKS[draft.sector],
  };
}
