import type { HomeCatalogStatus, HomeCoursePreviews } from './homeCatalogState';
import { mapInternationalTestToExam } from '@manaratak/ui';
import {
  ApiClient,
  type PublicCareerJobDto,
  type PublicCmsContentDto,
  type PublicCourseDto,
  type PublicCourseFacetsDto,
  type PublicInternationalTestDto,
  type PublicMajorDto,
  type PublicServiceCatalogItemDto,
  type PublicStudentToolDto,
  type PublicUniversityDto,
  type PublicStudyDestinationDto,
} from '../../api/client';
import { mapPublicScholarshipDto } from './publicScholarshipDataSource';
import { enrichMajorFromContentSections, stripFacultyPrefix } from './majorDetailTemplateParser';
import type {
  CareerExperienceLevel,
  CareerOpportunityKind,
  CareerOpportunityPreview,
  CareerWorkMode,
  CountryDestination,
  Course,
  DegreeLevel,
  Exam,
  ImportedCourse,
  Major,
  PublicArticle,
  Service,
  Scholarship,
  StudentToolCategory,
  StudentToolExecutionLabel,
  StudentToolPreview,
  University,
} from './types';

export type PublicLiveLocale = 'ar' | 'en';

export type PublicLiveDomain =
  | 'scholarships'
  | 'universities'
  | 'majors'
  | 'countries'
  | 'exams'
  | 'courses'
  | 'articles'
  | 'services'
  | 'careers'
  | 'tools';

export type PublicLiveDomainStatus = HomeCatalogStatus;

export interface PublicLiveDataSnapshot {
  scholarships: ReturnType<typeof mapPublicScholarshipDto>[];
  universities: University[];
  majors: Major[];
  countries: CountryDestination[];
  exams: Exam[];
  courses: Course[];
  paidCourses: Course[];
  importedCourses: ImportedCourse[];
  homeCoursePreviews?: HomeCoursePreviews;
  articles: PublicArticle[];
  services: Service[];
  careers: CareerOpportunityPreview[];
  tools: StudentToolPreview[];
}

export interface PublicLiveLoadResult {
  data: PublicLiveDataSnapshot;
  statuses: Record<PublicLiveDomain, PublicLiveDomainStatus>;
  errors: Partial<Record<PublicLiveDomain, string>>;
}

const emptyData = (): PublicLiveDataSnapshot => ({
  scholarships: [], universities: [], majors: [], countries: [], exams: [], courses: [], paidCourses: [], importedCourses: [],
  articles: [], services: [], careers: [], tools: [],
});

const emptyStatuses = (): Record<PublicLiveDomain, PublicLiveDomainStatus> => ({
  scholarships: 'loading', universities: 'loading', majors: 'loading', countries: 'loading', exams: 'loading',
  courses: 'loading', articles: 'loading', services: 'loading', careers: 'loading', tools: 'loading',
});

function splitText(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value
      .flatMap((item) => splitText(String(item)))
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (typeof value !== 'string') return [];
  const trimmed = value.trim();
  if (!trimmed) return [];
  // Prefer explicit topic separators (bullets, squares, semicolons, pipes, newlines) so commas inside a single Arabic phrase stay intact.
  if (/[;؛•·▪●◆|\n\r]/.test(trimmed)) {
    return trimmed.split(/[;؛•·▪●◆|\n\r]+/).map((item) => item.trim()).filter(Boolean);
  }
  return trimmed.split(/[,،]+/).map((item) => item.trim()).filter(Boolean);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}

function recordStringArray(value: unknown, key: string): string[] {
  return splitText(asRecord(value)[key]);
}

function firstString(value: unknown, fallback = ''): string {
  if (typeof value === 'string' && value.trim()) return value.trim();
  if (typeof value === 'number') return String(value);
  return fallback;
}

function countryFlagEmoji(iso2Code: string): string {
  const code = iso2Code.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return '🌐';
  return String.fromCodePoint(...[...code].map((char) => 127397 + char.charCodeAt(0)));
}

function rankFromUniversity(dto: PublicUniversityDto): number | null {
  const rankings = Array.isArray(dto.rankings) ? dto.rankings : [];
  let bestRank: number | null = null;
  for (const raw of rankings) {
    const rawRank = String(asRecord(raw).rank ?? '').trim();
    const match = rawRank.match(/\d+/);
    const numeric = match ? Number(match[0]) : NaN;
    if (Number.isFinite(numeric) && numeric > 0 && (bestRank === null || numeric < bestRank)) {
      bestRank = numeric;
    }
  }
  return bestRank;
}

const UNIVERSITY_COUNTRY_META: Record<
  string,
  { ar: string; en: string; continentAr: string; continentEn: string; iso2: string }
> = {
  'united kingdom': { ar: 'المملكة المتحدة', en: 'United Kingdom', continentAr: 'أوروبا', continentEn: 'Europe', iso2: 'GB' },
  'المملكة المتحدة': { ar: 'المملكة المتحدة', en: 'United Kingdom', continentAr: 'أوروبا', continentEn: 'Europe', iso2: 'GB' },
  'china': { ar: 'الصين', en: 'China', continentAr: 'آسيا', continentEn: 'Asia', iso2: 'CN' },
  'الصين': { ar: 'الصين', en: 'China', continentAr: 'آسيا', continentEn: 'Asia', iso2: 'CN' },
  'united states': { ar: 'الولايات المتحدة', en: 'United States', continentAr: 'أمريكا الشمالية', continentEn: 'North America', iso2: 'US' },
  'germany': { ar: 'ألمانيا', en: 'Germany', continentAr: 'أوروبا', continentEn: 'Europe', iso2: 'DE' },
  'canada': { ar: 'كندا', en: 'Canada', continentAr: 'أمريكا الشمالية', continentEn: 'North America', iso2: 'CA' },
  'australia': { ar: 'أستراليا', en: 'Australia', continentAr: 'أوقيانوسيا', continentEn: 'Oceania', iso2: 'AU' },
  'france': { ar: 'فرنسا', en: 'France', continentAr: 'أوروبا', continentEn: 'Europe', iso2: 'FR' },
  'switzerland': { ar: 'سويسرا', en: 'Switzerland', continentAr: 'أوروبا', continentEn: 'Europe', iso2: 'CH' },
  'japan': { ar: 'اليابان', en: 'Japan', continentAr: 'آسيا', continentEn: 'Asia', iso2: 'JP' },
  'south korea': { ar: 'كوريا الجنوبية', en: 'South Korea', continentAr: 'آسيا', continentEn: 'Asia', iso2: 'KR' },
  'singapore': { ar: 'سنغافورة', en: 'Singapore', continentAr: 'آسيا', continentEn: 'Asia', iso2: 'SG' },
  'netherlands': { ar: 'هولندا', en: 'Netherlands', continentAr: 'أوروبا', continentEn: 'Europe', iso2: 'NL' },
  'sweden': { ar: 'السويد', en: 'Sweden', continentAr: 'أوروبا', continentEn: 'Europe', iso2: 'SE' },
  'italy': { ar: 'إيطاليا', en: 'Italy', continentAr: 'أوروبا', continentEn: 'Europe', iso2: 'IT' },
  'turkey': { ar: 'تركيا', en: 'Turkey', continentAr: 'آسيا', continentEn: 'Asia', iso2: 'TR' },
  'malaysia': { ar: 'ماليزيا', en: 'Malaysia', continentAr: 'آسيا', continentEn: 'Asia', iso2: 'MY' },
  'saudi arabia': { ar: 'السعودية', en: 'Saudi Arabia', continentAr: 'آسيا', continentEn: 'Asia', iso2: 'SA' },
  'united arab emirates': { ar: 'الإمارات', en: 'United Arab Emirates', continentAr: 'آسيا', continentEn: 'Asia', iso2: 'AE' },
  'egypt': { ar: 'مصر', en: 'Egypt', continentAr: 'أفريقيا', continentEn: 'Africa', iso2: 'EG' },
};

const UNIVERSITY_CITY_AR: Record<string, string> = {
  oxford: 'أكسفورد',
  beijing: 'بكين',
  london: 'لندن',
  cambridge: 'كامبريدج',
  shanghai: 'شنغهاي',
  munich: 'ميونخ',
  tokyo: 'طوكيو',
  seoul: 'سيول',
  singapore: 'سنغافورة',
  zurich: 'زيورخ',
  paris: 'باريس',
  boston: 'بوسطن',
};

const UNIVERSITY_RANKING_PROVIDER_LABELS: Record<string, string> = {
  QS: 'QS World University Rankings',
  THE: 'Times Higher Education (THE)',
  ARWU: 'Academic Ranking of World Universities (ARWU)',
};

const FEATURED_UNIVERSITY_CAMPUS_IMAGES: Record<string, string> = {
  'ins-gbr-0126':
    'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?auto=format&fit=crop&w=600&q=80',
  'ins-chn-0003':
    'https://images.unsplash.com/photo-1508804185872-d7badad00f7d?auto=format&fit=crop&w=600&q=80',
  'ins-chn-0001':
    'https://images.unsplash.com/photo-1564981797816-1043664bf78d?auto=format&fit=crop&w=600&q=80',
};

