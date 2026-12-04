import {
  IIdentityRepository,
  IEmailVerificationTokenRepository,
  LifeStatus,
} from '@manaratak/domain';
import {
  hashEmailVerificationOtp,
  hashLegacyVerificationToken,
} from './EmailVerificationOtp';

export interface VerifyEmailInput {
  token?: string;
  email?: string;
  code?: string;
}

export interface VerifyEmailOutput {
  success: boolean;
  identityId: string;
  email: string;
  status: LifeStatus;
  isEmailVerified: boolean;
  wasProvisioned: boolean;
}

export class VerifyEmailUseCase {
  constructor(
    private readonly identityRepository: IIdentityRepository,
    private readonly tokenRepository: IEmailVerificationTokenRepository,
  ) {}

  public async execute(input: VerifyEmailInput): Promise<VerifyEmailOutput> {
    let tokenHash: string;
    if (input.code !== undefined) {
      const normalizedEmail = (input.email || '').trim().toLowerCase();
      const cleanCode = (input.code || '').trim();
      if (!normalizedEmail || !normalizedEmail.includes('@') || !/^\d{6}$/.test(cleanCode)) {
        const error: any = new Error('Invalid or non-existent verification code');
        error.code = 'VERIFICATION_TOKEN_INVALID';
        throw error;
      }
      tokenHash = hashEmailVerificationOtp(normalizedEmail, cleanCode);
    } else {
      const rawToken = (input.token || '').trim();
      if (!rawToken) {
        const error: any = new Error('Verification token is required');
        error.code = 'VERIFICATION_TOKEN_REQUIRED';
        throw error;
      }
      tokenHash = hashLegacyVerificationToken(rawToken);
    }

    const tokenRecord = await this.tokenRepository.findByTokenHash(tokenHash);

    if (!tokenRecord) {
      const error: any = new Error('Invalid or non-existent verification token');
      error.code = 'VERIFICATION_TOKEN_INVALID';
      throw error;
    }

    if (tokenRecord.consumedAt) {
      const error: any = new Error('Verification token has already been used');
      error.code = 'VERIFICATION_TOKEN_ALREADY_USED';
      throw error;
    }

    const now = new Date();
    if (new Date(tokenRecord.expiresAt).getTime() <= now.getTime()) {
      const error: any = new Error('Verification token has expired');
      error.code = 'VERIFICATION_TOKEN_EXPIRED';
      throw error;
    }

    const identity = await this.identityRepository.findById(tokenRecord.identityId);
    if (!identity || !identity.user) {
      const error: any = new Error('Invalid or non-existent verification token');
      error.code = 'VERIFICATION_TOKEN_INVALID';
      throw error;
    }

    if (identity.status !== LifeStatus.PROVISIONED && identity.status !== LifeStatus.ACTIVE) {
      const error: any = new Error('Invalid or non-existent verification token');
      error.code = 'VERIFICATION_TOKEN_INVALID';
      throw error;
    }

    const primaryEmail = identity.user.contactRegistry.primaryEmail.trim().toLowerCase();
    if (primaryEmail !== tokenRecord.email.trim().toLowerCase()) {
      const error: any = new Error('Invalid or non-existent verification token');
      error.code = 'VERIFICATION_TOKEN_INVALID';
      throw error;
    }

    // Consume atomically BEFORE activating identity to prevent concurrent TOCTOU replay.
    if (typeof this.tokenRepository.consumeIfValid === 'function') {
      const claimed = await this.tokenRepository.consumeIfValid(tokenRecord.id, now);
      if (!claimed) {
        const error: any = new Error('Verification token has already been used');
        error.code = 'VERIFICATION_TOKEN_ALREADY_USED';
        throw error;
      }
    } else {
      await this.tokenRepository.consume(tokenRecord.id, now);
    }

    const expectedStatus = identity.status;
    const wasProvisioned = identity.status === LifeStatus.PROVISIONED;

    // Mark email as verified on domain entity
    identity.user.contactRegistry.verifyEmail();

    // Transition lifecycle from PROVISIONED to ACTIVE
    if (wasProvisioned) identity.activate();

    // Persist activated identity
    await this.identityRepository.save(identity, { expectedStatus, expectedEmail: primaryEmail });

    // Invalidate any remaining older pending verification tokens for this identity
    await this.tokenRepository.invalidatePendingForIdentity(identity.id.toString());

    return {
      success: true,
      identityId: identity.id.toString(),
      email: primaryEmail,
      status: identity.status,
      isEmailVerified: identity.user.contactRegistry.isEmailVerified,
      wasProvisioned,
    };
  }
}
