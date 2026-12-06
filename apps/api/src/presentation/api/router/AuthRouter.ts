import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import type { GoogleOAuthUseCase, StaffLifecycleUseCases, StudentWorkspaceUseCases } from '@manaratak/application';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import {
  IAuthService,
  IPrincipalAccessValidator,
  ISecurityService,
  ISessionManager,
  ITokenProvider,
} from '@manaratak/core';
import type {
  MfaUseCases,
  ICredentialVerifier,
  RegisterUserUseCase,
  VerifyEmailUseCase,
  ResendVerificationUseCase,
} from '@manaratak/application';
import type { ForgotPasswordUseCase, ResetPasswordUseCase } from '@manaratak/application';
import {
  AuthorizationEvaluatorService,
  IEmailVerificationTokenRepository,
  IIdentityRepository,
  IRoleAssignmentRepository,
  IRoleRepository,
} from '@manaratak/domain';
import { ResponseFormatter } from '../response/ResponseFormatter.js';
import {
  clearAuthCookies,
  readAccessCookie,
  readCookie,
  readRefreshCookie,
  setAuthCookies,
  readRememberMeCookie,
  STUDENT_SESSION_IDLE_TTL_SECONDS,
  STUDENT_SESSION_MAX_LIFETIME_SECONDS,
  STAFF_SESSION_DEFAULT_TTL_SECONDS,
  STAFF_SESSION_REMEMBER_TTL_SECONDS,
} from '../../security/HttpOnlyAuthCookies.js';
import type { AuthSessionTokens, SessionCreationOptions, SessionRotationOptions } from '@manaratak/core';
import type {
  ChangePasswordUseCase,
  DisablePasswordCredentialUseCase,
} from '@manaratak/application';
import { AuthMiddleware } from '../../middleware/AuthMiddleware.js';
import { SecurityMiddlewareFactory } from '../../security/SecurityMiddlewareFactory.js';
import { KNOWN_ADMIN_PERMISSIONS } from '../../security/AdminPermissionCatalog.js';
import { emitSecurityNotification } from '@manaratak/infrastructure';

export class AuthRouter {
  public static create(cradle: {
    mfaUseCases?: MfaUseCases;
    authService: IAuthService;
    staffLifecycleUseCases?: StaffLifecycleUseCases;
    identityRepository: IIdentityRepository;
    securityService: ISecurityService;
    roleAssignmentRepository?: IRoleAssignmentRepository;
    roleRepository?: IRoleRepository;
    authEvaluatorService?: AuthorizationEvaluatorService;
    tokenProvider?: ITokenProvider;
    sessionManager?: ISessionManager;
    principalAccessValidator: IPrincipalAccessValidator;
    credentialVerifier?: ICredentialVerifier;
    forgotPasswordUseCase: ForgotPasswordUseCase;
    resetPasswordUseCase: ResetPasswordUseCase;
    authRateLimitKey: (value: string) => string;
    registerUserUseCase?: RegisterUserUseCase;
    verifyEmailUseCase?: VerifyEmailUseCase;
    resendVerificationUseCase?: ResendVerificationUseCase;
    emailVerificationTokenRepository?: IEmailVerificationTokenRepository;
    googleOAuthUseCase?: GoogleOAuthUseCase;
    googleOAuthConfig?: {
      clientId: string;
      clientSecret: string;
      redirectUri: string;
      publicWebUrl: string;
      stateSigningSecret: string;
      secureCookie: boolean;
    };
    changePasswordUseCase?: ChangePasswordUseCase;
    disablePasswordCredentialUseCase?: DisablePasswordCredentialUseCase;
    studentWorkspaceUseCases?: StudentWorkspaceUseCases;
    prisma?: any;
  }): Router {
    const {
      authService,
      identityRepository,
      securityService,
      roleAssignmentRepository,
      roleRepository,
      tokenProvider,
      sessionManager,
      principalAccessValidator,
      credentialVerifier,
    } = cradle;
    const router = Router();
    router.use((_req, res, next) => {
      res.setHeader('Cache-Control', 'no-store');
      next();
    });
    const responseFormatter = new ResponseFormatter('v1');
    const inFlightRefreshes = new Map<string, Promise<AuthSessionTokens>>();

    const isTransientAuthStorageError = (error: unknown): boolean => {
      if (!error || typeof error !== 'object') return false;
      const err = error as { code?: unknown; message?: unknown; name?: unknown };
      const code = typeof err.code === 'string' ? err.code : '';
      const message = typeof err.message === 'string' ? err.message : '';
      if (
        code === 'P1001' ||
        code === 'P1002' ||
        code === 'P1008' ||
        code === 'P1017' ||
        code === 'P2024' ||
        code === 'P2034' ||
        code === 'ECONNREFUSED' ||
        code === 'ECONNRESET' ||
        code === 'ETIMEDOUT' ||
        code === 'EPIPE' ||
        code === '57P01' ||
        code === '57P02' ||
        code === '57P03' ||
        code === '08001' ||
        code === '08003' ||
        code === '08006'
      ) {
        return true;
      }
      return (
        message === 'AUTHENTICATION_STATE_UNAVAILABLE' ||
        /Can't reach database server|Connection terminated|Connection refused|Timed out fetching a new connection|database system is shutting down/i.test(
          message,
        )
      );
    };

    const summarizeDeviceLabel = (userAgentRaw: string | undefined): string => {
      const ua = (userAgentRaw || '').trim();
      if (!ua) return 'متصفح ويب';
      const browser = /Edg\//i.test(ua)
        ? 'Edge'
        : /OPR\//i.test(ua)
          ? 'Opera'
          : /Chrome\//i.test(ua) && !/Chromium/i.test(ua)
            ? 'Chrome'
            : /Firefox\//i.test(ua)
              ? 'Firefox'
              : /Safari\//i.test(ua) && !/Chrome\//i.test(ua)
                ? 'Safari'
                : 'متصفح';
      const os = /iPhone|iPad|iOS/i.test(ua)
        ? 'iOS'
        : /Android/i.test(ua)
          ? 'Android'
          : /Windows/i.test(ua)
            ? 'Windows'
            : /Mac OS X|Macintosh/i.test(ua)
              ? 'macOS'
              : /Linux/i.test(ua)
                ? 'Linux'
                : '';
      return os ? `${browser} — ${os}` : browser;
    };

    const extractSessionClientMetadata = (req: Request) => {
      const rawUa = typeof req.headers['user-agent'] === 'string' ? req.headers['user-agent'].trim() : '';
      const rawIp = (req.ip || req.socket?.remoteAddress || '').trim();
      return {
        userAgent: rawUa ? rawUa.slice(0, 512) : null,
        deviceLabel: summarizeDeviceLabel(rawUa),
        ipAddress: rawIp ? rawIp.slice(0, 64) : null,
      };
    };

    const isStrictStudentAssignments = (assignments: Array<{ roleId: string }>): boolean =>
      assignments.length > 0 && assignments.every((role) => role.roleId === 'student');

    const buildStudentPersistentSessionOptions = (req: Request): SessionCreationOptions => ({
      sessionTtlSeconds: STUDENT_SESSION_IDLE_TTL_SECONDS,
      slidingTtlSeconds: STUDENT_SESSION_IDLE_TTL_SECONDS,
      absoluteMaxLifetimeSeconds: STUDENT_SESSION_MAX_LIFETIME_SECONDS,
      sessionPolicy: 'STUDENT_PERSISTENT',
      ...extractSessionClientMetadata(req),
    });