function resolveUniversityAcceptedTestExamId(label: string): string | null {
  const normalized = label.toLowerCase();
  if (normalized.includes('ielts')) return 'ielts';
  if (normalized.includes('toefl')) return 'toefl-ibt';
  if (normalized.includes('hsk')) return 'hsk';
  if (normalized.includes('cambridge')) return 'cambridge-english-qualifications';
  if (normalized.includes('oxford test of english')) return 'oxford-test-of-english';
  if (normalized.includes('pte')) return 'pte-academic';
  if (normalized.includes('duolingo')) return 'duolingo-english-test';
  if (/\bgre\b/.test(normalized)) return 'gre';
  if (/\bgmat\b/.test(normalized)) return 'gmat';
  return null;
}

function formatArabicMonthYear(isoDate?: string): string {
  const parsed = isoDate ? new Date(isoDate) : new Date();
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  const months = [
    'يناير',
    'فبراير',
    'مارس',
    'أبريل',
    'مايو',
    'يونيو',
    'يوليو',
    'أغسطس',
    'سبتمبر',
    'أكتوبر',
    'نوفمبر',
    'ديسمبر',
  ];
  return `${months[safeDate.getUTCMonth()]} ${safeDate.getUTCFullYear()}`;
}

const UNIVERSITY_REGION_LABELS: Record<string, { ar: string; en: string }> = {
  asia: { ar: 'آسيا', en: 'Asia' },
  europe: { ar: 'أوروبا', en: 'Europe' },
  africa: { ar: 'أفريقيا', en: 'Africa' },
  'north america': { ar: 'أمريكا الشمالية', en: 'North America' },
  'south america': { ar: 'أمريكا الجنوبية', en: 'South America' },
  americas: { ar: 'الأمريكتان', en: 'Americas' },
  oceania: { ar: 'أوقيانوسيا', en: 'Oceania' },
};

export function mapPublicUniversityDto(dto: PublicUniversityDto): University {
  const pp = dto.publicProfile;
  const resolvedLocale = String(asRecord(dto.localization).resolvedLocale || 'ar').toLowerCase();
  const isArabic = resolvedLocale !== 'en';
  const rawCountry = (dto.country ?? '').trim();
  const countryMeta = UNIVERSITY_COUNTRY_META[rawCountry.toLowerCase()];
  const localizedCountry = isArabic
    ? (dto.countryReferenceNameAr || countryMeta?.ar || rawCountry)
    : (dto.countryReferenceNameEn || countryMeta?.en || rawCountry);
  const regionMeta = dto.countryRegion
    ? UNIVERSITY_REGION_LABELS[dto.countryRegion.trim().toLowerCase()]
    : undefined;
  const localizedContinent = regionMeta
    ? (isArabic ? regionMeta.ar : regionMeta.en)
    : countryMeta
      ? (isArabic ? countryMeta.continentAr : countryMeta.continentEn)
      : (dto.countryRegion || undefined);
  const rawCity = (dto.city ?? '').trim();
  const dtoCityRefLabel = firstString(asRecord(dto).cityReferenceLabel);
  const localizedCity = isArabic
    ? (UNIVERSITY_CITY_AR[rawCity.toLowerCase()] || dtoCityRefLabel || rawCity || undefined)
    : (rawCity || undefined);
  const rawType = (dto.institutionType ?? '').trim();
  const localizedType = isArabic
    ? (/^university$/i.test(rawType) ? 'جامعة' : rawType || 'جامعة')
    : (rawType || 'University');
  const rawOwnership = (dto.institutionalOwnership ?? '').trim();
  const localizedOwnership = rawOwnership
    ? isArabic
      ? (/^public$/i.test(rawOwnership)
          ? 'حكومية'
          : /^private$/i.test(rawOwnership)
            ? 'خاصة'
            : rawOwnership)
      : rawOwnership
    : undefined;
  const resolvedIso2 = (dto.countryIso2Code || countryMeta?.iso2 || '').trim().toUpperCase();
  const flagEmoji = resolvedIso2 ? countryFlagEmoji(resolvedIso2) : '';

  const programs = Array.isArray(dto.academicPrograms) ? dto.academicPrograms : [];
  const majorLinks = programs
    .map((raw) => asRecord(raw))
    .filter((program) => typeof program.majorId === 'string' && program.majorMappingState === 'CANONICALLY_MAPPED')
    .map((program) => ({
      label: firstString(program.sourceProgramName, 'برنامج أكاديمي'),
      majorId: String(program.majorId),
      degreeLabel: firstString(asRecord(program.degreeLevel).nameAr, firstString(asRecord(program.degreeLevel).nameEn)),
      programLabel: firstString(program.sourceProgramName),
    }));
  const mappedRankings = Array.isArray(dto.rankings)
    ? dto.rankings
        .map((raw) => asRecord(raw))
        .filter((row) => row.provider && row.rank)
        .map((row) => {
          const providerCode = String(row.provider).trim();
          return {
            name: UNIVERSITY_RANKING_PROVIDER_LABELS[providerCode.toUpperCase()] || providerCode,
            year: Number(row.rankingYear) || new Date().getFullYear(),
            rank: String(row.rank),
            link: typeof row.officialSourceUrl === 'string' ? row.officialSourceUrl : undefined,
          };
        })
    : [];
  const studyPrograms = {
    degrees: pp?.studyPrograms?.degrees,
    faculties: pp?.studyPrograms?.faculties,
    topKeyMajors: pp?.studyPrograms?.topKeyMajors,
    majorLinks,
    teachingLanguages: pp?.studyPrograms?.teachingLanguages?.length
      ? pp.studyPrograms.teachingLanguages
      : (dto.languagesOfInstruction ?? []),
    studyModes: pp?.studyPrograms?.studyModes,
    undergradDirectoryUrl: pp?.studyPrograms?.undergradDirectoryUrl,
    postgradDirectoryUrl: pp?.studyPrograms?.postgradDirectoryUrl,
  };
  const topMajors = pp?.studyPrograms?.topKeyMajors?.length
    ? pp.studyPrograms.topKeyMajors.slice(0, 8)
    : majorLinks.map((item) => item.label).slice(0, 8);
  const officialWebsite =
    pp?.officialContacts?.officialWebsite ?? dto.officialWebsite ?? dto.officialSourceUrl ?? dto.sourceUrl ?? '';
  const acceptedTests = pp?.languageRequirements?.acceptedTests ?? [];
  const acceptedTestLinks = acceptedTests
    .map((label) => {
      const examId = resolveUniversityAcceptedTestExamId(label);
      return examId ? { label, examId } : null;
    })
    .filter((item): item is { label: string; examId: string } => item !== null);
  const resolvedName = isArabic ? (pp?.nameAr || dto.displayName) : (pp?.nameEn || dto.displayName);
  const fallbackCampusImage =
    FEATURED_UNIVERSITY_CAMPUS_IMAGES[dto.slug.toLowerCase()] ||
    FEATURED_UNIVERSITY_CAMPUS_IMAGES[dto.publicId.toLowerCase()] ||
    '';

  return {
    publishedData: dto,
    localization: dto.localization,
    id: dto.slug,
    ownerId: dto.publicId,
    publicId: dto.publicId,
    slug: dto.slug,
    countryReferenceId: dto.countryReferenceId,
    regionReferenceId: dto.regionReferenceId,
    cityReferenceId: dto.cityReferenceId,
    name: resolvedName,
    nameEn: pp?.nameEn || dto.localizedNames?.en || dto.canonicalName,
    type: localizedType,
    ownership: localizedOwnership,
    country: localizedCountry,
    ...(resolvedIso2 ? { countryIso2Code: resolvedIso2 } : {}),
    hasFullDetails: dto.hasFullDetails === true || Boolean(pp),
    continent: localizedContinent,
    city: localizedCity,
    foundationYear: dto.foundedYear ?? undefined,
    countryFlag: flagEmoji,
    globalRank: rankFromUniversity(dto),
    scholarshipCount: pp?.scholarships?.length ?? null,
    acceptanceRate: null,
    imageUrl: dto.image?.url || fallbackCampusImage,
    description: dto.description ?? '',
    topMajors,
    websiteUrl: officialWebsite,
    ...(mappedRankings.length ? { rankings: mappedRankings } : {}),
    studyPrograms,
    ...(pp?.tuitionFees ? { tuitionFees: { ...pp.tuitionFees, currency: pp.tuitionFees.currency || '' } } : {}),
    ...(pp?.scholarships?.length
      ? {
          scholarships: pp.scholarships.map((item, idx) => ({
            id: item.id || `sch-${idx}`,
            name: item.name,
            nameEn: item.nameEn,
            type: item.type || 'منحة جامعية',
            audience: item.audience || '',
            officialUrl: item.officialUrl || '',
            platformScholarshipId: item.platformScholarshipId,
          })),
        }
      : {}),
    ...(pp?.languageRequirements
      ? {
          languageRequirements: {
            required: pp.languageRequirements.required === true,
            languages: pp.languageRequirements.languages ?? [],
            acceptedTests,
            ...(acceptedTestLinks.length ? { acceptedTestLinks } : {}),
            officialUrl: pp.languageRequirements.officialUrl || '',
          },
        }
      : {}),
    ...(pp?.documentRequirements
      ? {
          documentRequirements: {
            generalDocuments: pp.documentRequirements.generalDocuments ?? [],
            graduateAdditionalDocuments: pp.documentRequirements.graduateAdditionalDocuments ?? [],
            officialUrl: pp.documentRequirements.officialUrl || '',
          },
        }
      : {}),
    ...(pp?.housing
      ? {
          housing: {
            available: pp.housing.available === true,
            internationalStudentsEligible: pp.housing.internationalStudentsEligible === true,
            typicalCost: pp.housing.typicalCost || '',
            currency: pp.housing.currency || '',
            officialUrl: pp.housing.officialUrl || '',
          },
        }
      : {}),
    ...(pp?.livingCosts
      ? {
          livingCosts: {
            monthlyEstimate: pp.livingCosts.monthlyEstimate || '',
            currency: pp.livingCosts.currency || '',
            variationNote: pp.livingCosts.variationNote || '',
            officialUrl: pp.livingCosts.officialUrl || '',
          },
        }
      : {}),
    ...(pp?.internationalAdmissions
      ? {
          internationalAdmissions: {
            acceptsInternationalStudents: pp.internationalAdmissions.acceptsInternationalStudents === true,
            acceptsDescription: pp.internationalAdmissions.acceptsDescription,
            undergradAdmissionUrl: pp.internationalAdmissions.undergradAdmissionUrl,
            postgradAdmissionUrl: pp.internationalAdmissions.postgradAdmissionUrl,
            internationalStudentsUrl: pp.internationalAdmissions.internationalStudentsUrl,
            applicationPortalUrl: pp.internationalAdmissions.applicationPortalUrl,
          },
        }
      : {}),
    officialContacts: pp?.officialContacts
      ? {
          officialWebsite: pp.officialContacts.officialWebsite || dto.officialWebsite || '',
          phone: pp.officialContacts.phone || dto.contactPhone,
          mainSocial: pp.officialContacts.mainSocial?.url
            ? {
                label: pp.officialContacts.mainSocial.label || 'القناة الرسمية',
                url: pp.officialContacts.mainSocial.url,
              }
            : undefined,
          governmentRegister: pp.officialContacts.governmentRegister?.url
            ? {
                label: pp.officialContacts.governmentRegister.label || 'السجل الحكومي الرسمي',
                url: pp.officialContacts.governmentRegister.url,
              }
            : undefined,
          usefulLinks: pp.officialContacts.usefulLinks,
        }
      : dto.officialWebsite
        ? {
            officialWebsite: dto.officialWebsite,
            phone: dto.contactPhone,
          }
        : undefined,
    ...(officialWebsite
      ? {
          dataTrust: {
            lastVerified: formatArabicMonthYear(dto.updatedAt),
            sourceLabel: isArabic
              ? `الموقع الرسمي لـ ${resolvedName}`
              : `${pp?.nameEn || dto.canonicalName} Official Website`,
            sourceUrl: officialWebsite,
          },
        }
      : {}),
  };
}

