import { useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Award,
  CheckCircle2,
  Coins,
  ExternalLink,
  FileText,
  Globe,
  GraduationCap,
  Home,
  Languages,
  Pencil,
  Phone,
  Plus,
  Save,
  School,
  Sparkles,
  Trash2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import type { UniversityPublicProfileDto, UniversityStageEvidence } from '@manaratak/domain';
import { Value, universityField, universityUrl, type Commit, type UniversityData } from './UniversityStageCard';
import { UniversityNormalizedCard } from './UniversityNormalizedCard';

type PublicSectionId =
  | 'pub-identity'
  | 'pub-rankings'
  | 'pub-programs'
  | 'pub-admissions'
  | 'pub-tuition'
  | 'pub-scholarships'
  | 'pub-language'
  | 'pub-documents'
  | 'pub-housing'
  | 'pub-living'
  | 'pub-contacts';

type ScholarshipEntry = {
  id?: string;
  name: string;
  nameEn?: string;
  type?: string;
  audience?: string;
  officialUrl?: string;
  platformScholarshipId?: string;
};

type LinkEntry = { label: string; url: string };

function asObj(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asStr(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function asLines(value: unknown): string[] {
  if (Array.isArray(value)) return value.map((item) => String(item ?? '').trim()).filter(Boolean);
  if (typeof value === 'string' && value.trim()) {
    return value
      .split(/[\n•|؛]+/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function asBool(value: unknown): boolean | null {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'string') {
    const low = value.trim().toLowerCase();
    if (['true', 'yes', 'نعم', '1'].includes(low)) return true;
    if (['false', 'no', 'لا', '0'].includes(low)) return false;
  }
  return null;
}

function textToLines(value: string): string[] {
  return value
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
}

function stageRaw(stages: UniversityStageEvidence[], stageNum: number, key: string): unknown {
  return stages.find((s) => s.stage === stageNum)?.fields?.[key];
}

export function extractPublicProfile(
  university: UniversityData,
  stages: UniversityStageEvidence[],
): UniversityPublicProfileDto {
  const meta = asObj(university.metadata);
  const saved = asObj(meta.publicProfile) as UniversityPublicProfileDto;
  const localized = asObj(university.localizedNames);
  const admissions = asObj(university.internationalAdmissions);
  const firstHousing = Array.isArray(university.accommodationProfiles)
    ? asObj(university.accommodationProfiles[0])
    : {};
  const firstTuition = Array.isArray(university.tuitionProfiles)
    ? asObj(university.tuitionProfiles[0])
    : {};

  const nameAr =
    asStr(saved.nameAr) ||
    asStr(localized.ar) ||
    asStr(universityField(university, 'officialLocalName')) ||
    '';
  const nameEn = asStr(saved.nameEn) || asStr(localized.en) || asStr(university.displayName);

  const sp = saved.studyPrograms ?? {};
  const ia = saved.internationalAdmissions ?? {};
  const tf = saved.tuitionFees ?? {};
  const lr = saved.languageRequirements ?? {};
  const dr = saved.documentRequirements ?? {};
  const hs = saved.housing ?? {};
  const lc = saved.livingCosts ?? {};
  const oc = saved.officialContacts ?? {};

  const degrees = sp.degrees?.length
    ? sp.degrees
    : asLines(universityField(university, 'availableDegrees') ?? stageRaw(stages, 3, 'Available Degrees'));
  const faculties = sp.faculties?.length
    ? sp.faculties
    : Array.isArray(university.organizationUnits) && university.organizationUnits.length
      ? university.organizationUnits.map((u) => asStr(asObj(u).name)).filter(Boolean)
      : asLines(stageRaw(stages, 3, 'Faculties'));
  const topKeyMajors = sp.topKeyMajors?.length
    ? sp.topKeyMajors
    : asLines(stageRaw(stages, 3, 'Key Majors'));
  const teachingLanguages = sp.teachingLanguages?.length
    ? sp.teachingLanguages
    : asLines(university.languagesOfInstruction ?? stageRaw(stages, 3, 'Languages of Instruction'));
  const studyModes = sp.studyModes?.length
    ? sp.studyModes
    : asLines(universityField(university, 'studyModes') ?? stageRaw(stages, 3, 'Study Modes'));
  const undergradDirectoryUrl =
    asStr(sp.undergradDirectoryUrl) ||
    asStr(universityField(university, 'officialProgramCatalogUrl')) ||
    asStr(stageRaw(stages, 3, 'Official Program Catalog URL'));
  const postgradDirectoryUrl = asStr(sp.postgradDirectoryUrl);

  const acceptsInternationalStudents =
    ia.acceptsInternationalStudents ??
    asBool(admissions.acceptsInternationalStudents ?? stageRaw(stages, 3, 'Accepts International Students?'));
  const acceptsDescription = asStr(ia.acceptsDescription) || asStr(admissions.acceptsDescription);
  const undergradAdmissionUrl =
    asStr(ia.undergradAdmissionUrl) ||
    asStr(admissions.undergradAdmissionUrl) ||
    asStr(stageRaw(stages, 3, 'Undergraduate Admission URL'));
  const postgradAdmissionUrl =
    asStr(ia.postgradAdmissionUrl) ||
    asStr(admissions.postgradAdmissionUrl) ||
    asStr(stageRaw(stages, 3, 'Graduate Admission URL'));
  const internationalStudentsUrl =
    asStr(ia.internationalStudentsUrl) ||
    asStr(admissions.internationalStudentsUrl) ||
    asStr(stageRaw(stages, 3, 'International Student Admission URL'));
  const applicationPortalUrl =
    asStr(ia.applicationPortalUrl) ||
    asStr(admissions.applicationPortalUrl) ||
    asStr(stageRaw(stages, 2, 'Official Application Portal URL')) ||
    asStr(stageRaw(stages, 3, 'Official Application Portal URL'));

  const currency =
    asStr(tf.currency) || asStr(firstTuition.currencyCode) || asStr(stageRaw(stages, 4, 'Currency'));
  const annualAverageTuition =
    asStr(tf.annualAverageTuition) ||
    (firstTuition.amount != null ? String(firstTuition.amount) : '') ||
    asStr(stageRaw(stages, 4, 'Annual Tuition Fee'));
  const postgradTuition =
    asStr(tf.postgradTuition) || asStr(stageRaw(stages, 4, 'Graduate Tuition Fee'));
  const medicineTuition =
    asStr(tf.medicineTuition) || asStr(stageRaw(stages, 4, 'Undergraduate Medicine Fee, if applicable'));
  const engineeringTuition =
    asStr(tf.engineeringTuition) || asStr(stageRaw(stages, 4, 'Engineering Undergraduate Fees by Faculty'));
  const officialTuitionUrl =
    asStr(tf.officialTuitionUrl) ||
    asStr(firstTuition.officialSourceUrl) ||
    asStr(stageRaw(stages, 4, 'Official Tuition Fee URL'));

  const langRequired =
    lr.required ??
    asBool(universityField(university, 'hasLanguageRequirements') ?? stageRaw(stages, 3, 'Are There Language Requirements?'));
  const langList = lr.languages?.length
    ? lr.languages
    : asLines(universityField(university, 'requiredLanguages') ?? stageRaw(stages, 3, 'Required Languages'));
  const acceptedTests = lr.acceptedTests?.length
    ? lr.acceptedTests
    : asLines(stageRaw(stages, 3, 'Accepted Language Tests'));
  const langUrl =
    asStr(lr.officialUrl) ||
    asStr(universityField(university, 'officialLanguageRequirementsUrl')) ||
    asStr(stageRaw(stages, 3, 'Official Language Requirements URL'));

  const generalDocuments = dr.generalDocuments?.length
    ? dr.generalDocuments
    : asLines(university.generalRequiredDocuments ?? stageRaw(stages, 4, 'General Required Documents'));
  const graduateAdditionalDocuments = dr.graduateAdditionalDocuments?.length
    ? dr.graduateAdditionalDocuments
    : asLines(university.additionalGraduateRequirements ?? stageRaw(stages, 4, 'Additional Graduate Requirements'));
  const docUrl =
    asStr(dr.officialUrl) ||
    asStr(university.officialRequiredDocumentsUrl) ||
    asStr(stageRaw(stages, 4, 'Official Required Documents URL'));

  const housingAvailable =
    hs.available ??
    asBool(firstHousing.accommodationAvailable ?? stageRaw(stages, 4, 'Is University Accommodation Available?'));
  const housingIntl =
    hs.internationalStudentsEligible ??
    asBool(firstHousing.internationalEligible ?? stageRaw(stages, 4, 'Are International Students Eligible for Accommodation?'));
  const housingCost =
    asStr(hs.typicalCost) ||
    (firstHousing.typicalCost != null ? String(firstHousing.typicalCost) : '') ||
    asStr(stageRaw(stages, 4, 'Typical Accommodation Cost'));
  const housingCurrency =
    asStr(hs.currency) || asStr(firstHousing.currencyCode) || asStr(stageRaw(stages, 4, 'Accommodation Cost Currency'));
  const housingUrl = asStr(hs.officialUrl);

  const livingMonthly =
    asStr(lc.monthlyEstimate) ||
    (firstHousing.averageMonthlyLivingCost != null ? String(firstHousing.averageMonthlyLivingCost) : '') ||
    asStr(stageRaw(stages, 4, 'Average Monthly Living Cost'));
  const livingCurrency =
    asStr(lc.currency) || asStr(firstHousing.livingCostCurrencyCode) || asStr(stageRaw(stages, 4, 'Living Cost Currency'));
  const livingNote =
    asStr(lc.variationNote) || asStr(firstHousing.costVariationNote) || asStr(stageRaw(stages, 4, 'Cost Variation Note'));
  const livingUrl = asStr(lc.officialUrl);

  const phone = asStr(oc.phone) || asStr(university.contactPhone) || asStr(stageRaw(stages, 2, 'Official Phone'));
  const email = asStr(oc.email) || asStr(university.contactEmail);
  const officialWebsite = asStr(oc.officialWebsite) || asStr(university.officialWebsite);
  const socialUrl =
    asStr(oc.mainSocial?.url) ||
    asStr(universityField(university, 'officialSocialMediaUrl')) ||
    asStr(stageRaw(stages, 2, 'Main Official Social Media URL'));
  const socialLabel = asStr(oc.mainSocial?.label);
  const govUrl =
    asStr(oc.governmentRegister?.url) ||
    asStr(universityField(university, 'governmentRegistryUrl')) ||
    asStr(stageRaw(stages, 2, 'Government Registry URL'));
  const govLabel =
    asStr(oc.governmentRegister?.label) ||
    asStr(universityField(university, 'governmentAuthorityName')) ||
    asStr(stageRaw(stages, 2, 'Government Authority Name'));

  return {
    nameAr,
    nameEn,
    studyPrograms: {
      degrees,
      faculties,
      topKeyMajors,
      teachingLanguages,
      studyModes,
      undergradDirectoryUrl,
      postgradDirectoryUrl,
    },
    internationalAdmissions: {
      acceptsInternationalStudents,
      acceptsDescription,
      undergradAdmissionUrl,
      postgradAdmissionUrl,
      internationalStudentsUrl,
      applicationPortalUrl,
    },
    tuitionFees: {
      currency,
      annualAverageTuition,
      generalDescription: asStr(tf.generalDescription),
      undergradTuition: asStr(tf.undergradTuition),
      undergradNote: asStr(tf.undergradNote),
      medicineTuition,
      medicineNote: asStr(tf.medicineNote),
      engineeringTuition,
      engineeringNote: asStr(tf.engineeringNote),
      postgradTuition,
      postgradNote: asStr(tf.postgradNote),
      officialTuitionUrl,
    },
    scholarships: Array.isArray(saved.scholarships) ? saved.scholarships : [],
    languageRequirements: {
      required: langRequired,
      languages: langList,
      acceptedTests,
      officialUrl: langUrl,
    },
    documentRequirements: {
      generalDocuments,
      graduateAdditionalDocuments,
      officialUrl: docUrl,
    },
    housing: {
      available: housingAvailable,
      internationalStudentsEligible: housingIntl,
      typicalCost: housingCost,
      currency: housingCurrency,
      officialUrl: housingUrl,
    },
    livingCosts: {
      monthlyEstimate: livingMonthly,
      currency: livingCurrency,
      variationNote: livingNote,
      officialUrl: livingUrl,
    },
    officialContacts: {
      phone,
      email,
      officialWebsite,
      mainSocial: socialUrl ? { label: socialLabel, url: socialUrl } : undefined,
      governmentRegister: govUrl ? { label: govLabel, url: govUrl } : undefined,
      usefulLinks: Array.isArray(oc.usefulLinks) ? oc.usefulLinks : [],
    },
  };
}

function BoolPill({ value, ar }: { value?: boolean | null; ar: boolean }) {
  if (value === true) {
    return (
      <span className="university-mn-bool university-mn-bool-yes">
        <CheckCircle2 size={13} aria-hidden="true" />
        <span>{ar ? 'نعم' : 'Yes'}</span>
      </span>
    );
  }
  if (value === false) {
    return (
      <span className="university-mn-bool university-mn-bool-no">
        <XCircle size={13} aria-hidden="true" />
        <span>{ar ? 'لا' : 'No'}</span>
      </span>
    );
  }
  return <span className="university-mn-empty-val">{ar ? 'غير محدد' : 'Not specified'}</span>;
}

function ChipList({ items, emptyLabel }: { items?: string[]; emptyLabel: string }) {
  if (!items || !items.length) return <span className="university-mn-empty-val">{emptyLabel}</span>;
  return (
    <div className="university-ox-chips">
      {items.map((item, idx) => (
        <span className="university-ox-chip" key={`${item}-${idx}`}>
          <span className="university-ox-diamond" aria-hidden="true" />
          <span>{item}</span>
        </span>
      ))}
    </div>
  );
}

function SectionCard({
  id,
  number,
  title,
  icon: Icon,
  filled,
  editing,
  disabled,
  busy,
  ar,
  onEdit,
  children,
}: {
  id: PublicSectionId;
  number: number;
  title: string;
  icon: typeof School;
  filled: boolean;
  editing: boolean;
  disabled: boolean;
  busy: boolean;
  ar: boolean;
  onEdit: () => void;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={`university-card university-mn-card university-ox-card ${filled ? 'university-ox-filled' : 'university-ox-empty'}`}
      aria-labelledby={`heading-${id}`}
    >
      <header className="university-mn-card-header">
        <div className="university-mn-card-heading">
          <span className="university-mn-emblem" aria-hidden="true">
            <span className="university-mn-emblem-corner" />
            <Icon size={17} />
          </span>
          <div className="university-mn-title-stack">
            <h2 id={`heading-${id}`}>
              {number}. {title}
            </h2>
            <span className="university-mn-title-rule" aria-hidden="true" />
          </div>
          <span className={`university-ox-state-pill ${filled ? 'is-filled' : 'is-empty'}`}>
            {filled
              ? ar
                ? 'ظاهر في الواجهة العامة'
                : 'Shown publicly'
              : ar
                ? 'فارغ · مخفي تلقائياً للعامة'
                : 'Empty · hidden publicly'}
          </span>
        </div>
        {!editing && (
          <button
            type="button"
            className="university-mn-edit-btn"
            disabled={disabled || busy}
            onClick={onEdit}
          >
            {filled ? <Pencil size={15} /> : <Plus size={15} />}
            {filled ? (ar ? 'تعديل' : 'Edit') : ar ? 'إضافة بيانات' : 'Add details'}
          </button>
        )}
      </header>
      {children}
    </section>
  );
}

export function UniversityPublicTemplatePanel({
  university,
  stages,
  ar,
  editingId,
  busy,
  disabled,
  requestEdit,
  cancel,
  onDirty,
  commit,
  confirm,
}: {
  university: UniversityData;
  stages: UniversityStageEvidence[];
  ar: boolean;
  editingId: string | null;
  busy: boolean;
  disabled: boolean;
  requestEdit: (id: string) => void;
  cancel: () => void;
  onDirty: (dirty: boolean) => void;
  commit: Commit;
  confirm: (message: string, action: () => void) => void;
}) {
  const profile = useMemo(() => extractPublicProfile(university, stages), [university, stages]);
  const emptyText = ar ? 'غير مضاف بعد' : 'Not added yet';

  const rankingsCount = Array.isArray(university.rankings) ? university.rankings.length : 0;
  const filledMap: Record<PublicSectionId, boolean> = {
    'pub-identity': Boolean(university.displayName || profile.nameAr || university.description),
    'pub-rankings': rankingsCount > 0,
    'pub-programs': Boolean(
      profile.studyPrograms?.degrees?.length ||
        profile.studyPrograms?.faculties?.length ||
        profile.studyPrograms?.topKeyMajors?.length ||
        profile.studyPrograms?.teachingLanguages?.length,
    ),
    'pub-admissions': Boolean(
      profile.internationalAdmissions?.acceptsInternationalStudents !== null &&
        profile.internationalAdmissions?.acceptsInternationalStudents !== undefined ||
        profile.internationalAdmissions?.acceptsDescription ||
        profile.internationalAdmissions?.applicationPortalUrl ||
        profile.internationalAdmissions?.undergradAdmissionUrl,
    ),
    'pub-tuition': Boolean(
      profile.tuitionFees?.annualAverageTuition ||
        profile.tuitionFees?.undergradTuition ||
        profile.tuitionFees?.medicineTuition ||
        profile.tuitionFees?.postgradTuition,
    ),
    'pub-scholarships': Boolean(profile.scholarships?.length),
    'pub-language': Boolean(
      profile.languageRequirements?.languages?.length ||
        profile.languageRequirements?.acceptedTests?.length ||
        profile.languageRequirements?.officialUrl,
    ),
    'pub-documents': Boolean(
      profile.documentRequirements?.generalDocuments?.length ||
        profile.documentRequirements?.graduateAdditionalDocuments?.length,
    ),
    'pub-housing': Boolean(
      profile.housing?.available !== null && profile.housing?.available !== undefined ||
        profile.housing?.typicalCost,
    ),
    'pub-living': Boolean(profile.livingCosts?.monthlyEstimate || profile.livingCosts?.variationNote),
    'pub-contacts': Boolean(
      profile.officialContacts?.officialWebsite ||
        profile.officialContacts?.phone ||
        profile.officialContacts?.email ||
        profile.officialContacts?.mainSocial?.url ||
        profile.officialContacts?.governmentRegister?.url,
    ),
  };

  const navItems: Array<{ id: PublicSectionId; num: number; ar: string; en: string }> = [
    { id: 'pub-identity', num: 1, ar: 'الهوية والنبذة', en: 'Identity & Overview' },
    { id: 'pub-rankings', num: 2, ar: 'التصنيفات العالمية', en: 'Rankings' },
    { id: 'pub-programs', num: 3, ar: 'التخصصات والكليات', en: 'Programs & Faculties' },
    { id: 'pub-admissions', num: 4, ar: 'القبول الدولي', en: 'Admissions' },
    { id: 'pub-tuition', num: 5, ar: 'الرسوم الدراسية', en: 'Tuition Fees' },
    { id: 'pub-scholarships', num: 6, ar: 'المنح المتاحة', en: 'Scholarships' },
    { id: 'pub-language', num: 7, ar: 'متطلبات اللغة', en: 'Language' },
    { id: 'pub-documents', num: 8, ar: 'الوثائق المطلوبة', en: 'Documents' },
    { id: 'pub-housing', num: 9, ar: 'السكن الجامعي', en: 'Housing' },
    { id: 'pub-living', num: 10, ar: 'تكاليف المعيشة', en: 'Living Costs' },
    { id: 'pub-contacts', num: 11, ar: 'التواصل والروابط', en: 'Contacts & Links' },
  ];

  // Active editor local state (only one public section edits at a time)
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState('');

  // Section 1 draft
  const [idDraft, setIdDraft] = useState({
    nameAr: '',
    displayName: '',
    institutionType: '',
    institutionalOwnership: '',
    foundedYear: '',
    officialWebsite: '',
    description: '',
  });
  // Section 3 draft
  const [progDraft, setProgDraft] = useState({
    degrees: '',
    faculties: '',
    topKeyMajors: '',
    teachingLanguages: '',
    studyModes: '',
    undergradDirectoryUrl: '',
    postgradDirectoryUrl: '',
  });
  // Section 4 draft
  const [admDraft, setAdmDraft] = useState({
    accepts: '',
    acceptsDescription: '',
    undergradAdmissionUrl: '',
    postgradAdmissionUrl: '',
    internationalStudentsUrl: '',
    applicationPortalUrl: '',
  });
  // Section 5 draft
  const [tuitionDraft, setTuitionDraft] = useState({
    currency: '',
    annualAverageTuition: '',
    generalDescription: '',
    undergradTuition: '',
    undergradNote: '',
    medicineTuition: '',
    medicineNote: '',
    engineeringTuition: '',
    engineeringNote: '',
    postgradTuition: '',
    postgradNote: '',
    officialTuitionUrl: '',
  });
  // Section 6 draft
  const [schDraft, setSchDraft] = useState<ScholarshipEntry[]>([]);
  // Section 7 draft
  const [langDraft, setLangDraft] = useState({
    required: '',
    languages: '',
    acceptedTests: '',
    officialUrl: '',
  });
  // Section 8 draft
  const [docDraft, setDocDraft] = useState({
    generalDocuments: '',
    graduateAdditionalDocuments: '',
    officialUrl: '',
  });
  // Section 9 draft
  const [housingDraft, setHousingDraft] = useState({
    available: '',
    internationalStudentsEligible: '',
    typicalCost: '',
    currency: '',
    officialUrl: '',
  });
  // Section 10 draft
  const [livingDraft, setLivingDraft] = useState({
    monthlyEstimate: '',
    currency: '',
    variationNote: '',
    officialUrl: '',
  });
  // Section 11 draft
  const [contactDraft, setContactDraft] = useState({
    phone: '',
    email: '',
    officialWebsite: '',
    socialLabel: '',
    socialUrl: '',
    govLabel: '',
    govUrl: '',
    usefulLinks: [] as LinkEntry[],
  });

  useEffect(() => {
    setFormError('');
    setReason(ar ? 'تحديث بيانات قالب الواجهة العامة للجامعة' : 'Update public university template section');
    if (editingId === 'pub-identity') {
      setIdDraft({
        nameAr: profile.nameAr ?? '',
        displayName: asStr(university.displayName),
        institutionType: asStr(university.institutionType),
        institutionalOwnership: asStr(university.institutionalOwnership),
        foundedYear: university.foundedYear != null ? String(university.foundedYear) : '',
        officialWebsite: asStr(university.officialWebsite),
        description: asStr(university.description),
      });
    } else if (editingId === 'pub-programs') {
      setProgDraft({
        degrees: (profile.studyPrograms?.degrees ?? []).join('\n'),
        faculties: (profile.studyPrograms?.faculties ?? []).join('\n'),
        topKeyMajors: (profile.studyPrograms?.topKeyMajors ?? []).join('\n'),
        teachingLanguages: (profile.studyPrograms?.teachingLanguages ?? []).join('\n'),
        studyModes: (profile.studyPrograms?.studyModes ?? []).join('\n'),
        undergradDirectoryUrl: profile.studyPrograms?.undergradDirectoryUrl ?? '',
        postgradDirectoryUrl: profile.studyPrograms?.postgradDirectoryUrl ?? '',
      });
    } else if (editingId === 'pub-admissions') {
      const acc = profile.internationalAdmissions?.acceptsInternationalStudents;
      setAdmDraft({
        accepts: acc === true ? 'true' : acc === false ? 'false' : '',
        acceptsDescription: profile.internationalAdmissions?.acceptsDescription ?? '',
        undergradAdmissionUrl: profile.internationalAdmissions?.undergradAdmissionUrl ?? '',
        postgradAdmissionUrl: profile.internationalAdmissions?.postgradAdmissionUrl ?? '',
        internationalStudentsUrl: profile.internationalAdmissions?.internationalStudentsUrl ?? '',
        applicationPortalUrl: profile.internationalAdmissions?.applicationPortalUrl ?? '',
      });
    } else if (editingId === 'pub-tuition') {
      setTuitionDraft({
        currency: profile.tuitionFees?.currency ?? '',
        annualAverageTuition: profile.tuitionFees?.annualAverageTuition ?? '',
        generalDescription: profile.tuitionFees?.generalDescription ?? '',
        undergradTuition: profile.tuitionFees?.undergradTuition ?? '',
        undergradNote: profile.tuitionFees?.undergradNote ?? '',
        medicineTuition: profile.tuitionFees?.medicineTuition ?? '',
        medicineNote: profile.tuitionFees?.medicineNote ?? '',
        engineeringTuition: profile.tuitionFees?.engineeringTuition ?? '',
        engineeringNote: profile.tuitionFees?.engineeringNote ?? '',
        postgradTuition: profile.tuitionFees?.postgradTuition ?? '',
        postgradNote: profile.tuitionFees?.postgradNote ?? '',
        officialTuitionUrl: profile.tuitionFees?.officialTuitionUrl ?? '',
      });
    } else if (editingId === 'pub-scholarships') {
      setSchDraft((profile.scholarships ?? []).map((item) => ({ ...item })));
    } else if (editingId === 'pub-language') {
      const req = profile.languageRequirements?.required;
      setLangDraft({
        required: req === true ? 'true' : req === false ? 'false' : '',
        languages: (profile.languageRequirements?.languages ?? []).join('\n'),
        acceptedTests: (profile.languageRequirements?.acceptedTests ?? []).join('\n'),
        officialUrl: profile.languageRequirements?.officialUrl ?? '',
      });
    } else if (editingId === 'pub-documents') {
      setDocDraft({
        generalDocuments: (profile.documentRequirements?.generalDocuments ?? []).join('\n'),
        graduateAdditionalDocuments: (profile.documentRequirements?.graduateAdditionalDocuments ?? []).join('\n'),
        officialUrl: profile.documentRequirements?.officialUrl ?? '',
      });
    } else if (editingId === 'pub-housing') {
      const av = profile.housing?.available;
      const intl = profile.housing?.internationalStudentsEligible;
      setHousingDraft({
        available: av === true ? 'true' : av === false ? 'false' : '',
        internationalStudentsEligible: intl === true ? 'true' : intl === false ? 'false' : '',
        typicalCost: profile.housing?.typicalCost ?? '',
        currency: profile.housing?.currency ?? '',
        officialUrl: profile.housing?.officialUrl ?? '',
      });
    } else if (editingId === 'pub-living') {
      setLivingDraft({
        monthlyEstimate: profile.livingCosts?.monthlyEstimate ?? '',
        currency: profile.livingCosts?.currency ?? '',
        variationNote: profile.livingCosts?.variationNote ?? '',
        officialUrl: profile.livingCosts?.officialUrl ?? '',
      });
    } else if (editingId === 'pub-contacts') {
      setContactDraft({
        phone: profile.officialContacts?.phone ?? '',
        email: profile.officialContacts?.email ?? '',
        officialWebsite: profile.officialContacts?.officialWebsite ?? '',
        socialLabel: profile.officialContacts?.mainSocial?.label ?? '',
        socialUrl: profile.officialContacts?.mainSocial?.url ?? '',
        govLabel: profile.officialContacts?.governmentRegister?.label ?? '',
        govUrl: profile.officialContacts?.governmentRegister?.url ?? '',
        usefulLinks: (profile.officialContacts?.usefulLinks ?? []).map((item) => ({ ...item })),
      });
    }
  }, [editingId, profile, university, ar]);

  const markDirty = () => onDirty(true);

  const savePublicPatch = async (
    profilePatch: Partial<UniversityPublicProfileDto>,
    canonicalPatch: Record<string, unknown> = {},
  ) => {
    setFormError('');
    try {
      if (!reason.trim()) {
        throw new Error(ar ? 'اكتب سبب التعديل قبل الحفظ.' : 'Enter a save reason.');
      }
      const existingMeta = asObj(university.metadata);
      const existingProfile = asObj(existingMeta.publicProfile);
      const nextProfile = { ...existingProfile, ...profilePatch };
      await commit(
        '',
        'PATCH',
        {
          ...canonicalPatch,
          metadata: {
            ...existingMeta,
            publicProfile: nextProfile,
          },
        },
        reason.trim(),
      );
      onDirty(false);
    } catch (e) {
      setFormError(e instanceof Error ? e.message : String(e));
    }
  };

  const renderEditFooter = (onSave: () => Promise<void>) => (
    <div className="university-mn-proof-box">
      <label className="university-wide">
        {ar ? 'سبب حفظ هذا القسم (يُسجل في سجل التدقيق)' : 'Reason for saving (audit log)'}
        <input
          value={reason}
          onChange={(e) => {
            setReason(e.target.value);
            markDirty();
          }}
          maxLength={2000}
        />
      </label>
      {formError && <p role="alert">{formError}</p>}
      <div className="university-actions">
        <button type="button" className="university-mn-save-btn" disabled={busy} onClick={() => void onSave()}>
          <Save size={16} />
          {ar ? 'حفظ هذا القسم' : 'Save this section'}
        </button>
        <button type="button" disabled={busy} onClick={cancel}>
          <X size={16} />
          {ar ? 'إلغاء' : 'Cancel'}
        </button>
      </div>
    </div>
  );

  const filledTotal = Object.values(filledMap).filter(Boolean).length;

  return (
    <div className="university-ox-workspace">
      <div className="university-ox-intro">
        <div className="university-ox-intro-head">
          <div>
            <h2>
              <Sparkles size={17} aria-hidden="true" />
              {ar ? 'قالب بطاقة الجامعة في الواجهة العامة (نموذج أكسفورد الرسمي)' : 'Official Public University Card Template'}
            </h2>
            <p>
              {ar
                ? `تم تعبئة ${filledTotal} من أصل 11 قسماً. كل قسم تعبّئه هنا يظهر مباشرة للطلاب بنفس تصميم الواجهة العامة، وأي قسم تتركه فارغاً يُخفى تلقائياً (مثالي للجامعات الصغيرة والضعيفة).`
                : `${filledTotal} of 11 sections filled. Filled sections appear on the public page; empty sections hide automatically.`}
            </p>
          </div>
          <span className="university-ox-score-pill">
            {filledTotal} / 11
          </span>
        </div>
        <div className="university-ox-quick-nav" aria-label={ar ? 'انتقال سريع لأقسام البطاقة' : 'Quick section jump'}>
          {navItems.map((item) => (
            <button
              type="button"
              key={item.id}
              className={`university-ox-jump-pill ${filledMap[item.id] ? 'is-filled' : ''}`}
              onClick={() => document.getElementById(item.id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            >
              <span className="university-ox-jump-num">{item.num}</span>
              <span>{ar ? item.ar : item.en}</span>
              {filledMap[item.id] && <CheckCircle2 size={13} aria-hidden="true" />}
            </button>
          ))}
        </div>
      </div>

      {/* 1. الهوية والنبذة */}
      <SectionCard
        id="pub-identity"
        number={1}
        title={ar ? 'الهوية والنبذة التعريفية عن الجامعة' : 'University Identity & Overview'}
        icon={School}
        filled={filledMap['pub-identity']}
        editing={editingId === 'pub-identity'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-identity')}
      >
        {editingId === 'pub-identity' ? (
          <div className="university-card-edit">
            <div className="university-values">
              <label>
                {ar ? 'اسم الجامعة بالعربية' : 'Arabic university name'}
                <input
                  value={idDraft.nameAr}
                  placeholder={ar ? 'مثال: جامعة أكسفورد' : 'Arabic name'}
                  onChange={(e) => {
                    setIdDraft((d) => ({ ...d, nameAr: e.target.value }));
                    markDirty();
                  }}
                />
              </label>
              <label>
                {ar ? 'اسم الجامعة بالإنجليزية (الرسمي)' : 'Official English name'}
                <input
                  dir="ltr"
                  value={idDraft.displayName}
                  placeholder="University of Oxford"
                  onChange={(e) => {
                    setIdDraft((d) => ({ ...d, displayName: e.target.value }));
                    markDirty();
                  }}
                />
              </label>
              <label>
                {ar ? 'نوع المؤسسة' : 'Institution type'}
                <input
                  value={idDraft.institutionType}
                  placeholder={ar ? 'جامعة / معهد / كلية' : 'UNIVERSITY'}
                  onChange={(e) => {
                    setIdDraft((d) => ({ ...d, institutionType: e.target.value }));
                    markDirty();
                  }}
                />
              </label>
              <label>
                {ar ? 'ملكية الجامعة' : 'Ownership'}
                <input
                  value={idDraft.institutionalOwnership}
                  placeholder={ar ? 'حكومية / خاصة / غير ربحية' : 'PUBLIC / PRIVATE'}
                  onChange={(e) => {
                    setIdDraft((d) => ({ ...d, institutionalOwnership: e.target.value }));
                    markDirty();
                  }}
                />
              </label>
              <label>
                {ar ? 'سنة التأسيس' : 'Founded year'}
                <input
                  type="number"
                  value={idDraft.foundedYear}
                  placeholder="1096"
                  onChange={(e) => {
                    setIdDraft((d) => ({ ...d, foundedYear: e.target.value }));
                    markDirty();
                  }}
                />
              </label>
              <label>
                {ar ? 'الموقع الإلكتروني الرسمي' : 'Official website'}
                <input
                  dir="ltr"
                  type="url"
                  value={idDraft.officialWebsite}
                  placeholder="https://www.ox.ac.uk/"
                  onChange={(e) => {
                    setIdDraft((d) => ({ ...d, officialWebsite: e.target.value }));
                    markDirty();
                  }}
                />
              </label>
              <label className="university-wide">
                {ar ? 'نبذة عن الجامعة (تظهر في مقدمة الصفحة للطلاب)' : 'University overview'}
                <textarea
                  rows={5}
                  value={idDraft.description}
                  placeholder={ar ? 'اكتب نبذة تعريفية واضحة عن الجامعة ومميزاتها الأكاديمية والبحثية...' : 'Write a clear overview...'}
                  onChange={(e) => {
                    setIdDraft((d) => ({ ...d, description: e.target.value }));
                    markDirty();
                  }}
                />
              </label>
            </div>
            {renderEditFooter(async () => {
              const yearNum = idDraft.foundedYear.trim() ? Number(idDraft.foundedYear.trim()) : null;
              if (yearNum !== null && (!Number.isInteger(yearNum) || yearNum < 1000 || yearNum > new Date().getFullYear())) {
                throw new Error(ar ? 'أدخل سنة تأسيس صحيحة (مثلاً 1096 أو 1957).' : 'Enter a valid founded year.');
              }
              await savePublicPatch(
                { nameAr: idDraft.nameAr.trim() || undefined, nameEn: idDraft.displayName.trim() || undefined },
                {
                  displayName: idDraft.displayName.trim() || university.displayName,
                  institutionType: idDraft.institutionType.trim() || undefined,
                  institutionalOwnership: idDraft.institutionalOwnership.trim() || null,
                  foundedYear: yearNum,
                  officialWebsite: idDraft.officialWebsite.trim(),
                  description: idDraft.description.trim(),
                },
              );
            })}
          </div>
        ) : (
          <dl className="university-values university-mn-grid">
            <div className="university-mn-field-tile">
              <dt>{ar ? 'الاسم بالعربية' : 'Arabic name'}</dt>
              <dd>{profile.nameAr || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'الاسم بالإنجليزية' : 'English name'}</dt>
              <dd dir="ltr" className="university-ox-ltr">{university.displayName}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'الدولة والمدينة' : 'Country & City'}</dt>
              <dd>
                {asStr(university.country) || emptyText}
                {asStr(university.city) ? ` · ${asStr(university.city)}` : ''}
              </dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'النوع والملكية وسنة التأسيس' : 'Type, Ownership & Founded'}</dt>
              <dd>
                {[asStr(university.institutionType), asStr(university.institutionalOwnership), university.foundedYear ? String(university.foundedYear) : '']
                  .filter(Boolean)
                  .join(' · ') || <span className="university-mn-empty-val">{emptyText}</span>}
              </dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'الموقع الإلكتروني الرسمي' : 'Official website'}</dt>
              <dd><Value value={university.officialWebsite} ar={ar} /></dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'نبذة عن الجامعة' : 'Overview'}</dt>
              <dd>{asStr(university.description) || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
          </dl>
        )}
      </SectionCard>

      {/* 2. التصنيفات العالمية */}
      <section
        id="pub-rankings"
        className={`university-card university-mn-card university-ox-card ${filledMap['pub-rankings'] ? 'university-ox-filled' : 'university-ox-empty'}`}
      >
        <UniversityNormalizedCard
          kind="rankings"
          title={ar ? '2. التصنيفات العالمية (QS / THE / ARWU)' : '2. World Rankings (QS / THE / ARWU)'}
          university={university}
          ar={ar}
          embedded
          editing={editingId === 'pub-rankings'}
          busy={busy}
          disabled={disabled}
          onEdit={() => requestEdit('pub-rankings')}
          onCancel={cancel}
          onDirty={onDirty}
          commit={commit}
          confirm={confirm}
        />
      </section>

      {/* 3. التخصصات والكليات والبرامج */}
      <SectionCard
        id="pub-programs"
        number={3}
        title={ar ? 'التخصصات والكليات والبرامج الدراسية' : 'Majors, Faculties & Study Programs'}
        icon={GraduationCap}
        filled={filledMap['pub-programs']}
        editing={editingId === 'pub-programs'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-programs')}
      >
        {editingId === 'pub-programs' ? (
          <div className="university-card-edit">
            <div className="university-values">
              <label>
                {ar ? 'الدرجات المتاحة (سطر لكل درجة)' : 'Available degrees (one per line)'}
                <textarea rows={4} value={progDraft.degrees} placeholder={ar ? 'البكالوريوس\nالماجستير\nالدكتوراه' : 'Bachelor\nMaster'} onChange={(e) => { setProgDraft((d) => ({ ...d, degrees: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'لغات التدريس (سطر لكل لغة)' : 'Teaching languages (one per line)'}
                <textarea rows={4} value={progDraft.teachingLanguages} placeholder={ar ? 'الإنجليزية\nالعربية' : 'English'} onChange={(e) => { setProgDraft((d) => ({ ...d, teachingLanguages: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'الكليات والأقسام الرئيسية (سطر لكل كلية)' : 'Main faculties (one per line)'}
                <textarea rows={5} value={progDraft.faculties} placeholder={ar ? 'الطب والعلوم الطبية\nالهندسة والعلوم\nالقانون' : 'Medicine\nEngineering'} onChange={(e) => { setProgDraft((d) => ({ ...d, faculties: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'أبرز التخصصات بالجامعة (سطر لكل تخصص)' : 'Top key majors (one per line)'}
                <textarea rows={5} value={progDraft.topKeyMajors} placeholder={ar ? 'الطب البشري\nعلوم الحاسب\nالهندسة المدنية' : 'Medicine\nComputer Science'} onChange={(e) => { setProgDraft((d) => ({ ...d, topKeyMajors: e.target.value })); markDirty(); }} />
              </label>
              <label className="university-wide">
                {ar ? 'أنماط الدراسة (سطر لكل نمط)' : 'Study modes (one per line)'}
                <textarea rows={2} value={progDraft.studyModes} placeholder={ar ? 'حضوري\nدوام كامل\nعن بُعد' : 'On-campus\nFull-time'} onChange={(e) => { setProgDraft((d) => ({ ...d, studyModes: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رابط دليل برامج البكالوريوس' : 'Undergraduate catalog URL'}
                <input dir="ltr" type="url" value={progDraft.undergradDirectoryUrl} onChange={(e) => { setProgDraft((d) => ({ ...d, undergradDirectoryUrl: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رابط دليل برامج الدراسات العليا' : 'Postgraduate catalog URL'}
                <input dir="ltr" type="url" value={progDraft.postgradDirectoryUrl} onChange={(e) => { setProgDraft((d) => ({ ...d, postgradDirectoryUrl: e.target.value })); markDirty(); }} />
              </label>
            </div>
            {renderEditFooter(async () => {
              const langs = textToLines(progDraft.teachingLanguages);
              await savePublicPatch(
                {
                  studyPrograms: {
                    degrees: textToLines(progDraft.degrees),
                    faculties: textToLines(progDraft.faculties),
                    topKeyMajors: textToLines(progDraft.topKeyMajors),
                    teachingLanguages: langs,
                    studyModes: textToLines(progDraft.studyModes),
                    undergradDirectoryUrl: progDraft.undergradDirectoryUrl.trim() || undefined,
                    postgradDirectoryUrl: progDraft.postgradDirectoryUrl.trim() || undefined,
                  },
                },
                { languagesOfInstruction: langs },
              );
            })}
          </div>
        ) : (
          <dl className="university-values university-mn-grid">
            <div className="university-mn-field-tile">
              <dt>{ar ? 'الدرجات المتاحة' : 'Available degrees'}</dt>
              <dd><ChipList items={profile.studyPrograms?.degrees} emptyLabel={emptyText} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'لغات وأنماط الدراسة' : 'Languages & study modes'}</dt>
              <dd>
                <ChipList
                  items={[...(profile.studyPrograms?.teachingLanguages ?? []), ...(profile.studyPrograms?.studyModes ?? [])]}
                  emptyLabel={emptyText}
                />
              </dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'الكليات الرئيسية' : 'Main faculties'}</dt>
              <dd><ChipList items={profile.studyPrograms?.faculties} emptyLabel={emptyText} /></dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'أبرز التخصصات الأكاديمية' : 'Top key majors'}</dt>
              <dd><ChipList items={profile.studyPrograms?.topKeyMajors} emptyLabel={emptyText} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'دليل برامج البكالوريوس' : 'Undergraduate catalog'}</dt>
              <dd><Value value={profile.studyPrograms?.undergradDirectoryUrl} ar={ar} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'دليل برامج الدراسات العليا' : 'Postgraduate catalog'}</dt>
              <dd><Value value={profile.studyPrograms?.postgradDirectoryUrl} ar={ar} /></dd>
            </div>
          </dl>
        )}
      </SectionCard>

      {/* 4. القبول الدولي */}
      <SectionCard
        id="pub-admissions"
        number={4}
        title={ar ? 'قبول الطلاب الدوليين وبوابات التقديم' : 'International Admissions & Portals'}
        icon={Globe}
        filled={filledMap['pub-admissions']}
        editing={editingId === 'pub-admissions'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-admissions')}
      >
        {editingId === 'pub-admissions' ? (
          <div className="university-card-edit">
            <div className="university-values">
              <label>
                {ar ? 'هل تقبل الجامعة الطلاب الدوليين؟' : 'Accepts international students?'}
                <select value={admDraft.accepts} onChange={(e) => { setAdmDraft((d) => ({ ...d, accepts: e.target.value })); markDirty(); }}>
                  <option value="">{ar ? 'غير محدد' : 'Not specified'}</option>
                  <option value="true">{ar ? 'نعم' : 'Yes'}</option>
                  <option value="false">{ar ? 'لا' : 'No'}</option>
                </select>
              </label>
              <label className="university-wide">
                {ar ? 'وصف القبول الدولي للطلاب' : 'International admission overview'}
                <textarea rows={3} value={admDraft.acceptsDescription} onChange={(e) => { setAdmDraft((d) => ({ ...d, acceptsDescription: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رابط قبول البكالوريوس' : 'Undergraduate admission URL'}
                <input dir="ltr" type="url" value={admDraft.undergradAdmissionUrl} onChange={(e) => { setAdmDraft((d) => ({ ...d, undergradAdmissionUrl: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رابط قبول الدراسات العليا' : 'Postgraduate admission URL'}
                <input dir="ltr" type="url" value={admDraft.postgradAdmissionUrl} onChange={(e) => { setAdmDraft((d) => ({ ...d, postgradAdmissionUrl: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رابط مكتب / دليل الطلاب الدوليين' : 'International students URL'}
                <input dir="ltr" type="url" value={admDraft.internationalStudentsUrl} onChange={(e) => { setAdmDraft((d) => ({ ...d, internationalStudentsUrl: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رابط بوابة التقديم الإلكترونية الرئيسية' : 'Application portal URL'}
                <input dir="ltr" type="url" value={admDraft.applicationPortalUrl} onChange={(e) => { setAdmDraft((d) => ({ ...d, applicationPortalUrl: e.target.value })); markDirty(); }} />
              </label>
            </div>
            {renderEditFooter(async () => {
              const acceptsBool = admDraft.accepts === '' ? null : admDraft.accepts === 'true';
              const nextAdmissions = {
                acceptsInternationalStudents: acceptsBool,
                acceptsDescription: admDraft.acceptsDescription.trim() || undefined,
                undergradAdmissionUrl: admDraft.undergradAdmissionUrl.trim() || undefined,
                postgradAdmissionUrl: admDraft.postgradAdmissionUrl.trim() || undefined,
                internationalStudentsUrl: admDraft.internationalStudentsUrl.trim() || undefined,
                applicationPortalUrl: admDraft.applicationPortalUrl.trim() || undefined,
              };
              await savePublicPatch(
                { internationalAdmissions: nextAdmissions },
                { internationalAdmissions: nextAdmissions },
              );
            })}
          </div>
        ) : (
          <dl className="university-values university-mn-grid">
            <div className="university-mn-field-tile">
              <dt>{ar ? 'قبول الطلاب الدوليين' : 'Accepts international students'}</dt>
              <dd><BoolPill value={profile.internationalAdmissions?.acceptsInternationalStudents} ar={ar} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'بوابة التقديم الرئيسية' : 'Application portal'}</dt>
              <dd><Value value={profile.internationalAdmissions?.applicationPortalUrl} ar={ar} /></dd>
            </div>
            {profile.internationalAdmissions?.acceptsDescription && (
              <div className="university-mn-field-tile university-wide">
                <dt>{ar ? 'تفاصيل القبول الدولي' : 'Admission notes'}</dt>
                <dd>{profile.internationalAdmissions.acceptsDescription}</dd>
              </div>
            )}
            <div className="university-mn-field-tile">
              <dt>{ar ? 'قبول البكالوريوس' : 'Undergraduate admission'}</dt>
              <dd><Value value={profile.internationalAdmissions?.undergradAdmissionUrl} ar={ar} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'قبول الدراسات العليا' : 'Postgraduate admission'}</dt>
              <dd><Value value={profile.internationalAdmissions?.postgradAdmissionUrl} ar={ar} /></dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'دليل ومكتب الطلاب الدوليين' : 'International student office'}</dt>
              <dd><Value value={profile.internationalAdmissions?.internationalStudentsUrl} ar={ar} /></dd>
            </div>
          </dl>
        )}
      </SectionCard>

      {/* 5. الرسوم الدراسية */}
      <SectionCard
        id="pub-tuition"
        number={5}
        title={ar ? 'الرسوم الدراسية وتكاليف الدراسة' : 'Tuition & Study Costs'}
        icon={Coins}
        filled={filledMap['pub-tuition']}
        editing={editingId === 'pub-tuition'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-tuition')}
      >
        {editingId === 'pub-tuition' ? (
          <div className="university-card-edit">
            <div className="university-values">
              <label>
                {ar ? 'متوسط الرسوم السنوية' : 'Annual average tuition'}
                <input value={tuitionDraft.annualAverageTuition} placeholder={ar ? 'مثال: 33,050 - 48,620 £ / سنوياً' : 'e.g. $20,000 / year'} onChange={(e) => { setTuitionDraft((d) => ({ ...d, annualAverageTuition: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'العملة' : 'Currency'}
                <input value={tuitionDraft.currency} placeholder={ar ? 'دولار أمريكي ($) / جنيه إسترليني (£)' : 'USD / GBP'} onChange={(e) => { setTuitionDraft((d) => ({ ...d, currency: e.target.value })); markDirty(); }} />
              </label>
              <label className="university-wide">
                {ar ? 'ملاحظة عامة عن الرسوم' : 'General tuition note'}
                <textarea rows={2} value={tuitionDraft.generalDescription} onChange={(e) => { setTuitionDraft((d) => ({ ...d, generalDescription: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رسوم البكالوريوس' : 'Undergraduate tuition'}
                <input value={tuitionDraft.undergradTuition} onChange={(e) => { setTuitionDraft((d) => ({ ...d, undergradTuition: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'ملاحظة البكالوريوس' : 'Undergraduate note'}
                <input value={tuitionDraft.undergradNote} onChange={(e) => { setTuitionDraft((d) => ({ ...d, undergradNote: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رسوم الطب البشري (إن وجدت)' : 'Medicine tuition'}
                <input value={tuitionDraft.medicineTuition} onChange={(e) => { setTuitionDraft((d) => ({ ...d, medicineTuition: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'ملاحظة الطب' : 'Medicine note'}
                <input value={tuitionDraft.medicineNote} onChange={(e) => { setTuitionDraft((d) => ({ ...d, medicineNote: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رسوم الهندسة (إن وجدت)' : 'Engineering tuition'}
                <input value={tuitionDraft.engineeringTuition} onChange={(e) => { setTuitionDraft((d) => ({ ...d, engineeringTuition: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'ملاحظة الهندسة' : 'Engineering note'}
                <input value={tuitionDraft.engineeringNote} onChange={(e) => { setTuitionDraft((d) => ({ ...d, engineeringNote: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رسوم الدراسات العليا' : 'Postgraduate tuition'}
                <input value={tuitionDraft.postgradTuition} onChange={(e) => { setTuitionDraft((d) => ({ ...d, postgradTuition: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'ملاحظة الدراسات العليا' : 'Postgraduate note'}
                <input value={tuitionDraft.postgradNote} onChange={(e) => { setTuitionDraft((d) => ({ ...d, postgradNote: e.target.value })); markDirty(); }} />
              </label>
              <label className="university-wide">
                {ar ? 'الرابط الرسمي لصفحة الرسوم' : 'Official tuition URL'}
                <input dir="ltr" type="url" value={tuitionDraft.officialTuitionUrl} onChange={(e) => { setTuitionDraft((d) => ({ ...d, officialTuitionUrl: e.target.value })); markDirty(); }} />
              </label>
            </div>
            {renderEditFooter(async () => {
              await savePublicPatch({
                tuitionFees: {
                  currency: tuitionDraft.currency.trim() || undefined,
                  annualAverageTuition: tuitionDraft.annualAverageTuition.trim() || undefined,
                  generalDescription: tuitionDraft.generalDescription.trim() || undefined,
                  undergradTuition: tuitionDraft.undergradTuition.trim() || undefined,
                  undergradNote: tuitionDraft.undergradNote.trim() || undefined,
                  medicineTuition: tuitionDraft.medicineTuition.trim() || undefined,
                  medicineNote: tuitionDraft.medicineNote.trim() || undefined,
                  engineeringTuition: tuitionDraft.engineeringTuition.trim() || undefined,
                  engineeringNote: tuitionDraft.engineeringNote.trim() || undefined,
                  postgradTuition: tuitionDraft.postgradTuition.trim() || undefined,
                  postgradNote: tuitionDraft.postgradNote.trim() || undefined,
                  officialTuitionUrl: tuitionDraft.officialTuitionUrl.trim() || undefined,
                },
              });
            })}
          </div>
        ) : (
          <dl className="university-values university-mn-grid">
            <div className="university-mn-field-tile">
              <dt>{ar ? 'متوسط الرسوم السنوية' : 'Annual average tuition'}</dt>
              <dd>{profile.tuitionFees?.annualAverageTuition || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'العملة' : 'Currency'}</dt>
              <dd>{profile.tuitionFees?.currency || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'رسوم البكالوريوس' : 'Undergraduate'}</dt>
              <dd>{profile.tuitionFees?.undergradTuition || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'رسوم الدراسات العليا' : 'Postgraduate'}</dt>
              <dd>{profile.tuitionFees?.postgradTuition || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'رسوم الطب' : 'Medicine'}</dt>
              <dd>{profile.tuitionFees?.medicineTuition || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'رسوم الهندسة' : 'Engineering'}</dt>
              <dd>{profile.tuitionFees?.engineeringTuition || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'الرابط الرسمي للرسوم' : 'Official tuition URL'}</dt>
              <dd><Value value={profile.tuitionFees?.officialTuitionUrl} ar={ar} /></dd>
            </div>
          </dl>
        )}
      </SectionCard>

      {/* 6. المنح المتاحة */}
      <SectionCard
        id="pub-scholarships"
        number={6}
        title={ar ? 'المنح الدراسية المتاحة في الجامعة' : 'Available University Scholarships'}
        icon={Award}
        filled={filledMap['pub-scholarships']}
        editing={editingId === 'pub-scholarships'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-scholarships')}
      >
        {editingId === 'pub-scholarships' ? (
          <div className="university-card-edit">
            <div className="university-ox-repeat-list">
              {schDraft.map((item, idx) => (
                <div className="university-mn-row-card" key={item.id ?? idx}>
                  <div className="university-values">
                    <label>
                      {ar ? 'اسم المنحة بالعربية' : 'Scholarship Arabic name'}
                      <input value={item.name} onChange={(e) => { setSchDraft((list) => list.map((r, i) => (i === idx ? { ...r, name: e.target.value } : r))); markDirty(); }} />
                    </label>
                    <label>
                      {ar ? 'اسم المنحة بالإنجليزية' : 'English name'}
                      <input dir="ltr" value={item.nameEn ?? ''} onChange={(e) => { setSchDraft((list) => list.map((r, i) => (i === idx ? { ...r, nameEn: e.target.value } : r))); markDirty(); }} />
                    </label>
                    <label>
                      {ar ? 'نوع التمويل' : 'Funding type'}
                      <input value={item.type ?? ''} placeholder={ar ? 'تمويل كامل / جزئي' : 'Full / Partial'} onChange={(e) => { setSchDraft((list) => list.map((r, i) => (i === idx ? { ...r, type: e.target.value } : r))); markDirty(); }} />
                    </label>
                    <label>
                      {ar ? 'الفئة المستهدفة' : 'Target audience'}
                      <input value={item.audience ?? ''} placeholder={ar ? 'طلاب الدراسات العليا الدوليون' : 'International graduate students'} onChange={(e) => { setSchDraft((list) => list.map((r, i) => (i === idx ? { ...r, audience: e.target.value } : r))); markDirty(); }} />
                    </label>
                    <label className="university-wide">
                      {ar ? 'الرابط الرسمي للمنحة' : 'Official scholarship URL'}
                      <input dir="ltr" type="url" value={item.officialUrl ?? ''} onChange={(e) => { setSchDraft((list) => list.map((r, i) => (i === idx ? { ...r, officialUrl: e.target.value } : r))); markDirty(); }} />
                    </label>
                  </div>
                  <button
                    type="button"
                    className="university-mn-danger-btn"
                    onClick={() => {
                      setSchDraft((list) => list.filter((_, i) => i !== idx));
                      markDirty();
                    }}
                  >
                    <Trash2 size={15} />
                    {ar ? 'إزالة المنحة' : 'Remove scholarship'}
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="university-mn-add-btn"
              onClick={() => {
                setSchDraft((list) => [...list, { id: `sch-${Date.now()}`, name: '', nameEn: '', type: '', audience: '', officialUrl: '' }]);
                markDirty();
              }}
            >
              <Plus size={16} />
              {ar ? 'إضافة منحة جديدة' : 'Add scholarship'}
            </button>
            {renderEditFooter(async () => {
              const cleaned = schDraft
                .filter((item) => item.name.trim())
                .map((item) => ({
                  id: item.id || `sch-${Date.now()}`,
                  name: item.name.trim(),
                  nameEn: item.nameEn?.trim() || undefined,
                  type: item.type?.trim() || undefined,
                  audience: item.audience?.trim() || undefined,
                  officialUrl: item.officialUrl?.trim() || undefined,
                }));
              await savePublicPatch({ scholarships: cleaned });
            })}
          </div>
        ) : profile.scholarships?.length ? (
          <div className="university-ox-sch-grid">
            {profile.scholarships.map((item, idx) => (
              <article className="university-ox-sch-card" key={item.id ?? idx}>
                <div className="university-ox-sch-top">
                  <strong>{item.name}</strong>
                  {item.type && <span className="university-ox-badge-gold">{item.type}</span>}
                </div>
                {item.nameEn && <small dir="ltr">{item.nameEn}</small>}
                {item.audience && <p>{item.audience}</p>}
                {item.officialUrl && universityUrl(item.officialUrl) && (
                  <a className="university-mn-link" href={universityUrl(item.officialUrl)!} target="_blank" rel="noopener noreferrer">
                    <ExternalLink size={13} aria-hidden="true" />
                    <span>{ar ? 'الرابط الرسمي للمنحة' : 'Official scholarship link'}</span>
                  </a>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="university-mn-empty-box">
            {ar ? 'لا توجد منح مضافة لهذه الجامعة بعد — سيُخفى هذا القسم في الواجهة العامة حتى تضيف منحاً.' : 'No scholarships added yet.'}
          </p>
        )}
      </SectionCard>

      {/* 7. متطلبات اللغة */}
      <SectionCard
        id="pub-language"
        number={7}
        title={ar ? 'متطلبات اللغة والاختبارات المقبولة' : 'Language Requirements & Accepted Tests'}
        icon={Languages}
        filled={filledMap['pub-language']}
        editing={editingId === 'pub-language'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-language')}
      >
        {editingId === 'pub-language' ? (
          <div className="university-card-edit">
            <div className="university-values">
              <label>
                {ar ? 'هل توجد متطلبات لغة؟' : 'Language requirements?'}
                <select value={langDraft.required} onChange={(e) => { setLangDraft((d) => ({ ...d, required: e.target.value })); markDirty(); }}>
                  <option value="">{ar ? 'غير محدد' : 'Not specified'}</option>
                  <option value="true">{ar ? 'نعم' : 'Yes'}</option>
                  <option value="false">{ar ? 'لا' : 'No'}</option>
                </select>
              </label>
              <label>
                {ar ? 'الرابط الرسمي لمتطلبات اللغة' : 'Official language requirements URL'}
                <input dir="ltr" type="url" value={langDraft.officialUrl} onChange={(e) => { setLangDraft((d) => ({ ...d, officialUrl: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'اللغات المطلوبة (سطر لكل لغة)' : 'Required languages (one per line)'}
                <textarea rows={3} value={langDraft.languages} placeholder={ar ? 'اللغة الإنجليزية' : 'English'} onChange={(e) => { setLangDraft((d) => ({ ...d, languages: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'الاختبارات المقبولة (سطر لكل اختبار)' : 'Accepted tests (one per line)'}
                <textarea rows={4} value={langDraft.acceptedTests} placeholder={'IELTS Academic\nTOEFL iBT'} onChange={(e) => { setLangDraft((d) => ({ ...d, acceptedTests: e.target.value })); markDirty(); }} />
              </label>
            </div>
            {renderEditFooter(async () => {
              await savePublicPatch({
                languageRequirements: {
                  required: langDraft.required === '' ? null : langDraft.required === 'true',
                  languages: textToLines(langDraft.languages),
                  acceptedTests: textToLines(langDraft.acceptedTests),
                  officialUrl: langDraft.officialUrl.trim() || undefined,
                },
              });
            })}
          </div>
        ) : (
          <dl className="university-values university-mn-grid">
            <div className="university-mn-field-tile">
              <dt>{ar ? 'وجود متطلبات لغة' : 'Language required'}</dt>
              <dd><BoolPill value={profile.languageRequirements?.required} ar={ar} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'اللغات المطلوبة' : 'Required languages'}</dt>
              <dd><ChipList items={profile.languageRequirements?.languages} emptyLabel={emptyText} /></dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'الاختبارات المقبولة' : 'Accepted exams'}</dt>
              <dd><ChipList items={profile.languageRequirements?.acceptedTests} emptyLabel={emptyText} /></dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'المصدر الرسمي لمتطلبات اللغة' : 'Official language URL'}</dt>
              <dd><Value value={profile.languageRequirements?.officialUrl} ar={ar} /></dd>
            </div>
          </dl>
        )}
      </SectionCard>

      {/* 8. الوثائق المطلوبة */}
      <SectionCard
        id="pub-documents"
        number={8}
        title={ar ? 'الوثائق المطلوبة للتقديم' : 'Required Documents'}
        icon={FileText}
        filled={filledMap['pub-documents']}
        editing={editingId === 'pub-documents'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-documents')}
      >
        {editingId === 'pub-documents' ? (
          <div className="university-card-edit">
            <div className="university-values">
              <label className="university-wide">
                {ar ? 'الوثائق العامة المطلوبة (سطر لكل وثيقة)' : 'General required documents (one per line)'}
                <textarea rows={4} value={docDraft.generalDocuments} onChange={(e) => { setDocDraft((d) => ({ ...d, generalDocuments: e.target.value })); markDirty(); }} />
              </label>
              <label className="university-wide">
                {ar ? 'متطلبات الدراسات العليا الإضافية (سطر لكل وثيقة)' : 'Additional graduate requirements (one per line)'}
                <textarea rows={4} value={docDraft.graduateAdditionalDocuments} onChange={(e) => { setDocDraft((d) => ({ ...d, graduateAdditionalDocuments: e.target.value })); markDirty(); }} />
              </label>
              <label className="university-wide">
                {ar ? 'الرابط الرسمي لصفحة الوثائق' : 'Official documents URL'}
                <input dir="ltr" type="url" value={docDraft.officialUrl} onChange={(e) => { setDocDraft((d) => ({ ...d, officialUrl: e.target.value })); markDirty(); }} />
              </label>
            </div>
            {renderEditFooter(async () => {
              const general = textToLines(docDraft.generalDocuments);
              const grad = textToLines(docDraft.graduateAdditionalDocuments);
              const url = docDraft.officialUrl.trim();
              await savePublicPatch(
                { documentRequirements: { generalDocuments: general, graduateAdditionalDocuments: grad, officialUrl: url || undefined } },
                { generalRequiredDocuments: general, additionalGraduateRequirements: grad, officialRequiredDocumentsUrl: url },
              );
            })}
          </div>
        ) : (
          <dl className="university-values university-mn-grid">
            <div className="university-mn-field-tile">
              <dt>{ar ? 'الوثائق العامة' : 'General documents'}</dt>
              <dd><ChipList items={profile.documentRequirements?.generalDocuments} emptyLabel={emptyText} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'متطلبات الدراسات العليا الإضافية' : 'Postgraduate requirements'}</dt>
              <dd><ChipList items={profile.documentRequirements?.graduateAdditionalDocuments} emptyLabel={emptyText} /></dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'الرابط الرسمي للوثائق' : 'Official documents URL'}</dt>
              <dd><Value value={profile.documentRequirements?.officialUrl} ar={ar} /></dd>
            </div>
          </dl>
        )}
      </SectionCard>

      {/* 9. السكن الجامعي */}
      <SectionCard
        id="pub-housing"
        number={9}
        title={ar ? 'السكن الجامعي' : 'University Accommodation'}
        icon={Home}
        filled={filledMap['pub-housing']}
        editing={editingId === 'pub-housing'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-housing')}
      >
        {editingId === 'pub-housing' ? (
          <div className="university-card-edit">
            <div className="university-values">
              <label>
                {ar ? 'هل السكن الجامعي متوفر؟' : 'Accommodation available?'}
                <select value={housingDraft.available} onChange={(e) => { setHousingDraft((d) => ({ ...d, available: e.target.value })); markDirty(); }}>
                  <option value="">{ar ? 'غير محدد' : 'Not specified'}</option>
                  <option value="true">{ar ? 'نعم' : 'Yes'}</option>
                  <option value="false">{ar ? 'لا' : 'No'}</option>
                </select>
              </label>
              <label>
                {ar ? 'هل هو متاح للطلاب الدوليين؟' : 'Available to international students?'}
                <select value={housingDraft.internationalStudentsEligible} onChange={(e) => { setHousingDraft((d) => ({ ...d, internationalStudentsEligible: e.target.value })); markDirty(); }}>
                  <option value="">{ar ? 'غير محدد' : 'Not specified'}</option>
                  <option value="true">{ar ? 'نعم' : 'Yes'}</option>
                  <option value="false">{ar ? 'لا' : 'No'}</option>
                </select>
              </label>
              <label>
                {ar ? 'التكلفة المعتادة للسكن' : 'Typical cost'}
                <input value={housingDraft.typicalCost} placeholder={ar ? 'مثال: 825 - 990 £ شهرياً' : 'e.g. $800 / month'} onChange={(e) => { setHousingDraft((d) => ({ ...d, typicalCost: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'العملة' : 'Currency'}
                <input value={housingDraft.currency} onChange={(e) => { setHousingDraft((d) => ({ ...d, currency: e.target.value })); markDirty(); }} />
              </label>
              <label className="university-wide">
                {ar ? 'الرابط الرسمي للسكن الجامعي' : 'Official housing URL'}
                <input dir="ltr" type="url" value={housingDraft.officialUrl} onChange={(e) => { setHousingDraft((d) => ({ ...d, officialUrl: e.target.value })); markDirty(); }} />
              </label>
            </div>
            {renderEditFooter(async () => {
              await savePublicPatch({
                housing: {
                  available: housingDraft.available === '' ? null : housingDraft.available === 'true',
                  internationalStudentsEligible:
                    housingDraft.internationalStudentsEligible === ''
                      ? null
                      : housingDraft.internationalStudentsEligible === 'true',
                  typicalCost: housingDraft.typicalCost.trim() || undefined,
                  currency: housingDraft.currency.trim() || undefined,
                  officialUrl: housingDraft.officialUrl.trim() || undefined,
                },
              });
            })}
          </div>
        ) : (
          <dl className="university-values university-mn-grid">
            <div className="university-mn-field-tile">
              <dt>{ar ? 'توفر السكن الجامعي' : 'Housing available'}</dt>
              <dd><BoolPill value={profile.housing?.available} ar={ar} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'متاح للطلاب الدوليين' : 'International eligible'}</dt>
              <dd><BoolPill value={profile.housing?.internationalStudentsEligible} ar={ar} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'التكلفة المعتادة' : 'Typical cost'}</dt>
              <dd>{profile.housing?.typicalCost || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'العملة' : 'Currency'}</dt>
              <dd>{profile.housing?.currency || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'الرابط الرسمي للسكن' : 'Official housing URL'}</dt>
              <dd><Value value={profile.housing?.officialUrl} ar={ar} /></dd>
            </div>
          </dl>
        )}
      </SectionCard>

      {/* 10. تكاليف المعيشة */}
      <SectionCard
        id="pub-living"
        number={10}
        title={ar ? 'تكاليف المعيشة الشهرية' : 'Monthly Living Costs'}
        icon={Wallet}
        filled={filledMap['pub-living']}
        editing={editingId === 'pub-living'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-living')}
      >
        {editingId === 'pub-living' ? (
          <div className="university-card-edit">
            <div className="university-values">
              <label>
                {ar ? 'متوسط التكلفة الشهرية' : 'Monthly estimate'}
                <input value={livingDraft.monthlyEstimate} placeholder={ar ? 'مثال: 1,405 - 2,105 £ شهرياً' : 'e.g. $1,200 / month'} onChange={(e) => { setLivingDraft((d) => ({ ...d, monthlyEstimate: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'العملة' : 'Currency'}
                <input value={livingDraft.currency} onChange={(e) => { setLivingDraft((d) => ({ ...d, currency: e.target.value })); markDirty(); }} />
              </label>
              <label className="university-wide">
                {ar ? 'ملاحظة تفاوت التكاليف' : 'Variation note'}
                <textarea rows={2} value={livingDraft.variationNote} onChange={(e) => { setLivingDraft((d) => ({ ...d, variationNote: e.target.value })); markDirty(); }} />
              </label>
              <label className="university-wide">
                {ar ? 'الرابط الرسمي لتكاليف المعيشة' : 'Official living costs URL'}
                <input dir="ltr" type="url" value={livingDraft.officialUrl} onChange={(e) => { setLivingDraft((d) => ({ ...d, officialUrl: e.target.value })); markDirty(); }} />
              </label>
            </div>
            {renderEditFooter(async () => {
              await savePublicPatch({
                livingCosts: {
                  monthlyEstimate: livingDraft.monthlyEstimate.trim() || undefined,
                  currency: livingDraft.currency.trim() || undefined,
                  variationNote: livingDraft.variationNote.trim() || undefined,
                  officialUrl: livingDraft.officialUrl.trim() || undefined,
                },
              });
            })}
          </div>
        ) : (
          <dl className="university-values university-mn-grid">
            <div className="university-mn-field-tile">
              <dt>{ar ? 'التقدير الشهري' : 'Monthly estimate'}</dt>
              <dd>{profile.livingCosts?.monthlyEstimate || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'العملة' : 'Currency'}</dt>
              <dd>{profile.livingCosts?.currency || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'ملاحظة تفاوت التكاليف' : 'Variation note'}</dt>
              <dd>{profile.livingCosts?.variationNote || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'الرابط الرسمي' : 'Official URL'}</dt>
              <dd><Value value={profile.livingCosts?.officialUrl} ar={ar} /></dd>
            </div>
          </dl>
        )}
      </SectionCard>

      {/* 11. التواصل والروابط الرسمية */}
      <SectionCard
        id="pub-contacts"
        number={11}
        title={ar ? 'قنوات التواصل والروابط الرسمية' : 'Official Contacts & Useful Links'}
        icon={Phone}
        filled={filledMap['pub-contacts']}
        editing={editingId === 'pub-contacts'}
        disabled={disabled}
        busy={busy}
        ar={ar}
        onEdit={() => requestEdit('pub-contacts')}
      >
        {editingId === 'pub-contacts' ? (
          <div className="university-card-edit">
            <div className="university-values">
              <label>
                {ar ? 'الهاتف الرسمي' : 'Official phone'}
                <input dir="ltr" value={contactDraft.phone} onChange={(e) => { setContactDraft((d) => ({ ...d, phone: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'البريد الإلكتروني الرسمي' : 'Official email'}
                <input dir="ltr" type="email" value={contactDraft.email} onChange={(e) => { setContactDraft((d) => ({ ...d, email: e.target.value })); markDirty(); }} />
              </label>
              <label className="university-wide">
                {ar ? 'الموقع الرسمي' : 'Official website'}
                <input dir="ltr" type="url" value={contactDraft.officialWebsite} onChange={(e) => { setContactDraft((d) => ({ ...d, officialWebsite: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'اسم قناة التواصل الاجتماعي' : 'Social channel label'}
                <input value={contactDraft.socialLabel} onChange={(e) => { setContactDraft((d) => ({ ...d, socialLabel: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رابط التواصل الاجتماعي الرسمي' : 'Social channel URL'}
                <input dir="ltr" type="url" value={contactDraft.socialUrl} onChange={(e) => { setContactDraft((d) => ({ ...d, socialUrl: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'جهة الاعتراف / السجل الحكومي' : 'Government registry label'}
                <input value={contactDraft.govLabel} onChange={(e) => { setContactDraft((d) => ({ ...d, govLabel: e.target.value })); markDirty(); }} />
              </label>
              <label>
                {ar ? 'رابط السجل الحكومي' : 'Government registry URL'}
                <input dir="ltr" type="url" value={contactDraft.govUrl} onChange={(e) => { setContactDraft((d) => ({ ...d, govUrl: e.target.value })); markDirty(); }} />
              </label>
            </div>
            <div className="university-ox-repeat-list">
              {contactDraft.usefulLinks.map((lnk, idx) => (
                <div className="university-mn-row-card" key={idx}>
                  <div className="university-values">
                    <label>
                      {ar ? 'عنوان الرابط الإضافي' : 'Link label'}
                      <input value={lnk.label} onChange={(e) => { setContactDraft((d) => ({ ...d, usefulLinks: d.usefulLinks.map((r, i) => (i === idx ? { ...r, label: e.target.value } : r)) })); markDirty(); }} />
                    </label>
                    <label>
                      {ar ? 'الرابط (URL)' : 'URL'}
                      <input dir="ltr" type="url" value={lnk.url} onChange={(e) => { setContactDraft((d) => ({ ...d, usefulLinks: d.usefulLinks.map((r, i) => (i === idx ? { ...r, url: e.target.value } : r)) })); markDirty(); }} />
                    </label>
                  </div>
                  <button type="button" className="university-mn-danger-btn" onClick={() => { setContactDraft((d) => ({ ...d, usefulLinks: d.usefulLinks.filter((_, i) => i !== idx) })); markDirty(); }}>
                    <Trash2 size={15} />
                    {ar ? 'حذف الرابط' : 'Remove link'}
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="university-mn-add-btn"
              onClick={() => {
                setContactDraft((d) => ({ ...d, usefulLinks: [...d.usefulLinks, { label: '', url: '' }] }));
                markDirty();
              }}
            >
              <Plus size={16} />
              {ar ? 'إضافة رابط رسمي مفيد' : 'Add useful official link'}
            </button>
            {renderEditFooter(async () => {
              const usefulLinks = contactDraft.usefulLinks
                .filter((r) => r.label.trim() && r.url.trim())
                .map((r) => ({ label: r.label.trim(), url: r.url.trim() }));
              await savePublicPatch(
                {
                  officialContacts: {
                    phone: contactDraft.phone.trim() || undefined,
                    email: contactDraft.email.trim() || undefined,
                    officialWebsite: contactDraft.officialWebsite.trim() || undefined,
                    mainSocial: contactDraft.socialUrl.trim()
                      ? { label: contactDraft.socialLabel.trim(), url: contactDraft.socialUrl.trim() }
                      : undefined,
                    governmentRegister: contactDraft.govUrl.trim()
                      ? { label: contactDraft.govLabel.trim(), url: contactDraft.govUrl.trim() }
                      : undefined,
                    usefulLinks,
                  },
                },
                {
                  contactPhone: contactDraft.phone.trim(),
                  contactEmail: contactDraft.email.trim(),
                  officialWebsite: contactDraft.officialWebsite.trim(),
                },
              );
            })}
          </div>
        ) : (
          <dl className="university-values university-mn-grid">
            <div className="university-mn-field-tile">
              <dt>{ar ? 'الهاتف الرسمي' : 'Phone'}</dt>
              <dd dir="ltr" className="university-ox-ltr">{profile.officialContacts?.phone || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'البريد الإلكتروني' : 'Email'}</dt>
              <dd dir="ltr" className="university-ox-ltr">{profile.officialContacts?.email || <span className="university-mn-empty-val">{emptyText}</span>}</dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'الموقع الرسمي' : 'Official website'}</dt>
              <dd><Value value={profile.officialContacts?.officialWebsite} ar={ar} /></dd>
            </div>
            <div className="university-mn-field-tile">
              <dt>{ar ? 'التواصل الاجتماعي الرسمي' : 'Social media'}</dt>
              <dd>
                {profile.officialContacts?.mainSocial?.url ? (
                  <Value value={profile.officialContacts.mainSocial.url} ar={ar} />
                ) : (
                  <span className="university-mn-empty-val">{emptyText}</span>
                )}
              </dd>
            </div>
            <div className="university-mn-field-tile university-wide">
              <dt>{ar ? 'السجل الحكومي والاعتراف' : 'Government registry'}</dt>
              <dd>
                {profile.officialContacts?.governmentRegister?.label ? `${profile.officialContacts.governmentRegister.label} — ` : ''}
                <Value value={profile.officialContacts?.governmentRegister?.url} ar={ar} />
              </dd>
            </div>
            {profile.officialContacts?.usefulLinks && profile.officialContacts.usefulLinks.length > 0 && (
              <div className="university-mn-field-tile university-wide">
                <dt>{ar ? 'روابط رسمية مفيدة' : 'Useful links'}</dt>
                <dd>
                  <div className="university-ox-chips">
                    {profile.officialContacts.usefulLinks.map((lnk, idx) =>
                      universityUrl(lnk.url) ? (
                        <a className="university-mn-link" key={idx} href={universityUrl(lnk.url)!} target="_blank" rel="noopener noreferrer">
                          <ExternalLink size={13} aria-hidden="true" />
                          <span>{lnk.label}</span>
                        </a>
                      ) : null,
                    )}
                  </div>
                </dd>
              </div>
            )}
          </dl>
        )}
      </SectionCard>
    </div>
  );
}
