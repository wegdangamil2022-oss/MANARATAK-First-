import { PrismaUniversityProgramReadPort } from '../universities/PrismaUniversityProgramReadPort';
import type { IUniversityProgramReadPort, UniversityProgramReferenceV1 } from '@manaratak/domain';
import {ScholarshipReferenceLifecycle} from './ScholarshipReferenceLifecycle';
import {boundedCursorLimit, encodeStableCursor} from '../api-foundation/StableCursor';
import {
  cleanFacetText,
  decodeOffsetCursor,
  encodeOffsetCursor,
  isCleanFacetValue,
  majorPrestigeRank,
} from '../catalog-ranking/CatalogPrestigeRanking';
import type {PublishedProgramScholarshipPage, PublicScholarshipFacetsDto, PublicScholarshipMajorFacet} from '@manaratak/domain';
import { Prisma, PrismaClient } from '@prisma/client';
import {
  AtomicPersistenceContext,
  CreateScholarshipDto,
  IScholarshipRepository,
  ITransactionalScholarshipRepository,
  PublicScholarshipFilters,
  ScholarshipDto,
  ScholarshipCompletenessState,
  ScholarshipFilters,
  ScholarshipPage,
  ScholarshipStatus,
  ScholarshipPublicationStatus,
  ScholarshipRepositoryUpdateDto,
  ScholarshipVerificationStatus,
  MajorStatus,
  UniversityStatus,
  assertUniversityProgramParent,
} from '@manaratak/domain';

interface ScholarshipTransactionContext extends AtomicPersistenceContext {
  readonly transactionClient: Prisma.TransactionClient;
}

type AdminScholarshipFilters = ScholarshipFilters & {
  fundingCoverage?: string; sponsorName?: string; verificationStatus?: ScholarshipVerificationStatus;
  translationState?: 'NEEDS_TRANSLATION' | 'TRANSLATED'; deadlineFrom?: Date; deadlineTo?: Date;
  sourceType?: string; query?: string; translationLocale?:'ar'|'en';sort?:'CREATED_DESC'|'UPDATED_DESC'|'DEADLINE_ASC'|'COMPLETENESS_ASC';
};


const LEGACY_COMPATIBILITY_KEYS = [
  'description',
  'notes',
  'fundingCoverage',
  'coverageDetails',
  'eligibleMajorsOrFields',
  'degreeLevel',
  'studyCountry',
  'applicationLink',
  'sponsorName',
  'requiredDocuments',
  'eligibilityCriteria',
  'studyLanguage',
  'targetUniversities',
  'targetAcademicPrograms',
  'fundingAmount',
  'currency',
  'duration',
  'localizedNames',
  'metadata',
] as const;

type LegacyCompatibilityKey = (typeof LEGACY_COMPATIBILITY_KEYS)[number];

const RESERVED_OPTIONAL_KEYS = new Set([
  'id', 'publicId', 'slug', 'canonicalName', 'canonicalDedupKey', 'status', 'completenessStatus',
  'verificationStatus', 'publicationStatus', 'sourceImportRecordId', 'countryReferenceId',
  'studyLanguageReferenceId', 'createdAt', 'updatedAt', 'versions', 'sponsorContext', 'applicationCycles',
]);

export class PrismaScholarshipRepository implements ITransactionalScholarshipRepository {
  constructor(private readonly prisma: PrismaClient, private readonly transactionBound = false, private readonly programReads: IUniversityProgramReadPort = new PrismaUniversityProgramReadPort(prisma)) {}

  listReferenceTransitions(id:string){return new ScholarshipReferenceLifecycle(this.prisma).list(id);}
  readReferenceState(id:string){return new ScholarshipReferenceLifecycle(this.prisma).state(id);}
  readReferenceStateBySlug(slug:string){return new ScholarshipReferenceLifecycle(this.prisma).stateBySlug(slug);}
  proposeReferenceTransition(input:Parameters<ScholarshipReferenceLifecycle['propose']>[0]){return new ScholarshipReferenceLifecycle(this.prisma,this.transactionBound).propose(input);}
  approveReferenceTransition(sourceId:string,transitionId:string,revision:number,actor:string,reason:string){return new ScholarshipReferenceLifecycle(this.prisma,this.transactionBound).approve(sourceId,transitionId,revision,actor,reason);}

  /** Runs on the same transaction-bound repository as import/manual writes. */
  private async normalizeProgramParents<
    T extends {
      academicProgramId?: string | null;
      universityId?: string | null;
      resolutionStatus?: string;
    },
  >(links: T[], draftDegreeIds?: string[]): Promise<T[]> {
    const ids = [
      ...new Set(
        links.map((link) => link.academicProgramId).filter((id): id is string => Boolean(id)),
      ),
    ];
    if (!ids.length) return links;
    const rows = await this.programReads.findByIds(ids);
    return links.map((link) => {
      if (!link.academicProgramId) return link;
      const program = rows.find((row) => row.id === link.academicProgramId);
      if (!program) throw new Error('SCHOLARSHIP_ACADEMIC_PROGRAM_NOT_FOUND');
      const draftAllowed = this.transactionBound && draftDegreeIds?.includes(program.degreeLevelId ?? '') &&
        ['DRAFT', 'ACTIVE'].includes(program.status) &&
        ['IMPORTED', 'READY_TO_REVIEW', 'NEEDS_REVIEW', 'READY_TO_PUBLISH', 'PUBLISHED'].includes(program.universityStatus ?? '');
      if (program.contractVersion !== 1 || (!program.publiclyEligible && !draftAllowed)) throw new Error('SCHOLARSHIP_ACADEMIC_PROGRAM_NOT_PUBLISHED');
      const universityId = assertUniversityProgramParent(link.universityId, {
        id: program.id,
        ownerId: program.universityId,
      });
      return { ...link, universityId, resolutionStatus: 'RESOLVED' };
    });
  }

  private readonly normalizedInclude = {
    primaryCountry:{select:{id:true,name:true,nameAr:true,isActive:true,lifecycleState:true}},
    benefits: { include: { currency: { select: { isoCode: true, nameAr: true, name: true } } } },
    degreeTargets: { include: { degreeLevel: { select: { canonicalCode: true, nameEn: true, nameAr: true } } } },
    majorTargets: { include: { major: { select: { status: true } } } },
    eligibilityItems: { include: { country:{select:{id:true,name:true,nameAr:true,isActive:true,lifecycleState:true}}, major: { select: { status: true } },
        internationalTest: { select: { id: true, slug: true, abbreviation: true, displayName: true, status: true, isPubliclyVisible: true, currentPublishedVersionId: true, currentPublishedVersion: { select: { id: true, testId: true, status: true } } } },
      } },
    requiredDocuments: { include: { internationalTest: { select: { id: true, slug: true, abbreviation: true, displayName: true, status: true, isPubliclyVisible: true, currentPublishedVersionId: true, currentPublishedVersion: { select: { id: true, testId: true, status: true } } } } } },
    sourceEvidence: true,
    universityLinks: { include: { university: { select: { id: true, status: true, displayName: true } } } },
    versions: { orderBy: { versionNumber: 'asc' as const } },
    sponsorContext: true,
    applicationCycles: { orderBy: { createdAt: 'asc' as const } },
  } as const;

  withTransaction(context: AtomicPersistenceContext): IScholarshipRepository {
    const transactionClient = (context as Partial<ScholarshipTransactionContext>).transactionClient;
    if (!context.boundaryId || !transactionClient) {
      throw new Error('SCHOLARSHIP_ATOMIC_TRANSACTION_CONTEXT_REQUIRED');
    }
    return new PrismaScholarshipRepository(transactionClient as unknown as PrismaClient, true, this.programReads.withTransaction(context));
  }

  async findById(id: string): Promise<ScholarshipDto | null> {
    const record = await this.prisma.scholarship.findUnique({
      where: { id },
      include: this.normalizedInclude,
    });
    return record ? (await this.hydrateProgramOwners([this.mapToDto(record)]))[0] : null;
  }

  async findBySlug(slug: string): Promise<ScholarshipDto | null> {
    const record = await this.prisma.scholarship.findUnique({
      where: { slug },
      include: this.normalizedInclude,
    });
    return record ? (await this.hydrateProgramOwners([this.mapToDto(record)]))[0] : null;
  }

  async findPublishedBySlug(slug: string): Promise<ScholarshipDto | null> {
    if (!this.transactionBound) return this.readSnapshot(repository=>repository.findPublishedBySlug(slug));
    const record = await this.prisma.scholarship.findFirst({
      where: { slug, status: ScholarshipStatus.PUBLISHED, publicationStatus: ScholarshipPublicationStatus.PUBLISHED, verificationStatus: ScholarshipVerificationStatus.VERIFIED, completenessStatus:ScholarshipCompletenessState.COMPLETE, versions: { some: { status: 'PUBLISHED' } } },
      include: this.normalizedInclude,
    });
    return record ? (await this.hydrateProgramOwners([this.mapToDto(record)]))[0] : null;
  }

  async findByDedupKey(key: string): Promise<ScholarshipDto | null> {
    const record = await this.prisma.scholarship.findUnique({
      where: { canonicalDedupKey: key },
      include: this.normalizedInclude,
    });
    return record ? (await this.hydrateProgramOwners([this.mapToDto(record)]))[0] : null;
  }

  async findByDedupKeys(keys: string[]): Promise<ScholarshipDto[]> {
    if (keys.length > 200) throw new Error('SCHOLARSHIP_DUPLICATE_LOOKUP_PAGE_LIMIT');
    if (!keys.length) return [];
    const rows = await this.prisma.scholarship.findMany({
      where: { canonicalDedupKey: { in: [...new Set(keys)] } }, include: this.normalizedInclude,
    });
    return this.hydrateProgramOwners(rows.map(row => this.mapToDto(row)));
  }