function degreeLevels(value: string | null | undefined): DegreeLevel[] {
  const normalized = (value ?? '').toLowerCase();
  const result: DegreeLevel[] = [];
  if (/bachelor|undergraduate|بكالوريوس/.test(normalized)) result.push('بكالوريوس');
  if (/master|postgraduate|ماجستير/.test(normalized)) result.push('ماجستير');
  if (/doctor|phd|دكتوراه/.test(normalized)) result.push('دكتوراه');
  if (/fellow|زمال/.test(normalized)) result.push('زمالة أبحاث');
  if (/course|training|دور/.test(normalized)) result.push('دورات تدريبية');
  return result.length ? result : [];
}

export function mapPublicMajorDto(dto: PublicMajorDto): Major {
  const nameAr = dto.localizedNameAr || dto.localizedNames?.ar || dto.displayName;
  const rawNameEn = dto.localizedNameEn || dto.localizedNames?.en || dto.canonicalName || '';
  const nameEn = rawNameEn.trim() === nameAr?.trim() ? '' : rawNameEn;
  const resolvedLevels = degreeLevels(dto.degreeLevel);
  const degreeLabelMap: Record<string, string> = {
    BACHELOR: 'بكالوريوس — Bachelor',
    MASTER: 'ماجستير — Master',
    DOCTORATE: 'دكتوراه — Doctorate',
    FELLOWSHIP: 'زمالة تخصصية — Fellowship',
  };
  const upperLevel = (dto.degreeLevel ?? '').trim().toUpperCase();
  const cleanCategoryField = [dto.academicFieldOrDiscipline, dto.collegeOrFaculty]
    .map((v) => (typeof v === 'string' ? stripFacultyPrefix(v) : ''))
    .find(Boolean);
  const baseMajor: Major = {
    localization: dto.localization,
    id: `${dto.slug}/${(dto.degreeLevel || '').toLowerCase()}`,
    ownerId: dto.publicId,
    publicId: dto.publicId,
    slug: dto.slug,
    name: nameAr,
    nameEn,
    contentSections: dto.contentSections,
    category: cleanCategoryField || 'غير مصنف',
    degreeLevels: resolvedLevels,
    degreeLevelName: dto.degreeLevel,
    degreeLevelDisplay: degreeLabelMap[upperLevel] || dto.degreeLevel,
    iconName: 'GraduationCap',
    code: dto.classificationCode ?? undefined,
    duration: dto.studyDuration ?? undefined,
    description: dto.description ?? dto.studentFriendlySummary ?? '',
    averageScholarships: null,
    futureDemand: null,
    topCountries: [],
    popularCareers: dto.careerOutcomes ?? [],
    academicField: cleanCategoryField || undefined,
    aboutMajor: dto.studentFriendlySummary ?? dto.description,
    acquiredSkills: dto.acquiredSkills?.length ? dto.acquiredSkills : undefined,
    workFields: dto.careerOutcomes?.length ? dto.careerOutcomes : undefined,
  };
  return enrichMajorFromContentSections(baseMajor);
}

export type PublicCourseTrack = 'native' | 'imported' | 'paid';

/** P13 owner fields are the only authority for public catalog classification. */
export function classifyCourseTrack(
  dto: Pick<PublicCourseDto, 'originType' | 'accessType'>,
): PublicCourseTrack {
  if (dto.accessType === 'PAID') return 'paid';
  if (dto.originType === 'NATIVE_MANARATAK_COURSE') return 'native';
  return 'imported';
}

