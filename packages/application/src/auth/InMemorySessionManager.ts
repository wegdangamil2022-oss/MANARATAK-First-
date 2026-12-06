import {
  ISessionManager,
  RefreshSession,
  SessionCreationOptions,
  SessionPolicyKind,
  SessionRotationOptions,
} from '@manaratak/core';
import * as crypto from 'node:crypto';

interface MemorySessionRecord {
  userId: string;
  sessionId: string;
  familyId: string;
  parentSessionId?: string;
  refreshTokenHash: string;
  sessionPolicy: SessionPolicyKind;
  slidingTtlSeconds?: number | null;
  absoluteExpiresAt?: Date | null;
  createdAt: Date;
  expiresAt: Date;
  revokedAt?: Date;
  rotatedAt?: Date;
}

export class InMemorySessionManager implements ISessionManager {
  private readonly sessionsById = new Map<string, MemorySessionRecord>();
  private readonly sessionIdByRefreshHash = new Map<string, string>();

  private hashToken(token: string): string {
    // This indexes a 256-bit random opaque refresh token from JwtTokenProvider,
    // not a human password. Password credentials use the separate scrypt verifier.
    return crypto.createHash('sha256').update(token).digest('hex');
  }

  public async createSession(
    userId: string,
    refreshToken: string,
    sessionId = crypto.randomUUID(),
    sessionTtlSecondsOrOptions?: number | SessionCreationOptions,
  ): Promise<void> {
    const hash = this.hashToken(refreshToken);
    const now = new Date();
    const opts = typeof sessionTtlSecondsOrOptions === 'object' ? sessionTtlSecondsOrOptions : undefined;
    const ttl = typeof sessionTtlSecondsOrOptions === 'number'
      ? sessionTtlSecondsOrOptions
      : (opts?.sessionTtlSeconds ?? 7 * 86400);
    const absoluteExpiresAt = opts?.absoluteMaxLifetimeSeconds
      ? new Date(now.getTime() + opts.absoluteMaxLifetimeSeconds * 1000)
      : null;
    const rawExpiresAt = new Date(now.getTime() + ttl * 1000);
    const expiresAt = absoluteExpiresAt && rawExpiresAt > absoluteExpiresAt ? absoluteExpiresAt : rawExpiresAt;
    const record: MemorySessionRecord = {
      userId,
      sessionId,
      familyId: sessionId,
      refreshTokenHash: hash,
      sessionPolicy: opts?.sessionPolicy ?? 'STANDARD',
      slidingTtlSeconds: opts?.slidingTtlSeconds ?? null,
      absoluteExpiresAt,
      createdAt: now,
      expiresAt,
    };
    this.sessionsById.set(sessionId, record);
    this.sessionIdByRefreshHash.set(hash, sessionId);
  }

  public async revokeSession(userId: string, refreshToken: string): Promise<void> {
    const sessionId = this.sessionIdByRefreshHash.get(this.hashToken(refreshToken));
    const session = sessionId ? this.sessionsById.get(sessionId) : undefined;
    if (session?.userId === userId && !session.revokedAt) session.revokedAt = new Date();
  }

  public async revokeAllSessions(userId: string): Promise<void> {
    const now = new Date();
    for (const session of this.sessionsById.values()) {
      if (session.userId === userId && !session.revokedAt) session.revokedAt = now;
    }
  }

  public async revokeSessionFamilyByRefreshToken(refreshToken: string, expectedUserId?: string): Promise<boolean> {
    const sessionId = this.sessionIdByRefreshHash.get(this.hashToken(refreshToken));
    const target = sessionId ? this.sessionsById.get(sessionId) : undefined;
    if (!target || target.expiresAt <= new Date() || (target.revokedAt && !target.rotatedAt) ||
        (expectedUserId !== undefined && expectedUserId !== target.userId)) return false;
    const now = new Date();
    for (const session of this.sessionsById.values()) {
      if (session.userId === target.userId && session.familyId === target.familyId && !session.revokedAt) session.revokedAt = now;
    }
    return true;
  }

