import { createHash, randomInt } from 'node:crypto';

export const EMAIL_VERIFICATION_OTP_TTL_MS = 15 * 60 * 1000;

export function generateEmailVerificationOtp(): string {
  return randomInt(100000, 1000000).toString();
}

export function hashEmailVerificationOtp(email: string, code: string): string {
  return createHash('sha256')
    .update(`otp:v1:${email.trim().toLowerCase()}:${code.trim()}`)
    .digest('hex');
}

export function hashLegacyVerificationToken(token: string): string {
  return createHash('sha256').update(token.trim()).digest('hex');
}