export function mapCourse(dto: PublicCourseDto): {
  course: Course;
  imported: ImportedCourse | null;
  track: PublicCourseTrack;
} {
  const levelRaw = (dto.difficultyLevel ?? dto.studyLevelRaw ?? '').toLowerCase();
  const level: Course['level'] = /advanced|متقدم/.test(levelRaw)
    ? 'متقدم'
    : /intermediate|متوسط/.test(levelRaw) && !/beginner|مبتدئ/.test(levelRaw)
      ? 'متوسط'
      : /beginner|مبتدئ/.test(levelRaw) && !/intermediate|متوسط/.test(levelRaw)
        ? 'مبتدئ'
        : /all|جميع/.test(levelRaw)
          ? 'جميع المستويات'
          : 'مبتدئ / متوسط';
  const provider = dto.providerName ?? dto.platformName ?? 'منارتك';
  const track = classifyCourseTrack(dto);
  const course: Course = {
    id: dto.slug,
    ownerId: dto.ownerId,
    publicId: dto.publicId,
    slug: dto.slug,
    originType: dto.originType,
    accessType: dto.accessType,
    title: dto.displayName,
    titleEn: dto.titleEn ?? dto.canonicalName,
    provider,
    instructor: dto.instructor ?? provider,
    duration: dto.studyDuration ?? dto.studyDurationRaw ?? '',
    lessonsCount: dto.lessonsCount ?? null,
    level,
    isFree:
      dto.originType === 'EXTERNAL_LINKED_COURSE'
        ? dto.isStudyFree === true
        : ['FREE_STUDY', 'FREE_STUDY_AND_CERTIFICATE'].includes(dto.accessType),
    rating: null,
    studentsCount: null,
    imageUrl: dto.image?.url ?? '',
    category: dto.category ?? 'تعلم',
    directCourseUrl: dto.directCourseUrl,
    courseContent: dto.courseContent,
    description: dto.description,
    prerequisites: Array.isArray(dto.prerequisites)
      ? dto.prerequisites
      : typeof dto.prerequisites === 'string' && String(dto.prerequisites).trim()
        ? String(dto.prerequisites)
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined,
    targetAudience: Array.isArray(dto.targetAudience)
      ? dto.targetAudience
      : typeof dto.targetAudience === 'string' && String(dto.targetAudience).trim()
        ? String(dto.targetAudience)
            .split(/\r?\n/)
            .map((s) => s.trim())
            .filter(Boolean)
        : undefined,
    certificateAvailable: dto.certificateAvailable === true,
    learningOutcomes: Array.isArray(dto.learningOutcomes)
      ? dto.learningOutcomes.join('\n')
      : typeof dto.learningOutcomes === 'string'
        ? dto.learningOutcomes
        : undefined,
    courseModules: dto.curriculumModules,
    acquiredSkills: Array.isArray(dto.acquiredSkills)
      ? dto.acquiredSkills
      : typeof dto.acquiredSkills === 'string'
        ? String(dto.acquiredSkills)
            .split(/[،,\n]+/)
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
  };
  const hasArabic = (text?: string | null) => Boolean(text && /[\u0600-\u06FF]/.test(text));
  const hasLatin = (text?: string | null) => Boolean(text && /[A-Za-z]/.test(text));
  const titleAr = hasArabic(dto.displayName)
    ? dto.displayName.trim()
    : (dto.localizedNames?.ar?.trim() || undefined);
  const rawTitleEn = (dto.titleEn ?? (!hasArabic(dto.canonicalName) ? dto.canonicalName : '') ?? '').trim();
  const titleEn =
    rawTitleEn && hasLatin(rawTitleEn) && !hasArabic(rawTitleEn) && rawTitleEn.toLowerCase() !== (titleAr ?? '').toLowerCase()
      ? rawTitleEn
      : undefined;
  const rawLang = (dto.learningLanguage ?? dto.learningLanguageRaw ?? '').trim();
  const normalizedLangKey = rawLang.toLowerCase();
  const languageLabel =
    normalizedLangKey === 'arabic'
      ? 'العربية'
      : normalizedLangKey === 'english'
        ? 'الإنجليزية'
        : normalizedLangKey === 'french'
          ? 'الفرنسية'
          : normalizedLangKey === 'german'
            ? 'الألمانية'
            : normalizedLangKey === 'spanish'
              ? 'الإسبانية'
              : normalizedLangKey.includes('arabic') && normalizedLangKey.includes('english')
                ? 'العربية والإنجليزية'
                : normalizedLangKey.includes('multilingual') && normalizedLangKey.includes('arabic')
                  ? 'متعددة اللغات (منها العربية)'
                  : normalizedLangKey.includes('multilingual')
                    ? 'متعددة اللغات'
                    : rawLang;
  const resolvedField =
    dto.academicFieldAr?.trim() ||
    dto.category?.trim() ||
    splitText(dto.relatedMajorsOrFields)[0] ||
    '';
  // Native/paid owner courses are never re-shaped into the imported-course provenance model.
  const imported: ImportedCourse | null =
    track === 'imported'
      ? {
          id: dto.slug,
          ownerId: dto.ownerId,
          publicId: dto.publicId,
          slug: dto.slug,
          title: dto.displayName,
          titleAr,
          titleEn,
          provider,
          platform: dto.platformName ?? provider,
          academicFieldId: dto.academicFieldId ?? undefined,
          relatedMajors: dto.relatedMajors,
          field: resolvedField,
          language: languageLabel,
          languageEn: rawLang || undefined,
          level,
          duration: dto.studyDuration ?? dto.studyDurationRaw ?? '',
          studyFree: dto.isStudyFree === true,
          freeCertificate: dto.isFreeCertificate ?? null,
          certificateType:
            dto.certificateType ?? (dto.isFreeCertificate === true ? 'شهادة إتمام مجانية' : ''),
          topics: splitText(dto.shortCourseTopicsRaw ?? dto.courseContent),
          directCourseUrl: dto.directCourseUrl,
        }
      : null;
  return { course, imported, track };
}

export function mapCountry(
  dto: PublicStudyDestinationDto,
  locale: PublicLiveLocale = 'ar',
): CountryDestination {
  const country = dto.country;
  const isAr = locale === 'ar';
  const currencyCode = dto.livingCostCurrency?.isoCode ?? '';
  const costMin = dto.averageMonthlyLivingCostMin;
  const costMax = dto.averageMonthlyLivingCostMax;
  const livingCostLabel: Record<string, string> = isAr
    ? { LOW: 'منخفضة', MODERATE: 'متوسطة', HIGH: 'مرتفعة', VERY_HIGH: 'مرتفعة جدًا' }
    : { LOW: 'Low', MODERATE: 'Moderate', HIGH: 'High', VERY_HIGH: 'Very high' };
  const studyLanguages = (dto.studyLanguages ?? [])
    .map((item) => (isAr ? item.nameAr || item.name : item.name))
    .filter(Boolean);
  const officialLinks: NonNullable<CountryDestination['officialLinks']> = (dto.officialLinks ?? []).map(
    (link) => ({
      label: isAr ? link.labelAr : (link.labelEn ?? ''),
      url: link.url,
      note: isAr ? link.noteAr : link.noteEn,
    }),
  );
  if (dto.visaOfficialUrl && !officialLinks.some((link) => link.url === dto.visaOfficialUrl)) {
    officialLinks.unshift({
      label: isAr ? 'المصدر الرسمي للتأشيرة' : 'Official visa source',
      url: dto.visaOfficialUrl,
    });
  }
  const identity = dto.guideSections?.countryIdentity;
  const continentDisplay = isAr
    ? ({
        Asia: 'آسيا',
        Africa: 'أفريقيا',
        Europe: 'أوروبا',
        Americas: 'الأمريكتان',
        'North America': 'أمريكا الشمالية',
        'South America': 'أمريكا الجنوبية',
        Oceania: 'أوقيانوسيا',
      } as Record<string, string>)[country.region ?? ''] ??
      (country.iso2Code === 'TW' ? 'آسيا' : (country.region ?? ''))
    : (country.region ?? (country.iso2Code === 'TW' ? 'Asia' : ''));
  return {
    id: country.id,
    ownerId: country.id,
    publicId: dto.publicId,
    slug: dto.slug,
    name: isAr ? country.nameAr || country.name : country.name,
    nameEn: country.officialName ?? country.name,
    flag: countryFlagEmoji(country.iso2Code),
    flagEmoji: countryFlagEmoji(country.iso2Code),
    continent: continentDisplay,
    livingCost: dto.livingCostTier
      ? (livingCostLabel[dto.livingCostTier] ?? dto.livingCostTier)
      : isAr
        ? 'غير محدد'
        : 'Not specified',
    scholarshipAvailability: '',
    studentSuitability: '',
    isFeatured: dto.isFeatured,
    referenceWarnings: dto.referenceWarnings,
    scholarshipsCount: typeof dto.scholarshipsCount === 'number' ? dto.scholarshipsCount : null,
    universitiesCount: typeof dto.universitiesCount === 'number' ? dto.universitiesCount : null,
    description: (isAr ? dto.overviewAr : dto.overviewEn) ?? '',
    imageUrl: dto.image?.url ?? '',
    cityReferences: (dto.cities ?? []).map((city) => ({
      id: city.id,
      name: isAr ? city.nameAr || city.name : city.name,
    })),
    popularCities: (dto.cities ?? []).map((city) => (isAr ? city.nameAr || city.name : city.name)),
    monthlyLivingCostRange:
      typeof costMin === 'number' && typeof costMax === 'number' && dto.livingCostCurrency
        ? {
            min: costMin,
            max: costMax,
            currencyReferenceId: dto.livingCostCurrency.id,
            currencyCode,
            period: 'MONTH',
          }
        : null,
    monthlyLivingCostLabel:
      typeof costMin === 'number' && typeof costMax === 'number'
        ? `${costMin.toLocaleString(locale)}–${costMax.toLocaleString(locale)} ${currencyCode}`.trim()
        : '',
    languageOfStudy: studyLanguages,
    visaSummary: (isAr ? dto.visaSummaryAr : dto.visaSummaryEn) ?? undefined,
    lastReviewedAt: dto.lastReviewedAt,
    visaEase: Boolean(dto.lastReviewedAt)
      ? isAr
        ? 'المصادر موثقة'
        : 'Sources verified'
      : isAr
        ? 'راجع الجهة الرسمية'
        : 'Check official sources',
    iso2Code: country.iso2Code,
    iso3Code: country.iso3Code,
    capitalCity: isAr ? identity?.capitalAr || undefined : undefined,
    subregion: (isAr ? identity?.locationAr : undefined) || country.subregion || undefined,
    currencyCode: (isAr ? identity?.currencyLabelAr : undefined) || currencyCode || undefined,
    callingCode: country.callingCode ?? undefined,
    officialLanguages:
      isAr && identity?.officialLanguageAr
        ? [identity.officialLanguageAr]
        : country.defaultLanguageCode
          ? [country.defaultLanguageCode]
          : [],
    studySystemSummary: (isAr ? dto.studySystemSummaryAr : dto.studySystemSummaryEn) ?? undefined,
    admissionHighlights: isAr ? dto.admissionHighlightsAr : dto.admissionHighlightsEn,
    visaHighlights: isAr ? dto.visaRequirementsAr : dto.visaRequirementsEn,
    costHighlights: isAr ? dto.costHighlightsAr : dto.costHighlightsEn,
    studentLifeHighlights: isAr ? dto.studentLifeHighlightsAr : dto.studentLifeHighlightsEn,
    officialLinks,
    guideSections: dto.guideSections ?? null,
  };
}

