import { exportJWK, generateKeyPair, type JWK } from 'jose';

export interface DpopKey {
  privateKey: Awaited<ReturnType<typeof generateKeyPair>>['privateKey'];
  publicJwk: JWK;
}

// The key must live only in the client process memory: never persisted, never sent, except as the public JWK inside a proof.
export async function generateDpopKey(): Promise<DpopKey> {
  const { privateKey, publicKey } = await generateKeyPair('ES256');
  return { privateKey, publicJwk: await exportJWK(publicKey) };
}