    const buildStaffStrictSessionOptions = (req: Request, rememberMe?: boolean): SessionCreationOptions => {
      const ttl = rememberMe ? STAFF_SESSION_REMEMBER_TTL_SECONDS : STAFF_SESSION_DEFAULT_TTL_SECONDS;
      return {
        sessionTtlSeconds: ttl,
        slidingTtlSeconds: null,
        absoluteMaxLifetimeSeconds: ttl,
        sessionPolicy: 'STAFF_STRICT',
        ...extractSessionClientMetadata(req),
      };
    };

    const computeRemainingRefreshMaxAgeMs = (tokens: AuthSessionTokens, fallbackSeconds: number): number => {
      if (tokens.expiresAt instanceof Date) {
        const remainingMs = tokens.expiresAt.getTime() - Date.now();
        if (remainingMs > 0) return remainingMs;
      }
      return fallbackSeconds * 1000;
    };
    const credentialCsrfGuard = (req: Request, res: Response, next: NextFunction) => {
      if (readAccessCookie(req) && !readRefreshCookie(req)) {
        res.status(403).json({ error: { code: 'CSRF_SESSION_REQUIRED' } });
        return;
      }
      return SecurityMiddlewareFactory.createCsrfGuard(securityService)(req, res, next);
    };

    const { forgotPasswordUseCase, resetPasswordUseCase, authRateLimitKey } = cradle;
    if (!forgotPasswordUseCase || !resetPasswordUseCase || !authRateLimitKey) {
      throw new Error('AUTH_DEPENDENCIES_REQUIRED');
    }
    const authBudget =
      (
        action: string,
        budget: number,
        windowMs: number,
        identifier: (req: Request) => string | undefined,
      ) =>
      async (req: Request, res: Response, next: NextFunction) => {
        try {
          const ip = req.ip || req.socket.remoteAddress || 'unknown';
          const account = identifier(req);
          const limits = await Promise.all([
            securityService
              .getRateLimiter()
              .consume(`auth:${action}:ip:${ip}`, Math.max(10, budget * 4), windowMs),
            ...(account
              ? [
                  securityService
                    .getRateLimiter()
                    .consume(
                      `auth:${action}:account:${authRateLimitKey(account)}`,
                      budget,
                      windowMs,
                    ),
                ]
              : []),
          ]);
          if (limits.some((limit) => !limit.allowed)) {
            const retryAfter = Math.max(
              1,
              Math.ceil((Math.max(...limits.map((limit) => limit.resetTime)) - Date.now()) / 1000),
            );
            res.setHeader('Retry-After', String(retryAfter));
            res.status(429).json(
              responseFormatter.error({
                code: 'AUTH_RATE_LIMITED',
                message: 'Too many authentication attempts. Please try again later.',
              }),
            );
            return;
          }
          next();
        } catch {
          res.status(503).json(
            responseFormatter.error({
              code: 'AUTH_UNAVAILABLE',
              message: 'Authentication is temporarily unavailable.',
            }),
          );
        }
      };
    router.post(
      '/staff-invitations/accept',
      (req, res, next) => {
        if (!tokenProvider || !sessionManager) {
          res.status(401).json({ error: { code: 'AUTH_REQUIRED' } });
          return;
        }
        return new AuthMiddleware(
          tokenProvider,
          sessionManager,
          principalAccessValidator,
          cradle.mfaUseCases,
        ).generate()(req, res, next);
      },
      credentialCsrfGuard,
      authBudget('staff-invitation', 5, 15 * 60000, (req) => req.authUserId),
      async (req, res) => {
        try {
          if (!cradle.staffLifecycleUseCases) throw Error('STAFF_LIFECYCLE_NOT_READY');
          const input = z
            .object({
              id: z.string().uuid(),
              token: z.string().regex(/^[a-zA-Z0-9_-]{43}$/),
              confirm: z.literal(true),
            })
            .strict()
            .parse(req.body);
          const result = await cradle.staffLifecycleUseCases.accept(input, {
            actorId: req.authUserId!,
            source: 'authenticated-staff-acceptance',
          });
          res.json(responseFormatter.success(result));
        } catch (error) {
          const unavailable =
            error instanceof Error && error.message === 'STAFF_LIFECYCLE_NOT_READY';
          res.status(unavailable ? 503 : 400).json({
            error: {
              code: unavailable ? 'STAFF_LIFECYCLE_NOT_READY' : 'STAFF_INVITATION_DENIED',
            },
          });
        }
      },
    );
    const emailKey = (field: string) => (req: Request) =>
      typeof req.body?.[field] === 'string'
        ? req.body[field].trim().toLowerCase().slice(0, 255)
        : undefined;
    const tokenKey = (req: Request) =>
      typeof req.body?.token === 'string' ? req.body.token.trim().slice(0, 512) : undefined;

    router.post(
      '/change-password',
      (req, res, next) => {
        if (!tokenProvider || !sessionManager) {
          res.status(401).json({ message: 'Unauthorized' });
          return;
        }
        return new AuthMiddleware(
          tokenProvider,
          sessionManager,
          principalAccessValidator,
          cradle.mfaUseCases,
        ).generate()(req, res, next);
      },
      credentialCsrfGuard,
      async (req, res) => {
        try {
          const limit = await securityService
            .getRateLimiter()
            .consume(`auth:change-password:${req.authUserId}`, 5, 15 * 60 * 1000);
          if (!limit.allowed) {
            res.status(429).json({ error: { code: 'AUTH_RATE_LIMITED' } });
            return;
          }
          const input = z
            .object({
              currentPassword: z.string().min(1).max(128),
              newPassword: z.string().min(8).max(128),
            })
            .strict()
            .safeParse(req.body);
          if (!input.success) {
            res.status(400).json({ error: { code: 'VALIDATION_ERROR' } });
            return;
          }
          if (!cradle.changePasswordUseCase) {
            res.status(503).json({ error: { code: 'AUTH_UNAVAILABLE' } });
            return;
          }
          await cradle.changePasswordUseCase.execute(req.authUserId!, input.data);
          if (cradle.prisma) {
            await emitSecurityNotification(cradle.prisma, {
              studentId: req.authUserId!,
              eventKey: 'password-changed',
              title: 'تم تغيير كلمة المرور بنجاح',
              message: 'تم تحديث كلمة المرور الخاصة بحسابك وإنهاء الجلسات الأخرى لأمانك.',
            }).catch(() => {});
          }
          clearAuthCookies(res);
          res.status(200).json(responseFormatter.success({ loginRequired: true }));
        } catch {
          res.status(400).json({ error: { code: 'PASSWORD_CHANGE_DENIED' } });
        }
      },
    );

    router.post(
      '/credentials/:identityId/disable',
      (req, res, next) => {
        if (!tokenProvider || !sessionManager) {
          res.status(401).json({ message: 'Unauthorized' });
          return;
        }
        return new AuthMiddleware(
          tokenProvider,
          sessionManager,
          principalAccessValidator,
          cradle.mfaUseCases,
        ).generate()(req, res, next);
      },
      credentialCsrfGuard,
      async (req, res) => {
        try {
          const input = z
            .object({ changeId: z.string().trim().min(6) })
            .strict()
            .safeParse(req.body);
          if (!input.success) {
            res.status(400).json({ error: { code: 'VALIDATION_ERROR' } });
            return;
          }
          if (!cradle.disablePasswordCredentialUseCase) {
            res.status(503).json({ error: { code: 'AUTH_UNAVAILABLE' } });
            return;
          }
          await cradle.disablePasswordCredentialUseCase.execute(
            req.authUserId!,
            String(req.params.identityId),
            input.data.changeId,
          );
          res.status(200).json(responseFormatter.success({ disabled: true }));
        } catch {
          res.status(403).json({ error: { code: 'CREDENTIAL_OPERATION_DENIED' } });
        }
      },
    );

