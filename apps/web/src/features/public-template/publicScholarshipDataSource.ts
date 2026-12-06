import { ApiClient, type PublicScholarshipDto } from '../../api/client';
import type {
  DegreeLevel,
  Scholarship,
  ScholarshipBenefitGroup,
  ScholarshipLanguageMajorGroup,
} from './types';

export type PublicTemplateDataMode = 'prototype' | 'api';
export type PublicScholarshipDataStatus = 'prototype' | 'loading' | 'ready' | 'empty' | 'unavailable';

const DEGREE_LEVELS: Array<Exclude<DegreeLevel, 'all'>> = [
  'بكالوريوس', 'ماجستير', 'دكتوراه', 'دورات تدريبية', 'زمالة أبحاث',
];

type MajorDegreeKey = 'bachelor' | 'master' | 'phd' | 'fellowship';

const DEGREE_TO_MAJOR_KEY: Partial<Record<Exclude<DegreeLevel, 'all'>, MajorDegreeKey>> = {
  'بكالوريوس': 'bachelor',
  'ماجستير': 'master',
  'دكتوراه': 'phd',
  'زمالة أبحاث': 'fellowship',
};

const BENEFIT_TYPE_LABELS: Record<string, string> = {
  TUITION: 'تغطية الرسوم الدراسية',
  TUITION_FEES: 'تغطية الرسوم الدراسية',
  STIPEND: 'راتب أو مخصص شهري',
  ACCOMMODATION: 'سكن جامعي أو بدل سكن',
  HEALTH_INSURANCE: 'تأمين صحي شامل',
  TRAVEL: 'تذاكر سفر',
  LIVING_ALLOWANCE: 'بدل معيشة',
};

const LANGUAGE_TRACKS: Record<string, { id: string; languageLabel: string; short: string; badge?: string }> = {
  en: { id: 'en', languageLabel: 'تخصصات تُدرّس باللغة الإنجليزية', short: 'الإنجليزية', badge: 'مسار باللغة الإنجليزية' },
  english: { id: 'en', languageLabel: 'تخصصات تُدرّس باللغة الإنجليزية', short: 'الإنجليزية', badge: 'مسار باللغة الإنجليزية' },
  'الإنجليزية': { id: 'en', languageLabel: 'تخصصات تُدرّس باللغة الإنجليزية', short: 'الإنجليزية', badge: 'مسار باللغة الإنجليزية' },
  'الانجليزية': { id: 'en', languageLabel: 'تخصصات تُدرّس باللغة الإنجليزية', short: 'الإنجليزية', badge: 'مسار باللغة الإنجليزية' },
  zh: { id: 'zh', languageLabel: 'تخصصات تُدرّس باللغة الصينية', short: 'الصينية', badge: 'مسار باللغة الصينية' },
  chinese: { id: 'zh', languageLabel: 'تخصصات تُدرّس باللغة الصينية', short: 'الصينية', badge: 'مسار باللغة الصينية' },
  'الصينية': { id: 'zh', languageLabel: 'تخصصات تُدرّس باللغة الصينية', short: 'الصينية', badge: 'مسار باللغة الصينية' },
  ar: { id: 'ar', languageLabel: 'تخصصات تُدرّس باللغة العربية', short: 'العربية' },
  arabic: { id: 'ar', languageLabel: 'تخصصات تُدرّس باللغة العربية', short: 'العربية' },
  'العربية': { id: 'ar', languageLabel: 'تخصصات تُدرّس باللغة العربية', short: 'العربية' },
  tr: { id: 'tr', languageLabel: 'تخصصات تُدرّس باللغة التركية', short: 'التركية' },
  turkish: { id: 'tr', languageLabel: 'تخصصات تُدرّس باللغة التركية', short: 'التركية' },
  'التركية': { id: 'tr', languageLabel: 'تخصصات تُدرّس باللغة التركية', short: 'التركية' },
  de: { id: 'de', languageLabel: 'تخصصات تُدرّس باللغة الألمانية', short: 'الألمانية' },
  german: { id: 'de', languageLabel: 'تخصصات تُدرّس باللغة الألمانية', short: 'الألمانية' },
  'الألمانية': { id: 'de', languageLabel: 'تخصصات تُدرّس باللغة الألمانية', short: 'الألمانية' },
  fr: { id: 'fr', languageLabel: 'تخصصات تُدرّس باللغة الفرنسية', short: 'الفرنسية' },
  french: { id: 'fr', languageLabel: 'تخصصات تُدرّس باللغة الفرنسية', short: 'الفرنسية' },
  'الفرنسية': { id: 'fr', languageLabel: 'تخصصات تُدرّس باللغة الفرنسية', short: 'الفرنسية' },
};

