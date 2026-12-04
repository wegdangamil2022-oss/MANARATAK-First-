import type { PublicScholarshipDto } from '../../../api/client';
import type {
  Scholarship,
  ScholarshipBenefitGroup,
  ScholarshipExamRef,
  ScholarshipImportantNote,
  ScholarshipLanguageMajorGroup,
  ScholarshipMajorItem,
  ScholarshipUniversityRef,
} from '../types';
import { resolveLanguageTrack } from '../publicScholarshipDataSource';

export type MajorDegreeKey = 'bachelor' | 'master' | 'phd' | 'fellowship' | 'general';

export interface QuickInfoCard {
  id: 'country' | 'degrees' | 'deadline' | 'fundingType' | 'studyLanguage' | 'donorType' | 'academicYear' | 'status';
  label: string;
  value: string;
  clickableCountryId?: string;
}

export interface MajorLanguageGroupView {
  id: string;
  languageLabel: string;
  badge?: string;
  showHeader: boolean;
  majors: ScholarshipMajorItem[];
}

export interface MajorDegreeTabView {
  id: MajorDegreeKey;
  label: string;
  groups: MajorLanguageGroupView[];
}

export interface DocumentItemView {
  key: string;
  name: string;
  testId?: string | null;
}

export interface RequirementItemView {
  key: string;
  text: string;
  testId?: string | null;
}

export interface SimilarScholarshipCardView {
  id: string;
  title: string;
  country: string;
  countryFlag: string;
  fundingLabel: string;
  degreesLabel: string;
  deadline: string;
}

export interface ScholarshipDetailViewModel {
  heroTitle: string;
  heroTitleEn: string | null;
  hasUnavailableRequirements: boolean;
  donorCard: {
    name: string;
    nameEn: string | null;
    officialLabel: string;
  } | null;
  quickInfoCards: QuickInfoCard[];
  overview: string | null;
  benefits:
    | {
        mode: 'grouped';
        groups: ScholarshipBenefitGroup[];
        extras: string[];
      }
    | {
        mode: 'flat';
        items: string[];
        prose?: string;
        extras: string[];
      }
    | null;
  majors: {
    showDegreeTabs: boolean;
    tabs: MajorDegreeTabView[];
    notes?: string[];
  } | null;
  participatingUniversities: ScholarshipUniversityRef[] | null;
  requirements: RequirementItemView[] | null;
  documentsAndExams: {
    documents: DocumentItemView[];
    exams: ScholarshipExamRef[];
  } | null;
  importantNotes: ScholarshipImportantNote[] | null;
  relatedArticles: NonNullable<Scholarship['relatedArticles']> | null;
  application: {
    officialUrl: string | null;
    officialSourceUrl: string | null;
    applicationMethod: string | null;
    isPublishedLive: boolean;
    opportunitySlug: string;
  };
  similarScholarships: SimilarScholarshipCardView[] | null;
}

const BENEFIT_TYPE_KEY_MAP: Record<string, string> = {
  TUITION: 'public_published_tuition_fees',
  TUITION_FEES: 'public_published_tuition_fees',
  STIPEND: 'public_published_stipend_or_allowance',
  ACCOMMODATION: 'public_published_accommodation',
  HEALTH_INSURANCE: 'public_published_health_insurance',
  TRAVEL: 'public_published_travel',
  LIVING_ALLOWANCE: 'public_published_living_allowance',
};

const DEGREE_TAB_ORDER: Array<Exclude<MajorDegreeKey, 'general'>> = [
  'bachelor',
  'master',
  'phd',
  'fellowship',
];

function safeHttpUrl(url: string | null | undefined): string | null {
  const trimmed = url?.trim();
  if (!trimmed || !/^https?:\/\//i.test(trimmed)) return null;
  return trimmed;
}

function splitListText(value: string | null | undefined): string[] {
  if (!value) return [];
  const trimmed = value.trim();
  if (!trimmed) return [];
  const rawParts = /\r?\n/.test(trimmed) ? trimmed.split(/\r?\n/) : trimmed.split(/[;؛]/);
  return rawParts
    .map((item) => item.replace(/^\s*(?:[-•*]|\d+[.)،-])\s*/, '').trim())
    .filter(Boolean);
}