  public async findRefreshSession(refreshToken: string): Promise<RefreshSession | null> {
    const sessionId = this.sessionIdByRefreshHash.get(this.hashToken(refreshToken));
    const session = sessionId ? this.sessionsById.get(sessionId) : undefined;
    const now = new Date();
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt <= now ||
      (session.absoluteExpiresAt && session.absoluteExpiresAt <= now)
    ) {
      return null;
    }
    return {
      userId: session.userId,
      sessionId: session.sessionId,
      familyId: session.familyId,
      expiresAt: session.expiresAt,
      absoluteExpiresAt: session.absoluteExpiresAt ?? null,
      slidingTtlSeconds: session.slidingTtlSeconds ?? null,
      sessionPolicy: session.sessionPolicy,
    };
  }

  public async consumeAndRotateRefreshSession(
    refreshToken: string,
    nextRefreshToken: string,
    nextSessionId: string,
    options?: SessionRotationOptions,
  ): Promise<RefreshSession | null> {
    const parentHash = this.hashToken(refreshToken);
    const parentId = this.sessionIdByRefreshHash.get(parentHash);
    const parent = parentId ? this.sessionsById.get(parentId) : undefined;

    if (!parent) return null;
    const now = new Date();
    if (
      parent.revokedAt ||
      parent.expiresAt <= now ||
      (parent.absoluteExpiresAt && parent.absoluteExpiresAt <= now)
    ) {
      if (parent.rotatedAt) this.revokeFamily(parent.familyId);
      return null;
    }

    let nextPolicy: SessionPolicyKind = parent.sessionPolicy;
    let nextSlidingTtl = parent.slidingTtlSeconds ?? null;
    let nextAbsoluteExpiresAt = parent.absoluteExpiresAt ?? null;
    if (
      options?.upgradePolicyIfStandard &&
      (!nextPolicy || nextPolicy === 'STANDARD')
    ) {
      nextPolicy = options.upgradePolicyIfStandard.sessionPolicy;
      nextSlidingTtl = options.upgradePolicyIfStandard.slidingTtlSeconds;
      nextAbsoluteExpiresAt = new Date(
        parent.createdAt.getTime() + options.upgradePolicyIfStandard.absoluteMaxLifetimeSeconds * 1000,
      );
    }

    let nextExpiresAt = parent.expiresAt;
    if (nextSlidingTtl && nextSlidingTtl > 0) {
      const slid = new Date(now.getTime() + nextSlidingTtl * 1000);
      nextExpiresAt = nextAbsoluteExpiresAt && slid > nextAbsoluteExpiresAt ? nextAbsoluteExpiresAt : slid;
    } else if (nextAbsoluteExpiresAt && nextExpiresAt > nextAbsoluteExpiresAt) {
      nextExpiresAt = nextAbsoluteExpiresAt;
    }
    if (nextExpiresAt <= now) return null;

    parent.revokedAt = now;
    parent.rotatedAt = now;

    const nextHash = this.hashToken(nextRefreshToken);
    if (this.sessionIdByRefreshHash.has(nextHash) || this.sessionsById.has(nextSessionId)) {
      // Roll back the in-memory transition on impossible/random-collision input.
      parent.revokedAt = undefined;
      parent.rotatedAt = undefined;
      return null;
    }

    const child: MemorySessionRecord = {
      userId: parent.userId,
      sessionId: nextSessionId,
      familyId: parent.familyId,
      parentSessionId: parent.sessionId,
      refreshTokenHash: nextHash,
      sessionPolicy: nextPolicy,
      slidingTtlSeconds: nextSlidingTtl,
      absoluteExpiresAt: nextAbsoluteExpiresAt,
      createdAt: now,
      expiresAt: nextExpiresAt,
    };
    this.sessionsById.set(nextSessionId, child);
    this.sessionIdByRefreshHash.set(nextHash, nextSessionId);
    return {
      userId: child.userId,
      sessionId: child.sessionId,
      familyId: child.familyId,
      expiresAt: child.expiresAt,
      absoluteExpiresAt: child.absoluteExpiresAt ?? null,
      slidingTtlSeconds: child.slidingTtlSeconds ?? null,
      sessionPolicy: child.sessionPolicy,
    };
  }

  /** @deprecated Prefer findRefreshSession; retained for compatibility tests during migration. */
  public async isValidSession(userId: string, refreshToken: string): Promise<boolean> {
    const session = await this.findRefreshSession(refreshToken);
    return session?.userId === userId;
  }

  public async isSessionActive(userId: string, sessionId: string): Promise<boolean> {
    const session = this.sessionsById.get(sessionId);
    const now = new Date();
    return (
      !!session &&
      session.userId === userId &&
      !session.revokedAt &&
      session.expiresAt > now &&
      (!session.absoluteExpiresAt || session.absoluteExpiresAt > now)
    );
  }

  private revokeFamily(familyId: string): void {
    const now = new Date();
    for (const session of this.sessionsById.values()) {
      if (session.familyId === familyId && !session.revokedAt) session.revokedAt = now;
    }
  }
}