export function mapExam(dto: PublicInternationalTestDto): Exam {
  return mapInternationalTestToExam(dto);
}

function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

const CMS_CATEGORY_LABELS_AR: Record<string, string> = {
  'cultural-exchange': 'منح التبادل الثقافي',
  scholarships: 'أدلة المنح',
  'study-abroad': 'الدراسة في الخارج',
  exams: 'الاختبارات الدولية',
  admission: 'مهارات القبول',
  universities: 'دليل الجامعات',
  majors: 'التخصصات الأكاديمية',
  news: 'أخبار التعليم',
  checklists: 'قوائم التجهيز',
};

function formatArabicReadingMinutes(minutes?: number | null): string | undefined {
  if (!minutes || !Number.isFinite(minutes) || minutes <= 0) return undefined;
  const rounded = Math.round(minutes);
  if (rounded === 1) return 'دقيقة واحدة';
  if (rounded === 2) return 'دقيقتان';
  if (rounded <= 10) return `${rounded} دقائق`;
  return `${rounded} دقيقة`;
}

function inferArticleCountryAr(dto: PublicCmsContentDto): string {
  const slug = (dto.slug || '').toLowerCase();
  const cat = (dto.categorySlug || '').toLowerCase();
  if (slug.includes('yemen') || cat === 'cultural-exchange') return 'اليمن والدول الشريكة';
  if (slug.includes('turkiye') || slug.includes('turkey')) return 'تركيا';
  if (slug.includes('uk') || slug.includes('britain')) return 'المملكة المتحدة';
  if (slug.includes('china')) return 'الصين';
  if (slug.includes('hungary')) return 'المجر';
  if (slug.includes('germany')) return 'ألمانيا';
  return 'دولي';
}

export function mapArticle(dto: PublicCmsContentDto): PublicArticle {
  const plain = stripHtml(dto.body);
  const kind = dto.contentType.toUpperCase();
  const supportedTypes: PublicArticle['contentType'][] = [
    'ARTICLE',
    'NEWS',
    'STUDY_GUIDE',
    'CHECKLIST',
    'FAQ',
    'STATIC_PAGE',
    'LANDING_PAGE',
  ];
  if (!supportedTypes.includes(kind as PublicArticle['contentType']))
    throw new Error(`CMS_CONTENT_TYPE_UNSUPPORTED:${dto.contentType}`);
  const contentType = kind as PublicArticle['contentType'];
  const categorySlugKey = (dto.categorySlug ?? '').trim().toLowerCase();
  const categoryAr =
    CMS_CATEGORY_LABELS_AR[categorySlugKey] ||
    (dto.categorySlug ? dto.categorySlug : 'أدلة أكاديمية');
  const estimatedMinutes =
    dto.localizedPayload?.readingTimeMinutes ??
    Math.max(1, Math.ceil(plain.split(/\s+/).filter(Boolean).length / 200));
  const titleEn =
    dto.slug === 'yemen-cultural-exchange-scholarships-guide'
      ? 'Comprehensive Guide to Yemen Cultural Exchange Scholarships & Selection Exam 2026/2027'
      : dto.locale === 'en'
        ? dto.title
        : '';

  return {
    id: dto.slug,
    publicId: dto.publicId,
    ownerId: dto.contentId,
    slug: dto.slug,
    titleAr: dto.title,
    titleEn,
    body: dto.body,
    canonicalUrl: dto.canonicalUrl,
    cmsSeo: {
      locale: dto.locale,
      availableLocales: dto.availableLocales,
      title: dto.seoMetadata.title || dto.title,
      description: dto.seoMetadata.description || dto.summary || '',
      noIndex: dto.seoMetadata.noIndex,
      noFollow: dto.seoMetadata.noFollow,
    },
    contentType,
    contentTypeLabelAr:
      contentType === 'NEWS'
        ? 'خبر'
        : contentType === 'STUDY_GUIDE'
          ? 'دليل دراسي'
          : contentType === 'CHECKLIST'
            ? 'قائمة تحقق'
            : contentType === 'FAQ'
              ? 'أسئلة شائعة'
              : contentType === 'STATIC_PAGE'
                ? 'صفحة ثابتة'
                : contentType === 'LANDING_PAGE'
                  ? 'صفحة هبوط'
                  : 'مقال',
    categoryAr,
    countryAr: inferArticleCountryAr(dto),
    author: 'فريق منارتك الأكاديمي',
    updatedAt: formatArabicMonthYear(dto.publishedAt),
    readingTime: formatArabicReadingMinutes(estimatedMinutes),
    excerptAr: dto.summary ?? plain.slice(0, 220),
    tags: dto.tags.map((tag) => tag.label),
    sections: plain ? [{ title: dto.title, paragraphs: [plain] }] : [],
    officialLinks: [{ label: 'الرابط المنشور', url: dto.canonicalUrl }],
  };
}

export function mapService(dto: PublicServiceCatalogItemDto, locale:PublicLiveLocale='ar'): Service {
  const metadata = asRecord(dto.publicDisplayMetadata);
  const audience: Service['audience'] = /student/i.test(dto.serviceCategory) || /student/i.test(dto.responsibleServiceOwnerType) ? 'student' : 'general';
  return {
    id: dto.slug,
    publicId: dto.publicId,
    slug: dto.slug,
    supportedCountryReferenceIds: dto.supportedCountryReferenceIds ?? [],
    supportedLanguageReferenceIds: dto.supportedLanguageReferenceIds ?? [],
    title: dto.localizedContent?.[locale]?.displayName ?? dto.displayName,
    audience,
    category: ({ STUDENT_SERVICES: 'خدمات الطلاب', DOCUMENT_SERVICES: 'خدمات المستندات', VISA_SERVICES: 'خدمات التأشيرات', TRAVEL_SERVICES: 'خدمات السفر', ACADEMIC_SERVICES: 'خدمات أكاديمية', PROFESSIONAL_SERVICES: 'خدمات مهنية', ENTERPRISE_SERVICES: 'خدمات المؤسسات' } as Record<string,string>)[dto.serviceCategory] || dto.serviceCategory,
    requestable: dto.serviceAvailabilityStatus === 'AVAILABLE',
    badge: firstString(metadata.badge, audience === 'student' ? 'خدمة طلابية' : 'خدمة عامة'),
    shortDescription: dto.localizedContent?.[locale]?.serviceDescription ?? dto.serviceDescription,
    description: dto.localizedContent?.[locale]?.serviceDescription ?? dto.serviceDescription,
    priceLabel: dto.fulfillmentPolicy === 'FREE' ? 'مجانية' : dto.approvedPrice ? `${BigInt(dto.approvedPrice.amountMinorUnits)/10n**BigInt(dto.approvedPrice.scale)}${dto.approvedPrice.scale ? '.'+(BigInt(dto.approvedPrice.amountMinorUnits)%10n**BigInt(dto.approvedPrice.scale)).toString().padStart(dto.approvedPrice.scale,'0') : ''} ${dto.approvedPrice.currencyCode}` : 'عرض سعر معتمد مطلوب قبل التنفيذ',
    turnaround: dto.estimatedDeliveryTime ?? '',
    deliveryMode: ({ ONLINE: 'عبر الإنترنت', IN_PERSON: 'حضوري', HYBRID: 'مدمج' } as Record<string,string>)[dto.deliveryMode] || dto.deliveryMode,
    includes: recordStringArray(metadata, 'includes'),
    excludes: recordStringArray(metadata, 'excludes'),
    requirements: dto.requiredInputsOrDocuments ?? [],
    faqs: Array.isArray(metadata.faqs) ? metadata.faqs.flatMap(value => { const row = asRecord(value); return typeof row.question === 'string' && typeof row.answer === 'string' ? [{ question: row.question, answer: row.answer }] : []; }) : [],
    packages: Array.isArray(metadata.packages) ? metadata.packages.flatMap(value => { const row = asRecord(value); return typeof row.name === 'string' && typeof row.price === 'string' && typeof row.description === 'string' ? [{ name: row.name, price: row.price, description: row.description }] : []; }) : [],
    cancellationPolicy: dto.cancellationPolicyCode === 'FREE_BEFORE_START' ? 'الإلغاء متاح قبل بدء التنفيذ للخدمة المجانية.' : 'تخضع طلبات الإلغاء ومبالغ الاسترداد لمراجعة المالية قبل اعتماد الإلغاء.',
    availabilityNote: ({ AVAILABLE: 'الخدمة متاحة لاستقبال الطلبات', UNAVAILABLE: 'الخدمة غير متاحة حالياً', PAUSED: 'استقبال الطلبات متوقف مؤقتاً' } as Record<string,string>)[dto.serviceAvailabilityStatus] || dto.serviceAvailabilityStatus,
    requestContextFields: (dto.inputSchema ?? []).filter(field=>field.required && field.type==='TEXT').map(field=>field.key),
    contextualLinks: [],
  };
}

