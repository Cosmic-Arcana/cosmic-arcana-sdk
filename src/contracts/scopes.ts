export const OidcScope = {
  OPENID: 'openid',
  PROFILE: 'profile',
  EMAIL: 'email',
  OFFLINE_ACCESS: 'offline_access',
} as const;

export const AgentScope = {
  READ: 'agents:read',
  CREATE: 'agents:create',
  GRANT: 'agents:grant',
  REVOKE: 'agents:revoke',
} as const;

export const SpreadScope = {
  CREATE: 'spreads:create',
  READ: 'spreads:read',
  DELETE: 'spreads:delete',
} as const;

export const AccountScope = {
  DELETE: 'account:delete',
} as const;

export const HistoryScope = {
  READ: 'history:read',
  DELETE: 'history:delete',
} as const;

type ValuesOf<T> = T[keyof T];

export type Scope =
  | ValuesOf<typeof OidcScope>
  | ValuesOf<typeof AgentScope>
  | ValuesOf<typeof AccountScope>
  | ValuesOf<typeof SpreadScope>
  | ValuesOf<typeof HistoryScope>;

export const DELEGABLE_SCOPES = [
  SpreadScope.CREATE,
  SpreadScope.READ,
  HistoryScope.READ,
] as const satisfies readonly Scope[];

export type DelegableScope = (typeof DELEGABLE_SCOPES)[number];