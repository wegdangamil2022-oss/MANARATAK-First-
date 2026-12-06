import { Request, Response } from 'express';
import { AuthTokens } from '@manaratak/core';

export const ACCESS_COOKIE_NAME = 'manaratak_access';
export const REFRESH_COOKIE_NAME = 'manaratak_refresh';
export const REMEMBER_ME_COOKIE_NAME = 'manaratak_remember';

export const STUDENT_SESSION_IDLE_TTL_SECONDS = 30 * 24 * 60 * 60; // 30 days sliding idle TTL
export const STUDENT_SESSION_MAX_LIFETIME_SECONDS = 90 * 24 * 60 * 60; // 90 days absolute max lifetime
export const STAFF_SESSION_DEFAULT_TTL_SECONDS = 12 * 60 * 60; // 12 hours strict staff default
export const STAFF_SESSION_REMEMBER_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days strict staff max

export interface SetAuthCookieOptions {
  readonly persistent: boolean;
  readonly refreshMaxAgeMs?: number;
}

type RuntimeEnv = Record<string, string | undefined>;

function isProductionLike(env: RuntimeEnv): boolean {
  return env.NODE_ENV === 'production' || env.NODE_ENV === 'staging';
}

function cookieOptions(env: RuntimeEnv) {
  return {
    httpOnly: true,
    secure: isProductionLike(env) || env.SECURE_COOKIE === 'true',
    sameSite: 'strict' as const,
    path: '/',
  };
}

function ttlMilliseconds(raw: string | undefined, fallbackSeconds: number): number {
  const seconds = Number(raw);
  return (Number.isFinite(seconds) && seconds > 0 ? seconds : fallbackSeconds) * 1000;
}

export function readCookie(req: Request, name: string): string | null {
  const header = req.headers.cookie;
  if (!header) return null;

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 1) continue;
    if (part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return null;
    }
  }
  return null;
}

export function readAccessCookie(req: Request): string | null {
  return readCookie(req, ACCESS_COOKIE_NAME);
}

export function readRefreshCookie(req: Request): string | null {
  return readCookie(req, REFRESH_COOKIE_NAME);
}

export function readRememberMeCookie(req: Request): boolean {
  return readCookie(req, REMEMBER_ME_COOKIE_NAME) === 'true';
}

export function setAuthCookies(
  res: Response,
  tokens: AuthTokens,
  rememberMeOrOptions?: boolean | SetAuthCookieOptions,
  env: RuntimeEnv = process.env,
): void {
  const options = cookieOptions(env);
  const persistent =
    typeof rememberMeOrOptions === 'object' && rememberMeOrOptions !== null
      ? rememberMeOrOptions.persistent
      : Boolean(rememberMeOrOptions);
  const requestedRefreshMaxAgeMs =
    typeof rememberMeOrOptions === 'object' && rememberMeOrOptions !== null
      ? rememberMeOrOptions.refreshMaxAgeMs
      : undefined;

  res.cookie(ACCESS_COOKIE_NAME, tokens.accessToken, {
    ...options,
    maxAge: Math.min(ttlMilliseconds(env.ACCESS_TOKEN_TTL_SECONDS, 900), 900_000),
  });

  if (persistent) {
    const defaultMaxAge = STUDENT_SESSION_IDLE_TTL_SECONDS * 1000; // 30 days
    const maxAge =
      typeof requestedRefreshMaxAgeMs === 'number' && Number.isFinite(requestedRefreshMaxAgeMs) && requestedRefreshMaxAgeMs > 0
        ? Math.max(60_000, Math.min(Math.floor(requestedRefreshMaxAgeMs), defaultMaxAge))
        : defaultMaxAge;
    res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
      ...options,
      maxAge,
    });
    res.cookie(REMEMBER_ME_COOKIE_NAME, 'true', {
      ...options,
      maxAge,
    });
  } else {
    // Session-only cookie (no maxAge set)
    res.cookie(REFRESH_COOKIE_NAME, tokens.refreshToken, {
      ...options,
    });
    res.clearCookie(REMEMBER_ME_COOKIE_NAME, options);
  }
}

export function clearAuthCookies(res: Response, env: RuntimeEnv = process.env): void {
  const options = cookieOptions(env);
  res.clearCookie(ACCESS_COOKIE_NAME, options);
  res.clearCookie(REFRESH_COOKIE_NAME, options);
  res.clearCookie(REMEMBER_ME_COOKIE_NAME, options);
}
