import type { IMfaAuthenticationPolicy } from './mfa/MfaUseCases';
import {
  IAuthService,
  ITokenProvider,
  ISessionManager,
  AuthSessionTokens,
  InvalidTokenException,
  IPrincipalAccessValidator,
  SessionCreationOptions,
  SessionRotationOptions,
} from '@manaratak/core';
import { ICredentialVerifier, DenyAllCredentialVerifier } from './ICredentialVerifier';
import { randomUUID } from 'node:crypto';

export * from './InMemorySessionManager';
export * from './ICredentialVerifier';

export class AuthService implements IAuthService {
  constructor(
    private readonly tokenProvider: ITokenProvider,
    private readonly sessionManager: ISessionManager,
    private readonly principalAccessValidator: IPrincipalAccessValidator,
    private readonly credentialVerifier: ICredentialVerifier = new DenyAllCredentialVerifier(),
    private readonly mfa?: IMfaAuthenticationPolicy,
  ) {}

  public async login(
    userId: string,
    credential?: string,
    sessionTtlSecondsOrOptions?: number | SessionCreationOptions,
    mfaCode?: string,
  ): Promise<AuthSessionTokens> {
    if (!credential) {
      if (!await this.principalAccessValidator.isAuthenticationAllowed(userId)) {
        throw new Error('Authentication not permitted');
      }
      throw new Error('Credential required for verification');
    }

    // Run principal lifecycle validation and primary password KDF verification in parallel.
    const [allowed, verified] = await Promise.all([
      this.principalAccessValidator.isAuthenticationAllowed(userId),
      this.credentialVerifier.verifyWithFingerprint
        ? this.credentialVerifier.verifyWithFingerprint(userId, credential)
        : this.credentialVerifier.verify(userId, credential).then((valid) => ({ valid, fingerprint: undefined })),
    ]);
    if (!allowed) throw new Error('Authentication not permitted');
    if (!verified.valid) throw new Error('Credential verification failed');

    const mfaVerified = await this.mfa?.assertLogin(userId, mfaCode);
    const sessionId = randomUUID();
    const tokens = await this.tokenProvider.generateTokens({ userId, sessionId });
    await this.sessionManager.createSession(userId, tokens.refreshToken, sessionId, sessionTtlSecondsOrOptions);
    // Close a credential/lifecycle change between password verification and session creation
    // without running a redundant second scrypt KDF when fingerprint verification is supported.
    const [stillAllowed, stillValid] = await Promise.all([
      this.principalAccessValidator.isAuthenticationAllowed(userId),
      verified.fingerprint && this.credentialVerifier.isFingerprintActive
        ? this.credentialVerifier.isFingerprintActive(userId, verified.fingerprint)
        : this.credentialVerifier.verify(userId, credential),
    ]);
    if (!stillAllowed || !stillValid) {
      await this.sessionManager.revokeAllSessions(userId);
      throw new Error('Authentication not permitted');
    }
    if (mfaVerified) {
      try { await this.mfa!.markSession(userId, sessionId, mfaVerified); } catch { await this.sessionManager.revokeAllSessions(userId); throw new Error('MFA_SESSION_REQUIRED'); }
    }
    const opts = typeof sessionTtlSecondsOrOptions === 'object' ? sessionTtlSecondsOrOptions : undefined;
    const nowMs = Date.now();
    const idleTtl = typeof sessionTtlSecondsOrOptions === 'number'
      ? sessionTtlSecondsOrOptions
      : opts?.sessionTtlSeconds;
    const absoluteExpiresAt = opts?.absoluteMaxLifetimeSeconds
      ? new Date(nowMs + opts.absoluteMaxLifetimeSeconds * 1000)
      : undefined;
    const rawExpiresAt = idleTtl ? new Date(nowMs + idleTtl * 1000) : undefined;
    const expiresAt = rawExpiresAt && absoluteExpiresAt && rawExpiresAt > absoluteExpiresAt
      ? absoluteExpiresAt
      : rawExpiresAt;
    return {
      ...tokens,
      sessionId,
      ...(opts?.sessionPolicy ? { sessionPolicy: opts.sessionPolicy } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      ...(absoluteExpiresAt ? { absoluteExpiresAt } : {}),
    };
  }

  public async issueSessionForVerifiedIdentity(
    userId: string,
    sessionTtlSecondsOrOptions: number | SessionCreationOptions = 30 * 24 * 60 * 60,
  ): Promise<AuthSessionTokens> {
    if (!await this.principalAccessValidator.isAuthenticationAllowed(userId)) {
      throw new Error('Authentication not permitted');
    }

    const mfaVerified = await this.mfa?.assertLogin(userId, undefined);
    const sessionId = randomUUID();
    const tokens = await this.tokenProvider.generateTokens({ userId, sessionId });
    await this.sessionManager.createSession(userId, tokens.refreshToken, sessionId, sessionTtlSecondsOrOptions);
    if (!await this.principalAccessValidator.isAuthenticationAllowed(userId)) {
      await this.sessionManager.revokeAllSessions(userId);
      throw new Error('Authentication not permitted');
    }
    if (mfaVerified) {
      try {
        await this.mfa!.markSession(userId, sessionId, mfaVerified);
      } catch {
        await this.sessionManager.revokeAllSessions(userId);
        throw new Error('MFA_SESSION_REQUIRED');
      }
    }
    const opts = typeof sessionTtlSecondsOrOptions === 'object' ? sessionTtlSecondsOrOptions : undefined;
    const nowMs = Date.now();
    const idleTtl = typeof sessionTtlSecondsOrOptions === 'number'
      ? sessionTtlSecondsOrOptions
      : opts?.sessionTtlSeconds;
    const absoluteExpiresAt = opts?.absoluteMaxLifetimeSeconds
      ? new Date(nowMs + opts.absoluteMaxLifetimeSeconds * 1000)
      : undefined;
    const rawExpiresAt = idleTtl ? new Date(nowMs + idleTtl * 1000) : undefined;
    const expiresAt = rawExpiresAt && absoluteExpiresAt && rawExpiresAt > absoluteExpiresAt
      ? absoluteExpiresAt
      : rawExpiresAt;
    return {
      ...tokens,
      sessionId,
      ...(opts?.sessionPolicy ? { sessionPolicy: opts.sessionPolicy } : {}),
      ...(expiresAt ? { expiresAt } : {}),
      ...(absoluteExpiresAt ? { absoluteExpiresAt } : {}),
    };
  }

  public async logout(userId: string, refreshToken: string): Promise<void> {
    await this.tokenProvider.validateRefreshToken(refreshToken);
    if (!await this.sessionManager.revokeSessionFamilyByRefreshToken(refreshToken, userId))
      throw new InvalidTokenException('Session revoked or invalid');
  }

  public async logoutCurrentSession(refreshToken: string): Promise<void> {
    await this.tokenProvider.validateRefreshToken(refreshToken);
    if (!await this.sessionManager.revokeSessionFamilyByRefreshToken(refreshToken))
      throw new InvalidTokenException('Session revoked or invalid');
  }

  public async refreshTokens(
    refreshToken: string,
    options?: SessionRotationOptions,
  ): Promise<AuthSessionTokens> {
    await this.tokenProvider.validateRefreshToken(refreshToken);

    const nextRefreshToken = await this.tokenProvider.generateRefreshToken();
    const nextSessionId = randomUUID();
    const currentSession = await this.sessionManager.findRefreshSession(refreshToken);
    if (!currentSession) {
      // Active-session lookup intentionally excludes consumed parents. The
      // atomic store must still inspect them to revoke descendants on replay.
      const unexpected = options !== undefined
        ? await this.sessionManager.consumeAndRotateRefreshSession(refreshToken, nextRefreshToken, nextSessionId, options)
        : await this.sessionManager.consumeAndRotateRefreshSession(refreshToken, nextRefreshToken, nextSessionId);
      if (unexpected) await this.sessionManager.revokeSession(unexpected.userId, nextRefreshToken);
      throw new InvalidTokenException('Session revoked, expired, replayed, or invalid');
    }
    if (!await this.principalAccessValidator.isAuthenticationAllowed(currentSession.userId)) {
      await this.sessionManager.revokeAllSessions(currentSession.userId);
      throw new InvalidTokenException('Session revoked, expired, replayed, or invalid');
    }

    const rotated = options !== undefined
      ? await this.sessionManager.consumeAndRotateRefreshSession(
          refreshToken,
          nextRefreshToken,
          nextSessionId,
          options,
        )
      : await this.sessionManager.consumeAndRotateRefreshSession(
          refreshToken,
          nextRefreshToken,
          nextSessionId,
        );

    if (!rotated) throw new InvalidTokenException('Session revoked, expired, replayed, or invalid');

    // Re-check after the atomic consume to close the race where an identity is
    // suspended between preflight validation and rotation commit.
    if (!await this.principalAccessValidator.isAuthenticationAllowed(rotated.userId)) {
      await this.sessionManager.revokeAllSessions(rotated.userId);
      throw new InvalidTokenException('Authentication not permitted');
    }

    try {
      await this.mfa?.copySession(rotated.userId, currentSession.sessionId, nextSessionId);
      const accessToken = await this.tokenProvider.generateAccessToken({ userId: rotated.userId, sessionId: nextSessionId });
      return {
        accessToken,
        refreshToken: nextRefreshToken,
        sessionId: nextSessionId,
        ...(rotated.sessionPolicy ? { sessionPolicy: rotated.sessionPolicy } : {}),
        ...(rotated.expiresAt ? { expiresAt: rotated.expiresAt } : {}),
        ...(rotated.absoluteExpiresAt !== undefined ? { absoluteExpiresAt: rotated.absoluteExpiresAt } : {}),
      };
    } catch (error) {
      // Access-token signing should be startup-validated, but fail closed and
      // remove the newly-created child session if signing unexpectedly fails.
      await this.sessionManager.revokeSession(rotated.userId, nextRefreshToken);
      throw error;
    }
  }
}
