import { calculateJwkThumbprint, SignJWT, type JWK } from 'jose';
import { randomUUID, type KeyObject } from 'node:crypto';
import type { DelegableScope } from '../../../contracts/scopes';

export interface OboSigningKey {
  privateKey: KeyObject;
  kid: string;
  alg: 'ES256';
}

export interface SignOboTokenInput {
  key: OboSigningKey;
  issuer: string;
  userId: string;
  agentId: string;
  audiences: string[];
  scopes: readonly DelegableScope[];
  ttlSec?: number;
  dpopJwk?: JWK;
  now?: Date;
}

const DEFAULT_OBO_TTL_SEC = 300;

export async function signOboToken(input: SignOboTokenInput): Promise<string> {
  const iat = Math.floor((input.now ?? new Date()).getTime() / 1000);
  const cnf = input.dpopJwk ? { jkt: await calculateJwkThumbprint(input.dpopJwk) } : undefined;

  return new SignJWT({
    act: { sub: input.agentId },
    scope: input.scopes.join(' '),
    ...(cnf && { cnf }),
  })
    .setProtectedHeader({ alg: input.key.alg, kid: input.key.kid, typ: 'at+jwt' })
    .setIssuer(input.issuer)
    .setSubject(input.userId)
    .setAudience(input.audiences)
    .setIssuedAt(iat)
    .setNotBefore(iat)
    .setExpirationTime(iat + (input.ttlSec ?? DEFAULT_OBO_TTL_SEC))
    .setJti(randomUUID())
    .sign(input.key.privateKey);
}