export function resolveLanguageTrack(raw: string): { id: string; languageLabel: string; short: string; badge?: string } {
  const key = raw.trim().toLowerCase();
  return (
    LANGUAGE_TRACKS[key] ?? {
      id: key || 'default',
      languageLabel: `تخصصات تُدرّس باللغة ${raw.trim()}`,
      short: raw.trim(),
    }
  );
}

/** Live/API is the safe default. Prototype mode must be explicitly requested. */
export function resolvePublicTemplateDataMode(value: unknown): PublicTemplateDataMode {
  return value === 'prototype' ? 'prototype' : 'api';
}

function toTextList(value: string | string[] | undefined | null): string[] {
  if (Array.isArray(value)) return value.map((item) => item.trim()).filter(Boolean);
  if (!value) return [];
  return value.split(/[,،;\n]/).map((item) => item.trim()).filter(Boolean);
}

function toLineList(value: string | string[] | undefined | null): string[] {
  if (Array.isArray(value)) {
    return value
      .map((item) => item.replace(/^\s*(?:[-•*]|\d+[.)،-])\s*/, '').trim())
      .filter(Boolean);
  }
  if (!value) return [];
  const trimmed = value.trim();
  if (!trimmed) return [];
  const rawParts = /\r?\n/.test(trimmed) ? trimmed.split(/\r?\n/) : trimmed.split(/[;؛]/);
  return rawParts
    .map((item) => item.replace(/^\s*(?:[-•*]|\d+[.)،-])\s*/, '').trim())
    .filter(Boolean);
}

function normalizeDegreeLevels(value: string): Array<Exclude<DegreeLevel, 'all'>> {
  const normalized = value.toLowerCase();
  return DEGREE_LEVELS.filter((level) => {
    if (normalized.includes(level.toLowerCase())) return true;
    if (level === 'بكالوريوس') return /bachelor|undergraduate/.test(normalized);
    if (level === 'ماجستير') return /master|postgraduate/.test(normalized);
    if (level === 'دكتوراه') return /doctor|phd/.test(normalized);
    if (level === 'زمالة أبحاث') return /fellowship|research/.test(normalized);
    return /course|training/.test(normalized);
  });
}

function daysUntil(deadline: string | null | undefined, now: Date): number {
  if (!deadline) return 0;
  const value = new Date(deadline);
  if (Number.isNaN(value.getTime())) return 0;
  return Math.max(0, Math.ceil((value.getTime() - now.getTime()) / 86_400_000));
}

function formatBenefitLabel(
  item: NonNullable<PublicScholarshipDto['benefits']>[number],
  fallbackCurrency?: string | null,
): string {
  const primary = item.valueText?.trim() || BENEFIT_TYPE_LABELS[item.benefitTypeCode] || item.benefitTypeCode;
  const amountText =
    item.amount != null && String(item.amount).trim()
      ? `${item.amount} ${item.currency?.isoCode || fallbackCurrency || ''}`.trim()
      : '';
  return [
    primary,
    amountText && !primary.includes(String(item.amount)) ? amountText : '',
    item.durationText?.trim() ?? '',
    item.frequencyCode?.trim() ?? '',
    item.isOptional ? 'اختياري' : '',
  ]
    .filter(Boolean)
    .join(' — ');
}

