import { SignJWT } from 'jose';
import { createHash, randomUUID } from 'node:crypto';
import type { DpopKey } from './dpop-key.generator.js';

export async function signDpopProof(
  key: DpopKey,
  method: string,
  url: string,
  accessToken: string,
): Promise<string> {
  const target = new URL(url);
  target.search = '';
  target.hash = '';

  return new SignJWT({
    htm: method.toUpperCase(),
    htu: target.toString(),
    ath: createHash('sha256').update(accessToken).digest('base64url'),
  })
    .setProtectedHeader({ alg: 'ES256', typ: 'dpop+jwt', jwk: key.publicJwk })
    .setIssuedAt()
    .setJti(randomUUID())
    .sign(key.privateKey);
}
