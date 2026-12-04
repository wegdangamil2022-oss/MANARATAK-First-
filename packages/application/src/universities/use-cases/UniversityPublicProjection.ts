import { isPublicAdmissionRequirement, isPublicUniversityProgram } from '@manaratak/domain';
import type { PublicUniversityDto, UniversityDto, UniversityPublicProfileDto } from '@manaratak/domain';

type PublicRow = Record<string, unknown>;
const record = (value: unknown): PublicRow =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as PublicRow) : {};

/**
 * Public Phase-11 projection. This is a strict allowlist, not a redaction of
 * Prisma/owner DTOs; new private fields never become public by default.
 */
function fields(source: unknown, allowed: readonly string[]): PublicRow {
  const row = record(source);
  return Object.fromEntries(allowed.filter((key) => key in row).map((key) => [key, row[key]]));
}

function activeRows(value: unknown, keys: readonly string[]): PublicRow[] {
  if (!Array.isArray(value)) return [];
  return value.filter((row) => record(row).status === undefined || record(row).status === 'ACTIVE')
    .map((row) => fields(row, keys));
}

const webUrl=(value:unknown)=>{if(typeof value!=='string')return undefined;try{const url=new URL(value);return ['https:','http:'].includes(url.protocol)&&!url.username&&!url.password?url.toString():undefined;}catch{return undefined;}};
const cleanText=(value:unknown,max=2000)=>typeof value==='string'&&value.trim()?value.trim().slice(0,max):undefined;
const cleanList=(value:unknown,maxItems=60)=>Array.isArray(value)?value.map(v=>cleanText(v,400)).filter((v):v is string=>Boolean(v)).slice(0,maxItems):undefined;
const cleanBool=(value:unknown)=>typeof value==='boolean'?value:undefined;

