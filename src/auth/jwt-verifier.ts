import { Injectable, OnModuleInit } from '@nestjs/common';
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { AuthConfig } from './auth-config';

interface DiscoveryDocument {
  issuer: string;
  jwks_uri: string;
}

@Injectable()
export class JwtVerifier implements OnModuleInit {
  private jwks!: ReturnType<typeof createRemoteJWKSet>;

  constructor(private readonly config: AuthConfig) {}

  async onModuleInit(): Promise<void> {
    const base = this.config.issuer.replace(/\/$/, '');
    const res = await fetch(`${base}/.well-known/openid-configuration`);
    const doc = (await res.json()) as DiscoveryDocument;

    if (doc.issuer !== this.config.issuer) {
      throw new Error(`Issuer mismatch: expected ${this.config.issuer}, got ${doc.issuer}`);
    }

    this.jwks = createRemoteJWKSet(new URL(doc.jwks_uri));
  }

  async verify(token: string): Promise<JWTPayload> {
    const { payload } = await jwtVerify(token, this.jwks, {
      issuer: this.config.issuer,
      audience: this.config.audience,
      algorithms: ['RS256'],
      clockTolerance: 60,
    });
    return payload;
  }
}