const toolCategoryMap: Record<string, StudentToolCategory> = {
  DOCUMENTS_AND_WRITING: 'الكتابة والوثائق', WRITING_DOCUMENTS: 'الكتابة والوثائق',
  UNIVERSITIES: 'البحث والمقارنة', SCHOLARSHIPS: 'الإرشاد والتوجيه',
  STUDENT_PLANNING: 'التخطيط الدراسي', STUDY_PLANNING: 'التخطيط الدراسي',
  ACADEMIC_CALCULATORS: 'الحاسبات الأكاديمية', ADMISSION_READINESS: 'القبول والجاهزية', SEARCH_COMPARISON: 'البحث والمقارنة',
  FINANCIAL_PLANNING: 'التخطيط المالي', DOCUMENT_VERIFICATION: 'التحقق من الوثائق', GUIDANCE: 'الإرشاد والتوجيه',
};
function mapTool(dto: PublicStudentToolDto, locale: PublicLiveLocale): StudentToolPreview {
  const executionLabel: StudentToolExecutionLabel = /AI|MODEL|PROMPT/i.test(dto.executionType) ? 'أداة ذكية' : (/CALC/i.test(dto.executionType) || dto.category === 'ACADEMIC_CALCULATORS') ? 'حسابية' : /HYBRID/i.test(dto.executionType) ? 'هجينة' : 'بيانات ومقارنة';
  const active = dto.implementationStatus === 'IMPLEMENTED' && dto.visibility === 'ACTIVE' && dto.lifecycle === 'ACTIVE' && dto.availability.publicEnabled && !dto.availability.adminOnly && !dto.availability.maintenanceMode && dto.featureFlags.globallyEnabled && !dto.featureFlags.maintenanceMode;
  return {
    id: dto.toolKey,
    ownerId: dto.id,
    toolKey: dto.toolKey,
    title: locale === 'en' ? dto.nameEn : dto.nameAr,
    titleEn: dto.nameEn,
    shortDescription: locale === 'en' ? (dto.descriptionEn ?? dto.descriptionAr) : dto.descriptionAr,
    category: toolCategoryMap[dto.category] ?? 'الإرشاد والتوجيه',
    executionLabel,
    availability: active ? 'متاحة الآن' : 'قريبًا',
    estimatedTime: dto.estimatedMinutes ? `${dto.estimatedMinutes} دقائق` : '',
    badge: dto.lifecycle,
    purpose: locale === 'en' ? (dto.descriptionEn ?? dto.descriptionAr) : dto.descriptionAr,
    howItWorks: [
      'تُراجع المدخلات على الخادم قبل التنفيذ.',
      dto.executionType === 'AI_DELEGATED' ? 'تُنشأ المسودة بالذكاء الاصطناعي اعتمادًا على المعلومات التي أدخلتها.' : dto.executionType === 'HYBRID' ? 'تُجمع البيانات من المجال المالك أولًا، ثم يُستخدم الذكاء الاصطناعي بصورة إرشادية عند توفره.' : 'يُنفذ المنطق المحدد دون نموذج ذكاء اصطناعي.',
      'لا تُحفظ النتيجة في حساب الطالب إلا بطلب حفظ صريح.',
    ],
    inputs: (dto.inputSchema?.fields ?? []).map((field) => `${field.labelAr}${field.required ? ' *' : ''}`),
    outputs: (dto.outputSchema?.fields ?? []).map((field) => field.labelAr),
    notes: dto.executionType === 'AI_DELEGATED' || dto.executionType === 'HYBRID'
      ? ['مخرجات الذكاء الاصطناعي مساعدة إرشادية وليست مصدر حقيقة للجامعة أو المنحة أو الحساب.']
      : undefined,
  };
}

function careerSalaryDecimal(value: unknown, scale: number) {
  const text = String(value).padStart(scale+1, '0');
  return scale ? text.slice(0,-scale)+'.'+text.slice(-scale) : text;
}

export function mapCareer(dto: PublicCareerJobDto): CareerOpportunityPreview {
  const metadata = asRecord(dto.metadata);
  const kind: CareerOpportunityKind =
    dto.opportunityType === 'INTERNSHIP' ? 'تدريب'
      : dto.opportunityType === 'GRADUATE_PROGRAM' ? 'برنامج خريجين'
        : dto.opportunityType === 'MENTORSHIP' ? 'إرشاد مهني'
          : dto.opportunityType === 'CAREER_EVENT' ? 'فعالية مهنية'
            : 'وظيفة';
  const workMode: CareerWorkMode =
    dto.remoteOption || dto.employmentType === 'REMOTE'
      ? 'عن بعد'
      : dto.employmentType === 'HYBRID'
        ? 'هجين'
        : 'حضوري';
  const employer = dto.employer?.displayName ?? 'جهة ناشرة';
  const experienceLevel = firstString(metadata.experienceLevel, 'غير محدد') as CareerExperienceLevel;
  return {
    id: dto.slug,
    ownerId: dto.id,
    publicId: dto.publicId,
    slug: dto.slug,
    countryReferenceId: dto.countryReferenceId,
    cityReferenceId: dto.cityReferenceId,
    title: dto.title,
    titleEn: firstString(asRecord(asRecord(metadata.localizedContent).en).title, dto.title),
    applicationChannel: metadata.applicationChannel === 'INTERNAL' ? 'INTERNAL' : 'EXTERNAL',
    employerName: employer,
    kind,
    subtype: dto.opportunityType,
    country: dto.country ?? dto.employer?.country ?? '',
    city: dto.city ?? dto.employer?.city ?? undefined,
    workMode,
    industry: dto.employer?.industry ?? dto.jobCategory,
    employmentType: dto.employmentType,
    experienceLevel,
    salaryLabel: dto.salaryRange?.minMinorUnits != null ? `${careerSalaryDecimal(dto.salaryRange.minMinorUnits, Number(dto.salaryRange.scale))}–${careerSalaryDecimal(dto.salaryRange.maxMinorUnits, Number(dto.salaryRange.scale))} ${String(dto.salaryRange.currencyCode)} / ${String(dto.salaryRange.period)}`
        : 'غير معلن',
    durationLabel: firstString(metadata.durationLabel) || undefined,
    summary: firstString(metadata.summary, dto.description.slice(0, 220)),
    description: dto.description,
    responsibilities: recordStringArray(metadata, 'responsibilities'),
    requirements: [dto.educationRequirement, ...(dto.languageRequirements ?? [])].filter(
      (value): value is string => Boolean(value),
    ),
    targetSkills: dto.requiredSkills ?? [],
    benefits: recordStringArray(metadata, 'benefits'),
    applicationSteps: recordStringArray(metadata, 'applicationSteps'),
    applicationDeadline: dto.applicationDeadline ?? undefined,
    externalPostingUrl: dto.externalPostingUrl ?? undefined,
    contextLinks: [],
    suggestTools: Boolean(metadata.suggestTools),
  };
}

// The home snapshot is a preview. Discovery pages own continuation and exact filters.
async function previewCursorPage<T>(fetchPage: (cursor?: string) => Promise<{ data: T[] }>): Promise<T[]> {
  return (await fetchPage()).data;
}
async function previewOffsetPage<T>(fetchPage: (page: number) => Promise<{ data: T[] }>): Promise<T[]> {
  return (await fetchPage(1)).data;
}