function projectPublicProfile(raw: unknown): UniversityPublicProfileDto | undefined {
  const src = record(raw);
  if (!Object.keys(src).length) return undefined;
  const out: UniversityPublicProfileDto = {};
  const nameAr = cleanText(src.nameAr, 300);
  const nameEn = cleanText(src.nameEn, 300);
  if (nameAr) out.nameAr = nameAr;
  if (nameEn) out.nameEn = nameEn;

  const sp = record(src.studyPrograms);
  if (Object.keys(sp).length) {
    const next = {
      degrees: cleanList(sp.degrees),
      faculties: cleanList(sp.faculties),
      topKeyMajors: cleanList(sp.topKeyMajors),
      teachingLanguages: cleanList(sp.teachingLanguages),
      studyModes: cleanList(sp.studyModes),
      undergradDirectoryUrl: webUrl(sp.undergradDirectoryUrl),
      postgradDirectoryUrl: webUrl(sp.postgradDirectoryUrl),
    };
    if (Object.values(next).some((v) => (Array.isArray(v) ? v.length > 0 : Boolean(v)))) out.studyPrograms = next;
  }

  const ia = record(src.internationalAdmissions);
  if (Object.keys(ia).length) {
    const next = {
      acceptsInternationalStudents: cleanBool(ia.acceptsInternationalStudents),
      acceptsDescription: cleanText(ia.acceptsDescription, 2000),
      undergradAdmissionUrl: webUrl(ia.undergradAdmissionUrl),
      postgradAdmissionUrl: webUrl(ia.postgradAdmissionUrl),
      internationalStudentsUrl: webUrl(ia.internationalStudentsUrl),
      applicationPortalUrl: webUrl(ia.applicationPortalUrl),
    };
    if (Object.values(next).some((v) => v !== undefined)) out.internationalAdmissions = next;
  }

  const tf = record(src.tuitionFees);
  if (Object.keys(tf).length) {
    const next = {
      currency: cleanText(tf.currency, 80),
      annualAverageTuition: cleanText(tf.annualAverageTuition, 200),
      generalDescription: cleanText(tf.generalDescription, 2000),
      undergradTuition: cleanText(tf.undergradTuition, 200),
      undergradNote: cleanText(tf.undergradNote, 500),
      medicineTuition: cleanText(tf.medicineTuition, 200),
      medicineNote: cleanText(tf.medicineNote, 500),
      engineeringTuition: cleanText(tf.engineeringTuition, 200),
      engineeringNote: cleanText(tf.engineeringNote, 500),
      postgradTuition: cleanText(tf.postgradTuition, 200),
      postgradNote: cleanText(tf.postgradNote, 500),
      officialTuitionUrl: webUrl(tf.officialTuitionUrl),
    };
    if (Object.values(next).some((v) => v !== undefined)) out.tuitionFees = next;
  }

  if (Array.isArray(src.scholarships)) {
    const list = src.scholarships
      .map((item) => {
        const row = record(item);
        const name = cleanText(row.name, 300);
        if (!name) return null;
        return {
          ...(cleanText(row.id, 120) ? { id: cleanText(row.id, 120) } : {}),
          name,
          ...(cleanText(row.nameEn, 300) ? { nameEn: cleanText(row.nameEn, 300) } : {}),
          ...(cleanText(row.type, 160) ? { type: cleanText(row.type, 160) } : {}),
          ...(cleanText(row.audience, 300) ? { audience: cleanText(row.audience, 300) } : {}),
          ...(webUrl(row.officialUrl) ? { officialUrl: webUrl(row.officialUrl) } : {}),
          ...(cleanText(row.platformScholarshipId, 160) ? { platformScholarshipId: cleanText(row.platformScholarshipId, 160) } : {}),
        };
      })
      .filter((item): item is NonNullable<typeof item> => Boolean(item))
      .slice(0, 40);
    if (list.length) out.scholarships = list;
  }

  const lr = record(src.languageRequirements);
  if (Object.keys(lr).length) {
    const next = {
      required: cleanBool(lr.required),
      languages: cleanList(lr.languages),
      acceptedTests: cleanList(lr.acceptedTests),
      officialUrl: webUrl(lr.officialUrl),
    };
    if (Object.values(next).some((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined))) out.languageRequirements = next;
  }

  const dr = record(src.documentRequirements);
  if (Object.keys(dr).length) {
    const next = {
      generalDocuments: cleanList(dr.generalDocuments),
      graduateAdditionalDocuments: cleanList(dr.graduateAdditionalDocuments),
      officialUrl: webUrl(dr.officialUrl),
    };
    if (Object.values(next).some((v) => (Array.isArray(v) ? v.length > 0 : v !== undefined))) out.documentRequirements = next;
  }

  const hs = record(src.housing);
  if (Object.keys(hs).length) {
    const next = {
      available: cleanBool(hs.available),
      internationalStudentsEligible: cleanBool(hs.internationalStudentsEligible),
      typicalCost: cleanText(hs.typicalCost, 200),
      currency: cleanText(hs.currency, 80),
      officialUrl: webUrl(hs.officialUrl),
    };
    if (Object.values(next).some((v) => v !== undefined)) out.housing = next;
  }

  const lc = record(src.livingCosts);
  if (Object.keys(lc).length) {
    const next = {
      monthlyEstimate: cleanText(lc.monthlyEstimate, 200),
      currency: cleanText(lc.currency, 80),
      variationNote: cleanText(lc.variationNote, 1000),
      officialUrl: webUrl(lc.officialUrl),
    };
    if (Object.values(next).some((v) => v !== undefined)) out.livingCosts = next;
  }

  const oc = record(src.officialContacts);
  if (Object.keys(oc).length) {
    const social = record(oc.mainSocial);
    const reg = record(oc.governmentRegister);
    const useful = Array.isArray(oc.usefulLinks)
      ? oc.usefulLinks
          .map((item) => {
            const row = record(item);
            const label = cleanText(row.label, 200);
            const url = webUrl(row.url);
            return label && url ? { label, url } : null;
          })
          .filter((item): item is { label: string; url: string } => Boolean(item))
          .slice(0, 20)
      : undefined;
    const next = {
      phone: cleanText(oc.phone, 80),
      email: cleanText(oc.email, 200),
      officialWebsite: webUrl(oc.officialWebsite),
      ...(webUrl(social.url) ? { mainSocial: { label: cleanText(social.label, 200) ?? '', url: webUrl(social.url)! } } : {}),
      ...(webUrl(reg.url) ? { governmentRegister: { label: cleanText(reg.label, 200) ?? '', url: webUrl(reg.url)! } } : {}),
      ...(useful && useful.length ? { usefulLinks: useful } : {}),
    };
    if (Object.values(next).some((v) => v !== undefined)) out.officialContacts = next;
  }

  return Object.keys(out).length ? out : undefined;
}
const campusKeys = ['id', 'name', 'campusType', 'address', 'countryReferenceId', 'regionReferenceId',
  'cityReferenceId', 'latitude', 'longitude'] as const;
const unitKeys = ['id', 'campusId', 'parentOrganizationUnitId', 'unitType', 'name'] as const;
const tuitionKeys = ['id', 'profileType', 'organizationUnitName', 'amount', 'currencyCode',
  'effectiveFrom', 'effectiveTo', 'officialSourceUrl'] as const;
const accommodationKeys = ['id', 'accommodationAvailable', 'internationalEligible', 'typicalCost',
  'currencyCode', 'averageMonthlyLivingCost', 'livingCostCurrencyCode', 'costVariationNote'] as const;
const rankingKeys = ['id', 'provider', 'rankingYear', 'rank', 'scope', 'scopeLabel', 'note',
  'officialSourceUrl', 'verifiedAt'] as const;
