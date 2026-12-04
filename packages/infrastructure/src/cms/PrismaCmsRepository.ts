import {decodeStableCursor,encodeStableCursor,boundedCursorLimit} from '../api-foundation/StableCursor';
import { PrismaCmsDomainOwnerReadGateway } from './PrismaCmsDomainOwnerReadGateway';
/* eslint-disable @typescript-eslint/no-explicit-any -- Prisma CMS delegates are generated after the source-only migration is accepted by runtime. */
import { createHash, randomUUID } from 'node:crypto';
import { Prisma, PrismaClient } from '@prisma/client';
import {
  CmsExecutionContext,
  CmsCategoryDto,
  CmsAnnouncementDto,
  CmsBlockSchemaDto,
  CmsContentBlockDto,
  PublicCmsBlockDto,
  CmsContentDetailDto,
  CmsContentDomainLinkDto,
  CmsContentDto,
  CmsContentFilters,
  CmsContentRevisionDto,
  CmsContentStatus,
  CmsDomainTargetType,
  assertAssetPublicRights,
  AssetId,
  AssetSecurityClassification,
  IAssetRecordRepository,
  CmsNavigationMenuDto,
  CmsLocalizedContentDto,
  CmsPublishingPolicy,
  CmsPublishingReadinessDto,
  CmsRedirectDto,
  CmsScheduleResultDto,
  CmsSitemapEntryDto,
  CmsSlugChangeDto,
  CmsRestoreRevisionDto,
  CmsSeoMetadata,
  CmsTagDto,
  CmsWorkflowCommandDto,
  CreateCmsCategoryDto,
  CreateCmsContentDto,
  CreateCmsTagDto,
  ICmsRepository,
  PaginatedCmsResult,
  PublicCmsContentDto,
  UpdateCmsContentDto,
  UpsertCmsLocalizedContentDto,
  UpsertCmsContentDomainLinkDto,
} from '@manaratak/domain';

const json = (value: unknown): Prisma.InputJsonValue | undefined =>
  value === undefined ? undefined : (JSON.parse(JSON.stringify(value)) as Prisma.InputJsonValue);

export class PrismaCmsRepository implements ICmsRepository {
  public constructor(
    private readonly prisma: PrismaClient,
    private readonly assetRecords?: IAssetRecordRepository,
  ) {}

  private get db(): any {
    return this.prisma as any;
  }