function formatCanonicalAmount(
  value?: string | null,
  currency?: string | null,
  locale: 'ar' | 'en' = 'ar',
): string | undefined {
  if (!value || !currency || !/^-?\d+$/.test(value)) return undefined;
  try {
    const digits =
      new Intl.NumberFormat(locale, { style: 'currency', currency }).resolvedOptions()
        .maximumFractionDigits ?? 2;
    const amount = BigInt(value);
    const sign = amount < 0n ? '-' : '';
    const absolute = amount < 0n ? -amount : amount;
    const divisor = 10n ** BigInt(digits);
    const fraction = digits ? `.${(absolute % divisor).toString().padStart(digits, '0')}` : '';
    return `${sign}${new Intl.NumberFormat(locale).format(absolute / divisor)}${fraction} ${currency}`;
  } catch {
    return undefined;
  }
}

function translateDegreeLabel(
  key: MajorDegreeKey,
  publicT: (key: string) => string,
  language: 'ar' | 'en',
): string {
  if (key === 'bachelor') return publicT('public_bachelors');
  if (key === 'master') return publicT('public_masters');
  if (key === 'phd') return publicT('public_doctorate');
  if (key === 'fellowship') return publicT('public_fellowships');
  return language === 'ar' ? 'البرامج والتخصصات' : 'Programs & Majors';
}

const CONCISE_LANGUAGE_RULES: Array<{ re: RegExp; ar: string; en: string }> = [
  { re: /إنجليز|انجليز|\benglish\b/i, ar: 'الإنجليزية', en: 'English' },
  { re: /إندونيس|اندونيس|البهاسا|\bindonesian\b/i, ar: 'الإندونيسية', en: 'Indonesian' },
  { re: /صين|\bchinese\b|\bmandarin\b/i, ar: 'الصينية', en: 'Chinese' },
  { re: /ألمان|المان|\bgerman\b/i, ar: 'الألمانية', en: 'German' },
  { re: /فرنس|\bfrench\b/i, ar: 'الفرنسية', en: 'French' },
  { re: /يابان|\bjapanese\b/i, ar: 'اليابانية', en: 'Japanese' },
  { re: /كور|\bkorean\b/i, ar: 'الكورية', en: 'Korean' },
  { re: /إيطال|ايطال|\bitalian\b/i, ar: 'الإيطالية', en: 'Italian' },
  { re: /إسبان|اسبان|\bspanish\b/i, ar: 'الإسبانية', en: 'Spanish' },
  { re: /ترك|\bturkish\b/i, ar: 'التركية', en: 'Turkish' },
  { re: /عربي|\barabic\b/i, ar: 'العربية', en: 'Arabic' },
  { re: /روس|\brussian\b/i, ar: 'الروسية', en: 'Russian' },
  { re: /مجر|\bhungarian\b/i, ar: 'المجرية', en: 'Hungarian' },
  { re: /هولند|\bdutch\b/i, ar: 'الهولندية', en: 'Dutch' },
  { re: /سويد|\bswedish\b/i, ar: 'السويدية', en: 'Swedish' },
  { re: /نرويج|\bnorwegian\b/i, ar: 'النرويجية', en: 'Norwegian' },
  { re: /دنمارك|دانمارك|\bdanish\b/i, ar: 'الدنماركية', en: 'Danish' },
  { re: /فنلند|\bfinnish\b/i, ar: 'الفنلندية', en: 'Finnish' },
  { re: /بولند|\bpolish\b/i, ar: 'البولندية', en: 'Polish' },
  { re: /تشيك|\bczech\b/i, ar: 'التشيكية', en: 'Czech' },
  { re: /برتغال|\bportuguese\b/i, ar: 'البرتغالية', en: 'Portuguese' },
  { re: /ماليز|ملايو|\bmalay\b/i, ar: 'الماليزية', en: 'Malay' },
  { re: /يونان|\bgreek\b/i, ar: 'اليونانية', en: 'Greek' },
  { re: /رومان|\bromanian\b/i, ar: 'الرومانية', en: 'Romanian' },
  { re: /تايلاند|\bthai\b/i, ar: 'التايلاندية', en: 'Thai' },
];