export async function loadPublishedUniversities(
  locale: PublicLiveLocale = 'ar',
): Promise<University[]> {
  const page = await ApiClient.getUniversities({ locale, limit: 8, summary: true });
  return page.data.map(mapPublicUniversityDto);
}
export async function loadPublishedMajors(locale: PublicLiveLocale = 'ar'): Promise<Major[]> {
  const page = await ApiClient.getMajors({ locale, limit: 12, summary: true });
  return page.data.map(mapPublicMajorDto);
}
export async function loadPublishedMajorFacets(
  degreeLevel?: string,
  locale: PublicLiveLocale = 'ar',
  signal?: AbortSignal,
) {
  return ApiClient.getMajorFacets({ degreeLevel, locale }, signal);
}
export async function searchPublishedMajors(
  filters: {
    search?: string;
    degreeLevel?: string;
    academicFieldOrDiscipline?: string;
    cursor?: string;
  },
  locale: PublicLiveLocale = 'ar', signal?: AbortSignal,
) {
  const page = await ApiClient.getMajors({ ...filters, locale, limit: 20, summary: true }, signal);
  return { data: page.data.map(mapPublicMajorDto), total: page.total, nextCursor: page.nextCursor };
}
export async function loadPublishedCountries(
  locale: PublicLiveLocale = 'ar',
): Promise<CountryDestination[]> {
  const preview = await ApiClient.getStudyDestinations({ page: 1, pageSize: 20, summary: true });
  return preview.data.map(item => mapCountry(item, locale));
}
export async function searchPublishedCountries(
  filters: {
    q?: string;
    region?: string;
    countryReferenceId?: string;
    page?: number;
    pageSize?: number;
    summary?: boolean;
  },
  locale: PublicLiveLocale = 'ar',
) {
  const result = await ApiClient.getStudyDestinations({ pageSize: 20, ...filters });
  return { ...result, data: result.data.map((dto) => mapCountry(dto, locale)) };
}
export async function loadPublishedExams(locale: PublicLiveLocale = 'ar'): Promise<Exam[]> {
  // Home marquee displays up to 14 featured cards; keep homepage load fast with a slim summary page.
  const first = await ApiClient.getInternationalTests({ locale, page: 1, pageSize: 14, summary: true });
  return first.data.map(mapExam);
}
export async function loadPublishedCourseFacets(
  filters: { originType?: string; accessType?: string; taxonomyNodeId?: string } = {
    originType: 'EXTERNAL_LINKED_COURSE',
  },
  locale: PublicLiveLocale = 'ar',
  signal?: AbortSignal,
): Promise<PublicCourseFacetsDto> {
  return ApiClient.getCourseFacets(filters, locale, signal);
}

const FEATURED_HOME_GLOBAL_COURSE_SLUGS = [
  'activate-ai-with-the-microsoft-education-ai-toolkit-e726',
  'cs50-s-introduction-to-artificial-intelligence-with-python-8406',
  'gen-ai-unlock-foundational-concepts-4ed5',
] as const;

/** Each home track has its own bounded published-owner query; global track streams first so the default homepage tab renders immediately. */
export async function loadPublishedCourses(
  locale: PublicLiveLocale = 'ar',
  onProgress?: (partial: {
    courses: Course[];
    paidCourses: Course[];
    importedCourses: ImportedCourse[];
    homeCoursePreviews: HomeCoursePreviews;
  }) => void,
): Promise<{
  courses: Course[];
  paidCourses: Course[];
  importedCourses: ImportedCourse[];
  homeCoursePreviews: HomeCoursePreviews;
}> {
  // Kick off native/paid in parallel, but never block the default global tab on them.
  const nativePaidPromise = Promise.allSettled([
    ApiClient.getCourses({ originType: 'NATIVE_MANARATAK_COURSE', limit: 3 }, locale),
    ApiClient.getCourses({ originType: 'PAID_COURSE', limit: 3 }, locale),
  ]);

  const curatedResults = await Promise.allSettled(
    FEATURED_HOME_GLOBAL_COURSE_SLUGS.map((slug) => ApiClient.getCourseBySlug(slug, locale)),
  );

  const curatedGlobal = curatedResults
    .filter(
      (r): r is PromiseFulfilledResult<Awaited<ReturnType<typeof ApiClient.getCourseBySlug>>> =>
        r.status === 'fulfilled' && r.value.originType === 'EXTERNAL_LINKED_COURSE',
    )
    .map((r) => mapCourse(r.value));

  let fallbackGlobalFailed = false;
  let fallbackGlobal: ReturnType<typeof mapCourse>[] = [];
  if (curatedGlobal.length < 3) {
    try {
      const res = await ApiClient.getCourses({ originType: 'EXTERNAL_LINKED_COURSE', limit: 3 }, locale);
      fallbackGlobal = res.data
        .filter((dto) => dto.originType === 'EXTERNAL_LINKED_COURSE')
        .map(mapCourse);
    } catch {
      fallbackGlobalFailed = true;
    }
  }

  const seenGlobalIds = new Set(curatedGlobal.map((item) => item.course.id));
  const global = [
    ...curatedGlobal,
    ...fallbackGlobal.filter((item) => !seenGlobalIds.has(item.course.id)),
  ].slice(0, 3);

  const globalFailed = global.length === 0 && fallbackGlobalFailed;
  const globalPreview = {
    courses: global.map((item) => item.course),
    status: (globalFailed ? 'unavailable' : global.length ? 'ready' : 'empty') as PublicLiveDomainStatus,
  };
  const importedCourses = global.flatMap((item) => (item.imported ? [item.imported] : []));

  // Immediately publish global courses to the homepage before native/paid complete.
  if (onProgress && global.length > 0) {
    onProgress({
      courses: [],
      paidCourses: [],
      importedCourses,
      homeCoursePreviews: {
        global: globalPreview,
        native: { courses: [], status: 'loading' },
      },
    });
  }

  const [nativeRes, paidRes] = await nativePaidPromise;

  const native =
    nativeRes.status === 'fulfilled'
      ? nativeRes.value.data
          .filter((dto) => dto.originType === 'NATIVE_MANARATAK_COURSE')
          .map(mapCourse)
      : [];
  const paid =
    paidRes.status === 'fulfilled'
      ? paidRes.value.data
          .filter((dto) => dto.originType === 'PAID_COURSE')
          .map(mapCourse)
      : [];

  const nativeFailed = nativeRes.status === 'rejected' || paidRes.status === 'rejected';
  const nativeCards = [...native, ...paid].map((item) => item.course);
  return {
    courses: [...native, ...paid].filter((item) => item.track === 'native').map((item) => item.course),
    paidCourses: [...native, ...paid].filter((item) => item.track === 'paid').map((item) => item.course),
    importedCourses,
    homeCoursePreviews: {
      global: globalPreview,
      native: { courses: nativeCards, status: nativeFailed ? 'unavailable' : nativeCards.length ? 'ready' : 'empty' },
    },
  };
}

function coursePreviewStatus(previews: HomeCoursePreviews): PublicLiveDomainStatus {
  if (Object.values(previews).some(preview => preview.status === 'unavailable')) return 'unavailable';
  return Object.values(previews).some(preview => preview.courses.length > 0) ? 'ready' : 'empty';
}
export async function loadPublishedArticles(
  locale: PublicLiveLocale = 'ar',
): Promise<PublicArticle[]> {
  // Single fast homepage editorial fetch; filter out FAQ/STATIC_PAGE client-side.
  const editorialTypes = new Set(['ARTICLE', 'NEWS', 'STUDY_GUIDE', 'CHECKLIST']);
  const page = await ApiClient.getCmsContent({ locale, page: 1, pageSize: 20 });
  return (page.data || [])
    .filter((item) => editorialTypes.has(String(item.contentType || '').toUpperCase()))
    .map(mapArticle);
}
export async function loadPublishedServices(locale: PublicLiveLocale = 'ar'): Promise<Service[]> {
  const page = await ApiClient.getServices({ limit: 20, locale });
  return page.data.map((row) => mapService(row, locale));
}
export async function loadPublishedCareers(locale: PublicLiveLocale = 'ar'): Promise<CareerOpportunityPreview[]> {
  const page = await ApiClient.getCareerJobs({ limit: 20, locale });
  return page.data.map(mapCareer);
}
export async function loadPublishedTools(
  locale: PublicLiveLocale = 'ar',
): Promise<StudentToolPreview[]> {
  const result = await ApiClient.getStudentTools();
  return result
    .filter((item) => item.availability.publicEnabled)
    .map((item) => mapTool(item, locale));
}

const snapshotCache = new Map<string, { result: PublicLiveLoadResult; timestamp: number }>();
const snapshotEpochs = new Map<string, number>();
const inFlightSnapshots = new Map<string, Promise<PublicLiveLoadResult>>();
const SNAPSHOT_CACHE_TTL_MS = 3 * 60 * 1000; // 3 minutes in-memory cache
const PERSISTED_SNAPSHOT_TTL_MS = 15 * 60 * 1000; // 15 minutes instant SWR cache
const PERSISTED_SNAPSHOT_PREFIX = 'mn_public_live_snapshot_v1_';

