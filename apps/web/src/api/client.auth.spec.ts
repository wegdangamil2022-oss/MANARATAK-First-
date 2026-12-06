import { afterEach, describe, expect, it, vi } from 'vitest';
import { CsrfClientManager } from '@manaratak/shared';
import {
  __resetWebAuthRefreshStateForTests,
  apiFetch,
  isAuthFailureError,
  isTransientNetworkOrServerError,
} from './client';

afterEach(() => {
  vi.restoreAllMocks();
  __resetWebAuthRefreshStateForTests();
});

describe('public account session refresh & persistent auth resilience', () => {
  it('preserves session on transient 500 during refresh (returns 503, not 401) and recovers on retry', async () => {
    let refreshAttempts = 0;
    let resourceAttempts = 0;
    const fetch = vi.spyOn(CsrfClientManager.prototype, 'fetchWithCsrf').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/refresh')) {
        refreshAttempts++;
        return refreshAttempts === 1
          ? new Response('{}', { status: 500 })
          : Response.json({ data: { authenticated: true } });
      }
      resourceAttempts++;
      return new Response('{}', { status: resourceAttempts < 3 ? 401 : 200 });
    });

    const first = await apiFetch('/api/v1/student/workspace');
    expect(first.status).toBe(503);
    const second = await apiFetch('/api/v1/student/workspace');
    expect(second.status).toBe(200);
    expect(refreshAttempts).toBe(2);
    const refreshCalls = fetch.mock.calls.filter(([input]) => String(input).endsWith('/auth/refresh'));
    expect(refreshCalls.every(([, options]) => options?.body === undefined)).toBe(true);
  });

  it('preserves session on transient network failure during refresh and recovers when connectivity returns', async () => {
    let refreshAttempts = 0;
    let resourceAttempts = 0;
    vi.spyOn(CsrfClientManager.prototype, 'fetchWithCsrf').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/refresh')) {
        refreshAttempts++;
        if (refreshAttempts === 1) throw new TypeError('Failed to fetch');
        return Response.json({ data: { authenticated: true } });
      }
      resourceAttempts++;
      return new Response('{}', { status: resourceAttempts < 3 ? 401 : 200 });
    });

    expect((await apiFetch('/api/v1/student/dashboard')).status).toBe(503);
    expect((await apiFetch('/api/v1/student/dashboard')).status).toBe(200);
    expect(refreshAttempts).toBe(2);
  });

  it('coalesces simultaneous 401 requests into a single /auth/refresh call and retries all callers', async () => {
    let refreshCalls = 0;
    let refreshed = false;
    vi.spyOn(CsrfClientManager.prototype, 'fetchWithCsrf').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/refresh')) {
        refreshCalls++;
        await new Promise((r) => setTimeout(r, 15));
        refreshed = true;
        return Response.json({ data: { authenticated: true } });
      }
      return new Response('{}', { status: refreshed ? 200 : 401 });
    });

    const [a, b, c] = await Promise.all([
      apiFetch('/api/v1/student/dashboard'),
      apiFetch('/api/v1/student/saved-items'),
      apiFetch('/api/v1/student/service-requests'),
    ]);

    expect(a.status).toBe(200);
    expect(b.status).toBe(200);
    expect(c.status).toBe(200);
    expect(refreshCalls).toBe(1);
  });

  it('stops retrying only on a confirmed 401 refresh rejection', async () => {
    let refreshCalls = 0;
    vi.spyOn(CsrfClientManager.prototype, 'fetchWithCsrf').mockImplementation(async (input) => {
      if (String(input).endsWith('/auth/refresh')) {
        refreshCalls++;
        return new Response('{}', { status: 401 });
      }
      return new Response('{}', { status: 401 });
    });

    expect((await apiFetch('/api/v1/student/dashboard')).status).toBe(401);
    expect((await apiFetch('/api/v1/student/dashboard')).status).toBe(401);
    expect(refreshCalls).toBe(1);
  });

  it('distinguishes auth failure errors from transient server/network errors', () => {
    expect(isAuthFailureError({ status: 401, isAuthFailure: true })).toBe(true);
    expect(isAuthFailureError({ status: 503, isTransient: true })).toBe(false);
    expect(isTransientNetworkOrServerError(new TypeError('Failed to fetch'))).toBe(true);
    expect(isTransientNetworkOrServerError({ status: 503 })).toBe(true);
    expect(isTransientNetworkOrServerError({ status: 401, isAuthFailure: true })).toBe(false);
  });
});

it('clears the session-bound CSRF token after a successful rotation', async () => {
  const clear = vi.spyOn(CsrfClientManager.prototype, 'clearToken');
  let calls = 0;
  vi.spyOn(CsrfClientManager.prototype, 'fetchWithCsrf').mockImplementation(async (input) => {
    if (String(input).endsWith('/auth/refresh')) return Response.json({ data: { authenticated: true } });
    return new Response('{}', { status: ++calls === 1 ? 401 : 200 });
  });
  expect((await apiFetch('/api/v1/student/workspace')).status).toBe(200);
  expect(clear).toHaveBeenCalled();
});
