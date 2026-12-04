import {approvedOwnerDescriptions} from '../../localization/OwnerLocalizedDescription';
import { normalizeCourseDeliveryPolicy, courseLessonAccess } from '@manaratak/domain';
import {
  CourseAccessType,
  CourseImportCompletenessState,
  CourseOriginType,
  CourseStatus,
  ICourseRepository,
  ICourseCurriculumRepository,
  CourseContentStatus,
  PaginatedCourseResult,
  PublicCourseDto,
  PublicCourseFilters
} from '@manaratak/domain';
import { DEFAULT_LOCALE, isSupportedLocale, type SupportedLocale } from '@manaratak/shared';
import { ApplicationLocaleProjectionService } from '../../localization/ApplicationLocaleProjectionService';

type LocalizableCourseSummary = {
  displayName: string;
  localizedNames?: Record<string, string>;
};

export class PublicCourseUseCases {
  private readonly localeProjection = new ApplicationLocaleProjectionService();

  constructor(private readonly repository: ICourseRepository, private readonly curriculumRepository?: ICourseCurriculumRepository) {}

  public async listCourses(
    filters: PublicCourseFilters,
    locale: SupportedLocale = DEFAULT_LOCALE,
  ): Promise<PaginatedCourseResult<PublicCourseDto>> {
    const paginated = await this.repository.listPublished(filters);

    return {
      ...paginated,
      data: paginated.data.map((course) => this.mapToPublicDto(course, locale))
    };
  }

  public async listFacets(filters?: { originType?: CourseOriginType; taxonomyNodeId?: string }) {
    if (!this.repository.listPublishedFacets) {
      return { total: 0, academicFields: [], majors: [], platforms: [], languages: [], levels: [] };
    }
    return this.repository.listPublishedFacets(filters);
  }

  public async getCourse(
    slug: string,
    locale: SupportedLocale = DEFAULT_LOCALE,
  ): Promise<PublicCourseDto> {
    const course = await this.repository.findPublishedBySlug(slug);

    if (!course || course.status !== CourseStatus.PUBLISHED || course.completenessStatus !== CourseImportCompletenessState.COMPLETE || !this.publicEligible(course)) {
      throw new Error('Course not found');
    }

    if (course.originType === CourseOriginType.EXTERNAL_LINKED_COURSE && (!this.repository.isPubliclyEligible || !await this.repository.isPubliclyEligible(course.id))) throw new Error('Course not found');
    const result = this.mapToPublicDto(course, locale);
    if (course.originType !== CourseOriginType.EXTERNAL_LINKED_COURSE && this.curriculumRepository) {
      const curriculum = await this.curriculumRepository.getCurriculumSnapshot(course.id);
      const modules = curriculum.modules.filter(module=>module.status !== CourseContentStatus.ARCHIVED).sort((a,b)=>a.position-b.position);
      result.curriculumModules = modules.map(module=>({title:module.title,description:module.description ?? ''}));
      const moduleIds = new Set(modules.map(module=>module.id));
      result.lessonsCount = curriculum.lessons.filter(lesson=>lesson.status!==CourseContentStatus.ARCHIVED && moduleIds.has(lesson.moduleId)).length;
    }
    return result;
  }

  public localizeRelationshipPage<T extends LocalizableCourseSummary>(
    result: PaginatedCourseResult<T>,
    locale: SupportedLocale = DEFAULT_LOCALE,
  ): PaginatedCourseResult<T> {
    return {
      ...result,
      data: result.data.map((course) => {
        const { localizedNames: _localizedNames, ...publicCourse } = course;
        return {
          ...publicCourse,
          displayName: this.resolveDisplayName(course.displayName, course.localizedNames, locale),
        } as T;
      }),
    };
  }

  private async previewDefinition(slug: string) {
    const course = await this.repository.findPublishedBySlug(slug);
    if (
      !course || course.status !== CourseStatus.PUBLISHED || course.completenessStatus !== CourseImportCompletenessState.COMPLETE ||
      course.originType !== CourseOriginType.NATIVE_MANARATAK_COURSE ||
      !this.curriculumRepository?.getLearningVersion
    )
      throw Error('Course not found');
    const definition = await this.curriculumRepository.getLearningVersion(
      course.id,
      course.version,
      course.updatedAt,
    );
    if (!definition) throw Error('Course not found');
    return { course, definition };
  }