  // CMS revisions, approvals, and published snapshots must commit as one
  // serializable decision; stale transactions fail with a conflict, never
  // silently overwriting another actor's approved changes.
  private async serializable<T>(action: (tx: any) => Promise<T>): Promise<T> {
    try {
      return await this.db.$transaction(action, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        maxWait: 10_000,
        timeout: 25_000,
      });
    } catch (cause) {
      if (
        cause &&
        typeof cause === 'object' &&
        'code' in cause &&
        (cause.code === 'P2034' || cause.code === 'P2028')
      ) {
        throw new Error('CMS_VERSION_CONFLICT');
      }
      throw cause;
    }
  }

  public async createContent(data: CreateCmsContentDto): Promise<CmsContentDto> {
    return this.serializable(async (tx: any) => {
      const category = await this.resolveCategory(tx, data.categoryId, data.categorySlug);
      const row = await tx.cmsContentNode.create({
        data: {
          ...data,
          lastModifiedBy: data.authorId,
          categoryId: category?.id ?? null,
          categorySlug: category?.slug ?? data.categorySlug ?? null,
          seoMetadata: json(data.seoMetadata),
          editorialMetadata: json(data.editorialMetadata),
          metadata: json(data.metadata),
        },
      });
      await this.appendMutation(tx, row, null, 'CONTENT_CREATED', data.authorId, {
        slug: row.slug,
        contentType: row.contentType,
      });
      return this.content(row);
    });
  }

  public async updateContent(
    id: string,
    data: UpdateCmsContentDto,
    actorId: string,
  ): Promise<CmsContentDto> {
    return this.serializable(async (tx: any) => {
      const current = await this.requireContent(tx, id);
      this.assertVersion(current.version, data.expectedVersion);
      // Root public facts are not part of the localized reviewer snapshot in older
      // installations. Fail closed rather than silently alter a signed publication.
      const reviewedRootFields = [
        'slug',
        'title',
        'summary',
        'contentType',
        'categoryId',
        'categorySlug',
        'ownerId',
        'featuredAssetId',
        'seoMetadata',
        'editorialMetadata',
        'metadata',
      ];
      if (reviewedRootFields.some((field) => Object.prototype.hasOwnProperty.call(data, field))) {
        const [published, underReview] = await Promise.all([
          tx.cmsPublishedContent.findFirst({ where: { contentId: id } }),
          tx.cmsLocalizedContent.findFirst({
            where: {
              contentId: id,
              state: {
                in: [
                  CmsContentStatus.IN_REVIEW,
                  CmsContentStatus.READY_TO_PUBLISH,
                  CmsContentStatus.SCHEDULED,
                ],
              },
            },
          }),
        ]);
        if (published || underReview) throw new Error('CMS_ROOT_REVIEW_REQUIRED');
      }
      if (data.slug && data.slug !== current.slug) {
        const published = await tx.cmsPublishedContent.findFirst({ where: { contentId: id } });
        if (published) throw new Error('CMS_CANONICAL_IDENTITY_IMMUTABLE');
      }
      const category =
        data.categoryId !== undefined || data.categorySlug !== undefined
          ? await this.resolveCategory(tx, data.categoryId, data.categorySlug)
          : undefined;
      // Never spread caller-provided fields into Prisma: site/locale/author/owner
      // are immutable even if a client bypasses the router type guard.
      const values: UpdateCmsContentDto = {};
      for (const key of [
        'slug',
        'contentType',
        'title',
        'summary',
        'categoryId',
        'categorySlug',
        'featuredAssetId',
        'seoMetadata',
        'editorialMetadata',
        'metadata',
      ] as const) {
        if (Object.prototype.hasOwnProperty.call(data, key)) {
          (values as Record<string, unknown>)[key] = data[key];
        }
      }
      const mutation = await tx.cmsContentNode.updateMany({
        where: { id, version: current.version },
        data: {
          ...values,
          ...(category !== undefined
            ? { categoryId: category?.id ?? null, categorySlug: category?.slug ?? null }
            : {}),
          seoMetadata: json(values.seoMetadata),
          editorialMetadata: json(values.editorialMetadata),
          metadata: json(values.metadata),
          version: { increment: 1 },
          lastModifiedBy: actorId,
        },
      });
      if (mutation.count !== 1) throw new Error('CMS_VERSION_CONFLICT');
      const row = await this.requireContent(tx, id);
      await this.appendMutation(tx, row, null, 'CONTENT_UPDATED', actorId, {
        version: row.version,
      });
      return this.content(row);
    });
  }

  public async findContentById(id: string): Promise<CmsContentDto | null> {
    const row = await this.db.cmsContentNode.findUnique({ where: { id } });
    return row ? this.content(row) : null;
  }

  public async findContentBySlug(slug: string): Promise<CmsContentDto | null> {
    const row = await this.db.cmsContentNode.findFirst({
      where: { slug },
      orderBy: { updatedAt: 'desc' },
    });
    return row ? this.content(row) : null;
  }

  public async getContentDetail(id: string): Promise<CmsContentDetailDto | null> {
    const row = await this.db.cmsContentNode.findUnique({
      where: { id },
      include: {
        publishedPayloads: {
          where: { status: CmsContentStatus.PUBLISHED },
          select: { locale: true },
          orderBy: { locale: 'asc' },
        },
        domainLinks: { orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] },
        localizedPayloads: {
          include: {
            tags: { include: { tag: true } },
            attachments: { orderBy: { sortOrder: 'asc' } },
            reviews: { orderBy: { requestedAt: 'desc' }, take: 20 },
          },
          orderBy: { locale: 'asc' },
        },
      },
    });
    if (!row) return null;
    const tags = new Map<string, CmsTagDto>();
    const attachments: any[] = [];
    const reviews: any[] = [];
    const revisions: CmsContentRevisionDto[] = [];
    const readiness: Record<string, CmsPublishingReadinessDto> = {};
    for (const localized of row.localizedPayloads) {
      for (const link of localized.tags) tags.set(link.tag.id, this.tag(link.tag));
      attachments.push(...localized.attachments);
      reviews.push(...localized.reviews);
      // Revision payloads are loaded only by the governed restore command.
      readiness[localized.locale] = {
        ...(await this.readinessFromRows(row, localized)),
        previewHash: this.editorialFingerprintFromRows(row, localized, row.domainLinks ?? []),
      };
    }
    return {
      ...this.content(row),
      publishedLocales: row.publishedPayloads.map((entry: { locale: string }) => entry.locale),
      localizedPayloads: row.localizedPayloads.map((entry: any) => this.localized(entry)),
      tags: [...tags.values()],
      attachments,
      reviews,
      revisions,
      readiness,
      domainLinks: (row.domainLinks ?? []).map((entry: any) => this.domainLink(entry)),
    };
  }

  public async listContent(filters: CmsContentFilters): Promise<PaginatedCmsResult<CmsContentDto>> {
    const page = Math.min(500, Math.max(1, filters.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
    const q = filters.q?.trim();
    const where: any = {
      ...(filters.locale ? { localizedPayloads: { some: { locale: filters.locale, ...(filters.status ? { state: filters.status } : {}) } } } : filters.status ? { status: filters.status } : {}),
      ...(filters.contentType ? { contentType: filters.contentType } : {}),
      ...(filters.categorySlug ? { categorySlug: filters.categorySlug } : {}),
      ...(filters.siteIdentifier ? { siteIdentifier: filters.siteIdentifier } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { summary: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
              { publicId: { contains: q, mode: 'insensitive' } },
              {
                localizedPayloads: {
                  some: {
                    OR: [
                      { title: { contains: q, mode: 'insensitive' } },
                      { summary: { contains: q, mode: 'insensitive' } },
                      { localizedSlug: { contains: q, mode: 'insensitive' } },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };
    if (filters.countOnly) {
      const total = await this.db.cmsContentNode.count({where});
      return {data:[],total,page,pageSize,totalPages:Math.ceil(total/pageSize)};
    }
    const [rows, total] = await Promise.all([
      this.db.cmsContentNode.findMany({
        where,
        include: {
          localizedPayloads: {
            select: { locale: true, title: true, summary: true, state: true, scheduledAt: true },
          },
        },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.cmsContentNode.count({ where }),
    ]);
    return {
      data: rows.map((row: any) => {
        const primary = row.localizedPayloads.find(
          (entry: { locale: string }) => entry.locale === row.primaryLocale,
        );
        return this.content({
          ...row,
          title: primary?.title ?? row.title,
          summary: primary?.summary ?? row.summary,
          localizedStates: row.localizedPayloads.map((entry: any) => ({
            locale: entry.locale,
            state: entry.state,
            scheduledAt: entry.scheduledAt,
          })),
        });
      }),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  public async upsertLocalizedContent(
    data: UpsertCmsLocalizedContentDto,
  ): Promise<CmsLocalizedContentDto> {
    return this.serializable(async (tx: any) => {
      const content = await this.requireContent(tx, data.contentId);
      const existing = await tx.cmsLocalizedContent.findUnique({
        where: { contentId_locale: { contentId: data.contentId, locale: data.locale } },
      });
      if (existing) {
        this.assertVersion(existing.version, data.expectedVersion);
        if (
          [
            CmsContentStatus.IN_REVIEW,
            CmsContentStatus.READY_TO_PUBLISH,
            CmsContentStatus.SCHEDULED,
          ].includes(existing.state)
        ) {
          throw new Error('CMS_CONTENT_LOCKED_FOR_WORKFLOW');
        }
        const published = await tx.cmsPublishedContent.findUnique({
          where: { contentId_locale: { contentId: data.contentId, locale: data.locale } },
        });
        if (published && existing.localizedSlug !== data.localizedSlug) {
          throw new Error('CMS_CANONICAL_IDENTITY_IMMUTABLE');
        }
        await tx.cmsScheduledJob.updateMany({
          where: { localizedContentId: existing.id, status: 'PENDING' },
          data: { status: 'CANCELLED', completedAt: new Date() },
        });
        await this.captureRevision(tx, existing, data.actorId, 'BEFORE_EDIT');
      }
      const row = await tx.cmsLocalizedContent.upsert({
        where: { contentId_locale: { contentId: data.contentId, locale: data.locale } },
        create: {
          contentId: data.contentId,
          siteIdentifier: content.siteIdentifier,
          locale: data.locale,
          localizedSlug: data.localizedSlug,
          title: data.title,
          summary: data.summary,
          body: data.body,
          readingTimeMinutes: data.readingTimeMinutes,
          featuredAssetId: data.featuredAssetId,
          seoMetadata: json(data.seoMetadata),
          metadata: json(data.metadata),
          lastModifiedBy: data.actorId,
        },
        update: {
          siteIdentifier: content.siteIdentifier,
          localizedSlug: data.localizedSlug,
          title: data.title,
          summary: data.summary,
          body: data.body,
          readingTimeMinutes: data.readingTimeMinutes,
          featuredAssetId: data.featuredAssetId,
          seoMetadata: json(data.seoMetadata),
          metadata: json(data.metadata),
          lastModifiedBy: data.actorId,
          state: CmsContentStatus.DRAFT,
          scheduledAt: null,
          version: { increment: 1 },
        },
      });
      if (data.tagIds !== undefined) {
        await tx.cmsContentTag.deleteMany({ where: { localizedContentId: row.id } });
        if (data.tagIds.length) {
          await tx.cmsContentTag.createMany({
            data: [...new Set(data.tagIds)].map((tagId) => ({
              localizedContentId: row.id,
              tagId,
            })),
          });
        }
      }
      if (data.attachmentAssetIds !== undefined) {
        await tx.cmsContentAttachment.deleteMany({
          where: { localizedContentId: row.id, role: 'ATTACHMENT' },
        });
        if (data.attachmentAssetIds.length) {
          await tx.cmsContentAttachment.createMany({
            data: [...new Set(data.attachmentAssetIds)].map((assetId, index) => ({
              id: randomUUID(),
              localizedContentId: row.id,
              assetId,
              role: 'ATTACHMENT',
              sortOrder: index,
            })),
          });
        }
      }
      await this.syncRootLifecycle(tx, content.id, {
        ...(data.locale === content.primaryLocale
          ? { title: data.title, summary: data.summary, lastModifiedBy: data.actorId }
          : {}),
      });
      await this.appendMutation(tx, content, row.id, 'LOCALIZATION_SAVED', data.actorId, {
        locale: data.locale,
        version: row.version,
      });
      return this.localized(row);
    });
  }

  public async listLocalizedContent(contentId: string): Promise<CmsLocalizedContentDto[]> {
    return (
      await this.db.cmsLocalizedContent.findMany({
        where: { contentId },
        orderBy: { locale: 'asc' },
      })
    ).map((row: any) => this.localized(row));
  }

  public async getReadiness(contentId: string, locale: string): Promise<CmsPublishingReadinessDto> {
    const [content, localized] = await Promise.all([
      this.db.cmsContentNode.findUnique({ where: { id: contentId } }),
      this.db.cmsLocalizedContent.findUnique({
        where: { contentId_locale: { contentId, locale } },
        include: { tags: true },
      }),
    ]);
    if (!content || !localized) throw new Error('CMS_LOCALIZATION_NOT_FOUND');
    return {
      ...(await this.readinessFromRows(content, localized)),
      previewHash: await this.editorialFingerprint(this.db, content, localized),
    };
  }

  public async submitForReview(command: CmsWorkflowCommandDto): Promise<CmsLocalizedContentDto> {
    return this.transition(command, CmsContentStatus.IN_REVIEW, 'REVIEW_REQUESTED');
  }

  public async approveReview(command: CmsWorkflowCommandDto): Promise<CmsLocalizedContentDto> {
    return this.serializable(async (tx: any) => {
      const { content, localized } = await this.loadWorkflow(tx, command);
      CmsPublishingPolicy.assertTransition(localized.state, CmsContentStatus.READY_TO_PUBLISH);
      const review = await tx.cmsWorkflowReview.findFirst({
        where: { localizedContentId: localized.id, status: { in: ['PENDING', 'PROCESSING'] } },
        orderBy: { requestedAt: 'desc' },
      });
      if (!review) throw new Error('CMS_PENDING_REVIEW_NOT_FOUND');
      CmsPublishingPolicy.assertMakerChecker(review.requestedBy, command.actorId);
      CmsPublishingPolicy.assertMakerChecker(localized.lastModifiedBy, command.actorId);
      CmsPublishingPolicy.assertMakerChecker(content.authorId, command.actorId);
      CmsPublishingPolicy.assertMakerChecker(
        content.lastModifiedBy ?? content.authorId,
        command.actorId,
      );
      if (
        !review.reviewSnapshotHash ||
        review.reviewSnapshotHash !== (await this.editorialFingerprint(tx, content, localized))
      )
        throw new Error('CMS_APPROVAL_STALE');
      await tx.cmsWorkflowReview.update({
        where: { id: review.id },
        data: {
          status: 'APPROVED',
          reviewedBy: command.actorId,
          reviewedAt: new Date(),
          comments: command.comments,
        },
      });
      const row = await tx.cmsLocalizedContent.update({
        where: { id: localized.id },
        data: { state: CmsContentStatus.READY_TO_PUBLISH, version: { increment: 1 } },
      });
      await this.syncRootLifecycle(tx, content.id);
      await this.appendMutation(tx, content, localized.id, 'REVIEW_APPROVED', command.actorId, {
        locale: command.locale,
        reviewId: review.id,
      });
      return this.localized(row);
    });
  }

  public async rejectReview(command: CmsWorkflowCommandDto): Promise<CmsLocalizedContentDto> {
    return this.serializable(async (tx: any) => {
      const { content, localized } = await this.loadWorkflow(tx, command);
      CmsPublishingPolicy.assertTransition(localized.state, CmsContentStatus.DRAFT);
      const review = await tx.cmsWorkflowReview.findFirst({
        where: { localizedContentId: localized.id, status: { in: ['PENDING', 'PROCESSING'] } },
        orderBy: { requestedAt: 'desc' },
      });
      if (!review) throw new Error('CMS_PENDING_REVIEW_NOT_FOUND');
      CmsPublishingPolicy.assertMakerChecker(review.requestedBy, command.actorId);
      await tx.cmsWorkflowReview.update({
        where: { id: review.id },
        data: {
          status: 'REJECTED',
          reviewedBy: command.actorId,
          reviewedAt: new Date(),
          comments: command.comments,
        },
      });
      const row = await tx.cmsLocalizedContent.update({
        where: { id: localized.id },
        data: { state: CmsContentStatus.DRAFT, version: { increment: 1 } },
      });
      await this.syncRootLifecycle(tx, content.id);
      await this.appendMutation(tx, content, localized.id, 'REVIEW_REJECTED', command.actorId, {
        locale: command.locale,
        reason: command.comments,
      });
      return this.localized(row);
    });
  }

  public async schedule(command: CmsWorkflowCommandDto): Promise<CmsLocalizedContentDto> {
    if (!command.scheduledAt) throw new Error('CMS_SCHEDULE_REQUIRED');
    return this.transition(command, CmsContentStatus.SCHEDULED, 'CONTENT_SCHEDULED', {
      scheduledAt: command.scheduledAt,
    });
  }

  public async cancelSchedule(command: CmsWorkflowCommandDto): Promise<CmsLocalizedContentDto> {
    return this.serializable(async (tx: any) => {
      const { content, localized } = await this.loadWorkflow(tx, command);
      CmsPublishingPolicy.assertTransition(localized.state, CmsContentStatus.DRAFT);
      await tx.cmsScheduledJob.updateMany({
        where: { localizedContentId: localized.id, status: { in: ['PENDING', 'PROCESSING'] } },
        data: { status: 'CANCELLED', completedAt: new Date() },
      });
      const row = await tx.cmsLocalizedContent.update({
        where: { id: localized.id },
        data: { state: CmsContentStatus.DRAFT, scheduledAt: null, version: { increment: 1 } },
      });
      await this.syncRootLifecycle(tx, content.id);
      await this.appendMutation(tx, content, localized.id, 'SCHEDULE_CANCELLED', command.actorId, {
        locale: command.locale,
      });
      return this.localized(row);
    });
  }

  public async publish(command: CmsWorkflowCommandDto): Promise<CmsLocalizedContentDto> {
    return this.serializable(async (tx: any) => {
      const { content, localized } = await this.loadWorkflow(tx, command, true);
      if (localized.state === CmsContentStatus.SCHEDULED) {
        if (
          command.actorId.startsWith('system:') &&
          (!command.scheduledJobId || !command.scheduleLeaseOwner)
        ) {
          throw new Error('CMS_SCHEDULE_LEASE_REQUIRED');
        }
        if (command.scheduledJobId) {
          const job = await tx.cmsScheduledJob.findUnique({
            where: { id: command.scheduledJobId },
          });
          if (
            !job ||
            job.status !== 'PROCESSING' ||
            job.claimedBy !== command.scheduleLeaseOwner ||
            !job.leaseExpiresAt ||
            job.leaseExpiresAt.getTime() <= Date.now() ||
            job.localizedContentId !== localized.id ||
            job.idempotencyKey !== `publish:${localized.id}:${localized.version}`
          ) {
            throw new Error('CMS_SCHEDULE_LEASE_LOST');
          }
        }
        if (!localized.scheduledAt || localized.scheduledAt.getTime() > Date.now()) {
          throw new Error('CMS_SCHEDULE_NOT_DUE');
        }
      } else {
        CmsPublishingPolicy.assertTransition(localized.state, CmsContentStatus.PUBLISHED);
      }
      CmsPublishingPolicy.assertMakerChecker(content.authorId, command.actorId);
      CmsPublishingPolicy.assertMakerChecker(
        content.lastModifiedBy ?? content.authorId,
        command.actorId,
      );
      CmsPublishingPolicy.assertMakerChecker(localized.lastModifiedBy, command.actorId);
      const approved = await tx.cmsWorkflowReview.findFirst({
        where: { localizedContentId: localized.id, status: 'APPROVED' },
        orderBy: { reviewedAt: 'desc' },
      });
      if (!approved) throw new Error('CMS_APPROVAL_REQUIRED');
      if (
        !approved.reviewSnapshotHash ||
        approved.reviewSnapshotHash !== (await this.editorialFingerprint(tx, content, localized))
      )
        throw new Error('CMS_APPROVAL_STALE');
      const full = await tx.cmsLocalizedContent.findUnique({
        where: { id: localized.id },
        include: { tags: { include: { tag: true } }, attachments: true },
      });
      const readiness = await this.readinessFromRows(content, full);
      if (!readiness.ready) throw new Error(`CMS_NOT_READY:${readiness.missing.join(',')}`);
      await this.verifyPublishedAssets(content, full);
      // Re-check the current owner publication at the final publishing decision.
      // An earlier successful draft link check does not authorize a target
      // whose P7/P9/P10/P12/P13 owner archived it in the meantime.
      const domainLinks = await tx.cmsContentDomainLink.findMany({
        where: { contentId: content.id },
        select: { targetType: true, targetId: true },
      });
      const domainOwner = new PrismaCmsDomainOwnerReadGateway(tx);
      for (const reference of domainLinks) {
        await domainOwner.assertPublished(reference.targetType, reference.targetId);
      }
      await this.captureRevision(tx, full, command.actorId, 'PUBLISHED');
      const seo = this.seo(
        full.seoMetadata,
        full.title,
        full.summary,
        full.locale,
        content.contentType,
        full.localizedSlug,
      );
      const now = new Date();
      await tx.cmsPublishedContent.upsert({
        where: { contentId_locale: { contentId: content.id, locale: full.locale } },
        create: {
          id: randomUUID(),
          contentId: content.id,
          publicId: content.publicId,
          siteIdentifier: content.siteIdentifier,
          locale: full.locale,
          slug: full.localizedSlug,
          canonicalUrl: seo.canonicalUrl,
          contentType: content.contentType,
          title: full.title,
          summary: full.summary,
          body: full.body,
          categorySlug: content.categorySlug,
          featuredAssetId: full.featuredAssetId ?? content.featuredAssetId,
          attachmentAssetIds: json(full.attachments.map((entry: any) => entry.assetId)),
          tags: json(
            full.tags.map((entry: any) => ({
              normalizedValue: entry.tag.normalizedValue,
              labelAr: entry.tag.labelAr,
              labelEn: entry.tag.labelEn,
            })),
          ),
          seoMetadata: json(seo),
          versionNumber: full.version,
          publishedAt: now,
        },
        update: {
          siteIdentifier: content.siteIdentifier,
          locale: full.locale,
          slug: full.localizedSlug,
          canonicalUrl: seo.canonicalUrl,
          contentType: content.contentType,
          title: full.title,
          summary: full.summary,
          body: full.body,
          categorySlug: content.categorySlug,
          featuredAssetId: full.featuredAssetId ?? content.featuredAssetId,
          attachmentAssetIds: json(full.attachments.map((entry: any) => entry.assetId)),
          tags: json(
            full.tags.map((entry: any) => ({
              normalizedValue: entry.tag.normalizedValue,
              labelAr: entry.tag.labelAr,
              labelEn: entry.tag.labelEn,
            })),
          ),
          seoMetadata: json(seo),
          versionNumber: full.version,
          status: CmsContentStatus.PUBLISHED,
          archivedAt: null,
          publishedAt: now,
        },
      });
      await tx.cmsRedirect.updateMany({
        where: { contentId: content.id, locale: full.locale, sourcePath: seo.canonicalUrl },
        data: { active: false, version: { increment: 1 } },
      });
      await tx.cmsRedirect.updateMany({
        where: {
          contentId: content.id,
          locale: full.locale,
          sourcePath: { not: seo.canonicalUrl },
        },
        data: { destinationPath: seo.canonicalUrl, active: true, version: { increment: 1 } },
      });
      const row = await tx.cmsLocalizedContent.update({
        where: { id: full.id },
        data: {
          state: CmsContentStatus.PUBLISHED,
          publishedAt: now,
          scheduledAt: null,
          version: { increment: 1 },
        },
      });
      await this.syncRootLifecycle(tx, content.id);
      // Job completion belongs to the SAME serializable commit as the
      // published snapshot, revision, ledger and outbox. Losing the lease
      // aborts the entire publication: no externally visible half-success.
      if (command.scheduledJobId) {
        const completed = await tx.cmsScheduledJob.updateMany({
          where: {
            id: command.scheduledJobId,
            localizedContentId: full.id,
            status: 'PROCESSING',
            claimedBy: command.scheduleLeaseOwner,
            leaseExpiresAt: { gt: new Date() },
            idempotencyKey: `publish:${full.id}:${full.version}`,
          },
          data: {
            status: 'COMPLETED',
            completedAt: now,
            claimedBy: null,
            claimedAt: null,
            leaseExpiresAt: null,
            failureCode: null,
          },
        });
        if (completed.count !== 1) throw new Error('CMS_SCHEDULE_LEASE_LOST');
      }
      await this.appendMutation(tx, content, full.id, 'CONTENT_PUBLISHED', command.actorId, {
        locale: command.locale,
        versionNumber: full.version,
        canonicalUrl: seo.canonicalUrl,
        ...(command.scheduledJobId
          ? {
              scheduledJobId: command.scheduledJobId,
              leaseOwner: command.scheduleLeaseOwner,
              executionContext: command.executionContext,
            }
          : {}),
      });
      return this.localized(row);
    });
  }

  public async archive(command: CmsWorkflowCommandDto): Promise<CmsLocalizedContentDto> {
    return this.serializable(async (tx: any) => {
      const { content, localized } = await this.loadWorkflow(tx, command);
      // A new working draft does not replace the immutable public snapshot.
      // Publishers must still be able to withdraw that live snapshot without
      // approving or publishing the draft first. Never-published drafts retain
      // their original lifecycle guard; loadWorkflow enforces the current CAS.
      const publication = await tx.cmsPublishedContent.findUnique({
        where: { contentId_locale: { contentId: content.id, locale: command.locale } },
        select: { status: true },
      });
      if (publication?.status !== CmsContentStatus.PUBLISHED) {
        CmsPublishingPolicy.assertTransition(localized.state, CmsContentStatus.ARCHIVED);
      }
      const now = new Date();
      await tx.cmsPublishedContent.updateMany({
        where: { contentId: content.id, locale: command.locale },
        data: { status: CmsContentStatus.ARCHIVED, archivedAt: now },
      });
      const row = await tx.cmsLocalizedContent.update({
        where: { id: localized.id },
        data: { state: CmsContentStatus.ARCHIVED, version: { increment: 1 } },
      });
      await this.syncRootLifecycle(tx, content.id);
      await this.appendMutation(tx, content, localized.id, 'CONTENT_ARCHIVED', command.actorId, {
        locale: command.locale,
      });
      return this.localized(row);
    });
  }

  public async listRevisionPage(
    contentId: string,
    locale: string,
    beforeVersion?: number,
  ): Promise<{
    data: Array<
      Pick<CmsContentRevisionDto, 'id' | 'versionNumber' | 'reason' | 'capturedAt' | 'capturedBy'>
    >;
    hasMore: boolean;
    nextBeforeVersion: number | null;
  }> {
    if (
      beforeVersion !== undefined &&
      (!Number.isSafeInteger(beforeVersion) || beforeVersion < 1)
    ) {
      throw new Error('CMS_REVISION_CURSOR_INVALID');
    }
    const localized = await this.db.cmsLocalizedContent.findUnique({
      where: { contentId_locale: { contentId, locale } },
      select: { id: true },
    });
    if (!localized) throw new Error('CMS_LOCALIZATION_NOT_FOUND');
    const rows = await this.db.cmsContentRevision.findMany({
      where: {
        localizedContentId: localized.id,
        ...(beforeVersion !== undefined ? { versionNumber: { lt: beforeVersion } } : {}),
      },
      orderBy: { versionNumber: 'desc' },
      take: 21,
      select: { id: true, versionNumber: true, reason: true, capturedAt: true, capturedBy: true },
    });
    const data = rows.slice(0, 20);
    const hasMore = rows.length > 20;
    return {
      data,
      hasMore,
      nextBeforeVersion: hasMore ? data[data.length - 1].versionNumber : null,
    };
  }

  public async listRevisions(contentId: string, locale: string): Promise<CmsContentRevisionDto[]> {
    const localized = await this.db.cmsLocalizedContent.findUnique({
      where: { contentId_locale: { contentId, locale } },
    });
    if (!localized) throw new Error('CMS_LOCALIZATION_NOT_FOUND');
    return (
      await this.db.cmsContentRevision.findMany({
        where: { localizedContentId: localized.id },
        orderBy: { versionNumber: 'desc' },
        take: 100,
      })
    ).map((row: any) => this.revision(row));
  }

  public async getRevisionForRestore(
    contentId: string,
    locale: string,
    revisionId: string,
  ): Promise<CmsContentRevisionDto | null> {
    const localized = await this.db.cmsLocalizedContent.findUnique({
      where: { contentId_locale: { contentId, locale } },
      select: { id: true },
    });
    if (!localized) return null;
    const row = await this.db.cmsContentRevision.findFirst({
      where: { id: revisionId, localizedContentId: localized.id },
    });
    return row ? this.revision(row) : null;
  }

  public async restoreRevision(data: CmsRestoreRevisionDto): Promise<CmsLocalizedContentDto> {
    return this.serializable(async (tx: any) => {
      const localized = await tx.cmsLocalizedContent.findUnique({
        where: { contentId_locale: { contentId: data.contentId, locale: data.locale } },
      });
      if (!localized) throw new Error('CMS_LOCALIZATION_NOT_FOUND');
      this.assertVersion(localized.version, data.expectedVersion);
      const revision = await tx.cmsContentRevision.findFirst({
        where: { id: data.revisionId, localizedContentId: localized.id },
      });
      if (!revision) throw new Error('CMS_REVISION_NOT_FOUND');
      const payload = revision.payload as any;
      if (
        !payload ||
        !Array.isArray(payload.tagIds) ||
        !Array.isArray(payload.attachments) ||
        !payload.rootFingerprint
      ) {
        throw new Error('CMS_REVISION_RELATIONS_UNAVAILABLE');
      }
      const root = await this.requireContent(tx, data.contentId);
      const domainLinks = await tx.cmsContentDomainLink.findMany({
        where: { contentId: root.id },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      });
      if (payload.rootFingerprint !== this.rootReviewFingerprint(root, domainLinks)) {
        throw new Error('CMS_REVISION_ROOT_CHANGED');
      }
      if (
        [
          CmsContentStatus.IN_REVIEW,
          CmsContentStatus.READY_TO_PUBLISH,
          CmsContentStatus.SCHEDULED,
        ].includes(localized.state)
      ) {
        throw new Error('CMS_CONTENT_LOCKED_FOR_WORKFLOW');
      }
      CmsPublishingPolicy.assertSlug(String(payload.localizedSlug));
      CmsPublishingPolicy.assertSafeRichText(String(payload.body));
      const currentPublic = await tx.cmsPublishedContent.findUnique({
        where: { contentId_locale: { contentId: data.contentId, locale: data.locale } },
      });
      if (currentPublic && payload.localizedSlug !== currentPublic.slug)
        throw new Error('CMS_CANONICAL_IDENTITY_IMMUTABLE');
      await tx.cmsScheduledJob.updateMany({
        where: { localizedContentId: localized.id, status: { in: ['PENDING', 'PROCESSING'] } },
        data: { status: 'CANCELLED', completedAt: new Date() },
      });
      await this.captureRevision(tx, localized, data.actorId, 'BEFORE_RESTORE');
      const row = await tx.cmsLocalizedContent.update({
        where: { id: localized.id },
        data: {
          localizedSlug: payload.localizedSlug,
          title: payload.title,
          summary: payload.summary,
          body: payload.body,
          readingTimeMinutes: payload.readingTimeMinutes,
          featuredAssetId: payload.featuredAssetId,
          seoMetadata: json(payload.seoMetadata),
          metadata: json(payload.metadata),
          state: CmsContentStatus.DRAFT,
          lastModifiedBy: data.actorId,
          scheduledAt: null,
          version: { increment: 1 },
        },
      });
      await tx.cmsContentTag.deleteMany({ where: { localizedContentId: localized.id } });
      if (payload.tagIds.length)
        await tx.cmsContentTag.createMany({
          data: [...new Set<string>(payload.tagIds)].map((tagId) => ({
            localizedContentId: localized.id,
            tagId,
          })),
        });
      await tx.cmsContentAttachment.deleteMany({ where: { localizedContentId: localized.id } });
      if (payload.attachments.length)
        await tx.cmsContentAttachment.createMany({
          data: payload.attachments.map((item: any) => ({
            id: randomUUID(),
            localizedContentId: localized.id,
            assetId: item.assetId,
            role: item.role,
            sortOrder: item.sortOrder,
            caption: item.caption ?? null,
          })),
        });
      const content = await this.requireContent(tx, data.contentId);
      await this.syncRootLifecycle(tx, content.id);
      await this.appendMutation(tx, content, localized.id, 'REVISION_RESTORED', data.actorId, {
        locale: data.locale,
        revisionId: revision.id,
      });
      return this.localized(row);
    });
  }

  public async createCategory(
    data: CreateCmsCategoryDto,
    actorId: string,
  ): Promise<CmsCategoryDto> {
    return this.serializable(async (tx: any) => {
      if (data.parentCategoryId) {
        const parent = await tx.cmsCategory.findUnique({ where: { id: data.parentCategoryId } });
        if (!parent) throw new Error('CMS_PARENT_CATEGORY_NOT_FOUND');
      }
      const row = await tx.cmsCategory.create({ data: { ...data, metadata: json(data.metadata) } });
      await this.appendStandaloneMutation(tx, row.id, 'CmsCategory', 'CATEGORY_CREATED', actorId, {
        slug: row.slug,
      });
      return this.category(row);
    });
  }

  public async listCategories(): Promise<CmsCategoryDto[]> {
    return (
      await this.db.cmsCategory.findMany({
        include: { _count: { select: { contents: true } } },
        orderBy: [{ status: 'asc' }, { nameAr: 'asc' }],
      })
    ).map((row: any) => this.category(row));
  }

  public async createTag(data: CreateCmsTagDto, actorId: string): Promise<CmsTagDto> {
    return this.serializable(async (tx: any) => {
      const row = await tx.cmsTag.upsert({
        where: { normalizedValue: data.normalizedValue },
        create: data,
        update: { labelAr: data.labelAr, labelEn: data.labelEn },
      });
      await this.appendStandaloneMutation(tx, row.id, 'CmsTag', 'TAG_UPSERTED', actorId, {
        normalizedValue: row.normalizedValue,
      });
      return this.tag(row);
    });
  }

  public async listTags(): Promise<CmsTagDto[]> {
    return (
      await this.db.cmsTag.findMany({
        include: { _count: { select: { contents: true } } },
        orderBy: { normalizedValue: 'asc' },
      })
    ).map((row: any) => this.tag(row));
  }

  public async listPublished(
    filters: CmsContentFilters,
    locale = 'ar',
  ): Promise<PaginatedCmsResult<PublicCmsContentDto>> {
    const page = Math.min(500, Math.max(1, filters.page ?? 1));
    const pageSize = Math.min(100, Math.max(1, filters.pageSize ?? 20));
    const q = filters.q?.trim();
    const tag = filters.tag?.trim().toLocaleLowerCase('en');
    const where: any = {
      locale,
      status: CmsContentStatus.PUBLISHED,
      ...(filters.contentType ? { contentType: filters.contentType } : {}),
      ...(filters.categorySlug ? { categorySlug: filters.categorySlug } : {}),
      ...(filters.siteIdentifier ? { siteIdentifier: filters.siteIdentifier } : {}),
      ...(tag ? { tags: { array_contains: [{ normalizedValue: tag }] } } : {}),
      ...(q
        ? {
            OR: [
              { title: { contains: q, mode: 'insensitive' } },
              { summary: { contains: q, mode: 'insensitive' } },
              { body: { contains: q, mode: 'insensitive' } },
              { slug: { contains: q, mode: 'insensitive' } },
              { publicId: { contains: q, mode: 'insensitive' } },
              { categorySlug: { contains: q, mode: 'insensitive' } },
              {
                content: {
                  is: {
                    OR: [
                      { title: { contains: q, mode: 'insensitive' } },
                      { summary: { contains: q, mode: 'insensitive' } },
                      { slug: { contains: q, mode: 'insensitive' } },
                      {
                        localizedPayloads: {
                          some: {
                            OR: [
                              { title: { contains: q, mode: 'insensitive' } },
                              { summary: { contains: q, mode: 'insensitive' } },
                              { localizedSlug: { contains: q, mode: 'insensitive' } },
                            ],
                          },
                        },
                      },
                    ],
                  },
                },
              },
            ],
          }
        : {}),
    };
    const [rows, total] = await Promise.all([
      this.db.cmsPublishedContent.findMany({
        where,
        orderBy: [{ publishedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.cmsPublishedContent.count({ where }),
    ]);
    const locales = await this.availableLocales(rows.map((row: any) => row.contentId));
    return {
      data: rows.map((row: any) => this.publicContent(row, locales.get(row.contentId) ?? [])),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  public async getPublishedBySlug(
    slug: string,
    locale = 'ar',
    siteIdentifier = 'manaratak',
  ): Promise<PublicCmsContentDto | null> {
    const row = await this.db.cmsPublishedContent.findUnique({
      where: { siteIdentifier_locale_slug: { siteIdentifier, locale, slug } },
    });
    if (!row || row.status !== CmsContentStatus.PUBLISHED) return null;
    const locales = await this.availableLocales([row.contentId]);
    return this.publicContent(row, locales.get(row.contentId) ?? []);
  }

  /**
   * Sitemap discovery reads only immutable public projections, never mutable
   * content drafts. Published rows are bounded to the sitemap protocol limit;
   * the sentinel prevents accidentally returning a truncated "complete" feed.
   */
  public async listIndexableSitemapEntries(siteIdentifier: string): Promise<CmsSitemapEntryDto[]> {
    if (siteIdentifier !== 'manaratak') throw new Error('CMS_SITE_SCOPE_UNSUPPORTED');
    const rows = await this.db.cmsPublishedContent.findMany({
      where: { siteIdentifier, status: CmsContentStatus.PUBLISHED },
      select: {
        contentId: true,
        locale: true,
        slug: true,
        contentType: true,
        canonicalUrl: true,
        seoMetadata: true,
      },
      orderBy: { id: 'asc' },
      take: 50_001,
    });
    if (rows.length > 50_000) throw new Error('CMS_SITEMAP_SPLIT_REQUIRED');
    const entries: CmsSitemapEntryDto[] = [];
    for (const row of rows) {
      if (row.locale !== 'ar' && row.locale !== 'en') continue;
      if (
        row.seoMetadata &&
        typeof row.seoMetadata === 'object' &&
        !Array.isArray(row.seoMetadata) &&
        row.seoMetadata.noIndex === true
      )
        continue;
      const expected = CmsPublishingPolicy.canonicalPath(row.locale, row.contentType, row.slug);
      if (row.canonicalUrl !== expected) throw new Error('CMS_SITEMAP_CANONICAL_MISMATCH');
      entries.push({ contentId: row.contentId, locale: row.locale, canonicalPath: expected });
    }
    return entries;
  }

  public async replaceDomainLinks(
    contentId: string,
    links: UpsertCmsContentDomainLinkDto[],
    actorId: string,
    expectedVersion: number,
  ): Promise<CmsContentDomainLinkDto[]> {
    if (!actorId.trim()) throw new Error('CMS_AUTHENTICATED_ACTOR_REQUIRED');
    if (!Number.isInteger(expectedVersion) || expectedVersion < 1)
      throw new Error('CMS_VERSION_REQUIRED');
    if (links.length > 50) throw new Error('CMS_DOMAIN_LINK_LIMIT_EXCEEDED');
    return this.serializable(async (tx: any) => {
      const content = await this.requireContent(tx, contentId);
      this.assertVersion(content.version, expectedVersion);
      // Links form part of every locale's signed editorial fingerprint. Refuse
      // mutations while any locale is in review, approved, scheduled, published,
      // or has a prior public snapshot. A draft must re-enter review after edits.
      const [lockedLocale, priorPublication, priorApproval, before] = await Promise.all([
        tx.cmsLocalizedContent.findFirst({
          where: {
            contentId,
            state: {
              in: [
                CmsContentStatus.IN_REVIEW,
                CmsContentStatus.READY_TO_PUBLISH,
                CmsContentStatus.SCHEDULED,
                CmsContentStatus.PUBLISHED,
              ],
            },
          },
          select: { id: true },
        }),
        tx.cmsPublishedContent.findFirst({ where: { contentId }, select: { id: true } }),
        tx.cmsWorkflowReview.findFirst({
          where: { localizedContent: { contentId }, status: 'APPROVED' },
          select: { id: true },
        }),
        tx.cmsContentDomainLink.findMany({
          where: { contentId },
          orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
        }),
      ]);
      if (lockedLocale || priorPublication || priorApproval)
        throw new Error('CMS_ROOT_REVIEW_REQUIRED');

      const owner = new PrismaCmsDomainOwnerReadGateway(tx);
      const seen = new Set<string>();
      for (const link of links) {
        const key = `${link.targetType}:${link.targetId}:${link.relationType}`;
        if (seen.has(key)) throw new Error('CMS_DOMAIN_LINK_DUPLICATE');
        seen.add(key);
        await owner.assertPublished(link.targetType, link.targetId);
      }

      const changed = await tx.cmsContentNode.updateMany({
        where: { id: contentId, version: expectedVersion },
        data: { version: { increment: 1 }, lastModifiedBy: actorId },
      });
      if (changed.count !== 1) throw new Error('CMS_VERSION_CONFLICT');
      await tx.cmsContentDomainLink.deleteMany({ where: { contentId } });
      if (links.length) {
        await tx.cmsContentDomainLink.createMany({
          data: links.map((link, index) => ({
            id: randomUUID(),
            contentId,
            targetType: link.targetType,
            targetId: link.targetId,
            relationType: link.relationType,
            sortOrder: link.sortOrder ?? index,
            metadata: json(link.metadata),
            createdBy: actorId,
          })),
        });
      }
      const after = links.map((entry, index) => ({
        targetType: entry.targetType,
        targetId: entry.targetId,
        relationType: entry.relationType,
        sortOrder: entry.sortOrder ?? index,
      }));
      await this.appendMutation(tx, content, null, 'DOMAIN_LINKS_REPLACED', actorId, {
        fromVersion: expectedVersion,
        toVersion: expectedVersion + 1,
        previous: before.map((entry: any) => ({
          targetType: entry.targetType,
          targetId: entry.targetId,
          relationType: entry.relationType,
          sortOrder: entry.sortOrder,
        })),
        next: after,
      });
      const rows = await tx.cmsContentDomainLink.findMany({
        where: { contentId },
        orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
      });
      return rows.map((row: any) => this.domainLink(row));
    });
  }

  public async listDomainLinks(contentId: string): Promise<CmsContentDomainLinkDto[]> {
    const rows = await this.db.cmsContentDomainLink.findMany({
      where: { contentId },
      orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }],
    });
    return rows.map((row: any) => this.domainLink(row));
  }

  public async listPublishedDomainTargetPage(targetType:string,targetId:string,locale:string,cursor?:string,requestedLimit=12){
    await new PrismaCmsDomainOwnerReadGateway(this.db).assertPublished(targetType as CmsDomainTargetType,targetId);
    const limit=boundedCursorLimit(requestedLimit,12,50),after=decodeStableCursor(cursor);
    const where=Prisma.sql`p."siteIdentifier"='manaratak' AND p.locale=${locale} AND p.status=${CmsContentStatus.PUBLISHED} AND EXISTS(SELECT 1 FROM "CmsContentDomainLink" l WHERE l."contentId"=p."contentId" AND l."targetType"=${targetType} AND l."targetId"=${targetId})`;
    const [rows,counts]=await Promise.all([
      this.db.$queryRaw(Prisma.sql`SELECT p.id,p."contentId" FROM "CmsPublishedContent" p WHERE ${where} ${after?Prisma.sql`AND p.id>${after}`:Prisma.empty} ORDER BY p.id LIMIT ${limit+1}`) as Promise<Array<{id:string;contentId:string}>>,
      this.db.$queryRaw(Prisma.sql`SELECT count(*) AS total FROM "CmsPublishedContent" p WHERE ${where}`) as Promise<Array<{total:bigint}>>,
    ]);
    const selected=rows.slice(0,limit),ids=selected.map(row=>row.id),records=await this.db.cmsPublishedContent.findMany({where:{id:{in:ids},status:CmsContentStatus.PUBLISHED,locale,siteIdentifier:'manaratak'}});
    const byId=new Map<string,any>(records.map((row:any)=>[row.id,row])),locales=await this.availableLocales(selected.map(row=>row.contentId)),total=Number(counts[0]?.total??0);
    if(!Number.isSafeInteger(total))throw new Error('CMS_PUBLIC_TOTAL_INVALID');
    return {data:ids.flatMap(id=>{const row=byId.get(id);return row?[this.publicContent(row,locales.get(row.contentId)??[])]:[]}),total,hasMore:rows.length>limit,nextCursor:rows.length>limit?encodeStableCursor(selected.at(-1)!.id):null};
  }

  public async listPublishedByDomainTarget(
    targetType: string,
    targetId: string,
    locale = 'ar',
    siteIdentifier = 'manaratak',
    limit = 6,
  ): Promise<PublicCmsContentDto[]> {
    // Public related-content queries must not reveal an owner relationship
    // after P7/P9/P10/P12/P13 revoked or archived the referenced entity.
    try {
      await new PrismaCmsDomainOwnerReadGateway(this.db).assertPublished(
        targetType as CmsDomainTargetType,
        targetId,
      );
    } catch (cause) {
      if (cause instanceof Error && cause.message === 'CMS_DOMAIN_OWNER_TARGET_NOT_PUBLIC')
        return [];
      throw cause;
    }
    // Select unique owner content IDs *after* filtering for the actual published
    // site/locale. A prefilter followed by take(200) drops relevant content when
    // link rows are duplicated across relation types or exceed that window.
    const boundedLimit = Math.max(1, Math.min(24, limit));
    const links = (await this.db.$queryRaw(Prisma.sql`
      SELECT p."contentId"
      FROM "CmsPublishedContent" AS p
      JOIN (
        SELECT "contentId", MIN("sortOrder") AS "position", MIN("createdAt") AS "firstCreated"
        FROM "CmsContentDomainLink"
        WHERE "targetType" = ${targetType} AND "targetId" = ${targetId}
        GROUP BY "contentId"
      ) AS l ON l."contentId" = p."contentId"
      WHERE p."siteIdentifier" = ${siteIdentifier}
        AND p."locale" = ${locale}
        AND p."status" = ${CmsContentStatus.PUBLISHED}
      ORDER BY l."position" ASC, l."firstCreated" ASC, p."id" ASC
      LIMIT ${boundedLimit}
    `)) as Array<{ contentId: string }>;
    if (!links.length) return [];
    const contentIds = links.map((entry) => entry.contentId);
    const rows = await this.db.cmsPublishedContent.findMany({
      where: {
        contentId: { in: contentIds },
        siteIdentifier,
        locale,
        status: CmsContentStatus.PUBLISHED,
      },
    });
    const byId = new Map(rows.map((row: any) => [row.contentId, row]));
    const ordered = contentIds.map((id: string) => byId.get(id)).filter(Boolean);
    const locales = await this.availableLocales(contentIds);
    return ordered.map((row: any) => this.publicContent(row, locales.get(row.contentId) ?? []));
  }

  public async changeLocalizedSlug(data: CmsSlugChangeDto): Promise<CmsLocalizedContentDto> {
    return this.serializable(async (tx: any) => {
      const content = await this.requireContent(tx, data.contentId);
      const localized = await tx.cmsLocalizedContent.findUnique({
        where: { contentId_locale: { contentId: data.contentId, locale: data.locale } },
      });
      if (!localized) throw new Error('CMS_LOCALIZATION_NOT_FOUND');
      this.assertVersion(localized.version, data.expectedVersion);
      if (localized.localizedSlug === data.newSlug) return this.localized(localized);
      const sourcePath = CmsPublishingPolicy.canonicalPath(
        data.locale,
        content.contentType,
        localized.localizedSlug,
      );
      const destinationPath = CmsPublishingPolicy.canonicalPath(
        data.locale,
        content.contentType,
        data.newSlug,
      );
      CmsPublishingPolicy.assertRedirect(sourcePath, destinationPath);
      const [collision, sourceRedirect] = await Promise.all([
        tx.cmsPublishedContent.findUnique({
          where: {
            siteIdentifier_locale_slug: {
              siteIdentifier: content.siteIdentifier,
              locale: data.locale,
              slug: data.newSlug,
            },
          },
        }),
        tx.cmsRedirect.findUnique({
          where: {
            siteIdentifier_locale_sourcePath: {
              siteIdentifier: content.siteIdentifier,
              locale: data.locale,
              sourcePath,
            },
          },
        }),
      ]);
      if (collision && collision.contentId !== content.id) throw new Error('CMS_SLUG_CONFLICT');
      if (sourceRedirect && sourceRedirect.contentId !== content.id)
        throw new Error('CMS_REDIRECT_OWNER_CONFLICT');
      await this.assertRedirectGraphSafe(
        tx,
        content.siteIdentifier,
        data.locale,
        sourcePath,
        destinationPath,
      );
      await this.captureRevision(tx, localized, data.actorId, 'BEFORE_SLUG_CHANGE');
      await tx.cmsScheduledJob.updateMany({
        where: { localizedContentId: localized.id, status: { in: ['PENDING', 'PROCESSING'] } },
        data: { status: 'CANCELLED', completedAt: new Date() },
      });
      const row = await tx.cmsLocalizedContent.update({
        where: { id: localized.id },
        data: {
          localizedSlug: data.newSlug,
          state: CmsContentStatus.DRAFT,
          lastModifiedBy: data.actorId,
          scheduledAt: null,
          version: { increment: 1 },
        },
      });
      await this.syncRootLifecycle(tx, content.id);
      await tx.cmsRedirect.upsert({
        where: {
          siteIdentifier_locale_sourcePath: {
            siteIdentifier: content.siteIdentifier,
            locale: data.locale,
            sourcePath,
          },
        },
        create: {
          id: randomUUID(),
          siteIdentifier: content.siteIdentifier,
          locale: data.locale,
          sourcePath,
          destinationPath,
          statusCode: 301,
          reason: data.reason,
          contentId: content.id,
          createdBy: data.actorId,
          active: false,
          updatedBy: data.actorId,
        },
        update: {
          destinationPath,
          statusCode: 301,
          reason: data.reason,
          active: false,
          updatedBy: data.actorId,
          version: { increment: 1 },
        },
      });
      await this.appendMutation(tx, content, localized.id, 'SLUG_CHANGED', data.actorId, {
        locale: data.locale,
        sourcePath,
        destinationPath,
        reason: data.reason,
      });
      return this.localized(row);
    });
  }

  public async searchRedirects(filters: {
    siteIdentifier: string;
    locale?: string;
    q?: string;
    active?: boolean;
    page: number;
    pageSize: number;
  }): Promise<PaginatedCmsResult<CmsRedirectDto>> {
    const page = Math.max(1, Math.min(1000, filters.page));
    const pageSize = Math.max(1, Math.min(100, filters.pageSize));
    const q = filters.q?.trim();
    const where: any = {
      siteIdentifier: filters.siteIdentifier,
      ...(filters.locale ? { locale: filters.locale } : {}),
      ...(filters.active === undefined ? {} : { active: filters.active }),
      ...(q
        ? {
            OR: [
              { sourcePath: { contains: q, mode: 'insensitive' } },
              { destinationPath: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {}),
    };
    const [data, total] = await Promise.all([
      this.db.cmsRedirect.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.cmsRedirect.count({ where }),
    ]);
    return { data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  public async resolveActiveRedirect(
    siteIdentifier: string,
    locale: string,
    sourcePath: string,
  ): Promise<CmsRedirectDto | null> {
    const redirect = await this.db.cmsRedirect.findUnique({
      where: { siteIdentifier_locale_sourcePath: { siteIdentifier, locale, sourcePath } },
    });
    if (redirect?.active !== true) return null;
    if (redirect.contentId) {
      const owner = await this.db.cmsPublishedContent.findFirst({
        where: {
          contentId: redirect.contentId,
          siteIdentifier,
          locale,
          status: CmsContentStatus.PUBLISHED,
        },
        select: { id: true },
      });
      if (!owner) return null;
    }
    return redirect;
  }

  public async listRedirects(siteIdentifier?: string, locale?: string): Promise<CmsRedirectDto[]> {
    return this.db.cmsRedirect.findMany({
      where: { ...(siteIdentifier ? { siteIdentifier } : {}), ...(locale ? { locale } : {}) },
      orderBy: { updatedAt: 'desc' },
    });
  }

  public async createRedirect(
    data: Omit<CmsRedirectDto, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<CmsRedirectDto> {
    return this.serializable(async (tx: any) => {
      CmsPublishingPolicy.assertRedirect(data.sourcePath, data.destinationPath);
      await this.assertRedirectGraphSafe(
        tx,
        data.siteIdentifier,
        data.locale,
        data.sourcePath,
        data.destinationPath,
      );
      const row = await tx.cmsRedirect.create({
        data: { id: randomUUID(), ...data, updatedBy: data.createdBy },
      });
      await this.appendStandaloneMutation(
        tx,
        row.id,
        'CmsRedirect',
        'REDIRECT_CREATED',
        data.createdBy,
        {
          siteIdentifier: data.siteIdentifier,
          locale: data.locale,
          sourcePath: data.sourcePath,
          destinationPath: data.destinationPath,
        },
      );
      return row;
    });
  }

  public async updateRedirect(
    id: string,
    data: {
      expectedVersion: number;
      destinationPath?: string;
      statusCode?: 301 | 302 | 308;
      active?: boolean;
      reason: string;
    },
    actorId: string,
  ): Promise<CmsRedirectDto> {
    return this.serializable(async (tx: any) => {
      const existing = await tx.cmsRedirect.findUnique({ where: { id } });
      if (!existing) throw new Error('CMS_REDIRECT_NOT_FOUND');
      this.assertVersion(existing.version, data.expectedVersion);
      if (existing.contentId) throw new Error('CMS_REDIRECT_OWNER_CONTROLLED');
      const destinationPath = data.destinationPath ?? existing.destinationPath;
      CmsPublishingPolicy.assertRedirect(existing.sourcePath, destinationPath);
      await this.assertRedirectGraphSafe(
        tx,
        existing.siteIdentifier,
        existing.locale,
        existing.sourcePath,
        destinationPath,
      );
      const changed = await tx.cmsRedirect.updateMany({
        where: { id, version: data.expectedVersion },
        data: {
          destinationPath,
          statusCode: data.statusCode ?? existing.statusCode,
          active: data.active ?? existing.active,
          reason: data.reason,
          updatedBy: actorId,
          version: { increment: 1 },
        },
      });
      if (changed.count !== 1) throw new Error('CMS_VERSION_CONFLICT');
      const row = await tx.cmsRedirect.findUnique({ where: { id } });
      await this.appendStandaloneMutation(tx, id, 'CmsRedirect', 'REDIRECT_UPDATED', actorId, {
        siteIdentifier: existing.siteIdentifier,
        locale: existing.locale,
        sourcePath: existing.sourcePath,
        from: {
          destinationPath: existing.destinationPath,
          statusCode: existing.statusCode,
          active: existing.active,
        },
        to: {
          destinationPath: row.destinationPath,
          statusCode: row.statusCode,
          active: row.active,
        },
        reason: data.reason,
      });
      return row;
    });
  }

  public async listNavigation(
    siteIdentifier: string,
    locale: string,
  ): Promise<CmsNavigationMenuDto[]> {
    const rows = await this.db.cmsNavigationMenu.findMany({
      where: { siteIdentifier, locale },
      include: { nodes: { orderBy: { sortOrder: 'asc' } } },
      orderBy: { locationKey: 'asc' },
    });
    return rows.map((row: any) => this.navigation(row));
  }

  public async listPublishedNavigation(
    siteIdentifier: string,
    locale: string,
  ): Promise<CmsNavigationMenuDto[]> {
    const [snapshots, legacy] = await Promise.all([
      this.db.cmsSitePublishedSnapshot.findMany({
        where: { kind: 'NAVIGATION', siteIdentifier, locale },
      }),
      this.db.cmsNavigationMenu.findMany({
        where: { siteIdentifier, locale, status: CmsContentStatus.PUBLISHED },
        include: { nodes: { orderBy: { sortOrder: 'asc' } } },
      }),
    ]);
    const alreadySnapshotted = new Set(snapshots.map((row: any) => row.sourceId));
    const menus: CmsNavigationMenuDto[] = [
      ...snapshots.map((row: any) => ({ ...row.payload }) as CmsNavigationMenuDto),
      ...legacy
        .filter((row: any) => !alreadySnapshotted.has(row.id))
        .map((row: any) => this.navigation(row)),
    ];
    // Re-resolve published owner references, never the currently edited menu.
    // An owner archive or slug change must not leave a stale navigation href.
    for (const menu of menus) {
      const nodes: CmsNavigationMenuDto['nodes'] = [];
      for (const node of menu.nodes) {
        const reference = node.metadata?.cmsTargetReference ?? node.targetValue;
        if (typeof reference !== 'string') continue;
        try {
          const targetValue = await this.navigationTarget(
            this.db,
            menu.siteIdentifier,
            menu.locale,
            node.targetType,
            reference,
          );
          const { cmsTargetReference: _privateReference, ...metadata } = node.metadata ?? {};
          nodes.push({ ...node, targetValue, metadata });
        } catch (cause) {
          if (
            !(cause instanceof Error) ||
            ![
              'CMS_NAVIGATION_TARGET_NOT_PUBLISHED',
              'CMS_DOMAIN_OWNER_TARGET_NOT_PUBLIC',
              'CMS_NAVIGATION_DOMAIN_REFERENCE_INVALID',
              'CMS_NAVIGATION_DOMAIN_ROUTE_UNSUPPORTED',
            ].includes(cause.message)
          )
            throw cause;
        }
      }
      // Children whose parent disappeared are also unavailable.
      let visible = nodes;
      for (let depth = 0; depth < nodes.length; depth++) {
        const ids = new Set(visible.map((node) => node.id));
        const next = visible.filter((node) => !node.parentNodeId || ids.has(node.parentNodeId));
        if (next.length === visible.length) break;
        visible = next;
      }
      menu.nodes = visible;
    }
    return menus.sort((a, b) => a.locationKey.localeCompare(b.locationKey));
  }

  private async navigationTarget(
    db: any,
    site: string,
    locale: string,
    type: string,
    reference: string,
  ): Promise<string> {
    CmsPublishingPolicy.assertSafeNavigationTarget(type, reference);
    if (type === 'CMS_CONTENT') {
      const published = await db.cmsPublishedContent.findFirst({
        where: {
          siteIdentifier: site,
          locale,
          status: CmsContentStatus.PUBLISHED,
          OR: [{ contentId: reference }, { publicId: reference }],
        },
        select: { contentType: true, slug: true },
      });
      if (!published) throw new Error('CMS_NAVIGATION_TARGET_NOT_PUBLISHED');
      return CmsPublishingPolicy.canonicalPath(locale, published.contentType, published.slug);
    }
    if (type === 'DOMAIN_REFERENCE') {
      const match =
        /^([A-Z_]+):([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.exec(
          reference,
        );
      if (!match || !Object.values(CmsDomainTargetType).includes(match[1] as CmsDomainTargetType)) {
        throw new Error('CMS_NAVIGATION_DOMAIN_REFERENCE_INVALID');
      }
      return new PrismaCmsDomainOwnerReadGateway(db).resolvePublicPath(
        match[1] as CmsDomainTargetType,
        match[2],
        locale,
      );
    }
    return reference;
  }

  public async saveNavigation(
    data: Omit<
      CmsNavigationMenuDto,
      | 'id'
      | 'version'
      | 'status'
      | 'publishedContentHash'
      | 'publishedBy'
      | 'publishedAt'
      | 'createdAt'
      | 'updatedAt'
    > & { id?: string; expectedVersion?: number },
  ): Promise<CmsNavigationMenuDto> {
    return this.serializable(async (tx: any) => {
      const existing = data.id
        ? await tx.cmsNavigationMenu.findUnique({
            where: { id: data.id },
            include: { nodes: { orderBy: { sortOrder: 'asc' } } },
          })
        : await tx.cmsNavigationMenu.findUnique({
            where: {
              siteIdentifier_locale_locationKey: {
                siteIdentifier: data.siteIdentifier,
                locale: data.locale,
                locationKey: data.locationKey,
              },
            },
            include: { nodes: { orderBy: { sortOrder: 'asc' } } },
          });
      if (existing) {
        if (
          existing.siteIdentifier !== data.siteIdentifier ||
          existing.locale !== data.locale ||
          existing.locationKey !== data.locationKey
        )
          throw new Error('CMS_SCOPE_CONFLICT');
        this.assertVersion(existing.version, data.expectedVersion);
        if (existing.status === CmsContentStatus.PUBLISHED) {
          await tx.cmsSitePublishedSnapshot.upsert({
            where: { kind_sourceId: { kind: 'NAVIGATION', sourceId: existing.id } },
            create: {
              id: randomUUID(),
              kind: 'NAVIGATION',
              sourceId: existing.id,
              siteIdentifier: existing.siteIdentifier,
              locale: existing.locale,
              payload: json(this.navigation(existing)),
              publishedAt: existing.publishedAt ?? new Date(),
            },
            update: {},
          });
        }
      }
      CmsPublishingPolicy.assertAcyclicNavigation(data.nodes);
      const menu = existing
        ? await tx.cmsNavigationMenu.update({
            where: { id: existing.id },
            data: {
              status: CmsContentStatus.DRAFT,
              updatedBy: data.updatedBy,
              publishedContentHash: null,
              publishedBy: null,
              publishedAt: null,
              version: { increment: 1 },
            },
          })
        : await tx.cmsNavigationMenu.create({
            data: {
              id: randomUUID(),
              siteIdentifier: data.siteIdentifier,
              locale: data.locale,
              locationKey: data.locationKey,
              status: CmsContentStatus.DRAFT,
              updatedBy: data.updatedBy,
            },
          });
      await tx.cmsNavigationNode.deleteMany({ where: { menuId: menu.id } });
      if (data.nodes.length) {
        await tx.cmsNavigationNode.createMany({
          data: data.nodes.map((node, index) => ({
            id: node.id ?? randomUUID(),
            menuId: menu.id,
            parentNodeId: node.parentNodeId,
            displayText: node.displayText,
            targetType: node.targetType,
            targetValue: node.targetValue,
            sortOrder: node.sortOrder ?? index,
            openInNewWindow: node.openInNewWindow,
            metadata: json(node.metadata),
          })),
        });
      }
      await this.appendStandaloneMutation(
        tx,
        menu.id,
        'CmsNavigationMenu',
        'NAVIGATION_UPDATED',
        data.updatedBy,
        {
          siteIdentifier: data.siteIdentifier,
          locale: data.locale,
          locationKey: data.locationKey,
          version: menu.version,
        },
      );
      const row = await tx.cmsNavigationMenu.findUnique({
        where: { id: menu.id },
        include: { nodes: { orderBy: { sortOrder: 'asc' } } },
      });
      return this.navigation(row);
    });
  }

  public async publishNavigation(
    id: string,
    expectedVersion: number,
    actorId: string,
  ): Promise<CmsNavigationMenuDto> {
    return this.serializable(async (tx: any) => {
      const existing = await tx.cmsNavigationMenu.findUnique({
        where: { id },
        include: { nodes: { orderBy: { sortOrder: 'asc' } } },
      });
      if (!existing) throw new Error('CMS_NAVIGATION_NOT_FOUND');
      this.assertVersion(existing.version, expectedVersion);
      if (existing.status !== CmsContentStatus.DRAFT)
        throw new Error('CMS_NAVIGATION_DRAFT_REQUIRED');
      CmsPublishingPolicy.assertMakerChecker(existing.updatedBy, actorId);
      CmsPublishingPolicy.assertAcyclicNavigation(existing.nodes);
      const resolvedTargets: string[] = [];
      const owner = new PrismaCmsDomainOwnerReadGateway(tx);
      for (const node of existing.nodes) {
        CmsPublishingPolicy.assertSafeNavigationTarget(node.targetType, node.targetValue);
        let publicPath = node.targetValue;
        if (node.targetType === 'CMS_CONTENT') {
          const published = await tx.cmsPublishedContent.findFirst({
            where: {
              siteIdentifier: existing.siteIdentifier,
              locale: existing.locale,
              status: CmsContentStatus.PUBLISHED,
              OR: [{ contentId: node.targetValue }, { publicId: node.targetValue }],
            },
            select: { contentId: true, contentType: true, slug: true },
          });
          if (!published) throw new Error('CMS_NAVIGATION_TARGET_NOT_PUBLISHED');
          publicPath = CmsPublishingPolicy.canonicalPath(
            existing.locale,
            published.contentType,
            published.slug,
          );
        }
        if (node.targetType === 'DOMAIN_REFERENCE') {
          // Never publish a guessed owner UUID as an href. The explicit
          // TYPE:UUID token is resolved against the canonical domain owner.
          const match =
            /^([A-Z_]+):([0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12})$/i.exec(
              node.targetValue,
            );
          if (
            !match ||
            !Object.values(CmsDomainTargetType).includes(match[1] as CmsDomainTargetType)
          ) {
            throw new Error('CMS_NAVIGATION_DOMAIN_REFERENCE_INVALID');
          }
          publicPath = await owner.resolvePublicPath(
            match[1] as CmsDomainTargetType,
            match[2],
            existing.locale,
          );
        }
        resolvedTargets.push(publicPath);
      }
      const contentHash = this.navigationContentHash(existing);
      const now = new Date();
      const row = await tx.cmsNavigationMenu.update({
        where: { id },
        data: {
          status: CmsContentStatus.PUBLISHED,
          publishedContentHash: contentHash,
          publishedBy: actorId,
          publishedAt: now,
          version: { increment: 1 },
        },
        include: { nodes: { orderBy: { sortOrder: 'asc' } } },
      });
      const publicNavigation = this.navigation(row);
      publicNavigation.nodes = publicNavigation.nodes.map((node, index) => ({
        ...node,
        targetValue: resolvedTargets[index] ?? node.targetValue,
        metadata: { ...node.metadata, cmsTargetReference: node.targetValue },
      }));
      await tx.cmsSitePublishedSnapshot.upsert({
        where: { kind_sourceId: { kind: 'NAVIGATION', sourceId: row.id } },
        create: {
          id: randomUUID(),
          kind: 'NAVIGATION',
          sourceId: row.id,
          siteIdentifier: row.siteIdentifier,
          locale: row.locale,
          payload: json(publicNavigation),
          publishedAt: now,
        },
        update: { payload: json(publicNavigation), publishedAt: now },
      });
      await this.appendStandaloneMutation(
        tx,
        row.id,
        'CmsNavigationMenu',
        'NAVIGATION_PUBLISHED',
        actorId,
        {
          siteIdentifier: row.siteIdentifier,
          locale: row.locale,
          locationKey: row.locationKey,
          reviewedVersion: existing.version,
          contentHash,
        },
      );
      return this.navigation(row);
    });
  }

  public async listBlockSchemas(): Promise<CmsBlockSchemaDto[]> {
    return (
      await this.db.cmsBlockSchema.findMany({ orderBy: [{ key: 'asc' }, { version: 'desc' }] })
    ).map((row: any) => this.blockSchema(row));
  }

  public async createBlockSchema(
    data: Omit<CmsBlockSchemaDto, 'id' | 'createdAt'>,
  ): Promise<CmsBlockSchemaDto> {
    CmsPublishingPolicy.assertBlockSchemaDefinition(
      data.fieldSchema,
      data.assetFields,
      data.localizedFields,
    );
    return this.serializable(async (tx: any) => {
      const previous = await tx.cmsBlockSchema.findFirst({
        where: { key: data.key },
        orderBy: { version: 'desc' },
      });
      if (data.version !== (previous?.version ?? 0) + 1)
        throw new Error('CMS_BLOCK_SCHEMA_VERSION_SEQUENCE');
      const row = await tx.cmsBlockSchema.create({
        data: {
          key: data.key,
          version: data.version,
          nameAr: data.nameAr,
          nameEn: data.nameEn,
          fieldSchema: json(data.fieldSchema),
          localizedFields: json(data.localizedFields),
          assetFields: json(data.assetFields),
          createdBy: data.createdBy,
          status: 'DRAFT',
          approvedBy: null,
          approvedAt: null,
        },
      });
      await this.appendStandaloneMutation(
        tx,
        row.id,
        'CmsBlockSchema',
        'BLOCK_SCHEMA_CREATED',
        data.createdBy,
        {
          key: data.key,
          version: data.version,
          status: 'DRAFT',
        },
      );
      return this.blockSchema(row);
    });
  }

  public async approveBlockSchema(id: string, actorId: string): Promise<CmsBlockSchemaDto> {
    return this.serializable(async (tx: any) => {
      const existing = await tx.cmsBlockSchema.findUnique({ where: { id } });
      if (!existing) throw new Error('CMS_BLOCK_SCHEMA_NOT_FOUND');
      if (existing.status !== 'DRAFT') throw new Error('CMS_BLOCK_SCHEMA_NOT_DRAFT');
      CmsPublishingPolicy.assertMakerChecker(existing.createdBy, actorId);
      CmsPublishingPolicy.assertBlockSchemaDefinition(
        existing.fieldSchema,
        existing.assetFields,
        existing.localizedFields,
      );
      const latest = await tx.cmsBlockSchema.findFirst({
        where: { key: existing.key },
        orderBy: { version: 'desc' },
      });
      if (latest?.version !== existing.version) throw new Error('CMS_BLOCK_SCHEMA_SUPERSEDED');
      const changed = await tx.cmsBlockSchema.updateMany({
        where: { id, status: 'DRAFT' },
        data: { status: 'ACTIVE', approvedBy: actorId, approvedAt: new Date() },
      });
      if (changed.count !== 1) throw new Error('CMS_VERSION_CONFLICT');
      const row = await tx.cmsBlockSchema.findUnique({ where: { id } });
      await this.appendStandaloneMutation(
        tx,
        row.id,
        'CmsBlockSchema',
        'BLOCK_SCHEMA_APPROVED',
        actorId,
        {
          key: row.key,
          version: row.version,
          createdBy: row.createdBy,
        },
      );
      return this.blockSchema(row);
    });
  }

  public async listBlocks(siteIdentifier: string, locale: string): Promise<CmsContentBlockDto[]> {
    return (
      await this.db.cmsContentBlock.findMany({
        where: { siteIdentifier, locale },
        orderBy: { updatedAt: 'desc' },
      })
    ).map((row: any) => this.block(row));
  }

  public async listPublishedBlocks(
    siteIdentifier: string,
    locale: string,
  ): Promise<PublicCmsBlockDto[]> {
    const snapshots = await this.db.cmsSitePublishedSnapshot.findMany({
      where: { kind: 'BLOCK', siteIdentifier, locale },
      orderBy: [{ publishedAt: 'desc' }, { sourceId: 'asc' }],
      take: 100,
    });
    return snapshots.map((row: any) => row.payload as PublicCmsBlockDto);
  }

  public async archiveBlock(
    id: string,
    expectedVersion: number,
    actorId: string,
  ): Promise<CmsContentBlockDto> {
    return this.serializable(async (tx: any) => {
      const current = await tx.cmsContentBlock.findUnique({ where: { id } });
      if (!current) throw new Error('CMS_BLOCK_NOT_FOUND');
      this.assertVersion(current.version, expectedVersion);
      const result = await tx.cmsContentBlock.updateMany({
        where: { id, version: expectedVersion },
        data: { status: CmsContentStatus.ARCHIVED, version: { increment: 1 }, updatedBy: actorId },
      });
      if (result.count !== 1) throw new Error('CMS_VERSION_CONFLICT');
      await tx.cmsSitePublishedSnapshot.deleteMany({ where: { kind: 'BLOCK', sourceId: id } });
      await this.appendStandaloneMutation(tx, id, 'CmsContentBlock', 'BLOCK_ARCHIVED', actorId, {
        siteIdentifier: current.siteIdentifier,
        locale: current.locale,
        reviewedVersion: expectedVersion,
      });
      return this.block(await tx.cmsContentBlock.findUnique({ where: { id } }));
    });
  }

  public async publishBlock(
    id: string,
    expectedVersion: number,
    actorId: string,
  ): Promise<CmsContentBlockDto> {
    return this.serializable(async (tx: any) => {
      const existing = await tx.cmsContentBlock.findUnique({ where: { id } });
      if (!existing) throw new Error('CMS_BLOCK_NOT_FOUND');
      this.assertVersion(existing.version, expectedVersion);
      if (existing.status !== CmsContentStatus.DRAFT) throw new Error('CMS_BLOCK_DRAFT_REQUIRED');
      CmsPublishingPolicy.assertMakerChecker(existing.updatedBy, actorId);
      const schema = await tx.cmsBlockSchema.findUnique({ where: { id: existing.schemaId } });
      if (!schema || schema.status !== 'ACTIVE') throw new Error('CMS_BLOCK_SCHEMA_NOT_ACTIVE');
      CmsPublishingPolicy.assertBlockPayload(
        existing.payload,
        schema.fieldSchema,
        schema.assetFields,
      );
      await this.verifyAssetIds(
        CmsPublishingPolicy.extractBlockAssetHandles(existing.payload, schema.assetFields),
      );
      const changed = await tx.cmsContentBlock.updateMany({
        where: { id, version: expectedVersion, status: CmsContentStatus.DRAFT },
        data: { status: CmsContentStatus.PUBLISHED, version: { increment: 1 } },
      });
      if (changed.count !== 1) throw new Error('CMS_VERSION_CONFLICT');
      const row = await tx.cmsContentBlock.findUnique({ where: { id } });
      const publishedAt = new Date();
      const payload: PublicCmsBlockDto = {
        publicId: row.publicId,
        siteIdentifier: row.siteIdentifier,
        locale: row.locale,
        name: row.name,
        schemaKey: schema.key,
        schemaVersion: schema.version,
        payload: row.payload,
        publishedAt,
      };
      await tx.cmsSitePublishedSnapshot.upsert({
        where: { kind_sourceId: { kind: 'BLOCK', sourceId: row.id } },
        create: {
          id: randomUUID(),
          kind: 'BLOCK',
          sourceId: row.id,
          siteIdentifier: row.siteIdentifier,
          locale: row.locale,
          payload: json(payload),
          publishedAt,
        },
        update: { payload: json(payload), publishedAt },
      });
      await this.appendStandaloneMutation(
        tx,
        row.id,
        'CmsContentBlock',
        'BLOCK_PUBLISHED',
        actorId,
        {
          siteIdentifier: row.siteIdentifier,
          locale: row.locale,
          version: row.version,
          schemaVersion: schema.version,
        },
      );
      return this.block(row);
    });
  }

  public async saveBlock(
    data: Omit<CmsContentBlockDto, 'id' | 'publicId' | 'version' | 'createdAt' | 'updatedAt'> & {
      id?: string;
      expectedVersion?: number;
    },
  ): Promise<CmsContentBlockDto> {
    return this.serializable(async (tx: any) => {
      const schema = await tx.cmsBlockSchema.findUnique({ where: { id: data.schemaId } });
      if (!schema || schema.status !== 'ACTIVE') throw new Error('CMS_BLOCK_SCHEMA_NOT_ACTIVE');
      CmsPublishingPolicy.assertBlockPayload(data.payload, schema.fieldSchema, schema.assetFields);
      await this.verifyAssetIds(
        CmsPublishingPolicy.extractBlockAssetHandles(data.payload, schema.assetFields),
      );
      const existing = data.id
        ? await tx.cmsContentBlock.findUnique({ where: { id: data.id } })
        : null;
      if (data.id && !existing) throw new Error('CMS_BLOCK_NOT_FOUND');
      if (existing) {
        if (existing.siteIdentifier !== data.siteIdentifier || existing.locale !== data.locale)
          throw new Error('CMS_SCOPE_CONFLICT');
        this.assertVersion(existing.version, data.expectedVersion);
        if (existing.schemaId !== data.schemaId) throw new Error('CMS_BLOCK_SCHEMA_IMMUTABLE');
      }
      const row = existing
        ? await tx.cmsContentBlock.update({
            where: { id: existing.id },
            data: {
              name: data.name,
              payload: json(data.payload),
              status: CmsContentStatus.DRAFT,
              updatedBy: data.updatedBy,
              version: { increment: 1 },
            },
          })
        : await tx.cmsContentBlock.create({
            data: {
              id: randomUUID(),
              publicId: `cms-block-${randomUUID()}`,
              siteIdentifier: data.siteIdentifier,
              locale: data.locale,
              schemaId: data.schemaId,
              name: data.name,
              payload: json(data.payload),
              status: CmsContentStatus.DRAFT,
              updatedBy: data.updatedBy,
            },
          });
      await this.appendStandaloneMutation(
        tx,
        row.id,
        'CmsContentBlock',
        'BLOCK_SAVED',
        data.updatedBy,
        { schemaId: data.schemaId, version: row.version },
      );
      return this.block(row);
    });
  }

  public async listAnnouncements(
    siteIdentifier: string,
    locale: string,
    publicOnly = false,
  ): Promise<CmsAnnouncementDto[]> {
    const now = new Date();
    if (!publicOnly) {
      const [rows, snapshots] = await Promise.all([
        this.db.cmsAnnouncement.findMany({
          where: { siteIdentifier, locale },
          orderBy: [{ urgency: 'desc' }, { startsAt: 'desc' }],
        }),
        this.db.cmsSitePublishedSnapshot.findMany({
          where: { kind: 'ANNOUNCEMENT', siteIdentifier, locale },
          select: { sourceId: true },
        }),
      ]);
      const live = new Set(snapshots.map((row: { sourceId: string }) => row.sourceId));
      return rows.map((row: CmsAnnouncementDto) => ({
        ...row,
        hasPublicSnapshot: live.has(row.id) || row.status === CmsContentStatus.PUBLISHED,
      }));
    }
    const [snapshots, legacy] = await Promise.all([
      this.db.cmsSitePublishedSnapshot.findMany({
        where: { kind: 'ANNOUNCEMENT', siteIdentifier, locale },
      }),
      this.db.cmsAnnouncement.findMany({
        where: { siteIdentifier, locale, status: CmsContentStatus.PUBLISHED },
      }),
    ]);
    const sourceIds = new Set(snapshots.map((row: any) => row.sourceId));
    const published = [
      ...snapshots.map((row: any) => row.payload as CmsAnnouncementDto),
      ...legacy.filter((row: any) => !sourceIds.has(row.id)),
    ];
    return published
      .filter(
        (notice: CmsAnnouncementDto) =>
          (!notice.audience || notice.audience === 'PUBLIC') &&
          new Date(notice.startsAt).getTime() <= now.getTime() &&
          (!notice.expiresAt || new Date(notice.expiresAt).getTime() > now.getTime()),
      )
      .sort(
        (a: CmsAnnouncementDto, b: CmsAnnouncementDto) =>
          b.urgency.localeCompare(a.urgency) ||
          new Date(b.startsAt).getTime() - new Date(a.startsAt).getTime(),
      );
  }

  public async saveAnnouncement(
    data: Omit<
      CmsAnnouncementDto,
      | 'id'
      | 'publicId'
      | 'version'
      | 'status'
      | 'approvedBy'
      | 'publishedContentHash'
      | 'publishedAt'
      | 'archivedAt'
      | 'createdAt'
      | 'updatedAt'
    > & { id?: string; expectedVersion?: number },
  ): Promise<CmsAnnouncementDto> {
    return this.serializable(async (tx: any) => {
      const existing = data.id
        ? await tx.cmsAnnouncement.findUnique({ where: { id: data.id } })
        : null;
      if (data.id && !existing) throw new Error('CMS_ANNOUNCEMENT_NOT_FOUND');
      if (existing) {
        if (existing.siteIdentifier !== data.siteIdentifier || existing.locale !== data.locale) {
          throw new Error('CMS_SCOPE_CONFLICT');
        }
        this.assertVersion(existing.version, data.expectedVersion);
        if (existing.status === CmsContentStatus.PUBLISHED) {
          await tx.cmsSitePublishedSnapshot.upsert({
            where: { kind_sourceId: { kind: 'ANNOUNCEMENT', sourceId: existing.id } },
            create: {
              id: randomUUID(),
              kind: 'ANNOUNCEMENT',
              sourceId: existing.id,
              siteIdentifier: existing.siteIdentifier,
              locale: existing.locale,
              payload: json(existing),
              publishedAt: existing.publishedAt ?? new Date(),
            },
            update: {},
          });
        }
      }
      if (data.audience && data.audience !== 'PUBLIC')
        throw new Error('CMS_ANNOUNCEMENT_AUDIENCE_UNSAFE');
      if (data.expiresAt && data.expiresAt <= data.startsAt)
        throw new Error('CMS_ANNOUNCEMENT_WINDOW_INVALID');
      const values = {
        siteIdentifier: data.siteIdentifier,
        locale: data.locale,
        title: data.title,
        body: data.body,
        urgency: data.urgency,
        audience: data.audience,
        startsAt: data.startsAt,
        expiresAt: data.expiresAt,
      };
      const row = existing
        ? await tx.cmsAnnouncement.update({
            where: { id: existing.id },
            data: {
              ...values,
              status: CmsContentStatus.DRAFT,
              updatedBy: data.updatedBy ?? data.createdBy,
              approvedBy: null,
              publishedContentHash: null,
              publishedAt: null,
              archivedAt: null,
              version: { increment: 1 },
            },
          })
        : await tx.cmsAnnouncement.create({
            data: {
              id: randomUUID(),
              publicId: `cms-ann-${randomUUID()}`,
              ...values,
              status: CmsContentStatus.DRAFT,
              createdBy: data.createdBy,
              updatedBy: data.updatedBy ?? data.createdBy,
            },
          });
      await this.appendStandaloneMutation(
        tx,
        row.id,
        'CmsAnnouncement',
        'ANNOUNCEMENT_SAVED',
        data.updatedBy ?? data.createdBy,
        {
          siteIdentifier: data.siteIdentifier,
          locale: data.locale,
          version: row.version,
        },
      );
      return row;
    });
  }

  public async publishAnnouncement(
    id: string,
    expectedVersion: number,
    actorId: string,
  ): Promise<CmsAnnouncementDto> {
    return this.serializable(async (tx: any) => {
      const existing = await tx.cmsAnnouncement.findUnique({ where: { id } });
      if (!existing) throw new Error('CMS_ANNOUNCEMENT_NOT_FOUND');
      this.assertVersion(existing.version, expectedVersion);
      if (existing.status !== CmsContentStatus.DRAFT)
        throw new Error('CMS_ANNOUNCEMENT_DRAFT_REQUIRED');
      CmsPublishingPolicy.assertMakerChecker(existing.updatedBy ?? existing.createdBy, actorId);
      if (existing.audience && existing.audience !== 'PUBLIC')
        throw new Error('CMS_ANNOUNCEMENT_AUDIENCE_UNSAFE');
      if (existing.expiresAt && existing.expiresAt <= new Date())
        throw new Error('CMS_ANNOUNCEMENT_EXPIRED');
      if (existing.expiresAt && existing.expiresAt <= existing.startsAt)
        throw new Error('CMS_ANNOUNCEMENT_WINDOW_INVALID');
      const contentHash = this.announcementContentHash(existing);
      const row = await tx.cmsAnnouncement.update({
        where: { id },
        data: {
          status: CmsContentStatus.PUBLISHED,
          approvedBy: actorId,
          publishedContentHash: contentHash,
          publishedAt: new Date(),
          archivedAt: null,
          version: { increment: 1 },
        },
      });
      await tx.cmsSitePublishedSnapshot.upsert({
        where: { kind_sourceId: { kind: 'ANNOUNCEMENT', sourceId: row.id } },
        create: {
          id: randomUUID(),
          kind: 'ANNOUNCEMENT',
          sourceId: row.id,
          siteIdentifier: row.siteIdentifier,
          locale: row.locale,
          payload: json(row),
          publishedAt: row.publishedAt,
        },
        update: { payload: json(row), publishedAt: row.publishedAt },
      });
      await this.appendStandaloneMutation(
        tx,
        row.id,
        'CmsAnnouncement',
        'ANNOUNCEMENT_PUBLISHED',
        actorId,
        {
          reviewedVersion: existing.version,
          contentHash,
          siteIdentifier: row.siteIdentifier,
          locale: row.locale,
        },
      );
      return row;
    });
  }

  public async archiveAnnouncement(
    id: string,
    expectedVersion: number,
    actorId: string,
    reason: string,
  ): Promise<CmsAnnouncementDto> {
    if (!reason || reason.trim().length < 6 || reason.trim().length > 1000)
      throw new Error('CMS_ARCHIVE_REASON_REQUIRED');
    return this.serializable(async (tx: any) => {
      const existing = await tx.cmsAnnouncement.findUnique({ where: { id } });
      if (!existing) throw new Error('CMS_ANNOUNCEMENT_NOT_FOUND');
      this.assertVersion(existing.version, expectedVersion);
      const live = await tx.cmsSitePublishedSnapshot.findUnique({
        where: { kind_sourceId: { kind: 'ANNOUNCEMENT', sourceId: id } },
      });
      if (existing.status !== CmsContentStatus.PUBLISHED && !live)
        throw new Error('CMS_ANNOUNCEMENT_PUBLISHED_REQUIRED');
      const row = await tx.cmsAnnouncement.update({
        where: { id },
        data: {
          status: CmsContentStatus.ARCHIVED,
          archivedAt: new Date(),
          version: { increment: 1 },
        },
      });
      await tx.cmsSitePublishedSnapshot.deleteMany({
        where: { kind: 'ANNOUNCEMENT', sourceId: row.id },
      });
      await this.appendStandaloneMutation(
        tx,
        row.id,
        'CmsAnnouncement',
        'ANNOUNCEMENT_ARCHIVED',
        actorId,
        {
          reason: reason.trim(),
          siteIdentifier: row.siteIdentifier,
          locale: row.locale,
        },
      );
      return row;
    });
  }

  public async listFailedSchedules(
    siteIdentifier: string,
    locale?: string,
    limit = 50,
  ): Promise<
    Array<{
      id: string;
      localizedContentId: string;
      contentId: string;
      locale: string;
      attemptCount: number;
      failureCode: string | null;
      scheduledAt: Date;
    }>
  > {
    const safeLimit = Math.max(1, Math.min(100, limit));
    return this.db.$queryRaw(Prisma.sql`
      SELECT j."id", j."localizedContentId", l."contentId", l."locale",
             j."attemptCount", j."failureCode", j."scheduledAt"
      FROM "CmsScheduledJob" AS j
      JOIN "CmsLocalizedContent" AS l ON l."id" = j."localizedContentId"
      WHERE j."status" = 'FAILED' AND l."siteIdentifier" = ${siteIdentifier}
        ${locale ? Prisma.sql`AND l."locale" = ${locale}` : Prisma.empty}
      ORDER BY j."updatedAt" DESC, j."id" DESC
      LIMIT ${safeLimit}
    `);
  }

  public async retryFailedSchedule(
    jobId: string,
    expectedAttemptCount: number,
    actorId: string,
    reason: string,
  ): Promise<{ id: string; status: string; attemptCount: number }> {
    if (!actorId || !reason.trim() || reason.length > 2000)
      throw new Error('CMS_REPAIR_CONTEXT_REQUIRED');
    if (!Number.isInteger(expectedAttemptCount) || expectedAttemptCount < 1)
      throw new Error('CMS_REPAIR_ATTEMPT_REQUIRED');
    return this.serializable(async (tx: any) => {
      const job = await tx.cmsScheduledJob.findUnique({ where: { id: jobId } });
      if (!job) throw new Error('CMS_SCHEDULE_JOB_NOT_FOUND');
      if (job.status !== 'FAILED' || job.attemptCount !== expectedAttemptCount)
        throw new Error('CMS_VERSION_CONFLICT');
      if (job.jobType !== 'PUBLISH') throw new Error('CMS_REPAIR_UNSUPPORTED_JOB');
      const localized = await tx.cmsLocalizedContent.findUnique({
        where: { id: job.localizedContentId },
      });
      if (
        !localized ||
        localized.state !== CmsContentStatus.SCHEDULED ||
        !localized.scheduledAt ||
        localized.scheduledAt.getTime() > Date.now()
      )
        throw new Error('CMS_REPAIR_STALE_SCHEDULE');
      const content = await this.requireContent(tx, localized.contentId);
      const approved = await tx.cmsWorkflowReview.findFirst({
        where: { localizedContentId: localized.id, status: 'APPROVED' },
        orderBy: { reviewedAt: 'desc' },
      });
      if (
        !approved ||
        !approved.reviewSnapshotHash ||
        approved.reviewSnapshotHash !== (await this.editorialFingerprint(tx, content, localized))
      ) {
        throw new Error('CMS_APPROVAL_STALE');
      }
      const written = await tx.cmsScheduledJob.updateMany({
        where: { id: jobId, status: 'FAILED', attemptCount: expectedAttemptCount },
        data: {
          status: 'PENDING',
          scheduledAt: new Date(),
          failureCode: null,
          claimedBy: null,
          claimedAt: null,
          leaseExpiresAt: null,
          completedAt: null,
        },
      });
      if (written.count !== 1) throw new Error('CMS_VERSION_CONFLICT');
      await this.appendMutation(tx, content, localized.id, 'SCHEDULE_REPAIR_REQUESTED', actorId, {
        jobId,
        reason: reason.trim(),
        previousFailureCode: job.failureCode,
        attemptCount: expectedAttemptCount,
        locale: localized.locale,
      });
      return { id: jobId, status: 'PENDING', attemptCount: expectedAttemptCount };
    });
  }

  public async processDueSchedules(
    actorId: string,
    now: Date,
    limit = 50,
    executionContext?: CmsExecutionContext,
  ): Promise<CmsScheduleResultDto> {
    const boundedLimit = Math.min(100, Math.max(1, limit));
    const leaseOwner = `cms-scheduler:${randomUUID()}`;
    const leaseExpiresAt = new Date(now.getTime() + 60_000);
    const jobs = await this.db.$transaction(
      async (tx: any) => {
        await tx.cmsScheduledJob.updateMany({
          where: { status: 'PROCESSING', leaseExpiresAt: { lte: now }, completedAt: null },
          data: { status: 'PENDING', claimedBy: null, claimedAt: null, leaseExpiresAt: null },
        });
        const candidates = (await tx.$queryRaw(Prisma.sql`
        SELECT "id"
        FROM "CmsScheduledJob"
        WHERE "status" = 'PENDING' AND "scheduledAt" <= ${now}
        ORDER BY "scheduledAt" ASC
        FOR UPDATE SKIP LOCKED
        LIMIT ${boundedLimit}
      `)) as Array<{ id: string }>;
        const ids = candidates.map((entry) => entry.id);
        if (!ids.length) return [];
        await tx.cmsScheduledJob.updateMany({
          where: { id: { in: ids }, status: 'PENDING' },
          data: {
            status: 'PROCESSING',
            claimedBy: leaseOwner,
            claimedAt: now,
            leaseExpiresAt,
            failureCode: null,
            attemptCount: { increment: 1 },
          },
        });
        return tx.cmsScheduledJob.findMany({
          where: { id: { in: ids }, status: 'PROCESSING', claimedBy: leaseOwner },
          orderBy: { scheduledAt: 'asc' },
        });
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    );

    const result: CmsScheduleResultDto = {
      processed: 0,
      published: 0,
      archived: 0,
      failed: 0,
      affectedSites: [],
    };
    const affectedSites = new Set<string>();
    for (const job of jobs) {
      result.processed += 1;
      const targetState =
        job.jobType === 'PUBLISH' ? CmsContentStatus.PUBLISHED : CmsContentStatus.ARCHIVED;
      try {
        const localized = await this.db.cmsLocalizedContent.findUnique({
          where: { id: job.localizedContentId },
        });
        if (!localized) throw new Error('CMS_LOCALIZATION_NOT_FOUND');
        const content = await this.db.cmsContentNode.findUnique({
          where: { id: localized.contentId },
          select: { siteIdentifier: true },
        });
        if (content) affectedSites.add(content.siteIdentifier);
        if (job.jobType === 'PUBLISH' && localized.state === targetState) {
          await this.serializable(async (tx) => {
            const current = await tx.cmsLocalizedContent.findUnique({
              where: { id: localized.id },
            });
            if (
              current?.state !== CmsContentStatus.PUBLISHED ||
              current.version !== localized.version
            )
              throw new Error('CMS_VERSION_CONFLICT');
            const cancelled = await tx.cmsScheduledJob.updateMany({
              where: {
                id: job.id,
                localizedContentId: localized.id,
                idempotencyKey: job.idempotencyKey,
                status: 'PROCESSING',
                claimedBy: leaseOwner,
                leaseExpiresAt: { gt: new Date() },
              },
              data: {
                status: 'CANCELLED',
                completedAt: new Date(),
                claimedBy: null,
                claimedAt: null,
                leaseExpiresAt: null,
                failureCode: 'CMS_SCHEDULE_SUPERSEDED_BY_PUBLICATION',
              },
            });
            if (cancelled.count !== 1) throw new Error('CMS_SCHEDULE_LEASE_LOST');
            const owner = await this.requireContent(tx, current.contentId);
            await this.appendMutation(tx, owner, current.id, 'SCHEDULE_SUPERSEDED', actorId, {
              jobId: job.id,
              reason: 'CURRENT_OWNER_PUBLICATION',
              version: current.version,
              locale: current.locale,
              executionContext,
            });
          });
          continue;
        }
        if (localized.state !== targetState) {
          if (job.jobType === 'PUBLISH') {
            await this.publish({
              contentId: localized.contentId,
              locale: localized.locale,
              actorId,
              expectedVersion: localized.version,
              scheduledJobId: job.id,
              scheduleLeaseOwner: leaseOwner,
              executionContext,
            });
          } else {
            await this.archive({
              contentId: localized.contentId,
              locale: localized.locale,
              actorId,
              expectedVersion: localized.version,
            });
          }
        }
        // PUBLISH completes inside the publication transaction. ARCHIVE
        // is a separate job category and still uses explicit completion.
        if (job.jobType !== 'PUBLISH') {
          const completed = await this.completeScheduledJob(job.id, leaseOwner);
          if (!completed) throw new Error('CMS_SCHEDULE_LEASE_LOST');
        }
        if (job.jobType === 'PUBLISH') result.published += 1;
        else result.archived += 1;
      } catch (error) {
        const current = await this.db.cmsLocalizedContent.findUnique({
          where: { id: job.localizedContentId },
        });
        if (current?.state === targetState) {
          // A visible published state is insufficient reconciliation evidence:
          // another actor may have published the article, or our lease was
          // stolen. Count as success only for this job's committed completion.
          if (job.jobType === 'PUBLISH') {
            const completed = await this.db.cmsScheduledJob.findUnique({
              where: { id: job.id },
              select: { status: true },
            });
            if (completed?.status === 'COMPLETED') {
              result.published += 1;
              continue;
            }
          } else if (await this.completeScheduledJob(job.id, leaseOwner)) {
            result.archived += 1;
            continue;
          }
        }
        result.failed += 1;
        const failureCode =
          error instanceof Error ? error.message.slice(0, 120) : 'CMS_SCHEDULE_FAILED';
        const transient =
          /(?:P2034|P2028|TIMEOUT|LEASE_LOST|VERSION_CONFLICT|ASSET_TRUST_EVIDENCE_REQUIRED)/.test(
            failureCode,
          );
        const retry = transient && job.attemptCount < 5;
        await this.db.cmsScheduledJob.updateMany({
          where: { id: job.id, status: 'PROCESSING', claimedBy: leaseOwner },
          data: {
            status: retry ? 'PENDING' : 'FAILED',
            scheduledAt: retry
              ? new Date(Date.now() + Math.min(300_000, 5_000 * 2 ** job.attemptCount))
              : job.scheduledAt,
            failureCode,
            claimedBy: null,
            claimedAt: null,
            leaseExpiresAt: null,
          },
        });
      }
    }
    result.affectedSites = [...affectedSites];
    return result;
  }

  private async completeScheduledJob(jobId: string, leaseOwner: string): Promise<boolean> {
    const completed = await this.db.cmsScheduledJob.updateMany({
      where: { id: jobId, status: 'PROCESSING', claimedBy: leaseOwner },
      data: {
        status: 'COMPLETED',
        completedAt: new Date(),
        claimedBy: null,
        claimedAt: null,
        leaseExpiresAt: null,
        failureCode: null,
      },
    });
    return completed.count === 1;
  }

  private async transition(
    command: CmsWorkflowCommandDto,
    next: CmsContentStatus,
    action: string,
    extra: Record<string, unknown> = {},
  ): Promise<CmsLocalizedContentDto> {
    return this.serializable(async (tx: any) => {
      const { content, localized } = await this.loadWorkflow(tx, command);
      CmsPublishingPolicy.assertTransition(localized.state, next);
      if (next === CmsContentStatus.IN_REVIEW) {
        const readiness = await this.readinessFromRows(content, localized);
        if (!readiness.ready) throw new Error(`CMS_NOT_READY:${readiness.missing.join(',')}`);
        await tx.cmsWorkflowReview.create({
          data: {
            id: randomUUID(),
            localizedContentId: localized.id,
            requestedBy: command.actorId,
            reviewSnapshotHash: await this.editorialFingerprint(tx, content, localized),
            comments: command.comments,
          },
        });
      }
      if (next === CmsContentStatus.SCHEDULED) {
        const approved = await tx.cmsWorkflowReview.findFirst({
          where: { localizedContentId: localized.id, status: 'APPROVED' },
          orderBy: { reviewedAt: 'desc' },
        });
        if (
          !approved ||
          !approved.reviewSnapshotHash ||
          approved.reviewSnapshotHash !== (await this.editorialFingerprint(tx, content, localized))
        )
          throw new Error('CMS_APPROVAL_STALE');
        await tx.cmsScheduledJob.upsert({
          where: { idempotencyKey: `publish:${localized.id}:${localized.version + 1}` },
          create: {
            id: randomUUID(),
            localizedContentId: localized.id,
            jobType: 'PUBLISH',
            scheduledAt: command.scheduledAt,
            idempotencyKey: `publish:${localized.id}:${localized.version + 1}`,
          },
          update: {
            scheduledAt: command.scheduledAt,
            status: 'PENDING',
            failureCode: null,
            completedAt: null,
            claimedBy: null,
            claimedAt: null,
            leaseExpiresAt: null,
          },
        });
      }
      const row = await tx.cmsLocalizedContent.update({
        where: { id: localized.id },
        data: { state: next, ...extra, version: { increment: 1 } },
      });
      await this.syncRootLifecycle(tx, content.id);
      await this.appendMutation(tx, content, localized.id, action, command.actorId, {
        locale: command.locale,
        ...extra,
      });
      return this.localized(row);
    });
  }

  private async loadWorkflow(
    tx: any,
    command: CmsWorkflowCommandDto,
    includeRelations = false,
  ): Promise<{ content: any; localized: any }> {
    const content = await this.requireContent(tx, command.contentId);
    const localized = await tx.cmsLocalizedContent.findUnique({
      where: { contentId_locale: { contentId: command.contentId, locale: command.locale } },
      ...(includeRelations
        ? { include: { tags: { include: { tag: true } }, attachments: true } }
        : {}),
    });
    if (!localized) throw new Error('CMS_LOCALIZATION_NOT_FOUND');
    this.assertVersion(localized.version, command.expectedVersion);
    return { content, localized };
  }

  private async readinessFromRows(
    content: any,
    localized: any,
  ): Promise<CmsPublishingReadinessDto> {
    const base = CmsPublishingPolicy.readiness(this.content(content), this.localized(localized));
    const warnings = [...base.warnings];
    const tagCount = Array.isArray(localized.tags) ? localized.tags.length : undefined;
    if (tagCount === 0) warnings.push('tags');
    return { ...base, warnings };
  }

  private async resolveCategory(
    tx: any,
    categoryId?: string | null,
    categorySlug?: string | null,
  ): Promise<any | null> {
    if (!categoryId && !categorySlug) return null;
    const category = categoryId
      ? await tx.cmsCategory.findUnique({ where: { id: categoryId } })
      : await tx.cmsCategory.findUnique({ where: { slug: categorySlug } });
    if (!category) throw new Error('CMS_CATEGORY_NOT_FOUND');
    if (category.status !== 'ACTIVE') throw new Error('CMS_CATEGORY_INACTIVE');
    return category;
  }

  private async requireContent(tx: any, id: string): Promise<any> {
    const content = await tx.cmsContentNode.findUnique({ where: { id } });
    if (!content) throw new Error('CMS_CONTENT_NOT_FOUND');
    return content;
  }

  private assertVersion(current: number, expected?: number): void {
    if (!Number.isInteger(expected) || (expected ?? 0) < 1) throw new Error('CMS_VERSION_REQUIRED');
    if (current !== expected) throw new Error('CMS_VERSION_CONFLICT');
  }

  private async verifyPublishedAssets(content: any, localized: any): Promise<void> {
    const ids = [
      content.featuredAssetId,
      (content.seoMetadata as { openGraphAssetId?: string } | null)?.openGraphAssetId,
      localized.featuredAssetId,
      (localized.seoMetadata as { openGraphAssetId?: string } | null)?.openGraphAssetId,
      ...(localized.attachments ?? []).map((row: any) => row.assetId),
    ].filter((id): id is string => typeof id === 'string' && id.length > 0);
    await this.verifyAssetIds(ids);
  }

  private async verifyAssetIds(assetIds: string[]): Promise<void> {
    for (const assetId of new Set(assetIds)) {
      CmsPublishingPolicy.assertAssetHandle(assetId);
      if (!this.assetRecords) throw new Error('CMS_PUBLIC_MEDIA_ASSET_REFERENCE_POLICY_REQUIRED');
      const record = await this.assetRecords.findById(new AssetId(assetId));
      if (!record) throw new Error('CMS_PUBLIC_MEDIA_ASSET_NOT_FOUND');
      if (record.classification !== AssetSecurityClassification.PUBLIC) {
        throw new Error('CMS_PUBLIC_MEDIA_ASSET_CLASSIFICATION_NOT_ALLOWED');
      }
      try {
        record.assertCanDeliver();
        assertAssetPublicRights(record.metadata.extraMetadata?.rights);
      } catch {
        throw new Error('CMS_PUBLIC_MEDIA_ASSET_TRUST_EVIDENCE_REQUIRED');
      }
    }
  }

  private async editorialFingerprint(tx: any, content: any, localized: any): Promise<string> {
    const full = await tx.cmsLocalizedContent.findUnique({
      where: { id: localized.id },
      include: { tags: true, attachments: true },
    });
    if (!full) throw new Error('CMS_LOCALIZATION_NOT_FOUND');
    const links = await tx.cmsContentDomainLink.findMany({
      where: { contentId: content.id },
      orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
    });
    return this.editorialFingerprintFromRows(content, full, links);
  }

  private editorialFingerprintFromRows(content: any, full: any, links: any[]): string {
    return this.contentHash({
      root: {
        publicId: content.publicId,
        slug: content.slug,
        siteIdentifier: content.siteIdentifier,
        primaryLocale: content.primaryLocale,
        contentType: content.contentType,
        title: content.title,
        summary: content.summary,
        categoryId: content.categoryId,
        categorySlug: content.categorySlug,
        ownerId: content.ownerId,
        featuredAssetId: content.featuredAssetId,
        seoMetadata: content.seoMetadata,
        editorialMetadata: content.editorialMetadata,
        metadata: content.metadata,
      },
      locale: {
        locale: full.locale,
        localizedSlug: full.localizedSlug,
        title: full.title,
        summary: full.summary,
        body: full.body,
        readingTimeMinutes: full.readingTimeMinutes,
        featuredAssetId: full.featuredAssetId,
        seoMetadata: full.seoMetadata,
        metadata: full.metadata,
      },
      tags: full.tags.map((tag: any) => tag.tagId).sort(),
      attachments: full.attachments
        .map((a: any) => ({
          assetId: a.assetId,
          role: a.role,
          sortOrder: a.sortOrder,
          caption: a.caption,
        }))
        .sort((a: any, b: any) => a.sortOrder - b.sortOrder || a.assetId.localeCompare(b.assetId)),
      domainLinks: [...links]
        .sort(
          (a, b) =>
            (a.sortOrder ?? 0) - (b.sortOrder ?? 0) || String(a.id).localeCompare(String(b.id)),
        )
        .map((link: any) => ({
          targetType: link.targetType,
          targetId: link.targetId,
          relationType: link.relationType,
          sortOrder: link.sortOrder,
          metadata: link.metadata,
        })),
    });
  }

  private rootReviewFingerprint(root: any, domainLinks: any[]): string {
    return this.contentHash({
      slug: root.slug,
      siteIdentifier: root.siteIdentifier,
      primaryLocale: root.primaryLocale,
      contentType: root.contentType,
      title: root.title,
      summary: root.summary,
      ownerId: root.ownerId,
      categoryId: root.categoryId,
      categorySlug: root.categorySlug,
      featuredAssetId: root.featuredAssetId,
      seoMetadata: root.seoMetadata,
      editorialMetadata: root.editorialMetadata,
      metadata: root.metadata,
      domainLinks: domainLinks.map((link) => ({
        targetType: link.targetType,
        targetId: link.targetId,
        relationType: link.relationType,
        sortOrder: link.sortOrder,
        metadata: link.metadata,
      })),
    });
  }

  private async captureRevision(
    tx: any,
    localized: any,
    actorId: string,
    reason: string,
  ): Promise<void> {
    const [root, tags, attachments, domainLinks] = await Promise.all([
      this.requireContent(tx, localized.contentId),
      tx.cmsContentTag.findMany({
        where: { localizedContentId: localized.id },
        select: { tagId: true },
      }),
      tx.cmsContentAttachment.findMany({
        where: { localizedContentId: localized.id },
        orderBy: { sortOrder: 'asc' },
      }),
      tx.cmsContentDomainLink.findMany({
        where: { contentId: localized.contentId },
        orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }],
      }),
    ]);
    await tx.cmsContentRevision.upsert({
      where: {
        localizedContentId_versionNumber: {
          localizedContentId: localized.id,
          versionNumber: localized.version,
        },
      },
      create: {
        id: randomUUID(),
        localizedContentId: localized.id,
        versionNumber: localized.version,
        reason,
        capturedBy: actorId,
        payload: json({
          localizedSlug: localized.localizedSlug,
          title: localized.title,
          summary: localized.summary,
          body: localized.body,
          readingTimeMinutes: localized.readingTimeMinutes,
          featuredAssetId: localized.featuredAssetId,
          seoMetadata: localized.seoMetadata,
          metadata: localized.metadata,
          rootFingerprint: this.rootReviewFingerprint(root, domainLinks),
          tagIds: tags.map((entry: any) => entry.tagId).sort(),
          attachments: attachments.map((entry: any) => ({
            assetId: entry.assetId,
            role: entry.role,
            sortOrder: entry.sortOrder,
            caption: entry.caption,
          })),
        }),
      },
      update: {},
    });
  }

  private async syncRootLifecycle(
    tx: any,
    contentId: string,
    extra: Record<string, unknown> = {},
  ): Promise<void> {
    const localized = await tx.cmsLocalizedContent.findMany({
      where: { contentId },
      select: { state: true, publishedAt: true, scheduledAt: true },
    });
    const states: CmsContentStatus[] = localized.map(
      (entry: any) => entry.state as CmsContentStatus,
    );
    const anyPublished = states.includes(CmsContentStatus.PUBLISHED);
    const allArchived =
      states.length > 0 && states.every((state) => state === CmsContentStatus.ARCHIVED);
    const aggregateStatus = CmsPublishingPolicy.aggregateRootStatus(states);
    const publishedAtValues: Date[] = localized
      .map((entry: any) => entry.publishedAt as Date | null)
      .filter((value: Date | null): value is Date => value instanceof Date);
    const scheduledAtValues: Date[] = localized
      .filter(
        (entry: any) =>
          entry.state === CmsContentStatus.SCHEDULED && entry.scheduledAt instanceof Date,
      )
      .map((entry: any) => entry.scheduledAt as Date);
    await tx.cmsContentNode.update({
      where: { id: contentId },
      data: {
        ...extra,
        status: aggregateStatus,
        publishedAt:
          anyPublished && publishedAtValues.length
            ? new Date(Math.max(...publishedAtValues.map((value) => value.getTime())))
            : null,
        scheduledAt: scheduledAtValues.length
          ? new Date(Math.min(...scheduledAtValues.map((value) => value.getTime())))
          : null,
        archivedAt: allArchived ? new Date() : null,
        version: { increment: 1 },
      },
    });
  }

  private async assertRedirectGraphSafe(
    tx: any,
    siteIdentifier: string,
    locale: string,
    sourcePath: string,
    destinationPath: string,
  ): Promise<void> {
    const visited = new Set<string>([sourcePath]);
    let cursor = destinationPath;
    for (let depth = 0; depth < 256; depth += 1) {
      if (visited.has(cursor)) throw new Error('CMS_REDIRECT_LOOP');
      visited.add(cursor);
      const next = await tx.cmsRedirect.findUnique({
        where: { siteIdentifier_locale_sourcePath: { siteIdentifier, locale, sourcePath: cursor } },
      });
      if (!next || !next.active || next.sourcePath === sourcePath) return;
      cursor = next.destinationPath;
    }
    throw new Error('CMS_REDIRECT_GRAPH_TOO_DEEP');
  }

  private navigationContentHash(menu: any): string {
    return this.contentHash({
      siteIdentifier: menu.siteIdentifier,
      locale: menu.locale,
      locationKey: menu.locationKey,
      nodes: (menu.nodes ?? []).map((node: any) => ({
        id: node.id,
        parentNodeId: node.parentNodeId ?? null,
        displayText: node.displayText,
        targetType: node.targetType,
        targetValue: node.targetValue,
        sortOrder: node.sortOrder,
        openInNewWindow: node.openInNewWindow,
        metadata: node.metadata ?? null,
      })),
    });
  }

  private announcementContentHash(announcement: any): string {
    return this.contentHash({
      siteIdentifier: announcement.siteIdentifier,
      locale: announcement.locale,
      title: announcement.title,
      body: announcement.body,
      urgency: announcement.urgency,
      audience: announcement.audience ?? null,
      startsAt:
        announcement.startsAt instanceof Date
          ? announcement.startsAt.toISOString()
          : announcement.startsAt,
      expiresAt:
        announcement.expiresAt instanceof Date
          ? announcement.expiresAt.toISOString()
          : (announcement.expiresAt ?? null),
    });
  }

  private contentHash(value: unknown): string {
    return createHash('sha256').update(this.stableStringify(value)).digest('hex');
  }

  private stableStringify(value: unknown): string {
    if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? 'null';
    if (Array.isArray(value))
      return `[${value.map((entry) => this.stableStringify(entry)).join(',')}]`;
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${this.stableStringify(record[key])}`)
      .join(',')}}`;
  }

  private seo(
    value: unknown,
    title: string,
    summary: string | null,
    locale: string,
    contentType: string,
    slug: string,
  ): CmsSeoMetadata & { canonicalUrl: string } {
    const input = (value ?? {}) as Partial<CmsSeoMetadata>;
    return {
      title: input.title ?? title,
      description: input.description ?? summary ?? title,
      canonicalUrl: CmsPublishingPolicy.canonicalPath(locale, contentType, slug),
      keywords: input.keywords ?? [],
      noIndex: input.noIndex ?? false,
      noFollow: input.noFollow ?? false,
      openGraphTitle: input.openGraphTitle ?? input.title ?? title,
      openGraphDescription: input.openGraphDescription ?? input.description ?? summary ?? title,
      openGraphAssetId: input.openGraphAssetId ?? null,
    };
  }

  private async appendMutation(
    tx: any,
    content: any,
    localizedContentId: string | null,
    action: string,
    actorId: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    await tx.cmsEditorialLedger.create({
      data: {
        id: randomUUID(),
        contentId: content.id,
        localizedContentId,
        action,
        actorId,
        payload: json(payload),
      },
    });
    await this.appendStandaloneMutation(tx, content.id, 'CmsContent', action, actorId, {
      publicId: content.publicId,
      localizedContentId,
      ...payload,
    });
  }

  private async appendStandaloneMutation(
    tx: any,
    targetId: string,
    targetType: string,
    action: string,
    actorId: string,
    payload: Record<string, unknown>,
  ): Promise<void> {
    const auditId = randomUUID();
    await tx.auditRecord.create({
      data: {
        id: auditId,
        reference: `cms-audit-${auditId}`,
        action,
        category: 'CMS',
        severity: action.includes('PUBLISHED') || action.includes('ARCHIVED') ? 'HIGH' : 'INFO',
        actorId,
        actorType: actorId.startsWith('system:') ? 'SYSTEM' : 'USER',
        targetId,
        targetType,
        source: 'Phase16',
        timestamp: new Date(),
        contextMetadata: json(payload),
      },
    });
    await tx.transactionalOutboxRecord.create({
      data: {
        id: randomUUID(),
        eventType: this.eventType(action),
        domain: 'CMS',
        aggregateType: targetType,
        aggregateId: targetId,
        payload: json({ targetId, action, ...payload }),
        metadata: json({ sourcePhase: 'Phase16', schemaVersion: '1.0' }),
      },
    });
  }

  private eventType(action: string): string {
    const names: Record<string, string> = {
      CONTENT_CREATED: 'CmsContentCreated',
      CONTENT_UPDATED: 'CmsContentUpdated',
      LOCALIZATION_SAVED: 'CmsLocalizationSaved',
      REVIEW_REQUESTED: 'CmsReviewRequested',
      REVIEW_APPROVED: 'CmsReviewApproved',
      REVIEW_REJECTED: 'CmsReviewRejected',
      CONTENT_SCHEDULED: 'CmsContentScheduled',
      SCHEDULE_CANCELLED: 'CmsScheduleCancelled',
      CONTENT_PUBLISHED: 'CmsContentPublished',
      CONTENT_ARCHIVED: 'CmsContentArchived',
      REVISION_RESTORED: 'CmsRevisionRestored',
      CATEGORY_CREATED: 'CmsCategoryCreated',
      TAG_UPSERTED: 'CmsTagUpserted',
      SLUG_CHANGED: 'CmsSlugChanged',
      REDIRECT_CREATED: 'CmsRedirectCreated',
      NAVIGATION_UPDATED: 'CmsNavigationUpdated',
      NAVIGATION_PUBLISHED: 'CmsNavigationPublished',
      BLOCK_SCHEMA_CREATED: 'CmsBlockSchemaCreated',
      BLOCK_SAVED: 'CmsContentBlockSaved',
      ANNOUNCEMENT_SAVED: 'CmsAnnouncementSaved',
      ANNOUNCEMENT_PUBLISHED: 'CmsAnnouncementPublished',
    };
    return names[action] ?? `Cms${action}`;
  }

  private async availableLocales(
    contentIds: string[],
  ): Promise<Map<string, Array<{ locale: string; slug: string }>>> {
    if (!contentIds.length) return new Map();
    const rows = await this.db.cmsPublishedContent.findMany({
      where: { contentId: { in: [...new Set(contentIds)] }, status: CmsContentStatus.PUBLISHED },
      select: { contentId: true, locale: true, slug: true, seoMetadata: true },
    });
    const result = new Map<string, Array<{ locale: string; slug: string }>>();
    for (const row of rows) {
      // Do not advertise a noindex locale as an alternate search result.
      // A published noindex draft may still be directly readable, but should
      // not appear in canonical discovery/hreflang.
      if (
        row.seoMetadata &&
        typeof row.seoMetadata === 'object' &&
        !Array.isArray(row.seoMetadata) &&
        row.seoMetadata.noIndex === true
      )
        continue;
      const entries = result.get(row.contentId) ?? [];
      entries.push({ locale: row.locale, slug: row.slug });
      result.set(row.contentId, entries);
    }
    return result;
  }

  private domainLink(row: any): CmsContentDomainLinkDto {
    return {
      id: row.id,
      contentId: row.contentId,
      targetType: row.targetType,
      targetId: row.targetId,
      relationType: row.relationType,
      sortOrder: row.sortOrder ?? 0,
      metadata: row.metadata ?? null,
      createdBy: row.createdBy,
      createdAt: row.createdAt,
    };
  }

  private content(row: any): CmsContentDto {
    return {
      ...row,
      status: row.status as CmsContentStatus,
      seoMetadata: row.seoMetadata as CmsSeoMetadata | null,
      editorialMetadata: row.editorialMetadata as Record<string, unknown> | null,
      metadata: row.metadata as Record<string, unknown> | null,
    };
  }

  private localized(row: any): CmsLocalizedContentDto {
    return {
      ...row,
      state: row.state as CmsContentStatus,
      seoMetadata: row.seoMetadata as CmsSeoMetadata | null,
      metadata: row.metadata as Record<string, unknown> | null,
      attachmentAssetIds: Array.isArray(row.attachments)
        ? row.attachments.map((entry: any) => entry.assetId)
        : [],
      tagIds: Array.isArray(row.tags) ? row.tags.map((entry: any) => entry.tagId) : [],
      actorId: row.lastModifiedBy,
    };
  }

  private category(row: any): CmsCategoryDto {
    const { _count, ...category } = row;
    return { ...category, contentCount: _count?.contents ?? 0 };
  }

  private tag(row: any): CmsTagDto {
    const { _count, ...tag } = row;
    return { ...tag, contentCount: _count?.contents ?? 0 };
  }

  private revision(row: any): CmsContentRevisionDto {
    return { ...row, payload: row.payload as Record<string, unknown> };
  }

  private navigation(row: any): CmsNavigationMenuDto {
    return {
      ...row,
      status: row.status as CmsContentStatus,
      nodes: row.nodes.map((node: any) => ({
        ...node,
        metadata: node.metadata as Record<string, unknown> | null,
      })),
    };
  }

  private blockSchema(row: any): CmsBlockSchemaDto {
    return {
      ...row,
      fieldSchema: row.fieldSchema as Record<string, unknown>,
      localizedFields: Array.isArray(row.localizedFields) ? row.localizedFields : [],
      assetFields: Array.isArray(row.assetFields) ? row.assetFields : [],
    };
  }

  private block(row: any): CmsContentBlockDto {
    return {
      ...row,
      status: row.status as CmsContentStatus,
      payload: row.payload as Record<string, unknown>,
    };
  }

  private publicContent(
    row: any,
    availableLocales: Array<{ locale: string; slug: string }>,
  ): PublicCmsContentDto {
    const seo = row.seoMetadata as CmsSeoMetadata;
    const tags = (Array.isArray(row.tags) ? row.tags : []).map((entry: any) => ({
      normalizedValue: entry.normalizedValue,
      label: row.locale.startsWith('ar') ? entry.labelAr : entry.labelEn,
    }));
    return {
      publicId: row.publicId,
      contentId: row.contentId,
      siteIdentifier: row.siteIdentifier,
      locale: row.locale,
      slug: row.slug,
      canonicalUrl: row.canonicalUrl,
      contentType: row.contentType,
      title: row.title,
      summary: row.summary,
      body: row.body,
      categorySlug: row.categorySlug,
      featuredAssetId: row.featuredAssetId,
      attachmentAssetIds: Array.isArray(row.attachmentAssetIds) ? row.attachmentAssetIds : [],
      tags,
      publishedAt: row.publishedAt,
      versionNumber: row.versionNumber,
      seoMetadata: seo,
      availableLocales,
      localizedPayload: {
        id: row.id,
        contentId: row.contentId,
        locale: row.locale,
        localizedSlug: row.slug,
        state: CmsContentStatus.PUBLISHED,
        version: row.versionNumber,
        title: row.title,
        summary: row.summary,
        body: row.body,
        readingTimeMinutes: Math.max(1, Math.ceil(row.body.split(/\s+/).length / 220)),
        featuredAssetId: row.featuredAssetId,
        seoMetadata: seo,
        metadata: null,
        attachmentAssetIds: Array.isArray(row.attachmentAssetIds) ? row.attachmentAssetIds : [],
        tagIds: [],
        actorId: 'published-projection',
        lastModifiedBy: 'published-projection',
        publishedAt: row.publishedAt,
        createdAt: row.createdAt,
        updatedAt: row.updatedAt,
      },
    };
  }
}