function normalizeCoverageTier(code: string | null | undefined): string {
  const raw = (code ?? '').trim().toUpperCase();
  if (!raw) return 'DEFAULT';
  if (raw === 'FULL' || raw === 'FULLY_FUNDED' || raw === 'A') return 'FULL';
  if (raw === 'PARTIAL' || raw === 'PARTIALLY_FUNDED' || raw === 'B') return 'PARTIAL';
  return raw;
}

function buildBenefitGroupsFromDto(dto: PublicScholarshipDto): ScholarshipBenefitGroup[] | undefined {
  const covered = (dto.benefits ?? []).filter((item) => item.isCovered !== false);
  if (covered.length === 0) return undefined;
  const grouped = new Map<string, string[]>();
  for (const item of covered) {
    const tier = normalizeCoverageTier(item.coverageTypeCode);
    const label = formatBenefitLabel(item, dto.currency);
    if (!label) continue;
    const list = grouped.get(tier) ?? [];
    list.push(label);
    grouped.set(tier, list);
  }
  if (grouped.size < 2) return undefined;
  const tierMeta = (tier: string): { title: string; badge?: string } => {
    if (tier === 'FULL') return { title: 'مميزات المنحة الكاملة', badge: 'تمويل كامل' };
    if (tier === 'PARTIAL') return { title: 'مميزات المنحة الجزئية', badge: 'تمويل جزئي' };
    return { title: `مزايا التمويل (${tier})` };
  };
  return Array.from(grouped.entries()).map(([tier, items]) => ({
    id: `benefit-tier-${tier.toLowerCase()}`,
    ...tierMeta(tier),
    items,
  }));
}

function buildMajorsByLanguageFromDto(
  dto: PublicScholarshipDto,
  resolvedDegrees: Array<Exclude<DegreeLevel, 'all'>>,
): Scholarship['majorsByLanguage'] | undefined {
  const result: NonNullable<Scholarship['majorsByLanguage']> = {};
  const degreeKeys = [...new Set(
    resolvedDegrees
      .map((d) => DEGREE_TO_MAJOR_KEY[d])
      .filter((k): k is MajorDegreeKey => Boolean(k)),
  )];

  const pairs = dto.fundedProgramPairs ?? [];
  if (pairs.length > 0) {
    const byDegree = new Map<MajorDegreeKey, Map<string, ScholarshipLanguageMajorGroup>>();
    for (const pair of pairs) {
      const pairDegrees = normalizeDegreeLevels(pair.degreeLabel ?? '')
        .map((d) => DEGREE_TO_MAJOR_KEY[d])
        .filter((k): k is MajorDegreeKey => Boolean(k));
      const targetKeys: MajorDegreeKey[] = pairDegrees.length
        ? pairDegrees
        : degreeKeys.length
          ? [degreeKeys[0]]
          : ['bachelor'];
      const langs = pair.studyLanguages?.length
        ? pair.studyLanguages.map((l) => resolveLanguageTrack(l.name))
        : [{ id: 'default', languageLabel: 'التخصصات المتاحة', short: '' }];
      for (const degKey of targetKeys) {
        let langMap = byDegree.get(degKey);
        if (!langMap) {
          langMap = new Map();
          byDegree.set(degKey, langMap);
        }
        for (const lang of langs) {
          let group = langMap.get(lang.id);
          if (!group) {
            group = {
              id: `${degKey}-${lang.id}`,
              languageLabel: lang.languageLabel,
              badge: lang.badge,
              majors: [],
            };
            langMap.set(lang.id, group);
          }
          const label = (pair.majorLabel || pair.programName || '').trim();
          const alreadyListed = pair.majorId
            ? group.majors.some((m) => m.majorId === pair.majorId)
            : group.majors.some((m) => m.majorId === '' && m.label.localeCompare(label) === 0);
          if (label && !alreadyListed) {
            group.majors.push({ label, majorId: pair.majorId });
          }
        }
      }
    }
    for (const [degKey, langMap] of byDegree.entries()) {
      const groups = Array.from(langMap.values()).filter((g) => g.majors.length > 0);
      if (groups.length > 0) result[degKey] = groups;
    }
    if (Object.keys(result).length > 0) return result;
  }

  const options = dto.publishedStudyOptions ?? [];
  if (options.length > 0 && degreeKeys.length > 0) {
    for (const degKey of degreeKeys) {
      const groups: ScholarshipLanguageMajorGroup[] = options.map((opt) => {
        const track = resolveLanguageTrack(opt.language);
        return {
          id: `${degKey}-${track.id}`,
          languageLabel: track.languageLabel,
          badge: opt.institution ? `${track.badge ? `${track.badge} — ` : ''}${opt.institution}` : track.badge,
          majors: opt.programs.map((label) => ({ label })),
        };
      }).filter((g) => g.majors.length > 0);
      if (groups.length > 0) result[degKey] = groups;
    }
    if (Object.keys(result).length > 0) return result;
  }

  return undefined;
}

