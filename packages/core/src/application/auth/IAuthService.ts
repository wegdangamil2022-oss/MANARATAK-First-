import { AuthTokens } from './ITokenProvider';
import {
  SessionCreationOptions,
  SessionPolicyKind,
  SessionRotationOptions,
} from './ISessionManager';

export interface AuthSessionTokens extends AuthTokens {
  readonly sessionPolicy?: SessionPolicyKind;
  readonly expiresAt?: Date;
  readonly absoluteExpiresAt?: Date | null;
  readonly sessionId?: string;
}

export interface IAuthService {
  login(
    userId: string,
    credential?: string,
    sessionTtlSecondsOrOptions?: number | SessionCreationOptions,
    mfaCode?: string,
  ): Promise<AuthSessionTokens>;
  logout(userId: string, refreshToken: string): Promise<void>;
  logoutCurrentSession(refreshToken: string): Promise<void>;
  refreshTokens(refreshToken: string, options?: SessionRotationOptions): Promise<AuthSessionTokens>;
}
