import { DynamicModule, Module } from '@nestjs/common';
import { TransportContextResolver } from '../common/transport-context.resolver.js';
import { AUTH_CONFIG, type AuthConfig } from './auth-config.js';
import { AuthContextResolver } from './context/auth-context.resolver.js';
import { AuthGuard } from './guards/auth-guard.js';
import { ScopesGuard } from './guards/scopes.guard.js';
import { AccessTokenVerifier } from './tokens/access-token/access-token.verifier.js';

@Module({})
export class AuthModule {
  static forRoot(config: AuthConfig): DynamicModule {
    return {
      module: AuthModule,
      providers: [
        { provide: AUTH_CONFIG, useValue: config },
        TransportContextResolver,
        AuthContextResolver,
        AccessTokenVerifier,
        AuthGuard,
        ScopesGuard
      ],
      exports: [
        TransportContextResolver,
        AuthContextResolver,
        AccessTokenVerifier,
        AuthGuard,
        ScopesGuard
      ],
    };
  }
}
