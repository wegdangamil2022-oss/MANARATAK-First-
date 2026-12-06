export type SessionPolicyKind = 'STUDENT_PERSISTENT' | 'STAFF_STRICT' | 'STANDARD';

export interface SessionCreationOptions {
  readonly sessionTtlSeconds?: number;
  readonly slidingTtlSeconds?: number | null;
  readonly absoluteMaxLifetimeSeconds?: number | null;
  readonly sessionPolicy?: SessionPolicyKind;
  readonly userAgent?: string | null;
  readonly deviceLabel?: string | null;
  readonly ipAddress?: string | null;
}

export interface SessionRotationOptions {
  readonly userAgent?: string | null;
  readonly deviceLabel?: string | null;
  readonly ipAddress?: string | null;
  readonly upgradePolicyIfStandard?: {
    readonly sessionPolicy: SessionPolicyKind;
    readonly slidingTtlSeconds: number;
    readonly absoluteMaxLifetimeSeconds: number;
  };
}

export interface RefreshSession {
  readonly userId: string;
  readonly sessionId: string;
  readonly familyId: string;
  readonly expiresAt?: Date;
  readonly absoluteExpiresAt?: Date | null;
  readonly slidingTtlSeconds?: number | null;
  readonly sessionPolicy?: SessionPolicyKind;
}

export interface ISessionManager {
  createSession(
    userId: string,
    refreshToken: string,
    sessionId?: string,
    sessionTtlSecondsOrOptions?: number | SessionCreationOptions,
  ): Promise<void>;
  revokeSession(userId: string, refreshToken: string): Promise<void>;
  /** Atomically revoke the login family identified by an active or rotated, unexpired refresh token. */
  revokeSessionFamilyByRefreshToken(refreshToken: string, expectedUserId?: string): Promise<boolean>;
  revokeAllSessions(userId: string): Promise<void>;
  /** Resolve only an active, unexpired opaque refresh credential. */
  findRefreshSession(refreshToken: string): Promise<RefreshSession | null>;
  /**
   * Atomically consumes one active refresh session and creates exactly one
   * child session. Reuse/replay fails closed; persistence may revoke the
   * affected rotation family according to policy.
   */
  consumeAndRotateRefreshSession(
    refreshToken: string,
    nextRefreshToken: string,
    nextSessionId: string,
    options?: SessionRotationOptions,
  ): Promise<RefreshSession | null>;
  isSessionActive(userId: string, sessionId: string): Promise<boolean>;
}
