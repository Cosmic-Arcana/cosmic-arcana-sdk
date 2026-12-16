import { Inject, Injectable, OnModuleInit } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTPayload, type JWTVerifyGetKey } from 'jose';
import { AUTH_CONFIG, type AuthConfig } from '../../auth-config.js';

interface DiscoveryDocument {
  issuer: string;
  jwks_uri: string;
}

@Injectable()
export class AccessTokenVerifier implements OnModuleInit {
  private jwks!: JWTVerifyGetKey;

  constructor(@Inject(AUTH_CONFIG) private readonly config: AuthConfig) { }

  async onModuleInit(): Promise<void> {
    this.jwks = this.config.keys ? await this.config.keys() : await this.fromDiscovery();
  }

  async verify(token: string): Promise<JWTPayload> {
    const { payload } = await jwtVerify(token, this.jwks, {
      issuer: this.config.issuer,
      audience: this.config.audiences,
      algorithms: ['RS256', 'ES256'],
      clockTolerance: 60,
    });
    return payload;
  }

  // createRemoteJWKSet caches and refreshes keys itself, so discovery is fetched only once.
  private async fromDiscovery(): Promise<JWTVerifyGetKey> {
    const base = this.config.issuer.replace(/\/$/, '');
    const res = await fetch(`${base}/.well-known/openid-configuration`);
    if (!res.ok) {
      throw new Error(`Discovery failed: ${res.status}`);
    }
    const doc = (await res.json()) as DiscoveryDocument;

    if (doc.issuer !== this.config.issuer) {
      throw new Error(`Issuer mismatch: expected ${this.config.issuer}, got ${doc.issuer}`);
    }

    return createRemoteJWKSet(new URL(doc.jwks_uri));
  }
}