    const authenticateMfa = (req: Request, res: Response, next: NextFunction) => {
      if (!tokenProvider || !sessionManager) {
        res.status(401).json({ error: { code: 'SESSION_REQUIRED' } });
        return;
      }
      return new AuthMiddleware(
        tokenProvider,
        sessionManager,
        principalAccessValidator,
        cradle.mfaUseCases,
      ).generate()(req, res, next);
    };
    const mfaFailure = (res: Response, error: unknown) => {
      const code = error instanceof Error ? error.message : '';
      const unavailable = /UNAVAILABLE|TRANSACTION_REQUIRED/.test(code);
      res
        .status(unavailable ? 503 : 400)
        .json({ error: { code: unavailable ? 'MFA_UNAVAILABLE' : 'MFA_OPERATION_DENIED' } });
    };
    router.get('/mfa', authenticateMfa, async (req, res) => {
      try {
        if (!cradle.mfaUseCases) throw new Error('MFA_UNAVAILABLE');
        res.json(
          responseFormatter.success(
            await cradle.mfaUseCases.status(req.authUserId!, req.authSessionId),
          ),
        );
      } catch (error) {
        mfaFailure(res, error);
      }
    });
    router.post('/mfa/enroll', authenticateMfa, credentialCsrfGuard, async (req, res) => {
      try {
        if (!cradle.mfaUseCases) throw new Error('MFA_UNAVAILABLE');
        const limit = await securityService
          .getRateLimiter()
          .consume(`mfa:enroll:${req.authUserId}`, 5, 15 * 60_000);
        if (!limit.allowed) {
          res.status(429).json({ error: { code: 'AUTH_RATE_LIMITED' } });
          return;
        }
        const body = z
          .object({ password: z.string().min(1).max(128) })
          .strict()
          .parse(req.body);
        res.json(
          responseFormatter.success(await cradle.mfaUseCases.begin(req.authUserId!, body.password)),
        );
      } catch (error) {
        mfaFailure(res, error);
      }
    });
    router.post('/mfa/confirm', authenticateMfa, credentialCsrfGuard, async (req, res) => {
      try {
        if (!cradle.mfaUseCases) throw new Error('MFA_UNAVAILABLE');
        const limit = await securityService
          .getRateLimiter()
          .consume(`mfa:confirm:${req.authUserId}`, 5, 15 * 60_000);
        if (!limit.allowed) {
          res.status(429).json({ error: { code: 'AUTH_RATE_LIMITED' } });
          return;
        }
        const body = z
          .object({ code: z.string().regex(/^\d{6}$/) })
          .strict()
          .parse(req.body);
        await cradle.mfaUseCases.confirm(req.authUserId!, body.code);
        if (cradle.prisma) {
          await emitSecurityNotification(cradle.prisma, {
            studentId: req.authUserId!,
            eventKey: 'mfa-enabled',
            title: 'تم تفعيل التحقق بخطوتين (MFA)',
            message: 'تم تفعيل التحقق بخطوتين لحماية حسابك. يُنصح بحفظ رموز الاسترداد.',
          }).catch(() => {});
        }
        clearAuthCookies(res);
        res.json(responseFormatter.success({ enabled: true, loginRequired: true }));
      } catch (error) {
        mfaFailure(res, error);
      }
    });
    router.post('/mfa/disable', authenticateMfa, credentialCsrfGuard, async (req, res) => {
      try {
        if (!cradle.mfaUseCases) throw new Error('MFA_UNAVAILABLE');
        const limit = await securityService
          .getRateLimiter()
          .consume(`mfa:disable:${req.authUserId}`, 5, 15 * 60_000);
        if (!limit.allowed) {
          res.status(429).json({ error: { code: 'AUTH_RATE_LIMITED' } });
          return;
        }
        const body = z
          .object({ password: z.string().min(1).max(128), code: z.string().regex(/^\d{6}$/) })
          .strict()
          .parse(req.body);
        await cradle.mfaUseCases.disable(req.authUserId!, body.password, body.code);
        if (cradle.prisma) {
          await emitSecurityNotification(cradle.prisma, {
            studentId: req.authUserId!,
            eventKey: 'mfa-disabled',
            title: 'تم إيقاف التحقق بخطوتين (MFA)',
            message: 'تم تعطيل التحقق بخطوتين لحسابك بناءً على طلبك.',
          }).catch(() => {});
        }
        clearAuthCookies(res);
        res.json(responseFormatter.success({ enabled: false, loginRequired: true }));
      } catch (error) {
        mfaFailure(res, error);
      }
    });
    router.post('/mfa/step-up', authenticateMfa, credentialCsrfGuard, async (req, res) => {
      try {
        if (!cradle.mfaUseCases) throw new Error('MFA_UNAVAILABLE');
        const limit = await securityService
          .getRateLimiter()
          .consume(`mfa:step-up:${req.authUserId}`, 5, 15 * 60_000);
        if (!limit.allowed) {
          res.status(429).json({ error: { code: 'AUTH_RATE_LIMITED' } });
          return;
        }
        const body = z
          .object({ password: z.string().min(1).max(128), code: z.string().regex(/^\d{6}$/) })
          .strict()
          .parse(req.body);
        await cradle.mfaUseCases.stepUp(
          req.authUserId!,
          req.authSessionId!,
          body.password,
          body.code,
        );
        res.json(responseFormatter.success({ stepUpFresh: true }));
      } catch (error) {
        mfaFailure(res, error);
      }
    });

    // Public verification contract for asymmetric access-token consumers.
    router.get('/jwks.json', (_req: Request, res: Response) => {
      if (!tokenProvider?.getJwks) {
        res.status(503).json(
          responseFormatter.error({
            code: 'JWKS_UNAVAILABLE',
            message: 'Token verification keys are unavailable',
          }),
        );
        return;
      }
      res.status(200).json(tokenProvider.getJwks());
    });

    // 0. GET /csrf-token
    router.get('/csrf-token', async (req: Request, res: Response) => {
      if (!securityService) {
        res.status(503).json(
          responseFormatter.error({
            code: 'SECURITY_SERVICE_UNAVAILABLE',
            message: 'CSRF protection is unavailable',
          }),
        );
        return;
      }
      const refreshToken = readRefreshCookie(req);
      if (!refreshToken || !tokenProvider || !sessionManager) {
        res.status(401).json(
          responseFormatter.error({
            code: 'CSRF_SESSION_REQUIRED',
            message: 'An authenticated session is required',
          }),
        );
        return;
      }
      try {
        await tokenProvider.validateRefreshToken(refreshToken);
        const refreshSession = await sessionManager.findRefreshSession(refreshToken);
        if (
          !refreshSession ||
          !(await sessionManager.isSessionActive(
            refreshSession.userId,
            refreshSession.sessionId,
          )) ||
          !(await principalAccessValidator.isAuthenticationAllowed(refreshSession.userId))
        ) {
          if (refreshSession) await sessionManager.revokeAllSessions(refreshSession.userId);
          throw new Error('Inactive session');
        }
        const token = securityService.generateCsrfToken(refreshToken);
        res.setHeader('X-CSRF-Token', token);
        res.status(200).json(responseFormatter.success({ csrfToken: token }));
      } catch (error) {
        if (isTransientAuthStorageError(error)) {
          res.status(503).json(
            responseFormatter.error({
              code: 'AUTH_UNAVAILABLE',
              message: 'Authentication is temporarily unavailable.',
            }),
          );
          return;
        }
        clearAuthCookies(res);
        res.status(401).json(
          responseFormatter.error({
            code: 'CSRF_SESSION_REQUIRED',
            message: 'An authenticated session is required',
          }),
        );
      }
    });

