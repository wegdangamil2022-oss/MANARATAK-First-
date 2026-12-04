import { createHash, createPublicKey, randomUUID, timingSafeEqual, verify as cryptoVerify } from 'node:crypto';
import {
  Account,
  AccountAccessState,
  ContactRegistry,
  Identity,
  IdentityType,
  IIdentityRepository,
  IRoleAssignmentRepository,
  LifeStatus,
  Profile,
  RoleAssignment,
  TechnicalMetadata,
  User,
} from '@manaratak/domain';
import { Identifier } from '@manaratak/core';

export interface VerifiedGoogleProfile {
  sub: string;
  email: string;
  emailVerified: boolean;
  displayName: string;
  picture?: string;
}

export interface GoogleOAuthAuthenticateInput {
  idToken: string;
  expectedAudience: string;
  expectedNonce: string;
  preferredLanguage?: 'ar' | 'en';
}

export interface GoogleOAuthAuthenticateOutput {
  identityId: string;
  email: string;
  displayName: string;
  isNewUser: boolean;
}

export interface GoogleOAuthDependencies {
  identityRepository: IIdentityRepository;
  roleAssignmentRepository?: IRoleAssignmentRepository;
  prismaClient?: any;
  fetchImpl?: typeof fetch;
}

interface CachedJwks {
  keys: Record<string, Record<string, unknown>>;
  expiresAt: number;
}

const GOOGLE_JWKS_URL = 'https://www.googleapis.com/oauth2/v3/certs';
const GOOGLE_ISSUERS = new Set(['https://accounts.google.com', 'accounts.google.com']);
const JWKS_CACHE_TTL_MS = 60 * 60 * 1000;

let cachedGoogleJwks: CachedJwks | null = null;

function hashGoogleSub(sub: string): string {
  return `google-sub:v1:${createHash('sha256').update(`google:sub:${sub.trim()}`).digest('hex')}`;
}

function safeEqualText(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return timingSafeEqual(bufA, bufB);
}

function parseBase64UrlJson(segment: string): Record<string, unknown> {
  const raw = Buffer.from(segment, 'base64url').toString('utf8');
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw Object.assign(new Error('Invalid Google ID token segment'), { code: 'GOOGLE_TOKEN_INVALID' });
  }
  return parsed as Record<string, unknown>;
}

async function fetchGoogleJwk(kid: string, fetchImpl: typeof fetch, forceRefresh = false): Promise<Record<string, unknown>> {
  const now = Date.now();
  if (!forceRefresh && cachedGoogleJwks && cachedGoogleJwks.expiresAt > now && cachedGoogleJwks.keys[kid]) {
    return cachedGoogleJwks.keys[kid];
  }

  const response = await fetchImpl(GOOGLE_JWKS_URL, {
    method: 'GET',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw Object.assign(new Error('Unable to fetch Google verification keys'), { code: 'GOOGLE_JWKS_UNAVAILABLE' });
  }
  const payload = (await response.json()) as { keys?: Array<Record<string, unknown>> };
  const keysMap: Record<string, Record<string, unknown>> = {};
  for (const key of payload?.keys ?? []) {
    if (typeof key.kid === 'string' && key.kid) {
      keysMap[key.kid] = key;
    }
  }
  cachedGoogleJwks = {
    keys: keysMap,
    expiresAt: now + JWKS_CACHE_TTL_MS,
  };
  const found = keysMap[kid];
  if (!found) {
    throw Object.assign(new Error('Unknown Google signing key'), { code: 'GOOGLE_TOKEN_INVALID' });
  }
  return found;
}

export async function verifyGoogleIdToken(
  idToken: string,
  expectedAudience: string,
  expectedNonce: string,
  fetchImpl: typeof fetch = fetch,
): Promise<VerifiedGoogleProfile> {
  const parts = (idToken || '').trim().split('.');
  if (parts.length !== 3 || !parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))) {
    throw Object.assign(new Error('Malformed Google ID token'), { code: 'GOOGLE_TOKEN_INVALID' });
  }
  const [headerSeg, payloadSeg, sigSeg] = parts;
  const header = parseBase64UrlJson(headerSeg);
  const claims = parseBase64UrlJson(payloadSeg);

  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) {
    throw Object.assign(new Error('Unsupported Google token algorithm'), { code: 'GOOGLE_TOKEN_INVALID' });
  }

  let jwk: Record<string, unknown>;
  try {
    jwk = await fetchGoogleJwk(header.kid, fetchImpl, false);
  } catch (err: any) {
    if (err?.code === 'GOOGLE_TOKEN_INVALID') {
      jwk = await fetchGoogleJwk(header.kid, fetchImpl, true);
    } else {
      throw err;
    }
  }

  const publicKey = createPublicKey({ key: jwk as any, format: 'jwk' });
  const signatureInput = Buffer.from(`${headerSeg}.${payloadSeg}`, 'utf8');
  const signature = Buffer.from(sigSeg, 'base64url');
  const validSignature = cryptoVerify('RSA-SHA256', signatureInput, publicKey, signature);
  if (!validSignature) {
    throw Object.assign(new Error('Invalid Google ID token signature'), { code: 'GOOGLE_TOKEN_INVALID' });
  }

  const nowSec = Math.floor(Date.now() / 1000);
  const iss = typeof claims.iss === 'string' ? claims.iss : '';
  const aud = claims.aud;
  const exp = typeof claims.exp === 'number' ? claims.exp : 0;
  const iat = typeof claims.iat === 'number' ? claims.iat : 0;
  const nonce = typeof claims.nonce === 'string' ? claims.nonce : '';
  const sub = typeof claims.sub === 'string' ? claims.sub.trim() : '';
  const email = typeof claims.email === 'string' ? claims.email.trim().toLowerCase() : '';
  const emailVerified = claims.email_verified === true || claims.email_verified === 'true';

  const audienceValid =
    (typeof aud === 'string' && safeEqualText(aud, expectedAudience)) ||
    (Array.isArray(aud) && aud.some((item) => typeof item === 'string' && safeEqualText(item, expectedAudience)));

  if (
    !GOOGLE_ISSUERS.has(iss) ||
    !audienceValid ||
    !sub ||
    !email ||
    !email.includes('@') ||
    exp <= nowSec ||
    iat > nowSec + 300
  ) {
    throw Object.assign(new Error('Invalid Google ID token claims'), { code: 'GOOGLE_TOKEN_INVALID' });
  }

  if (!expectedNonce || !nonce || !safeEqualText(nonce, expectedNonce)) {
    throw Object.assign(new Error('Google ID token nonce mismatch'), { code: 'GOOGLE_STATE_INVALID' });
  }

  if (!emailVerified) {
    throw Object.assign(new Error('Google email address is not verified'), { code: 'GOOGLE_EMAIL_UNVERIFIED' });
  }

  const rawName = typeof claims.name === 'string' ? claims.name.trim() : '';
  const fallbackName = email.split('@')[0] || 'Student';
  const sanitizedName = (rawName || fallbackName)
    .replace(/[\u0000-\u001F\u007F<>]/g, '')
    .trim()
    .slice(0, 120) || 'Student';

  return {
    sub,
    email,
    emailVerified: true,
    displayName: sanitizedName,
    picture: typeof claims.picture === 'string' ? claims.picture : undefined,
  };
}