  public async preview(slug: string, locale: SupportedLocale = DEFAULT_LOCALE) {
    const { course, definition } = await this.previewDefinition(slug);
    const summary = this.mapToPublicDto(course, locale);
    const curriculum = definition.curriculum,
      policy = normalizeCourseDeliveryPolicy(definition.course.optionalFields?.deliveryPolicy);
    const previewIds = new Set(
      courseLessonAccess(curriculum, policy, [])
        .filter((row) => row.previewAvailable)
        .map((row) => row.lessonId),
    );
    const modules = curriculum.modules
      .filter((row) => row.status !== CourseContentStatus.ARCHIVED)
      .sort((a, b) => a.position - b.position);
    const moduleIds = new Set(modules.map((row) => row.id));
    return {
      course: {
        id: course.id,
        slug,
        displayName: summary.displayName,
        description: summary.description,
        learningOutcomes: summary.learningOutcomes,
      },
      curriculum: {
        modules: modules.map(({ id, title, position }) => ({ id, title, position })),
        lessons: curriculum.lessons
          .filter(
            (row) => row.status !== CourseContentStatus.ARCHIVED && moduleIds.has(row.moduleId),
          )
          .sort((a, b) => a.position - b.position)
          .map(({ id, moduleId, title, summary, position, contentText }) => ({
            id,
            moduleId,
            title,
            summary,
            position,
            previewAvailable: previewIds.has(id),
            contentText: previewIds.has(id) ? contentText : null,
          })),
        contentBlocks: (curriculum.contentBlocks ?? [])
          .filter(
            (row) =>
              row.status !== 'ARCHIVED' && row.type !== 'QUIZ' && previewIds.has(row.lessonId),
          )
          .map(({ id, lessonId, type, payload, assetReferenceId, position, version }) => ({
            id,
            lessonId,
            type,
            payload,
            assetReferenceId,
            quizId: null,
            position,
            version,
          })),
        assets: curriculum.assets
          .filter((row) => previewIds.has(row.lessonId))
          .map(({ id, lessonId, title, assetType, position, isRequired }) => ({
            id,
            lessonId,
            title,
            assetType,
            position,
            isRequired,
          })),
      },
    };
  }

  public async resolvePreviewAsset(slug: string, lessonId: string, referenceId: string) {
    const { definition } = await this.previewDefinition(slug);
    const policy = normalizeCourseDeliveryPolicy(definition.course.optionalFields?.deliveryPolicy);
    if (
      !courseLessonAccess(definition.curriculum, policy, []).some(
        (row) => row.lessonId === lessonId && row.previewAvailable,
      )
    )
      throw Error('Course preview not found');
    const asset = definition.curriculum.assets.find(
      (row) => row.id === referenceId && row.lessonId === lessonId,
    );
    if (!asset) throw Error('Course preview not found');
    return asset.assetId;
  }

