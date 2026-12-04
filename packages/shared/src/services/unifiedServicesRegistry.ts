/**
 * Canonical registry of the 166 PM-audited MANARATAK V5.0 storefront services.
 * Shared between web storefront and API saved-item hydration so students can
 * reliably bookmark, view, and remove any of the 166 catalog services.
 */
export interface UnifiedServiceRegistryEntry {
  readonly slug: string;
  readonly code: string;
  readonly title: string;
  readonly category: string;
  readonly sector: 'student' | 'general' | 'travel';
}

export const UNIFIED_SERVICE_CATALOG_REGISTRY: readonly UnifiedServiceRegistryEntry[] = [
  {
    "slug": "single-scholarship-application",
    "code": "SCH-01",
    "title": "التقديم على منحة دراسية واحدة",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "multi-scholarship-application-bundle",
    "code": "SCH-02",
    "title": "التقديم على عدة منح دراسية (باقة متنوعة)",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "seasonal-scholarship-management",
    "code": "SCH-03",
    "title": "التقديم على المنح طوال الموسم الدراسي",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "monthly-scholarship-subscription",
    "code": "SCH-04",
    "title": "الاشتراك الشهري في خدمات المنح",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "annual-scholarship-subscription",
    "code": "SCH-05",
    "title": "الاشتراك السنوي في خدمات المنح",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "complete-scholarship-file-preparation",
    "code": "SCH-06",
    "title": "تجهيز ملف المنح الدراسية بالكامل للتقديم الذاتي",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "pre-submission-scholarship-audit",
    "code": "SCH-07",
    "title": "مراجعة وتدقيق طلب المنحة قبل التقديم الذاتي",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "post-submission-error-review-and-fix",
    "code": "SCH-08",
    "title": "فحص طلب منحة مرسل ومعالجة الأخطاء الممكنة",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "self-submitted-scholarship-tracking",
    "code": "SCH-09",
    "title": "متابعة طلبات المنح المقدمة ذاتياً",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "personalized-human-scholarship-search",
    "code": "SCH-10",
    "title": "البحث البشري المخصص عن منح تناسب مؤهلاتك",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "scholarship-interview-coaching",
    "code": "SCH-11",
    "title": "التدريب العملي على مقابلات المنح الشخصية",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "scholarship-rejection-review-and-appeal",
    "code": "SCH-12",
    "title": "دراسة قرار الرفض وخطة إعادة التقديم أو الاعتراض الرسمي",
    "category": "المنح الدراسية",
    "sector": "student"
  },
  {
    "slug": "academic-profile-development-bundle",
    "code": "DOC-01",
    "title": "باقة تطوير وبناء الملف الأكاديمي الشاملة",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "training-courses-and-certificates-coordination",
    "code": "DOC-02",
    "title": "تنسيق الدورات التدريبية التخصصية وتوثيق شهاداتها",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "verified-volunteering-guidance-and-documentation",
    "code": "DOC-03",
    "title": "توجيه فرص التطوع الموثّقة وتضمينها في الملف",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "english-proficiency-pathway-guidance",
    "code": "DOC-04",
    "title": "تحديد مسار إثبات اللغة الإنجليزية المناسب لملفك",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "medium-of-instruction-moi-guidance",
    "code": "DOC-05",
    "title": "إرشاد ومتابعة استخراج شهادة الدراسة بالإنجليزية (MOI)",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "academic-cv-writing-and-design",
    "code": "DOC-06",
    "title": "إعداد وصياغة السيرة الذاتية الأكاديمية (Academic CV)",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "motivation-letter-and-sop-writing",
    "code": "DOC-07",
    "title": "كتابة وتطوير خطاب الدافع وبيان الغرض (SOP & Motivation Letter)",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "academic-study-plan-preparation",
    "code": "DOC-08",
    "title": "إعداد الخطة الدراسية والمقترح الأكاديمي (Study Plan)",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "recommendation-letters-structuring",
    "code": "DOC-09",
    "title": "هيكلة ومراجعة مسودات رسائل التوصية الأكاديمية",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "achievements-and-participation-documentation",
    "code": "DOC-10",
    "title": "تنظيم وتوثيق سجل الإنجازات والمشاركات الطلابية",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "work-experience-documentation-guidance",
    "code": "DOC-11",
    "title": "صياغة وتنسيق توثيق الخبرات العملية والتدريبية",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "academic-and-creative-portfolio-design",
    "code": "DOC-12",
    "title": "إعداد وتصميم ملف الأعمال والمشاريع (Portfolio)",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "bank-statement-compliance-guidance",
    "code": "DOC-13",
    "title": "إرشاد تجهيز ومطابقة كشف الحساب البنكي للمنح والجامعات",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "family-income-proof-guidance",
    "code": "DOC-14",
    "title": "تجهيز ومراجعة ملف إثبات دخل الأسرة للمنح المبنية على الحاجة",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "academic-research-proposal-preparation",
    "code": "DOC-15",
    "title": "إعداد وهيكلة مقترح البحث العلمي (Research Proposal)",
    "category": "الوثائق الأكاديمية والملف التنافسي",
    "sector": "student"
  },
  {
    "slug": "single-university-admission-application",
    "code": "ADM-01",
    "title": "التقديم للقبول في جامعة واحدة (على الحساب الشخصي)",
    "category": "القبولات الجامعية على الحساب الشخصي",
    "sector": "student"
  },
  {
    "slug": "multiple-universities-admission-bundle",
    "code": "ADM-02",
    "title": "التقديم للقبول في عدة جامعات (باقة متعددة)",
    "category": "القبولات الجامعية على الحساب الشخصي",
    "sector": "student"
  },
  {
    "slug": "pre-admission-letter-coordination",
    "code": "ADM-03",
    "title": "الحصول على قبول جامعي مبدئي / مسبق (Pre-Admission Letter)",
    "category": "القبولات الجامعية على الحساب الشخصي",
    "sector": "student"
  },
  {
    "slug": "yemeni-private-universities-registration",
    "code": "ADM-04",
    "title": "التسجيل والقبول في الجامعات اليمنية الخاصة",
    "category": "القبولات الجامعية على الحساب الشخصي",
    "sector": "student"
  },
  {
    "slug": "language-programs-and-institutes-admission",
    "code": "ADM-05",
    "title": "التقديم على برامج ومعاهد اللغة المعتمدة بالخارج",
    "category": "القبولات الجامعية على الحساب الشخصي",
    "sector": "student"
  },
  {
    "slug": "foundation-and-preparatory-year-admission",
    "code": "ADM-06",
    "title": "التقديم على السنة التحضيرية (Foundation / Preparatory Year)",
    "category": "القبولات الجامعية على الحساب الشخصي",
    "sector": "student"
  },
  {
    "slug": "self-admission-application-audit",
    "code": "ADM-07",
    "title": "مراجعة وتدقيق طلب القبول الذاتي قبل الإرسال",
    "category": "القبولات الجامعية على الحساب الشخصي",
    "sector": "student"
  },
  {
    "slug": "self-submitted-admission-tracking",
    "code": "ADM-08",
    "title": "متابعة طلبات القبول الجامعي المقدمة ذاتياً",
    "category": "القبولات الجامعية على الحساب الشخصي",
    "sector": "student"
  },
  {
    "slug": "official-tuition-discounts-coordination",
    "code": "ADM-09",
    "title": "تنسيق الحصول على خصومات الرسوم الدراسية الرسمية",
    "category": "القبولات الجامعية على الحساب الشخصي",
    "sector": "student"
  },
  {
    "slug": "university-major-selection-consultation",
    "code": "CON-01",
    "title": "استشارة اختيار التخصص الجامعي المناسب",
    "category": "الاستشارات والتخطيط الأكاديمي",
    "sector": "student"
  },
  {
    "slug": "study-abroad-consultation",
    "code": "CON-02",
    "title": "استشارة الدراسة في الخارج واختيار الوجهة",
    "category": "الاستشارات والتخطيط الأكاديمي",
    "sector": "student"
  },
  {
    "slug": "academic-profile-evaluation-consultation",
    "code": "CON-03",
    "title": "استشارة تقييم وتشخيص الملف الأكاديمي",
    "category": "الاستشارات والتخطيط الأكاديمي",
    "sector": "student"
  },
  {
    "slug": "comparing-admissions-and-scholarships-offers",
    "code": "CON-04",
    "title": "استشارة المفاضلة بين عروض القبول والمنح",
    "category": "الاستشارات والتخطيط الأكاديمي",
    "sector": "student"
  },
  {
    "slug": "comprehensive-educational-roadmap-consultation",
    "code": "CON-05",
    "title": "الاستشارة التعليمية الشاملة وخارطة الطريق الشخصية",
    "category": "الاستشارات والتخطيط الأكاديمي",
    "sector": "student"
  },
  {
    "slug": "ielts-exam-registration-support",
    "code": "EXM-03",
    "title": "التسجيل في اختبار IELTS الدولي",
    "category": "التسجيل في الاختبارات الدولية",
    "sector": "student"
  },
  {
    "slug": "toefl-exam-registration-support",
    "code": "EXM-04",
    "title": "التسجيل في اختبار TOEFL iBT",
    "category": "التسجيل في الاختبارات الدولية",
    "sector": "student"
  },
  {
    "slug": "duolingo-det-registration-support",
    "code": "EXM-02",
    "title": "التسجيل وشراء اختبار Duolingo English Test (DET)",
    "category": "التسجيل في الاختبارات الدولية",
    "sector": "student"
  },
  {
    "slug": "csca-china-exam-registration",
    "code": "EXM-01",
    "title": "التسجيل في اختبار القبول الصيني (CSCA)",
    "category": "التسجيل في الاختبارات الدولية",
    "sector": "student"
  },
  {
    "slug": "hsk-hskk-chinese-exam-registration",
    "code": "EXM-05",
    "title": "التسجيل في اختبارات اللغة الصينية (HSK وHSKK)",
    "category": "التسجيل في الاختبارات الدولية",
    "sector": "student"
  },
  {
    "slug": "sat-gre-gmat-admission-exams-registration",
    "code": "EXM-06",
    "title": "التسجيل في اختبارات القبول الدولية (SAT / GRE / GMAT)",
    "category": "التسجيل في الاختبارات الدولية",
    "sector": "student"
  },
  {
    "slug": "international-exam-rescheduling",
    "code": "EXM-07",
    "title": "إعادة جدولة وتعديل مواعيد الاختبارات الدولية",
    "category": "التسجيل في الاختبارات الدولية",
    "sector": "student"
  },
  {
    "slug": "exam-registration-troubleshooting",
    "code": "EXM-08",
    "title": "معالجة مشكلات التسجيل وحسابات الاختبارات الدولية",
    "category": "التسجيل في الاختبارات الدولية",
    "sector": "student"
  },
  {
    "slug": "academic-degrees-translation",
    "code": "TRN-01",
    "title": "ترجمة الشهادات الدراسية والجامعية",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "academic-transcripts-translation",
    "code": "TRN-02",
    "title": "ترجمة كشوف الدرجات والسجل الأكاديمي",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "student-personal-documents-translation",
    "code": "TRN-03",
    "title": "ترجمة الوثائق الشخصية والهويات للطلاب",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "academic-essays-and-documents-translation",
    "code": "TRN-04",
    "title": "ترجمة الوثائق الأكاديمية (السيرة، الخطابات، التوصيات)",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "supporting-certificates-translation",
    "code": "TRN-05",
    "title": "ترجمة الشهادات الداعمة (التدريب، التطوع، الخبرة، الجوائز)",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "student-medical-documents-translation",
    "code": "TRN-06",
    "title": "ترجمة الوثائق والفحوصات الطبية للطلاب",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "student-financial-documents-translation",
    "code": "TRN-07",
    "title": "ترجمة الوثائق المالية والبنكية للطلاب",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "student-legal-and-official-docs-translation",
    "code": "TRN-08",
    "title": "ترجمة الوثائق القانونية والرسمية (خلو السوابق، الوكالات، الإقرارات)",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "student-translation-proofreading-and-qa",
    "code": "TRN-09",
    "title": "مراجعة وتدقيق الوثائق الطلابية المترجمة",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "complete-student-file-translation-bundle",
    "code": "TRN-10",
    "title": "باقة ترجمة الملف الطلابي بالكامل",
    "category": "الترجمة الأكاديمية والمعتمدة",
    "sector": "student"
  },
  {
    "slug": "student-passport-issuance-and-renewal",
    "code": "OFF-01",
    "title": "معاملات استخراج وتجديد جواز السفر للطلاب",
    "category": "المعاملات والوثائق الرسمية للطلاب",
    "sector": "student"
  },
  {
    "slug": "student-police-clearance-certificate",
    "code": "OFF-02",
    "title": "شهادة خلو السوابق الجنائية للطلاب",
    "category": "المعاملات والوثائق الرسمية للطلاب",
    "sector": "student"
  },
  {
    "slug": "student-medical-examination-coordination",
    "code": "OFF-03",
    "title": "تنسيق الفحوصات الطبية واللياقة الصحية للطلاب",
    "category": "المعاملات والوثائق الرسمية للطلاب",
    "sector": "student"
  },
  {
    "slug": "student-birth-certificate-processing",
    "code": "OFF-04",
    "title": "معاملات شهادات الميلاد للطلاب",
    "category": "المعاملات والوثائق الرسمية للطلاب",
    "sector": "student"
  },
  {
    "slug": "lost-academic-certificate-replacement",
    "code": "OFF-05",
    "title": "استخراج بدل فاقد للشهادات الدراسية",
    "category": "المعاملات والوثائق الرسمية للطلاب",
    "sector": "student"
  },
  {
    "slug": "official-academic-transcript-issuance",
    "code": "OFF-06",
    "title": "استخراج كشوف الدرجات والسجلات الأكاديمية الرسمية",
    "category": "المعاملات والوثائق الرسمية للطلاب",
    "sector": "student"
  },
  {
    "slug": "graduation-and-enrollment-certificates",
    "code": "OFF-07",
    "title": "استخراج إفادات التخرج والقيد الدراسي (أو التخرج المتوقع)",
    "category": "المعاملات والوثائق الرسمية للطلاب",
    "sector": "student"
  },
  {
    "slug": "student-official-documents-bundle",
    "code": "OFF-08",
    "title": "باقة تجهيز الوثائق الرسمية الشاملة للطلاب",
    "category": "المعاملات والوثائق الرسمية للطلاب",
    "sector": "student"
  },
  {
    "slug": "academic-certificates-attestation",
    "code": "ATT-01",
    "title": "تصديق الشهادات الدراسية (التربية والتعليم العالي)",
    "category": "التصديقات ومعادلة الشهادات",
    "sector": "student"
  },
  {
    "slug": "student-mofa-attestation",
    "code": "ATT-02",
    "title": "تصديق وزارة الخارجية للوثائق الطلابية",
    "category": "التصديقات ومعادلة الشهادات",
    "sector": "student"
  },
  {
    "slug": "student-embassy-attestation",
    "code": "ATT-03",
    "title": "تصديق السفارات والقنصليات للوثائق الدراسية",
    "category": "التصديقات ومعادلة الشهادات",
    "sector": "student"
  },
  {
    "slug": "degree-equivalency-processing",
    "code": "ATT-04",
    "title": "معادلة الشهادات الدراسية والجامعية",
    "category": "التصديقات ومعادلة الشهادات",
    "sector": "student"
  },
  {
    "slug": "certificate-authenticity-verification",
    "code": "ATT-05",
    "title": "التحقق من صحة صدور الشهادات (Verification)",
    "category": "التصديقات ومعادلة الشهادات",
    "sector": "student"
  },
  {
    "slug": "student-full-attestation-bundle",
    "code": "ATT-06",
    "title": "باقة التصديقات الطلابية الشاملة",
    "category": "التصديقات ومعادلة الشهادات",
    "sector": "student"
  },
  {
    "slug": "student-visa-application-service",
    "code": "VIS-01",
    "title": "التقديم على التأشيرة الدراسية",
    "category": "التأشيرات الدراسية",
    "sector": "student"
  },
  {
    "slug": "student-visa-file-preparation",
    "code": "VIS-02",
    "title": "تجهيز ملف التأشيرة الدراسية للتقديم الذاتي",
    "category": "التأشيرات الدراسية",
    "sector": "student"
  },
  {
    "slug": "student-embassy-appointment-booking",
    "code": "VIS-03",
    "title": "حجز مواعيد السفارات ومراكز التأشيرات للطلاب",
    "category": "التأشيرات الدراسية",
    "sector": "student"
  },
  {
    "slug": "student-visa-self-application-audit",
    "code": "VIS-04",
    "title": "مراجعة وتدقيق طلب التأشيرة الدراسية الذاتي",
    "category": "التأشيرات الدراسية",
    "sector": "student"
  },
  {
    "slug": "student-visa-interview-coaching",
    "code": "VIS-05",
    "title": "التدريب العملي على مقابلة التأشيرة الدراسية",
    "category": "التأشيرات الدراسية",
    "sector": "student"
  },
  {
    "slug": "student-visa-reapplication-after-refusal",
    "code": "VIS-06",
    "title": "تحليل الرفض وإعادة التقديم بعد رفض التأشيرة الدراسية",
    "category": "التأشيرات الدراسية",
    "sector": "student"
  },
  {
    "slug": "comprehensive-student-visa-bundle",
    "code": "VIS-07",
    "title": "باقة التأشيرة الدراسية الشاملة",
    "category": "التأشيرات الدراسية",
    "sector": "student"
  },
  {
    "slug": "student-flight-booking",
    "code": "PST-01",
    "title": "حجز تذاكر الطيران الطلابية",
    "category": "السفر والاستقبال وما بعد القبول",
    "sector": "student"
  },
  {
    "slug": "university-dormitory-booking",
    "code": "PST-02",
    "title": "حجز السكن الجامعي (Dormitory)",
    "category": "السفر والاستقبال وما بعد القبول",
    "sector": "student"
  },
  {
    "slug": "off-campus-student-housing",
    "code": "PST-03",
    "title": "حجز السكن الطلابي الخارجي",
    "category": "السفر والاستقبال وما بعد القبول",
    "sector": "student"
  },
  {
    "slug": "student-airport-pickup",
    "code": "PST-04",
    "title": "الاستقبال الطلابي من المطار",
    "category": "السفر والاستقبال وما بعد القبول",
    "sector": "student"
  },
  {
    "slug": "on-ground-university-registration-escort",
    "code": "PST-05",
    "title": "المرافقة الميدانية وإتمام التسجيل الجامعي بعد الوصول",
    "category": "السفر والاستقبال وما بعد القبول",
    "sector": "student"
  },
  {
    "slug": "student-residence-permit-procedures",
    "code": "PST-06",
    "title": "تنسيق إجراءات الإقامة الدراسية وتجديدها",
    "category": "السفر والاستقبال وما بعد القبول",
    "sector": "student"
  },
  {
    "slug": "student-health-insurance-coordination",
    "code": "PST-07",
    "title": "التأمين الصحي الطلابي المعتمد",
    "category": "السفر والاستقبال وما بعد القبول",
    "sector": "student"
  },
  {
    "slug": "complete-student-travel-and-arrival-bundle",
    "code": "PST-08",
    "title": "باقة السفر والاستقبال والاستقرار الشاملة للطلاب",
    "category": "السفر والاستقبال وما بعد القبول",
    "sector": "student"
  },
  {
    "slug": "abroad-student-ongoing-support-subscription",
    "code": "PST-09",
    "title": "اشتراك خدمات المتابعة والدعم الطلابي بالخارج",
    "category": "السفر والاستقبال وما بعد القبول",
    "sector": "student"
  },
  {
    "slug": "student-remittance-coordination",
    "code": "FIN-01",
    "title": "تنسيق تحويل المصروفات للطلاب في الخارج",
    "category": "الخدمات المالية الطلابية",
    "sector": "student"
  },
  {
    "slug": "university-tuition-payment-coordination",
    "code": "FIN-02",
    "title": "تنسيق سداد الرسوم الدراسية الجامعية",
    "category": "الخدمات المالية الطلابية",
    "sector": "student"
  },
  {
    "slug": "application-and-registration-fees-coordination",
    "code": "FIN-03",
    "title": "تنسيق سداد رسوم التقديم والتسجيل الجامعي",
    "category": "الخدمات المالية الطلابية",
    "sector": "student"
  },
  {
    "slug": "international-exam-fees-payment-coordination",
    "code": "FIN-04",
    "title": "تنسيق سداد رسوم الاختبارات الدولية",
    "category": "الخدمات المالية الطلابية",
    "sector": "student"
  },
  {
    "slug": "university-housing-fee-payment-coordination",
    "code": "FIN-05",
    "title": "تنسيق سداد رسوم السكن الجامعي والودائع",
    "category": "الخدمات المالية الطلابية",
    "sector": "student"
  },
  {
    "slug": "student-bank-account-opening-guidance",
    "code": "FIN-06",
    "title": "المساعدة والإرشاد لفتح الحساب البنكي الطلابي بالخارج",
    "category": "الخدمات المالية الطلابية",
    "sector": "student"
  },
  {
    "slug": "business-feasibility-study-and-plan",
    "code": "BUS-01",
    "title": "إعداد دراسات الجدوى وخطط العمل الاحترافية",
    "category": "إدارة الأعمال وتأسيس المشاريع",
    "sector": "general"
  },
  {
    "slug": "startup-structuring-and-setup-consulting",
    "code": "BUS-02",
    "title": "تأسيس وهيكلة المشاريع والشركات الناشئة",
    "category": "إدارة الأعمال وتأسيس المشاريع",
    "sector": "general"
  },
  {
    "slug": "company-profile-writing-and-design",
    "code": "BUS-03",
    "title": "إعداد وتصميم الملف التعريفي للشركات (Company Profile)",
    "category": "إدارة الأعمال وتأسيس المشاريع",
    "sector": "general"
  },
  {
    "slug": "business-proposals-and-correspondence",
    "code": "BUS-04",
    "title": "صياغة العروض والمراسلات التجارية الاحترافية",
    "category": "إدارة الأعمال وتأسيس المشاريع",
    "sector": "general"
  },
  {
    "slug": "investor-pitch-deck-design",
    "code": "BUS-05",
    "title": "إعداد العروض التقديمية للمستثمرين والجهات (Pitch Deck)",
    "category": "إدارة الأعمال وتأسيس المشاريع",
    "sector": "general"
  },
  {
    "slug": "business-growth-and-operations-consulting",
    "code": "BUS-06",
    "title": "استشارات التطوير الإداري والتشغيلي ونمو الأعمال",
    "category": "إدارة الأعمال وتأسيس المشاريع",
    "sector": "general"
  },
  {
    "slug": "social-media-management",
    "code": "MKT-01",
    "title": "إدارة حسابات التواصل الاجتماعي",
    "category": "التسويق الرقمي والهوية البصرية",
    "sector": "general"
  },
  {
    "slug": "paid-advertising-campaigns",
    "code": "MKT-02",
    "title": "إدارة الحملات الإعلانية الممولة",
    "category": "التسويق الرقمي والهوية البصرية",
    "sector": "general"
  },
  {
    "slug": "professional-logo-design",
    "code": "MKT-03",
    "title": "تصميم الشعارات الاحترافية (Logo Design)",
    "category": "التسويق الرقمي والهوية البصرية",
    "sector": "general"
  },
  {
    "slug": "complete-brand-visual-identity",
    "code": "MKT-04",
    "title": "تصميم الهوية البصرية المتكاملة",
    "category": "التسويق الرقمي والهوية البصرية",
    "sector": "general"
  },
  {
    "slug": "social-and-print-ad-designs",
    "code": "MKT-05",
    "title": "تصميم الإعلانات والمنشورات والمطبوعات",
    "category": "التسويق الرقمي والهوية البصرية",
    "sector": "general"
  },
  {
    "slug": "monthly-digital-marketing-bundle",
    "code": "MKT-06",
    "title": "باقة التسويق الرقمي الشهرية المتكاملة",
    "category": "التسويق الرقمي والهوية البصرية",
    "sector": "general"
  },
  {
    "slug": "custom-website-development",
    "code": "DEV-01",
    "title": "تصميم وتطوير المواقع الإلكترونية",
    "category": "البرمجة وتطوير المواقع والتطبيقات",
    "sector": "general"
  },
  {
    "slug": "ecommerce-store-development",
    "code": "DEV-02",
    "title": "إنشاء وتطوير المتاجر الإلكترونية",
    "category": "البرمجة وتطوير المواقع والتطبيقات",
    "sector": "general"
  },
  {
    "slug": "mobile-app-development-android-ios",
    "code": "DEV-03",
    "title": "تصميم وتطوير تطبيقات الهواتف (Android & iOS)",
    "category": "البرمجة وتطوير المواقع والتطبيقات",
    "sector": "general"
  },
  {
    "slug": "website-maintenance-and-upgrades",
    "code": "DEV-04",
    "title": "صيانة وتطوير المواقع الإلكترونية القائمة",
    "category": "البرمجة وتطوير المواقع والتطبيقات",
    "sector": "general"
  },
  {
    "slug": "ui-ux-design-and-interactive-prototypes",
    "code": "DEV-05",
    "title": "تصميم واجهات وتجربة المستخدم (UI/UX Design)",
    "category": "البرمجة وتطوير المواقع والتطبيقات",
    "sector": "general"
  },
  {
    "slug": "general-personal-documents-translation",
    "code": "GTR-01",
    "title": "ترجمة الوثائق الشخصية والهويات",
    "category": "الترجمة العامة والتجارية والقانونية",
    "sector": "general"
  },
  {
    "slug": "family-and-civil-documents-translation",
    "code": "GTR-02",
    "title": "ترجمة الوثائق العائلية والأحوال المدنية",
    "category": "الترجمة العامة والتجارية والقانونية",
    "sector": "general"
  },
  {
    "slug": "general-medical-documents-translation",
    "code": "GTR-03",
    "title": "ترجمة التقارير والوثائق الطبية",
    "category": "الترجمة العامة والتجارية والقانونية",
    "sector": "general"
  },
  {
    "slug": "general-financial-documents-translation",
    "code": "GTR-04",
    "title": "ترجمة الوثائق والكشوف المالية",
    "category": "الترجمة العامة والتجارية والقانونية",
    "sector": "general"
  },
  {
    "slug": "legal-contracts-and-official-translation",
    "code": "GTR-05",
    "title": "ترجمة الوثائق القانونية والعقود",
    "category": "الترجمة العامة والتجارية والقانونية",
    "sector": "general"
  },
  {
    "slug": "commercial-and-business-translation",
    "code": "GTR-06",
    "title": "ترجمة الوثائق والمراسلات التجارية",
    "category": "الترجمة العامة والتجارية والقانونية",
    "sector": "general"
  },
  {
    "slug": "general-texts-and-documents-translation",
    "code": "GTR-07",
    "title": "ترجمة المستندات والنصوص العامة",
    "category": "الترجمة العامة والتجارية والقانونية",
    "sector": "general"
  },
  {
    "slug": "general-translation-proofreading-and-qa",
    "code": "GTR-08",
    "title": "مراجعة وتدقيق الترجمة",
    "category": "الترجمة العامة والتجارية والقانونية",
    "sector": "general"
  },
  {
    "slug": "general-passport-issuance-and-renewal",
    "code": "GOF-01",
    "title": "معاملات استخراج وتجديد جوازات السفر",
    "category": "التصديقات والمعاملات الرسمية",
    "sector": "general"
  },
  {
    "slug": "personal-and-family-official-documents",
    "code": "GOF-02",
    "title": "معاملات الوثائق الشخصية والعائلية",
    "category": "التصديقات والمعاملات الرسمية",
    "sector": "general"
  },
  {
    "slug": "general-police-clearance-certificate",
    "code": "GOF-03",
    "title": "شهادة خلو السوابق الجنائية",
    "category": "التصديقات والمعاملات الرسمية",
    "sector": "general"
  },
  {
    "slug": "official-and-commercial-document-attestation",
    "code": "GOF-04",
    "title": "تصديق الوثائق الرسمية والتجارية",
    "category": "التصديقات والمعاملات الرسمية",
    "sector": "general"
  },
  {
    "slug": "general-mofa-attestation",
    "code": "GOF-05",
    "title": "تصديق وزارة الخارجية",
    "category": "التصديقات والمعاملات الرسمية",
    "sector": "general"
  },
  {
    "slug": "general-embassy-and-consulate-attestation",
    "code": "GOF-06",
    "title": "تصديق السفارات والقنصليات",
    "category": "التصديقات والمعاملات الرسمية",
    "sector": "general"
  },
  {
    "slug": "general-full-attestation-and-docs-bundle",
    "code": "GOF-07",
    "title": "باقة التصديقات والمعاملات الشاملة",
    "category": "التصديقات والمعاملات الرسمية",
    "sector": "general"
  },
  {
    "slug": "suppliers-and-factories-sourcing",
    "code": "TRD-01",
    "title": "البحث عن الموردين والمصانع والتحقق منهم",
    "category": "التجارة الدولية والاستيراد والشحن",
    "sector": "general"
  },
  {
    "slug": "international-product-procurement",
    "code": "TRD-02",
    "title": "شراء المنتجات والبضائع من الخارج",
    "category": "التجارة الدولية والاستيراد والشحن",
    "sector": "general"
  },
  {
    "slug": "import-from-china-coordination",
    "code": "TRD-03",
    "title": "الاستيراد المتكامل من الصين",
    "category": "التجارة الدولية والاستيراد والشحن",
    "sector": "general"
  },
  {
    "slug": "pre-shipment-goods-inspection",
    "code": "TRD-04",
    "title": "فحص جودة البضائع قبل الشحن",
    "category": "التجارة الدولية والاستيراد والشحن",
    "sector": "general"
  },
  {
    "slug": "international-shipping-coordination",
    "code": "TRD-05",
    "title": "تنسيق الشحن الدولي (جوي وبحري وبري)",
    "category": "التجارة الدولية والاستيراد والشحن",
    "sector": "general"
  },
  {
    "slug": "commercial-brokerage-and-agencies",
    "code": "TRD-06",
    "title": "الوساطة والوكالات التجارية",
    "category": "التجارة الدولية والاستيراد والشحن",
    "sector": "general"
  },
  {
    "slug": "tourist-visa-services",
    "code": "TVS-01",
    "title": "التأشيرات السياحية الدولية",
    "category": "التأشيرات الدولية",
    "sector": "travel"
  },
  {
    "slug": "family-visit-visa-services",
    "code": "TVS-02",
    "title": "تأشيرات الزيارة العائلية",
    "category": "التأشيرات الدولية",
    "sector": "travel"
  },
  {
    "slug": "work-visa-processing-support",
    "code": "TVS-03",
    "title": "تأشيرات العمل (لمستوفي العقود والتصاريح)",
    "category": "التأشيرات الدولية",
    "sector": "travel"
  },
  {
    "slug": "business-visit-visa-services",
    "code": "TVS-04",
    "title": "تأشيرات الزيارة التجارية ورجال الأعمال",
    "category": "التأشيرات الدولية",
    "sector": "travel"
  },
  {
    "slug": "transit-visa-services",
    "code": "TVS-05",
    "title": "تأشيرات العبور (Transit Visa)",
    "category": "التأشيرات الدولية",
    "sector": "travel"
  },
  {
    "slug": "medical-visa-services",
    "code": "TVS-06",
    "title": "التأشيرات العلاجية (للمريض والمرافق)",
    "category": "التأشيرات الدولية",
    "sector": "travel"
  },
  {
    "slug": "visa-file-preparation-and-audit",
    "code": "TVS-07",
    "title": "تجهيز ومراجعة ملفات التأشيرات قبل التقديم",
    "category": "التأشيرات الدولية",
    "sector": "travel"
  },
  {
    "slug": "embassy-and-vfs-appointment-booking",
    "code": "TVS-08",
    "title": "حجز مواعيد السفارات ومراكز التأشيرات",
    "category": "التأشيرات الدولية",
    "sector": "travel"
  },
  {
    "slug": "international-flight-booking",
    "code": "FLT-01",
    "title": "حجز تذاكر الطيران الدولية",
    "category": "حجوزات الطيران وتذاكر السفر",
    "sector": "travel"
  },
  {
    "slug": "domestic-flight-booking",
    "code": "FLT-02",
    "title": "حجز تذاكر الطيران الداخلية",
    "category": "حجوزات الطيران وتذاكر السفر",
    "sector": "travel"
  },
  {
    "slug": "flight-ticket-modification",
    "code": "FLT-03",
    "title": "تعديل تذاكر الطيران ومواعيد الرحلات",
    "category": "حجوزات الطيران وتذاكر السفر",
    "sector": "travel"
  },
  {
    "slug": "flight-ticket-cancellation-and-refund",
    "code": "FLT-04",
    "title": "إلغاء واسترداد تذاكر الطيران",
    "category": "حجوزات الطيران وتذاكر السفر",
    "sector": "travel"
  },
  {
    "slug": "hotel-bookings-local-and-international",
    "code": "HTL-01",
    "title": "حجز الفنادق داخل اليمن وخارجه",
    "category": "الفنادق والسكن وتأمين السفر",
    "sector": "travel"
  },
  {
    "slug": "furnished-apartments-booking",
    "code": "HTL-02",
    "title": "حجز الشقق المفروشة والوحدات العائلية",
    "category": "الفنادق والسكن وتأمين السفر",
    "sector": "travel"
  },
  {
    "slug": "accommodation-modification-and-cancellation",
    "code": "HTL-03",
    "title": "تعديل وإلغاء حجوزات السكن والفنادق",
    "category": "الفنادق والسكن وتأمين السفر",
    "sector": "travel"
  },
  {
    "slug": "international-travel-insurance-coordination",
    "code": "HTL-04",
    "title": "تأمين السفر الدولي المعتمد للتأشيرات",
    "category": "الفنادق والسكن وتأمين السفر",
    "sector": "travel"
  },
  {
    "slug": "complete-umrah-packages",
    "code": "HAJ-01",
    "title": "برامج العمرة المتكاملة",
    "category": "الحج والعمرة",
    "sector": "travel"
  },
  {
    "slug": "hajj-programs-coordination",
    "code": "HAJ-02",
    "title": "التسجيل والتنسيق لبرامج الحج المعتمدة",
    "category": "الحج والعمرة",
    "sector": "travel"
  },
  {
    "slug": "umrah-visa-processing",
    "code": "HAJ-03",
    "title": "تأشيرات العمرة",
    "category": "الحج والعمرة",
    "sector": "travel"
  },
  {
    "slug": "makkah-and-madinah-hotel-bookings",
    "code": "HAJ-04",
    "title": "حجوزات فنادق مكة والمدينة",
    "category": "الحج والعمرة",
    "sector": "travel"
  },
  {
    "slug": "hajj-and-umrah-transportation",
    "code": "HAJ-05",
    "title": "خدمات نقل الحجاج والمعتمرين",
    "category": "الحج والعمرة",
    "sector": "travel"
  },
  {
    "slug": "group-umrah-programs",
    "code": "HAJ-06",
    "title": "برامج العمرة الجماعية والعائلية",
    "category": "الحج والعمرة",
    "sector": "travel"
  },
  {
    "slug": "medical-travel-coordination-abroad",
    "code": "MED-01",
    "title": "تنسيق السفر للعلاج بالخارج",
    "category": "السياحة العلاجية بالخارج",
    "sector": "travel"
  },
  {
    "slug": "international-medical-appointment-booking",
    "code": "MED-02",
    "title": "حجز المواعيد الطبية لدى المستشفيات والأطباء",
    "category": "السياحة العلاجية بالخارج",
    "sector": "travel"
  },
  {
    "slug": "medical-treatment-cost-estimates",
    "code": "MED-03",
    "title": "الحصول على عروض وتقديرات تكاليف العلاج",
    "category": "السياحة العلاجية بالخارج",
    "sector": "travel"
  },
  {
    "slug": "official-medical-invitation-letter",
    "code": "MED-04",
    "title": "استخراج خطاب الدعوة العلاجية الرسمي",
    "category": "السياحة العلاجية بالخارج",
    "sector": "travel"
  },
  {
    "slug": "comprehensive-medical-travel-bundle",
    "code": "MED-05",
    "title": "باقة السفر العلاجي الشاملة",
    "category": "السياحة العلاجية بالخارج",
    "sector": "travel"
  },
  {
    "slug": "socotra-island-tourism-trips",
    "code": "PKG-01",
    "title": "الرحلات السياحية إلى جزيرة سقطرى",
    "category": "الرحلات والبرامج السياحية وسقطرى",
    "sector": "travel"
  },
  {
    "slug": "domestic-tourism-trips",
    "code": "PKG-02",
    "title": "الرحلات السياحية الداخلية",
    "category": "الرحلات والبرامج السياحية وسقطرى",
    "sector": "travel"
  },
  {
    "slug": "international-tourism-trips",
    "code": "PKG-03",
    "title": "الرحلات والبرامج السياحية الخارجية",
    "category": "الرحلات والبرامج السياحية وسقطرى",
    "sector": "travel"
  },
  {
    "slug": "group-and-corporate-tourism-trips",
    "code": "PKG-04",
    "title": "الرحلات السياحية الجماعية والعائلية",
    "category": "الرحلات والبرامج السياحية وسقطرى",
    "sector": "travel"
  },
  {
    "slug": "airport-transfer-and-tourist-transport",
    "code": "PKG-05",
    "title": "الاستقبال من المطار والنقل السياحي",
    "category": "الرحلات والبرامج السياحية وسقطرى",
    "sector": "travel"
  },
  {
    "slug": "all-inclusive-tourism-packages",
    "code": "PKG-06",
    "title": "الباقات السياحية المتكاملة (طيران + فندق + جولات)",
    "category": "الرحلات والبرامج السياحية وسقطرى",
    "sector": "travel"
  }
] as const;

const BY_KEY = new Map<string, UnifiedServiceRegistryEntry>();
for (const entry of UNIFIED_SERVICE_CATALOG_REGISTRY) {
  BY_KEY.set(entry.slug.toLowerCase(), entry);
  if (entry.code) BY_KEY.set(entry.code.toLowerCase(), entry);
}

export function findUnifiedServiceRegistryEntry(key: string | null | undefined): UnifiedServiceRegistryEntry | undefined {
  const normalized = typeof key === 'string' ? key.trim().toLowerCase() : '';
  if (!normalized) return undefined;
  return BY_KEY.get(normalized);
}
