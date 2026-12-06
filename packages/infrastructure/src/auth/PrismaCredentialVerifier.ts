import { timingSafeEqual } from 'node:crypto';
import { ICredentialVerifier, type CredentialVerificationResult } from '@manaratak/application';
import { LifeStatus, AccountAccessState } from '@manaratak/domain';
import { PasswordHasher } from './PasswordHasher';

export class PrismaCredentialVerifier implements ICredentialVerifier {
  constructor(private readonly prisma: any) {}

  public async verifyWithFingerprint(
    userId: string,
    credentialValue: string,
  ): Promise<CredentialVerificationResult> {
    try {
      if (!userId || !credentialValue) {
        if (credentialValue) await PasswordHasher.verifyDummy(credentialValue);
        return { valid: false };
      }

      // 1. Identity lookup along with its credentials, account, and user
      const identity = await this.prisma.identityRecord.findUnique({
        where: { id: userId },
        include: {
          account: true,
          user: true,
          credentials: {
            where: {
              type: 'password',
              disabled: false
            }
          }
        }
      });

      if (!identity) {
        await PasswordHasher.verifyDummy(credentialValue);
        return { valid: false };
      }

      // 2. Disabled/inactive identity, unverified email, or inactive account rejection
      if (
        identity.status !== LifeStatus.ACTIVE ||
        !identity.account ||
        identity.account.accessState !== AccountAccessState.ACTIVE ||
        (identity.user && !identity.user.isEmailVerified)
      ) {
        await PasswordHasher.verifyDummy(credentialValue);
        return { valid: false };
      }

      // 3. Credential lookup
      const credential = identity.credentials?.[0];
      if (!credential || !credential.passwordHash) {
        await PasswordHasher.verifyDummy(credentialValue);
        return { valid: false };
      }

      // 4. Password verification via timing-safe scrypt verification
      const valid = await PasswordHasher.verify(credentialValue, credential.passwordHash);
      return valid ? { valid: true, fingerprint: credential.passwordHash } : { valid: false };
    } catch {
      // Fail closed deterministically without throwing or leaking database details
      return { valid: false };
    }
  }

  public async isFingerprintActive(userId: string, expectedFingerprint: string): Promise<boolean> {
    try {
      if (!userId || !expectedFingerprint) return false;
      const identity = await this.prisma.identityRecord.findUnique({
        where: { id: userId },
        select: {
          status: true,
          account: { select: { accessState: true } },
          user: { select: { isEmailVerified: true } },
          credentials: {
            where: { type: 'password', disabled: false },
            select: { passwordHash: true },
          },
        },
      });
      if (
        !identity ||
        identity.status !== LifeStatus.ACTIVE ||
        !identity.account ||
        identity.account.accessState !== AccountAccessState.ACTIVE ||
        (identity.user && !identity.user.isEmailVerified)
      ) {
        return false;
      }
      const activeHash = identity.credentials?.[0]?.passwordHash;
      if (typeof activeHash !== 'string' || !activeHash) return false;
      const a = Buffer.from(activeHash, 'utf8');
      const b = Buffer.from(expectedFingerprint, 'utf8');
      return a.length === b.length && timingSafeEqual(a, b);
    } catch {
      return false;
    }
  }

  public async verify(userId: string, credentialValue: string): Promise<boolean> {
    const result = await this.verifyWithFingerprint(userId, credentialValue);
    return result.valid;
  }

  public async verifyDummy(credentialValue: string): Promise<void> {
    await PasswordHasher.verifyDummy(credentialValue);
  }
}
