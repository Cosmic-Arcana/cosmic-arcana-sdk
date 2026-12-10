export interface AuthenticatedRpcEnvelope<TData, TMeta extends object = Record<string, never>> {
  meta: TMeta & { authorization: `Bearer ${string}` };
  data: TData;
}

export const authenticatedRpcEnvelope = <TData, TMeta extends object = Record<string, never>>(
  data: TData,
  accessToken: string,
  meta?: TMeta,
): AuthenticatedRpcEnvelope<TData, TMeta> => {
  const token = accessToken.trim();
  if (!token || /\s/.test(token)) {
    throw new Error('Access token is required for authenticated RPC calls');
  }

  return {
    meta: { ...meta, authorization: `Bearer ${token}` } as TMeta & {
      authorization: `Bearer ${string}`;
    },
    data,
  };
};

export const rpcEnvelopeData = <TData>(payload: unknown): TData => {
  if (typeof payload !== 'object' || payload === null || !('data' in payload)) {
    throw new TypeError('Invalid RPC envelope');
  }
  return (payload as { data: TData }).data;
};