const requirementKeys = ['internationalTestId', 'minimumScore', 'sectionScores',
  'validityMetadata', 'restrictionMetadata'] as const;

export function projectPublicUniversity(university: UniversityDto): PublicUniversityDto {
  const optional = record(university.optionalFields);
  const vettedOptional = fields(optional, [
    'generalRequiredDocuments', 'additionalGraduateRequirements', 'officialRequiredDocumentsUrl',
    'internationalAdmissions', 'availableDegrees', 'studyModes', 'tuitionReferences',
  ]);
  for(const key of ['generalRequiredDocuments','additionalGraduateRequirements','availableDegrees','studyModes','tuitionReferences'])
    if(Array.isArray(vettedOptional[key]))vettedOptional[key]=(vettedOptional[key] as unknown[]).filter(value=>typeof value==='string').slice(0,100);
  if(vettedOptional.internationalAdmissions){const allowed=fields(vettedOptional.internationalAdmissions,
    ['acceptsInternationalStudents','hasLanguageRequirements','minimumGpa','minimumAge','maximumAge','applicationDeadline','applicationOpen','requiredDocuments','applicationMethod']);
    vettedOptional.internationalAdmissions=Object.fromEntries(Object.entries(allowed).flatMap(([key,value])=>
      ['string','number','boolean'].includes(typeof value)?[[key,value]]:Array.isArray(value)?[[key,value.filter(item=>typeof item==='string').slice(0,100)]]:[]));}
  vettedOptional.officialRequiredDocumentsUrl=webUrl(vettedOptional.officialRequiredDocumentsUrl);
  const safeTranslations = (university.translations ?? [])
    .filter((item) => item.reviewStatus === 'PUBLISHED' && item.displayName)
    .map((item) => [item.locale, item.displayName as string] as const);
  const programs = (university.academicPrograms ?? [])
    .filter(isPublicUniversityProgram)
    .map((program) => ({
      id: program.id,
      sourceProgramName: program.sourceProgramName,
      organizationUnitId: program.organizationUnitId,
      degreeLevelId: program.degreeLevelId,
      degreeLevel: fields(program.degreeLevel, ['canonicalCode', 'nameAr', 'nameEn']),
      majorId: program.majorId,
      majorMappingState: program.majorMappingState,
      campusIds: [...(program.campusIds ?? [])],
      admissionRequirements: (program.admissionRequirements ?? [])
        .filter(isPublicAdmissionRequirement)
        .map((req) => ({
          ...fields(req, requirementKeys),
          internationalTest: fields(req.internationalTest, ['slug', 'displayName', 'canonicalName']),
        })),
    }));
  const publicProfile = projectPublicProfile(record(university.metadata).publicProfile);
  // No lifecycle/reviewer/source/hash IDs, draft translations, metadata, JSON raw blocks,
  // import evidence, or future unforeseen owner fields can cross this boundary.
  return {
    ...vettedOptional,
    ...(publicProfile ? { publicProfile } : {}),
    ...fields(university, [
      'publicId', 'slug', 'canonicalName', 'displayName', 'country', 'city', 'institutionType',
      'officialWebsite', 'officialSourceUrl', 'logoAssetId', 'foundedYear', 'countryReferenceId',
      'regionReferenceId', 'cityReferenceId', 'institutionalOwnership', 'description',
      'contactEmail', 'contactPhone', 'socialLinks', 'languagesOfInstruction',
      'cityReferenceLabel', 'countryReferenceNameAr', 'countryReferenceNameEn',
      'countryIso2Code', 'countryRegion', 'hasFullDetails',
    ]),
    officialWebsite:webUrl(university.officialWebsite),officialSourceUrl:webUrl(university.officialSourceUrl),
    socialLinks:Object.fromEntries(Object.entries(record(university.socialLinks)).flatMap(([key,value])=>{const url=webUrl(value);return url?[[key,url]]:[];})),
    localizedNames: Object.fromEntries(safeTranslations),
    campuses: activeRows(university.campuses, campusKeys),
    organizationUnits: activeRows(university.organizationUnits, unitKeys),
    academicPrograms: programs,
    tuitionProfiles: activeRows(university.tuitionProfiles, tuitionKeys),
    accommodationProfiles: activeRows(university.accommodationProfiles, accommodationKeys),
    rankings: activeRows(university.rankings, rankingKeys),
    // Legacy unjoined rows have no owner publication proof and remain internal.
    admissionRequirements: [],
    accreditations: (university.accreditations ?? [])
      .filter((item) => record(item).reviewStatus === 'APPROVED')
      .map((item) => fields(item, ['name', 'organization', 'officialUrl', 'note', 'validFrom', 'validUntil'])),
  } as unknown as PublicUniversityDto;
}