  async create(data: CreateScholarshipDto): Promise<ScholarshipDto> {
    if (data.universityLinks)
      data = { ...data, universityLinks: await this.normalizeProgramParents(data.universityLinks,
        (data.publicationStatus ?? ScholarshipPublicationStatus.DRAFT) === ScholarshipPublicationStatus.DRAFT &&
        ![ScholarshipStatus.ARCHIVED, ScholarshipStatus.REJECTED, ScholarshipStatus.PUBLISHED].includes(data.status)
          ? (data.degreeTargets ?? []).filter(target => target.resolutionStatus === 'RESOLVED').map(target => target.degreeLevelId ?? '') : undefined) };
    const legacyCompatibility = this.buildLegacyCompatibility(data.optionalFields, data);
    const createData = {
      publicId: data.publicId,
      slug: data.slug,
      canonicalName: data.canonicalName,
      canonicalDedupKey: data.canonicalDedupKey,
      displayName: data.displayName,
      providerName: data.providerName,
      status: data.status,
      completenessStatus: data.completenessStatus,
      verificationStatus: data.verificationStatus ?? ScholarshipVerificationStatus.PENDING,
      publicationStatus: data.publicationStatus ?? ScholarshipPublicationStatus.DRAFT,
      amountMinorUnits: data.amountMinorUnits,
      amountCurrencyCode: data.amountCurrencyCode,
      isFullyFunded: data.isFullyFunded,
      applicationDeadline: data.applicationDeadline,
      officialWebsite: data.officialWebsite,
      sourceUrl: data.sourceUrl,
      academicYear: data.academicYear,
      cycleName: data.cycleName,
      countryReferenceId: data.countryReferenceId,
      countrySourceLabel: data.countrySourceLabel,
      countryScope: data.countryScope,
      fundingTypeCode: data.fundingTypeCode,
      deadlineType: data.deadlineType,
      applicationMethod: data.applicationMethod,
      applicationUrl: data.applicationUrl ?? data.applicationLink,
      officialSourceUrl: data.officialSourceUrl,
      sourceImportRecordId: data.sourceImportRecordId,
      sourceLocale: data.sourceLocale,
      lastVerifiedAt: data.lastVerifiedAt,
      studyLanguageReferenceId: data.studyLanguageReferenceId,
      studyLanguageSourceLabel: data.studyLanguageSourceLabel,
      studyLanguageResolutionStatus: data.studyLanguageResolutionStatus,
      optionalFields: legacyCompatibility,
      benefits: this.toNestedCreate(data.benefits),
      degreeTargets: this.toNestedCreate(data.degreeTargets),
      majorTargets: this.toNestedCreate(data.majorTargets),
      eligibilityItems: this.toNestedCreate(data.eligibilityItems),
      requiredDocuments: this.toNestedCreate(data.requiredDocumentItems),
      sourceEvidence: this.toNestedCreate(data.sourceEvidence),
      universityLinks: this.toNestedCreate(data.universityLinks),
      sponsorContext: { create: { sponsorType: 'CONTEXTUAL', displayName: data.providerName ?? data.sponsorName ?? 'UNKNOWN_SPONSOR', source: 'SCHOLARSHIP_ROOT', universityId: data.sponsorUniversityId ?? null } },
      applicationCycles: { create: [this.applicationCycleData(data)] },
      versions: { create: [this.initialVersionData(data)] },
    } as unknown as Prisma.ScholarshipCreateInput;

    const record = await this.prisma.scholarship.create({
      data: createData,
      include: this.normalizedInclude,
    });

    return (await this.hydrateProgramOwners([this.mapToDto(record)]))[0];
  }

  async assertCurrentRevision(id: string, expectedRevision: number): Promise<void> {
    if (!this.transactionBound) throw new Error('SCHOLARSHIP_ATOMIC_TRANSACTION_REQUIRED');
    await this.prisma.$queryRaw(Prisma.sql`SELECT "id" FROM "Scholarship" WHERE "id" = ${id} FOR UPDATE`);
    const record = await this.prisma.scholarship.findUnique({ where: { id }, select: { revision: true } });
    if (!record) throw new Error('SCHOLARSHIP_NOT_FOUND');
    if (record.revision !== expectedRevision) throw new Error('SCHOLARSHIP_STALE_REVISION');
  }

  async update(id: string, updates: ScholarshipRepositoryUpdateDto): Promise<ScholarshipDto> {
    const structural = this.hasStructuralChanges(updates);
    if (!this.transactionBound) throw new Error('SCHOLARSHIP_ATOMIC_TRANSACTION_REQUIRED');
    await this.prisma.$queryRaw(Prisma.sql`SELECT "id" FROM "Scholarship" WHERE "id" = ${id} FOR UPDATE`);
    const existing = await this.prisma.scholarship.findUnique({ where: { id }, include: { degreeTargets: true } });
    if (!existing) {
      throw new Error(`SCHOLARSHIP_NOT_FOUND:${id}`);
    }
    if (existing.publicationStatus !== ScholarshipPublicationStatus.DRAFT || [ScholarshipStatus.ARCHIVED, ScholarshipStatus.REJECTED].includes(existing.status as ScholarshipStatus)) throw new Error('SCHOLARSHIP_NON_EDITABLE_STATUS');
    if (updates.universityLinks) updates = { ...updates,
      universityLinks: await this.normalizeProgramParents(updates.universityLinks,
        (updates.publicationStatus ?? existing.publicationStatus) === ScholarshipPublicationStatus.DRAFT
          ? (updates.degreeTargets ?? existing.degreeTargets ?? []).filter(target => target.resolutionStatus === 'RESOLVED').map(target => target.degreeLevelId ?? '') : undefined),
    };

    const legacyCompatibility = this.buildLegacyCompatibility(
      this.asOptionalRecord(existing.optionalFields),
      updates,
    );
    if(updates.optionalFields?.ownerLocalizedDescriptions!==undefined) legacyCompatibility.ownerLocalizedDescriptions=updates.optionalFields.ownerLocalizedDescriptions;
    const updateData = {
      revision: { increment: 1 },
      canonicalDedupKey: updates.canonicalDedupKey,
      displayName: updates.displayName,
      providerName: updates.providerName,
      status: structural && existing.status === ScholarshipStatus.READY_TO_PUBLISH
        ? ScholarshipStatus.READY_TO_REVIEW : updates.status,
      completenessStatus: updates.completenessStatus,
      verificationStatus: updates.verificationStatus,
      publicationStatus: updates.publicationStatus,
      amountMinorUnits: updates.amountMinorUnits,
      amountCurrencyCode: updates.amountCurrencyCode,
      isFullyFunded: updates.isFullyFunded,
      applicationDeadline: updates.applicationDeadline,
      officialWebsite: updates.officialWebsite,
      sourceUrl: updates.sourceUrl,
      academicYear: updates.academicYear,
      cycleName: updates.cycleName,
      countryReferenceId: updates.countryReferenceId,
      countrySourceLabel: updates.countrySourceLabel,
      countryScope: updates.countryScope,
      fundingTypeCode: updates.fundingTypeCode,
      deadlineType: updates.deadlineType,
      applicationMethod: updates.applicationMethod,
      applicationUrl: updates.applicationUrl ?? updates.applicationLink,
      officialSourceUrl: updates.officialSourceUrl,
      sourceImportRecordId: updates.sourceImportRecordId,
      sourceLocale: updates.sourceLocale,
      lastVerifiedAt: updates.lastVerifiedAt,
      studyLanguageReferenceId: updates.studyLanguageReferenceId,
      studyLanguageSourceLabel: updates.studyLanguageSourceLabel,
      studyLanguageResolutionStatus: updates.studyLanguageResolutionStatus,
      optionalFields: legacyCompatibility,
      benefits: this.toNestedUpsert(id, updates.benefits, 'benefitKey'),
      degreeTargets: this.toNestedUpsert(id, updates.degreeTargets, 'targetKey'),
      majorTargets: this.toNestedUpsert(id, updates.majorTargets, 'targetKey'),
      eligibilityItems: this.toNestedUpsert(id, updates.eligibilityItems, 'itemKey'),
      requiredDocuments: this.toNestedUpsert(id, updates.requiredDocumentItems, 'documentKey'),
      sourceEvidence: this.toNestedUpsert(id, updates.sourceEvidence, 'evidenceKey'),
      universityLinks: this.toNestedUpsert(id, updates.universityLinks, 'linkKey'),
    } as unknown as Prisma.ScholarshipUpdateInput;

    let record = await this.prisma.scholarship.update({
      where: { id },
      data: updateData,
      include: this.normalizedInclude,
    });
    if (structural) {
      const version = await this.appendStructuralVersion(id, record);
      await this.prisma.scholarshipSponsorContext.upsert({
        where: { scholarshipId: id },
        create: { scholarshipId: id, sponsorType: 'CONTEXTUAL', displayName: record.providerName ?? 'UNKNOWN_SPONSOR', source: 'SCHOLARSHIP_ROOT', universityId: updates.sponsorUniversityId ?? null },
        update: { displayName: record.providerName ?? 'UNKNOWN_SPONSOR', universityId: updates.sponsorUniversityId },
      });
      const cycle = this.applicationCycleData(record);
      await this.prisma.scholarshipApplicationCycle.upsert({
        where: { scholarshipId_cycleKey: { scholarshipId: id, cycleKey: cycle.cycleKey } },
        create: { scholarshipId: id, versionId: version.id, ...cycle },
        update: { versionId: version.id, academicYear: cycle.academicYear, closesAt: cycle.closesAt, status: cycle.status },
      });
      record = await this.prisma.scholarship.findUniqueOrThrow({ where: { id }, include: this.normalizedInclude });
    }
    return (await this.hydrateProgramOwners([this.mapToDto(record)]))[0];
  }