    const buildAuthenticatedIdentityPayload = async (
      req: Request,
      principalId: string,
      preloadedIdentity?: Awaited<ReturnType<typeof identityRepository.findById>>,
      preloadedAssignments?: Array<{ roleId: string }>,
    ) => {
      const [identity, assignments] = await Promise.all([
        preloadedIdentity !== undefined
          ? Promise.resolve(preloadedIdentity)
          : identityRepository.findById(principalId),
        preloadedAssignments !== undefined
          ? Promise.resolve(preloadedAssignments)
          : roleAssignmentRepository && roleRepository
            ? roleAssignmentRepository.findByIdentityId(principalId)
            : Promise.resolve([] as Array<{ roleId: string }>),
      ]);
      if (!identity) return null;
      const displayName = identity.user?.profile.props.displayName || principalId;
      const primaryEmail = identity.user?.contactRegistry.primaryEmail || '';

      const roles: string[] = [];
      const roleNames: string[] = [];
      const effectivePermissions = new Set<string>();
      const conditionalPermissions = new Set<string>();

      if (roleRepository && assignments.length > 0) {
        const fetchedRoles = await Promise.all(
          assignments.map((assign) => {
            roles.push(assign.roleId);
            return roleRepository.findById(assign.roleId);
          }),
        );
        for (const role of fetchedRoles) {
          if (!role) continue;
          roleNames.push(role.name);
          for (const permRef of role.permissions) {
            const permVal =
              typeof permRef === 'string'
                ? permRef
                : (permRef as any)?.permission || (permRef as any)?.value || String(permRef);
            if (!permVal) continue;
            if (!role.policyIds?.length) {
              effectivePermissions.add(permVal);
              continue;
            }
            if (!cradle.authEvaluatorService) continue;
            const prefix =
              permVal === '*' ? '' : permVal.endsWith(':*') ? permVal.slice(0, -1) : null;
            const candidates =
              prefix === null
                ? [permVal]
                : KNOWN_ADMIN_PERMISSIONS.filter((value) => value.startsWith(prefix));
            for (const candidate of candidates) {
              conditionalPermissions.add(candidate);
            }
          }
        }
        const candidates = [...conditionalPermissions];
        if (candidates.length && cradle.authEvaluatorService) {
          const context = {
            ip: req.ip || req.socket?.remoteAddress || undefined,
            requestTime: new Date(),
            userAgent: req.headers['user-agent'],
            correlationId: req.headers['x-correlation-id'],
          };
          if (cradle.authEvaluatorService.evaluatePermissions) {
            const decisions = await cradle.authEvaluatorService.evaluatePermissions(
              principalId,
              candidates,
              context,
            );
            candidates.forEach((candidate, index) => {
              if (decisions[index]?.isGranted) effectivePermissions.add(candidate);
            });
          } else {
            for (const candidate of candidates) {
              const decision = await cradle.authEvaluatorService.evaluatePermission(
                principalId,
                candidate,
                context,
              );
              if (decision.isGranted) effectivePermissions.add(candidate);
            }
          }
        }
      }

      return {
        principalId,
        displayName,
        primaryEmail,
        isEmailVerified: Boolean(identity.user?.contactRegistry.isEmailVerified),
        primaryPhone: identity.user?.contactRegistry.primaryPhone ?? null,
        isPhoneVerified: Boolean(identity.user?.contactRegistry.isPhoneVerified),
        roles,
        roleNames,
        effectivePermissions: Array.from(effectivePermissions),
      };
    };

    // 0.1 GET /me (Permission-aware current-user contract)
    router.get('/me', async (req: Request, res: Response) => {
      try {
        let principalId: string | null = (req as any).authUserId || null;
        let principalValidated = false;

        if (!principalId) {
          const authHeader = req.headers.authorization;
          const token =
            readAccessCookie(req) ||
            (authHeader?.startsWith('Bearer ') ? authHeader.substring(7).trim() : null);
          if (token && tokenProvider) {
            let checkingStorage = false;
            try {
              const provider = tokenProvider as ITokenProvider & {
                verifyAccessTokenSync?: (value: string) => { userId?: string; sessionId?: string };
              };
              const payload = provider.verifyAccessTokenSync
                ? provider.verifyAccessTokenSync(token)
                : await provider.verifyAccessToken(token);
              if (payload?.userId && payload.sessionId && sessionManager) {
                checkingStorage = true;
                const [sessionActive, authAllowed, mfaOk] = await Promise.all([
                  sessionManager.isSessionActive(payload.userId, payload.sessionId),
                  principalAccessValidator.isAuthenticationAllowed(payload.userId),
                  cradle.mfaUseCases
                    ? cradle.mfaUseCases.sessionAuthenticated(payload.userId, payload.sessionId)
                    : Promise.resolve(true),
                ]);
                if (sessionActive && authAllowed && mfaOk) {
                  principalId = payload.userId;
                  principalValidated = true;
                }
              }
            } catch {
              if (checkingStorage) {
                res.status(503).json(
                  responseFormatter.error({
                    code: 'AUTH_UNAVAILABLE',
                    message: 'Authentication is temporarily unavailable.',
                  }),
                );
                return;
              }
              // Invalid or expired tokens remain unauthenticated.
            }
          }
        }

        if (!principalId) {
          res.status(401).json(
            responseFormatter.error({
              code: 'UNAUTHORIZED',
              message: 'Authentication required',
            }),
          );
          return;
        }

        if (
          !principalValidated &&
          !(await principalAccessValidator.isAuthenticationAllowed(principalId))
        ) {
          if (sessionManager) await sessionManager.revokeAllSessions(principalId);
          res.status(401).json(
            responseFormatter.error({
              code: 'SESSION_NOT_ACTIVE',
              message: 'Authentication required',
            }),
          );
          return;
        }
        const identityPayload = await buildAuthenticatedIdentityPayload(req, principalId);
        if (!identityPayload) {
          res.status(401).json(
            responseFormatter.error({
              code: 'SESSION_NOT_ACTIVE',
              message: 'Authentication required',
            }),
          );
          return;
        }

        res.status(200).json(responseFormatter.success(identityPayload));
      } catch {
        res.status(500).json(
          responseFormatter.error({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Failed to retrieve current user session',
          }),
        );
      }
    });

