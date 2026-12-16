export const OBO_TOKEN_EXCHANGE_GRANT = 'urn:ietf:params:oauth:grant-type:token-exchange' as const;
export const OBO_SUBJECT_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:access_token' as const;
export const OBO_ACTOR_TOKEN_TYPE = 'urn:ietf:params:oauth:token-type:access_token' as const;
export const REFRESH_TOKEN_GRANT = 'refresh_token' as const;
export const CLIENT_CREDENTIALS_GRANT = 'client_credentials' as const;

export const IDENTITY_HTTP_ENDPOINTS = {
  register: '/account/register',
  login: '/account/login',
  token: '/oauth2/token',
  revoke: '/oauth2/revoke',
  openIdConfiguration: '/.well-known/openid-configuration',
  jwks: '/.well-known/jwks.json',
} as const;

export interface RegisterUserRequestV1 {
  email: string;
  password: string;
}

export interface LoginRequestV1 extends RegisterUserRequestV1 {}

export interface RefreshTokenRequestV1 {
  grant_type: typeof REFRESH_TOKEN_GRANT;
  refresh_token: string;
}

export interface SessionTokenResponseV1 extends OboTokenExchangeResponse {
  refresh_token: string;
}

export const refreshUserAccessToken = async (
  identityBaseUrl: string,
  refreshToken: string,
  signal?: AbortSignal,
): Promise<SessionTokenResponseV1> => {
  const endpoint = `${identityBaseUrl.replace(/\/$/, '')}${IDENTITY_HTTP_ENDPOINTS.token}`;
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({ grant_type: REFRESH_TOKEN_GRANT, refresh_token: refreshToken }),
    signal,
  });
  if (!response.ok) throw new Error(`Identity refresh failed with status ${response.status}`);
  const payload: unknown = await response.json();
  if (
    typeof payload !== 'object' ||
    payload === null ||
    typeof (payload as Record<string, unknown>).access_token !== 'string' ||
    typeof (payload as Record<string, unknown>).refresh_token !== 'string' ||
    (payload as Record<string, unknown>).token_type !== 'Bearer' ||
    typeof (payload as Record<string, unknown>).expires_in !== 'number' ||
    typeof (payload as Record<string, unknown>).scope !== 'string'
  ) {
    throw new TypeError('Identity returned an invalid session token response');
  }
  return payload as SessionTokenResponseV1;
};

export interface OboTokenExchangeRequest {
  grant_type: typeof OBO_TOKEN_EXCHANGE_GRANT;
  subject_token_type: typeof OBO_SUBJECT_TOKEN_TYPE;
  subject_token: string;
  /** RFC 8693 actor: the agent's own access token from `requestAgentToken`. */
  actor_token?: string;
  actor_token_type?: typeof OBO_ACTOR_TOKEN_TYPE;
  /** @deprecated Send `actor_token` instead; kept so an older caller keeps working until it moves. */
  client_id?: string;
  /** @deprecated Send `actor_token` instead. */
  client_secret?: string;
  audience: string;
  scope: string;
}

export interface AgentTokenRequest {
  grant_type: typeof CLIENT_CREDENTIALS_GRANT;
  client_id: string;
  client_secret: string;
}

export interface AgentTokenResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
}

export interface OboTokenExchangeResponse {
  access_token: string;
  token_type: 'Bearer';
  expires_in: number;
  scope: string;
}

export interface OboExchangeOptions {
  timeoutMs?: number;
  maxAttempts?: number;
  headers?: Record<string, string>;
}

export const requestAgentToken = async (
  tokenEndpoint: string,
  credentials: { clientId: string; clientSecret: string },
  options: OboExchangeOptions = {},
): Promise<AgentTokenResponse> => {
  const request: AgentTokenRequest = {
    grant_type: CLIENT_CREDENTIALS_GRANT,
    client_id: credentials.clientId,
    client_secret: credentials.clientSecret,
  };
  const response = await fetch(tokenEndpoint, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      accept: 'application/json',
      ...options.headers,
    },
    body: JSON.stringify(request),
    signal: AbortSignal.timeout(options.timeoutMs ?? 5_000),
  });
  if (!response.ok) {
    throw new Error(`Agent token request failed with status ${response.status}`);
  }
  const payload: unknown = await response.json();
  if (
    typeof payload !== 'object' ||
    payload === null ||
    typeof (payload as Record<string, unknown>).access_token !== 'string' ||
    (payload as Record<string, unknown>).token_type !== 'Bearer' ||
    typeof (payload as Record<string, unknown>).expires_in !== 'number'
  ) {
    throw new TypeError('Identity returned an invalid agent token response');
  }
  return payload as AgentTokenResponse;
};

export const exchangeOboToken = async (
  tokenEndpoint: string,
  request: OboTokenExchangeRequest,
  options: OboExchangeOptions = {},
): Promise<OboTokenExchangeResponse> => {
  const timeoutMs = options.timeoutMs ?? 5_000;
  const maxAttempts = options.maxAttempts ?? 3;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    try {
      const response = await fetch(tokenEndpoint, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          accept: 'application/json',
          ...options.headers,
        },
        body: JSON.stringify(request),
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!response.ok) {
        throw new Error(`OBO token exchange failed with status ${response.status}`);
      }
      const payload: unknown = await response.json();
      if (
        typeof payload !== 'object' ||
        payload === null ||
        typeof (payload as Record<string, unknown>).access_token !== 'string' ||
        (payload as Record<string, unknown>).token_type !== 'Bearer' ||
        typeof (payload as Record<string, unknown>).expires_in !== 'number' ||
        typeof (payload as Record<string, unknown>).scope !== 'string'
      ) {
        throw new TypeError('Identity returned an invalid OBO token response');
      }
      return payload as OboTokenExchangeResponse;
    } catch (error) {
      if (attempt + 1 >= maxAttempts || !isTransientFetchFailure(error)) throw error;
      await delay(100 * 2 ** attempt);
    }
  }
  throw new Error('OBO token exchange failed');
};

const isTransientFetchFailure = (error: unknown): boolean => {
  if (!error || typeof error !== 'object') return false;
  const record = error as { name?: unknown; message?: unknown; cause?: unknown };
  if (
    record.name === 'AbortError' ||
    record.name === 'TimeoutError' ||
    (record.name === 'TypeError' && record.message === 'fetch failed')
  ) {
    return true;
  }
  if (record.cause && typeof record.cause === 'object') {
    const cause = record.cause as { code?: unknown };
    return ['ECONNREFUSED', 'EHOSTUNREACH', 'ENETUNREACH', 'ENOTFOUND'].includes(
      String(cause.code),
    );
  }
  return false;
};

const delay = (milliseconds: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));
