import { describe, expect, it } from 'vitest';
import { AuthService } from '../../src/auth/AuthService';
import type { IPrincipalAccessValidator, ITokenProvider, TokenPayload, AuthTokens } from '@manaratak/core';
import { InMemorySessionManager } from '../../src/auth/InMemorySessionManager';
import { ICredentialVerifier } from '../../src/auth/ICredentialVerifier';



const allowPrincipal: IPrincipalAccessValidator = {
  isAuthenticationAllowed: async () => true,
};

class TestTokenProvider implements ITokenProvider {
  private counter = 0;
  async generateAccessToken(payload: TokenPayload): Promise<string> {
    this.counter += 1;
    return `access:${payload.userId}:${payload.sessionId ?? 'none'}:${this.counter}`;
  }
  async generateRefreshToken(): Promise<string> {
    this.counter += 1;
    return `mrt_${'A'.repeat(42)}${String(this.counter % 10)}`;
  }
  async generateTokens(payload: TokenPayload): Promise<AuthTokens> {
    return {
      accessToken: await this.generateAccessToken(payload),
      refreshToken: await this.generateRefreshToken(),
    };
  }
  async verifyAccessToken(token: string): Promise<TokenPayload> {
    const [, userId] = token.split(':');
    if (!token.startsWith('access:') || !userId) throw new Error('Invalid access token');
    return { userId };
  }
  async validateRefreshToken(token: string): Promise<void> {
    if (!token.startsWith('mrt_')) throw new Error('Invalid refresh token');
  }
}

