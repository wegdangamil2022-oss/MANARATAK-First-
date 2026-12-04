import { describe, expect, it, vi } from 'vitest';
import {
  Account,
  AccountAccessState,
  ContactRegistry,
  Identity,
  IdentityType,
  LifeStatus,
  Profile,
  TechnicalMetadata,
  User,
} from '@manaratak/domain';
import { Identifier } from '@manaratak/core';
import {
  EMAIL_VERIFICATION_OTP_TTL_MS,
  generateEmailVerificationOtp,
  hashEmailVerificationOtp,
} from '../../src/identity/use-cases/EmailVerificationOtp';
import { RegisterUserUseCase } from '../../src/identity/use-cases/RegisterUserUseCase';
import { ResendVerificationUseCase } from '../../src/identity/use-cases/ResendVerificationUseCase';
import { VerifyEmailUseCase } from '../../src/identity/use-cases/VerifyEmailUseCase';
import { AuthService } from '../../src/auth/AuthService';

function createInMemoryHarness() {
  const identitiesById = new Map<string, Identity>();
  const tokens: Array<{
    id: string;
    identityId: string;
    tokenHash: string;
    email: string;
    expiresAt: Date;
    consumedAt: Date | null;
    createdAt: Date;
  }> = [];
  const dispatched: Array<{ email: string; token: string; displayName: string }> = [];

  const identityRepository = {
    findById: async (id: string) => identitiesById.get(id) ?? null,
    findByEmail: async (email: string) => {
      const normalized = email.trim().toLowerCase();
      for (const identity of identitiesById.values()) {
        if (identity.user?.contactRegistry.primaryEmail.trim().toLowerCase() === normalized) {
          return identity;
        }
      }
      return null;
    },
    save: async (identity: Identity) => {
      identitiesById.set(identity.id.toString(), identity);
    },
  };

  const tokenRepository = {
    save: async (record: (typeof tokens)[number]) => {
      tokens.push({ ...record });
    },
    findByTokenHash: async (hash: string) =>
      tokens.find((row) => row.tokenHash === hash) ?? null,
    consume: async (id: string, consumedAt = new Date()) => {
      const found = tokens.find((row) => row.id === id);
      if (found) found.consumedAt = consumedAt;
    },
    invalidatePendingForIdentity: async (identityId: string) => {
      for (const row of tokens) {
        if (row.identityId === identityId && row.consumedAt === null) {
          row.consumedAt = new Date();
        }
      }
    },
  };

  const emailDeliveryGateway = {
    sendVerificationEmail: async (input: { email: string; token: string; displayName: string }) => {
      dispatched.push(input);
    },
    sendPasswordResetEmail: async () => {},
  };

  return {
    identitiesById,
    tokens,
    dispatched,
    identityRepository,
    tokenRepository,
    emailDeliveryGateway,
  };
}