export class GoogleOAuthUseCase {
  constructor(private readonly dependencies: GoogleOAuthDependencies) {}

  public async authenticate(input: GoogleOAuthAuthenticateInput): Promise<GoogleOAuthAuthenticateOutput> {
    const profile = await verifyGoogleIdToken(
      input.idToken,
      input.expectedAudience,
      input.expectedNonce,
      this.dependencies.fetchImpl ?? fetch,
    );
    return this.resolveOrProvisionStudent(profile, input.preferredLanguage ?? 'ar');
  }

  public async resolveOrProvisionStudent(
    profile: VerifiedGoogleProfile,
    preferredLanguage: 'ar' | 'en' = 'ar',
  ): Promise<GoogleOAuthAuthenticateOutput> {
    if (!profile.emailVerified) {
      throw Object.assign(new Error('Google email address is not verified'), { code: 'GOOGLE_EMAIL_UNVERIFIED' });
    }

    const normalizedEmail = profile.email.trim().toLowerCase();
    const expectedGoogleHash = hashGoogleSub(profile.sub);
    const existing = await this.dependencies.identityRepository.findByEmail(normalizedEmail);

    if (existing) {
      const identityId = existing.id.toString();

      // Strictly block non-student/staff accounts from OAuth auto-login to preserve MFA + admin separation.
      const roles = this.dependencies.roleAssignmentRepository
        ? await this.dependencies.roleAssignmentRepository.findByIdentityId(identityId)
        : [];
      if (roles.length > 0 && roles.some((role) => role.roleId !== 'student')) {
        throw Object.assign(new Error('Staff and admin accounts cannot sign in with Google OAuth'), {
          code: 'GOOGLE_STAFF_LOGIN_FORBIDDEN',
        });
      }
      if (roles.length === 0 && this.dependencies.roleAssignmentRepository) {
        throw Object.assign(new Error('Only student accounts can sign in with Google OAuth'), {
          code: 'GOOGLE_STAFF_LOGIN_FORBIDDEN',
        });
      }

      if (
        (existing.status !== LifeStatus.ACTIVE && existing.status !== LifeStatus.PROVISIONED) ||
        existing.account.accessState !== AccountAccessState.ACTIVE
      ) {
        throw Object.assign(new Error('Account is not active'), { code: 'GOOGLE_ACCOUNT_NOT_ACTIVE' });
      }

      const prisma = this.dependencies.prismaClient;
      if (prisma?.credentialRecord) {
        const googleCred = await prisma.credentialRecord.findUnique({
          where: { identityId_type: { identityId, type: 'google' } },
        });
        if (googleCred) {
          if (googleCred.disabled) {
            throw Object.assign(new Error('Google credential is disabled'), { code: 'GOOGLE_ACCOUNT_NOT_ACTIVE' });
          }
          if (!safeEqualText(googleCred.passwordHash, expectedGoogleHash)) {
            throw Object.assign(new Error('Google account subject mismatch'), { code: 'GOOGLE_SUBJECT_MISMATCH' });
          }
        } else {
          await prisma.credentialRecord.create({
            data: {
              identityId,
              type: 'google',
              passwordHash: expectedGoogleHash,
              disabled: false,
            },
          });
        }
      }

      // If the student previously signed up with email but had not completed OTP yet,
      // Google's cryptographically verified email proof safely completes activation.
      if (existing.status === LifeStatus.PROVISIONED || (existing.user && !existing.user.contactRegistry.isEmailVerified)) {
        const expectedStatus = existing.status;
        existing.user?.contactRegistry.verifyEmail();
        if (existing.status === LifeStatus.PROVISIONED) {
          existing.activate();
        }
        await this.dependencies.identityRepository.save(existing, {
          expectedStatus,
          expectedEmail: normalizedEmail,
        });
        if (prisma?.emailVerificationTokenRecord?.updateMany) {
          await prisma.emailVerificationTokenRecord.updateMany({
            where: { identityId, consumedAt: null },
            data: { consumedAt: new Date() },
          });
        }
      }

      return {
        identityId,
        email: normalizedEmail,
        displayName: existing.user?.profile.props.displayName || profile.displayName,
        isNewUser: false,
      };
    }

    // Provision a brand-new verified ACTIVE student identity atomically
    const identityId = randomUUID();
    const prisma = this.dependencies.prismaClient;
    if (prisma?.$transaction) {
      await prisma.$transaction(async (tx: any) => {
        if (!(await tx.roleRecord.findUnique({ where: { id: 'student' } }))) {
          throw new Error('STUDENT_ROLE_NOT_CONFIGURED');
        }
        await tx.identityRecord.create({
          data: {
            id: identityId,
            type: IdentityType.Human,
            status: LifeStatus.ACTIVE,
            createdBy: 'google-oauth',
            createdAt: new Date(),
            version: 1,
            user: {
              create: {
                displayName: profile.displayName,
                preferredLanguage,
                timeZone: 'Asia/Aden',
                primaryEmail: normalizedEmail,
                isEmailVerified: true,
                isPhoneVerified: false,
              },
            },
            account: {
              create: {
                accessState: 'Active',
                storageQuotaBytes: 5 * 1024 * 1024 * 1024,
                rateLimitMax: 100,
                rateLimitWindowMs: 60_000,
              },
            },
          },
        });

        await tx.credentialRecord.create({
          data: {
            identityId,
            type: 'google',
            passwordHash: expectedGoogleHash,
            disabled: false,
          },
        });

        const assignmentId = randomUUID();
        await tx.roleAssignmentRecord.create({
          data: {
            id: assignmentId,
            identityId,
            roleId: 'student',
            assignedAt: new Date(),
          },
        });

        await tx.transactionalOutboxRecord.create({
          data: {
            id: randomUUID(),
            domain: 'AUTHORIZATION',
            eventType: 'RoleAssignmentCreated',
            aggregateType: 'ROLE_ASSIGNMENT',
            aggregateId: assignmentId,
            payload: { assignmentId, identityId, roleId: 'student' },
            metadata: { source: 'google-oauth', schemaVersion: '1.0.0' },
          },
        });
      });
    } else {
      const domainProfile = new Profile({
        displayName: profile.displayName,
        preferredLanguage,
        timeZone: 'Asia/Aden',
      });
      const contactRegistry = new ContactRegistry({
        primaryEmail: normalizedEmail,
        isEmailVerified: true,
        isPhoneVerified: false,
      });
      const user = new User({ profile: domainProfile, contactRegistry });
      const account = new Account({
        identityId,
        accessState: 'Active',
        storageQuotaBytes: 5 * 1024 * 1024 * 1024,
        rateLimitMax: 100,
        rateLimitWindowMs: 60_000,
      });
      const identity = new Identity(
        {
          type: IdentityType.Human,
          status: LifeStatus.ACTIVE,
          user,
          account,
          technicalMetadata: TechnicalMetadata.create('google-oauth'),
        },
        new Identifier(identityId),
      );
      await this.dependencies.identityRepository.save(identity);
      if (this.dependencies.roleAssignmentRepository) {
        await this.dependencies.roleAssignmentRepository.save(
          new RoleAssignment({
            id: randomUUID(),
            identityId,
            roleId: 'student',
            assignedAt: new Date(),
          }),
        );
      }
    }

    return {
      identityId,
      email: normalizedEmail,
      displayName: profile.displayName,
      isNewUser: true,
    };
  }
}
