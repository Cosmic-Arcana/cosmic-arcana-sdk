import { DynamicModule, Module } from '@nestjs/common';
import { TransportContextResolver } from '../common/transport-context.resolver';
import { AUTH_CONFIG, type AuthConfig } from './auth-config';
import { AuthContextResolver } from './context/auth-context.resolver';
import { AuthGuard } from './guards/auth-guard';
import { ScopesGuard } from './guards/scopes.guard';
import { AccessTokenVerifier } from './tokens/access-token/access-token.verifier';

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
