import { UNIVERSITY_STAGE_CARDS, type UniversityStageEvidence } from '@manaratak/domain';
import { universityField, type UniversityData } from './UniversityStageCard';

export type UniversityMaturityTier = 'FOUNDATION' | 'ESSENTIAL' | 'STANDARD' | 'FLAGSHIP';

export interface UniversityProfileSummary {
  tier: UniversityMaturityTier;
  percent: number;
  filledCore: number;
  totalCore: number;
  stageCounts: Record<number, { filled: number; total: number }>;
  institutionalCounts: {
    campuses: number;
    organizationUnits: number;
    accreditations: number;
    programs: number;
    rankings: number;
    tuitionProfiles: number;
    accommodationProfiles: number;
  };
}

function hasMeaningfulValue(value: unknown): boolean {
  if (value === null || value === undefined) return false;
  if (typeof value === 'boolean') return true;
  if (typeof value === 'number') return Number.isFinite(value);
  if (typeof value === 'string') return value.trim().length > 0;
  if (Array.isArray(value)) return value.some(hasMeaningfulValue);
  if (typeof value === 'object') return Object.keys(value as Record<string, unknown>).length > 0;
  return false;
}

export function evaluateUniversityProfile(
  university: UniversityData,
  stages: UniversityStageEvidence[],
): UniversityProfileSummary {
  const byStage = new Map<number, UniversityStageEvidence>();
  for (const item of stages) byStage.set(item.stage, item);

  const stageCounts: Record<number, { filled: number; total: number }> = {
    1: { filled: 0, total: 0 },
    2: { filled: 0, total: 0 },
    3: { filled: 0, total: 0 },
    4: { filled: 0, total: 0 },
    5: { filled: 0, total: 3 },
  };

  for (const card of UNIVERSITY_STAGE_CARDS) {
    const ev = byStage.get(card.stage);
    const bucket = stageCounts[card.stage] ?? { filled: 0, total: 0 };
    for (const field of card.fields) {
      if (!field.canonical) continue;
      bucket.total += 1;
      const val = universityField(university, field.canonical);
      const raw = ev?.fields?.[field.source];
      if (hasMeaningfulValue(val) || hasMeaningfulValue(raw)) bucket.filled += 1;
    }
    stageCounts[card.stage] = bucket;
  }

  const campuses = Array.isArray(university.campuses) ? university.campuses.length : 0;
  const organizationUnits = Array.isArray(university.organizationUnits) ? university.organizationUnits.length : 0;
  const accreditations = Array.isArray(university.accreditations) ? university.accreditations.length : 0;
  const programs = Array.isArray(university.academicPrograms) ? university.academicPrograms.length : 0;
  const rankingsList = Array.isArray(university.rankings) ? university.rankings : [];
  const rankings = rankingsList.length;
  const tuitionProfiles = Array.isArray(university.tuitionProfiles) ? university.tuitionProfiles.length : 0;
  const accommodationProfiles = Array.isArray(university.accommodationProfiles)
    ? university.accommodationProfiles.length
    : 0;

  const rankingProviders = new Set(
    rankingsList
      .map((item) => (item && typeof item === 'object' ? String((item as Record<string, unknown>).provider ?? '') : ''))
      .filter(Boolean),
  );
  stageCounts[5] = { filled: Math.min(3, rankingProviders.size), total: 3 };
  if (programs > 0) {
    stageCounts[3].filled += 1;
    stageCounts[3].total += 1;
  }
  if (tuitionProfiles > 0) {
    stageCounts[4].filled += 1;
    stageCounts[4].total += 1;
  }
  if (accommodationProfiles > 0) {
    stageCounts[4].filled += 1;
    stageCounts[4].total += 1;
  }

  const coreChecks = [
    hasMeaningfulValue(university.displayName),
    hasMeaningfulValue(university.countryReferenceId ?? university.country),
    hasMeaningfulValue(university.cityReferenceId ?? university.city),
    hasMeaningfulValue(university.institutionType),
    hasMeaningfulValue(university.officialWebsite),
    hasMeaningfulValue(university.description),
  ];
  const filledCore = coreChecks.filter(Boolean).length;
  const totalCore = coreChecks.length;

  const hasAcademicOrCost =
    stageCounts[3].filled >= 2 ||
    stageCounts[4].filled >= 1 ||
    programs > 0 ||
    organizationUnits > 0 ||
    tuitionProfiles > 0;
  const hasFlagshipSignals =
    (programs > 0 || organizationUnits > 0) &&
    (rankings > 0 || accreditations > 0 || tuitionProfiles > 0 || accommodationProfiles > 0);

  let tier: UniversityMaturityTier = 'FOUNDATION';
  if (filledCore >= 5 && hasAcademicOrCost && hasFlagshipSignals) {
    tier = 'FLAGSHIP';
  } else if (filledCore >= 5 && hasAcademicOrCost) {
    tier = 'STANDARD';
  } else if (filledCore >= 4) {
    tier = 'ESSENTIAL';
  }

  const totalEditable =
    stageCounts[1].total +
    stageCounts[2].total +
    stageCounts[3].total +
    stageCounts[4].total +
    stageCounts[5].total;
  const totalFilled =
    stageCounts[1].filled +
    stageCounts[2].filled +
    stageCounts[3].filled +
    stageCounts[4].filled +
    stageCounts[5].filled;
  const percent = totalEditable > 0 ? Math.min(100, Math.round((totalFilled / totalEditable) * 100)) : 0;

  return {
    tier,
    percent,
    filledCore,
    totalCore,
    stageCounts,
    institutionalCounts: {
      campuses,
      organizationUnits,
      accreditations,
      programs,
      rankings,
      tuitionProfiles,
      accommodationProfiles,
    },
  };
}

