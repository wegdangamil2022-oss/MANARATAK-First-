import { createHmac, timingSafeEqual } from 'node:crypto';
import type { ICertificateSignatureService } from '@manaratak/domain';

/**
 * Issuer-scoped server-side HMAC-SHA256 certificate signer for production
 * deployments that have not provisioned an external Vault Transit KMS yet.
 * Enforces an explicit key reference allowlist and issuer scope; fails closed
 * on weak secrets or key mismatches.
 */
export class HmacCertificateSignatureService implements ICertificateSignatureService {
  private readonly keyReference: string;
  private readonly secret: string;
  private readonly issuerCode: string;

  constructor(options: {
    keyReference: string;
    secret: string;
    issuerCode: string;
  }) {
    const keyReference = options.keyReference.trim();
    const secret = options.secret.trim();
    const issuerCode = options.issuerCode.trim();
    if (!keyReference || !issuerCode || secret.length < 32) {
      throw new Error('CERTIFICATE_SIGNING_PROVIDER_NOT_CONFIGURED');
    }
    this.keyReference = keyReference;
    this.secret = secret;
    this.issuerCode = issuerCode;
  }

  public assertIssuerKeyForIssuer(
    signingKeyReference: string,
    issuerCode: string,
  ): void {
    if (issuerCode !== this.issuerCode) {
      throw new Error('CERTIFICATE_ISSUER_SIGNING_KEY_NOT_CONFIGURED');
    }
    this.assertIssuerKeyAvailable(signingKeyReference);
  }

  public assertIssuerKeyAvailable(signingKeyReference: string): void {
    if (signingKeyReference.trim() !== this.keyReference) {
      throw new Error('CERTIFICATE_ISSUER_SIGNING_KEY_NOT_CONFIGURED');
    }
  }

  public signHash(hash: string, signingKeyReference: string): string {
    this.assertIssuerKeyAvailable(signingKeyReference);
    if (!/^[a-f0-9]{64}$/i.test(hash)) {
      throw new Error('CERTIFICATE_SIGNING_HASH_INVALID');
    }
    return createHmac('sha256', this.secret)
      .update(`${this.keyReference}:${hash}`)
      .digest('hex');
  }

  public verifyHash(
    hash: string,
    signature: string | null | undefined,
    signingKeyReference: string,
  ): boolean {
    if (!signature || !/^[a-f0-9]{64}$/i.test(signature)) return false;
    try {
      const expected = this.signHash(hash, signingKeyReference);
      return timingSafeEqual(
        Buffer.from(signature, 'hex'),
        Buffer.from(expected, 'hex'),
      );
    } catch {
      return false;
    }
  }
}