function readPersistedSnapshot(locale: PublicLiveLocale): PublicLiveLoadResult | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    const raw = window.localStorage.getItem(`${PERSISTED_SNAPSHOT_PREFIX}${locale}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { timestamp?: number; result?: PublicLiveLoadResult };
    if (!parsed?.result?.data || typeof parsed.timestamp !== 'number') return null;
    if (Date.now() - parsed.timestamp > PERSISTED_SNAPSHOT_TTL_MS) return null;
    return parsed.result;
  } catch {
    return null;
  }
}

function writePersistedSnapshot(locale: PublicLiveLocale, result: PublicLiveLoadResult): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    const hasCoreData =
      result.data.scholarships.length > 0 ||
      Boolean(result.data.homeCoursePreviews?.global?.courses?.length);
    if (!hasCoreData) return;
    window.localStorage.setItem(
      `${PERSISTED_SNAPSHOT_PREFIX}${locale}`,
      JSON.stringify({ timestamp: Date.now(), result }),
    );
  } catch {
    // Ignore storage quota or private-mode failures
  }
}

export async function refreshPublishedTools(
  locale: PublicLiveLocale,
): Promise<StudentToolPreview[]> {
  const tools = await loadPublishedTools(locale);
  const cached = snapshotCache.get(`snapshot_${locale}`);
  if (cached) cached.result = { ...cached.result, data: { ...cached.result.data, tools }, statuses: { ...cached.result.statuses, tools: tools.length ? 'ready' : 'empty' } };
  return tools;
}

export async function refreshPublishedCountries(locale: PublicLiveLocale): Promise<CountryDestination[]> {
  const countries = await loadPublishedCountries(locale);
  const cached = snapshotCache.get(`snapshot_${locale}`);
  if (cached) cached.result = { ...cached.result, data: { ...cached.result.data, countries }, statuses: { ...cached.result.statuses, countries: countries.length ? 'ready' : 'empty' } };
  return countries;
}

export async function refreshPublishedArticles(locale: PublicLiveLocale): Promise<PublicArticle[]> {
  const articles = await loadPublishedArticles(locale);
  const cached = snapshotCache.get(`snapshot_${locale}`);
  if (cached) cached.result = { ...cached.result, data: { ...cached.result.data, articles }, statuses: { ...cached.result.statuses, articles: articles.length ? 'ready' : 'empty' } };
  return articles;
}

export async function refreshPublishedServices(locale: PublicLiveLocale): Promise<Service[]> {
  const services = await loadPublishedServices(locale);
  const cached = snapshotCache.get(`snapshot_${locale}`);
  if (cached) cached.result = { ...cached.result, data: { ...cached.result.data, services }, statuses: { ...cached.result.statuses, services: services.length ? 'ready' : 'empty' } };
  return services;
}

export async function refreshPublishedCourses(locale: PublicLiveLocale) {
  const courses = await loadPublishedCourses(locale);
  const cached = snapshotCache.get(`snapshot_${locale}`);
  const status = coursePreviewStatus(courses.homeCoursePreviews);
  if (cached) cached.result = {...cached.result, data:{...cached.result.data,...courses},statuses:{...cached.result.statuses,courses:status}};
  return courses;
}

export async function refreshPublishedUniversities(locale: PublicLiveLocale): Promise<University[]> {
  const universities = await loadPublishedUniversities(locale);
  const cached = snapshotCache.get(`snapshot_${locale}`);
  if (cached) cached.result = { ...cached.result, data: { ...cached.result.data, universities }, statuses: { ...cached.result.statuses, universities: universities.length ? 'ready' : 'empty' } };
  return universities;
}

export async function refreshPublishedScholarships(locale: PublicLiveLocale): Promise<Scholarship[]> {
  const rows = await previewCursorPage(cursor => ApiClient.getScholarships({ cursor, limit: 20, summary: true }, locale));
  const scholarships = rows.map(dto => mapPublicScholarshipDto(dto));
  const cached = snapshotCache.get(`snapshot_${locale}`);
  if (cached) cached.result = { ...cached.result, data: { ...cached.result.data, scholarships },
    statuses: { ...cached.result.statuses, scholarships: scholarships.length ? 'ready' : 'empty' } };
  return scholarships;
}

export async function refreshPublishedMajors(locale: PublicLiveLocale): Promise<Major[]> {
  const majors = await loadPublishedMajors(locale);
  const cached = snapshotCache.get(`snapshot_${locale}`);
  if (cached) cached.result = { ...cached.result, data: { ...cached.result.data, majors },
    statuses: { ...cached.result.statuses, majors: majors.length ? 'ready' : 'empty' } };
  return majors;
}

export async function refreshPublishedExams(locale: PublicLiveLocale): Promise<Exam[]> {
  const exams = await loadPublishedExams(locale);
  const cached = snapshotCache.get(`snapshot_${locale}`);
  if (cached) {
    cached.result = { ...cached.result, data: { ...cached.result.data, exams },
      statuses: { ...cached.result.statuses, exams: exams.length ? 'ready' : 'empty' } };
  }
  return exams;
}

export function peekPublicLiveSnapshot(locale: PublicLiveLocale = 'ar'): PublicLiveLoadResult | null {
  const cacheKey = `snapshot_${locale}`;
  const cached = snapshotCache.get(cacheKey);
  if (cached) return cached.result;
  return readPersistedSnapshot(locale);
}

export async function loadPublicLiveSnapshot(
  locale: PublicLiveLocale = 'ar',
  forceRefresh = false,
  onPartialUpdate?: (snapshot: PublicLiveLoadResult) => void,
): Promise<PublicLiveLoadResult> {
  const cacheKey = `snapshot_${locale}`;

  if (!forceRefresh) {
    const cached = snapshotCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < SNAPSHOT_CACHE_TTL_MS) {
      onPartialUpdate?.(cached.result);
      return cached.result;
    }
    const existingInFlight = inFlightSnapshots.get(cacheKey);
    if (existingInFlight) {
      return existingInFlight;
    }
  }

  const epoch = (snapshotEpochs.get(cacheKey) ?? 0) + 1;
  snapshotEpochs.set(cacheKey, epoch);
  const fetchPromise = (async () => {
    const prior = snapshotCache.get(cacheKey)?.result ?? readPersistedSnapshot(locale);
    const data = prior ? { ...emptyData(), ...prior.data } : emptyData();
    const statuses = prior ? { ...emptyStatuses(), ...prior.statuses } : emptyStatuses();
    const errors: Partial<Record<PublicLiveDomain, string>> = {};
    const emitPartial = () => {
      if (!onPartialUpdate || snapshotEpochs.get(cacheKey) !== epoch) return;
      onPartialUpdate({
        data: { ...data },
        statuses: { ...statuses },
        errors: { ...errors },
      });
    };
    if (prior) {
      emitPartial();
    }
    const loaders: Array<[PublicLiveDomain, () => Promise<unknown>]> = [
      ['scholarships', () => previewCursorPage((cursor) => ApiClient.getScholarships({ cursor, limit: 8, summary: true }, locale)).then((rows) => rows.map((dto) => mapPublicScholarshipDto(dto)))],
      ['courses', () => loadPublishedCourses(locale, (partialCourses) => {
        data.courses = partialCourses.courses;
        data.paidCourses = partialCourses.paidCourses;
        data.importedCourses = partialCourses.importedCourses;
        data.homeCoursePreviews = partialCourses.homeCoursePreviews;
        statuses.courses = 'ready';
        emitPartial();
      })],
      ['universities', () => loadPublishedUniversities(locale)],
      ['majors', () => loadPublishedMajors(locale)],
      ['countries', () => loadPublishedCountries(locale)],
      ['exams', () => loadPublishedExams(locale)],
      ['articles', () => loadPublishedArticles(locale)],
      ['services', () => loadPublishedServices(locale)],
      ['careers', () => loadPublishedCareers(locale)],
      ['tools', () => loadPublishedTools(locale)],
    ];
    await Promise.all(loaders.map(async ([domain, loader]) => {
      const runWithSilentRetry = async (): Promise<unknown> => {
        try {
          return await loader();
        } catch {
          await new Promise((resolve) => window.setTimeout(resolve, 500));
          return await loader();
        }
      };
      try {
        const result = await runWithSilentRetry();
        if (domain === 'courses') {
          const value = result as Awaited<ReturnType<typeof loadPublishedCourses>>;
          data.courses = value.courses; data.paidCourses = value.paidCourses; data.importedCourses = value.importedCourses;
          data.homeCoursePreviews = value.homeCoursePreviews;
          statuses.courses = coursePreviewStatus(value.homeCoursePreviews);
          delete errors.courses;
          emitPartial();
          return;
        }
        (data as unknown as Record<string, unknown>)[domain] = result;
        const size = Array.isArray(result) ? result.length : 0;
        statuses[domain] = size ? 'ready' : 'empty';
        delete errors[domain];
        emitPartial();
      } catch (error) {
        if (statuses[domain] !== 'ready') {
          statuses[domain] = 'unavailable';
          errors[domain] = error instanceof Error ? error.message : `Failed to load ${domain}`;
          emitPartial();
        }
      }
    }));
    const finalResult = { data, statuses, errors };
    if (snapshotEpochs.get(cacheKey) === epoch) {
      snapshotCache.set(cacheKey, { result: finalResult, timestamp: Date.now() });
      writePersistedSnapshot(locale, finalResult);
    }
    return finalResult;
  })().finally(() => {
    if (snapshotEpochs.get(cacheKey) === epoch) inFlightSnapshots.delete(cacheKey);
  });

  inFlightSnapshots.set(cacheKey, fetchPromise);
  return fetchPromise;
}
