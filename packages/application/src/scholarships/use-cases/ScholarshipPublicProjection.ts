import { isPublicScholarshipUniversityLink } from '@manaratak/domain';
import type {
  PublicScholarshipDto,
  PublicScholarshipStudyOption,
  ScholarshipDto,
} from '@manaratak/domain';

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function nonEmptyString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

function stringOrLines(value: unknown): string | undefined {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (Array.isArray(value)) {
    const items = value
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
    return items.length ? items.join('\n') : undefined;
  }
  return undefined;
}

function projectPublicPresentationFields(optionalFields: unknown, sourceNotes?: string | null): {
  officialEnglishName?: string;
  applicationStatusLabel?: string;
  deadlineText?: string;
  importantNotes?: string[];
  applicationLink?: string;
  majorStructure?: {
    tabs: Array<{
      degreeKey: 'bachelor' | 'master' | 'phd' | 'fellowship' | 'general';
      degreeLabel: string;
      groups: Array<{
        languageId: string;
        languageLabel: string;
        showHeader: boolean;
        majors: string[];
      }>;
      majorIds?: Record<string, string>;
    }>;
    notes: string[];
  };
  benefitGroups?: Array<{
    id: string;
    title: string;
    badge?: string;
    items: string[];
  }>;
} {
  const of = asRecord(optionalFields);
  const meta = asRecord(of.metadata);
  const presentation = asRecord(meta.sourcePresentation);
  const basicFields = asRecord(meta.sourceBasicFields);
  const localizedNames = asRecord(of.localizedNames);

  const officialEnglishName =
    nonEmptyString(presentation.officialEnglishName) ??
    nonEmptyString(localizedNames.en);
  const applicationStatusLabel =
    nonEmptyString(presentation.applicationStatus) ??
    nonEmptyString(basicFields['حالة المنحة']);
  const deadlineText = nonEmptyString(presentation.deadlineText);
  const applicationLink = nonEmptyString(of.applicationLink);

  const rawNotes = nonEmptyString(of.notes) ?? nonEmptyString(sourceNotes);
  const importantNotes = rawNotes
    ? rawNotes
        .split(/\r?\n/)
        .map((line) => line.replace(/^\s*(?:[-•*]|\d+[.)،-])\s*/, '').trim())
        .filter(Boolean)
    : [];

  const rawMajorStructure = asRecord(presentation.majorStructure);
  const majorStructureTabs = Array.isArray(rawMajorStructure.tabs)
    ? (rawMajorStructure.tabs as Array<Record<string, unknown>>)
        .filter((t) => t && typeof t === 'object' && Array.isArray(t.groups))
        .map((t) => ({
          degreeKey: (['bachelor', 'master', 'phd', 'fellowship', 'general'].includes(String(t.degreeKey))
            ? String(t.degreeKey)
            : 'general') as 'bachelor' | 'master' | 'phd' | 'fellowship' | 'general',
          degreeLabel: nonEmptyString(t.degreeLabel) ?? '',
          groups: (t.groups as Array<Record<string, unknown>>)
            .filter((g) => g && typeof g === 'object' && Array.isArray(g.majors))
            .map((g) => ({
              languageId: nonEmptyString(g.languageId) ?? 'default',
              languageLabel: typeof g.languageLabel === 'string' ? g.languageLabel.trim() : '',
              showHeader: Boolean(g.showHeader),
              majors: (g.majors as unknown[])
                .filter((m): m is string => typeof m === 'string' && Boolean(m.trim()))
                .map((m) => m.trim()),
            }))
            .filter((g) => g.majors.length > 0),
          ...(t.majorIds && typeof t.majorIds === 'object' && !Array.isArray(t.majorIds)
            ? {
                majorIds: Object.fromEntries(
                  Object.entries(t.majorIds as Record<string, unknown>).filter(
                    ([k, v]) => Boolean(k.trim()) && typeof v === 'string' && Boolean(v.trim()),
                  ) as Array<[string, string]>,
                ),
              }
            : {}),
        }))
        .filter((t) => t.groups.length > 0)
    : [];
  const majorStructureNotes = Array.isArray(rawMajorStructure.notes)
    ? (rawMajorStructure.notes as unknown[])
        .filter((n): n is string => typeof n === 'string' && Boolean(n.trim()))
        .map((n) => n.trim())
    : [];
  const majorStructure =
    majorStructureTabs.length > 0 || majorStructureNotes.length > 0
      ? { tabs: majorStructureTabs, notes: majorStructureNotes }
      : undefined;

  const rawBenefitGroups = Array.isArray(presentation.benefitGroups)
    ? (presentation.benefitGroups as Array<Record<string, unknown>>)
        .filter((g) => g && typeof g === 'object' && Array.isArray(g.items))
        .map((g, idx) => ({
          id: nonEmptyString(g.id) ?? `tier-${idx + 1}`,
          title: nonEmptyString(g.title) ?? '',
          ...(nonEmptyString(g.badge) ? { badge: nonEmptyString(g.badge) } : {}),
          items: (g.items as unknown[])
            .filter((item): item is string => typeof item === 'string' && Boolean(item.trim()))
            .map((item) => item.trim()),
        }))
        .filter((g) => g.title && g.items.length > 0)
    : [];
  const benefitGroups = rawBenefitGroups.length >= 2 ? rawBenefitGroups : undefined;

  return {
    ...(officialEnglishName ? { officialEnglishName } : {}),
    ...(applicationStatusLabel ? { applicationStatusLabel } : {}),
    ...(deadlineText ? { deadlineText } : {}),
    ...(importantNotes.length ? { importantNotes } : {}),
    ...(applicationLink ? { applicationLink } : {}),
    ...(majorStructure ? { majorStructure } : {}),
    ...(benefitGroups ? { benefitGroups } : {}),
  };
}