describe('AuthService and Package Helpers', () => {
  it('revokes the rotated refresh family on replay through AuthService while preserving another login', async () => {
    const tokens = new TestTokenProvider();
    const sessions = new InMemorySessionManager();
    const auth = new AuthService(tokens, sessions, allowPrincipal, { verify: async () => true });
    const first = await auth.login('user-123', 'synthetic-password');
    const independent = await auth.login('user-123', 'synthetic-password');
    const rotated = await auth.refreshTokens(first.refreshToken);
    expect(await sessions.findRefreshSession(rotated.refreshToken)).not.toBeNull();
    await expect(auth.refreshTokens(first.refreshToken)).rejects.toThrow('Session revoked, expired, replayed, or invalid');
    expect(await sessions.findRefreshSession(rotated.refreshToken)).toBeNull();
    expect(await sessions.findRefreshSession(independent.refreshToken)).not.toBeNull();
  });
  describe('ICredentialVerifier and Login', () => {
    it('login without credential fails', async () => {
      const tokenProvider = new TestTokenProvider();
      const sessionManager = new InMemorySessionManager();
      const authService = new AuthService(tokenProvider, sessionManager, allowPrincipal);

      await expect(authService.login('user-123')).rejects.toThrow('Credential required for verification');
    });

    it('login with known email but invalid credential fails', async () => {
      const tokenProvider = new TestTokenProvider();
      const sessionManager = new InMemorySessionManager();
      const fakeVerifier: ICredentialVerifier = {
        verify: async (_userId, credentialValue) => credentialValue === 'correct-password',
      };
      const authService = new AuthService(tokenProvider, sessionManager, allowPrincipal, fakeVerifier);

      await expect(authService.login('user-123', 'wrong-password')).rejects.toThrow('Credential verification failed');
    });

    it('login with known email and verified credential succeeds using injected fake verifier', async () => {
      const tokenProvider = new TestTokenProvider();
      const sessionManager = new InMemorySessionManager();
      const fakeVerifier: ICredentialVerifier = {
        verify: async (_userId, credentialValue) => credentialValue === 'correct-password',
      };
      const authService = new AuthService(tokenProvider, sessionManager, allowPrincipal, fakeVerifier);

      const tokens = await authService.login('user-123', 'correct-password');
      expect(tokens.accessToken).toBeDefined();
      expect(tokens.refreshToken).toBeDefined();
    });
  });

  it('refresh fails closed and revokes sessions when principal lifecycle is no longer active', async () => {
    const tokenProvider = new TestTokenProvider();
    const sessionManager = new InMemorySessionManager();
    const lifecycle = { isAuthenticationAllowed: async () => false };
    const authService = new AuthService(tokenProvider, sessionManager, lifecycle);
    const refreshToken = `mrt_${'C'.repeat(43)}`;

    await sessionManager.createSession('user-123', refreshToken, 'session-123');

    await expect(authService.refreshTokens(refreshToken)).rejects.toThrow('Session revoked, expired, replayed, or invalid');
    expect(await sessionManager.findRefreshSession(refreshToken)).toBeNull();
    expect(await sessionManager.isSessionActive('user-123', 'session-123')).toBe(false);
  });

  describe('InMemorySessionManager Hashing', () => {
    it('raw refresh tokens are not stored directly in InMemorySessionManager internals', async () => {
      const sessionManager = new InMemorySessionManager() as any;
      const userId = 'user-123';
      const rawRefreshToken = `mrt_${'B'.repeat(43)}`;

      await sessionManager.createSession(userId, rawRefreshToken);

      const rawState = JSON.stringify(Array.from(sessionManager.sessionsById.values()));
      expect(rawState).not.toContain(rawRefreshToken);
      const session = await sessionManager.findRefreshSession(rawRefreshToken);
      expect(session?.userId).toBe(userId);
    });

    it('logout revokes session', async () => {
      const sessionManager = new InMemorySessionManager();
      const userId = 'user-123';
      const rawRefreshToken = `mrt_${'B'.repeat(43)}`;

      await sessionManager.createSession(userId, rawRefreshToken);
      expect(await sessionManager.findRefreshSession(rawRefreshToken)).not.toBeNull();

      await sessionManager.revokeSession(userId, rawRefreshToken);
      expect(await sessionManager.findRefreshSession(rawRefreshToken)).toBeNull();
    });

    it('tracks the access token session identifier and invalidates it on logout', async () => {
      const sessionManager = new InMemorySessionManager();
      await sessionManager.createSession('user-123', 'refresh-token', 'session-123');
      expect(await sessionManager.isSessionActive('user-123', 'session-123')).toBe(true);

      await sessionManager.revokeSession('user-123', 'refresh-token');
      expect(await sessionManager.isSessionActive('user-123', 'session-123')).toBe(false);
    });
  });

  describe('Persistent Student Session Policy (30d sliding / 90d absolute) & Fast Single-KDF Login', () => {
    it('slides student session expiry by 30d on refresh while enforcing the 90d absolute ceiling', async () => {
      const tokens = new TestTokenProvider();
      const sessions = new InMemorySessionManager();
      const auth = new AuthService(tokens, sessions, allowPrincipal, { verify: async () => true });

      const THIRTY_DAYS = 30 * 24 * 60 * 60;
      const NINETY_DAYS = 90 * 24 * 60 * 60;
      const initial = await auth.login('student-1', 'valid-pass', {
        sessionTtlSeconds: THIRTY_DAYS,
        slidingTtlSeconds: THIRTY_DAYS,
        absoluteMaxLifetimeSeconds: NINETY_DAYS,
        sessionPolicy: 'STUDENT_PERSISTENT',
      });

      expect(initial.sessionPolicy).toBe('STUDENT_PERSISTENT');
      expect(initial.expiresAt).toBeInstanceOf(Date);
      expect(initial.absoluteExpiresAt).toBeInstanceOf(Date);

      // Simulate time advancing 20 days later via stored record timestamps
      const internalMap = (sessions as any).sessionsById as Map<string, any>;
      const firstRec = Array.from(internalMap.values())[0];
      const dayMs = 24 * 60 * 60 * 1000;
      firstRec.expiresAt = new Date(Date.now() + 10 * dayMs); // 10 days remaining before refresh
      firstRec.absoluteExpiresAt = new Date(Date.now() + 70 * dayMs); // 70 days left of 90d cap

      const refreshed1 = await auth.refreshTokens(initial.refreshToken);
      expect(refreshed1.sessionPolicy).toBe('STUDENT_PERSISTENT');
      // Sliding renewal extended expiry back out to ~30 days from now
      expect(refreshed1.expiresAt!.getTime()).toBeGreaterThan(Date.now() + 28 * dayMs);
      expect(refreshed1.expiresAt!.getTime()).toBeLessThanOrEqual(refreshed1.absoluteExpiresAt!.getTime());

      // Now simulate only 5 days left until the 90-day absolute cap
      const secondRec = internalMap.get(refreshed1.sessionId!);
      secondRec.absoluteExpiresAt = new Date(Date.now() + 5 * dayMs);
      const refreshed2 = await auth.refreshTokens(refreshed1.refreshToken);
      // Sliding 30d must be clamped to the 5d remaining absolute ceiling
      expect(refreshed2.expiresAt!.getTime()).toBeLessThanOrEqual(secondRec.absoluteExpiresAt.getTime());

      // Once absoluteExpiresAt has elapsed, refresh must fail closed
      const thirdRec = internalMap.get(refreshed2.sessionId!);
      thirdRec.absoluteExpiresAt = new Date(Date.now() - 1000);
      await expect(auth.refreshTokens(refreshed2.refreshToken)).rejects.toThrow(
        'Session revoked, expired, replayed, or invalid',
      );
    });

    it('keeps staff sessions strictly fixed without sliding renewal', async () => {
      const tokens = new TestTokenProvider();
      const sessions = new InMemorySessionManager();
      const auth = new AuthService(tokens, sessions, allowPrincipal, { verify: async () => true });

      const TWELVE_HOURS = 12 * 60 * 60;
      const initial = await auth.login('staff-1', 'valid-pass', {
        sessionTtlSeconds: TWELVE_HOURS,
        slidingTtlSeconds: null,
        absoluteMaxLifetimeSeconds: TWELVE_HOURS,
        sessionPolicy: 'STAFF_STRICT',
      });

      const internalMap = (sessions as any).sessionsById as Map<string, any>;
      const firstRec = Array.from(internalMap.values())[0];
      const fixedExpiry = new Date(Date.now() + 60 * 60 * 1000); // 1 hour left
      firstRec.expiresAt = fixedExpiry;

      const refreshed = await auth.refreshTokens(initial.refreshToken);
      expect(refreshed.sessionPolicy).toBe('STAFF_STRICT');
      expect(refreshed.expiresAt?.getTime()).toBe(fixedExpiry.getTime());
    });

    it('runs password KDF only once when verifier supports fingerprint recheck and revokes on mid-login credential change', async () => {
      const tokens = new TestTokenProvider();
      const sessions = new InMemorySessionManager();
      let kdfRuns = 0;
      let fingerprintStillMatches = true;
      const fastVerifier: ICredentialVerifier = {
        verify: async () => {
          kdfRuns += 1;
          return true;
        },
        verifyWithFingerprint: async (_userId, cred) => {
          kdfRuns += 1;
          return cred === 'secret' ? { valid: true, fingerprint: 'hash-v1' } : { valid: false };
        },
        isFingerprintActive: async (_userId, fp) => fingerprintStillMatches && fp === 'hash-v1',
      };

      const auth = new AuthService(tokens, sessions, allowPrincipal, fastVerifier);
      const ok = await auth.login('student-fast', 'secret');
      expect(ok.accessToken).toBeTruthy();
      expect(kdfRuns).toBe(1);

      // If credential changed mid-login, fail closed and revoke created session
      fingerprintStillMatches = false;
      await expect(auth.login('student-fast', 'secret')).rejects.toThrow('Authentication not permitted');
      expect(kdfRuns).toBe(2);
    });
  });

});