    // 1. POST /login
    router.post('/login', async (req: Request, res: Response) => {
      try {
        const schema = z.object({
          email: z.string().trim().email('Invalid email address').max(255),
          password: z.string().min(1, 'Password is required').max(128),
          rememberMe: z.boolean().optional(),
          mfaCode: z
            .string()
            .regex(/^\d{6}$/)
            .optional(),
        }).strict();

        const parseResult = schema.safeParse(req.body);
        if (!parseResult.success) {
          res.status(400).json(
            responseFormatter.error({
              code: 'VALIDATION_ERROR',
              message: parseResult.error.issues[0]?.message || 'Validation failed',
            }),
          );
          return;
        }

        const { email, password, rememberMe, mfaCode } = parseResult.data;
        const accountKey = authRateLimitKey(email.trim().toLowerCase());
        const remoteAddress = req.ip || req.socket.remoteAddress || 'unknown';
        const [accountLimit, accountIpLimit, ipSprayLimit] = await Promise.all([
          securityService
            .getRateLimiter()
            .consume(`auth:account:${accountKey}`, 20, 15 * 60 * 1000),
          securityService
            .getRateLimiter()
            .consume(`auth:account-ip:${accountKey}:${remoteAddress}`, 8, 15 * 60 * 1000),
          securityService
            .getRateLimiter()
            .consume(`auth:login:ip:${remoteAddress}`, 30, 15 * 60 * 1000),
        ]);
        if (!accountLimit.allowed || !accountIpLimit.allowed || !ipSprayLimit.allowed) {
          res.status(429).json(
            responseFormatter.error({
              code: 'AUTH_RATE_LIMITED',
              message: 'Too many authentication attempts. Please try again later.',
            }),
          );
          return;
        }
        const identity = await identityRepository.findByEmail(email);

        if (!identity) {
          await credentialVerifier?.verifyDummy?.(password);
          res.status(401).json(
            responseFormatter.error({
              code: 'UNAUTHORIZED',
              message: 'Invalid credentials or identity not found',
            }),
          );
          return;
        }

        const identityId = identity.id.toString();
        const preloadedAssignments = roleAssignmentRepository
          ? await roleAssignmentRepository.findByIdentityId(identityId)
          : undefined;
        const isStrictStudent = preloadedAssignments
          ? isStrictStudentAssignments(preloadedAssignments)
          : false;

        let tokens: AuthSessionTokens;
        try {
          const sessionPolicyInput = isStrictStudent
            ? buildStudentPersistentSessionOptions(req)
            : preloadedAssignments !== undefined
              ? buildStaffStrictSessionOptions(req, !!rememberMe)
              : rememberMe
                ? 30 * 24 * 60 * 60
                : 7 * 24 * 60 * 60;
          tokens = await (authService as any).login(
            identityId,
            password,
            sessionPolicyInput,
            mfaCode,
          );
        } catch (authError) {
          if (isTransientAuthStorageError(authError)) {
            res.status(503).json(
              responseFormatter.error({
                code: 'AUTH_UNAVAILABLE',
                message: 'Authentication is temporarily unavailable.',
              }),
            );
            return;
          }
          if (authError instanceof Error && authError.message === 'MFA_REQUIRED') {
            res
              .status(401)
              .json(responseFormatter.error({ code: 'MFA_REQUIRED', message: 'MFA_REQUIRED' }));
            return;
          }
          res.status(401).json(
            responseFormatter.error({
              code: 'UNAUTHORIZED',
              message: 'Invalid credentials or identity not found',
            }),
          );
          return;
        }

        if (isStrictStudent || tokens.sessionPolicy === 'STUDENT_PERSISTENT') {
          setAuthCookies(res, tokens, {
            persistent: true,
            refreshMaxAgeMs: computeRemainingRefreshMaxAgeMs(
              tokens,
              STUDENT_SESSION_IDLE_TTL_SECONDS,
            ),
          });
        } else if (preloadedAssignments !== undefined) {
          setAuthCookies(res, tokens, {
            persistent: Boolean(rememberMe),
            refreshMaxAgeMs: computeRemainingRefreshMaxAgeMs(
              tokens,
              rememberMe ? STAFF_SESSION_REMEMBER_TTL_SECONDS : STAFF_SESSION_DEFAULT_TTL_SECONDS,
            ),
          });
        } else {
          setAuthCookies(res, tokens, !!rememberMe);
        }
        const identitySummary = await buildAuthenticatedIdentityPayload(
          req,
          identityId,
          identity,
          preloadedAssignments,
        ).catch(() => null);
        res.status(200).json(
          responseFormatter.success({
            authenticated: true,
            ...(identitySummary ? { identity: identitySummary } : {}),
          }),
        );
      } catch {
        res.status(500).json(
          responseFormatter.error({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred during login',
          }),
        );
      }
    });

    // 2. POST /refresh
    router.post(
      '/refresh',
      authBudget('refresh', 30, 15 * 60_000, () => undefined),
      credentialCsrfGuard,
      async (req: Request, res: Response) => {
      try {
        const refreshToken = readRefreshCookie(req);
        if (!refreshToken) {
          res
            .status(401)
            .json(
              responseFormatter.error({ code: 'INVALID_TOKEN', message: 'Session is unavailable' }),
            );
          return;
        }
        const rememberMe = readRememberMeCookie(req);
        const flightKey = createHash('sha256').update(refreshToken).digest('hex');
        let pendingRefresh = inFlightRefreshes.get(flightKey);
        if (!pendingRefresh) {
          pendingRefresh = (async () => {
            let rotationOptions: SessionRotationOptions | undefined;
            if (sessionManager && roleAssignmentRepository) {
              const existingSession = await sessionManager.findRefreshSession(refreshToken);
              const clientMeta = extractSessionClientMetadata(req);
              if (existingSession && (!existingSession.sessionPolicy || existingSession.sessionPolicy === 'STANDARD')) {
                const roles = await roleAssignmentRepository.findByIdentityId(existingSession.userId);
                if (isStrictStudentAssignments(roles)) {
                  rotationOptions = {
                    ...clientMeta,
                    upgradePolicyIfStandard: {
                      sessionPolicy: 'STUDENT_PERSISTENT',
                      slidingTtlSeconds: STUDENT_SESSION_IDLE_TTL_SECONDS,
                      absoluteMaxLifetimeSeconds: STUDENT_SESSION_MAX_LIFETIME_SECONDS,
                    },
                  };
                } else {
                  rotationOptions = clientMeta;
                }
              } else if (existingSession) {
                rotationOptions = clientMeta;
              }
            }
            return rotationOptions !== undefined
              ? await authService.refreshTokens(refreshToken, rotationOptions)
              : await authService.refreshTokens(refreshToken);
          })();
          inFlightRefreshes.set(flightKey, pendingRefresh);
          pendingRefresh.finally(() => {
            if (inFlightRefreshes.get(flightKey) === pendingRefresh) {
              inFlightRefreshes.delete(flightKey);
            }
          }).catch(() => {});
        }
        const tokens = await pendingRefresh;
        if (tokens.sessionPolicy === 'STUDENT_PERSISTENT') {
          setAuthCookies(res, tokens, {
            persistent: true,
            refreshMaxAgeMs: computeRemainingRefreshMaxAgeMs(
              tokens,
              STUDENT_SESSION_IDLE_TTL_SECONDS,
            ),
          });
        } else if (tokens.sessionPolicy === 'STAFF_STRICT') {
          setAuthCookies(res, tokens, {
            persistent: rememberMe,
            refreshMaxAgeMs: computeRemainingRefreshMaxAgeMs(
              tokens,
              rememberMe ? STAFF_SESSION_REMEMBER_TTL_SECONDS : STAFF_SESSION_DEFAULT_TTL_SECONDS,
            ),
          });
        } else {
          setAuthCookies(res, tokens, rememberMe);
        }
        res.status(200).json(
          responseFormatter.success({
            authenticated: true,
          }),
        );
      } catch (error) {
        if (isTransientAuthStorageError(error)) {
          res.status(503).json(
            responseFormatter.error({
              code: 'AUTH_UNAVAILABLE',
              message: 'Authentication is temporarily unavailable.',
            }),
          );
          return;
        }
        clearAuthCookies(res);
        res.status(401).json(
          responseFormatter.error({
            code: 'INVALID_TOKEN',
            message: 'Session revoked, expired, or invalid refresh token',
          }),
        );
      }
    });

