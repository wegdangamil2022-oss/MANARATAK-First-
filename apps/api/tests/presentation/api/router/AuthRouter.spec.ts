import { describe, expect, it, vi, beforeEach } from 'vitest';
import express from 'express';
import supertest from 'supertest';
import { AuthRouter } from '../../../../src/presentation/api/router/AuthRouter';

describe('AuthRouter API endpoints', () => {
  let app: express.Express;
  let mockAuthService: any;
  let mockIdentityRepository: any;
  let mockSecurityService: any;
  let mockTokenProvider: any;
  let mockSessionManager: any;
  let mockPrincipalAccessValidator: any;

  beforeEach(() => {
    mockAuthService = {
      login: vi.fn(),
      logout: vi.fn(),
      logoutCurrentSession: vi.fn(),
      refreshTokens: vi.fn(),
    };

    mockIdentityRepository = {
      findByEmail: vi.fn(),
      findById: vi.fn().mockResolvedValue({
        status: 'PROVISIONED',
        account: { accessState: 'Active' },
        user: {
          profile: { props: { displayName: 'Admin User' } },
          contactRegistry: { primaryEmail: 'admin@manaratak.local' },
        },
      }),
    };

    mockSecurityService = {
      validateCsrfToken: vi.fn((token: string) => token === 'signed-csrf-token'),
      generateCsrfToken: vi.fn().mockReturnValue('signed-csrf-token'),
      getRateLimiter: vi.fn().mockReturnValue({
        consume: vi.fn().mockResolvedValue({ allowed: true, remaining: 7, resetTime: Date.now() + 60_000 }),
      }),
    };

    mockTokenProvider = {
      verifyAccessToken: vi.fn().mockResolvedValue({ userId: 'user-123', sessionId: 'session-123' }),
      validateRefreshToken: vi.fn().mockResolvedValue(undefined),
      getJwks: vi.fn().mockReturnValue({ keys: [] }),
    };
    mockSessionManager = {
      findRefreshSession: vi.fn().mockResolvedValue({ userId: 'user-123', sessionId: 'session-123', familyId: 'session-123' }),
      isSessionActive: vi.fn().mockResolvedValue(true),
      revokeAllSessions: vi.fn().mockResolvedValue(undefined),
    };
    mockPrincipalAccessValidator = {
      isAuthenticationAllowed: vi.fn().mockResolvedValue(true),
    };

    app = express();
    app.use(express.json());
    app.use('/api/v1/auth', AuthRouter.create({
      forgotPasswordUseCase: { execute: vi.fn() } as never,
      resetPasswordUseCase: { execute: vi.fn() } as never,
      authRateLimitKey: (value: string) => `synthetic-${value.length}`,
      authService: mockAuthService,
      identityRepository: mockIdentityRepository,
      securityService: mockSecurityService,
      tokenProvider: mockTokenProvider,
      sessionManager: mockSessionManager,
      principalAccessValidator: mockPrincipalAccessValidator,
    }));
  });

  describe('GET /api/v1/auth/me', () => {
    it('batches conditional wildcard permissions and applies each policy decision independently', async () => {
      const evaluatePermission = vi.fn();
      const evaluatePermissions = vi.fn(async (_actor: string, permissions: string[]) =>
        permissions.map(permission => ({ isGranted: permission === 'admin:universities:manage' })),
      );
      const policyApp = express();
      policyApp.use('/api/v1/auth', AuthRouter.create({
        forgotPasswordUseCase: { execute: vi.fn() } as never,
        resetPasswordUseCase: { execute: vi.fn() } as never,
        authRateLimitKey: (value: string) => `synthetic-${value.length}`,
        authService: mockAuthService, identityRepository: mockIdentityRepository,
        securityService: mockSecurityService, tokenProvider: mockTokenProvider,
        sessionManager: mockSessionManager, principalAccessValidator: mockPrincipalAccessValidator,
        roleAssignmentRepository: { findByIdentityId: async () => [{ roleId: 'conditional' }] } as never,
        roleRepository: { findById: async () => ({ name: 'Conditional admin', permissions: [{ value: 'admin:*' }], policyIds: ['office'] }) } as never,
        authEvaluatorService: { evaluatePermission, evaluatePermissions } as never,
      }));
      const response = await supertest(policyApp).get('/api/v1/auth/me').set('Cookie', 'manaratak_access=access-token');
      expect(response.status).toBe(200);
      expect(response.body.data.effectivePermissions).toEqual(['admin:universities:manage']);
      expect(evaluatePermissions).toHaveBeenCalledTimes(1);
      expect(evaluatePermission).not.toHaveBeenCalled();
    });
    it('accepts a protected access cookie tied to an active server session', async () => {
      const response = await supertest(app)
        .get('/api/v1/auth/me')
        .set('Cookie', 'manaratak_access=access-token');

      expect(response.status).toBe(200);
      expect(response.body.data.principalId).toBe('user-123');
      expect(mockSessionManager.isSessionActive).toHaveBeenCalledWith('user-123', 'session-123');
    });

    it('rejects a stale session when the current identity is suspended', async () => {
      mockPrincipalAccessValidator.isAuthenticationAllowed.mockResolvedValue(false);
      const response = await supertest(app)
        .get('/api/v1/auth/me')
        .set('Cookie', 'manaratak_access=access-token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
    });

    it('does not grant owner permissions from the email address alone', async () => {
      mockIdentityRepository.findById.mockResolvedValue({
        user: { profile: { props: { displayName: 'Owner' } }, contactRegistry: { primaryEmail: 'wegdangamil2022@gmail.com' } },
      });
      const response = await supertest(app).get('/api/v1/auth/me').set('Cookie', 'manaratak_access=access-token');
      expect(response.status).toBe(200);
      expect(response.body.data.effectivePermissions).toEqual([]);
      expect(response.body.data.roles).toEqual([]);
    });

    it('returns administrative authority only from a persisted role assignment', async () => {
      const roleAssignmentRepository = { findByIdentityId: vi.fn().mockResolvedValue([{ roleId: 'administrator' }]) };
      const roleRepository = { findById: vi.fn().mockResolvedValue({ name: 'Administrator', permissions: [{ value: 'admin:*' }] }) };
      const assignedApp = express();
      assignedApp.use('/api/v1/auth', AuthRouter.create({
      forgotPasswordUseCase: { execute: vi.fn() } as never,
      resetPasswordUseCase: { execute: vi.fn() } as never,
      authRateLimitKey: (value: string) => `synthetic-${value.length}`,
        authService: mockAuthService, identityRepository: mockIdentityRepository, securityService: mockSecurityService,
        tokenProvider: mockTokenProvider, sessionManager: mockSessionManager, principalAccessValidator: mockPrincipalAccessValidator,
        roleAssignmentRepository: roleAssignmentRepository as any, roleRepository: roleRepository as any,
      }));
      const response = await supertest(assignedApp).get('/api/v1/auth/me').set('Cookie', 'manaratak_access=access-token');
      expect(response.status).toBe(200);
      expect(response.body.data.effectivePermissions).toEqual(['admin:*']);
      expect(roleAssignmentRepository.findByIdentityId).toHaveBeenCalledWith('user-123');
    });

    it('omits a persisted permission when its attached policy denies the current request', async () => {
      const evaluator = { evaluatePermission: vi.fn().mockResolvedValue({ isGranted: false }) };
      const policyApp = express();
      policyApp.use('/api/v1/auth', AuthRouter.create({
      forgotPasswordUseCase: { execute: vi.fn() } as never,
      resetPasswordUseCase: { execute: vi.fn() } as never,
      authRateLimitKey: (value: string) => `synthetic-${value.length}`,
        authService: mockAuthService, identityRepository: mockIdentityRepository, securityService: mockSecurityService,
        tokenProvider: mockTokenProvider, sessionManager: mockSessionManager, principalAccessValidator: mockPrincipalAccessValidator,
        roleAssignmentRepository: { findByIdentityId: async () => [{ roleId: 'office-editor' }] } as any,
        roleRepository: { findById: async () => ({ name: 'Office editor', permissions: [{ value: 'admin:universities:manage' }], policyIds: ['office-only'] }) } as any,
        authEvaluatorService: evaluator as any,
      }));
      const response = await supertest(policyApp).get('/api/v1/auth/me').set('Cookie', 'manaratak_access=access-token');
      expect(response.status).toBe(200);
      expect(response.body.data.effectivePermissions).toEqual([]);
      expect(evaluator.evaluatePermission).toHaveBeenCalledWith('user-123', 'admin:universities:manage', expect.any(Object));
    });
  });

  describe('GET /api/v1/auth/csrf-token', () => {
    it('returns a token generated by the configured security service', async () => {
      const response = await supertest(app)
        .get('/api/v1/auth/csrf-token')
        .set('Cookie', 'manaratak_refresh=test-refresh-token').set('X-CSRF-Token', 'signed-csrf-token');

      expect(response.status).toBe(200);
      expect(response.body.data.csrfToken).toBe('signed-csrf-token');
      expect(mockSecurityService.generateCsrfToken).toHaveBeenCalledWith('test-refresh-token');
      expect(mockTokenProvider.validateRefreshToken).toHaveBeenCalledWith('test-refresh-token');
      expect(mockSessionManager.findRefreshSession).toHaveBeenCalledWith('test-refresh-token');
    });

    it('fails closed when no authenticated cookie session is available', async () => {
      const response = await supertest(app).get('/api/v1/auth/csrf-token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('CSRF_SESSION_REQUIRED');
      expect(mockSecurityService.generateCsrfToken).not.toHaveBeenCalled();
    });

    it.each(['invalid-token', 'missing-session', 'inactive-identity'])('rejects a cookie whose server session cannot authenticate: %s', async (failure) => {
      if (failure === 'invalid-token') mockTokenProvider.validateRefreshToken.mockRejectedValue(new Error('Expired token'));
      if (failure === 'missing-session') mockSessionManager.findRefreshSession.mockResolvedValue(null);
      if (failure === 'inactive-identity') mockPrincipalAccessValidator.isAuthenticationAllowed.mockResolvedValue(false);
      const response = await supertest(app).get('/api/v1/auth/csrf-token').set('Cookie', 'manaratak_refresh=invalid-session').set('X-CSRF-Token', 'signed-csrf-token');
      expect(response.status).toBe(401); expect(response.body.error.code).toBe('CSRF_SESSION_REQUIRED');
      expect(mockSecurityService.generateCsrfToken).not.toHaveBeenCalled(); expect(response.headers['x-csrf-token']).toBeUndefined();
      if (failure === 'inactive-identity') expect(mockSessionManager.revokeAllSessions).toHaveBeenCalledWith('user-123');
    });
  });

  describe('POST /api/v1/auth/login', () => {
    it('validates payload and rejects invalid email format', async () => {
      const response = await supertest(app)
        .post('/api/v1/auth/login')
        .send({ email: 'not-an-email', password: 'some-password' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(response.body.data).toBeNull();
    });

    it('login without credential (email-only) fails with validation error and never returns tokens', async () => {
      const response = await supertest(app)
        .post('/api/v1/auth/login')
        .send({ email: 'user@manaratak.local' }); // no password

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(mockAuthService.login).not.toHaveBeenCalled();
    });

    it('returns unauthorized error for non-existent/unknown email identity', async () => {
      mockIdentityRepository.findByEmail.mockResolvedValue(null);

      const response = await supertest(app)
        .post('/api/v1/auth/login')
        .send({ email: 'nonexistent@manaratak.local', password: 'some-password' });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
      expect(response.body.data).toBeNull();
    });

    it('rate limits by a hashed account key without exposing the submitted email', async () => {
      const limiter = mockSecurityService.getRateLimiter();
      limiter.consume.mockResolvedValue({ allowed: false, remaining: 0, resetTime: Date.now() + 60_000 });
      const response = await supertest(app)
        .post('/api/v1/auth/login')
        .send({ email: 'target@manaratak.local', password: 'some-password' });

      expect(response.status).toBe(429);
      expect(response.body.error.code).toBe('AUTH_RATE_LIMITED');
      const keys = limiter.consume.mock.calls.map(([key]: [string]) => key);
      expect(keys.every((key: string) => !key.includes('target@manaratak.local'))).toBe(true);
      expect(mockIdentityRepository.findByEmail).not.toHaveBeenCalled();
    });

    it('returns unauthorized error when email is known but password verification fails', async () => {
      const mockIdentity = {
        id: 'user-123',
        user: { contactRegistry: { primaryEmail: 'user@manaratak.local' } }
      };
      mockIdentityRepository.findByEmail.mockResolvedValue(mockIdentity);
      mockAuthService.login.mockRejectedValue(new Error('Credential verification failed'));

      const response = await supertest(app)
        .post('/api/v1/auth/login')
        .send({ email: 'user@manaratak.local', password: 'wrong-password' });

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('UNAUTHORIZED');
      expect(response.body.error.message).toBe('Invalid credentials or identity not found');
      expect(response.body.data).toBeNull();
    });

    it('sets HttpOnly cookies and never returns raw tokens on successful login', async () => {
      const mockIdentity = {
        id: 'user-123',
        user: { contactRegistry: { primaryEmail: 'user@manaratak.local' } }
      };
      mockIdentityRepository.findByEmail.mockResolvedValue(mockIdentity);
      mockAuthService.login.mockResolvedValue({
        accessToken: 'access-token-123',
        refreshToken: 'refresh-token-456'
      });

      const response = await supertest(app)
        .post('/api/v1/auth/login')
        .send({ email: 'user@manaratak.local', password: 'correct-password' });

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual({ authenticated: true });
      expect(response.body.data.accessToken).toBeUndefined();
      expect(response.body.data.refreshToken).toBeUndefined();
      const cookies = response.headers['set-cookie'] as unknown as string[];
      expect(cookies.some((value) => value.startsWith('manaratak_access=access-token-123') && value.includes('HttpOnly'))).toBe(true);
      expect(cookies.some((value) => value.startsWith('manaratak_refresh=refresh-token-456') && value.includes('HttpOnly'))).toBe(true);
      // Confirm safe fields only - no secrets or credentials leaked
      expect(response.body.data.password).toBeUndefined();
      expect(response.body.data.passwordHash).toBeUndefined();
      expect(response.body.data.jwtSecret).toBeUndefined();
      expect(response.body.data.JWT_SECRET).toBeUndefined();
      expect(response.body.data.ADMIN_BEARER_TOKEN).toBeUndefined();
      expect(response.body.data.DATABASE_URL).toBeUndefined();
    });

    it('returns safe error without stack traces or secrets on login failure', async () => {
      mockIdentityRepository.findByEmail.mockRejectedValue(new Error('Sensitive database query failed or timeout'));

      const response = await supertest(app)
        .post('/api/v1/auth/login')
        .send({ email: 'user@manaratak.local', password: 'some-password' });

      expect(response.status).toBe(500);
      expect(response.body.error.code).toBe('INTERNAL_SERVER_ERROR');
      expect(response.body.error.message).toBe('An unexpected error occurred during login');
      expect(response.body.error.stack).toBeUndefined();
    });
  });

  describe('POST /api/v1/auth/refresh', () => {
    it('rejects a body token when no protected cookie exists', async () => {
      const response = await supertest(app).post('/api/v1/auth/refresh').send({ refreshToken: 'body-token', rememberMe: true });
      expect(response.status).toBe(401);
      expect(mockAuthService.refreshTokens).not.toHaveBeenCalled();
    });

    it('uses the cookie token and does not let a body flag extend a session lifetime', async () => {
      mockAuthService.refreshTokens.mockResolvedValue({ accessToken: 'new-access', refreshToken: 'new-refresh' });
      const response = await supertest(app).post('/api/v1/auth/refresh')
        .set('Cookie', 'manaratak_refresh=cookie-token').set('X-CSRF-Token', 'signed-csrf-token').send({ refreshToken: 'body-token', rememberMe: true });
      expect(response.status).toBe(200);
      expect(mockAuthService.refreshTokens).toHaveBeenCalledWith('cookie-token');
      const refreshCookie = (response.headers['set-cookie'] as unknown as string[]).find(value => value.startsWith('manaratak_refresh='));
      expect(refreshCookie).toBeDefined();
      expect(refreshCookie).not.toContain('Max-Age');
    });
    it('rejects refresh without the protected refresh cookie', async () => {
      const response = await supertest(app)
        .post('/api/v1/auth/refresh')
        .send({});

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_TOKEN');
    });

    it('returns new tokens on successful refresh', async () => {
      mockAuthService.refreshTokens.mockResolvedValue({
        accessToken: 'new-access-token',
        refreshToken: 'new-refresh-token'
      });

      const response = await supertest(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', 'manaratak_refresh=valid-refresh-token').set('X-CSRF-Token', 'signed-csrf-token');

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual({ authenticated: true });
      expect(mockAuthService.refreshTokens).toHaveBeenCalledWith('valid-refresh-token');
    });

    it('returns safe invalid token error on refresh failure', async () => {
      mockAuthService.refreshTokens.mockRejectedValue(new Error('Token revoked'));

      const response = await supertest(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', 'manaratak_refresh=invalid-or-revoked-token').set('X-CSRF-Token', 'signed-csrf-token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('INVALID_TOKEN');
      expect(response.body.error.message).toBe('Session revoked, expired, or invalid refresh token');
    });
  });

  describe('POST /api/v1/auth/logout', () => {
    it('does not revoke a token supplied through the request body', async () => {
      const response = await supertest(app).post('/api/v1/auth/logout').send({ refreshToken: 'body-token' });
      expect(response.status).toBe(200);
      expect(mockAuthService.logoutCurrentSession).not.toHaveBeenCalled();
    });
    it('is idempotent when there is no active refresh cookie', async () => {
      const response = await supertest(app)
        .post('/api/v1/auth/logout')
        .send({});

      expect(response.status).toBe(200);
      expect(mockAuthService.logoutCurrentSession).not.toHaveBeenCalled();
    });

    it('returns success message on successful logout', async () => {
      mockAuthService.logoutCurrentSession.mockResolvedValue(undefined);

      const response = await supertest(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', 'manaratak_refresh=valid-refresh-token').set('X-CSRF-Token', 'signed-csrf-token');

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual({
        message: 'Successfully logged out'
      });
      expect(mockAuthService.logoutCurrentSession).toHaveBeenCalledWith('valid-refresh-token');
    });

    it('returns safe error on logout failure', async () => {
      mockAuthService.logoutCurrentSession.mockRejectedValue(new Error('Some logout internal error'));

      const response = await supertest(app)
        .post('/api/v1/auth/logout')
        .set('Cookie', 'manaratak_refresh=some-refresh-token').set('X-CSRF-Token', 'signed-csrf-token');

      expect(response.status).toBe(401);
      expect(response.body.error.code).toBe('LOGOUT_FAILED');
    });
  });

  describe('Student account security & direct Google OAuth hardening', () => {
    it('rejects oversized passwords on login to prevent KDF CPU exhaustion', async () => {
      const response = await supertest(app)
        .post('/api/v1/auth/login')
        .send({ email: 'student@manaratak.local', password: 'A'.repeat(200) });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
      expect(mockAuthService.login).not.toHaveBeenCalled();
    });

    it('rejects control characters or markup in displayName on register', async () => {
      const regApp = express();
      regApp.use(express.json());
      regApp.use('/api/v1/auth', AuthRouter.create({
        forgotPasswordUseCase: { execute: vi.fn() } as never,
        resetPasswordUseCase: { execute: vi.fn() } as never,
        registerUserUseCase: { execute: vi.fn() } as never,
        authRateLimitKey: (value: string) => `synthetic-${value.length}`,
        authService: mockAuthService,
        identityRepository: mockIdentityRepository,
        securityService: mockSecurityService,
        tokenProvider: mockTokenProvider,
        sessionManager: mockSessionManager,
        principalAccessValidator: mockPrincipalAccessValidator,
      }));

      const response = await supertest(regApp)
        .post('/api/v1/auth/register')
        .send({ displayName: '<script>alert(1)</script>', primaryEmail: 'student@manaratak.local', password: 'StrongPassword99!' });

      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    });

    it('never auto-issues a session on /verify-email for admin/staff or already-active accounts', async () => {
      const issueSession = vi.fn().mockResolvedValue({ accessToken: 'a', refreshToken: 'r' });
      const verifyApp = express();
      verifyApp.use(express.json());
      verifyApp.use('/api/v1/auth', AuthRouter.create({
        forgotPasswordUseCase: { execute: vi.fn() } as never,
        resetPasswordUseCase: { execute: vi.fn() } as never,
        verifyEmailUseCase: {
          execute: vi.fn().mockResolvedValue({
            success: true,
            identityId: 'admin-1',
            email: 'admin@manaratak.local',
            status: 'ACTIVE',
            isEmailVerified: true,
            wasProvisioned: true,
          }),
        } as never,
        roleAssignmentRepository: {
          findByIdentityId: vi.fn().mockResolvedValue([{ roleId: 'student' }, { roleId: 'administrator' }]),
        } as never,
        authRateLimitKey: (value: string) => `synthetic-${value.length}`,
        authService: { ...mockAuthService, issueSessionForVerifiedIdentity: issueSession },
        identityRepository: mockIdentityRepository,
        securityService: mockSecurityService,
        tokenProvider: mockTokenProvider,
        sessionManager: mockSessionManager,
        principalAccessValidator: mockPrincipalAccessValidator,
      }));

      const response = await supertest(verifyApp)
        .post('/api/v1/auth/verify-email')
        .send({ email: 'admin@manaratak.local', code: '123456' });

      expect(response.status).toBe(200);
      expect(response.body.data.authenticated).toBe(false);
      expect(issueSession).not.toHaveBeenCalled();
    });

    it('initiates Google OAuth with PKCE S256 + signed HttpOnly SameSite=Lax cookie and rejects forged callback state', async () => {
      const oauthApp = express();
      oauthApp.use(express.json());
      oauthApp.use('/api/v1/auth', AuthRouter.create({
        forgotPasswordUseCase: { execute: vi.fn() } as never,
        resetPasswordUseCase: { execute: vi.fn() } as never,
        googleOAuthUseCase: { authenticate: vi.fn() } as never,
        googleOAuthConfig: {
          clientId: 'test-google-client-id.apps.googleusercontent.com',
          clientSecret: 'test-google-client-secret',
          redirectUri: 'https://api.manarataked.com/api/v1/auth/google/callback',
          publicWebUrl: 'https://manarataked.com',
          stateSigningSecret: 'a'.repeat(48),
          secureCookie: true,
        },
        authRateLimitKey: (value: string) => `synthetic-${value.length}`,
        authService: mockAuthService,
        identityRepository: mockIdentityRepository,
        securityService: mockSecurityService,
        tokenProvider: mockTokenProvider,
        sessionManager: mockSessionManager,
        principalAccessValidator: mockPrincipalAccessValidator,
      }));

      const statusRes = await supertest(oauthApp).get('/api/v1/auth/google/status');
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.data.configured).toBe(true);

      const startRes = await supertest(oauthApp).get('/api/v1/auth/google/start?locale=ar&mode=signup');
      expect(startRes.status).toBe(302);
      expect(startRes.headers.location).toContain('https://accounts.google.com/o/oauth2/v2/auth?');
      expect(startRes.headers.location).toContain('code_challenge_method=S256');
      const setCookies = startRes.headers['set-cookie'] as unknown as string[];
      expect(setCookies.some((c) => c.startsWith('manaratak_oauth_state=') && c.includes('HttpOnly') && c.includes('SameSite=Lax'))).toBe(true);

      const forgedCallback = await supertest(oauthApp)
        .get('/api/v1/auth/google/callback?code=fake&state=forged')
        .set('Cookie', 'manaratak_oauth_state=forged.signature');
      expect(forgedCallback.status).toBe(302);
      expect(forgedCallback.headers.location).toContain('oauthError=GOOGLE_STATE_INVALID');
    });

    it('automatically issues a persistent 30d-sliding / 90d-max HttpOnly session for students without rememberMe, while keeping staff sessions strict', async () => {
      const roleAssignmentRepository = {
        findByIdentityId: vi.fn(),
      };
      const policyApp = express();
      policyApp.use(express.json());
      policyApp.use('/api/v1/auth', AuthRouter.create({
        forgotPasswordUseCase: { execute: vi.fn() } as never,
        resetPasswordUseCase: { execute: vi.fn() } as never,
        roleAssignmentRepository: roleAssignmentRepository as never,
        authRateLimitKey: (value: string) => `synthetic-${value.length}`,
        authService: mockAuthService,
        identityRepository: mockIdentityRepository,
        securityService: mockSecurityService,
        tokenProvider: mockTokenProvider,
        sessionManager: mockSessionManager,
        principalAccessValidator: mockPrincipalAccessValidator,
      }));

      // 1. Strict student login without rememberMe
      mockIdentityRepository.findByEmail.mockResolvedValue({
        id: 'student-1',
        user: { profile: { props: { displayName: 'Student' } }, contactRegistry: { primaryEmail: 'student@manaratak.local' } },
      });
      roleAssignmentRepository.findByIdentityId.mockResolvedValue([{ roleId: 'student' }]);
      mockAuthService.login.mockResolvedValue({
        accessToken: 'student-access',
        refreshToken: 'student-refresh',
        sessionPolicy: 'STUDENT_PERSISTENT',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      const studentRes = await supertest(policyApp)
        .post('/api/v1/auth/login')
        .send({ email: 'student@manaratak.local', password: 'StrongPassword99!' });

      expect(studentRes.status).toBe(200);
      expect(mockAuthService.login).toHaveBeenCalledWith(
        'student-1',
        'StrongPassword99!',
        expect.objectContaining({
          sessionPolicy: 'STUDENT_PERSISTENT',
          sessionTtlSeconds: 30 * 24 * 60 * 60,
          slidingTtlSeconds: 30 * 24 * 60 * 60,
          absoluteMaxLifetimeSeconds: 90 * 24 * 60 * 60,
        }),
        undefined,
      );
      const studentCookies = studentRes.headers['set-cookie'] as unknown as string[];
      const studentRefreshCookie = studentCookies.find((c) => c.startsWith('manaratak_refresh='));
      expect(studentRefreshCookie).toContain('HttpOnly');
      expect(studentRefreshCookie).toContain('Max-Age=');

      // 2. Staff/admin login without rememberMe remains strictly session-only & non-sliding
      mockIdentityRepository.findByEmail.mockResolvedValue({
        id: 'admin-1',
        user: { profile: { props: { displayName: 'Admin' } }, contactRegistry: { primaryEmail: 'admin@manaratak.local' } },
      });
      roleAssignmentRepository.findByIdentityId.mockResolvedValue([{ roleId: 'administrator' }]);
      mockAuthService.login.mockResolvedValue({
        accessToken: 'admin-access',
        refreshToken: 'admin-refresh',
        sessionPolicy: 'STAFF_STRICT',
        expiresAt: new Date(Date.now() + 12 * 60 * 60 * 1000),
      });

      const adminRes = await supertest(policyApp)
        .post('/api/v1/auth/login')
        .send({ email: 'admin@manaratak.local', password: 'StrongPassword99!' });

      expect(adminRes.status).toBe(200);
      expect(mockAuthService.login).toHaveBeenLastCalledWith(
        'admin-1',
        'StrongPassword99!',
        expect.objectContaining({
          sessionPolicy: 'STAFF_STRICT',
          sessionTtlSeconds: 12 * 60 * 60,
          slidingTtlSeconds: null,
        }),
        undefined,
      );
      const adminCookies = adminRes.headers['set-cookie'] as unknown as string[];
      const adminRefreshCookie = adminCookies.find((c) => c.startsWith('manaratak_refresh='));
      expect(adminRefreshCookie).toContain('HttpOnly');
      expect(adminRefreshCookie).not.toContain('Max-Age=');
    });

    it('coalesces simultaneous in-flight /refresh requests and preserves cookies on transient 503 storage errors', async () => {
      let resolveRefresh!: (value: any) => void;
      let refreshStarted!: () => void;
      const started = new Promise<void>((resolve) => {
        refreshStarted = resolve;
      });
      mockAuthService.refreshTokens.mockImplementationOnce(
        () =>
          new Promise((resolve) => {
            resolveRefresh = resolve;
            refreshStarted();
          }),
      );

      const req1 = supertest(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', 'manaratak_refresh=concurrent-token')
        .set('X-CSRF-Token', 'signed-csrf-token')
        .then((r) => r);
      const req2 = supertest(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', 'manaratak_refresh=concurrent-token')
        .set('X-CSRF-Token', 'signed-csrf-token')
        .then((r) => r);

      await started;
      await new Promise((r) => setTimeout(r, 25));
      resolveRefresh({
        accessToken: 'rotated-access',
        refreshToken: 'rotated-refresh',
        sessionPolicy: 'STUDENT_PERSISTENT',
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      });

      const [res1, res2] = await Promise.all([req1, req2]);
      expect(res1.status).toBe(200);
      expect(res2.status).toBe(200);
      expect(mockAuthService.refreshTokens).toHaveBeenCalledTimes(1);
      expect((res1.headers['set-cookie'] as unknown as string[]).some((c) => c.startsWith('manaratak_refresh=rotated-refresh') && c.includes('Max-Age='))).toBe(true);

      // Transient DB failure must return 503 and NOT clear auth cookies
      mockAuthService.refreshTokens.mockRejectedValueOnce(Object.assign(new Error('DB restarting'), { code: 'P1001' }));
      const transientRes = await supertest(app)
        .post('/api/v1/auth/refresh')
        .set('Cookie', 'manaratak_refresh=live-token')
        .set('X-CSRF-Token', 'signed-csrf-token');
      expect(transientRes.status).toBe(503);
      expect(transientRes.body.error.code).toBe('AUTH_UNAVAILABLE');
      expect(transientRes.headers['set-cookie']).toBeUndefined();
    });
  });
});
