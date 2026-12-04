import {MajorDto, MajorContentSectionDto, PublicMajorDto} from './majors';
import {MajorStatus} from './enums';

function extractBasicTableMap(sections: readonly MajorContentSectionDto[]): Map<string, string> {
  const map = new Map<string, string>();
  for (const section of sections) {
    if (!section.content?.includes('|')) continue;
    for (const rawLine of section.content.split(/\r?\n/)) {
      const line = rawLine.trim();
      if (!line.startsWith('|') || /^\|[\s:-]+\|/.test(line)) continue;
      const cells = line
        .split('|')
        .slice(1, -1)
        .map((c) => c.replace(/`/g, '').trim());
      if (cells.length >= 2 && cells[0] && cells[1] && !['العنصر', 'الحقل', 'البند'].includes(cells[0])) {
        if (!map.has(cells[0])) map.set(cells[0], cells[1]);
      }
    }
  }
  return map;
}

function extractFellowshipDuration(sections: readonly MajorContentSectionDto[]): string | undefined {
  for (const section of sections) {
    if (!['benefits', 'overview', 'identity'].includes(section.sectionKey)) continue;
    const text = section.content ?? '';
    const rangeMatch = text.match(/(?:لمدة|مدته[ا]?)\s*(\d+\s*(?:إلى|الى|-|–)\s*\d+\s*(?:سنوات|سنة))/);
    if (rangeMatch?.[1]) return rangeMatch[1].trim();
    const numMatch = text.match(/(?:لمدة|مدته[ا]?)\s*(\d+\s*(?:سنوات|سنة|أشهر|شهور))/);
    if (numMatch?.[1]) return numMatch[1].trim();
    if (/(?:لمدة|مدته[ا]?)\s*سنتين/.test(text)) return 'سنتان';
    if (/(?:لمدة|مدته[ا]?)\s*سنة(?:\s+واحدة)?(?![\u0621-\u064A])/.test(text)) return 'سنة واحدة';
  }
  return undefined;
}

function normalizeAcademicFieldDisplay(value?: string): string | undefined {
  if (!value?.trim()) return undefined;
  let cleaned = value.trim();
  if (/الكلية\s+أو\s+المجال\s+الأكاديمي\s+الأقرب|المجال\s+الأكاديمي\s+الأقرب|^تخصص\s+أكاديمي$|^غير\s+مصنف$/u.test(cleaned)) {
    return undefined;
  }
  cleaned = cleaned
    .replace(/[،,؛]\s*(?:و?غالبًا|وقد|أو|ضمن|بالتعاون|عادةً?|بحسب|ويطرح|مع\s+إمكان).*$/u, '')
    .replace(/\s+(?:بحسب|ضمن|بالتعاون|وفق)\s+.*$/u, '')
    .replace(/\s+أو\s+.*$/u, '')
    .replace(/^(?:كلي[ةه]\s+|Faculty\s+of\s+|College\s+of\s+)/i, '')
    .replace(/[،,;؛.]+$/g, '')
    .trim();
  if (!cleaned || ['الكلية', 'غير مصنف', 'تخصص أكاديمي'].includes(cleaned)) return undefined;
  return cleaned;
}

/** Public exposure is explicit at every nested boundary. Drafts/evidence/admin JSON never spread. */
export function publicMajorProjection(major:MajorDto,sections:readonly MajorContentSectionDto[]=[]):PublicMajorDto {
  const text=(value:unknown)=>typeof value==='string' && value.trim()?value.trim():undefined;
  const strings=(value:unknown)=>Array.isArray(value)?value.filter((item):item is string=>typeof item==='string').slice(0,100):undefined;
  const asObj=(value:unknown)=>value && typeof value==='object' && !Array.isArray(value) ? (value as Record<string,unknown>) : {};
  const optional={...(major as unknown as Record<string,unknown>),...(major.optionalFields ?? {})};
  const meta=asObj(optional.metadata);
  const filteredSections = sections.filter(section=>section.locale ? section.reviewStatus==='PUBLISHED' : ['APPROVED','PUBLISHED'].includes(section.reviewStatus ?? ''));
  const tableMap = extractBasicTableMap(filteredSections.length ? filteredSections : sections);

  const tableField =
    tableMap.get('الكلية أو المجال الأكاديمي') ??
    tableMap.get('المجال الأكاديمي') ??
    tableMap.get('المجال المهني أو البحثي') ??
    tableMap.get('الكلية');
  const taxonomyFieldAr =
    text(asObj(major.discipline?.localizedNames).ar) ??
    text(asObj(major.academicField?.localizedNames).ar) ??
    text(asObj(major.profiles?.[0]?.discipline?.localizedNames).ar) ??
    text(asObj(major.profiles?.[0]?.academicField?.localizedNames).ar);
  const resolvedAcademicField =
    normalizeAcademicFieldDisplay(tableField) ??
    normalizeAcademicFieldDisplay(text(major.academicFieldOrDiscipline)) ??
    normalizeAcademicFieldDisplay(text(optional.academicFieldOrDiscipline)) ??
    normalizeAcademicFieldDisplay(text(meta.sourceAcademicContext)) ??
    normalizeAcademicFieldDisplay(taxonomyFieldAr) ??
    normalizeAcademicFieldDisplay(text(major.facultyName)) ??
    normalizeAcademicFieldDisplay(text(major.collegeOrFaculty));
  const resolvedCollege =
    normalizeAcademicFieldDisplay(
      tableMap.get('الكلية أو المجال الأكاديمي') ??
        tableMap.get('الكلية') ??
        text(major.collegeOrFaculty) ??
        text(major.facultyName) ??
        text(meta.sourceAcademicContext),
    ) ?? resolvedAcademicField;
  const resolvedDuration =
    tableMap.get('المدة الشائعة للدراسة') ??
    tableMap.get('المدة الشائعة') ??
    tableMap.get('المدة الشائعة الاسترشادية') ??
    tableMap.get('مدة الدراسة') ??
    tableMap.get('المدة وطبيعة التوفر') ??
    text(optional.studyDuration) ??
    text(optional.duration) ??
    extractFellowshipDuration(filteredSections.length ? filteredSections : sections);
  const resolvedDescription =
    text(optional.description) ??
    tableMap.get('الوصف المختصر') ??
    tableMap.get('وصف مختصر');

  const profiles=(major.profiles ?? []).filter(profile=>profile.status===MajorStatus.PUBLISHED && profile.currentPublishedVersionId).map(profile=>({
    id:profile.id,majorId:profile.majorId,level:profile.level,code:profile.code,degreeLevelId:profile.degreeLevelId,
    profileType:profile.profileType,displayName:profile.displayName,localizedNameAr:profile.localizedNameAr,localizedNameEn:profile.localizedNameEn,
    academicFieldId:profile.academicFieldId,disciplineId:profile.disciplineId,currentPublishedVersionId:profile.currentPublishedVersionId,status:MajorStatus.PUBLISHED,
  }));
  return {publicId:major.publicId,slug:major.slug,canonicalName:major.canonicalName,displayName:major.displayName,
    localizedNameAr:major.localizedNameAr,localizedNameEn:major.localizedNameEn,degreeLevel:major.degreeLevel,
    classificationCode:major.classificationCode,academicFieldId:major.academicFieldId,disciplineId:major.disciplineId,
    ...(resolvedAcademicField ? { academicFieldOrDiscipline: resolvedAcademicField } : {}),
    ...(resolvedCollege ? { collegeOrFaculty: resolvedCollege } : {}),
    ...(resolvedDuration ? { studyDuration: resolvedDuration } : {}),
    currentPublishedVersionId:major.currentPublishedVersionId,profiles,
    description:resolvedDescription,studentFriendlySummary:text(optional.studentFriendlySummary),
    acquiredSkills:strings(optional.acquiredSkills),careerOutcomes:strings(optional.careerOutcomes),typicalCourses:strings(optional.typicalCourses),
    contentSections:filteredSections.map(section=>{
      const secMeta = asObj(section.metadata);
      const safeMeta: Record<string, unknown> = {};
      if (typeof secMeta.sourceLevel === 'number') safeMeta.sourceLevel = secMeta.sourceLevel;
      if (typeof secMeta.sourceMainTitle === 'string' && secMeta.sourceMainTitle.trim()) safeMeta.sourceMainTitle = secMeta.sourceMainTitle.trim();
      return {
        sectionKey:section.sectionKey,
        ...(section.locale?{locale:section.locale}:{}),
        title:section.title,
        content:section.content,
        reviewStatus:section.reviewStatus,
        ...(Object.keys(safeMeta).length ? { metadata: safeMeta } : {}),
      };
    }),
  } as PublicMajorDto;
}