const SCHOLARSHIP_COVER_IMAGES_BY_COUNTRY: Array<{ match: RegExp; url: string }> = [
  { match: /أستراليا|استراليا|australia/i, url: 'https://images.unsplash.com/photo-1523482580672-f109ba8cb9be?auto=format&fit=crop&w=800&q=80' },
  { match: /المملكة المتحدة|بريطانيا|إنجلترا|united kingdom|uk|britain|england|london|oxford|imperial/i, url: 'https://images.unsplash.com/photo-1513635269975-59663e0ac1ad?auto=format&fit=crop&w=800&q=80' },
  { match: /الصين|china|beijing|shanghai|tsinghua|csc/i, url: 'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?auto=format&fit=crop&w=800&q=80' },
  { match: /ألمانيا|المانيا|germany|daad|berlin|munich/i, url: 'https://images.unsplash.com/photo-1467269204594-9661b134dd2b?auto=format&fit=crop&w=800&q=80' },
  { match: /تركيا|turkey|türkiye|istanbul/i, url: 'https://images.unsplash.com/photo-1524231757912-21f4fe3a7200?auto=format&fit=crop&w=800&q=80' },
  { match: /الولايات المتحدة|أمريكا|امريكا|united states|usa|america/i, url: 'https://images.unsplash.com/photo-1562774053-701939374585?auto=format&fit=crop&w=800&q=80' },
  { match: /كندا|canada|toronto|vancouver/i, url: 'https://images.unsplash.com/photo-1517935706615-2717063c2225?auto=format&fit=crop&w=800&q=80' },
  { match: /إندونيسيا|اندونيسيا|indonesia|jakarta/i, url: 'https://images.unsplash.com/photo-1537996194471-e657df975ab4?auto=format&fit=crop&w=800&q=80' },
  { match: /ماليزيا|malaysia|kuala lumpur/i, url: 'https://images.unsplash.com/photo-1596422846543-75c6fc197f07?auto=format&fit=crop&w=800&q=80' },
  { match: /فرنسا|france|paris/i, url: 'https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=800&q=80' },
  { match: /اليابان|japan|tokyo/i, url: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?auto=format&fit=crop&w=800&q=80' },
  { match: /كوريا|korea|seoul/i, url: 'https://images.unsplash.com/photo-1517154421773-0529f29ea451?auto=format&fit=crop&w=800&q=80' },
  { match: /السعودية|الإمارات|قطر|الكويت|saudi|uae|qatar|dubai/i, url: 'https://images.unsplash.com/photo-1518684079-3c830dcef090?auto=format&fit=crop&w=800&q=80' },
  { match: /إيطاليا|ايطاليا|italy|rome|milan/i, url: 'https://images.unsplash.com/photo-1525874684015-58379d421a52?auto=format&fit=crop&w=800&q=80' },
  { match: /سويسرا|هولندا|السويد|أوروبا|switzerland|netherlands|sweden|europe/i, url: 'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=800&q=80' },
];

const SCHOLARSHIP_FALLBACK_IMAGES = [
  'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1523050854058-8df90110c9f1?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=800&q=80',
  'https://images.unsplash.com/photo-1523240795612-9a054b0db644?auto=format&fit=crop&w=800&q=80',
];

function resolveScholarshipCoverImage(dto: PublicScholarshipDto, countryLabel: string): string {
  const direct = (dto as { image?: { url?: string } | null; imageUrl?: string; coverImageUrl?: string });
  const explicitUrl = direct.image?.url || direct.imageUrl || direct.coverImageUrl;
  if (typeof explicitUrl === 'string' && explicitUrl.trim()) return explicitUrl.trim();
  const haystack = `${countryLabel} ${dto.displayName ?? ''} ${dto.officialEnglishName ?? ''} ${dto.providerName ?? ''}`;
  for (const entry of SCHOLARSHIP_COVER_IMAGES_BY_COUNTRY) {
    if (entry.match.test(haystack)) return entry.url;
  }
  const seed = (dto.slug || dto.publicId || 'scholarship').split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return SCHOLARSHIP_FALLBACK_IMAGES[seed % SCHOLARSHIP_FALLBACK_IMAGES.length];
}

/**
 * Maps only owner-published P12 data. Canonical relationship IDs are retained;
 * no synthetic university/program/test identities are generated from labels.
 */
export function mapPublicScholarshipDto(dto: PublicScholarshipDto, now = new Date()): Scholarship {
  const legacyUniversities = toTextList(dto.targetUniversities);
  const legacyFields = toTextList(dto.eligibleMajorsOrFields);
  const canonicalUniversityLinks = (dto.universityLinks ?? []).filter((link) => Boolean(link.universityId));
  const canonicalMajorTargets = (dto.majorTargets ?? []).filter((target) => Boolean(target.majorId));
  const hasProgramProjection = dto.fundedProgramPairs !== undefined;
  const pairDegrees = (dto.fundedProgramPairs ?? []).flatMap((pair) =>
    normalizeDegreeLevels(pair.degreeLabel ?? ''),
  );
  const targetDegrees = (dto.degreeTargets ?? []).flatMap((target) =>
    normalizeDegreeLevels(target.degreeLevel?.canonicalCode ?? target.sourceLabel ?? ''),
  );
  const canonicalDegrees = hasProgramProjection
    ? (pairDegrees.length > 0 ? pairDegrees : targetDegrees)
    : targetDegrees;
  const legacyDegrees = hasProgramProjection ? [] : normalizeDegreeLevels(dto.degreeLevel ?? '');
  const resolvedDegrees = [...new Set([...canonicalDegrees, ...legacyDegrees])];
  const deadline = dto.applicationDeadline ?? '';
  const deadlineDate = deadline ? new Date(deadline) : null;
  const isClosed = deadlineDate !== null && !Number.isNaN(deadlineDate.getTime()) && deadlineDate < now;
  const docItems = (dto.requiredDocumentItems ?? [])
    .map((item) => [item.displayName, item.description].filter(Boolean).join(' — '))
    .filter(Boolean);
  const docNames = (dto.requiredDocumentItems ?? []).map((item) => item.displayName).filter(Boolean);
  const eligibility = (dto.eligibilityItems ?? [])
    .map((item) => item.valueText)
    .filter((item): item is string => Boolean(item));
  const requiredTests = [
    ...new Map(
      [
        ...(dto.eligibilityItems ?? []).filter((item) => item.isRequired !== false && Boolean(item.internationalTestId))
          .map((item) => ({
            internationalTestId: item.internationalTestId!,
            valueText: (item as { internationalTestName?: string }).internationalTestName || item.valueText,
            kind: 'EXAM',
          })),
        ...(dto.requiredDocumentItems ?? [])
          .filter((item) => item.isRequired !== false && Boolean(item.internationalTestId))
          .map((item) => ({
            internationalTestId: item.internationalTestId!,
            valueText: (item as { internationalTestName?: string }).internationalTestName || item.displayName,
            kind: 'DOCUMENT',
          })),
      ].map((item) => [item.internationalTestId, item]),
    ).values(),
  ];
  const benefitLabels = (dto.benefits ?? [])
    .filter((item) => item.isCovered !== false)
    .map((item) => formatBenefitLabel(item, dto.currency))
    .filter(Boolean);
  const benefitGroups = buildBenefitGroupsFromDto(dto);
  const majorsByLanguage = buildMajorsByLanguageFromDto(dto, resolvedDegrees);
  const participatingUniversities = canonicalUniversityLinks.map((link) => ({
    id: link.universityId as string,
    name: link.sourceLabel ?? 'جامعة مرتبطة',
    nameEn: link.sourceLabel ?? 'Linked university',
  }));
  const universityLabel = participatingUniversities[0]?.name ?? legacyUniversities[0] ?? dto.providerName ?? dto.sponsorName ?? '';
  const optionPrograms = (dto.publishedStudyOptions ?? []).flatMap((opt) => opt.programs);
  const fields = hasProgramProjection
    ? ((dto.fundedProgramPairs ?? []).length > 0
        ? (dto.fundedProgramPairs ?? []).map((pair) => pair.majorLabel || pair.majorId)
        : optionPrograms.length > 0
          ? optionPrograms
          : canonicalMajorTargets.map((target) => target.sourceLabel ?? target.majorId ?? '').filter(Boolean))
    : canonicalMajorTargets.map((target) => target.sourceLabel ?? target.majorId ?? '').filter(Boolean);

  const optionLanguages = [
    ...new Set(
      [
        ...(dto.publishedStudyOptions ?? []).map((opt) => resolveLanguageTrack(opt.language).short),
        ...(dto.fundedProgramPairs ?? []).flatMap((pair) =>
          (pair.studyLanguages ?? []).map((l) => resolveLanguageTrack(l.name).short),
        ),
      ].filter(Boolean),
    ),
  ];
  const rawStudyLanguage = dto.studyLanguageSourceLabel?.trim() || dto.studyLanguage?.trim() || '';
  const studyLanguageLabel = rawStudyLanguage || (optionLanguages.length ? optionLanguages.join(' / ') : undefined);
  const degreesShortLabel = resolvedDegrees.length ? resolvedDegrees.join(' • ') : undefined;
  const legacyDocList = toLineList(dto.requiredDocuments);
  const requiredDocumentsList = docItems.length ? docItems : legacyDocList.length ? legacyDocList : undefined;

  const importantNotes =
    dto.importantNotes && dto.importantNotes.length > 0
      ? dto.importantNotes.map((text) => ({ label: '', text }))
      : dto.notes?.trim()
        ? dto.notes
            .split(/\r?\n/)
            .map((line) => line.replace(/^\s*(?:[-•*]|\d+[.)،-])\s*/, '').trim())
            .filter(Boolean)
            .map((text) => ({ label: '', text }))
        : undefined;

  return {
    id: dto.slug,
    publicId: dto.publicId,
    slug: dto.slug,
    countryReferenceId: dto.countryReferenceId,
    title: dto.localizedNames?.ar || dto.displayName,
    publishedData: dto,
    titleEn: dto.officialEnglishName || dto.localizedNames?.en || dto.canonicalName,
    country: dto.studyCountryLabel ?? dto.studyCountry ?? dto.countrySourceLabel ?? '',
    countryEn: dto.studyCountryLabel ?? dto.studyCountry ?? dto.countrySourceLabel ?? '',
    countryFlag: '',
    university: universityLabel,
    universityEn: universityLabel,
    donorName: dto.providerName || dto.sponsorName || undefined,
    studyLanguageLabel,
    degreesShortLabel,
    degreeLevel: resolvedDegrees,
    fundingType: ['BOTH', 'MIXED', 'FULL_AND_PARTIAL'].includes(dto.fundingTypeCode || '')
      ? 'تمويل كامل / جزئي'
      : dto.isFullyFunded || ['FULL', 'FULLY_FUNDED'].includes(dto.fundingTypeCode || '')
        ? 'تمويل كامل'
        : ['PARTIAL', 'PARTIALLY_FUNDED', 'TUITION_WAIVER', 'STIPEND'].includes(dto.fundingTypeCode || '')
          ? 'تمويل جزئي'
          : dto.fundingCoverage || dto.fundingTypeCode || 'غير محدد',
    financialCoverage: benefitLabels.length ? benefitLabels : toTextList(dto.coverageDetails),
    ...(benefitGroups ? { benefitGroups } : {}),
    ...(majorsByLanguage ? { majorsByLanguage } : {}),
    ...(requiredDocumentsList ? { requiredDocumentsList } : {}),
    ...(importantNotes ? { importantNotes } : {}),
    deadline:
      dto.deadlineText?.trim() ||
      (deadlineDate && !Number.isNaN(deadlineDate.getTime()) ? deadline.slice(0, 10) : deadline) ||
      '',
    daysLeft: daysUntil(deadline, now),
    featured: false,
    tag: 'منحة منشورة',
    imageUrl: resolveScholarshipCoverImage(dto, dto.studyCountryLabel ?? dto.studyCountry ?? dto.countrySourceLabel ?? ''),
    field: (hasProgramProjection || fields.length ? [...new Set(fields)] : legacyFields).join('، '),
    requirements: docNames.length ? [...docNames, ...eligibility] : eligibility.length ? eligibility : toLineList(dto.eligibilityCriteria),
    description: dto.description || dto.coverageDetails || dto.eligibilityCriteria || '',
    applicationUrl: dto.applicationLink ?? dto.applicationUrl ?? dto.officialSourceUrl ?? '',
    withoutIelts: null,
    status: deadlineDate && !Number.isNaN(deadlineDate.getTime()) ? isClosed ? 'مغلقة' : 'مفتوحة الآن'
        : dto.applicationStatusLabel === 'مغلقة' ? 'مغلقة'
        : dto.applicationStatusLabel?.includes('متاح') || dto.applicationStatusLabel?.includes('مفتوح') || dto.deadlineType === 'OPEN_ALL_YEAR' ? 'مفتوحة الآن'
        : undefined,
    participatingUniversities,
    requiredExams: requiredTests.map((item) => ({
      id: item.internationalTestId as string,
      name: item.valueText ?? 'اختبار مطلوب',
      nameEn: item.valueText ?? 'Required test',
    })),
  };
}

/** Reads the published Phase 12 projection without any prototype-data fallback. */
export async function loadPublishedScholarships(): Promise<Scholarship[]> {
  const items: PublicScholarshipDto[] = [];
  let cursor: string | undefined;
  for (let guard = 0; guard < 10000; guard += 1) {
    const page = await ApiClient.getScholarships({ cursor, limit: 100 });
    items.push(...page.data);
    if (!page.hasMore || !page.nextCursor) break;
    if (page.nextCursor === cursor) throw new Error('PUBLIC_SCHOLARSHIP_CURSOR_DID_NOT_ADVANCE');
    cursor = page.nextCursor;
  }
  return items.map((item) => mapPublicScholarshipDto(item));
}