    // 3. POST /logout
    router.post('/logout', credentialCsrfGuard, async (req: Request, res: Response) => {
      let failed = false;
      try {
        const refreshToken = readRefreshCookie(req);
        if (refreshToken && authService) {
          try {
            await authService.logoutCurrentSession(refreshToken);
          } catch {
            failed = true;
          }
        }
      } finally {
        clearAuthCookies(res);
      }
      if (failed) {
        res.status(401).json(
          responseFormatter.error({
            code: 'LOGOUT_FAILED',
            message: 'Session logout could not be confirmed',
          }),
        );
      } else {
        res.status(200).json(responseFormatter.success({ message: 'Successfully logged out' }));
      }
    });

    router.post(
      '/register',
      authBudget('register', 5, 60 * 60_000, emailKey('primaryEmail')),
      async (req: Request, res: Response) => {
        const parsed = z
          .object({
            displayName: z
              .string()
              .trim()
              .min(2)
              .max(120)
              .refine((value) => !/[\u0000-\u001F\u007F<>]/.test(value), {
                message: 'Invalid characters in display name',
              }),
            primaryEmail: z.string().trim().email().max(255),
            password: z.string().min(8).max(128),
            preferredLanguage: z.enum(['ar', 'en']).optional(),
          })
          .strict()
          .safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json(
            responseFormatter.error({
              code: 'VALIDATION_ERROR',
              message: 'Invalid registration input',
            }),
          );
          return;
        }
        if (!cradle.registerUserUseCase) {
          res.status(503).json(
            responseFormatter.error({
              code: 'AUTH_UNAVAILABLE',
              message: 'Registration unavailable',
            }),
          );
          return;
        }
        try {
          await cradle.registerUserUseCase.execute(parsed.data);
          res.status(202).json(
            responseFormatter.success({
              registrationPending: true,
              message: 'If registration can proceed, check your email for the next step.',
            }),
          );
        } catch (error: any) {
          if (error.code === 'EMAIL_ALREADY_EXISTS') {
            await credentialVerifier?.verifyDummy?.(parsed.data.password);
            res.status(202).json(
              responseFormatter.success({
                registrationPending: true,
                message: 'If registration can proceed, check your email for the next step.',
              }),
            );
            return;
          }
          if (
            error.code === 'PASSWORD_TOO_SHORT' ||
            error.code === 'PASSWORD_TOO_LONG' ||
            error.code === 'PASSWORD_TOO_WEAK'
          ) {
            res.status(400).json(
              responseFormatter.error({
                code: error.code,
                message: 'Password does not meet security requirements',
              }),
            );
            return;
          }
          res.status(500).json(
            responseFormatter.error({
              code: 'REGISTRATION_FAILED',
              message: 'Registration failed',
            }),
          );
        }
      },
    );

    const verifyEmailBodySchema = z.union([
      z.object({
        email: z.string().trim().email().max(255),
        code: z.string().trim().regex(/^\d{6}$/),
      }).strict(),
      z.object({
        token: z.string().trim().min(1).max(512),
      }).strict(),
    ]);

    router.post(
      '/verify-email',
      authBudget('verify-email', 5, 15 * 60_000, (req) => emailKey('email')(req) ?? tokenKey(req)),
      async (req: Request, res: Response) => {
        const parsed = verifyEmailBodySchema.safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json(
            responseFormatter.error({
              code: 'VALIDATION_ERROR',
              message: 'Verification token or 6-digit code is required',
            }),
          );
          return;
        }
        if (!cradle.verifyEmailUseCase) {
          res.status(503).json(
            responseFormatter.error({
              code: 'AUTH_UNAVAILABLE',
              message: 'Verification unavailable',
            }),
          );
          return;
        }
        try {
          const result = await cradle.verifyEmailUseCase.execute(parsed.data);
          let authenticated = false;
          let identitySummary: Awaited<ReturnType<typeof buildAuthenticatedIdentityPayload>> = null;
          if (result.isEmailVerified && result.identityId) {
            const roles = roleAssignmentRepository
              ? await roleAssignmentRepository.findByIdentityId(result.identityId)
              : [];
            const isStrictStudent =
              roles.length > 0 && roles.every((role) => role.roleId === 'student');

            const provisionWorkspace =
              cradle.studentWorkspaceUseCases && isStrictStudent
                ? cradle.studentWorkspaceUseCases
                    .consumeIntegrationEvent({
                      eventId: `verify-email-provision:${result.identityId}`,
                      eventVersion: '1.0',
                      eventType: 'StudentIdentityCreated',
                      sourceDomain: 'IDENTITY',
                      sourceReferenceId: result.identityId,
                      studentReferenceId: result.identityId,
                      occurredAt: new Date(),
                      title: 'تم تفعيل حساب الطالب وإنشاء مساحته',
                      metadata: { identityId: result.identityId, roleId: 'student', newStatus: 'ACTIVE' },
                    })
                    .catch(() => {
                      // Workspace provisioning can still recover on next load if transient.
                    })
                : Promise.resolve();

            // Only auto-authenticate strictly-student accounts completing initial signup activation.
            const issueSession =
              result.wasProvisioned &&
              isStrictStudent &&
              typeof (authService as any).issueSessionForVerifiedIdentity === 'function'
                ? (authService as any)
                    .issueSessionForVerifiedIdentity(
                      result.identityId,
                      buildStudentPersistentSessionOptions(req),
                    )
                    .then((tokens: AuthSessionTokens) => {
                      setAuthCookies(res, tokens, {
                        persistent: true,
                        refreshMaxAgeMs: computeRemainingRefreshMaxAgeMs(
                          tokens,
                          STUDENT_SESSION_IDLE_TTL_SECONDS,
                        ),
                      });
                      authenticated = true;
                    })
                    .catch(() => {
                      authenticated = false;
                    })
                : Promise.resolve();

            const loadSummary =
              result.wasProvisioned && isStrictStudent
                ? buildAuthenticatedIdentityPayload(req, result.identityId, undefined, roles).catch(
                    () => null,
                  )
                : Promise.resolve(null);

            const [, , summary] = await Promise.all([provisionWorkspace, issueSession, loadSummary]);
            if (authenticated && summary) {
              identitySummary = summary;
            }
          }
          res.status(200).json(
            responseFormatter.success({
              ...result,
              verified: result.isEmailVerified,
              authenticated,
              ...(identitySummary ? { identity: identitySummary } : {}),
            }),
          );
        } catch (error: any) {
          // Burn active 6-digit OTP after 5 failed guesses for the same email to prevent brute force across windows.
          if ('email' in parsed.data && parsed.data.email) {
            try {
              const failBudget = await securityService
                .getRateLimiter()
                .consume(
                  `auth:verify-email-fail:${authRateLimitKey(parsed.data.email.trim().toLowerCase())}`,
                  4,
                  15 * 60_000,
                );
              if (!failBudget.allowed && cradle.emailVerificationTokenRepository?.invalidatePendingForEmail) {
                await cradle.emailVerificationTokenRepository.invalidatePendingForEmail(parsed.data.email);
              }
            } catch {
              // Non-fatal defensive burn guard
            }
          }
          const safeCodes = new Set([
            'VERIFICATION_TOKEN_INVALID',
            'VERIFICATION_TOKEN_EXPIRED',
            'VERIFICATION_TOKEN_ALREADY_USED',
            'VERIFICATION_TOKEN_REQUIRED',
          ]);
          const safeCode = safeCodes.has(error?.code) ? error.code : 'VERIFICATION_TOKEN_INVALID';
          res.status(error?.code ? 400 : 500).json(
            responseFormatter.error({
              code: error?.code ? safeCode : 'VERIFICATION_FAILED',
              message: 'Email verification failed',
            }),
          );
        }
      },
    );

    // Direct Google OAuth 2.0 + OIDC Authorization Code Flow with PKCE + Signed State + Nonce
    const GOOGLE_OAUTH_STATE_COOKIE = 'manaratak_oauth_state';
    const GOOGLE_OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

    const signGoogleStatePayload = (secret: string, payload: Record<string, unknown>): string => {
      const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
      const sig = createHmac('sha256', secret).update(`google-oauth:v1:${encoded}`).digest('base64url');
      return `${encoded}.${sig}`;
    };

    const verifyGoogleStatePayload = (secret: string, cookieValue: string): Record<string, unknown> | null => {
      const dot = cookieValue.indexOf('.');
      if (dot < 1) return null;
      const encoded = cookieValue.slice(0, dot);
      const receivedSig = cookieValue.slice(dot + 1);
      const expectedSig = createHmac('sha256', secret).update(`google-oauth:v1:${encoded}`).digest('base64url');
      const a = Buffer.from(receivedSig, 'utf8');
      const b = Buffer.from(expectedSig, 'utf8');
      if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
      try {
        const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return null;
        if (typeof parsed.issuedAt !== 'number' || Date.now() - parsed.issuedAt > GOOGLE_OAUTH_STATE_TTL_MS) {
          return null;
        }
        return parsed as Record<string, unknown>;
      } catch {
        return null;
      }
    };

    const googleRedirectFailure = (res: Response, publicWebUrl: string, locale: 'ar' | 'en', mode: 'login' | 'signup', code: string) => {
      const safePath = mode === 'signup' ? 'signup' : 'login';
      res.redirect(302, `${publicWebUrl}/${locale}/${safePath}?oauthError=${encodeURIComponent(code)}`);
    };

    router.get('/google/status', (_req: Request, res: Response) => {
      const cfg = cradle.googleOAuthConfig;
      const configured = Boolean(
        cradle.googleOAuthUseCase &&
        cfg?.clientId &&
        cfg?.clientSecret &&
        cfg?.redirectUri &&
        cfg?.stateSigningSecret,
      );
      res.status(200).json(responseFormatter.success({ configured }));
    });

    router.get(
      '/google/start',
      authBudget('google-start', 15, 15 * 60_000, () => undefined),
      (req: Request, res: Response) => {
        const cfg = cradle.googleOAuthConfig;
        const locale: 'ar' | 'en' = req.query.locale === 'en' ? 'en' : 'ar';
        const mode: 'login' | 'signup' = req.query.mode === 'signup' ? 'signup' : 'login';
        const publicWebUrl = (cfg?.publicWebUrl || 'http://localhost:3000').replace(/\/+$/, '');

        if (!cradle.googleOAuthUseCase || !cfg?.clientId || !cfg?.clientSecret || !cfg?.stateSigningSecret) {
          if (req.accepts('json') && !req.accepts('html')) {
            res.status(503).json(
              responseFormatter.error({
                code: 'GOOGLE_NOT_CONFIGURED',
                message: 'Google sign-in is not configured yet.',
              }),
            );
            return;
          }
          googleRedirectFailure(res, publicWebUrl, locale, mode, 'GOOGLE_NOT_CONFIGURED');
          return;
        }

        const state = randomBytes(32).toString('base64url');
        const nonce = randomBytes(32).toString('base64url');
        const codeVerifier = randomBytes(32).toString('base64url');
        const codeChallenge = createHash('sha256').update(codeVerifier).digest('base64url');

        const signedState = signGoogleStatePayload(cfg.stateSigningSecret, {
          state,
          nonce,
          codeVerifier,
          locale,
          mode,
          issuedAt: Date.now(),
        });

        res.cookie(GOOGLE_OAUTH_STATE_COOKIE, signedState, {
          httpOnly: true,
          secure: cfg.secureCookie,
          sameSite: 'lax',
          path: '/api/v1/auth/google',
          maxAge: GOOGLE_OAUTH_STATE_TTL_MS,
        });

        const params = new URLSearchParams({
          client_id: cfg.clientId,
          redirect_uri: cfg.redirectUri,
          response_type: 'code',
          scope: 'openid email profile',
          state,
          nonce,
          code_challenge: codeChallenge,
          code_challenge_method: 'S256',
          prompt: 'select_account',
          hl: locale,
        });

        res.redirect(302, `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
      },
    );

    router.get(
      '/google/callback',
      authBudget('google-callback', 15, 15 * 60_000, () => undefined),
      async (req: Request, res: Response) => {
        const cfg = cradle.googleOAuthConfig;
        const publicWebUrl = (cfg?.publicWebUrl || 'http://localhost:3000').replace(/\/+$/, '');
        const clearStateCookie = () => {
          res.clearCookie(GOOGLE_OAUTH_STATE_COOKIE, {
            httpOnly: true,
            secure: Boolean(cfg?.secureCookie),
            sameSite: 'lax',
            path: '/api/v1/auth/google',
          });
        };

        if (!cradle.googleOAuthUseCase || !cfg?.clientId || !cfg?.clientSecret || !cfg?.stateSigningSecret) {
          clearStateCookie();
          googleRedirectFailure(res, publicWebUrl, 'ar', 'login', 'GOOGLE_NOT_CONFIGURED');
          return;
        }

        const rawCookie = readCookie(req, GOOGLE_OAUTH_STATE_COOKIE);
        clearStateCookie();

        const statePayload = rawCookie ? verifyGoogleStatePayload(cfg.stateSigningSecret, rawCookie) : null;
        const locale: 'ar' | 'en' = statePayload?.locale === 'en' ? 'en' : 'ar';
        const mode: 'login' | 'signup' = statePayload?.mode === 'signup' ? 'signup' : 'login';

        if (typeof req.query.error === 'string' && req.query.error) {
          googleRedirectFailure(
            res,
            publicWebUrl,
            locale,
            mode,
            req.query.error === 'access_denied' ? 'GOOGLE_CANCELLED' : 'GOOGLE_AUTH_FAILED',
          );
          return;
        }

        const queryState = typeof req.query.state === 'string' ? req.query.state : '';
        const queryCode = typeof req.query.code === 'string' ? req.query.code : '';
        const expectedState = typeof statePayload?.state === 'string' ? statePayload.state : '';
        const expectedNonce = typeof statePayload?.nonce === 'string' ? statePayload.nonce : '';
        const codeVerifier = typeof statePayload?.codeVerifier === 'string' ? statePayload.codeVerifier : '';

        const stateMatches =
          Boolean(queryState && expectedState) &&
          Buffer.byteLength(queryState) === Buffer.byteLength(expectedState) &&
          timingSafeEqual(Buffer.from(queryState, 'utf8'), Buffer.from(expectedState, 'utf8'));

        if (!statePayload || !stateMatches || !queryCode || !expectedNonce || !codeVerifier) {
          googleRedirectFailure(res, publicWebUrl, locale, mode, 'GOOGLE_STATE_INVALID');
          return;
        }

        try {
          const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              code: queryCode,
              client_id: cfg.clientId,
              client_secret: cfg.clientSecret,
              redirect_uri: cfg.redirectUri,
              grant_type: 'authorization_code',
              code_verifier: codeVerifier,
            }),
          });

          const tokenBody = (await tokenRes.json().catch(() => ({}))) as { id_token?: string };
          if (!tokenRes.ok || typeof tokenBody.id_token !== 'string' || !tokenBody.id_token) {
            googleRedirectFailure(res, publicWebUrl, locale, mode, 'GOOGLE_TOKEN_EXCHANGE_FAILED');
            return;
          }

          const authResult = await cradle.googleOAuthUseCase.authenticate({
            idToken: tokenBody.id_token,
            expectedAudience: cfg.clientId,
            expectedNonce,
            preferredLanguage: locale,
          });

          if (cradle.studentWorkspaceUseCases) {
            try {
              await cradle.studentWorkspaceUseCases.consumeIntegrationEvent({
                eventId: `google-oauth-provision:${authResult.identityId}`,
                eventVersion: '1.0',
                eventType: 'StudentIdentityCreated',
                sourceDomain: 'IDENTITY',
                sourceReferenceId: authResult.identityId,
                studentReferenceId: authResult.identityId,
                occurredAt: new Date(),
                title: 'تم إنشاء وتفعيل حساب الطالب عبر جوجل',
                metadata: {
                  identityId: authResult.identityId,
                  roleId: 'student',
                  newStatus: 'ACTIVE',
                  provider: 'google',
                },
              });
            } catch {
              // Workspace provisioning recovers on next load if transient.
            }
          }

          if (typeof (authService as any).issueSessionForVerifiedIdentity !== 'function') {
            googleRedirectFailure(res, publicWebUrl, locale, mode, 'GOOGLE_AUTH_FAILED');
            return;
          }

          const tokens: AuthSessionTokens = await (authService as any).issueSessionForVerifiedIdentity(
            authResult.identityId,
            buildStudentPersistentSessionOptions(req),
          );
          setAuthCookies(res, tokens, {
            persistent: true,
            refreshMaxAgeMs: computeRemainingRefreshMaxAgeMs(
              tokens,
              STUDENT_SESSION_IDLE_TTL_SECONDS,
            ),
          });
          res.redirect(302, `${publicWebUrl}/${locale}/student?auth=google`);
        } catch (error: any) {
          const allowedCodes = new Set([
            'GOOGLE_EMAIL_UNVERIFIED',
            'GOOGLE_STAFF_LOGIN_FORBIDDEN',
            'GOOGLE_ACCOUNT_NOT_ACTIVE',
            'GOOGLE_SUBJECT_MISMATCH',
            'GOOGLE_STATE_INVALID',
            'GOOGLE_TOKEN_INVALID',
          ]);
          const code = allowedCodes.has(error?.code) ? error.code : 'GOOGLE_AUTH_FAILED';
          googleRedirectFailure(res, publicWebUrl, locale, mode, code);
        }
      },
    );

    router.post(
      '/resend-verification',
      authBudget('resend-verification', 3, 3 * 60_000, emailKey('email')),
      async (req: Request, res: Response) => {
        const parsed = z.object({ email: z.string().trim().email() }).strict().safeParse(req.body);
        if (!parsed.success) {
          res.status(400).json(
            responseFormatter.error({
              code: 'VALIDATION_ERROR',
              message: 'Invalid email address',
            }),
          );
          return;
        }
        if (!cradle.resendVerificationUseCase) {
          res.status(503).json(
            responseFormatter.error({
              code: 'AUTH_UNAVAILABLE',
              message: 'Verification unavailable',
            }),
          );
          return;
        }
        try {
          res
            .status(200)
            .json(
              responseFormatter.success(
                await cradle.resendVerificationUseCase.execute(parsed.data),
              ),
            );
        } catch {
          res.status(500).json(
            responseFormatter.error({
              code: 'VERIFICATION_FAILED',
              message: 'Unable to resend verification',
            }),
          );
        }
      },
    );

    // 7. POST /forgot-password
    const forgotPasswordSchema = z.object({
      primaryEmail: z.string().trim().email('Invalid email address').max(255).optional(),
      email: z.string().trim().email('Invalid email address').max(255).optional(),
    }).strict().refine((data) => !!(data.primaryEmail || data.email), { message: 'Email address is required' });
    router.post('/forgot-password', authBudget('forgot-password-account', 3, 15 * 60_000, (req) => {
      const parsed = forgotPasswordSchema.safeParse(req.body);
      return parsed.success ? (parsed.data.primaryEmail || parsed.data.email)!.toLowerCase() : undefined;
    }), async (req: Request, res: Response) => {
      try {
        const parseResult = forgotPasswordSchema.safeParse(req.body);
        if (!parseResult.success) {
          res.status(400).json(
            responseFormatter.error({
              code: 'VALIDATION_ERROR',
              message: parseResult.error.issues[0]?.message || 'Validation failed',
            }),
          );
          return;
        }
        const data = parseResult.data as { primaryEmail?: string; email?: string };
        const rawEmail = (data.primaryEmail || data.email)!.trim().toLowerCase();
        const remoteAddress = req.ip || req.socket.remoteAddress || 'unknown';
        const rateLimit = await securityService
          .getRateLimiter()
          .consume(`auth:forgot-password:${remoteAddress}`, 10, 15 * 60 * 1000);
        if (!rateLimit.allowed) {
          res.status(429).json(
            responseFormatter.error({
              code: 'AUTH_RATE_LIMITED',
              message: 'Too many password reset requests. Please try again later.',
            }),
          );
          return;
        }
        const result = await forgotPasswordUseCase.execute({ primaryEmail: rawEmail });
        res.status(200).json(
          responseFormatter.success({
            message: result.message,
          }),
        );
      } catch {
        res.status(500).json(
          responseFormatter.error({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'An unexpected error occurred',
          }),
        );
      }
    });

    // 8. POST /reset-password
    router.post(
      '/reset-password',
      authBudget('reset-password', 5, 15 * 60_000, tokenKey),
      async (req: Request, res: Response) => {
        try {
          const schema = z
            .object({
              token: z.string().trim().min(1, 'Reset token is required').max(512),
              newPassword: z
                .string()
                .min(8, 'Password must be at least 8 characters long')
                .max(128),
            })
            .strict();
          const parseResult = schema.safeParse(req.body);
          if (!parseResult.success) {
            res.status(400).json(
              responseFormatter.error({
                code: 'VALIDATION_ERROR',
                message: parseResult.error.issues[0]?.message || 'Validation failed',
              }),
            );
            return;
          }
          const result = await resetPasswordUseCase.execute(parseResult.data);
          res.status(200).json(
            responseFormatter.success({
              message: result.message,
            }),
          );
        } catch (error: any) {
          const safeResetCodes = new Set([
            'RESET_TOKEN_REQUIRED',
            'RESET_TOKEN_INVALID',
            'RESET_TOKEN_ALREADY_USED',
            'RESET_TOKEN_EXPIRED',
            'PASSWORD_TOO_SHORT',
            'PASSWORD_TOO_LONG',
            'PASSWORD_TOO_WEAK',
          ]);
          const code = safeResetCodes.has(error?.code) ? error.code : 'RESET_PASSWORD_FAILED';
          res.status(400).json(
            responseFormatter.error({
              code,
              message: 'Password reset failed',
            }),
          );
        }
      },
    );

    return router;
  }
}
export default AuthRouter;
