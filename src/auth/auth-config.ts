import type { JWTVerifyGetKey } from 'jose';

export const AUTH_CONFIG = Symbol('auth_config');

export interface AuthConfig {
  issuer: string;
  audiences: string[];
  keys?: () => Promise<JWTVerifyGetKey>;
}