  async updateStatus(id: string, status: ScholarshipStatus): Promise<void> {
    if (!this.transactionBound) throw new Error('SCHOLARSHIP_ATOMIC_TRANSACTION_REQUIRED');
    await this.prisma.scholarship.update({
      where: { id },
      data: { status, revision: { increment: 1 } },
    });
  }

  async updateLifecycle(id: string, lifecycle: {
    workflowStatus?: ScholarshipStatus;
    verificationStatus?: ScholarshipVerificationStatus;
    publicationStatus?: ScholarshipPublicationStatus;
  }): Promise<void> {
    if (!this.transactionBound) throw new Error('SCHOLARSHIP_ATOMIC_TRANSACTION_REQUIRED');
    await this.prisma.$queryRaw(Prisma.sql`SELECT "id" FROM "Scholarship" WHERE "id" = ${id} FOR UPDATE`);
    await this.prisma.scholarship.update({
      where: { id },
      data: {
        revision: { increment: 1 },
        status: lifecycle.workflowStatus,
        verificationStatus: lifecycle.verificationStatus,
        publicationStatus: lifecycle.publicationStatus,
      },
    });

    if (lifecycle.publicationStatus === ScholarshipPublicationStatus.PUBLISHED) {
      const latest = await this.prisma.scholarshipVersion.findFirst({
        where: { scholarshipId: id },
        orderBy: { versionNumber: 'desc' },
      });
      if (!latest) throw new Error('SCHOLARSHIP_VERSION_REQUIRED');
      const publishedAt = new Date();
      await this.prisma.scholarshipVersion.updateMany({
        where: { scholarshipId: id, status: 'PUBLISHED', id: { not: latest.id } },
        data: { status: 'SUPERSEDED' },
      });
      await this.prisma.scholarshipVersion.update({
        where: { id: latest.id },
        data: { status: 'PUBLISHED', publishedAt },
      });
      await this.prisma.scholarshipApplicationCycle.updateMany({
        where: { scholarshipId: id, status: 'PUBLISHED', versionId: { not: latest.id } },
        data: { status: 'SUPERSEDED' },
      });
      await this.prisma.scholarshipApplicationCycle.updateMany({
        where: { scholarshipId: id, OR: [{ versionId: latest.id }, { versionId: null }] },
        data: { versionId: latest.id, status: 'PUBLISHED' },
      });
    } else if (lifecycle.publicationStatus === ScholarshipPublicationStatus.DRAFT) {
      await this.prisma.scholarshipVersion.updateMany({
        where: { scholarshipId: id, status: 'PUBLISHED' },
        data: { status: 'UNPUBLISHED' },
      });
      await this.prisma.scholarshipApplicationCycle.updateMany({
        where: { scholarshipId: id, status: 'PUBLISHED' },
        data: { status: 'UNPUBLISHED' },
      });
    } else if (lifecycle.publicationStatus === ScholarshipPublicationStatus.ARCHIVED) {
      const latest = await this.prisma.scholarshipVersion.findFirst({
        where: { scholarshipId: id },
        orderBy: { versionNumber: 'desc' },
      });
      if (latest) {
        await this.prisma.scholarshipVersion.update({ where: { id: latest.id }, data: { status: 'ARCHIVED' } });
        await this.prisma.scholarshipApplicationCycle.updateMany({
          where: { scholarshipId: id, OR: [{ versionId: latest.id }, { versionId: null }] },
          data: { versionId: latest.id, status: 'ARCHIVED' },
        });
      }
    }
  }

  async adminFilterWhere(filters: AdminScholarshipFilters): Promise<Prisma.ScholarshipWhereInput> {
    const where: Prisma.ScholarshipWhereInput = {};
    if (filters.status) where.status = filters.status;
    if (filters.completenessStatus) where.completenessStatus = filters.completenessStatus;
    const constraints: Prisma.ScholarshipWhereInput[] = [];
    if (filters.countryReferenceId) where.countryReferenceId = filters.countryReferenceId;
    if (filters.studyLanguageReferenceId) where.studyLanguageReferenceId = filters.studyLanguageReferenceId;
    if (filters.currencyReferenceId) constraints.push({ benefits: { some: { currencyReferenceId: filters.currencyReferenceId } } });
    if (filters.degreeLevelId) constraints.push({ degreeTargets: { some: { degreeLevelId: filters.degreeLevelId } } });
    if (filters.majorId) constraints.push({ OR: [
      { majorTargets: { some: { majorId: filters.majorId } } },
      { eligibilityItems: { some: { majorId: filters.majorId } } },
    ] });
    if (filters.internationalTestId) constraints.push({ OR: [
      { eligibilityItems: { some: { internationalTestId: filters.internationalTestId } } },
      { requiredDocuments: { some: { internationalTestId: filters.internationalTestId } } },
      { optionalFields: { path: ['metadata', 'sourceRelationships', 'testIds'], array_contains: [filters.internationalTestId] } },
    ] });
    if (filters.academicProgramId) {
      const refs = await this.programReads.findByIds([filters.academicProgramId]);
      const program = refs.find(row => row.id === filters.academicProgramId && (!filters.universityId || row.universityId === filters.universityId) && (!filters.degreeLevelId || row.degreeLevelId === filters.degreeLevelId));
      constraints.push({universityLinks:{some: program ? {academicProgramId:program.id, OR:[{universityId:program.universityId},{universityId:null}]} : {id:{in:[]}}}});
    }
    else if(filters.universityId) constraints.push({universityLinks:{some:{universityId:filters.universityId}}});
    if (filters.fundingCoverage) constraints.push({ OR: [
      { fundingTypeCode: { equals: filters.fundingCoverage, mode: 'insensitive' } },
      { benefits: { some: { coverageTypeCode: { equals: filters.fundingCoverage, mode: 'insensitive' } } } },
    ] });
    if (filters.sponsorName) constraints.push({ providerName: { contains: filters.sponsorName, mode: 'insensitive' } });
    if (filters.verificationStatus) where.verificationStatus = filters.verificationStatus;
    const locale=filters.translationLocale??'en';
    const translated:Prisma.ScholarshipWhereInput={AND:[{optionalFields:{path:['localizedNames',locale],string_contains:''}},
      {NOT:{optionalFields:{path:['localizedNames',locale],equals:''}}}]};
    if(filters.translationState==='TRANSLATED')constraints.push(translated);
    if(filters.translationState==='NEEDS_TRANSLATION')constraints.push({OR:[{optionalFields:{equals:Prisma.DbNull}},
      {optionalFields:{path:['localizedNames',locale],equals:Prisma.AnyNull}},
      {optionalFields:{path:['localizedNames',locale],equals:''}}]});
    if (filters.deadlineFrom || filters.deadlineTo) where.applicationDeadline = { gte: filters.deadlineFrom, lte: filters.deadlineTo };
    if (filters.sourceType) constraints.push({ sourceEvidence: { some: { sourceTypeCode: { equals: filters.sourceType, mode: 'insensitive' } } } });
    if (filters.countryLabel && !filters.countryReferenceId) {
      constraints.push({ OR: [
      ...(filters.countryReferenceId ? [{ countryReferenceId: filters.countryReferenceId }] : []),
      { countrySourceLabel: { contains: filters.countryLabel, mode: 'insensitive' } },
      { optionalFields: { path: ['studyCountry'], string_contains: filters.countryLabel } },
    ] });
    }
    if (filters.languageLabel) {
      const aliases: Record<string, string[]> = {
        الإنجليزية: ['الإنجليزية', 'English'],
        العربية: ['العربية', 'Arabic'],
        التركية: ['التركية', 'Turkish'],
        الألمانية: ['الألمانية', 'German'],
        الفرنسية: ['الفرنسية', 'French'],
      };
      const matches: Prisma.ScholarshipWhereInput[] = [];
      for (const label of aliases[filters.languageLabel] || [filters.languageLabel]) matches.push(
        { studyLanguageSourceLabel: { contains: label, mode: 'insensitive' } },
        { studyLanguage: { is: { OR: [{ name: { contains: label, mode: 'insensitive' } }, { nameAr: { contains: label, mode: 'insensitive' } }] } } },
        { optionalFields: { path: ['studyLanguage'], string_contains: label } },
      );
      constraints.push({ OR: matches });
    }
    if (filters.majorLabel) constraints.push({ OR: [
      { majorTargets: { some: { sourceLabel: { contains: filters.majorLabel, mode: 'insensitive' } } } },
      { majorTargets: { some: { major: { is: { OR: [
        { displayName: { contains: filters.majorLabel, mode: 'insensitive' } },
        { localizedNameAr: { contains: filters.majorLabel, mode: 'insensitive' } },
      ] } } } } },
    ] });
    if (filters.degreeLabel) {
      const aliases: Record<string, string[]> = {
        بكالوريوس: ['بكالوريوس', 'bachelor', 'undergraduate'],
        ماجستير: ['ماجستير', 'master'],
        دكتوراه: ['دكتوراه', 'doctorate', 'phd'],
        زمالة: ['زمالة', 'fellowship'],
      };
      const matches: Prisma.ScholarshipWhereInput[] = [];
      for (const label of aliases[filters.degreeLabel] || [filters.degreeLabel]) matches.push(
        { degreeTargets: { some: { sourceLabel: { contains: label, mode: 'insensitive' } } } },
        { degreeTargets: { some: { degreeLevel: { is: { OR: [{ nameEn: { contains: label, mode: 'insensitive' } }, { nameAr: { contains: label, mode: 'insensitive' } }] } } } } },
        { optionalFields: { path: ['degreeLevel'], string_contains: label } },
      );
      constraints.push({ OR: matches });
    }
    if (filters.fundingType === 'FULL') constraints.push({ OR: [{ isFullyFunded: true }, { fundingTypeCode: { in: ['FULL', 'FULLY_FUNDED'] } }] });
    if (filters.fundingType === 'PARTIAL') constraints.push({ fundingTypeCode: { in: ['PARTIAL', 'PARTIALLY_FUNDED'] } });
    if (filters.deadlineStatus) {
      const now = new Date();
      if (filters.deadlineStatus === 'OPEN') constraints.push({ OR: [{ applicationDeadline: { gte: now } }, { deadlineType: 'OPEN_ALL_YEAR' }] });
      if (filters.deadlineStatus === 'CLOSED') constraints.push({ applicationDeadline: { lt: now } });
      if (filters.deadlineStatus === 'CLOSING_SOON') constraints.push({ applicationDeadline: { gte: now, lte: new Date(now.getTime() + 45 * 86400000) } });
      if (filters.deadlineStatus === 'OPEN_ALL_YEAR') constraints.push({ deadlineType: 'OPEN_ALL_YEAR' });
    }
    if (filters.query) constraints.push({ OR: [
      { displayName: { contains: filters.query, mode: 'insensitive' } },
      { canonicalName: { contains: filters.query, mode: 'insensitive' } },
      { providerName: { contains: filters.query, mode: 'insensitive' } },
      { publicId: { contains: filters.query, mode: 'insensitive' } },
      { countrySourceLabel: { contains: filters.query, mode: 'insensitive' } },
      { optionalFields: { path: ['localizedNames', 'ar'], string_contains: filters.query } },
      { optionalFields: { path: ['localizedNames', 'en'], string_contains: filters.query } },
    ] });
    if (constraints.length) where.AND = constraints;

    return where;
  }

