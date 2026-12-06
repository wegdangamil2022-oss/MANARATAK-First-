import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import {
  appendUnifiedThreadMessage,
  ensureV9StudentServiceBridgeTables,
  listServiceRequestDeliverables,
} from './V9StudentServiceBridgeStore';

function toIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toISOString();
}

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function normalizeArabicSearchText(input: string): string {
  return input
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '') // Arabic diacritics & tatweel
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ')
    .trim();
}

const ensuredComplianceClients = new WeakSet<object>();

export async function ensureV9ComplianceTables(prisma: PrismaClient): Promise<void> {
  await ensureV9StudentServiceBridgeTables(prisma);
  if (ensuredComplianceClients.has(prisma)) return;

  const statements = [
    `ALTER TABLE "SessionRecord" ADD COLUMN IF NOT EXISTS "userAgent" TEXT, ADD COLUMN IF NOT EXISTS "deviceLabel" TEXT, ADD COLUMN IF NOT EXISTS "ipAddress" TEXT, ADD COLUMN IF NOT EXISTS "lastSeenAt" TIMESTAMP(3)`,
    `CREATE TABLE IF NOT EXISTS "StudentEmailChangeRequestRecord" ("id" TEXT NOT NULL, "identityId" TEXT NOT NULL, "currentEmail" TEXT NOT NULL, "newEmail" TEXT NOT NULL, "tokenHash" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING', "expiresAt" TIMESTAMP(3) NOT NULL, "confirmedAt" TIMESTAMP(3), "cancelledAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "StudentEmailChangeRequestRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "StudentEmailChangeRequestRecord_tokenHash_key" ON "StudentEmailChangeRequestRecord"("tokenHash")`,
    `CREATE TABLE IF NOT EXISTS "StudentMfaRecoveryCodeRecord" ("id" TEXT NOT NULL, "identityId" TEXT NOT NULL, "codeHash" TEXT NOT NULL, "usedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "StudentMfaRecoveryCodeRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE TABLE IF NOT EXISTS "StudentPrivacyRequestRecord" ("id" TEXT NOT NULL, "studentReferenceId" TEXT NOT NULL, "requestKind" TEXT NOT NULL, "status" TEXT NOT NULL DEFAULT 'PENDING', "reason" TEXT, "policyAcknowledged" BOOLEAN NOT NULL DEFAULT false, "activeObligationsSnapshot" JSONB, "exportPayload" JSONB, "downloadTokenHash" TEXT, "expiresAt" TIMESTAMP(3), "completedAt" TIMESTAMP(3), "cancelledAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "StudentPrivacyRequestRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE TABLE IF NOT EXISTS "StudentDocumentRecord" ("id" TEXT NOT NULL, "studentReferenceId" TEXT NOT NULL, "assetId" TEXT, "sourceKind" TEXT NOT NULL DEFAULT 'UPLOAD', "sourceReferenceId" TEXT, "documentType" TEXT NOT NULL, "title" TEXT NOT NULL, "originalFilename" TEXT, "mimeType" TEXT, "byteSize" INTEGER, "relationType" TEXT NOT NULL DEFAULT 'ORIGINAL', "relatedDocumentId" TEXT, "replacesDocumentId" TEXT, "version" INTEGER NOT NULL DEFAULT 1, "isActiveVersion" BOOLEAN NOT NULL DEFAULT true, "language" TEXT, "issuingAuthority" TEXT, "issuedAt" TIMESTAMP(3), "expiresAt" TIMESTAMP(3), "scanStatus" TEXT NOT NULL DEFAULT 'CLEAN', "verificationStatus" TEXT NOT NULL DEFAULT 'UNVERIFIED', "verificationNotes" TEXT, "verifiedBy" TEXT, "verifiedAt" TIMESTAMP(3), "metadata" JSONB, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "archivedAt" TIMESTAMP(3), CONSTRAINT "StudentDocumentRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE TABLE IF NOT EXISTS "StudentDocumentUsageRecord" ("id" TEXT NOT NULL, "documentId" TEXT NOT NULL, "documentVersion" INTEGER NOT NULL DEFAULT 1, "assetIdSnapshot" TEXT, "studentReferenceId" TEXT NOT NULL, "targetKind" TEXT NOT NULL, "targetId" TEXT NOT NULL, "targetLabel" TEXT, "requirementKey" TEXT, "requirementLabel" TEXT, "purpose" TEXT NOT NULL, "authorizedAudience" TEXT NOT NULL DEFAULT 'MANARATAK_REVIEW_TEAM', "consentGrantedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "consentRevokedAt" TIMESTAMP(3), "reviewStatus" TEXT NOT NULL DEFAULT 'PENDING', "reviewReason" TEXT, "reviewedBy" TEXT, "reviewedAt" TIMESTAMP(3), "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "StudentDocumentUsageRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE TABLE IF NOT EXISTS "ServiceRequestSubItemRecord" ("id" TEXT NOT NULL, "parentRequestId" TEXT NOT NULL, "studentReferenceId" TEXT NOT NULL, "serviceId" TEXT NOT NULL, "serviceTitle" TEXT NOT NULL, "requirementKey" TEXT, "status" TEXT NOT NULL DEFAULT 'REQUESTED', "assignedStaffId" TEXT, "manaratakFeeMinor" INTEGER NOT NULL DEFAULT 0, "externalFeeMinor" INTEGER NOT NULL DEFAULT 0, "currencyCode" TEXT NOT NULL DEFAULT 'USD', "pricingMode" TEXT NOT NULL DEFAULT 'QUOTE_REQUIRED', "deliverableId" TEXT, "linkedDocumentId" TEXT, "notes" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ServiceRequestSubItemRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE TABLE IF NOT EXISTS "ServiceRequestQuoteRecord" ("id" TEXT NOT NULL, "requestId" TEXT NOT NULL, "studentReferenceId" TEXT NOT NULL, "version" INTEGER NOT NULL DEFAULT 1, "status" TEXT NOT NULL DEFAULT 'PROPOSED', "currencyCode" TEXT NOT NULL DEFAULT 'USD', "manaratakFeeMinor" INTEGER NOT NULL DEFAULT 0, "externalFeeMinor" INTEGER NOT NULL DEFAULT 0, "totalMinor" INTEGER NOT NULL DEFAULT 0, "lineItems" JSONB NOT NULL, "notes" TEXT, "proposedBy" TEXT NOT NULL, "proposedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "decidedAt" TIMESTAMP(3), "decisionNote" TEXT, "expiresAt" TIMESTAMP(3), CONSTRAINT "ServiceRequestQuoteRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE TABLE IF NOT EXISTS "ServiceRequestApplicationLinkRecord" ("id" TEXT NOT NULL, "serviceRequestId" TEXT NOT NULL, "trackerId" TEXT NOT NULL, "studentReferenceId" TEXT NOT NULL, "opportunityKind" TEXT NOT NULL DEFAULT 'SCHOLARSHIP', "opportunityId" TEXT, "cycleId" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ServiceRequestApplicationLinkRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "ServiceRequestApplicationLinkRecord_serviceRequestId_key" ON "ServiceRequestApplicationLinkRecord"("serviceRequestId")`,
    `CREATE TABLE IF NOT EXISTS "ServiceRequestDraftRecord" ("id" TEXT NOT NULL, "studentReferenceId" TEXT NOT NULL, "serviceKey" TEXT, "sourceType" TEXT, "sourceId" TEXT, "step" INTEGER NOT NULL DEFAULT 1, "payload" JSONB NOT NULL, "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ServiceRequestDraftRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE TABLE IF NOT EXISTS "ServiceRequestRequirementReviewRecord" ("id" TEXT NOT NULL, "requestId" TEXT NOT NULL, "studentReferenceId" TEXT NOT NULL, "requirementKey" TEXT NOT NULL, "requirementLabel" TEXT NOT NULL, "requirementSource" TEXT NOT NULL DEFAULT 'SERVICE', "required" BOOLEAN NOT NULL DEFAULT true, "documentId" TEXT, "assetId" TEXT, "status" TEXT NOT NULL DEFAULT 'MISSING', "reviewReason" TEXT, "reviewedBy" TEXT, "reviewedAt" TIMESTAMP(3), "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP, CONSTRAINT "ServiceRequestRequirementReviewRecord_pkey" PRIMARY KEY ("id"))`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "ServiceRequestRequirementReviewRecord_requestId_requirementKey_key" ON "ServiceRequestRequirementReviewRecord"("requestId", "requirementKey")`,
    `ALTER TABLE "StudentApplicationTracker" ADD COLUMN IF NOT EXISTS "opportunityKind" TEXT NOT NULL DEFAULT 'SCHOLARSHIP', ADD COLUMN IF NOT EXISTS "opportunityTitle" TEXT`,
    `CREATE INDEX IF NOT EXISTS "StudentApplicationTracker_student_opportunityKind_status_idx" ON "StudentApplicationTracker"("studentReferenceId", "opportunityKind", "status")`,
    `ALTER TABLE "ServiceRequestApplicationLinkRecord" ADD COLUMN IF NOT EXISTS "opportunityTitle" TEXT`,
    `ALTER TABLE "ServiceRequestSubItemRecord" ADD COLUMN IF NOT EXISTS "requirementKeyNormalized" TEXT NOT NULL DEFAULT ''`,
    `CREATE UNIQUE INDEX IF NOT EXISTS "ServiceRequestSubItemRecord_parent_service_req_key" ON "ServiceRequestSubItemRecord"("parentRequestId", "serviceId", "requirementKeyNormalized")`,
  ];

  for (const sql of statements) {
    await prisma.$executeRawUnsafe(sql).catch(() => {});
  }
  ensuredComplianceClients.add(prisma);
}

async function recomputeUnreadStat(prisma: PrismaClient, studentId: string): Promise<void> {
  try {
    const unread = await prisma.studentNotificationProjection.count({
      where: { studentReferenceId: studentId, readAt: null },
    });
    await prisma.studentPersonalStatistics.updateMany({
      where: { studentReferenceId: studentId },
      data: { unreadNotifications: unread },
    });
  } catch {
    // Non-fatal stats projection update
  }
}

export async function emitSecurityNotification(
  prisma: PrismaClient,
  input: {
    studentId: string;
    eventKey: string;
    title: string;
    message: string;
    actionUrl?: string;
  },
): Promise<{ id: string }> {
  const id = randomUUID();
  const sourceEventId = `security:${input.studentId}:${input.eventKey}:${id.slice(0, 8)}`;
  await prisma.studentNotificationProjection.create({
    data: {
      id,
      studentReferenceId: input.studentId,
      category: 'SECURITY',
      title: input.title,
      message: input.message,
      actionUrl: input.actionUrl ?? '/student?tab=settings&section=SECURITY',
      sourceEventId,
      occurredAt: new Date(),
    },
  });
  await recomputeUnreadStat(prisma, input.studentId);
  return { id };
}

// ============================================================================
// 1. ACCOUNT, IDENTITY, SECURITY & SESSIONS (Clauses 38-39)
// ============================================================================

export async function getAccountSecurityOverview(
  prisma: PrismaClient,
  studentId: string,
  currentSessionId?: string | null,
) {
  await ensureV9ComplianceTables(prisma);
  const now = new Date();
  const [user, workspace, credentials, sessions, pendingEmailReq, recoveryCodesCount, securityAlerts] =
    await Promise.all([
      prisma.userRecord.findUnique({ where: { identityId: studentId } }),
      prisma.studentWorkspace.findUnique({
        where: { studentReferenceId: studentId },
        select: { displayName: true, version: true, metadata: true },
      }),
      prisma.credentialRecord.findMany({
        where: { identityId: studentId, disabled: false },
        select: { type: true, createdAt: true, updatedAt: true },
      }),
      prisma.sessionRecord.findMany({
        where: { identityId: studentId, revokedAt: null, expiresAt: { gt: now } },
        orderBy: { updatedAt: 'desc' },
        take: 25,
      }),
      prisma.studentEmailChangeRequestRecord.findFirst({
        where: { identityId: studentId, status: 'PENDING', expiresAt: { gt: now } },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.studentMfaRecoveryCodeRecord.count({
        where: { identityId: studentId, usedAt: null },
      }),
      prisma.studentNotificationProjection.findMany({
        where: { studentReferenceId: studentId, category: 'SECURITY' },
        orderBy: { occurredAt: 'desc' },
        take: 10,
      }),
    ]);

  const credTypes = new Set(credentials.map((c) => c.type.toLowerCase()));
  const hasPassword = credTypes.has('password');
  const hasGoogle = credTypes.has('google');
  const mfaEnabled = credTypes.has('totp');

  return {
    studentId,
    displayName: (workspace?.displayName || user?.displayName || '').trim() || null,
    primaryEmail: user?.primaryEmail ?? null,
    isEmailVerified: Boolean(user?.isEmailVerified),
    primaryPhone: user?.primaryPhone ?? null,
    isPhoneVerified: Boolean(user?.isPhoneVerified),
    pendingEmailChange: pendingEmailReq
      ? {
          id: pendingEmailReq.id,
          newEmail: pendingEmailReq.newEmail,
          expiresAt: toIso(pendingEmailReq.expiresAt),
          createdAt: toIso(pendingEmailReq.createdAt),
        }
      : null,
    loginMethods: {
      hasPassword,
      hasGoogle,
      isGoogleOnly: hasGoogle && !hasPassword,
      canUnlinkGoogle: hasGoogle && hasPassword,
    },
    mfa: {
      enabled: mfaEnabled,
      recoveryCodesRemaining: recoveryCodesCount,
    },
    sessions: sessions.map((s) => ({
      id: s.id,
      familyId: s.familyId,
      sessionPolicy: s.sessionPolicy ?? 'STANDARD',
      deviceLabel: s.deviceLabel || (s.id === currentSessionId ? 'الجهاز الحالي' : 'جلسة نشطة'),
      userAgent: s.userAgent ?? null,
      ipAddress: s.ipAddress ?? null,
      createdAt: toIso(s.createdAt),
      lastSeenAt: toIso(s.lastSeenAt ?? s.updatedAt),
      expiresAt: toIso(s.expiresAt),
      absoluteExpiresAt: toIso(s.absoluteExpiresAt),
      isCurrent: Boolean(currentSessionId && s.id === currentSessionId),
    })),
    securityAlerts: securityAlerts.map((a) => ({
      id: a.id,
      title: a.title,
      message: a.message,
      occurredAt: toIso(a.occurredAt),
      readAt: toIso(a.readAt),
    })),
  };
}

export async function updateStudentPhone(
  prisma: PrismaClient,
  studentId: string,
  rawPhone: string | null,
) {
  await ensureV9ComplianceTables(prisma);
  const cleaned = rawPhone ? rawPhone.replace(/[\s()-]/g, '').trim() : null;
  if (cleaned && !/^\+[1-9]\d{6,14}$/.test(cleaned)) {
    throw new Error('STUDENT_PHONE_FORMAT_INVALID');
  }
  await prisma.userRecord.updateMany({
    where: { identityId: studentId },
    data: {
      primaryPhone: cleaned,
      isPhoneVerified: false,
    },
  });
  return {
    primaryPhone: cleaned,
    isPhoneVerified: false,
  };
}

export async function requestStudentEmailChange(
  prisma: PrismaClient,
  input: {
    studentId: string;
    newEmail: string;
  },
): Promise<{
  requestId: string;
  pendingEmail: string;
  expiresAt: string;
  verificationCode: string;
}> {
  await ensureV9ComplianceTables(prisma);
  const normalized = input.newEmail.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized) || normalized.length > 255) {
    throw new Error('EMAIL_CHANGE_INVALID_EMAIL');
  }
  const user = await prisma.userRecord.findUnique({ where: { identityId: input.studentId } });
  if (!user) throw new Error('IDENTITY_NOT_FOUND');
  if (user.primaryEmail.toLowerCase() === normalized) {
    throw new Error('EMAIL_CHANGE_SAME_AS_CURRENT');
  }

  // Check collision without leaking details about another user
  const collision = await prisma.userRecord.findUnique({
    where: { primaryEmail: normalized },
    select: { identityId: true },
  });
  if (collision) {
    throw new Error('EMAIL_CHANGE_UNAVAILABLE');
  }

  const now = new Date();
  await prisma.studentEmailChangeRequestRecord.updateMany({
    where: { identityId: input.studentId, status: 'PENDING' },
    data: { status: 'CANCELLED', cancelledAt: now },
  });

  // 6-digit numeric verification code + random nonce hashed with SHA-256
  const code = String(100000 + (randomBytes(4).readUInt32BE(0) % 900000));
  const tokenHash = sha256Hex(`email-change:${input.studentId}:${normalized}:${code}`);
  const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
  const id = randomUUID();

  await prisma.studentEmailChangeRequestRecord.create({
    data: {
      id,
      identityId: input.studentId,
      currentEmail: user.primaryEmail,
      newEmail: normalized,
      tokenHash,
      status: 'PENDING',
      expiresAt,
    },
  });

  await emitSecurityNotification(prisma, {
    studentId: input.studentId,
    eventKey: 'email-change-requested',
    title: 'طلب تغيير البريد الإلكتروني',
    message: `تم تسجيل طلب تغيير البريد الإلكتروني إلى ${normalized}. يبقى بريدك الحالي فعالاً حتى تأكيد البريد الجديد.`,
  });

  return {
    requestId: id,
    pendingEmail: normalized,
    expiresAt: expiresAt.toISOString(),
    verificationCode: code,
  };
}

export async function confirmStudentEmailChange(
  prisma: PrismaClient,
  input: { studentId: string; code: string },
): Promise<{ primaryEmail: string; isEmailVerified: boolean }> {
  await ensureV9ComplianceTables(prisma);
  const cleanCode = input.code.trim();
  const pending = await prisma.studentEmailChangeRequestRecord.findFirst({
    where: { identityId: input.studentId, status: 'PENDING', expiresAt: { gt: new Date() } },
    orderBy: { createdAt: 'desc' },
  });
  if (!pending) throw new Error('EMAIL_CHANGE_REQUEST_NOT_FOUND');

  const expectedHash = sha256Hex(`email-change:${input.studentId}:${pending.newEmail}:${cleanCode}`);
  if (expectedHash !== pending.tokenHash) {
    throw new Error('EMAIL_CHANGE_CODE_INVALID');
  }

  const collision = await prisma.userRecord.findUnique({
    where: { primaryEmail: pending.newEmail },
    select: { identityId: true },
  });
  if (collision && collision.identityId !== input.studentId) {
    throw new Error('EMAIL_CHANGE_UNAVAILABLE');
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.userRecord.update({
      where: { identityId: input.studentId },
      data: {
        primaryEmail: pending.newEmail,
        isEmailVerified: true,
      },
    });
    await tx.studentEmailChangeRequestRecord.update({
      where: { id: pending.id },
      data: { status: 'CONFIRMED', confirmedAt: now },
    });
  });

  await emitSecurityNotification(prisma, {
    studentId: input.studentId,
    eventKey: 'email-changed',
    title: 'تم تحديث البريد الإلكتروني بنجاح',
    message: `تم اعتماد البريد الإلكتروني الجديد ${pending.newEmail} مع الحفاظ على معرف حسابك وجميع طلباتك ومحادثتك.`,
  });

  return { primaryEmail: pending.newEmail, isEmailVerified: true };
}

export async function cancelStudentEmailChange(
  prisma: PrismaClient,
  studentId: string,
): Promise<{ cancelled: boolean }> {
  await ensureV9ComplianceTables(prisma);
  const res = await prisma.studentEmailChangeRequestRecord.updateMany({
    where: { identityId: studentId, status: 'PENDING' },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
  });
  return { cancelled: res.count > 0 };
}

export async function setPasswordForGoogleOnlyAccount(
  prisma: PrismaClient,
  input: { studentId: string; passwordHash: string },
): Promise<{ passwordSet: boolean }> {
  await ensureV9ComplianceTables(prisma);
  const existing = await prisma.credentialRecord.findFirst({
    where: { identityId: input.studentId, type: 'password', disabled: false },
  });
  if (existing) {
    throw new Error('PASSWORD_ALREADY_CONFIGURED');
  }
  await prisma.credentialRecord.upsert({
    where: { identityId_type: { identityId: input.studentId, type: 'password' } },
    update: { passwordHash: input.passwordHash, disabled: false },
    create: {
      id: randomUUID(),
      identityId: input.studentId,
      type: 'password',
      passwordHash: input.passwordHash,
      disabled: false,
    },
  });
  await emitSecurityNotification(prisma, {
    studentId: input.studentId,
    eventKey: 'password-added',
    title: 'تمت إضافة كلمة مرور لحسابك',
    message: 'يمكنك الآن تسجيل الدخول بالبريد وكلمة المرور بالإضافة إلى Google.',
  });
  return { passwordSet: true };
}

export async function unlinkGoogleLoginMethod(
  prisma: PrismaClient,
  studentId: string,
): Promise<{ unlinked: boolean }> {
  await ensureV9ComplianceTables(prisma);
  const creds = await prisma.credentialRecord.findMany({
    where: { identityId: studentId, disabled: false, type: { in: ['password', 'google'] } },
  });
  const hasPassword = creds.some((c) => c.type === 'password');
  const hasGoogle = creds.some((c) => c.type === 'google');
  if (!hasGoogle) throw new Error('GOOGLE_METHOD_NOT_LINKED');
  // Clause 39: NEVER allow disconnecting the last valid login method
  if (!hasPassword) throw new Error('CANNOT_REMOVE_LAST_LOGIN_METHOD');

  await prisma.credentialRecord.updateMany({
    where: { identityId: studentId, type: 'google' },
    data: { disabled: true },
  });
  await emitSecurityNotification(prisma, {
    studentId,
    eventKey: 'google-unlinked',
    title: 'تم فصل تسجيل الدخول عبر Google',
    message: 'تم فصل ارتباط حساب Google. يظل تسجيل الدخول متاحاً عبر البريد وكلمة المرور.',
  });
  return { unlinked: true };
}

export async function revokeStudentSession(
  prisma: PrismaClient,
  studentId: string,
  sessionId: string,
): Promise<{ revoked: boolean }> {
  await ensureV9ComplianceTables(prisma);
  const target = await prisma.sessionRecord.findFirst({
    where: { id: sessionId, identityId: studentId, revokedAt: null },
    select: { id: true, familyId: true },
  });
  if (!target) return { revoked: false };
  const res = await prisma.sessionRecord.updateMany({
    where: {
      identityId: studentId,
      revokedAt: null,
      OR: [{ id: target.id }, { familyId: target.familyId }],
    },
    data: { revokedAt: new Date() },
  });
  if (res.count > 0) {
    await emitSecurityNotification(prisma, {
      studentId,
      eventKey: 'session-revoked',
      title: 'تم إنهاء جلسة نشطة',
      message: 'تم إنهاء إحدى الجلسات المرتبطة بحسابك بناءً على طلبك.',
    });
  }
  return { revoked: res.count > 0 };
}

export async function revokeOtherStudentSessions(
  prisma: PrismaClient,
  studentId: string,
  currentSessionId: string | null | undefined,
): Promise<{ revokedCount: number }> {
  await ensureV9ComplianceTables(prisma);
  const current = currentSessionId
    ? await prisma.sessionRecord.findFirst({
        where: { id: currentSessionId, identityId: studentId },
        select: { familyId: true },
      })
    : null;
  const res = await prisma.sessionRecord.updateMany({
    where: {
      identityId: studentId,
      revokedAt: null,
      ...(current?.familyId
        ? { familyId: { not: current.familyId } }
        : currentSessionId
          ? { id: { not: currentSessionId } }
          : {}),
    },
    data: { revokedAt: new Date() },
  });
  if (res.count > 0) {
    await emitSecurityNotification(prisma, {
      studentId,
      eventKey: 'other-sessions-revoked',
      title: 'تم إنهاء جميع الجلسات الأخرى',
      message: `تم إنهاء ${res.count} جلسة نشطة على الأجهزة الأخرى بنجاح.`,
    });
  }
  return { revokedCount: res.count };
}

export async function regenerateMfaRecoveryCodes(
  prisma: PrismaClient,
  studentId: string,
): Promise<{ codes: string[] }> {
  await ensureV9ComplianceTables(prisma);
  const plainCodes: string[] = [];
  for (let i = 0; i < 8; i += 1) {
    const raw = randomBytes(5).toString('hex').toUpperCase();
    plainCodes.push(`${raw.slice(0, 5)}-${raw.slice(5, 10)}`);
  }
  await prisma.$transaction(async (tx) => {
    await tx.studentMfaRecoveryCodeRecord.deleteMany({ where: { identityId: studentId } });
    await tx.studentMfaRecoveryCodeRecord.createMany({
      data: plainCodes.map((code) => ({
        id: randomUUID(),
        identityId: studentId,
        codeHash: sha256Hex(`mfa-recovery:${studentId}:${code}`),
      })),
    });
  });
  await emitSecurityNotification(prisma, {
    studentId,
    eventKey: 'mfa-recovery-regenerated',
    title: 'تم إصدار رموز استرداد جديدة للتحقق بخطوتين',
    message: 'تم إنشاء 8 رموز استرداد جديدة وإلغاء الرموز السابقة. احتفظ بها في مكان آمن.',
  });
  return { codes: plainCodes };
}

// ============================================================================
// 2. PRIVACY, DATA EXPORT, DELETION & DOCUMENT SHARING (Clauses 42-43)
// ============================================================================

export async function patchStudentPrivacyConsent(
  prisma: PrismaClient,
  input: {
    studentId: string;
    expectedVersion: number;
    purpose: string;
    partial: Partial<{
      retainSearchHistory: boolean;
      allowPersonalization: boolean;
      allowProductAnalytics: boolean;
      publicProfileEnabled: boolean;
    }>;
  },
) {
  return prisma.$transaction(async (tx) => {
    const ws = await tx.studentWorkspace.findUnique({
      where: { studentReferenceId: input.studentId },
    });
    if (!ws) throw new Error('STUDENT_WORKSPACE_PROVISIONING_PENDING');
    if (ws.version !== input.expectedVersion) throw new Error('STUDENT_WORKSPACE_VERSION_CONFLICT');
    const current = (ws.privacyPreferences ?? {}) as Record<string, boolean>;
    const before = {
      retainSearchHistory: Boolean(current.retainSearchHistory),
      allowPersonalization: Boolean(current.allowPersonalization),
      allowProductAnalytics: Boolean(current.allowProductAnalytics),
      publicProfileEnabled: false,
    };
    const after = {
      retainSearchHistory:
        input.partial.retainSearchHistory !== undefined
          ? input.partial.retainSearchHistory
          : before.retainSearchHistory,
      allowPersonalization:
        input.partial.allowPersonalization !== undefined
          ? input.partial.allowPersonalization
          : before.allowPersonalization,
      allowProductAnalytics:
        input.partial.allowProductAnalytics !== undefined
          ? input.partial.allowProductAnalytics
          : before.allowProductAnalytics,
      publicProfileEnabled: false, // Clause 42: private by default
    };
    const changedFields = Object.keys(after).filter(
      (k) => before[k as keyof typeof before] !== after[k as keyof typeof after],
    );
    const updated = await tx.studentWorkspace.update({
      where: { studentReferenceId: input.studentId },
      data: {
        privacyPreferences: after,
        version: { increment: 1 },
        lastActiveAt: new Date(),
      },
    });
    const decisionId = randomUUID();
    const decidedAt = new Date();
    await tx.studentPrivacyConsentDecision.create({
      data: {
        id: decisionId,
        studentReferenceId: input.studentId,
        workspaceVersion: updated.version,
        actorId: input.studentId,
        actorType: 'USER',
        purpose: input.purpose,
        source: 'student-workspace-patch-api',
        beforePreferences: before,
        afterPreferences: after,
        changedFields,
        decidedAt,
      },
    });
    return {
      id: decisionId,
      studentReferenceId: input.studentId,
      workspaceVersion: updated.version,
      beforePreferences: before,
      afterPreferences: after,
      changedFields,
      decidedAt: decidedAt.toISOString(),
    };
  });
}

export async function listStudentSearchHistory(
  prisma: PrismaClient,
  studentId: string,
  limit = 20,
) {
  const rows = await prisma.studentSearchHistory.findMany({
    where: { studentReferenceId: studentId },
    orderBy: { searchedAt: 'desc' },
    take: Math.min(50, Math.max(1, limit)),
  });
  return rows.map((r) => ({
    id: r.id,
    query: r.query,
    searchedAt: toIso(r.searchedAt),
  }));
}

export async function listStudentDocumentSharings(prisma: PrismaClient, studentId: string) {
  await ensureV9ComplianceTables(prisma);
  const [usages, bindings] = await Promise.all([
    prisma.studentDocumentUsageRecord.findMany({
      where: { studentReferenceId: studentId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.studentApplicationDocumentBinding.findMany({
      where: { tracker: { studentReferenceId: studentId } },
      include: {
        tracker: { select: { id: true, scholarshipId: true, scholarshipSlug: true, status: true } },
        asset: { select: { id: true, metadata: true } },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    }),
  ]);

  const docIds = Array.from(new Set(usages.map((u) => u.documentId)));
  const docs = docIds.length
    ? await prisma.studentDocumentRecord.findMany({
        where: { id: { in: docIds }, studentReferenceId: studentId },
        select: { id: true, title: true, documentType: true, version: true },
      })
    : [];
  const docById = new Map(docs.map((d) => [d.id, d]));

  const items = [
    ...usages.map((u) => {
      const doc = docById.get(u.documentId);
      return {
        id: u.id,
        shareKind: 'DOCUMENT_USAGE' as const,
        documentId: u.documentId,
        documentTitle: doc?.title ?? u.requirementLabel ?? 'مستند',
        documentVersion: u.documentVersion,
        targetKind: u.targetKind,
        targetId: u.targetId,
        targetLabel: u.targetLabel ?? u.targetId,
        requirementLabel: u.requirementLabel ?? null,
        purpose: u.purpose,
        authorizedAudience: u.authorizedAudience,
        consentGrantedAt: toIso(u.consentGrantedAt),
        consentRevokedAt: toIso(u.consentRevokedAt),
        active: !u.consentRevokedAt,
        reviewStatus: u.reviewStatus,
      };
    }),
    ...bindings.map((b) => {
      const meta = (b.asset?.metadata ?? {}) as Record<string, unknown>;
      return {
        id: b.id,
        shareKind: 'APPLICATION_BINDING' as const,
        documentId: b.assetId,
        documentTitle:
          typeof meta.originalFilename === 'string' ? meta.originalFilename : b.requirementId,
        documentVersion: 1,
        targetKind: 'APPLICATION_TRACKER',
        targetId: b.trackerId,
        targetLabel: b.tracker?.scholarshipSlug || b.tracker?.scholarshipId || b.trackerId,
        requirementLabel: b.requirementId,
        purpose: 'مراجعة مستندات التقديم الأكاديمي',
        authorizedAudience: 'فريق مراجعة التقديمات — منارتك',
        consentGrantedAt: toIso(b.reviewConsentGrantedAt ?? b.consentGrantedAt),
        consentRevokedAt: b.reviewConsentUntil && b.reviewConsentUntil <= new Date()
          ? toIso(b.reviewConsentUntil)
          : null,
        active: Boolean(b.reviewConsentGrantedAt && (!b.reviewConsentUntil || b.reviewConsentUntil > new Date())),
        reviewStatus:
          (b.attestation as Record<string, unknown> | null)?.status
            ? String((b.attestation as Record<string, unknown>).status)
            : 'PENDING',
      };
    }),
  ];

  return items;
}

export async function revokeStudentDocumentSharing(
  prisma: PrismaClient,
  studentId: string,
  shareId: string,
  shareKind: 'DOCUMENT_USAGE' | 'APPLICATION_BINDING',
): Promise<{ revoked: boolean }> {
  await ensureV9ComplianceTables(prisma);
  const now = new Date();
  if (shareKind === 'DOCUMENT_USAGE') {
    const res = await prisma.studentDocumentUsageRecord.updateMany({
      where: { id: shareId, studentReferenceId: studentId, consentRevokedAt: null },
      data: { consentRevokedAt: now },
    });
    return { revoked: res.count > 0 };
  }
  const binding = await prisma.studentApplicationDocumentBinding.findFirst({
    where: { id: shareId, tracker: { studentReferenceId: studentId } },
    select: { id: true },
  });
  if (!binding) return { revoked: false };
  await prisma.studentApplicationDocumentBinding.update({
    where: { id: binding.id },
    data: { reviewConsentGrantedAt: null, reviewConsentUntil: now },
  });
  return { revoked: true };
}

export async function createStudentDataExportRequest(prisma: PrismaClient, studentId: string) {
  await ensureV9ComplianceTables(prisma);
  const [
    user,
    workspace,
    savedItems,
    collections,
    trackers,
    documents,
    requests,
    subItems,
    courses,
    certificates,
    searchHistory,
    supportCases,
  ] = await Promise.all([
    prisma.userRecord.findUnique({
      where: { identityId: studentId },
      select: {
        displayName: true,
        primaryEmail: true,
        isEmailVerified: true,
        primaryPhone: true,
        isPhoneVerified: true,
        preferredLanguage: true,
        timeZone: true,
      },
    }),
    prisma.studentWorkspace.findUnique({
      where: { studentReferenceId: studentId },
      select: {
        displayName: true,
        preferredLanguage: true,
        timezone: true,
        theme: true,
        notificationMatrix: true,
        privacyPreferences: true,
        accessibilityPreferences: true,
        metadata: true,
        createdAt: true,
        updatedAt: true,
      },
    }),
    prisma.studentSavedItem.findMany({
      where: { studentReferenceId: studentId },
      select: { entityType: true, entityId: true, entitySlug: true, displayName: true, savedAt: true },
    }),
    prisma.studentSavedCollection.findMany({
      where: { studentReferenceId: studentId },
      select: { id: true, name: true, description: true, createdAt: true },
    }),
    prisma.studentApplicationTracker.findMany({
      where: { studentReferenceId: studentId },
      select: { id: true, scholarshipId: true, scholarshipSlug: true, stage: true, status: true, deadlineAt: true, createdAt: true },
    }),
    prisma.studentDocumentRecord.findMany({
      where: { studentReferenceId: studentId },
      select: { id: true, documentType: true, title: true, version: true, relationType: true, language: true, expiresAt: true, verificationStatus: true, createdAt: true },
    }),
    prisma.serviceRequestRecord.findMany({
      where: { studentReferenceId: studentId },
      select: { id: true, publicId: true, serviceId: true, status: true, createdAt: true, updatedAt: true, completedAt: true },
    }),
    prisma.serviceRequestSubItemRecord.findMany({
      where: { studentReferenceId: studentId },
      select: { id: true, parentRequestId: true, serviceTitle: true, status: true, currencyCode: true, manaratakFeeMinor: true, externalFeeMinor: true },
    }),
    prisma.studentLearningProjection.findMany({
      where: { studentReferenceId: studentId },
      select: { courseId: true, courseName: true, status: true, progressPercentage: true },
    }),
    prisma.studentCertificateReadProjection.findMany({
      where: { studentReferenceId: studentId },
      select: { certificateId: true, courseDisplayName: true, serialNumber: true, status: true, issuedAt: true },
    }),
    prisma.studentSearchHistory.findMany({
      where: { studentReferenceId: studentId },
      select: { query: true, searchedAt: true },
      orderBy: { searchedAt: 'desc' },
      take: 100,
    }),
    prisma.studentSupportCaseRecord.findMany({
      where: { studentId },
      select: { id: true },
    }),
  ]);

  const caseIds = supportCases.map((c) => c.id);
  // Clause 42: Strictly PUBLIC messages only — NEVER internal staff notes or auth secrets
  const publicMessages = caseIds.length
    ? await prisma.studentSupportMessageRecord.findMany({
        where: { caseId: { in: caseIds }, visibility: 'PUBLIC' },
        select: { id: true, authorKind: true, body: true, createdAt: true },
        orderBy: { createdAt: 'asc' },
        take: 500,
      })
    : [];

  const exportPayload = {
    exportedAt: new Date().toISOString(),
    policyNotice: 'نسخة بيانات شخصية مصرح بها للطالب — مستثنى منها أسرار المصادقة والملاحظات الإدارية الداخلية وبيانات الأطراف الأخرى.',
    account: user,
    workspace,
    savedItems,
    collections,
    applicationTrackers: trackers,
    documents,
    serviceRequests: requests,
    subServiceItems: subItems,
    courses,
    certificates,
    searchHistory,
    publicMessages,
  };

  const now = new Date();
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  const id = randomUUID();
  const created = await prisma.studentPrivacyRequestRecord.create({
    data: {
      id,
      studentReferenceId: studentId,
      requestKind: 'DATA_EXPORT',
      status: 'READY',
      policyAcknowledged: true,
      exportPayload: exportPayload as any,
      expiresAt,
      completedAt: now,
    },
  });

  await emitSecurityNotification(prisma, {
    studentId,
    eventKey: 'data-export-ready',
    title: 'نسخة بياناتك الشخصية جاهزة للتنزيل',
    message: 'تم تجهيز نسخة آمنة من بياناتك الشخصية وهي متاحة للتنزيل لمدة 7 أيام من صفحة الخصوصية والبيانات.',
    actionUrl: '/student?tab=settings&section=PRIVACY',
  });

  return {
    id: created.id,
    requestKind: created.requestKind,
    status: created.status,
    expiresAt: toIso(created.expiresAt),
    createdAt: toIso(created.createdAt),
    completedAt: toIso(created.completedAt),
  };
}

export async function getStudentDataExportDownload(
  prisma: PrismaClient,
  studentId: string,
  requestId: string,
) {
  await ensureV9ComplianceTables(prisma);
  const row = await prisma.studentPrivacyRequestRecord.findFirst({
    where: {
      id: requestId,
      studentReferenceId: studentId,
      requestKind: 'DATA_EXPORT',
      status: 'READY',
    },
  });
  if (!row || !row.exportPayload) throw new Error('DATA_EXPORT_NOT_FOUND');
  if (row.expiresAt && row.expiresAt <= new Date()) throw new Error('DATA_EXPORT_EXPIRED');
  return row.exportPayload;
}

export async function createStudentAccountDeletionRequest(
  prisma: PrismaClient,
  input: { studentId: string; reason?: string; policyAcknowledged: boolean },
) {
  await ensureV9ComplianceTables(prisma);
  if (!input.policyAcknowledged) throw new Error('DELETION_POLICY_ACK_REQUIRED');

  const existing = await prisma.studentPrivacyRequestRecord.findFirst({
    where: {
      studentReferenceId: input.studentId,
      requestKind: 'ACCOUNT_DELETION',
      status: 'PENDING',
    },
  });
  if (existing) {
    return {
      id: existing.id,
      requestKind: existing.requestKind,
      status: existing.status,
      reason: existing.reason,
      activeObligationsSnapshot: existing.activeObligationsSnapshot,
      createdAt: toIso(existing.createdAt),
      alreadyPending: true,
    };
  }

  const [activeServicesCount, activeTrackersCount, certificatesCount] = await Promise.all([
    prisma.serviceRequestRecord.count({
      where: {
        studentReferenceId: input.studentId,
        status: { notIn: ['COMPLETED', 'CANCELLED'] },
      },
    }),
    prisma.studentApplicationTracker.count({
      where: { studentReferenceId: input.studentId, status: 'ACTIVE' },
    }),
    prisma.studentCertificateReadProjection.count({
      where: { studentReferenceId: input.studentId },
    }),
  ]);

  const obligations = {
    activeServicesCount,
    activeTrackersCount,
    issuedCertificatesCount: certificatesCount,
    retentionNote:
      'تُراجع الطلبات النشطة والفواتير والشهادات الصادرة وفق سياسة الاحتفاظ القانونية قبل التنفيذ النهائي، ولا يُعد تقديم الطلب مسحاً فورياً غير مدروس.',
  };

  const created = await prisma.studentPrivacyRequestRecord.create({
    data: {
      id: randomUUID(),
      studentReferenceId: input.studentId,
      requestKind: 'ACCOUNT_DELETION',
      status: 'PENDING',
      reason: input.reason?.trim().slice(0, 1000) || null,
      policyAcknowledged: true,
      activeObligationsSnapshot: obligations,
    },
  });

  await emitSecurityNotification(prisma, {
    studentId: input.studentId,
    eventKey: 'account-deletion-requested',
    title: 'تم استلام طلب حذف الحساب',
    message:
      'تم تسجيل طلب حذف حسابك وهو الآن قيد المراجعة وفق سياسة الخصوصية والالتزامات. يمكنك إلغاء الطلب قبل التنفيذ.',
    actionUrl: '/student?tab=settings&section=PRIVACY',
  });

  return {
    id: created.id,
    requestKind: created.requestKind,
    status: created.status,
    reason: created.reason,
    activeObligationsSnapshot: created.activeObligationsSnapshot,
    createdAt: toIso(created.createdAt),
    alreadyPending: false,
  };
}

export async function cancelStudentAccountDeletionRequest(
  prisma: PrismaClient,
  studentId: string,
  requestId: string,
) {
  await ensureV9ComplianceTables(prisma);
  const res = await prisma.studentPrivacyRequestRecord.updateMany({
    where: {
      id: requestId,
      studentReferenceId: studentId,
      requestKind: 'ACCOUNT_DELETION',
      status: 'PENDING',
    },
    data: { status: 'CANCELLED', cancelledAt: new Date() },
  });
  return { cancelled: res.count > 0 };
}

export async function listStudentPrivacyRequests(prisma: PrismaClient, studentId: string) {
  await ensureV9ComplianceTables(prisma);
  const rows = await prisma.studentPrivacyRequestRecord.findMany({
    where: { studentReferenceId: studentId },
    orderBy: { createdAt: 'desc' },
    take: 20,
    select: {
      id: true,
      requestKind: true,
      status: true,
      reason: true,
      activeObligationsSnapshot: true,
      expiresAt: true,
      completedAt: true,
      cancelledAt: true,
      createdAt: true,
    },
  });
  return rows.map((r) => ({
    id: r.id,
    requestKind: r.requestKind,
    status: r.status,
    reason: r.reason,
    activeObligationsSnapshot: r.activeObligationsSnapshot,
    expiresAt: toIso(r.expiresAt),
    completedAt: toIso(r.completedAt),
    cancelledAt: toIso(r.cancelledAt),
    createdAt: toIso(r.createdAt),
  }));
}

// ============================================================================
// 3. SMART DOCUMENTS CENTER (Clause 51)
// ============================================================================

export type DocumentValidityStatus = 'VALID' | 'EXPIRING_SOON' | 'EXPIRED' | 'NO_EXPIRY';

function computeDocumentValidity(expiresAt: Date | null): {
  validityStatus: DocumentValidityStatus;
  daysUntilExpiry: number | null;
} {
  if (!expiresAt) return { validityStatus: 'NO_EXPIRY', daysUntilExpiry: null };
  const diffDays = Math.ceil((expiresAt.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
  if (diffDays < 0) return { validityStatus: 'EXPIRED', daysUntilExpiry: diffDays };
  if (diffDays <= 30) return { validityStatus: 'EXPIRING_SOON', daysUntilExpiry: diffDays };
  return { validityStatus: 'VALID', daysUntilExpiry: diffDays };
}

export async function listSmartStudentDocuments(prisma: PrismaClient, studentId: string) {
  await ensureV9ComplianceTables(prisma);
  const [docs, activeAssets, usages, bindings] = await Promise.all([
    prisma.studentDocumentRecord.findMany({
      where: { studentReferenceId: studentId, archivedAt: null },
      orderBy: [{ isActiveVersion: 'desc' }, { updatedAt: 'desc' }],
    }),
    prisma.assetRecord.findMany({
      where: {
        ownerId: studentId,
        ownerType: 'STUDENT',
        lifecycleState: 'ACTIVE',
        deletedAt: null,
        NOT: { reference: { startsWith: 'STUDENT-AVATAR-' } },
      },
      orderBy: { createdAt: 'desc' },
      take: 100,
    }),
    prisma.studentDocumentUsageRecord.findMany({
      where: { studentReferenceId: studentId },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.studentApplicationDocumentBinding.findMany({
      where: { tracker: { studentReferenceId: studentId } },
      include: { tracker: { select: { id: true, scholarshipSlug: true, scholarshipId: true } } },
    }),
  ]);

  // Auto-project any uploaded active student document AssetRecord that isn't registered yet
  const knownAssetIds = new Set(docs.map((d) => d.assetId).filter(Boolean));
  const newlyRegistered = [];
  for (const asset of activeAssets) {
    const meta = (asset.metadata ?? {}) as Record<string, unknown>;
    if (meta.extraMetadata && (meta.extraMetadata as Record<string, unknown>).purpose === 'STUDENT_AVATAR') {
      continue;
    }
    if (knownAssetIds.has(asset.id)) continue;
    const filename =
      typeof meta.originalFilename === 'string' && meta.originalFilename.trim()
        ? meta.originalFilename.trim()
        : asset.reference;
    const created = await prisma.studentDocumentRecord.create({
      data: {
        id: randomUUID(),
        studentReferenceId: studentId,
        assetId: asset.id,
        sourceKind: 'UPLOAD',
        documentType: 'OTHER',
        title: filename,
        originalFilename: filename,
        mimeType: typeof meta.mimeType === 'string' ? meta.mimeType : null,
        byteSize: typeof meta.byteSize === 'number' ? meta.byteSize : null,
        relationType: 'ORIGINAL',
        version: 1,
        isActiveVersion: true,
        scanStatus: 'CLEAN',
        verificationStatus: 'UNVERIFIED',
      },
    });
    newlyRegistered.push(created);
    knownAssetIds.add(asset.id);
  }

  const allDocs = [...newlyRegistered, ...docs];
  const docByIdMap = new Map(allDocs.map((d) => [d.id, d]));

  // Build version lineage chains (via replacesDocumentId) so students can inspect full version history
  const rootOf = (docId: string): string => {
    let cur = docByIdMap.get(docId);
    const visited = new Set<string>();
    while (cur?.replacesDocumentId && !visited.has(cur.id)) {
      visited.add(cur.id);
      const parent = docByIdMap.get(cur.replacesDocumentId);
      if (!parent) break;
      cur = parent;
    }
    return cur?.id ?? docId;
  };
  const versionsByRoot = new Map<string, Array<{ id: string; version: number; title: string; isActiveVersion: boolean; createdAt: string | null; assetId: string | null }>>();
  for (const d of allDocs) {
    const rId = rootOf(d.id);
    const list = versionsByRoot.get(rId) ?? [];
    list.push({
      id: d.id,
      version: d.version,
      title: d.title,
      isActiveVersion: d.isActiveVersion,
      createdAt: toIso(d.createdAt),
      assetId: d.assetId,
    });
    versionsByRoot.set(rId, list);
  }
  for (const list of versionsByRoot.values()) {
    list.sort((a, b) => b.version - a.version);
  }

  const usagesByDoc = new Map<string, typeof usages>();
  for (const u of usages) {
    const arr = usagesByDoc.get(u.documentId) ?? [];
    arr.push(u);
    usagesByDoc.set(u.documentId, arr);
  }
  const bindingsByAsset = new Map<string, typeof bindings>();
  for (const b of bindings) {
    const arr = bindingsByAsset.get(b.assetId) ?? [];
    arr.push(b);
    bindingsByAsset.set(b.assetId, arr);
  }

  // Emit deduplicated expiry alerts for confirmed expiring documents (within 30 days)
  for (const doc of allDocs) {
    if (!doc.isActiveVersion || !doc.expiresAt) continue;
    const { validityStatus, daysUntilExpiry } = computeDocumentValidity(doc.expiresAt);
    if (validityStatus === 'EXPIRING_SOON' || validityStatus === 'EXPIRED') {
      const bucket = doc.expiresAt.toISOString().slice(0, 10);
      const sourceEventId = `doc-expiry:${doc.id}:${validityStatus}:${bucket}`;
      await prisma.studentNotificationProjection
        .upsert({
          where: { sourceEventId },
          update: {},
          create: {
            id: randomUUID(),
            studentReferenceId: studentId,
            category: 'DOCUMENTS',
            title:
              validityStatus === 'EXPIRED'
                ? `انتهت صلاحية المستند: ${doc.title}`
                : `اقترب انتهاء صلاحية المستند: ${doc.title}`,
            message:
              validityStatus === 'EXPIRED'
                ? `انتهت صلاحية «${doc.title}» بتاريخ ${bucket}. يُنصح برفع نسخة محدثة.`
                : `تنتهي صلاحية «${doc.title}» خلال ${daysUntilExpiry} يوماً (${bucket}).`,
            actionUrl: '/student?tab=opportunities&subtab=DOCUMENTS',
            sourceEventId,
            occurredAt: new Date(),
          },
        })
        .catch(() => {});
    }
  }

  return allDocs.map((doc) => {
    const validity = computeDocumentValidity(doc.expiresAt);
    const docUsages = usagesByDoc.get(doc.id) ?? [];
    const assetBindings = doc.assetId ? bindingsByAsset.get(doc.assetId) ?? [] : [];
    const combinedUsages = [
      ...docUsages.map((u) => ({
        id: u.id,
        shareKind: 'DOCUMENT_USAGE' as const,
        targetKind: u.targetKind,
        targetId: u.targetId,
        targetLabel: u.targetLabel ?? u.targetId,
        documentVersion: u.documentVersion,
        requirementLabel: u.requirementLabel ?? null,
        reviewStatus: u.reviewStatus,
        active: !u.consentRevokedAt,
        consentGrantedAt: toIso(u.consentGrantedAt),
      })),
      ...assetBindings.map((b) => ({
        id: b.id,
        shareKind: 'APPLICATION_BINDING' as const,
        targetKind: 'APPLICATION_TRACKER',
        targetId: b.trackerId,
        targetLabel: b.tracker?.scholarshipSlug || b.tracker?.scholarshipId || b.trackerId,
        documentVersion: doc.version,
        requirementLabel: b.requirementId,
        reviewStatus: (b.attestation as Record<string, unknown> | null)?.status
          ? String((b.attestation as Record<string, unknown>).status)
          : 'PENDING',
        active: Boolean(b.reviewConsentGrantedAt),
        consentGrantedAt: toIso(b.consentGrantedAt),
      })),
    ];

    return {
      id: doc.id,
      assetId: doc.assetId,
      sourceKind: doc.sourceKind,
      sourceReferenceId: doc.sourceReferenceId,
      documentType: doc.documentType,
      title: doc.title,
      originalFilename: doc.originalFilename,
      mimeType: doc.mimeType,
      byteSize: doc.byteSize,
      relationType: doc.relationType,
      relatedDocumentId: doc.relatedDocumentId,
      relatedDocumentTitle: doc.relatedDocumentId
        ? docByIdMap.get(doc.relatedDocumentId)?.title ?? null
        : null,
      replacesDocumentId: doc.replacesDocumentId,
      version: doc.version,
      isActiveVersion: doc.isActiveVersion,
      versionHistory: versionsByRoot.get(rootOf(doc.id)) ?? [],
      language: doc.language,
      issuingAuthority: doc.issuingAuthority,
      issuedAt: toIso(doc.issuedAt),
      expiresAt: toIso(doc.expiresAt),
      validityStatus: validity.validityStatus,
      daysUntilExpiry: validity.daysUntilExpiry,
      scanStatus: doc.scanStatus,
      verificationStatus: doc.verificationStatus,
      verificationNotes: doc.verificationNotes,
      usages: combinedUsages,
      usageCount: combinedUsages.filter((u) => u.active).length,
      createdAt: toIso(doc.createdAt),
      updatedAt: toIso(doc.updatedAt),
    };
  });
}

export async function upsertSmartStudentDocument(
  prisma: PrismaClient,
  studentId: string,
  input: {
    id?: string;
    assetId?: string | null;
    documentType: string;
    title: string;
    relationType?: 'ORIGINAL' | 'TRANSLATED' | 'CERTIFIED';
    relatedDocumentId?: string | null;
    language?: string | null;
    issuingAuthority?: string | null;
    issuedAt?: Date | null;
    expiresAt?: Date | null;
  },
) {
  await ensureV9ComplianceTables(prisma);

  let validatedRelatedDocId: string | null = null;
  if (input.relatedDocumentId) {
    if (input.id && input.relatedDocumentId === input.id) {
      throw new Error('STUDENT_DOCUMENT_SELF_LINK_FORBIDDEN');
    }
    const related = await prisma.studentDocumentRecord.findFirst({
      where: { id: input.relatedDocumentId, studentReferenceId: studentId, archivedAt: null },
      select: { id: true },
    });
    if (!related) throw new Error('STUDENT_RELATED_DOCUMENT_NOT_FOUND');
    validatedRelatedDocId = related.id;
  }

  if (input.assetId) {
    const ownedAsset = await prisma.assetRecord.findFirst({
      where: { id: input.assetId, ownerId: studentId, ownerType: 'STUDENT', deletedAt: null },
      select: { id: true, metadata: true, lifecycleState: true },
    });
    if (!ownedAsset) throw new Error('STUDENT_DOCUMENT_ASSET_NOT_FOUND');

    if (input.id) {
      const updated = await prisma.studentDocumentRecord.updateMany({
        where: { id: input.id, studentReferenceId: studentId },
        data: {
          documentType: input.documentType,
          title: input.title.trim(),
          relationType: input.relationType ?? 'ORIGINAL',
          relatedDocumentId: validatedRelatedDocId,
          language: input.language?.trim() || null,
          issuingAuthority: input.issuingAuthority?.trim() || null,
          issuedAt: input.issuedAt ?? null,
          expiresAt: input.expiresAt ?? null,
        },
      });
      if (!updated.count) throw new Error('STUDENT_DOCUMENT_NOT_FOUND');
      return prisma.studentDocumentRecord.findUnique({ where: { id: input.id } });
    }

    const meta = (ownedAsset.metadata ?? {}) as Record<string, unknown>;
    return prisma.studentDocumentRecord.create({
      data: {
        id: randomUUID(),
        studentReferenceId: studentId,
        assetId: ownedAsset.id,
        sourceKind: 'UPLOAD',
        documentType: input.documentType,
        title: input.title.trim(),
        originalFilename: typeof meta.originalFilename === 'string' ? meta.originalFilename : input.title.trim(),
        mimeType: typeof meta.mimeType === 'string' ? meta.mimeType : null,
        byteSize: typeof meta.byteSize === 'number' ? meta.byteSize : null,
        relationType: input.relationType ?? 'ORIGINAL',
        relatedDocumentId: validatedRelatedDocId,
        version: 1,
        isActiveVersion: true,
        language: input.language?.trim() || null,
        issuingAuthority: input.issuingAuthority?.trim() || null,
        issuedAt: input.issuedAt ?? null,
        expiresAt: input.expiresAt ?? null,
        scanStatus: ownedAsset.lifecycleState === 'ACTIVE' ? 'CLEAN' : 'PENDING',
        verificationStatus: 'UNVERIFIED',
      },
    });
  }

  if (!input.id) throw new Error('STUDENT_DOCUMENT_ASSET_REQUIRED');
  const updated = await prisma.studentDocumentRecord.updateMany({
    where: { id: input.id, studentReferenceId: studentId },
    data: {
      documentType: input.documentType,
      title: input.title.trim(),
      relationType: input.relationType ?? 'ORIGINAL',
      relatedDocumentId: validatedRelatedDocId,
      language: input.language?.trim() || null,
      issuingAuthority: input.issuingAuthority?.trim() || null,
      issuedAt: input.issuedAt ?? null,
      expiresAt: input.expiresAt ?? null,
    },
  });
  if (!updated.count) throw new Error('STUDENT_DOCUMENT_NOT_FOUND');
  return prisma.studentDocumentRecord.findUnique({ where: { id: input.id } });
}

/**
 * V9 Clause 51: Safe version replacement — creates v(N+1) without altering historical
 * usage snapshots linked to submitted applications or service requests.
 */
export async function replaceSmartStudentDocument(
  prisma: PrismaClient,
  studentId: string,
  documentId: string,
  input: {
    newAssetId: string;
    title?: string;
    expiresAt?: Date | null;
    language?: string | null;
    issuingAuthority?: string | null;
  },
) {
  await ensureV9ComplianceTables(prisma);
  const [prev, asset] = await Promise.all([
    prisma.studentDocumentRecord.findFirst({
      where: { id: documentId, studentReferenceId: studentId, archivedAt: null },
    }),
    prisma.assetRecord.findFirst({
      where: { id: input.newAssetId, ownerId: studentId, ownerType: 'STUDENT', deletedAt: null },
    }),
  ]);
  if (!prev) throw new Error('STUDENT_DOCUMENT_NOT_FOUND');
  if (!asset) throw new Error('STUDENT_DOCUMENT_ASSET_NOT_FOUND');

  const meta = (asset.metadata ?? {}) as Record<string, unknown>;
  return prisma.$transaction(async (tx) => {
    await tx.studentDocumentRecord.update({
      where: { id: prev.id },
      data: { isActiveVersion: false },
    });
    return tx.studentDocumentRecord.create({
      data: {
        id: randomUUID(),
        studentReferenceId: studentId,
        assetId: asset.id,
        sourceKind: 'UPLOAD',
        documentType: prev.documentType,
        title: input.title?.trim() || prev.title,
        originalFilename: typeof meta.originalFilename === 'string' ? meta.originalFilename : prev.originalFilename,
        mimeType: typeof meta.mimeType === 'string' ? meta.mimeType : prev.mimeType,
        byteSize: typeof meta.byteSize === 'number' ? meta.byteSize : prev.byteSize,
        relationType: prev.relationType,
        relatedDocumentId: prev.relatedDocumentId,
        replacesDocumentId: prev.id,
        version: prev.version + 1,
        isActiveVersion: true,
        language: input.language !== undefined ? input.language : prev.language,
        issuingAuthority: input.issuingAuthority !== undefined ? input.issuingAuthority : prev.issuingAuthority,
        issuedAt: prev.issuedAt,
        expiresAt: input.expiresAt !== undefined ? input.expiresAt : prev.expiresAt,
        scanStatus: asset.lifecycleState === 'ACTIVE' ? 'CLEAN' : 'PENDING',
        verificationStatus: 'UNVERIFIED',
      },
    });
  });
}

/**
 * V9 Clause 22 & 51: Link an issued Manaratak certificate into Smart Documents by reference.
 */
export async function linkCertificateAsSmartDocument(
  prisma: PrismaClient,
  studentId: string,
  certificateId: string,
) {
  await ensureV9ComplianceTables(prisma);
  const cert = await prisma.studentCertificateReadProjection.findFirst({
    where: { studentReferenceId: studentId, certificateId },
  });
  if (!cert) throw new Error('CERTIFICATE_NOT_FOUND');
  if (cert.status !== 'ISSUED' && cert.status !== 'VALID') {
    throw new Error('CERTIFICATE_NOT_ISSUED');
  }
  const existing = await prisma.studentDocumentRecord.findFirst({
    where: {
      studentReferenceId: studentId,
      sourceKind: 'MANARATAK_CERTIFICATE',
      sourceReferenceId: certificateId,
      archivedAt: null,
    },
  });
  if (existing) return existing;

  return prisma.studentDocumentRecord.create({
    data: {
      id: randomUUID(),
      studentReferenceId: studentId,
      assetId: cert.certificatePdfAssetId ?? null,
      sourceKind: 'MANARATAK_CERTIFICATE',
      sourceReferenceId: certificateId,
      documentType: 'MANARATAK_CERTIFICATE',
      title: `شهادة منارتك — ${cert.courseDisplayName}`,
      originalFilename: `manaratak-certificate-${cert.serialNumber || certificateId}.pdf`,
      mimeType: 'application/pdf',
      relationType: 'CERTIFIED',
      version: 1,
      isActiveVersion: true,
      language: 'ar',
      issuingAuthority: 'منصة منارتك التعليمية',
      issuedAt: cert.issuedAt,
      scanStatus: 'CLEAN',
      verificationStatus: 'VERIFIED',
      verifiedAt: cert.issuedAt,
      metadata: { serialNumber: cert.serialNumber, verificationCode: cert.verificationCode },
    },
  });
}

/**
 * V9 Clause 6.1 & 51: Save an official service deliverable into Smart Documents by reference.
 */
export async function linkDeliverableAsSmartDocument(
  prisma: PrismaClient,
  studentId: string,
  requestId: string,
  deliverableId: string,
  documentType = 'SERVICE_OUTPUT',
) {
  await ensureV9ComplianceTables(prisma);
  const deliverables = await listServiceRequestDeliverables(prisma, requestId, studentId);
  const target = deliverables.find((d) => d.id === deliverableId);
  if (!target) throw new Error('SERVICE_DELIVERABLE_NOT_FOUND');

  const existing = await prisma.studentDocumentRecord.findFirst({
    where: {
      studentReferenceId: studentId,
      sourceKind: 'SERVICE_DELIVERABLE',
      sourceReferenceId: deliverableId,
      archivedAt: null,
    },
  });
  if (existing) return existing;

  const created = await prisma.studentDocumentRecord.create({
    data: {
      id: randomUUID(),
      studentReferenceId: studentId,
      assetId: target.attachmentId,
      sourceKind: 'SERVICE_DELIVERABLE',
      sourceReferenceId: deliverableId,
      documentType,
      title: target.filename,
      originalFilename: target.filename,
      mimeType: target.mimeType,
      byteSize: target.byteSize,
      relationType: target.artifactType === 'TRANSLATION' ? 'TRANSLATED' : 'ORIGINAL',
      version: target.version,
      isActiveVersion: true,
      scanStatus: 'CLEAN',
      verificationStatus: 'VERIFIED',
      verifiedBy: target.deliveredBy,
      verifiedAt: new Date(target.deliveredAt),
      metadata: { requestId, artifactType: target.artifactType },
    },
  });

  await prisma.$executeRaw`
    UPDATE "ServiceRequestDeliverableRecord"
    SET "linkedDocumentId" = ${created.id}
    WHERE "id" = ${deliverableId} AND "studentId" = ${studentId}
  `.catch(() => {});

  return created;
}

// ============================================================================
// 4. SERVICES ENGINE: SUB-SERVICES, QUOTES, APPLICATION LINK, DRAFTS & REVIEW
// ============================================================================

const OPEN_SCHOLARSHIP_CYCLE_STATUSES = new Set(['PUBLISHED', 'OPEN', 'ACTIVE']);

export function isScholarshipCycleOpen(
  cycle: {
    status?: string | null;
    opensAt?: Date | string | null;
    closesAt?: Date | string | null;
  },
  nowMs = Date.now(),
): boolean {
  const status = String(cycle.status ?? '').toUpperCase();
  if (!OPEN_SCHOLARSHIP_CYCLE_STATUSES.has(status)) return false;
  if (cycle.opensAt) {
    const opensMs = new Date(cycle.opensAt).getTime();
    if (!Number.isFinite(opensMs) || opensMs > nowMs) return false;
  }
  if (cycle.closesAt) {
    const closesMs = new Date(cycle.closesAt).getTime();
    if (!Number.isFinite(closesMs) || closesMs <= nowMs) return false;
  }
  return true;
}

function normalizeSubItemRequirementKey(requirementKey?: string | null): string {
  return requirementKey?.trim() || '';
}

function isPrismaUniqueConstraintError(err: unknown): boolean {
  if (!err || typeof err !== 'object') return false;
  const code = (err as { code?: string }).code;
  if (code === 'P2002') return true;
  const message = (err as { message?: string }).message ?? '';
  return message.includes('Unique constraint') || message.includes('duplicate key value');
}

const OPPORTUNITY_KIND_AR: Record<string, string> = {
  SCHOLARSHIP: 'منحة دراسية',
  UNIVERSITY_ADMISSION: 'قبول جامعي',
  EXCHANGE: 'تبادل أكاديمي',
  FELLOWSHIP: 'زمالة',
};

async function createOrReuseSubServiceItem(
  tx: any,
  data: {
    parentRequestId: string;
    studentReferenceId: string;
    serviceId: string;
    serviceTitle: string;
    requirementKey: string | null;
    requirementKeyNormalized: string;
    status: string;
    assignedStaffId?: string | null;
    manaratakFeeMinor: number;
    externalFeeMinor: number;
    currencyCode: string;
    pricingMode: string;
    deliverableId?: string | null;
    linkedDocumentId?: string | null;
    notes?: string | null;
  },
) {
  // Prefer atomic Prisma upsert on DB unique key (parentRequestId, serviceId, requirementKeyNormalized)
  if (typeof tx.serviceRequestSubItemRecord?.upsert === 'function') {
    try {
      return await tx.serviceRequestSubItemRecord.upsert({
        where: {
          parentRequestId_serviceId_requirementKeyNormalized: {
            parentRequestId: data.parentRequestId,
            serviceId: data.serviceId,
            requirementKeyNormalized: data.requirementKeyNormalized,
          },
        },
        update: {},
        create: {
          id: randomUUID(),
          ...data,
        },
      });
    } catch (err) {
      if (!isPrismaUniqueConstraintError(err)) throw err;
    }
  }

  const existing = await tx.serviceRequestSubItemRecord.findFirst({
    where: {
      parentRequestId: data.parentRequestId,
      serviceId: data.serviceId,
      requirementKeyNormalized: data.requirementKeyNormalized,
    },
  });
  if (existing) return existing;

  try {
    return await tx.serviceRequestSubItemRecord.create({
      data: {
        id: randomUUID(),
        ...data,
      },
    });
  } catch (err) {
    if (!isPrismaUniqueConstraintError(err)) throw err;
    const raced = await tx.serviceRequestSubItemRecord.findFirst({
      where: {
        parentRequestId: data.parentRequestId,
        serviceId: data.serviceId,
        requirementKeyNormalized: data.requirementKeyNormalized,
      },
    });
    if (raced) return raced;
    throw err;
  }
}

export async function attachV9ExtensionsOnRequestCreated(
  prisma: PrismaClient,
  input: {
    requestId: string;
    requestPublicId: string;
    studentId: string;
    serviceId: string;
    serviceTitle: string;
    applicationOpportunityId?: string | null;
    cycleId?: string | null;
    opportunityKind?: 'SCHOLARSHIP' | 'UNIVERSITY_ADMISSION' | 'EXCHANGE' | 'FELLOWSHIP';
    opportunityTitle?: string | null;
    addOnServices?: Array<{
      serviceId: string;
      serviceTitle: string;
      requirementKey?: string;
      manaratakFeeMinor?: number;
      externalFeeMinor?: number;
      currencyCode?: string;
      pricingMode?: 'FREE' | 'FIXED' | 'QUOTE_REQUIRED';
    }>;
    requirements?: Array<{
      key: string;
      label: string;
      source?: 'OFFICIAL_SOURCE' | 'SERVICE';
      required?: boolean;
      documentId?: string | null;
      assetId?: string | null;
    }>;
    linkedAssetIds?: string[];
  },
) {
  await ensureV9ComplianceTables(prisma);

  return prisma.$transaction(async (tx) => {
    // 1. Sub-Services (Concurrency-safe via DB unique constraint + atomic upsert/P2002 recovery)
    const createdSubItems = [];
    for (const addOn of input.addOnServices ?? []) {
      const reqKey = addOn.requirementKey?.trim() || null;
      const reqKeyNorm = normalizeSubItemRequirementKey(reqKey);
      const item = await createOrReuseSubServiceItem(tx, {
        parentRequestId: input.requestId,
        studentReferenceId: input.studentId,
        serviceId: addOn.serviceId,
        serviceTitle: addOn.serviceTitle,
        requirementKey: reqKey,
        requirementKeyNormalized: reqKeyNorm,
        status: 'REQUESTED',
        manaratakFeeMinor: Math.max(0, Math.round(addOn.manaratakFeeMinor ?? 0)),
        externalFeeMinor: Math.max(0, Math.round(addOn.externalFeeMinor ?? 0)),
        currencyCode: (addOn.currencyCode ?? 'USD').toUpperCase(),
        pricingMode: addOn.pricingMode ?? 'QUOTE_REQUIRED',
      });
      createdSubItems.push(item);
    }

    // 2. V9 Clauses 4 & 9: Strict separation of academic opportunity kinds
    //    (SCHOLARSHIP vs UNIVERSITY_ADMISSION vs EXCHANGE vs FELLOWSHIP) + strict open scholarship cycle validation.
    let applicationLink = null;
    if (input.applicationOpportunityId) {
      const oppRef = input.applicationOpportunityId.trim();
      const kind = input.opportunityKind ?? 'SCHOLARSHIP';
      const explicitCycleId = input.cycleId?.trim() || null;
      const nowMs = Date.now();

      let canonicalOpportunityId = oppRef;
      let resolvedSlug: string | null = null;
      let resolvedTitle: string | null = input.opportunityTitle?.trim() || null;
      let resolvedCycleRef = explicitCycleId || kind;
      let resolvedDeadline: Date | null = null;
      let finalCycleId: string | null = explicitCycleId;

      if (kind === 'SCHOLARSHIP') {
        const scholarship = await tx.scholarship
          .findFirst({
            where: { OR: [{ id: oppRef }, { slug: oppRef }] },
            select: { id: true, slug: true, displayName: true, applicationDeadline: true },
          })
          .catch(() => null);
        canonicalOpportunityId = scholarship?.id ?? oppRef;
        resolvedSlug = scholarship?.slug ?? null;
        resolvedTitle = scholarship?.displayName ?? resolvedTitle ?? oppRef;
        resolvedDeadline = scholarship?.applicationDeadline ?? null;

        const allCycles = await (tx.scholarshipApplicationCycle?.findMany
          ? tx.scholarshipApplicationCycle
              .findMany({
                where: { scholarshipId: canonicalOpportunityId },
                orderBy: { closesAt: 'asc' },
                select: { id: true, scholarshipId: true, status: true, opensAt: true, closesAt: true },
              })
              .catch(() => [])
          : Promise.resolve([]));

        if (explicitCycleId) {
          const matchedInScholarship = allCycles.find((c: any) => c.id === explicitCycleId) ?? null;
          const explicitCycle =
            matchedInScholarship ??
            (await tx.scholarshipApplicationCycle
              ?.findFirst({
                where: { id: explicitCycleId },
                select: { id: true, scholarshipId: true, status: true, opensAt: true, closesAt: true },
              })
              .catch(() => null));

          if (!explicitCycle) {
            throw new Error('SCHOLARSHIP_CYCLE_NOT_FOUND');
          }
          if (explicitCycle.scholarshipId !== canonicalOpportunityId) {
            throw new Error('SCHOLARSHIP_CYCLE_MISMATCH');
          }
          if (!isScholarshipCycleOpen(explicitCycle, nowMs)) {
            throw new Error('SCHOLARSHIP_CYCLE_CLOSED');
          }
          resolvedCycleRef = explicitCycle.id;
          finalCycleId = explicitCycle.id;
          if (explicitCycle.closesAt) {
            resolvedDeadline = new Date(explicitCycle.closesAt);
          }
        } else {
          const openCycles = allCycles.filter((c: any) => isScholarshipCycleOpen(c, nowMs));
          if (openCycles.length > 0) {
            // Pick nearest open upcoming cycle (never an old/closed cycle)
            const chosen = openCycles[0];
            resolvedCycleRef = chosen.id;
            finalCycleId = chosen.id;
            if (chosen.closesAt) {
              resolvedDeadline = new Date(chosen.closesAt);
            }
          } else if (allCycles.length > 0) {
            // Scholarship has defined cycles and NONE of them are open -> refuse linking to old/closed cycles!
            throw new Error('SCHOLARSHIP_NO_OPEN_CYCLE');
          } else {
            // Legacy scholarship without cycle rows: reject if scholarship deadline already passed
            if (resolvedDeadline && new Date(resolvedDeadline).getTime() <= nowMs) {
              throw new Error('SCHOLARSHIP_CYCLE_CLOSED');
            }
            resolvedCycleRef = 'LEGACY';
            finalCycleId = null;
          }
        }
      } else if (kind === 'UNIVERSITY_ADMISSION') {
        const university = await (tx.university?.findFirst
          ? tx.university
              .findFirst({
                where: { OR: [{ id: oppRef }, { slug: oppRef }] },
                select: { id: true, slug: true, displayName: true },
              })
              .catch(() => null)
          : Promise.resolve(null));
        canonicalOpportunityId = university?.id ?? oppRef;
        resolvedSlug = university?.slug ?? null;
        resolvedTitle = university?.displayName ?? resolvedTitle ?? oppRef;
        resolvedCycleRef = explicitCycleId || 'UNIVERSITY_ADMISSION';
        finalCycleId = explicitCycleId;
      } else {
        // EXCHANGE or FELLOWSHIP: independent academic opportunity record (never treated as a Scholarship)
        canonicalOpportunityId = oppRef;
        resolvedSlug = null;
        resolvedTitle = resolvedTitle ?? oppRef;
        resolvedCycleRef = explicitCycleId || kind;
        finalCycleId = explicitCycleId;
      }

      let tracker = await tx.studentApplicationTracker.findFirst({
        where: {
          studentReferenceId: input.studentId,
          scholarshipId: canonicalOpportunityId,
          cycleReferenceId: resolvedCycleRef,
          opportunityKind: kind,
        },
      });
      // Only fall back to another active tracker of the EXACT SAME opportunityKind when no explicit cycle was requested
      if (!tracker && !explicitCycleId && kind !== 'SCHOLARSHIP') {
        tracker = await tx.studentApplicationTracker.findFirst({
          where: {
            studentReferenceId: input.studentId,
            scholarshipId: canonicalOpportunityId,
            opportunityKind: kind,
            status: 'ACTIVE',
          },
          orderBy: { updatedAt: 'desc' },
        });
      }
      if (!tracker) {
        tracker = await tx.studentApplicationTracker.create({
          data: {
            id: randomUUID(),
            studentReferenceId: input.studentId,
            scholarshipId: canonicalOpportunityId,
            scholarshipSlug: resolvedSlug,
            opportunityKind: kind,
            opportunityTitle: resolvedTitle,
            cycleReferenceId: resolvedCycleRef,
            stage: 'PREPARING_DOCUMENTS',
            status: 'ACTIVE',
            deadlineAt: resolvedDeadline,
            notes: `مرتبط بطلب الخدمة ${input.requestPublicId} — ${OPPORTUNITY_KIND_AR[kind] || kind} (حالة التقديم الرسمي مستقلة عن تنفيذ الخدمة).`,
          },
        });
      }

      const persistedCycleId =
        kind === 'SCHOLARSHIP'
          ? finalCycleId ?? (tracker.cycleReferenceId !== 'LEGACY' ? tracker.cycleReferenceId : null)
          : explicitCycleId;

      applicationLink = await tx.serviceRequestApplicationLinkRecord.upsert({
        where: { serviceRequestId: input.requestId },
        update: {
          trackerId: tracker.id,
          opportunityKind: kind,
          opportunityId: canonicalOpportunityId,
          opportunityTitle: resolvedTitle,
          cycleId: persistedCycleId,
        },
        create: {
          id: randomUUID(),
          serviceRequestId: input.requestId,
          trackerId: tracker.id,
          studentReferenceId: input.studentId,
          opportunityKind: kind,
          opportunityId: canonicalOpportunityId,
          opportunityTitle: resolvedTitle,
          cycleId: persistedCycleId,
        },
      });
    }

    // Helper: resolve & verify a student-owned SmartDocument or Asset and record idempotent usage
    const resolveOwnedDocument = async (docId?: string | null, assetId?: string | null) => {
      if (docId) {
        const byDocId = await tx.studentDocumentRecord.findFirst({
          where: { id: docId, studentReferenceId: input.studentId, archivedAt: null },
        });
        if (!byDocId) throw new Error('STUDENT_DOCUMENT_NOT_FOUND');
        return byDocId;
      }
      if (assetId) {
        const byAsset = await tx.studentDocumentRecord.findFirst({
          where: {
            studentReferenceId: input.studentId,
            OR: [{ id: assetId }, { assetId }],
            archivedAt: null,
          },
          orderBy: [{ isActiveVersion: 'desc' }, { version: 'desc' }],
        });
        if (byAsset) return byAsset;
        // Verify raw asset ownership if not yet projected into StudentDocumentRecord
        const ownedAsset = await tx.assetRecord.findFirst({
          where: { id: assetId, ownerId: input.studentId, ownerType: 'STUDENT', deletedAt: null },
          select: { id: true, reference: true, metadata: true, lifecycleState: true },
        });
        if (!ownedAsset) throw new Error('STUDENT_DOCUMENT_ASSET_NOT_FOUND');
        const meta = (ownedAsset.metadata ?? {}) as Record<string, unknown>;
        const filename =
          typeof meta.originalFilename === 'string' && meta.originalFilename.trim()
            ? meta.originalFilename.trim()
            : ownedAsset.reference;
        return tx.studentDocumentRecord.create({
          data: {
            id: randomUUID(),
            studentReferenceId: input.studentId,
            assetId: ownedAsset.id,
            sourceKind: 'UPLOAD',
            documentType: 'OTHER',
            title: filename,
            originalFilename: filename,
            mimeType: typeof meta.mimeType === 'string' ? meta.mimeType : null,
            byteSize: typeof meta.byteSize === 'number' ? meta.byteSize : null,
            relationType: 'ORIGINAL',
            version: 1,
            isActiveVersion: true,
            scanStatus: ownedAsset.lifecycleState === 'ACTIVE' ? 'CLEAN' : 'PENDING',
            verificationStatus: 'UNVERIFIED',
          },
        });
      }
      return null;
    };

    const ensureUsageRecord = async (
      doc: { id: string; version: number; assetId: string | null },
      requirementKey: string | null,
      requirementLabel: string | null,
    ) => {
      const existingUsage = await tx.studentDocumentUsageRecord.findFirst({
        where: {
          documentId: doc.id,
          studentReferenceId: input.studentId,
          targetKind: 'SERVICE_REQUEST',
          targetId: input.requestId,
          requirementKey,
        },
      });
      if (existingUsage) return existingUsage;
      return tx.studentDocumentUsageRecord.create({
        data: {
          id: randomUUID(),
          documentId: doc.id,
          documentVersion: doc.version,
          assetIdSnapshot: doc.assetId,
          studentReferenceId: input.studentId,
          targetKind: 'SERVICE_REQUEST',
          targetId: input.requestId,
          targetLabel: `${input.serviceTitle} (${input.requestPublicId})`,
          requirementKey,
          requirementLabel,
          purpose: 'تنفيذ طلب خدمة عبر مركز خدمات منارتك',
          authorizedAudience: 'فريق تنفيذ الخدمات المصرح له — منارتك',
        },
      });
    };

    // 3. Explicit per-requirement bindings & review rows (zero positional guessing)
    const requirementReviews = [];
    const boundDocOrAssetIds = new Set<string>();
    for (const reqItem of input.requirements ?? []) {
      const resolvedDoc = await resolveOwnedDocument(reqItem.documentId ?? null, reqItem.assetId ?? null);
      const finalDocumentId = resolvedDoc?.id ?? null;
      const finalAssetId = resolvedDoc?.assetId ?? reqItem.assetId ?? null;
      if (finalDocumentId) boundDocOrAssetIds.add(finalDocumentId);
      if (finalAssetId) boundDocOrAssetIds.add(finalAssetId);

      const savedReview = await tx.serviceRequestRequirementReviewRecord.upsert({
        where: {
          requestId_requirementKey: {
            requestId: input.requestId,
            requirementKey: reqItem.key,
          },
        },
        update: {
          requirementLabel: reqItem.label,
          documentId: finalDocumentId,
          assetId: finalAssetId,
          status: finalDocumentId || finalAssetId ? 'SUBMITTED' : 'MISSING',
        },
        create: {
          id: randomUUID(),
          requestId: input.requestId,
          studentReferenceId: input.studentId,
          requirementKey: reqItem.key,
          requirementLabel: reqItem.label,
          requirementSource: reqItem.source ?? 'SERVICE',
          required: reqItem.required ?? true,
          documentId: finalDocumentId,
          assetId: finalAssetId,
          status: finalDocumentId || finalAssetId ? 'SUBMITTED' : 'MISSING',
        },
      });
      requirementReviews.push(savedReview);

      if (resolvedDoc) {
        await ensureUsageRecord(resolvedDoc, reqItem.key, reqItem.label);
      }
    }

    // 4. Additional supporting documents linked by reference (deduplicated)
    for (const rawRef of input.linkedAssetIds ?? []) {
      if (boundDocOrAssetIds.has(rawRef)) continue;
      const doc = await resolveOwnedDocument(null, rawRef);
      if (doc && !boundDocOrAssetIds.has(doc.id)) {
        boundDocOrAssetIds.add(doc.id);
        if (doc.assetId) boundDocOrAssetIds.add(doc.assetId);
        await ensureUsageRecord(doc, null, 'مستند داعم إضافي');
      }
    }

    return {
      subItems: createdSubItems,
      applicationLink,
      requirementReviews,
    };
  });
}

export async function getServiceRequestV9Extensions(
  prisma: PrismaClient,
  requestId: string,
  expectedStudentId?: string,
) {
  await ensureV9ComplianceTables(prisma);
  const whereReq = expectedStudentId
    ? { parentRequestId: requestId, studentReferenceId: expectedStudentId }
    : { parentRequestId: requestId };

  const [subItems, quotes, appLink, requirementReviews, deliverables, requestUsages] = await Promise.all([
    prisma.serviceRequestSubItemRecord.findMany({
      where: whereReq,
      orderBy: { createdAt: 'asc' },
    }),
    prisma.serviceRequestQuoteRecord.findMany({
      where: expectedStudentId
        ? { requestId, studentReferenceId: expectedStudentId }
        : { requestId },
      orderBy: { version: 'desc' },
    }),
    prisma.serviceRequestApplicationLinkRecord.findUnique({
      where: { serviceRequestId: requestId },
    }),
    prisma.serviceRequestRequirementReviewRecord.findMany({
      where: expectedStudentId
        ? { requestId, studentReferenceId: expectedStudentId }
        : { requestId },
      orderBy: { requirementKey: 'asc' },
    }),
    listServiceRequestDeliverables(prisma, requestId, expectedStudentId),
    prisma.studentDocumentUsageRecord.findMany({
      where: {
        targetKind: 'SERVICE_REQUEST',
        targetId: requestId,
        ...(expectedStudentId ? { studentReferenceId: expectedStudentId } : {}),
      },
    }),
  ]);

  const referencedDocIds = Array.from(
    new Set(requirementReviews.map((r) => r.documentId).filter((x): x is string => Boolean(x))),
  );
  const referencedDocs = referencedDocIds.length
    ? await prisma.studentDocumentRecord.findMany({
        where: { id: { in: referencedDocIds } },
        select: { id: true, title: true, version: true, expiresAt: true, relationType: true },
      })
    : [];
  const docById = new Map(referencedDocs.map((d) => [d.id, d]));
  const deliverableById = new Map(deliverables.map((d) => [d.id, d]));
  const usageByReqKey = new Map<string, (typeof requestUsages)[number]>();
  for (const u of requestUsages) {
    if (u.requirementKey) usageByReqKey.set(u.requirementKey, u);
  }

  let linkedTracker = null;
  if (appLink && (!expectedStudentId || appLink.studentReferenceId === expectedStudentId)) {
    linkedTracker = await prisma.studentApplicationTracker.findUnique({
      where: { id: appLink.trackerId },
      select: {
        id: true,
        scholarshipId: true,
        scholarshipSlug: true,
        opportunityKind: true,
        opportunityTitle: true,
        cycleReferenceId: true,
        stage: true,
        status: true,
        deadlineAt: true,
      },
    });
  }

  return {
    subItems: subItems.map((s) => {
      const linkedDel = s.deliverableId ? deliverableById.get(s.deliverableId) ?? null : null;
      return {
        id: s.id,
        parentRequestId: s.parentRequestId,
        serviceId: s.serviceId,
        serviceTitle: s.serviceTitle,
        requirementKey: s.requirementKey,
        status: s.status,
        assignedStaffId: s.assignedStaffId,
        manaratakFeeMinor: s.manaratakFeeMinor,
        externalFeeMinor: s.externalFeeMinor,
        currencyCode: s.currencyCode,
        pricingMode: s.pricingMode,
        deliverableId: s.deliverableId,
        deliverable: linkedDel
          ? {
              id: linkedDel.id,
              filename: linkedDel.filename,
              version: linkedDel.version,
              deliveredAt: linkedDel.deliveredAt,
            }
          : null,
        linkedDocumentId: s.linkedDocumentId,
        notes: s.notes,
        createdAt: toIso(s.createdAt),
        updatedAt: toIso(s.updatedAt),
      };
    }),
    quotes: quotes.map((q) => ({
      id: q.id,
      requestId: q.requestId,
      version: q.version,
      status: q.status,
      currencyCode: q.currencyCode,
      manaratakFeeMinor: q.manaratakFeeMinor,
      externalFeeMinor: q.externalFeeMinor,
      totalMinor: q.totalMinor,
      lineItems: q.lineItems,
      notes: q.notes,
      proposedBy: q.proposedBy,
      proposedAt: toIso(q.proposedAt),
      decidedAt: toIso(q.decidedAt),
      decisionNote: q.decisionNote,
      expiresAt: toIso(q.expiresAt),
    })),
    activeQuote: quotes[0]
      ? {
          id: quotes[0].id,
          version: quotes[0].version,
          status: quotes[0].status,
          currencyCode: quotes[0].currencyCode,
          manaratakFeeMinor: quotes[0].manaratakFeeMinor,
          externalFeeMinor: quotes[0].externalFeeMinor,
          totalMinor: quotes[0].totalMinor,
          lineItems: quotes[0].lineItems,
          notes: quotes[0].notes,
          proposedAt: toIso(quotes[0].proposedAt),
          decidedAt: toIso(quotes[0].decidedAt),
        }
      : null,
    applicationLink:
      appLink && (!expectedStudentId || appLink.studentReferenceId === expectedStudentId)
        ? {
            id: appLink.id,
            trackerId: appLink.trackerId,
            opportunityKind: appLink.opportunityKind,
            opportunityId: appLink.opportunityId,
            opportunityTitle: appLink.opportunityTitle ?? linkedTracker?.opportunityTitle ?? null,
            cycleId: appLink.cycleId,
            tracker: linkedTracker
              ? {
                  ...linkedTracker,
                  deadlineAt: toIso(linkedTracker.deadlineAt),
                }
              : null,
          }
        : null,
    requirementReviews: requirementReviews.map((r) => {
      const doc = r.documentId ? docById.get(r.documentId) ?? null : null;
      const usage = usageByReqKey.get(r.requirementKey) ?? null;
      const validity = doc ? computeDocumentValidity(doc.expiresAt) : null;
      return {
        id: r.id,
        requirementKey: r.requirementKey,
        requirementLabel: r.requirementLabel,
        requirementSource: r.requirementSource,
        required: r.required,
        documentId: r.documentId,
        documentTitle: doc?.title ?? null,
        documentVersion: doc?.version ?? usage?.documentVersion ?? null,
        documentRelationType: doc?.relationType ?? null,
        documentValidityStatus: validity?.validityStatus ?? null,
        sharingRevoked: Boolean(usage?.consentRevokedAt),
        assetId: r.assetId,
        status: r.status,
        reviewReason: r.reviewReason,
        reviewedBy: r.reviewedBy,
        reviewedAt: toIso(r.reviewedAt),
      };
    }),
    deliverables,
  };
}

export async function listStudentApplicationServiceLinks(prisma: PrismaClient, studentId: string) {
  await ensureV9ComplianceTables(prisma);
  const links = await prisma.serviceRequestApplicationLinkRecord.findMany({
    where: { studentReferenceId: studentId },
    orderBy: { createdAt: 'desc' },
  });
  if (links.length === 0) return [];
  const reqIds = links.map((l) => l.serviceRequestId);
  const requests = await prisma.serviceRequestRecord.findMany({
    where: { id: { in: reqIds }, studentReferenceId: studentId },
    include: { service: { select: { displayName: true } } },
  });
  const reqById = new Map(requests.map((r) => [r.id, r]));
  return links.map((l) => {
    const req = reqById.get(l.serviceRequestId);
    return {
      id: l.id,
      trackerId: l.trackerId,
      serviceRequestId: l.serviceRequestId,
      serviceRequestPublicId: req?.publicId ?? l.serviceRequestId,
      serviceTitle: req?.service?.displayName ?? 'خدمة تقديم عبر منارتك',
      serviceStatus: req?.status ?? 'REQUESTED',
      opportunityKind: l.opportunityKind,
      opportunityId: l.opportunityId,
      opportunityTitle: l.opportunityTitle ?? null,
      cycleId: l.cycleId,
      createdAt: toIso(l.createdAt),
    };
  });
}

export async function proposeServiceRequestQuote(
  prisma: PrismaClient,
  input: {
    requestId: string;
    requestPublicId: string;
    serviceTitle: string;
    studentId: string;
    staffId: string;
    currencyCode: string;
    manaratakFeeMinor: number;
    externalFeeMinor: number;
    lineItems: Array<{ label: string; kind: 'MANARATAK_FEE' | 'EXTERNAL_FEE' | 'ADD_ON'; amountMinor: number }>;
    notes?: string;
    expiresInDays?: number;
  },
) {
  await ensureV9ComplianceTables(prisma);
  const prev = await prisma.serviceRequestQuoteRecord.findFirst({
    where: { requestId: input.requestId },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const nextVersion = (prev?.version ?? 0) + 1;
  const totalMinor = Math.max(0, input.manaratakFeeMinor) + Math.max(0, input.externalFeeMinor);
  const expiresAt = input.expiresInDays
    ? new Date(Date.now() + input.expiresInDays * 24 * 60 * 60 * 1000)
    : null;

  const created = await prisma.$transaction(async (tx) => {
    await tx.serviceRequestQuoteRecord.updateMany({
      where: { requestId: input.requestId, status: 'PROPOSED' },
      data: { status: 'SUPERSEDED' },
    });
    return tx.serviceRequestQuoteRecord.create({
      data: {
        id: randomUUID(),
        requestId: input.requestId,
        studentReferenceId: input.studentId,
        version: nextVersion,
        status: 'PROPOSED',
        currencyCode: input.currencyCode.toUpperCase(),
        manaratakFeeMinor: Math.max(0, input.manaratakFeeMinor),
        externalFeeMinor: Math.max(0, input.externalFeeMinor),
        totalMinor,
        lineItems: input.lineItems,
        notes: input.notes?.trim() || null,
        proposedBy: input.staffId,
        expiresAt,
      },
    });
  });

  await prisma.studentNotificationProjection.create({
    data: {
      id: randomUUID(),
      studentReferenceId: input.studentId,
      category: 'PAYMENTS',
      title: `عرض سعر جديد للطلب ${input.requestPublicId}`,
      message: `تم إرسال عرض سعر (الإصدار ${nextVersion}) بقيمة ${(totalMinor / 100).toFixed(2)} ${created.currencyCode} لخدمة «${input.serviceTitle}». يرجى مراجعته والموافقة قبل بدء التنفيذ.`,
      actionUrl: `/student?tab=services&requestId=${encodeURIComponent(input.requestId)}`,
      sourceEventId: `service-quote:${created.id}`,
      occurredAt: new Date(),
    },
  });
  await recomputeUnreadStat(prisma, input.studentId);

  await appendUnifiedThreadMessage(prisma, {
    studentId: input.studentId,
    authorId: input.staffId,
    authorKind: 'AGENT',
    visibility: 'PUBLIC',
    body: `تم إرسال عرض سعر جديد للطلب ${input.requestPublicId} (${input.serviceTitle}) بإجمالي ${(totalMinor / 100).toFixed(2)} ${created.currencyCode} (رسوم منارتك: ${(created.manaratakFeeMinor / 100).toFixed(2)}، رسوم خارجية: ${(created.externalFeeMinor / 100).toFixed(2)}). يمكنك مراجعته وقبوله من تفاصيل الطلب.`,
    suppressAggregatedNotification: true,
    idempotencyKey: `quote-proposed:${created.id}`,
    contextCard: {
      cardKind: 'QUOTE_PROPOSED',
      serviceRequestId: input.requestId,
      serviceRequestPublicId: input.requestPublicId,
      serviceTitle: input.serviceTitle,
      serviceStatus: 'QUOTED',
    },
  }).catch(() => {});

  return created;
}

export async function decideServiceRequestQuote(
  prisma: PrismaClient,
  input: {
    studentId: string;
    requestId: string;
    quoteId: string;
    decision: 'ACCEPTED' | 'DECLINED';
    note?: string;
  },
) {
  await ensureV9ComplianceTables(prisma);
  const quote = await prisma.serviceRequestQuoteRecord.findFirst({
    where: {
      id: input.quoteId,
      requestId: input.requestId,
      studentReferenceId: input.studentId,
      status: 'PROPOSED',
    },
  });
  if (!quote) throw new Error('SERVICE_QUOTE_NOT_FOUND');
  if (quote.expiresAt && quote.expiresAt <= new Date()) {
    throw new Error('SERVICE_QUOTE_EXPIRED');
  }
  const updated = await prisma.serviceRequestQuoteRecord.update({
    where: { id: quote.id },
    data: {
      status: input.decision,
      decidedAt: new Date(),
      decisionNote: input.note?.trim().slice(0, 1000) || null,
    },
  });

  await appendUnifiedThreadMessage(prisma, {
    studentId: input.studentId,
    authorId: input.studentId,
    authorKind: 'STUDENT',
    visibility: 'PUBLIC',
    body:
      input.decision === 'ACCEPTED'
        ? `تمت الموافقة على عرض السعر (الإصدار ${quote.version}) بإجمالي ${(quote.totalMinor / 100).toFixed(2)} ${quote.currencyCode}.${input.note?.trim() ? `\nملاحظة الطالب: ${input.note.trim()}` : ''}`
        : `تم رفض عرض السعر (الإصدار ${quote.version}).${input.note?.trim() ? `\nملاحظة الطالب: ${input.note.trim()}` : ''}`,
    suppressAggregatedNotification: true,
    idempotencyKey: `quote-decision:${quote.id}`,
    contextCard: {
      cardKind: input.decision === 'ACCEPTED' ? 'QUOTE_ACCEPTED' : 'QUOTE_DECLINED',
      serviceRequestId: input.requestId,
    },
  }).catch(() => {});

  return updated;
}

export async function upsertSubServiceItem(
  prisma: PrismaClient,
  input: {
    parentRequestId: string;
    studentId: string;
    subItemId?: string;
    serviceId?: string;
    serviceTitle?: string;
    requirementKey?: string | null;
    status?: string;
    assignedStaffId?: string | null;
    manaratakFeeMinor?: number;
    externalFeeMinor?: number;
    currencyCode?: string;
    pricingMode?: string;
    deliverableId?: string | null;
    linkedDocumentId?: string | null;
    notes?: string | null;
  },
) {
  await ensureV9ComplianceTables(prisma);
  if (input.subItemId) {
    const existing = await prisma.serviceRequestSubItemRecord.findFirst({
      where: { id: input.subItemId, parentRequestId: input.parentRequestId },
    });
    if (!existing) throw new Error('SUB_SERVICE_ITEM_NOT_FOUND');
    return prisma.serviceRequestSubItemRecord.update({
      where: { id: existing.id },
      data: {
        ...(input.status !== undefined ? { status: input.status } : {}),
        ...(input.assignedStaffId !== undefined ? { assignedStaffId: input.assignedStaffId } : {}),
        ...(input.manaratakFeeMinor !== undefined ? { manaratakFeeMinor: Math.max(0, input.manaratakFeeMinor) } : {}),
        ...(input.externalFeeMinor !== undefined ? { externalFeeMinor: Math.max(0, input.externalFeeMinor) } : {}),
        ...(input.currencyCode !== undefined ? { currencyCode: input.currencyCode.toUpperCase() } : {}),
        ...(input.pricingMode !== undefined ? { pricingMode: input.pricingMode } : {}),
        ...(input.deliverableId !== undefined ? { deliverableId: input.deliverableId } : {}),
        ...(input.linkedDocumentId !== undefined ? { linkedDocumentId: input.linkedDocumentId } : {}),
        ...(input.notes !== undefined ? { notes: input.notes } : {}),
      },
    });
  }
  if (!input.serviceId || !input.serviceTitle) throw new Error('SUB_SERVICE_FIELDS_REQUIRED');
  const reqKey = input.requirementKey?.trim() || null;
  const reqKeyNorm = normalizeSubItemRequirementKey(reqKey);
  return prisma.$transaction((tx) =>
    createOrReuseSubServiceItem(tx, {
      parentRequestId: input.parentRequestId,
      studentReferenceId: input.studentId,
      serviceId: input.serviceId!,
      serviceTitle: input.serviceTitle!,
      requirementKey: reqKey,
      requirementKeyNormalized: reqKeyNorm,
      status: input.status ?? 'REQUESTED',
      assignedStaffId: input.assignedStaffId ?? null,
      manaratakFeeMinor: Math.max(0, input.manaratakFeeMinor ?? 0),
      externalFeeMinor: Math.max(0, input.externalFeeMinor ?? 0),
      currencyCode: (input.currencyCode ?? 'USD').toUpperCase(),
      pricingMode: input.pricingMode ?? 'QUOTE_REQUIRED',
      deliverableId: input.deliverableId ?? null,
      linkedDocumentId: input.linkedDocumentId ?? null,
      notes: input.notes ?? null,
    }),
  );
}

export async function reviewServiceRequestRequirement(
  prisma: PrismaClient,
  input: {
    requestId: string;
    requestPublicId: string;
    serviceTitle: string;
    studentId: string;
    staffId: string;
    requirementKey: string;
    requirementLabel: string;
    requirementSource?: 'OFFICIAL_SOURCE' | 'SERVICE';
    status: 'APPROVED' | 'REJECTED' | 'REPLACEMENT_REQUESTED' | 'MISSING';
    reviewReason?: string;
    notifyStudentInChat?: boolean;
  },
) {
  await ensureV9ComplianceTables(prisma);
  const now = new Date();
  const saved = await prisma.serviceRequestRequirementReviewRecord.upsert({
    where: {
      requestId_requirementKey: {
        requestId: input.requestId,
        requirementKey: input.requirementKey,
      },
    },
    update: {
      requirementLabel: input.requirementLabel,
      status: input.status,
      reviewReason: input.reviewReason?.trim() || null,
      reviewedBy: input.staffId,
      reviewedAt: now,
    },
    create: {
      id: randomUUID(),
      requestId: input.requestId,
      studentReferenceId: input.studentId,
      requirementKey: input.requirementKey,
      requirementLabel: input.requirementLabel,
      requirementSource: input.requirementSource ?? 'SERVICE',
      status: input.status,
      reviewReason: input.reviewReason?.trim() || null,
      reviewedBy: input.staffId,
      reviewedAt: now,
    },
  });

  // Sync review decision onto StudentDocumentUsageRecord so Smart Documents Center & Admin remain consistent
  await prisma.studentDocumentUsageRecord
    .updateMany({
      where: {
        studentReferenceId: input.studentId,
        targetKind: 'SERVICE_REQUEST',
        targetId: input.requestId,
        requirementKey: input.requirementKey,
      },
      data: {
        reviewStatus: input.status,
        reviewReason: input.reviewReason?.trim() || null,
        reviewedBy: input.staffId,
        reviewedAt: now,
      },
    })
    .catch(() => {});

  if (
    input.notifyStudentInChat &&
    (input.status === 'REJECTED' || input.status === 'REPLACEMENT_REQUESTED' || input.status === 'MISSING')
  ) {
    const actionLabel =
      input.status === 'REPLACEMENT_REQUESTED'
        ? 'يرجى استبدال المستند'
        : input.status === 'REJECTED'
          ? 'تم رفض المستند المطلوب'
          : 'مستند ناقص مطلوب استكماله';
    const body = `${actionLabel} «${input.requirementLabel}» للطلب ${input.requestPublicId} (${input.serviceTitle}).${input.reviewReason ? `\nالملاحظة: ${input.reviewReason.trim()}` : ''}`;

    await prisma.studentNotificationProjection.create({
      data: {
        id: randomUUID(),
        studentReferenceId: input.studentId,
        category: 'SERVICES',
        title: `استكمال متطلب للطلب ${input.requestPublicId}`,
        message: body,
        actionUrl: `/student?tab=services&requestId=${encodeURIComponent(input.requestId)}`,
        sourceEventId: `req-review:${input.requestId}:${input.requirementKey}:${now.getTime()}`,
        occurredAt: now,
      },
    });
    await recomputeUnreadStat(prisma, input.studentId);

    await appendUnifiedThreadMessage(prisma, {
      studentId: input.studentId,
      authorId: input.staffId,
      authorKind: 'AGENT',
      visibility: 'PUBLIC',
      body,
      suppressAggregatedNotification: true,
      contextCard: {
        cardKind: 'REQUIREMENT_REQUEST',
        serviceRequestId: input.requestId,
        serviceRequestPublicId: input.requestPublicId,
        serviceTitle: input.serviceTitle,
      },
    }).catch(() => {});
  }

  return saved;
}

export async function saveStudentServiceDraft(
  prisma: PrismaClient,
  studentId: string,
  input: {
    id?: string;
    serviceKey?: string | null;
    sourceType?: string | null;
    sourceId?: string | null;
    step: number;
    payload: Record<string, unknown>;
  },
) {
  await ensureV9ComplianceTables(prisma);
  if (input.id) {
    const existing = await prisma.serviceRequestDraftRecord.findFirst({
      where: { id: input.id, studentReferenceId: studentId },
    });
    if (existing) {
      return prisma.serviceRequestDraftRecord.update({
        where: { id: existing.id },
        data: {
          serviceKey: input.serviceKey ?? existing.serviceKey,
          sourceType: input.sourceType ?? existing.sourceType,
          sourceId: input.sourceId ?? existing.sourceId,
          step: Math.min(4, Math.max(1, input.step)),
          payload: input.payload as any,
        },
      });
    }
  }
  return prisma.serviceRequestDraftRecord.create({
    data: {
      id: randomUUID(),
      studentReferenceId: studentId,
      serviceKey: input.serviceKey ?? null,
      sourceType: input.sourceType ?? null,
      sourceId: input.sourceId ?? null,
      step: Math.min(4, Math.max(1, input.step)),
      payload: input.payload as any,
    },
  });
}

export async function listStudentServiceDrafts(prisma: PrismaClient, studentId: string) {
  await ensureV9ComplianceTables(prisma);
  const rows = await prisma.serviceRequestDraftRecord.findMany({
    where: { studentReferenceId: studentId },
    orderBy: { updatedAt: 'desc' },
    take: 10,
  });
  return rows.map((r) => ({
    id: r.id,
    serviceKey: r.serviceKey,
    sourceType: r.sourceType,
    sourceId: r.sourceId,
    step: r.step,
    payload: r.payload,
    updatedAt: toIso(r.updatedAt),
  }));
}

export async function deleteStudentServiceDraft(
  prisma: PrismaClient,
  studentId: string,
  draftId: string,
) {
  await ensureV9ComplianceTables(prisma);
  await prisma.serviceRequestDraftRecord.deleteMany({
    where: { id: draftId, studentReferenceId: studentId },
  });
  return { deleted: true };
}

// ============================================================================
// 5. SERVER-SIDE UNIFIED STUDENT SEARCH (Clause 52)
// ============================================================================

export type StudentSearchScope =
  | 'scholarships'
  | 'applications'
  | 'documents'
  | 'requests'
  | 'invoices'
  | 'courses'
  | 'certificates'
  | 'saved'
  | 'messages';

export interface UnifiedStudentSearchItem {
  id: string;
  scope: StudentSearchScope;
  title: string;
  subtitle: string;
  referenceCode?: string | null;
  status?: string | null;
  targetTab: string;
  targetSubTab?: string | null;
  targetEntityId?: string | null;
  actionUrl: string;
  updatedAt?: string | null;
}

export async function searchStudentAccountUnified(
  prisma: PrismaClient,
  studentId: string,
  options: {
    q: string;
    scopes?: StudentSearchScope[];
    page?: number;
    pageSize?: number;
  },
) {
  await ensureV9ComplianceTables(prisma);
  const rawQ = options.q.trim().slice(0, 160);
  const normQ = normalizeArabicSearchText(rawQ);
  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, options.pageSize ?? 20));

  if (!normQ) {
    return {
      query: rawQ,
      normalizedQuery: '',
      total: 0,
      page,
      pageSize,
      groups: [],
      items: [],
    };
  }

  const allScopes: StudentSearchScope[] = [
    'scholarships',
    'applications',
    'documents',
    'requests',
    'invoices',
    'courses',
    'certificates',
    'saved',
    'messages',
  ];
  const activeScopes = new Set<StudentSearchScope>(
    options.scopes && options.scopes.length > 0 ? options.scopes : allScopes,
  );

  const matches = (...fields: Array<string | null | undefined>): boolean =>
    fields.some((f) => f && normalizeArabicSearchText(f).includes(normQ));

  // Respect Clause 42 & 52: record search history ONLY when retainSearchHistory === true
  const workspace = await prisma.studentWorkspace.findUnique({
    where: { studentReferenceId: studentId },
    select: { privacyPreferences: true },
  });
  const retainSearchHistory = Boolean(
    (workspace?.privacyPreferences as Record<string, unknown> | null)?.retainSearchHistory,
  );
  if (retainSearchHistory && rawQ.length >= 2) {
    await prisma.studentSearchHistory
      .create({
        data: {
          id: randomUUID(),
          studentReferenceId: studentId,
          query: rawQ,
          normalizedQuery: normQ,
        },
      })
      .catch(() => {});
  }

  const items: UnifiedStudentSearchItem[] = [];

  const [
    trackers,
    documents,
    requests,
    subItems,
    courses,
    certificates,
    savedItems,
    collections,
    supportCases,
    scholarships,
  ] = await Promise.all([
    activeScopes.has('applications')
      ? prisma.studentApplicationTracker.findMany({
          where: { studentReferenceId: studentId },
          orderBy: { updatedAt: 'desc' },
          take: 100,
        })
      : Promise.resolve([]),
    activeScopes.has('documents')
      ? prisma.studentDocumentRecord.findMany({
          where: { studentReferenceId: studentId, archivedAt: null, isActiveVersion: true },
          orderBy: { updatedAt: 'desc' },
          take: 100,
        })
      : Promise.resolve([]),
    activeScopes.has('requests') || activeScopes.has('invoices')
      ? prisma.serviceRequestRecord.findMany({
          where: { studentReferenceId: studentId },
          include: { service: { select: { displayName: true } } },
          orderBy: { updatedAt: 'desc' },
          take: 100,
        })
      : Promise.resolve([]),
    activeScopes.has('requests')
      ? prisma.serviceRequestSubItemRecord.findMany({
          where: { studentReferenceId: studentId },
          orderBy: { updatedAt: 'desc' },
          take: 100,
        })
      : Promise.resolve([]),
    activeScopes.has('courses')
      ? prisma.studentLearningProjection.findMany({
          where: { studentReferenceId: studentId },
          orderBy: { updatedAt: 'desc' },
          take: 100,
        })
      : Promise.resolve([]),
    activeScopes.has('certificates')
      ? prisma.studentCertificateReadProjection.findMany({
          where: { studentReferenceId: studentId },
          orderBy: { issuedAt: 'desc' },
          take: 100,
        })
      : Promise.resolve([]),
    activeScopes.has('saved')
      ? prisma.studentSavedItem.findMany({
          where: { studentReferenceId: studentId },
          orderBy: { savedAt: 'desc' },
          take: 150,
        })
      : Promise.resolve([]),
    activeScopes.has('saved')
      ? prisma.studentSavedCollection.findMany({
          where: { studentReferenceId: studentId },
          orderBy: { updatedAt: 'desc' },
          take: 50,
        })
      : Promise.resolve([]),
    activeScopes.has('messages')
      ? prisma.studentSupportCaseRecord.findMany({
          where: { studentId },
          select: { id: true },
        })
      : Promise.resolve([]),
    activeScopes.has('scholarships')
      ? prisma.scholarship.findMany({
          where: { publicationStatus: 'PUBLISHED' },
          select: { id: true, slug: true, displayName: true, canonicalName: true, providerName: true, applicationDeadline: true },
          take: 120,
          orderBy: { updatedAt: 'desc' },
        })
      : Promise.resolve([]),
  ]);

  if (activeScopes.has('scholarships')) {
    for (const s of scholarships) {
      if (matches(s.displayName, s.canonicalName, s.providerName, s.slug)) {
        items.push({
          id: `scholarship:${s.id}`,
          scope: 'scholarships',
          title: s.displayName || s.canonicalName,
          subtitle: s.providerName || 'منحة دراسية',
          targetTab: 'OPPORTUNITIES',
          targetSubTab: 'SCHOLARSHIPS',
          targetEntityId: s.id,
          actionUrl: `/scholarships/${encodeURIComponent(s.slug)}`,
          updatedAt: toIso(s.applicationDeadline),
        });
      }
    }
  }

  if (activeScopes.has('applications')) {
    for (const t of trackers) {
      const kindLabel = OPPORTUNITY_KIND_AR[t.opportunityKind || 'SCHOLARSHIP'] || 'فرصة أكاديمية';
      if (matches(t.opportunityTitle, t.scholarshipSlug, t.scholarshipId, t.stage, t.notes, t.status, kindLabel)) {
        items.push({
          id: `application:${t.id}`,
          scope: 'applications',
          title: t.opportunityTitle || t.scholarshipSlug || t.scholarshipId,
          subtitle: `${kindLabel} • مرحلة التقديم: ${t.stage}`,
          status: t.status,
          targetTab: 'OPPORTUNITIES',
          targetSubTab: 'APPLICATIONS',
          targetEntityId: t.id,
          actionUrl: `/student?tab=opportunities&subtab=APPLICATIONS&trackerId=${encodeURIComponent(t.id)}`,
          updatedAt: toIso(t.updatedAt),
        });
      }
    }
  }

  if (activeScopes.has('documents')) {
    for (const d of documents) {
      if (matches(d.title, d.originalFilename, d.documentType, d.issuingAuthority, d.language)) {
        items.push({
          id: `document:${d.id}`,
          scope: 'documents',
          title: d.title,
          subtitle: `${d.documentType} • الإصدار ${d.version}`,
          status: d.verificationStatus,
          targetTab: 'OPPORTUNITIES',
          targetSubTab: 'DOCUMENTS',
          targetEntityId: d.id,
          actionUrl: `/student?tab=opportunities&subtab=DOCUMENTS&documentId=${encodeURIComponent(d.id)}`,
          updatedAt: toIso(d.updatedAt),
        });
      }
    }
  }

  if (activeScopes.has('requests')) {
    for (const r of requests) {
      const title = r.service?.displayName || r.serviceId;
      if (matches(title, r.publicId, r.status, r.serviceId)) {
        items.push({
          id: `request:${r.id}`,
          scope: 'requests',
          title,
          subtitle: `طلب خدمة • ${r.publicId}`,
          referenceCode: r.publicId,
          status: r.status,
          targetTab: 'SERVICES',
          targetSubTab: 'ORDERS',
          targetEntityId: r.id,
          actionUrl: `/student?tab=services&requestId=${encodeURIComponent(r.id)}`,
          updatedAt: toIso(r.updatedAt),
        });
      }
    }
    for (const sub of subItems) {
      if (matches(sub.serviceTitle, sub.status, sub.notes)) {
        items.push({
          id: `sub-request:${sub.id}`,
          scope: 'requests',
          title: `${sub.serviceTitle} (خدمة إضافية)`,
          subtitle: `بند فرعي ضمن طلب خدمة`,
          status: sub.status,
          targetTab: 'SERVICES',
          targetSubTab: 'ORDERS',
          targetEntityId: sub.parentRequestId,
          actionUrl: `/student?tab=services&requestId=${encodeURIComponent(sub.parentRequestId)}`,
          updatedAt: toIso(sub.updatedAt),
        });
      }
    }
  }

  if (activeScopes.has('invoices')) {
    for (const r of requests) {
      if (!r.financeInvoiceId && !r.financeInvoicePublicId) continue;
      const title = r.service?.displayName || r.publicId;
      if (matches(r.financeInvoicePublicId, r.financeInvoiceId, title, r.publicId)) {
        items.push({
          id: `invoice:${r.financeInvoiceId || r.id}`,
          scope: 'invoices',
          title: `فاتورة ${r.financeInvoicePublicId || r.publicId}`,
          subtitle: `مرتبطة بطلب: ${title}`,
          referenceCode: r.financeInvoicePublicId || r.publicId,
          status: r.invoiceLinkState,
          targetTab: 'SERVICES',
          targetSubTab: 'INVOICES',
          targetEntityId: r.financeInvoiceId || r.id,
          actionUrl: `/student?tab=services&subtab=INVOICES`,
          updatedAt: toIso(r.updatedAt),
        });
      }
    }
  }

  if (activeScopes.has('courses')) {
    for (const c of courses) {
      if (matches(c.courseName, c.courseSlug, c.status)) {
        items.push({
          id: `course:${c.courseId}`,
          scope: 'courses',
          title: c.courseName,
          subtitle: `تقدم الدورة: ${c.progressPercentage}%`,
          status: c.status,
          targetTab: 'LEARNING',
          targetSubTab: 'COURSES',
          targetEntityId: c.courseId,
          actionUrl: `/student?tab=learning`,
          updatedAt: toIso(c.updatedAt),
        });
      }
    }
  }

  if (activeScopes.has('certificates')) {
    for (const cert of certificates) {
      if (matches(cert.courseDisplayName, cert.serialNumber, cert.verificationCode, cert.status)) {
        items.push({
          id: `certificate:${cert.certificateId}`,
          scope: 'certificates',
          title: `شهادة: ${cert.courseDisplayName}`,
          subtitle: cert.serialNumber ? `رقم الشهادة: ${cert.serialNumber}` : 'شهادة منارتك الرسمية',
          referenceCode: cert.serialNumber ?? null,
          status: cert.status,
          targetTab: 'LEARNING',
          targetSubTab: 'CERTIFICATES',
          targetEntityId: cert.certificateId,
          actionUrl: `/student?tab=learning&subtab=CERTIFICATES`,
          updatedAt: toIso(cert.issuedAt),
        });
      }
    }
  }

  if (activeScopes.has('saved')) {
    for (const s of savedItems) {
      if (matches(s.displayName, s.entitySlug, s.notes, s.entityType)) {
        items.push({
          id: `saved:${s.id}`,
          scope: 'saved',
          title: s.displayName || s.entitySlug || s.entityId,
          subtitle: `محفوظ في مكتبتي (${s.entityType})`,
          targetTab: 'VAULT',
          targetEntityId: s.id,
          actionUrl: `/student?tab=vault`,
          updatedAt: toIso(s.savedAt),
        });
      }
    }
    for (const col of collections) {
      if (matches(col.name, col.description)) {
        items.push({
          id: `collection:${col.id}`,
          scope: 'saved',
          title: `مجموعة: ${col.name}`,
          subtitle: col.description || 'مجموعة محفوظات',
          targetTab: 'VAULT',
          targetEntityId: col.id,
          actionUrl: `/student?tab=vault`,
          updatedAt: toIso(col.updatedAt),
        });
      }
    }
  }

  if (activeScopes.has('messages') && supportCases.length > 0) {
    // Clause 52: strictly PUBLIC messages only — NEVER index INTERNAL admin notes
    const publicMsgs = await prisma.studentSupportMessageRecord.findMany({
      where: {
        caseId: { in: supportCases.map((c) => c.id) },
        visibility: 'PUBLIC',
      },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
    for (const m of publicMsgs) {
      if (matches(m.body)) {
        items.push({
          id: `message:${m.id}`,
          scope: 'messages',
          title: m.body.slice(0, 90),
          subtitle: m.authorKind === 'STUDENT' ? 'رسالتك في مراسلاتي' : 'رسالة من فريق منارتك',
          targetTab: 'MESSAGES',
          targetEntityId: m.id,
          actionUrl: `/student?tab=messages`,
          updatedAt: toIso(m.createdAt),
        });
      }
    }
  }

  // Group counts across all matching items before paginating
  const groupCounts = new Map<StudentSearchScope, number>();
  for (const item of items) {
    groupCounts.set(item.scope, (groupCounts.get(item.scope) ?? 0) + 1);
  }
  const groups = Array.from(groupCounts.entries()).map(([scope, count]) => ({ scope, count }));

  const offset = (page - 1) * pageSize;
  const pagedItems = items.slice(offset, offset + pageSize);

  return {
    query: rawQ,
    normalizedQuery: normQ,
    total: items.length,
    page,
    pageSize,
    hasMore: offset + pageSize < items.length,
    groups,
    items: pagedItems,
  };
}
