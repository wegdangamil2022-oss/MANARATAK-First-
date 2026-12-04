import { IPrincipalAccessValidator } from '@manaratak/core';
import { AccountAccessState, IIdentityRepository, IPasswordCredentialRepository, LifeStatus } from '@manaratak/domain';

/**
 * Canonical authentication eligibility policy for human/service identities.
 * Route guards and refresh-token rotation share this policy so lifecycle
 * denial cannot diverge between Admin and learner/control-plane boundaries.
 */
export class IdentityPrincipalAccessValidator implements IPrincipalAccessValidator {
  constructor(private readonly identityRepository: IIdentityRepository, private readonly credentials?: IPasswordCredentialRepository) {}

  public async isAuthenticationAllowed(principalId: string): Promise<boolean> {
    try {
      const identity = await this.identityRepository.findById(principalId);
      if (!identity) return false;

      // Only ACTIVE identity with Active account and verified primary email is eligible
      if (identity.status !== LifeStatus.ACTIVE) return false;
      if (identity.account.accessState !== AccountAccessState.ACTIVE) return false;
      if (identity.user && !identity.user.contactRegistry.isEmailVerified) return false;
      if (identity.user && this.credentials) {
        if (typeof this.credentials.hasActiveCredential === 'function') {
          if (!await this.credentials.hasActiveCredential(principalId)) return false;
        } else {
          const credential = await this.credentials.find(principalId);
          if (!credential || credential.disabled) return false;
        }
      }

      return true;
    } catch {
      // A missing/inactive identity is a denial; storage failure is not evidence
      // of suspension. Callers must still fail closed, without treating an
      // unavailable lookup as grounds to revoke every session.
      throw new Error('AUTHENTICATION_STATE_UNAVAILABLE');
    }
  }
}