function projectPublishedStudyOptions(optionalFields: unknown): PublicScholarshipStudyOption[] | undefined {
  if (!optionalFields || typeof optionalFields !== 'object' || Array.isArray(optionalFields)) {
    return undefined;
  }
  const raw = (optionalFields as Record<string, unknown>).publishedStudyOptions;
  if (!Array.isArray(raw)) return undefined;
  const items: PublicScholarshipStudyOption[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) continue;
    const record = entry as Record<string, unknown>;
    const language = typeof record.language === 'string' ? record.language.trim() : '';
    const programs = Array.isArray(record.programs)
      ? record.programs
          .filter((item): item is string => typeof item === 'string')
          .map((item) => item.trim())
          .filter(Boolean)
      : [];
    const institution = typeof record.institution === 'string' && record.institution.trim()
      ? record.institution.trim()
      : undefined;
    if (!language || !programs.length) continue;
    items.push({ language, programs, ...(institution ? { institution } : {}) });
  }
  return items.length ? items : undefined;
}

/** Public scholarship shape: explicit allowlist, never a spread of the mutable owner record. */
export function projectPublishedScholarship(source: ScholarshipDto, displayName: string): PublicScholarshipDto {
  const resolved = (s: unknown) => String(s ?? '').toUpperCase() === 'RESOLVED';
  const httpsUrl = (s: unknown) => (typeof s === 'string' && /^https:\/\//i.test(s) ? s : null);
  const majorPublished = (value: unknown) => {
    const major = (value as { major?: { status?: string } })?.major;
    return major?.status === 'PUBLISHED';
  };
  const institutionPublished = (value: unknown) => isPublicScholarshipUniversityLink(value as Parameters<typeof isPublicScholarshipUniversityLink>[0]);
  const testPublished = (value: unknown) => {
    const test = (value as { internationalTest?: { id?: string; status?: string; isPubliclyVisible?: boolean; currentPublishedVersionId?: string; currentPublishedVersion?: {id: string; testId: string; status: string} } })?.internationalTest;
    const version = test?.currentPublishedVersion;
    return test?.status === 'PUBLISHED' && test.isPubliclyVisible === true && Boolean(version) &&
      version?.status === 'PUBLISHED' && version.id === test.currentPublishedVersionId && version.testId === test.id;
  };
  const country = (value:unknown) => (value as {country?:{id:string;name:string;nameAr?:string|null;isActive:boolean;lifecycleState:string}}).country;
  const publicEligibility = (source.eligibilityItems ?? []).filter(e =>
    (resolved(e.resolutionStatus) || ![e.countryReferenceId,e.degreeLevelId,e.majorId,e.internationalTestId].some(Boolean)) &&
    (!e.majorId || majorPublished(e)) && (!e.internationalTestId || testPublished(e)));
  const publicDocuments = (source.requiredDocumentItems ?? []).filter(d =>
    !d.internationalTestId || (resolved(d.resolutionStatus) && testPublished(d)));
  const publishedStudyOptions = projectPublishedStudyOptions(source.optionalFields);
  const presentation = projectPublicPresentationFields(source.optionalFields, source.notes);
  const optional = asRecord(source.optionalFields);
  const projectedRequiredDocuments =
    stringOrLines(source.requiredDocuments) ?? stringOrLines(optional.requiredDocuments);
  const projectedEligibilityCriteria =
    stringOrLines(source.eligibilityCriteria) ?? stringOrLines(optional.eligibilityCriteria);
  const projectedCoverageDetails =
    stringOrLines(source.coverageDetails) ?? stringOrLines(optional.coverageDetails);
  const projectedEligibleMajors =
    source.eligibleMajorsOrFields !== undefined
      ? source.eligibleMajorsOrFields
      : optional.eligibleMajorsOrFields !== undefined
        ? (optional.eligibleMajorsOrFields as ScholarshipDto['eligibleMajorsOrFields'])
        : undefined;
  const projectedStudyLanguage =
    nonEmptyString(source.studyLanguage) ?? nonEmptyString(optional.studyLanguage) ?? source.studyLanguage;
  const projectedDegreeLevel =
    nonEmptyString(source.degreeLevel) ?? nonEmptyString(optional.degreeLevel) ?? source.degreeLevel;
  const projectedFundingCoverage =
    nonEmptyString(source.fundingCoverage) ?? nonEmptyString(optional.fundingCoverage) ?? source.fundingCoverage;
  return {
    hasUnavailableRequirements: publicEligibility.length !== (source.eligibilityItems ?? []).length ||
      publicDocuments.length !== (source.requiredDocumentItems ?? []).length,
    publicId: source.publicId, slug: source.slug, canonicalName: source.canonicalName,
    displayName, providerName: source.providerName,
    ...(presentation.officialEnglishName ? { officialEnglishName: presentation.officialEnglishName } : {}),
    ...(presentation.applicationStatusLabel ? { applicationStatusLabel: presentation.applicationStatusLabel } : {}),
    ...(presentation.deadlineText ? { deadlineText: presentation.deadlineText } : {}),
    ...(presentation.importantNotes ? { importantNotes: presentation.importantNotes } : {}),
    ...(presentation.majorStructure ? { majorStructure: presentation.majorStructure } : {}),
    ...(presentation.benefitGroups ? { benefitGroups: presentation.benefitGroups } : {}),
    fundedProgramPairs: (source.fundedProgramPairs ?? []).map(pair => ({
      linkKey: pair.linkKey, universityId: pair.universityId, academicProgramId: pair.academicProgramId,
      degreeLevelId: pair.degreeLevelId, majorId: pair.majorId, programName: pair.programName,
      degreeLabel: pair.degreeLabel, majorLabel: pair.majorLabel,
      studyLanguages:(pair.studyLanguages??[]).map(language=>({id:language.id,name:language.name})),
    })),
    ...(publishedStudyOptions ? { publishedStudyOptions } : {}),
    ...(projectedEligibleMajors !== undefined ? { eligibleMajorsOrFields: projectedEligibleMajors } : {}),
    academicYear: source.academicYear, cycleName: source.cycleName,
    countryReferenceId: source.countryReferenceId, countrySourceLabel: source.countrySourceLabel,studyCountryLabel:source.studyCountryLabel,
    countryScope: source.countryScope, studyLanguageReferenceId: source.studyLanguageReferenceId,
    studyLanguageSourceLabel: source.studyLanguageSourceLabel, studyCountry: source.studyCountry,
    studyLanguage: projectedStudyLanguage, degreeLevel: projectedDegreeLevel,
    applicationDeadline: source.applicationDeadline, deadlineType: source.deadlineType,
    applicationMethod: source.applicationMethod,
    applicationUrl: httpsUrl(source.applicationUrl) ?? httpsUrl(presentation.applicationLink),
    officialSourceUrl: httpsUrl(source.officialSourceUrl) ?? httpsUrl(source.sourceUrl) ?? httpsUrl(source.officialWebsite), fundingTypeCode: source.fundingTypeCode,
    isFullyFunded: source.isFullyFunded, amountMinorUnits: source.amountMinorUnits,
    amountCurrencyCode: source.amountCurrencyCode, fundingCoverage: projectedFundingCoverage,
    coverageDetails: projectedCoverageDetails, duration: source.duration, currency: source.currency,
    eligibilityCriteria: projectedEligibilityCriteria,
    requiredDocuments: projectedRequiredDocuments,
    benefits: (source.benefits ?? []).map((b) => ({
      benefitKey:b.benefitKey,benefitTypeCode:b.benefitTypeCode,coverageTypeCode:b.coverageTypeCode,
      amount:b.amount,currencyReferenceId:b.currencyReferenceId,valueText:b.valueText,
      durationText:b.durationText,frequencyCode:b.frequencyCode,isCovered:b.isCovered,isOptional:b.isOptional,
      displayOrder:b.displayOrder,
    })),
    degreeTargets: (source.degreeTargets ?? []).filter((d) => d.degreeLevelId && resolved(d.resolutionStatus))
      .map((d) => ({targetKey:d.targetKey,degreeLevelId:d.degreeLevelId,sourceLabel:d.sourceLabel,degreeLevel:d.degreeLevel,resolutionStatus:'RESOLVED'})),
    majorTargets: (source.majorTargets ?? []).filter((m) => m.majorId && resolved(m.resolutionStatus) && majorPublished(m))
      .map((m) => ({targetKey:m.targetKey,majorId:m.majorId,sourceLabel:m.sourceLabel,resolutionStatus:'RESOLVED'})),
    eligibilityItems: publicEligibility
      .map((e) => {
        const test = (e as unknown as { internationalTest?: { abbreviation?: string | null; displayName?: string | null } }).internationalTest;
        return {
          itemKey: e.itemKey, itemTypeCode: e.itemTypeCode, operatorCode: e.operatorCode,
          countryLabel: country(e)?.isActive && country(e)?.lifecycleState === 'ACTIVE' ? country(e)?.nameAr || country(e)?.name : undefined,
          valueText: e.valueText, minimumValue: e.minimumValue, maximumValue: e.maximumValue,
          countryReferenceId: e.countryReferenceId, degreeLevelId: e.degreeLevelId,
          majorId: e.majorId, internationalTestId: e.internationalTestId,
          ...(test ? { internationalTestName: test.abbreviation || test.displayName || undefined } : {}),
          isRequired: e.isRequired, priorityOrder: e.priorityOrder,
        };
      }),
    requiredDocumentItems: publicDocuments
      .map((d) => {
        const test = (d as unknown as { internationalTest?: { abbreviation?: string | null; displayName?: string | null } }).internationalTest;
        return {
          documentKey: d.documentKey, documentTypeCode: d.documentTypeCode,
          displayName: d.displayName, description: d.description, internationalTestId: d.internationalTestId,
          ...(test ? { internationalTestName: test.abbreviation || test.displayName || undefined } : {}),
          isRequired: d.isRequired, displayOrder: d.displayOrder,
        };
      }),
    universityLinks: (source.universityLinks ?? []).filter(
        (u) => resolved(u.resolutionStatus) &&
          (u.universityId || u.academicProgramId) && institutionPublished(u))
      .map((u) => ({linkKey:u.linkKey,universityId:u.universityId ??
          (u as unknown as { academicProgram?: { universityId?: string } }).academicProgram
            ?.universityId,academicProgramId:u.academicProgramId,
        sourceLabel: u.university?.displayName ?? u.sourceLabel ?? undefined,
        relationshipTypeCode:u.relationshipTypeCode,resolutionStatus:'RESOLVED'})),
  } as PublicScholarshipDto;
}