describe('Email OTP registration, verification and session issuance', () => {
  it('generates 6-digit numeric OTP codes and normalizes email hashes', () => {
    for (let i = 0; i < 20; i++) {
      expect(generateEmailVerificationOtp()).toMatch(/^\d{6}$/);
    }
    expect(hashEmailVerificationOtp(' Student@Example.COM ', '123456')).toBe(
      hashEmailVerificationOtp('student@example.com', '123456'),
    );
    expect(hashEmailVerificationOtp('a@example.com', '123456')).not.toBe(
      hashEmailVerificationOtp('b@example.com', '123456'),
    );
    expect(EMAIL_VERIFICATION_OTP_TTL_MS).toBe(15 * 60 * 1000);
  });

  it('registers user with 6-digit OTP, activates identity on verification, and prevents replay', async () => {
    const harness = createInMemoryHarness();
    const registerUseCase = new RegisterUserUseCase({
      identityRepository: harness.identityRepository as any,
      tokenRepository: harness.tokenRepository as any,
      emailDeliveryGateway: harness.emailDeliveryGateway as any,
      passwordHasher: { hash: async (pw) => `hashed:${pw}` },
    });
    const verifyUseCase = new VerifyEmailUseCase(
      harness.identityRepository as any,
      harness.tokenRepository as any,
    );

    const registered = await registerUseCase.execute({
      displayName: 'طالب منارتك',
      primaryEmail: 'Student@Example.com',
      password: 'Password123!',
    });

    expect(registered.status).toBe(LifeStatus.PROVISIONED);
    expect(registered.isEmailVerified).toBe(false);
    expect(harness.dispatched).toHaveLength(1);
    const otp = harness.dispatched[0].token;
    expect(otp).toMatch(/^\d{6}$/);

    // Wrong code fails
    await expect(
      verifyUseCase.execute({ email: 'student@example.com', code: '000000' === otp ? '111111' : '000000' }),
    ).rejects.toMatchObject({ code: 'VERIFICATION_TOKEN_INVALID' });

    // Code bound to different email fails
    await expect(
      verifyUseCase.execute({ email: 'other@example.com', code: otp }),
    ).rejects.toMatchObject({ code: 'VERIFICATION_TOKEN_INVALID' });

    // Correct email + code activates account
    const verified = await verifyUseCase.execute({
      email: 'student@example.com',
      code: otp,
    });
    expect(verified.success).toBe(true);
    expect(verified.status).toBe(LifeStatus.ACTIVE);
    expect(verified.isEmailVerified).toBe(true);

    // Replay is rejected
    await expect(
      verifyUseCase.execute({ email: 'student@example.com', code: otp }),
    ).rejects.toMatchObject({ code: 'VERIFICATION_TOKEN_ALREADY_USED' });
  });

  it('invalidates previous OTP when resending verification and rejects expired OTPs', async () => {
    const harness = createInMemoryHarness();
    const identity = new Identity(
      {
        type: IdentityType.Human,
        status: LifeStatus.PROVISIONED,
        user: new User({
          profile: new Profile({ displayName: 'طالب', preferredLanguage: 'ar', timeZone: 'Asia/Aden' }),
          contactRegistry: new ContactRegistry({
            primaryEmail: 'user@example.com',
            isEmailVerified: false,
            isPhoneVerified: false,
          }),
        }),
        account: new Account({
          identityId: 'id-1',
          accessState: AccountAccessState.ACTIVE,
          storageQuotaBytes: 1024,
          rateLimitMax: 10,
          rateLimitWindowMs: 1000,
        }),
        technicalMetadata: TechnicalMetadata.create('test'),
      },
      new Identifier('id-1'),
    );
    await harness.identityRepository.save(identity);

    const resendUseCase = new ResendVerificationUseCase(
      harness.identityRepository as any,
      harness.tokenRepository as any,
      harness.emailDeliveryGateway as any,
    );
    const verifyUseCase = new VerifyEmailUseCase(
      harness.identityRepository as any,
      harness.tokenRepository as any,
    );

    await resendUseCase.execute({ email: 'user@example.com' });
    const firstOtp = harness.dispatched[0].token;
    expect(firstOtp).toMatch(/^\d{6}$/);

    await resendUseCase.execute({ email: 'user@example.com' });
    const secondOtp = harness.dispatched[1].token;
    expect(secondOtp).toMatch(/^\d{6}$/);

    await expect(
      verifyUseCase.execute({ email: 'user@example.com', code: firstOtp }),
    ).rejects.toMatchObject({ code: 'VERIFICATION_TOKEN_ALREADY_USED' });

    // Force expiration on newest token
    harness.tokens[1].expiresAt = new Date(Date.now() - 1000);
    await expect(
      verifyUseCase.execute({ email: 'user@example.com', code: secondOtp }),
    ).rejects.toMatchObject({ code: 'VERIFICATION_TOKEN_EXPIRED' });
  });

  it('issues session tokens for verified identity and denies uneligible identities', async () => {
    const tokenProvider = {
      generateTokens: vi.fn().mockResolvedValue({ accessToken: 'acc-1', refreshToken: 'ref-1' }),
    };
    const sessionManager = {
      createSession: vi.fn().mockResolvedValue(undefined),
      revokeAllSessions: vi.fn().mockResolvedValue(undefined),
    };
    const principalAccessValidator = {
      isAuthenticationAllowed: vi.fn().mockResolvedValue(true),
    };
    const authService = new AuthService(
      tokenProvider as any,
      sessionManager as any,
      principalAccessValidator as any,
    );

    const tokens = await authService.issueSessionForVerifiedIdentity('student-123');
    expect(tokens).toEqual({ accessToken: 'acc-1', refreshToken: 'ref-1' });
    expect(sessionManager.createSession).toHaveBeenCalledOnce();

    principalAccessValidator.isAuthenticationAllowed.mockResolvedValueOnce(false);
    await expect(authService.issueSessionForVerifiedIdentity('blocked-1')).rejects.toThrow(
      'Authentication not permitted',
    );
  });
});
