import { ApiClient } from '../../api/client';
import { resolveAuthenticatedDestination, type AuthDestination, type TrustedSessionIdentity } from './authRouting';

export interface TrustedAuthClient {
  login(email: string, password: string, mfaCode?: string): Promise<unknown>;
  getCurrentSessionIdentity(): Promise<TrustedSessionIdentity>;
}

/**
 * Authenticates once through the unified server endpoint, then resolves the destination
 * only from the trusted server identity. No email/client-storage role inference lives here.
 */
export async function authenticateAccount(
  email: string,
  password: string,
  mfaCode?: string,
  client: TrustedAuthClient = ApiClient,
): Promise<AuthDestination> {
  const loginRes = (await client.login(email, password, mfaCode)) as
    | { identity?: TrustedSessionIdentity }
    | null
    | undefined;
  const identity =
    loginRes && typeof loginRes === 'object' && loginRes.identity?.principalId
      ? loginRes.identity
      : await client.getCurrentSessionIdentity();
  return resolveAuthenticatedDestination(identity);
}
