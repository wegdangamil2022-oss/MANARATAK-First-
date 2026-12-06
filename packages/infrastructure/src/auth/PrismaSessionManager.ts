import {
  ISessionManager,
  RefreshSession,
  SessionCreationOptions,
  SessionPolicyKind,
  SessionRotationOptions,
} from '@manaratak/core';
import { PrismaClient } from '@prisma/client';
import * as crypto from 'node:crypto';

function normalizePolicy(value: string | null | undefined): SessionPolicyKind {
  if (value === 'STUDENT_PERSISTENT' || value === 'STAFF_STRICT') return value;
  return 'STANDARD';
}

export class PrismaSessionManager implements ISessionManager {
  constructor(
    private readonly prisma: PrismaClient,
    private readonly sessionTtlSeconds: number = 86400 * 7,
  ) {}

  private hashToken(token: string): string {
    // Stable lookup digest of a 256-bit random opaque refresh token, not a
    // password KDF. Changing this format would invalidate existing sessions.
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  public async createSession(
    userId: string,
    refreshToken: string,
    sessionId = crypto.randomUUID(),
    sessionTtlSecondsOrOptions?: number | SessionCreationOptions,
  ): Promise<void> {
    const hashed = this.hashToken(refreshToken);
    const now = new Date();
    const opts = typeof sessionTtlSecondsOrOptions === 'object' ? sessionTtlSecondsOrOptions : undefined;
    const ttl = typeof sessionTtlSecondsOrOptions === 'number'
      ? sessionTtlSecondsOrOptions
      : (opts?.sessionTtlSeconds ?? this.sessionTtlSeconds);
    const absoluteExpiresAt = opts?.absoluteMaxLifetimeSeconds
      ? new Date(now.getTime() + opts.absoluteMaxLifetimeSeconds * 1000)
      : null;
    const rawExpiresAt = new Date(now.getTime() + ttl * 1000);
    const expiresAt = absoluteExpiresAt && rawExpiresAt > absoluteExpiresAt ? absoluteExpiresAt : rawExpiresAt;

    await this.prisma.sessionRecord.create({
      data: {
        id: sessionId,
        identityId: userId,
        refreshTokenHash: hashed,
        familyId: sessionId,
        sessionPolicy: opts?.sessionPolicy ?? 'STANDARD',
        slidingTtlSeconds: opts?.slidingTtlSeconds ?? null,
        absoluteExpiresAt,
        userAgent: opts?.userAgent ?? null,
        deviceLabel: opts?.deviceLabel ?? null,
        ipAddress: opts?.ipAddress ?? null,
        lastSeenAt: now,
        expiresAt,
      },
    });
  }

  public async revokeSession(userId: string, refreshToken: string): Promise<void> {
    const hashed = this.hashToken(refreshToken);
    await this.prisma.sessionRecord.updateMany({
      where: { identityId: userId, refreshTokenHash: hashed, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  public async revokeAllSessions(userId: string): Promise<void> {
    await this.prisma.sessionRecord.updateMany({
      where: { identityId: userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  public async revokeSessionFamilyByRefreshToken(refreshToken: string, expectedUserId?: string): Promise<boolean> {
    // Refresh rotation and logout both write the active parent. Serializable
    // isolation prevents a concurrent rotation from leaving a live child after
    // a successful logout; retry only confirmed transaction rollbacks.
    for (let attempt = 0; ; attempt += 1) {
      try {
        return await this.prisma.$transaction(async tx => {
          const target = await tx.sessionRecord.findUnique({
            where: { refreshTokenHash: this.hashToken(refreshToken) },
            select: { identityId: true, familyId: true, expiresAt: true, revokedAt: true, rotatedAt: true },
          });
          if (!target || target.expiresAt <= new Date() || (target.revokedAt && !target.rotatedAt) ||
              (expectedUserId !== undefined && target.identityId !== expectedUserId)) return false;
          await tx.sessionRecord.updateMany({
            where: { identityId: target.identityId, familyId: target.familyId, revokedAt: null },
            data: { revokedAt: new Date() },
          });
          return true;
        }, { isolationLevel: 'Serializable' });
      } catch (error) {
        if (attempt >= 2 || !error || typeof error !== 'object' ||
            !('code' in error) || error.code !== 'P2034') throw error;
      }
    }
  }

  public async findRefreshSession(refreshToken: string): Promise<RefreshSession | null> {
    const now = new Date();
    const session = await this.prisma.sessionRecord.findFirst({
      where: {
        refreshTokenHash: this.hashToken(refreshToken),
        revokedAt: null,
        expiresAt: { gt: now },
      },
      select: {
        id: true,
        identityId: true,
        familyId: true,
        expiresAt: true,
        absoluteExpiresAt: true,
        slidingTtlSeconds: true,
        sessionPolicy: true,
      },
    });
    if (!session) return null;
    if (session.absoluteExpiresAt && session.absoluteExpiresAt <= now) return null;
    return {
      userId: session.identityId,
      sessionId: session.id,
      familyId: session.familyId,
      expiresAt: session.expiresAt,
      absoluteExpiresAt: session.absoluteExpiresAt ?? null,
      slidingTtlSeconds: session.slidingTtlSeconds ?? null,
      sessionPolicy: normalizePolicy(session.sessionPolicy),
    };
  }

  public async consumeAndRotateRefreshSession(
    refreshToken: string,
    nextRefreshToken: string,
    nextSessionId: string,
    options?: SessionRotationOptions,
  ): Promise<RefreshSession | null> {
    const parentHash = this.hashToken(refreshToken);
    const nextHash = this.hashToken(nextRefreshToken);

    const rotateOnce = () => this.prisma.$transaction(async (tx) => {
      const now = new Date();
      const parent = await tx.sessionRecord.findUnique({
        where: { refreshTokenHash: parentHash },
        select: {
          id: true,
          identityId: true,
          familyId: true,
          revokedAt: true,
          rotatedAt: true,
          expiresAt: true,
          absoluteExpiresAt: true,
          slidingTtlSeconds: true,
          sessionPolicy: true,
          userAgent: true,
          deviceLabel: true,
          ipAddress: true,
          createdAt: true,
        },
      });

      if (!parent) return null;

      // A token that was already consumed by rotation is a replay signal.
      // Revoke the whole family so a concurrent descendant cannot survive.
      if (
        parent.revokedAt ||
        parent.expiresAt <= now ||
        (parent.absoluteExpiresAt && parent.absoluteExpiresAt <= now)
      ) {
        if (parent.rotatedAt) {
          await tx.sessionRecord.updateMany({
            where: { familyId: parent.familyId, revokedAt: null },
            data: { revokedAt: now },
          });
        }
        return null;
      }

      let nextPolicy = normalizePolicy(parent.sessionPolicy);
      let nextSlidingTtl = parent.slidingTtlSeconds ?? null;
      let nextAbsoluteExpiresAt = parent.absoluteExpiresAt ?? null;
      if (options?.upgradePolicyIfStandard && nextPolicy === 'STANDARD') {
        nextPolicy = options.upgradePolicyIfStandard.sessionPolicy;
        nextSlidingTtl = options.upgradePolicyIfStandard.slidingTtlSeconds;
        const anchorMs = (parent.createdAt ?? now).getTime();
        nextAbsoluteExpiresAt = new Date(
          anchorMs + options.upgradePolicyIfStandard.absoluteMaxLifetimeSeconds * 1000,
        );
      }

      let nextExpiresAt = parent.expiresAt;
      if (nextSlidingTtl && nextSlidingTtl > 0) {
        const slid = new Date(now.getTime() + nextSlidingTtl * 1000);
        nextExpiresAt =
          nextAbsoluteExpiresAt && slid > nextAbsoluteExpiresAt ? nextAbsoluteExpiresAt : slid;
      } else if (nextAbsoluteExpiresAt && nextExpiresAt > nextAbsoluteExpiresAt) {
        nextExpiresAt = nextAbsoluteExpiresAt;
      }
      if (nextExpiresAt <= now) {
        return null;
      }

      const consumed = await tx.sessionRecord.updateMany({
        where: {
          id: parent.id,
          refreshTokenHash: parentHash,
          revokedAt: null,
          expiresAt: { gt: now },
        },
        data: { revokedAt: now, rotatedAt: now },
      });

      if (consumed.count !== 1) {
        // Lost a race after reading the parent. Treat it as replay and revoke
        // the family in this same persistence unit.
        await tx.sessionRecord.updateMany({
          where: { familyId: parent.familyId, revokedAt: null },
          data: { revokedAt: now },
        });
        return null;
      }

      await tx.sessionRecord.create({
        data: {
          id: nextSessionId,
          identityId: parent.identityId,
          refreshTokenHash: nextHash,
          familyId: parent.familyId,
          parentSessionId: parent.id,
          sessionPolicy: nextPolicy,
          slidingTtlSeconds: nextSlidingTtl,
          absoluteExpiresAt: nextAbsoluteExpiresAt,
          userAgent: options?.userAgent ?? parent.userAgent ?? null,
          deviceLabel: options?.deviceLabel ?? parent.deviceLabel ?? null,
          ipAddress: options?.ipAddress ?? parent.ipAddress ?? null,
          lastSeenAt: now,
          expiresAt: nextExpiresAt,
        },
      });

      return {
        userId: parent.identityId,
        sessionId: nextSessionId,
        familyId: parent.familyId,
        expiresAt: nextExpiresAt,
        absoluteExpiresAt: nextAbsoluteExpiresAt,
        slidingTtlSeconds: nextSlidingTtl,
        sessionPolicy: nextPolicy,
      };
    }, { isolationLevel: 'Serializable' });

    for (let attempt = 0; ; attempt += 1) {
      try {
        return await rotateOnce();
      } catch (error) {
        // P2034 guarantees rollback. Re-read in a new transaction so a losing
        // refresh sees the committed rotation and revokes its descendants.
        // Never retry an unknown commit outcome or silently accept a failure.
        if (attempt >= 2 || !error || typeof error !== 'object' ||
            !('code' in error) || error.code !== 'P2034') throw error;
      }
    }
  }

  /** @deprecated Prefer findRefreshSession; retained for compatibility tests during migration. */
  public async isValidSession(userId: string, refreshToken: string): Promise<boolean> {
    const session = await this.findRefreshSession(refreshToken);
    return session?.userId === userId;
  }

  public async isSessionActive(userId: string, sessionId: string): Promise<boolean> {
    const now = new Date();
    const session = await this.prisma.sessionRecord.findFirst({
      where: { id: sessionId, identityId: userId, revokedAt: null, expiresAt: { gt: now } },
      select: { id: true, absoluteExpiresAt: true },
    });
    if (!session) return false;
    if (session.absoluteExpiresAt && session.absoluteExpiresAt <= now) return false;
    return true;
  }
}