  async list(filters: AdminScholarshipFilters): Promise<ScholarshipPage<ScholarshipDto>> {
    const page = filters.page || 1;
    const pageSize = filters.pageSize || 20;
    const where = await this.adminFilterWhere(filters);

    if (filters.countOnly) {
      const total = await this.prisma.scholarship.count({where});
      return {data:[],total,page,pageSize,totalPages:Math.ceil(total/pageSize)};
    }
    let data:any[];let total:number;
    const listShape:Pick<Prisma.ScholarshipFindManyArgs,'select'|'include'>=filters.summary?{select:{id:true}}:{include:this.normalizedInclude};
    if(filters.sort==='DEADLINE_ASC'){
      const snapshot=await this.prisma.$transaction(async db=>{
      // Dated opportunities precede unknown and year-round deadlines, even if a legacy year-round row has a date.
      const dated:Prisma.ScholarshipWhereInput={AND:[where,{applicationDeadline:{not:null}}, {OR:[{deadlineType:null},{deadlineType:{not:'OPEN_ALL_YEAR'}}]}]};
      const other:Prisma.ScholarshipWhereInput={AND:[where,{OR:[{applicationDeadline:null},{deadlineType:'OPEN_ALL_YEAR'}]}]};
      const [datedCount,allCount]=await Promise.all([db.scholarship.count({where:dated}),db.scholarship.count({where})]);
      const skip=(page-1)*pageSize;
      const first=skip<datedCount?await db.scholarship.findMany({where:dated,skip,take:Math.min(pageSize,datedCount-skip),orderBy:[{applicationDeadline:'asc'},{id:'asc'}],...listShape}):[];
      const second=first.length<pageSize?await db.scholarship.findMany({where:other,skip:Math.max(0,skip-datedCount),take:pageSize-first.length,orderBy:{id:'asc'},...listShape}):[];
      return {data:[...first,...second],total:allCount};
      },{isolationLevel:'RepeatableRead'});data=snapshot.data;total=snapshot.total;
    }else{
      const orderBy:Prisma.ScholarshipOrderByWithRelationInput[]=filters.sort==='UPDATED_DESC'?[{updatedAt:'desc'},{id:'asc'}]:filters.sort==='COMPLETENESS_ASC'?[{completenessStatus:'asc'},{id:'asc'}]:[{createdAt:'desc'},{id:'asc'}];
      [data,total]=await Promise.all([this.prisma.scholarship.findMany({where,skip:(page-1)*pageSize,take:pageSize,orderBy,...listShape}),this.prisma.scholarship.count({where})]);
    }

    if(filters.summary&&data.length){
      const order=data.map(row=>row.id),rows=await this.prisma.$queryRaw<Array<{record:Record<string,unknown>}>>(Prisma.sql`
        SELECT (to_jsonb(s)-'optionalFields')||jsonb_build_object(
          'optionalFields',jsonb_strip_nulls(jsonb_build_object(
            'localizedNames',s."optionalFields"->'localizedNames','degreeLevel',s."optionalFields"->'degreeLevel',
            'fundingCoverage',s."optionalFields"->'fundingCoverage','studyCountry',s."optionalFields"->'studyCountry')),
          'primaryCountry',jsonb_build_object('name',c.name,'nameAr',c."nameAr",'isActive',c."isActive",'lifecycleState',c."lifecycleState"),
          'degreeTargets',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',d.id,'targetKey',d."targetKey",'sourceLabel',d."sourceLabel",'degreeLevelId',d."degreeLevelId",'degreeLevel',jsonb_build_object('canonicalCode',l."canonicalCode",'nameAr',l."nameAr",'nameEn',l."nameEn"))) FROM "ScholarshipDegreeTarget" d LEFT JOIN "DegreeLevel" l ON l.id=d."degreeLevelId" WHERE d."scholarshipId"=s.id),'[]'::jsonb)
        ) AS record FROM "Scholarship" s LEFT JOIN "ReferenceCountry" c ON c.id=s."countryReferenceId" WHERE s.id IN (${Prisma.join(order)})`);
      const indexed=new Map(rows.map(({record})=>[record.id,record]));
      data=order.map(id=>{const row=indexed.get(id);if(!row)throw Error('SCHOLARSHIP_LIST_OWNER_CHANGED');for(const key of['createdAt','updatedAt','applicationDeadline','lastVerifiedAt'])if(typeof row[key]==='string')row[key]=new Date(/[zZ]|[+-]\d\d:\d\d$/.test(row[key])?row[key]:row[key]+'Z');return row;});
    }

    return {
      data: await this.hydrateProgramOwners(data.map((record) => this.mapToDto(record))),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async getAdminSummary() {
    const [result]=await this.prisma.$queryRaw<Array<Record<string,number>>>(Prisma.sql`
      SELECT count(*)::int AS "all",
        count(*) FILTER(WHERE status IN ('IMPORTED','READY_TO_REVIEW'))::int AS imported,
        count(*) FILTER(WHERE "completenessStatus"<>'COMPLETE' OR "applicationDeadline" IS NULL)::int AS "missingFields",
        count(*) FILTER(WHERE "verificationStatus"<>'VERIFIED' OR "officialSourceUrl" IS NULL)::int AS "needsVerification",
        count(*) FILTER(WHERE COALESCE("optionalFields"#>>'{localizedNames,en}','')='')::int AS "needsTranslation",
        count(*) FILTER(WHERE status='READY_TO_PUBLISH')::int AS "readyToPublish",
        count(*) FILTER(WHERE status='PUBLISHED')::int AS published,
        count(*) FILTER(WHERE status='ARCHIVED')::int AS archived,
        count(*) FILTER(WHERE status='READY_TO_REVIEW')::int AS "inReview",
        count(*) FILTER(WHERE "completenessStatus"='INCOMPLETE')::int AS incomplete
      FROM "Scholarship"`);
    return result;
  }

  async listPublishedProgramRelationshipsPage(programIds:string[],limit:number):Promise<Record<string,PublishedProgramScholarshipPage>>{
    const ids=[...new Set(programIds)];
    if(ids.length>50||!Number.isSafeInteger(limit)||limit<1||limit>12)throw new Error('SCHOLARSHIP_PROGRAM_PAGE_INVALID');
    const result:Record<string,PublishedProgramScholarshipPage>=Object.fromEntries(ids.map(id=>[id,{data:[],total:0,hasMore:false,nextCursor:null}]));
    if(!ids.length)return result;
    if (!this.transactionBound) {
      return this.prisma.$transaction(async tx => {
        const context = {boundaryId:'scholarship-program-owner-read-v1',transactionClient:tx};
        return new PrismaScholarshipRepository(tx as PrismaClient, true, this.programReads.withTransaction(context)).listPublishedProgramRelationshipsPage(ids, limit);
      }, {isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead});
    }
    const programs = (await this.programReads.findByIds(ids)).filter(row => row.contractVersion === 1 && row.publiclyEligible && ids.includes(row.id));
    if (!programs.length) return result;
    const rows=await this.prisma.$queryRaw<Array<{programId:string;id:string;publicId:string;slug:string;displayName:string;localizedNames:Record<string,string>|null;total:bigint}>>(Prisma.sql`
      WITH owner_programs AS (
        SELECT * FROM (VALUES ${Prisma.join(programs.map(program => Prisma.sql`(${program.id}::text,${program.universityId}::text)`))}) AS owner_programs(id,"universityId")
      ), eligible AS (
        SELECT DISTINCT sl."academicProgramId" AS "programId",sh.id,sh."publicId",sh.slug,sh."displayName",sh."optionalFields"->'localizedNames' AS "localizedNames"
        FROM "ScholarshipUniversityLink" sl JOIN "Scholarship" sh ON sh.id=sl."scholarshipId"
        JOIN owner_programs p ON p.id=sl."academicProgramId"
        WHERE sl."academicProgramId" IN (${Prisma.join(ids)}) AND sl."resolutionStatus"='RESOLVED' AND (sl."universityId" IS NULL OR sl."universityId"=p."universityId")
          AND sh.status='PUBLISHED' AND sh."publicationStatus"='PUBLISHED' AND sh."verificationStatus"='VERIFIED' AND sh."completenessStatus"='COMPLETE'
          AND EXISTS(SELECT 1 FROM "ScholarshipVersion" sv WHERE sv."scholarshipId"=sh.id AND sv.status='PUBLISHED')
      ), ranked AS (SELECT *,row_number() OVER(PARTITION BY "programId" ORDER BY id) AS rn,count(*) OVER(PARTITION BY "programId") AS total FROM eligible)
      SELECT "programId",id,"publicId",slug,"displayName","localizedNames",total FROM ranked WHERE rn<=${limit+1} ORDER BY "programId",id`);
    for(const id of ids){const selected=rows.filter(row=>row.programId===id),page=result[id];page.total=Number(selected[0]?.total??0);if(!Number.isSafeInteger(page.total)||page.total<0)throw new Error('SCHOLARSHIP_PUBLIC_COUNT_INVALID');page.data=selected.slice(0,limit).map(({programId:_programId,total:_total,...row})=>({...row,localizedNames:row.localizedNames??undefined}));page.hasMore=selected.length>limit;page.nextCursor=page.hasMore?encodeStableCursor(page.data.at(-1)!.id):null;}
    return result;
  }

  async listPublished(filters: PublicScholarshipFilters): Promise<ScholarshipPage<ScholarshipDto>> {
    if (!this.transactionBound) return this.readSnapshot(repository=>repository.listPublished(filters));
    const where: Prisma.ScholarshipWhereInput = {
      publicationStatus: ScholarshipPublicationStatus.PUBLISHED,
      status: ScholarshipStatus.PUBLISHED,
      verificationStatus: ScholarshipVerificationStatus.VERIFIED,
      versions: { some: { status: 'PUBLISHED' } },
      completenessStatus: ScholarshipCompletenessState.COMPLETE,
    };
    const constraints: Prisma.ScholarshipWhereInput[] = [];
    if (filters.nationalityCountryReferenceId) {
      constraints.push({eligibilityItems:{some:{itemTypeCode:'NATIONALITY',operatorCode:'IN',countryReferenceId:filters.nationalityCountryReferenceId,resolutionStatus:'RESOLVED',country:{is:{isActive:true,lifecycleState:'ACTIVE'}}}}});
      constraints.push({eligibilityItems:{none:{itemTypeCode:'NATIONALITY',operatorCode:'NOT_IN',countryReferenceId:filters.nationalityCountryReferenceId,resolutionStatus:'RESOLVED'}}});
      constraints.push({eligibilityItems:{none:{itemTypeCode:'NATIONALITY',OR:[{resolutionStatus:{not:'RESOLVED'}},{countryReferenceId:null},{operatorCode:null},{operatorCode:{notIn:['IN','NOT_IN']}}]}}});
    }
    if(filters.ownerId)where.id=filters.ownerId;
    if (filters.search) {
      const rawQuery = filters.search.trim();
      const tokens = rawQuery.split(/\s+/).filter(Boolean).slice(0, 6);
      if (tokens.length > 0) {
        const tokenClauses = tokens.map((token) => {
          const pattern = `%${token.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
          return Prisma.sql`(
            s."displayName" ILIKE ${pattern}
            OR s."canonicalName" ILIKE ${pattern}
            OR s."publicId" ILIKE ${pattern}
            OR s.slug ILIKE ${pattern}
            OR COALESCE(s."providerName", '') ILIKE ${pattern}
            OR COALESCE(s."countrySourceLabel", '') ILIKE ${pattern}
            OR COALESCE(c.name, '') ILIKE ${pattern}
            OR COALESCE(c."nameAr", '') ILIKE ${pattern}
            OR COALESCE(s."optionalFields"->>'studyCountry', '') ILIKE ${pattern}
            OR COALESCE(s."optionalFields"->>'sponsorName', '') ILIKE ${pattern}
            OR COALESCE(s."optionalFields"->>'eligibleMajorsOrFields', '') ILIKE ${pattern}
            OR COALESCE(s."optionalFields"->>'targetUniversities', '') ILIKE ${pattern}
            OR COALESCE(s."optionalFields"->'localizedNames'->>'ar', '') ILIKE ${pattern}
            OR COALESCE(s."optionalFields"->'localizedNames'->>'en', '') ILIKE ${pattern}
            OR COALESCE(s."optionalFields"#>>'{metadata,sourcePresentation,officialEnglishName}', '') ILIKE ${pattern}
            OR EXISTS (
              SELECT 1
              FROM "ScholarshipUniversityLink" sul
              LEFT JOIN "University" u ON u.id = sul."universityId"
              LEFT JOIN "UniversityTranslation" ut ON ut."universityId" = u.id AND ut."reviewStatus" = 'PUBLISHED'
              WHERE sul."scholarshipId" = s.id
                AND (
                  COALESCE(sul."sourceLabel", '') ILIKE ${pattern}
                  OR COALESCE(u."displayName", '') ILIKE ${pattern}
                  OR COALESCE(u."canonicalName", '') ILIKE ${pattern}
                  OR COALESCE(ut."displayName", '') ILIKE ${pattern}
                )
            )
          )`;
        });
        const matched = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
          SELECT s.id
          FROM "Scholarship" s
          LEFT JOIN "ReferenceCountry" c ON c.id = s."countryReferenceId"
          WHERE s."publicationStatus" = 'PUBLISHED'
            AND s.status = 'PUBLISHED'
            AND s."verificationStatus" = 'VERIFIED'
            AND s."completenessStatus" = 'COMPLETE'
            AND ${Prisma.join(tokenClauses, ' AND ')}
        `);
        const matchedIds = matched.map((row) => row.id);
        constraints.push({ id: { in: matchedIds } });
      }
    }
    if (filters.countryReferenceId) where.countryReferenceId = filters.countryReferenceId;

    if (filters.currencyReferenceId) constraints.push({ benefits: { some: { currencyReferenceId: filters.currencyReferenceId } } });
    // Independent target lists cannot prove a funded degree-major pair.
    const pairedProgramFilter = Boolean(filters.degreeLevelId && filters.majorId);
    if (filters.degreeLevelId && !pairedProgramFilter) constraints.push({ degreeTargets: { some: { degreeLevelId: filters.degreeLevelId } } });
    if (filters.majorId && !pairedProgramFilter) constraints.push({ OR: [
      { majorTargets: { some: { majorId: filters.majorId, major: { is: { status: MajorStatus.PUBLISHED } } } } },
      { eligibilityItems: { some: { majorId: filters.majorId, major: { is: { status: MajorStatus.PUBLISHED } } } } },
    ] });
    if (filters.internationalTestId) constraints.push({ OR: [
      { eligibilityItems: { some: { internationalTestId: filters.internationalTestId,
                resolutionStatus: 'RESOLVED', internationalTest: { is: { status: 'PUBLISHED', isPubliclyVisible: true, currentPublishedVersion: { is: { status: 'PUBLISHED', testId: filters.internationalTestId } } } },
              } } },
      { requiredDocuments: { some: { internationalTestId: filters.internationalTestId,
                resolutionStatus: 'RESOLVED', internationalTest: { is: { status: 'PUBLISHED', isPubliclyVisible: true, currentPublishedVersion: { is: { status: 'PUBLISHED', testId: filters.internationalTestId } } } },
              } } },
    ] });
    if (filters.universityId || filters.academicProgramId || pairedProgramFilter || filters.studyLanguageReferenceId) {
      // Filter exact owner/profile proof before both page and count. Oversized owner scope fails explicitly.
      const eligible = await this.programReads.findPublished({
        universityId: filters.universityId, academicProgramId: filters.academicProgramId,
        degreeLevelId: filters.degreeLevelId, majorId: filters.majorId, languageReferenceId:filters.studyLanguageReferenceId,
      });
      const edges: Prisma.ScholarshipUniversityLinkWhereInput[] = eligible.map(program => ({ academicProgramId: program.id, resolutionStatus: 'RESOLVED', OR: [{ universityId: null }, { universityId: program.universityId }] }));
      if (filters.universityId && !filters.academicProgramId && !filters.degreeLevelId && !filters.majorId && !filters.studyLanguageReferenceId) edges.push({ universityId: filters.universityId, academicProgramId: null, resolutionStatus: 'RESOLVED', university: { is: { status: UniversityStatus.PUBLISHED } } });
      constraints.push({ universityLinks: { some: edges.length ? { OR: edges } : { id: { in: [] } } } });
    }
    if (filters.fundingType === 'FULL')
      constraints.push({
        OR: [{ isFullyFunded: true }, { fundingTypeCode: { in: ['FULL', 'FULLY_FUNDED'] } }],
      });
    if (filters.fundingType === 'PARTIAL')
      constraints.push({ fundingTypeCode: { in: ['PARTIAL', 'PARTIALLY_FUNDED'] } });
    if (filters.fundingType === 'MIXED')
      constraints.push({ fundingTypeCode: { equals: 'MIXED', mode: 'insensitive' } });
    if (filters.degreeLevel) {
      const targetCode = filters.degreeLevel.toUpperCase();
      const arMap: Record<string, string> = {
        BACHELOR: 'بكالوريوس',
        MASTER: 'ماجستير',
        DOCTORATE: 'دكتوراه',
        FELLOWSHIP: 'زمال',
      };
      const arToken = arMap[targetCode] ?? targetCode;
      constraints.push({
        OR: [
          { degreeTargets: { some: { degreeLevel: { is: { canonicalCode: { equals: targetCode, mode: 'insensitive' } } } } } },
          { optionalFields: { path: ['degreeLevel'], string_contains: arToken } },
        ],
      });
    }
    if (filters.majorName?.trim()) {
      const targetMajor = filters.majorName.trim();
      const matchedMajorIds = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
        SELECT DISTINCT s.id
        FROM "Scholarship" s
        LEFT JOIN "ScholarshipMajorTarget" smt ON smt."scholarshipId" = s.id
        LEFT JOIN "Major" m ON m.id = smt."majorId" AND m.status = 'PUBLISHED'
        WHERE s."publicationStatus" = 'PUBLISHED'
          AND s.status = 'PUBLISHED'
          AND s."verificationStatus" = 'VERIFIED'
          AND s."completenessStatus" = 'COMPLETE'
          AND (
            COALESCE(m."localizedNameAr", '') ILIKE ${`%${targetMajor}%`}
            OR COALESCE(m."localizedNameEn", '') ILIKE ${`%${targetMajor}%`}
            OR COALESCE(m."canonicalName", '') ILIKE ${`%${targetMajor}%`}
            OR COALESCE(m."displayName", '') ILIKE ${`%${targetMajor}%`}
            OR COALESCE(s."optionalFields"->>'eligibleMajorsOrFields', '') ILIKE ${`%${targetMajor}%`}
          )
      `);
      constraints.push({ id: { in: matchedMajorIds.map((r) => r.id) } });
    }
    if (filters.fundingCoverage)
      constraints.push({
        OR: [
          { fundingTypeCode: { equals: filters.fundingCoverage, mode: 'insensitive' } },
          {
            benefits: {
              some: { coverageTypeCode: { equals: filters.fundingCoverage, mode: 'insensitive' } },
            },
          },
        ],
      });
    if (filters.sponsorName)
      where.providerName = { equals: filters.sponsorName, mode: 'insensitive' };
    if (filters.applicationDeadlineFrom || filters.applicationDeadlineTo)
      where.applicationDeadline = {
        gte: filters.applicationDeadlineFrom,
        lte: filters.applicationDeadlineTo,
      };
    if (constraints.length) where.AND = constraints;

    const limit = boundedCursorLimit(filters.limit, 20, 100);
    const cursorState = decodeOffsetCursor(filters.cursor);
    const matchingRows = await this.prisma.scholarship.findMany({ where, select: { id: true } });
    const total = matchingRows.length;
    if (total === 0) {
      return { data: [], total: 0, page: 1, pageSize: limit, totalPages: 0, hasMore: false, nextCursor: null };
    }

    const candidateIds = matchingRows.map((row) => row.id);
    const orderedIdsRows = await this.prisma.$queryRaw<Array<{ id: string }>>(Prisma.sql`
      SELECT s.id
      FROM "Scholarship" s
      WHERE s.id IN (${Prisma.join(candidateIds)})
      ORDER BY
        CASE
          WHEN s."applicationDeadline" < CURRENT_DATE THEN 2
          WHEN COALESCE(s."optionalFields"#>>'{metadata,sourcePresentation,applicationStatus}', '') ~* '(مغلق|منته|أُغلق|closed|ended|expired)' THEN 2
          WHEN s."applicationDeadline" IS NULL AND COALESCE(s."optionalFields"#>>'{metadata,sourcePresentation,applicationStatus}', '') ~* '(لم تُفتح|قريب|upcoming|not yet)' THEN 1
          ELSE 0
        END ASC,
        CASE
          WHEN s."isFullyFunded" = TRUE OR UPPER(COALESCE(s."fundingTypeCode", '')) IN ('FULL', 'FULLY_FUNDED') THEN 0
          WHEN UPPER(COALESCE(s."fundingTypeCode", '')) IN ('MIXED', 'PARTIAL', 'PARTIALLY_FUNDED') THEN 1
          ELSE 2
        END ASC,
        CASE
          WHEN EXISTS (
            SELECT 1 FROM "ScholarshipDegreeTarget" sdt
            JOIN "DegreeLevel" dl ON dl.id = sdt."degreeLevelId"
            WHERE sdt."scholarshipId" = s.id AND UPPER(dl."canonicalCode") = 'BACHELOR'
          ) OR COALESCE(s."optionalFields"->>'degreeLevel', '') ~* '(بكالوريوس|bachelor)' THEN 0
          ELSE 1
        END ASC,
        CASE WHEN s."applicationDeadline" >= CURRENT_DATE THEN 0 ELSE 1 END ASC,
        s."applicationDeadline" ASC NULLS LAST,
        CASE WHEN UPPER(COALESCE(s."fundingTypeCode", '')) = 'MIXED' THEN 0 ELSE 1 END ASC,
        s.id ASC
    `);

    const orderedAllIds = orderedIdsRows.map((r) => r.id);
    let startOffset = 0;
    if (cursorState.mode === 'offset') {
      startOffset = cursorState.offset;
    } else {
      const legacyIdx = orderedAllIds.indexOf(cursorState.id);
      startOffset = legacyIdx >= 0 ? legacyIdx + 1 : orderedAllIds.length;
    }
    const pageIds = orderedAllIds.slice(startOffset, startOffset + limit);
    const hasMore = startOffset + limit < orderedAllIds.length;
    const nextCursor = hasMore ? encodeOffsetCursor(startOffset + limit) : null;
    const basePage = {
      total,
      page: Math.floor(startOffset / limit) + 1,
      pageSize: limit,
      totalPages: Math.ceil(total / limit),
      hasMore,
      nextCursor,
    };

    if (!pageIds.length) return { ...basePage, data: [] };

    if (filters.summary) {
      const rows = await this.prisma.$queryRaw<Array<{ record: Record<string, unknown> }>>(Prisma.sql`
        SELECT (to_jsonb(s) - 'optionalFields') || jsonb_build_object(
          'optionalFields', jsonb_strip_nulls(jsonb_build_object(
            'localizedNames', s."optionalFields"->'localizedNames',
            'degreeLevel', s."optionalFields"->'degreeLevel',
            'fundingCoverage', s."optionalFields"->'fundingCoverage',
            'studyCountry', s."optionalFields"->'studyCountry',
            'studyLanguage', s."optionalFields"->'studyLanguage',
            'eligibleMajorsOrFields', s."optionalFields"->'eligibleMajorsOrFields',
            'metadata', jsonb_strip_nulls(jsonb_build_object(
              'sourcePresentation', jsonb_strip_nulls(jsonb_build_object(
                'officialEnglishName', s."optionalFields"#>>'{metadata,sourcePresentation,officialEnglishName}',
                'deadlineText', s."optionalFields"#>>'{metadata,sourcePresentation,deadlineText}',
                'applicationStatus', s."optionalFields"#>>'{metadata,sourcePresentation,applicationStatus}'
              ))
            ))
          )),
          'primaryCountry', CASE WHEN c.id IS NULL THEN NULL ELSE jsonb_build_object('id', c.id, 'name', c.name, 'nameAr', c."nameAr", 'isActive', c."isActive", 'lifecycleState', c."lifecycleState") END,
          'degreeTargets', COALESCE((
            SELECT jsonb_agg(jsonb_build_object(
              'id', d.id, 'targetKey', d."targetKey", 'sourceLabel', d."sourceLabel",
              'degreeLevelId', d."degreeLevelId", 'resolutionStatus', d."resolutionStatus",
              'degreeLevel', jsonb_build_object('canonicalCode', l."canonicalCode", 'nameAr', l."nameAr", 'nameEn', l."nameEn")
            ))
            FROM "ScholarshipDegreeTarget" d
            LEFT JOIN "DegreeLevel" l ON l.id = d."degreeLevelId"
            WHERE d."scholarshipId" = s.id
          ), '[]'::jsonb),
          'benefits', '[]'::jsonb,
          'majorTargets', '[]'::jsonb,
          'eligibilityItems', '[]'::jsonb,
          'requiredDocuments', '[]'::jsonb,
          'universityLinks', '[]'::jsonb,
          'versions', '[]'::jsonb
        ) AS record
        FROM "Scholarship" s
        LEFT JOIN "ReferenceCountry" c ON c.id = s."countryReferenceId"
        WHERE s.id IN (${Prisma.join(pageIds)})
      `);
      const indexed = new Map(rows.map(({ record }) => [String(record.id), record]));
      const mapped = pageIds
        .map((id) => {
          const row = indexed.get(id);
          if (!row) return null;
          for (const key of ['createdAt', 'updatedAt', 'applicationDeadline', 'lastVerifiedAt']) {
            if (typeof row[key] === 'string') {
              row[key] = new Date(/[zZ]|[+-]\d\d:\d\d$/.test(row[key] as string) ? (row[key] as string) : `${row[key]}Z`);
            }
          }
          const dto: ScholarshipDto = { ...this.mapToDto(row), fundedProgramPairs: [] };
          return dto;
        })
        .filter((item): item is ScholarshipDto => item !== null);
      return { ...basePage, data: mapped };
    }

    const fullRows = await this.prisma.scholarship.findMany({
      where: { id: { in: pageIds } },
      include: this.normalizedInclude,
    });
    const fullMap = new Map(fullRows.map((record: any) => [String(record.id), this.mapToDto(record)]));
    const orderedDtos = pageIds.map((id) => fullMap.get(id)).filter((item): item is ScholarshipDto => Boolean(item));
    return { ...basePage, data: await this.hydrateProgramOwners(orderedDtos) };
  }

  async listPublishedFacets(): Promise<PublicScholarshipFacetsDto> {
    if (!this.transactionBound) return this.readSnapshot((repository) => repository.listPublishedFacets());
    const baseSchWhere = Prisma.sql`
      s."publicationStatus" = 'PUBLISHED'
      AND s.status = 'PUBLISHED'
      AND s."verificationStatus" = 'VERIFIED'
      AND s."completenessStatus" = 'COMPLETE'
      AND EXISTS (SELECT 1 FROM "ScholarshipVersion" sv WHERE sv."scholarshipId" = s.id AND sv.status = 'PUBLISHED')
    `;

    const [totalRows, countryRows, degreeRows, fundingRows, degreeMajorRows] = await Promise.all([
      this.prisma.$queryRaw<Array<{ total: bigint }>>(Prisma.sql`SELECT count(*) AS total FROM "Scholarship" s WHERE ${baseSchWhere}`),
      this.prisma.$queryRaw<Array<{ id: string; label_ar: string | null; label_en: string; cnt: number }>>(Prisma.sql`
        SELECT c.id, c."nameAr" AS label_ar, c.name AS label_en, count(DISTINCT s.id)::int AS cnt
        FROM "Scholarship" s
        JOIN "ReferenceCountry" c ON c.id = s."countryReferenceId"
        WHERE ${baseSchWhere} AND c."isActive" = TRUE AND c."lifecycleState" = 'ACTIVE'
        GROUP BY c.id, c."nameAr", c.name
        ORDER BY cnt DESC, COALESCE(c."nameAr", c.name) ASC
      `),
      this.prisma.$queryRaw<Array<{ code: string; cnt: number }>>(Prisma.sql`
        SELECT UPPER(dl."canonicalCode") AS code, count(DISTINCT s.id)::int AS cnt
        FROM "Scholarship" s
        JOIN "ScholarshipDegreeTarget" sdt ON sdt."scholarshipId" = s.id
        JOIN "DegreeLevel" dl ON dl.id = sdt."degreeLevelId"
        WHERE ${baseSchWhere}
        GROUP BY UPPER(dl."canonicalCode")
        ORDER BY CASE UPPER(dl."canonicalCode")
          WHEN 'BACHELOR' THEN 1
          WHEN 'MASTER' THEN 2
          WHEN 'DOCTORATE' THEN 3
          WHEN 'FELLOWSHIP' THEN 4
          ELSE 5
        END ASC
      `),
      this.prisma.$queryRaw<Array<{ code: string; cnt: number }>>(Prisma.sql`
        SELECT
          CASE
            WHEN s."isFullyFunded" = TRUE OR UPPER(COALESCE(s."fundingTypeCode", '')) IN ('FULL', 'FULLY_FUNDED') THEN 'FULLY_FUNDED'
            WHEN UPPER(COALESCE(s."fundingTypeCode", '')) = 'MIXED' THEN 'MIXED'
            ELSE 'PARTIALLY_FUNDED'
          END AS code,
          count(*)::int AS cnt
        FROM "Scholarship" s
        WHERE ${baseSchWhere}
        GROUP BY 1
      `),
      this.prisma.$queryRaw<Array<{ degree_code: string; major_id: string; label_ar: string | null; label_en: string | null; cnt: number }>>(Prisma.sql`
        SELECT
          UPPER(COALESCE(dl."canonicalCode", 'ALL')) AS degree_code,
          m.id AS major_id,
          COALESCE(NULLIF(m."localizedNameAr", ''), m."displayName") AS label_ar,
          COALESCE(NULLIF(m."localizedNameEn", ''), m."canonicalName") AS label_en,
          count(DISTINCT s.id)::int AS cnt
        FROM "Scholarship" s
        JOIN "ScholarshipMajorTarget" smt ON smt."scholarshipId" = s.id
        JOIN "Major" m ON m.id = smt."majorId" AND m.status = 'PUBLISHED'
        LEFT JOIN "ScholarshipDegreeTarget" sdt ON sdt."scholarshipId" = s.id
        LEFT JOIN "DegreeLevel" dl ON dl.id = sdt."degreeLevelId"
        WHERE ${baseSchWhere}
        GROUP BY 1, m.id, m."localizedNameAr", m."displayName", m."localizedNameEn", m."canonicalName"
      `),
    ]);

    const countries = countryRows
      .map((r) => ({
        id: r.id,
        labelAr: cleanFacetText(r.label_ar || r.label_en),
        labelEn: cleanFacetText(r.label_en),
        count: r.cnt,
      }))
      .filter((c) => isCleanFacetValue(c.labelAr));

    const fundingOrder: Record<string, number> = { FULLY_FUNDED: 1, MIXED: 2, PARTIALLY_FUNDED: 3 };
    const fundingTypes = fundingRows
      .filter((r): r is { code: 'FULLY_FUNDED' | 'MIXED' | 'PARTIALLY_FUNDED'; cnt: number } =>
        r.code === 'FULLY_FUNDED' || r.code === 'MIXED' || r.code === 'PARTIALLY_FUNDED',
      )
      .sort((a, b) => (fundingOrder[a.code] ?? 9) - (fundingOrder[b.code] ?? 9))
      .map((r) => ({ code: r.code, count: r.cnt }));

    const majorsByDegreeMap = new Map<string, Map<string, PublicScholarshipMajorFacet>>();
    const addMajor = (bucket: string, row: { major_id: string; label_ar: string | null; label_en: string | null; cnt: number }) => {
      const labelAr = cleanFacetText(row.label_ar || row.label_en);
      const labelEn = cleanFacetText(row.label_en || row.label_ar);
      if (!isCleanFacetValue(labelAr, 52)) return;
      if (!majorsByDegreeMap.has(bucket)) majorsByDegreeMap.set(bucket, new Map());
      const bucketMap = majorsByDegreeMap.get(bucket)!;
      const existing = bucketMap.get(labelAr.toLowerCase());
      if (existing) {
        existing.count = Math.max(existing.count, row.cnt);
      } else {
        bucketMap.set(labelAr.toLowerCase(), {
          id: row.major_id,
          labelAr,
          labelEn,
          count: row.cnt,
        });
      }
    };

    for (const row of degreeMajorRows) {
      addMajor('ALL', row);
      if (row.degree_code && row.degree_code !== 'ALL') {
        addMajor(row.degree_code, row);
      }
    }

    const majorsByDegree: Record<string, PublicScholarshipMajorFacet[]> = {};
    for (const [bucket, map] of majorsByDegreeMap.entries()) {
      majorsByDegree[bucket] = [...map.values()]
        .sort(
          (a, b) =>
            majorPrestigeRank(a.labelAr, a.labelEn) - majorPrestigeRank(b.labelAr, b.labelEn) ||
            b.count - a.count ||
            a.labelAr.localeCompare(b.labelAr, 'ar'),
        )
        .slice(0, 60);
    }

    return {
      total: Number(totalRows[0]?.total ?? 0),
      countries,
      degrees: degreeRows.map((r) => ({ code: r.code, count: r.cnt })),
      fundingTypes,
      majorsByDegree,
    };
  }

  private async readSnapshot<T>(work:(repository:PrismaScholarshipRepository)=>Promise<T>):Promise<T> {
    return this.prisma.$transaction(async transactionClient=> {
      const context={boundaryId:'scholarship-public-read-snapshot-v1',transactionClient};
      return work(new PrismaScholarshipRepository(transactionClient as PrismaClient,true,this.programReads.withTransaction(context)));
    },{isolationLevel:Prisma.TransactionIsolationLevel.RepeatableRead,maxWait:10_000,timeout:25_000});
  }

  private async hydrateProgramOwners(records: ScholarshipDto[]): Promise<ScholarshipDto[]> {
    const ids = [...new Set(records.flatMap(record => (record.universityLinks ?? []).map(link => link.academicProgramId).filter((id): id is string => Boolean(id))))];
    if (!ids.length) return records.map(record => ({...record, fundedProgramPairs: []}));
    const refs: UniversityProgramReferenceV1[] = [];
    for (let offset = 0; offset < ids.length; offset += 500) {
      refs.push(...await this.programReads.findByIds(ids.slice(offset, offset + 500)));
    }
    return records.map(record => ({...record, fundedProgramPairs: (record.universityLinks ?? []).flatMap(link => {
      const ref = refs.find(row => row.id === link.academicProgramId);
      if (link.resolutionStatus !== 'RESOLVED' || !ref?.publiclyEligible || !ref.degreeLevelId || !ref.majorId || (link.universityId && link.universityId !== ref.universityId)) return [];
      return [{linkKey:link.linkKey,universityId:ref.universityId,academicProgramId:ref.id,degreeLevelId:ref.degreeLevelId,majorId:ref.majorId,programName:ref.displayName,degreeLabel:ref.degreeLabel,majorLabel:ref.majorLabel,studyLanguages:ref.studyLanguages}];
    }), universityLinks: (record.universityLinks ?? []).map(link => {
      if (!link.academicProgramId) return link;
      const ref = refs.find(row => row.id === link.academicProgramId);
      return {...link, academicProgram: ref ? {universityId:ref.universityId, ownerProof:ref} : null};
    })}));
  }

  private mapToDto(record: unknown): ScholarshipDto {
    const raw = record as Record<string, unknown>;
    const legacy = this.asOptionalRecord(raw.optionalFields);
    const compatibility = this.pickLegacyCompatibility(legacy);
    const requiredDocuments = Array.isArray(raw.requiredDocuments) ? raw.requiredDocuments : [];

    return {
      ...compatibility,
      ...raw,
      studyCountryLabel: (()=>{const country=raw.primaryCountry as {name:string;nameAr?:string;isActive:boolean;lifecycleState:string}|undefined;return country?.isActive && country.lifecycleState==='ACTIVE' ? country.nameAr || country.name : undefined;})(),
      optionalFields: this.sanitizeOptionalFields(legacy),
      verificationStatus: raw.verificationStatus ?? ScholarshipVerificationStatus.PENDING,
      publicationStatus: raw.publicationStatus ?? this.legacyPublicationStatus(raw.status),
      benefits: Array.isArray(raw.benefits) ? raw.benefits : [],
      degreeTargets: Array.isArray(raw.degreeTargets) ? raw.degreeTargets : [],
      majorTargets: Array.isArray(raw.majorTargets) ? raw.majorTargets : [],
      eligibilityItems: Array.isArray(raw.eligibilityItems) ? raw.eligibilityItems : [],
      requiredDocumentItems: requiredDocuments,
      sourceEvidence: Array.isArray(raw.sourceEvidence) ? raw.sourceEvidence : [],
      universityLinks: Array.isArray(raw.universityLinks) ? raw.universityLinks : [],
    } as unknown as ScholarshipDto;
  }

  private legacyPublicationStatus(status: unknown): ScholarshipPublicationStatus {
    if (status === ScholarshipStatus.PUBLISHED) return ScholarshipPublicationStatus.PUBLISHED;
    if (status === ScholarshipStatus.ARCHIVED) return ScholarshipPublicationStatus.ARCHIVED;
    return ScholarshipPublicationStatus.DRAFT;
  }

  private buildLegacyCompatibility(
    currentOptionalFields: Record<string, unknown> | undefined,
    source: Partial<CreateScholarshipDto>,
  ): Record<string, unknown> {
    const result: Record<string, unknown> = this.sanitizeOptionalFields(currentOptionalFields ?? {});
    for (const key of LEGACY_COMPATIBILITY_KEYS) {
      const value = source[key];
      if (value !== undefined) result[key] = value;
    }
    return result;
  }

  private pickLegacyCompatibility(
    value: Record<string, unknown>,
  ): Partial<Pick<CreateScholarshipDto, LegacyCompatibilityKey>> {
    const result: Partial<Record<LegacyCompatibilityKey, unknown>> = {};
    for (const key of LEGACY_COMPATIBILITY_KEYS) {
      if (value[key] !== undefined) result[key] = value[key];
    }
    return result as Partial<Pick<CreateScholarshipDto, LegacyCompatibilityKey>>;
  }

  private sanitizeOptionalFields(value: Record<string, unknown>): Record<string, unknown> {
    return Object.fromEntries(Object.entries(value).filter(([key]) => !RESERVED_OPTIONAL_KEYS.has(key)));
  }

  private hasStructuralChanges(updates: ScholarshipRepositoryUpdateDto): boolean {
    if(updates.optionalFields?.ownerLocalizedDescriptions!==undefined) return true;
    const structuralKeys = new Set([
      'sponsorUniversityId', 'displayName', 'sourceEvidence', 'providerName', 'amountMinorUnits', 'amountCurrencyCode', 'isFullyFunded', 'applicationDeadline',
      'academicYear', 'cycleName', 'countryReferenceId', 'countrySourceLabel', 'countryScope',
      'fundingTypeCode', 'deadlineType', 'applicationMethod', 'applicationUrl', 'officialSourceUrl',
      'studyLanguageReferenceId', 'studyLanguageSourceLabel', 'benefits', 'degreeTargets', 'majorTargets',
      'eligibilityItems', 'requiredDocumentItems', 'universityLinks',
    ]);
    return Object.keys(updates).some((key) => structuralKeys.has(key));
  }

  private jsonSafe(value: unknown): Prisma.InputJsonValue {
    if (value === null || value === undefined) return null as unknown as Prisma.InputJsonValue;
    if (typeof value === 'string' || typeof value === 'boolean') return value;
    if (typeof value === 'number') return Number.isFinite(value) ? value : String(value);
    if (typeof value === 'bigint') return value.toString();
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map((item) => this.jsonSafe(item)) as Prisma.InputJsonArray;
    if (typeof value === 'object') {
      const serializable = value as { toJSON?: () => unknown };
      if (typeof serializable.toJSON === 'function') return this.jsonSafe(serializable.toJSON());
      const result: Record<string, Prisma.InputJsonValue> = {};
      for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
        if (item !== undefined && typeof item !== 'function' && typeof item !== 'symbol') result[key] = this.jsonSafe(item);
      }
      return result as Prisma.InputJsonObject;
    }
    return String(value);
  }

  private versionSnapshot(source: any): Prisma.InputJsonObject {
    const copy = { ...(source as Record<string, unknown>) };
    const descriptions=this.asOptionalRecord(source.optionalFields).ownerLocalizedDescriptions;
    if(descriptions!==undefined) copy.ownerLocalizedDescriptions=descriptions;
    delete copy.versions; delete copy.sponsorContext; delete copy.applicationCycles; delete copy.optionalFields; delete copy.fundedProgramPairs;
    return this.jsonSafe(copy) as Prisma.InputJsonObject;
  }

  private initialVersionData(data: CreateScholarshipDto): Record<string, unknown> {
    return {
      versionNumber: 1, status: 'DRAFT', sourceImportRecordId: data.sourceImportRecordId, snapshot: this.versionSnapshot(data),
      eligibilityRuleVersions: data.eligibilityItems?.length ? { create: data.eligibilityItems.map((item) => ({ ruleKey: item.itemKey, ruleVersionNumber: 1, definition: this.jsonSafe(item) })) } : undefined,
      awardPackageVersions: data.benefits?.length ? { create: data.benefits.map((item) => ({ packageKey: item.benefitKey, packageVersionNumber: 1, definition: this.jsonSafe(item) })) } : undefined,
    };
  }

  private applicationCycleData(source: any): { cycleKey: string; academicYear: string | null; closesAt: Date | null; status: string } {
    const academicYear = typeof source.academicYear === 'string' && source.academicYear.trim() ? source.academicYear.trim() : null;
    const closesAt = source.applicationDeadline instanceof Date ? source.applicationDeadline : source.applicationDeadline ? new Date(source.applicationDeadline) : null;
    const cycleName = typeof source.cycleName === 'string' && source.cycleName.trim() ? source.cycleName.trim() : 'DEFAULT';
    return {
      cycleKey: `${academicYear ?? 'NO_YEAR'}|${cycleName}|${closesAt?.toISOString() ?? 'ROLLING'}`,
      academicYear,
      closesAt,
      status: 'DRAFT',
    };
  }

  private async appendStructuralVersion(scholarshipId: string, record: any): Promise<{ id: string; versionNumber: number }> {
    const latest = await this.prisma.scholarshipVersion.findFirst({ where: { scholarshipId }, orderBy: { versionNumber: 'desc' } });
    const versionNumber = (latest?.versionNumber ?? 0) + 1;
    return this.prisma.scholarshipVersion.create({ data: {
      scholarshipId, versionNumber, status: 'DRAFT', sourceImportRecordId: record.sourceImportRecordId,
      snapshot: this.versionSnapshot(record),
      changeSummary: { kind: 'STRUCTURAL_UPDATE' },
      eligibilityRuleVersions: Array.isArray(record.eligibilityItems) && record.eligibilityItems.length ? { create: record.eligibilityItems.map((item: any) => ({ ruleKey: item.itemKey, ruleVersionNumber: 1, definition: this.versionSnapshot(item) })) } : undefined,
      awardPackageVersions: Array.isArray(record.benefits) && record.benefits.length ? { create: record.benefits.map((item: any) => ({ packageKey: item.benefitKey, packageVersionNumber: 1, definition: this.versionSnapshot(item) })) } : undefined,
    } } as any);
  }

  private asOptionalRecord(value: unknown): Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  }

  private toNestedCreate<T extends object>(
    items: readonly T[] | undefined,
  ): { create: Record<string, unknown>[] } | undefined {
    if (!items?.length) return undefined;
    return { create: items.map((item) => this.stripPersistenceFields(item)) };
  }

  /** Preserve child primary keys and source provenance by immutable owner/key upsert. */
  private toNestedUpsert<T extends object>(
    scholarshipId: string,
    items: readonly T[] | undefined,
    keyName: keyof T,
  ): { deleteMany: object; upsert: Record<string, unknown>[] } | undefined {
    if (items === undefined) return undefined;
    const keys = items.map((item) => String(item[keyName] ?? '').trim());
    if (keys.some((key) => !key) || keys.length !== new Set(keys).size)
      throw new Error('SCHOLARSHIP_DUPLICATE_OR_EMPTY_CHILD_IDENTITY');
    const name = String(keyName);
    return {
      deleteMany: { [name]: { notIn: keys } },
      upsert: items.map((item, index) => {
        const data = this.stripPersistenceFields(item);
        const identity = { scholarshipId, [name]: keys[index] };
        return {
          where: { [`scholarshipId_${name}`]: identity },
          create: data,
          update: data,
        };
      }),
    };
  }

  private stripPersistenceFields<T extends object>(item: T): Record<string, unknown> {
    const copy = { ...(item as Record<string, unknown>) };
    delete copy.id;
    delete copy.scholarshipId;
    delete copy.createdAt;
    delete copy.updatedAt;
    delete copy.currency;
    delete copy.degreeLevel;
    delete copy.major;
    delete copy.university;
    delete copy.academicProgram;
    delete copy.countryLabel;
    delete copy.country;
    delete copy.primaryCountry;
    delete copy.studyCountryLabel;
    return copy;
  }
}