function formatConciseStudyLanguage(raw: string, language: 'ar' | 'en' = 'ar'): string {
  const cleaned = raw.trim().replace(/[.،؛:]+$/g, '').trim();
  if (!cleaned) return '';
  const found: Array<{ idx: number; label: string }> = [];
  for (const rule of CONCISE_LANGUAGE_RULES) {
    const m = cleaned.match(rule.re);
    if (m && m.index !== undefined) {
      found.push({ idx: m.index, label: language === 'en' ? rule.en : rule.ar });
    }
  }
  if (found.length > 0) {
    // Preserve the order languages appear in the source label (primary language first!)
    found.sort((a, b) => a.idx - b.idx);
    const unique = [...new Set(found.map((f) => f.label))];
    return unique.slice(0, 3).join(' / ');
  }
  // Fallback: strip explanatory clauses after punctuation or qualifiers so it never overflows mobile boxes
  const short = cleaned
    .split(/[،؛(—-]|(?:\s+(?:وفق|بحسب|أساسًا|اساسا|مع\s+توافر|حيث|اعتمادًا))/)[0]
    ?.trim()
    .replace(/^(?:اللغة|لغة)\s+/, '')
    .trim();
  return short || cleaned;
}

function deriveLanguageLabel(
  scholarship: Scholarship,
  dto: PublicScholarshipDto | undefined,
  language: 'ar' | 'en' = 'ar',
): string {
  const rawPrimary =
    scholarship.studyLanguageLabel?.trim() ||
    dto?.studyLanguageSourceLabel?.trim() ||
    dto?.studyLanguage?.trim() ||
    '';
  if (rawPrimary) return formatConciseStudyLanguage(rawPrimary, language);

  const fromOptions = (dto?.publishedStudyOptions ?? [])
    .map((opt) => resolveLanguageTrack(opt.language).short)
    .filter(Boolean);
  const fromPairs = (dto?.fundedProgramPairs ?? [])
    .flatMap((pair) => pair.studyLanguages ?? [])
    .map((l) => resolveLanguageTrack(l.name).short)
    .filter(Boolean);
  const fromMajors: string[] = [];
  if (scholarship.majorsByLanguage) {
    for (const groups of Object.values(scholarship.majorsByLanguage)) {
      for (const g of groups ?? []) {
        if (g.id.endsWith('-en') || g.id === 'en') fromMajors.push('الإنجليزية');
        else if (g.id.endsWith('-zh') || g.id === 'zh') fromMajors.push('الصينية');
        else if (g.id.endsWith('-ar') || g.id === 'ar') fromMajors.push('العربية');
        else if (g.id.endsWith('-tr') || g.id === 'tr') fromMajors.push('التركية');
        else if (g.id.endsWith('-de') || g.id === 'de') fromMajors.push('الألمانية');
        else if (g.id.endsWith('-fr') || g.id === 'fr') fromMajors.push('الفرنسية');
      }
    }
  }
  const unique = [...new Set([...fromOptions, ...fromPairs, ...fromMajors])];
  return unique.join(' / ');
}

function buildMajorsSection(
  scholarship: Scholarship,
  dto: PublicScholarshipDto | undefined,
  publicT: (key: string) => string,
  language: 'ar' | 'en',
): ScholarshipDetailViewModel['majors'] {
  const tabs: MajorDegreeTabView[] = [];

  const toGroupViews = (groups: ScholarshipLanguageMajorGroup[], explicitSingleHeader = true): MajorLanguageGroupView[] => {
    const valid = groups
      .map((g) => ({
        ...g,
        majors: g.majors.filter((m) => m.label.trim().length > 0),
      }))
      .filter((g) => g.majors.length > 0);
    if (!valid.length) return [];
    return valid.map((g) => ({
      id: g.id,
      languageLabel: g.languageLabel,
      badge: g.badge,
      showHeader:
        valid.length >= 2 ||
        (explicitSingleHeader &&
          g.id !== 'default' &&
          !g.id.endsWith('-default') &&
          Boolean(g.languageLabel?.trim()) &&
          g.languageLabel !== 'التخصصات المتاحة'),
      majors: g.majors,
    }));
  };

  if (scholarship.majorsByLanguage) {
    for (const key of DEGREE_TAB_ORDER) {
      const rawGroups = scholarship.majorsByLanguage[key];
      if (!rawGroups?.length) continue;
      const groups = toGroupViews(rawGroups);
      if (groups.length > 0) {
        tabs.push({
          id: key,
          label: translateDegreeLabel(key, publicT, language),
          groups,
        });
      }
    }
  }

  if (!tabs.length && dto?.publishedStudyOptions?.length) {
    const groups = toGroupViews(
      dto.publishedStudyOptions.map((opt) => {
        const track = resolveLanguageTrack(opt.language);
        return {
          id: track.id,
          languageLabel: track.languageLabel,
          badge: opt.institution ? `${track.badge ? `${track.badge} — ` : ''}${opt.institution}` : track.badge,
          majors: opt.programs.map((label) => ({ label })),
        };
      }),
    );
    if (groups.length > 0) {
      tabs.push({
        id: 'general',
        label: translateDegreeLabel('general', publicT, language),
        groups,
      });
    }
  }

  const cleanMajorLabel = (raw: string) => raw.trim().replace(/[.،؛:]+$/g, '').trim();
  const majorDedupKey = (raw: string) =>
    cleanMajorLabel(raw)
      .toLowerCase()
      .replace(/[أإآ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ');

  const resolvedMajorIdByKey = new Map<string, string>();
  for (const m of dto?.majorTargets ?? []) {
    if (!m.majorId) continue;
    const lbl = cleanMajorLabel(m.sourceLabel || '');
    if (lbl) resolvedMajorIdByKey.set(majorDedupKey(lbl), m.majorId);
  }

  const structureNotes = (dto?.majorStructure?.notes ?? [])
    .map((n) => n.trim())
    .filter(Boolean);

  if (!tabs.length && dto?.majorStructure?.tabs?.length) {
    for (const rawTab of dto.majorStructure.tabs) {
      const tabMajorIdByKey = new Map<string, string>();
      if (rawTab.majorIds) {
        for (const [k, v] of Object.entries(rawTab.majorIds)) {
          if (v) tabMajorIdByKey.set(majorDedupKey(k), v);
        }
      }
      const groups: MajorLanguageGroupView[] = rawTab.groups
        .map((g, gIdx) => {
          const seen = new Set<string>();
          const items: ScholarshipMajorItem[] = [];
          for (const rawM of g.majors) {
            const label = cleanMajorLabel(rawM);
            if (!label) continue;
            const k = majorDedupKey(label);
            if (seen.has(k)) continue;
            seen.add(k);
            items.push({
              label,
              majorId: rawTab.majorIds?.[rawM] || tabMajorIdByKey.get(k) || resolvedMajorIdByKey.get(k),
            });
          }
          return {
            id: `${rawTab.degreeKey}-${g.languageId || gIdx}`,
            languageLabel: g.languageLabel || '',
            showHeader: Boolean(g.showHeader && g.languageLabel?.trim()) || rawTab.groups.length >= 2,
            majors: items,
          };
        })
        .filter((g) => g.majors.length > 0);
      if (groups.length > 0) {
        tabs.push({
          id: rawTab.degreeKey,
          label: rawTab.degreeLabel || translateDegreeLabel(rawTab.degreeKey, publicT, language),
          groups,
        });
      }
    }
  }

  if (!tabs.length && (dto?.majorTargets?.length || dto?.eligibleMajorsOrFields)) {
    const items: ScholarshipMajorItem[] = [];
    const seen = new Set<string>();

    for (const m of dto?.majorTargets ?? []) {
      const label = cleanMajorLabel(m.sourceLabel || m.majorId || '');
      if (!label) continue;
      const key = majorDedupKey(label);
      if (seen.has(key)) continue;
      seen.add(key);
      items.push({
        label,
        majorId: m.majorId || undefined,
      });
    }
    if (dto?.eligibleMajorsOrFields) {
      const rawList = Array.isArray(dto.eligibleMajorsOrFields)
        ? dto.eligibleMajorsOrFields
        : splitListText(dto.eligibleMajorsOrFields);
      for (const rawLabel of rawList) {
        const label = cleanMajorLabel(rawLabel);
        if (!label) continue;
        const key = majorDedupKey(label);
        if (seen.has(key)) continue;
        seen.add(key);
        items.push({ label, majorId: resolvedMajorIdByKey.get(key) });
      }
    }
    if (items.length > 0) {
      tabs.push({
        id: 'general',
        label: translateDegreeLabel('general', publicT, language),
        groups: [
          {
            id: 'default',
            languageLabel: '',
            showHeader: false,
            majors: items,
          },
        ],
      });
    }
  }

  if (!tabs.length && !structureNotes.length) return null;
  return {
    showDegreeTabs: tabs.length >= 2,
    tabs,
    ...(structureNotes.length > 0 ? { notes: structureNotes } : {}),
  };
}

function buildBenefitsSection(
  scholarship: Scholarship,
  dto: PublicScholarshipDto | undefined,
  publicT: (key: string) => string,
  language: 'ar' | 'en',
): ScholarshipDetailViewModel['benefits'] {
  const extras: string[] = [];
  if (dto?.fundingAmount && dto?.currency) extras.push(`${dto.fundingAmount} ${dto.currency}`);
  const canonicalAmount = formatCanonicalAmount(dto?.amountMinorUnits, dto?.amountCurrencyCode, language);
  if (canonicalAmount) extras.push(canonicalAmount);
  if (dto?.duration?.trim()) extras.push(dto.duration.trim());

  const sourceBenefitGroups = (dto?.benefitGroups ?? [])
    .map((group) => ({
      ...group,
      items: group.items.map((item) => item.trim()).filter(Boolean),
    }))
    .filter((group) => group.title.trim() && group.items.length > 0);

  if (sourceBenefitGroups.length >= 2) {
    return { mode: 'grouped', groups: sourceBenefitGroups, extras };
  }

  const validGroups = (scholarship.benefitGroups ?? [])
    .map((group) => ({
      ...group,
      items: group.items.map((item) => item.trim()).filter(Boolean),
    }))
    .filter((group) => group.items.length > 0);

  if (validGroups.length >= 2) {
    return { mode: 'grouped', groups: validGroups, extras };
  }

  if (validGroups.length === 1) {
    return { mode: 'flat', items: validGroups[0].items, extras };
  }

  const coverageItems = (scholarship.financialCoverage ?? []).map((item) => item.trim()).filter(Boolean);
  if (coverageItems.length > 0) {
    return { mode: 'flat', items: coverageItems, extras };
  }

  if (dto?.benefits?.length) {
    const items = dto.benefits
      .map((item) => {
        const key = BENEFIT_TYPE_KEY_MAP[item.benefitTypeCode];
        const base = item.valueText?.trim() || (key ? publicT(key) : item.benefitTypeCode);
        return [
          base,
          item.amount != null && String(item.amount).trim()
            ? `${item.amount} ${item.currency?.isoCode || dto.currency || ''}`.trim()
            : '',
          item.durationText?.trim() ?? '',
          item.frequencyCode?.trim() ?? '',
          item.isOptional ? publicT('public_published_optional') : '',
          item.isCovered === false ? publicT('public_published_not_covered') : '',
          item.notes?.trim() ?? '',
        ]
          .filter(Boolean)
          .join(' — ');
      })
      .filter(Boolean);
    if (items.length > 0) return { mode: 'flat', items, extras };
  }

  if (dto?.coverageDetails?.trim()) {
    const split = splitListText(dto.coverageDetails);
    if (split.length > 1) return { mode: 'flat', items: split, extras };
    return { mode: 'flat', items: [], prose: dto.coverageDetails.trim(), extras };
  }

  if (extras.length > 0) {
    return { mode: 'flat', items: extras, extras: [] };
  }

  return null;
}

function buildRequirementsSection(
  scholarship: Scholarship,
  dto: PublicScholarshipDto | undefined,
  publicT: (key: string, params?: Record<string, string | number>) => string,
): RequirementItemView[] | null {
  if (dto?.eligibilityItems?.length) {
    const items = dto.eligibilityItems
      .map((item, idx) => {
        const text = [
          item.valueText || item.itemTypeCode,
          item.countryLabel,
          item.countryLabel ? item.operatorCode : undefined,
          item.minimumValue != null ? publicT('public_minimum_value', { v0: item.minimumValue }) : '',
          item.maximumValue != null ? publicT('public_maximum_value', { v0: item.maximumValue }) : '',
          item.isRequired === false ? publicT('public_published_optional') : '',
        ]
          .filter(Boolean)
          .join(' — ');
        return {
          key: item.itemKey || `elig-${idx}`,
          text,
          testId: item.internationalTestId ?? null,
        };
      })
      .filter((item) => item.text.trim().length > 0);
    if (items.length > 0) return items;
  }

  if (dto?.eligibilityCriteria?.trim()) {
    const split = splitListText(dto.eligibilityCriteria);
    if (split.length > 0) {
      return split.map((text, idx) => ({ key: `crit-${idx}`, text }));
    }
  }

  const reqs = (scholarship.requirements ?? []).map((text) => text.trim()).filter(Boolean);
  if (reqs.length > 0) {
    return reqs.map((text, idx) => ({ key: `req-${idx}`, text }));
  }

  return null;
}

function buildDocumentsAndExams(
  scholarship: Scholarship,
  dto: PublicScholarshipDto | undefined,
  publicT: (key: string) => string,
): ScholarshipDetailViewModel['documentsAndExams'] {
  let documents: DocumentItemView[] = [];

  if (dto?.requiredDocumentItems?.length) {
    documents = dto.requiredDocumentItems
      .map((item, idx) => ({
        key: item.documentKey || `doc-${idx}`,
        name: [
          item.displayName,
          item.description,
          item.isRequired === false ? publicT('public_published_optional') : '',
        ]
          .filter(Boolean)
          .join(' — '),
        testId: item.internationalTestId ?? null,
      }))
      .filter((doc) => doc.name.trim().length > 0);
  } else if (scholarship.requiredDocumentsList?.length) {
    documents = scholarship.requiredDocumentsList
      .map((name) => name.trim())
      .filter(Boolean)
      .map((name, idx) => ({ key: `doc-${idx}`, name }));
  } else if (dto?.requiredDocuments?.trim()) {
    documents = splitListText(dto.requiredDocuments).map((name, idx) => ({
      key: `doc-${idx}`,
      name,
    }));
  }

  const exams = (scholarship.requiredExams ?? []).filter((e) => Boolean(e.name?.trim() || e.nameEn?.trim()));
  if (!documents.length && !exams.length) return null;
  return { documents, exams };
}

function buildSimilarScholarships(
  scholarship: Scholarship,
  allScholarships: Scholarship[],
): SimilarScholarshipCardView[] | null {
  const candidates = allScholarships.filter((item) => item.id !== scholarship.id);
  if (!candidates.length) return null;

  const ranked = candidates
    .map((item) => {
      let score = 0;
      if (scholarship.country && item.country === scholarship.country) score += 3;
      if (scholarship.fundingType && item.fundingType === scholarship.fundingType) score += 2;
      if (item.degreeLevel.some((d) => scholarship.degreeLevel.includes(d))) score += 1;
      if (item.featured) score += 1;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map(({ item }) => ({
      id: item.id,
      title: item.title,
      country: item.country || '',
      countryFlag: item.countryFlag || '',
      fundingLabel: item.fundingType && item.fundingType !== 'غير محدد' ? item.fundingType : '',
      degreesLabel: item.degreesShortLabel || item.degreeLevel.join(' • '),
      deadline: item.deadline || '',
    }));

  return ranked.length ? ranked : null;
}

export function buildScholarshipDetailViewModel(
  scholarship: Scholarship,
  allScholarships: Scholarship[] = [],
  language: 'ar' | 'en' = 'ar',
  publicT: (key: string, params?: Record<string, string | number>) => string = (k) => k,
): ScholarshipDetailViewModel {
  const dto = scholarship.publishedData;
  const heroTitle = scholarship.title?.trim() || dto?.displayName?.trim() || '';
  const rawTitleEn =
    dto?.officialEnglishName?.trim() ||
    scholarship.titleEn?.trim() ||
    dto?.canonicalName?.trim() ||
    '';
  const heroTitleEn =
    rawTitleEn && rawTitleEn.toLowerCase() !== heroTitle.toLowerCase() ? rawTitleEn : null;

  const donorName =
    scholarship.donorName?.trim() ||
    dto?.providerName?.trim() ||
    dto?.sponsorName?.trim() ||
    scholarship.university?.trim() ||
    '';
  const rawDonorEn = scholarship.donorNameEn?.trim() || scholarship.universityEn?.trim() || '';
  const donorNameEn =
    rawDonorEn && rawDonorEn.toLowerCase() !== donorName.toLowerCase() ? rawDonorEn : null;

  const countryName =
    (scholarship.country || dto?.studyCountryLabel || dto?.studyCountry || dto?.countrySourceLabel || '').trim();
  const degreesText =
    scholarship.degreesShortLabel?.trim() ||
    (scholarship.degreeLevel.length ? scholarship.degreeLevel.join(' • ') : '') ||
    (dto?.degreeTargets ?? [])
      .map((d) => d.sourceLabel || (language === 'ar' ? d.degreeLevel?.nameAr : d.degreeLevel?.nameEn) || d.degreeLevel?.canonicalCode)
      .filter(Boolean)
      .join(' • ');
  const deadlineText =
    scholarship.deadline?.trim() ||
    dto?.deadlineText?.trim() ||
    (dto?.deadlineType === 'OPEN_ALL_YEAR'
      ? publicT('public_applications_accepted_throughout_the_year')
      : '');
  const fundingText =
    scholarship.fundingType?.trim() &&
    !['غير محدد', 'غير محددة', 'not specified'].includes(scholarship.fundingType.trim().toLowerCase())
      ? scholarship.fundingType.trim()
      : '';
  const studyLanguageText = deriveLanguageLabel(scholarship, dto, language);

  // Strictly display only the 5 core summary boxes (country, degrees, fundingType, studyLanguage, deadline).
  // Never add academicYear, status, or duplicate donorType into the summary grid.
  const quickInfoCards: QuickInfoCard[] = [];
  if (countryName) {
    quickInfoCards.push({
      id: 'country',
      label: publicT('public_study_country'),
      value: countryName,
      clickableCountryId: scholarship.countryReferenceId || dto?.countryReferenceId || undefined,
    });
  }
  if (degreesText) {
    quickInfoCards.push({
      id: 'degrees',
      label: publicT('public_degrees'),
      value: degreesText,
    });
  }
  if (fundingText) {
    quickInfoCards.push({
      id: 'fundingType',
      label: publicT('public_funding_type'),
      value: fundingText,
    });
  }
  if (studyLanguageText) {
    quickInfoCards.push({
      id: 'studyLanguage',
      label: publicT('public_study_language'),
      value: studyLanguageText,
    });
  }
  if (deadlineText) {
    quickInfoCards.push({
      id: 'deadline',
      label: publicT('public_application_deadline'),
      value: deadlineText,
    });
  }

  const overview = scholarship.description?.trim() || dto?.description?.trim() || null;
  const participatingUniversities = (scholarship.participatingUniversities ?? []).filter((u) =>
    Boolean(u.id && u.name?.trim()),
  );
  const dtoImportantNotes = (dto?.importantNotes ?? [])
    .map((text) => text.trim())
    .filter(Boolean)
    .map((text) => ({ label: '', text }));
  const importantNotes = (
    scholarship.importantNotes?.length ? scholarship.importantNotes : dtoImportantNotes
  ).filter((note) => Boolean(note.label?.trim() || note.text?.trim()));
  const relatedArticles = (scholarship.relatedArticles ?? []).filter((art) =>
    Boolean(art.id && art.title?.trim()),
  );

  const officialUrl =
    safeHttpUrl(scholarship.applicationUrl) ||
    safeHttpUrl(dto?.applicationLink) ||
    safeHttpUrl(dto?.applicationUrl) ||
    safeHttpUrl(dto?.officialSourceUrl) ||
    safeHttpUrl(dto?.officialWebsite);
  const candidateSource =
    safeHttpUrl(dto?.officialSourceUrl) ||
    safeHttpUrl(dto?.officialWebsite) ||
    safeHttpUrl(dto?.sourceUrl);
  const officialSourceUrl =
    candidateSource && candidateSource !== officialUrl ? candidateSource : null;

  return {
    heroTitle,
    heroTitleEn,
    hasUnavailableRequirements: Boolean(dto?.hasUnavailableRequirements),
    donorCard: donorName
      ? {
          name: donorName,
          nameEn: donorNameEn,
          officialLabel: language === 'en' ? 'Official' : 'جهة رسمية',
        }
      : null,
    quickInfoCards,
    overview,
    benefits: buildBenefitsSection(scholarship, dto, publicT, language),
    majors: buildMajorsSection(scholarship, dto, publicT, language),
    participatingUniversities: participatingUniversities.length ? participatingUniversities : null,
    requirements: buildRequirementsSection(scholarship, dto, publicT),
    documentsAndExams: buildDocumentsAndExams(scholarship, dto, publicT),
    importantNotes: importantNotes.length ? importantNotes : null,
    relatedArticles: relatedArticles.length ? relatedArticles : null,
    application: {
      officialUrl,
      officialSourceUrl,
      applicationMethod: dto?.applicationMethod?.trim() || null,
      isPublishedLive: Boolean(dto),
      opportunitySlug: scholarship.slug || scholarship.id,
    },
    similarScholarships: buildSimilarScholarships(scholarship, allScholarships),
  };
}