export function tierMeta(tier: UniversityMaturityTier, ar: boolean) {
  switch (tier) {
    case 'FLAGSHIP':
      return {
        badge: ar ? 'المستوى 3 · ملف شامل متكامل' : 'Tier 3 · Flagship profile',
        hint: ar
          ? 'تحتوي الجامعة على الهوية والتفاصيل الأكاديمية والتكاليف أو التصنيفات. الأقسام الفارغة تُخفى تلقائياً في الواجهة العامة.'
          : 'Includes identity, academic details, and costs or rankings. Empty sections hide automatically on the public page.',
        tone: 'flagship',
      };
    case 'STANDARD':
      return {
        badge: ar ? 'المستوى 2 · ملف أكاديمي قياسي' : 'Tier 2 · Standard profile',
        hint: ar
          ? 'الهوية والتفاصيل الأكاديمية أو التكاليف متوفرة. يمكنك إضافة البرامج أو السكن أو التصنيفات متى توفرت.'
          : 'Core identity plus academic or cost details are present. Add programs, housing, or rankings as available.',
        tone: 'standard',
      };
    case 'ESSENTIAL':
      return {
        badge: ar ? 'المستوى 1 · ملف أساسي موثّق' : 'Tier 1 · Essential directory profile',
        hint: ar
          ? 'مناسب للجامعات الصغيرة أو المحلية: البيانات الأساسية متوفرة، وباقي الأقسام اختيارية وتظهر شرطياً فقط عند تعبئتها.'
          : 'Suitable for smaller or regional universities: core identity is present; remaining sections are optional and conditional.',
        tone: 'essential',
      };
    default:
      return {
        badge: ar ? 'قيد التأسيس · استكمال الأساسيات' : 'Foundation · Complete core identity',
        hint: ar
          ? 'استكمل الهوية الأساسية (الاسم، الدولة، المدينة، النوع، الموقع الرسمي، النبذة) لرفع الملف إلى المستوى الأساسي.'
          : 'Complete the core identity fields (name, country, city, type, official website, overview) to reach Essential tier.',
        tone: 'foundation',
      };
  }
}