  private mapToPublicDto(course: any, locale: SupportedLocale): PublicCourseDto {
    const optional =
      course.optionalFields && typeof course.optionalFields === 'object' && !Array.isArray(course.optionalFields)
        ? (course.optionalFields as Record<string, unknown>)
        : {};
    const optionalPublic = this.pickOptionalPublicFields(optional);
    const descriptions = approvedOwnerDescriptions('COURSE', course);
    const pair = descriptions[locale];
    const rawOwnerDesc =
      optional.ownerLocalizedDescriptions && typeof optional.ownerLocalizedDescriptions === 'object' && !Array.isArray(optional.ownerLocalizedDescriptions)
        ? (optional.ownerLocalizedDescriptions as Record<string, any>)[locale]
        : undefined;
    const displayFields =
      pair && rawOwnerDesc?.displayFields && typeof rawOwnerDesc.displayFields === 'object' && !Array.isArray(rawOwnerDesc.displayFields)
        ? (rawOwnerDesc.displayFields as Record<string, unknown>)
        : {};
    const fieldStr = (k: string) =>
      typeof displayFields[k] === 'string' && (displayFields[k] as string).trim()
        ? (displayFields[k] as string).trim()
        : undefined;
    const localized = optional.localizedNames && typeof optional.localizedNames === 'object'
      ? (optional.localizedNames as Record<string, unknown>)[locale] : undefined;
    const contentLanguage = {requestedLocale: locale, sourceLanguage: course.learningLanguageRaw ?? course.learningLanguage ?? null, titleFallback: !(pair?.displayName || (typeof localized === 'string' && localized.trim()))};
    const canonicalProvider = course.providerDisplayName ?? course.providerName ?? course.platformName ?? null;
    const localizedEn =
      optional.localizedNames && typeof optional.localizedNames === 'object' && !Array.isArray(optional.localizedNames)
        ? (optional.localizedNames as Record<string, unknown>).en
        : undefined;
    const resolvedTitleEn =
      descriptions.en?.displayName ??
      (typeof optional.titleEn === 'string' && optional.titleEn.trim() ? optional.titleEn.trim() : undefined) ??
      (typeof localizedEn === 'string' && localizedEn.trim() ? localizedEn.trim() : undefined) ??
      (typeof course.originalSourceTitle === 'string' &&
      /[A-Za-z]/.test(course.originalSourceTitle) &&
      !/[\u0600-\u06FF]/.test(course.originalSourceTitle)
        ? course.originalSourceTitle.trim()
        : undefined);
    const rawDifficulty = (locale === 'ar' ? fieldStr('difficultyLevel') : undefined) ?? course.difficultyLevel ?? null;
    const normalizedDiffCheck = (rawDifficulty ?? '').trim().toLowerCase();
    const isUnspecifiedDiff =
      !normalizedDiffCheck ||
      normalizedDiffCheck.includes('غير محدد') ||
      normalizedDiffCheck.includes('not officially specified') ||
      normalizedDiffCheck === 'unspecified';
    const resolvedDifficultyLevel = isUnspecifiedDiff
      ? (locale === 'ar' ? 'مبتدئ / متوسط' : 'Beginner / Intermediate')
      : rawDifficulty;
    const resolvedCategory =
      (locale === 'ar' ? course.academicFieldAr : course.academicFieldEn) ??
      course.category ??
      course.academicFieldAr ??
      course.academicFieldEn ??
      null;
    return {
      contentLanguage,
      ownerId: course.id,
      publicId: course.publicId,
      slug: course.slug,
      displayName: this.resolveDisplayName(course.displayName, optional.localizedNames, locale),
      canonicalName: course.canonicalName,
      titleEn: resolvedTitleEn,
      relatedMajors: course.relatedMajors ?? [],
      accessType: course.accessType,
      originType: course.originType,
      directCourseUrl: course.directCourseUrl,
      externalProviderId: course.externalProviderId ?? null,
      isStudyFree: course.isStudyFree ?? null,
      isFreeCertificate: course.isFreeCertificate ?? null,
      certificateType: (locale === 'ar' ? fieldStr('certificateType') : undefined) ?? course.certificateType ?? null,
      learningLanguageReferenceId: course.learningLanguageReferenceId ?? null,
      platformName: canonicalProvider ?? course.platformName ?? null,
      providerName: canonicalProvider ?? null,
      learningLanguage: (locale === 'ar' ? fieldStr('learningLanguageLabel') : undefined) ?? course.learningLanguage ?? null,
      studyDuration: (locale === 'ar' ? fieldStr('studyDuration') : undefined) ?? course.studyDuration ?? null,
      certificateAvailable: course.certificateAvailable ?? null,
      category: resolvedCategory,
      academicFieldId: course.academicFieldId ?? null,
      academicFieldAr: course.academicFieldAr ?? null,
      academicFieldEn: course.academicFieldEn ?? null,
      difficultyLevel: resolvedDifficultyLevel,
      sourceUrl: course.sourceUrl ?? null,
      officialSourceUrl: course.officialSourceUrl ?? null,
      thumbnailAssetId: course.thumbnailAssetId ?? null,
      shortCourseTopicsRaw: (locale === 'ar' ? fieldStr('shortTopics') : undefined) ?? course.shortCourseTopicsRaw ?? null,
      studyLevelRaw: course.studyLevelRaw ?? null,
      studyDurationRaw: course.studyDurationRaw ?? null,
      learningLanguageRaw: course.learningLanguageRaw ?? null,
      ...optionalPublic,
      ...(pair ? {displayName:pair.displayName,description:pair.description} : {}),
      updatedAt: course.updatedAt,
    };
  }

  private resolveDisplayName(
    sourceValue: string,
    localizedNames: unknown,
    locale: SupportedLocale,
  ): string {
    const localizedValues: Partial<Record<SupportedLocale, string>> = {};
    if (localizedNames && typeof localizedNames === 'object' && !Array.isArray(localizedNames)) {
      for (const [candidateLocale, value] of Object.entries(localizedNames as Record<string, unknown>)) {
        if (!isSupportedLocale(candidateLocale) || typeof value !== 'string' || !value.trim()) continue;
        localizedValues[candidateLocale] = value.trim();
      }
    }
    return (
      this.localeProjection.resolveValue<string>({
      requestedLocale: locale,
      sourceValue,
      localizedValues,
    }).value ?? sourceValue
    );
  }

  private pickOptionalPublicFields(optional: Record<string, unknown>): Partial<PublicCourseDto> {
    const allowed = [
      'courseContent', 'acquiredSkills', 'description', 'instructor', 'prerequisites', 'targetAudience', 'learningOutcomes', 'relatedMajorsOrFields',
    ] as const;
    const result: Record<string, unknown> = {};
    for (const key of allowed) if (optional[key] !== undefined) result[key] = optional[key];
    return result as Partial<PublicCourseDto>;
  }

  private publicEligible(course: any): boolean {
    if (course.originType !== CourseOriginType.EXTERNAL_LINKED_COURSE) return true;
    return (
      [CourseAccessType.FREE_STUDY, CourseAccessType.FREE_STUDY_AND_CERTIFICATE].includes(course.accessType)
      && course.isStudyFree === true
    );
  }
}
