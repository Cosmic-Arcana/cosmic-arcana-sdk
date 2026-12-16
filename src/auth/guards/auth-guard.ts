import { Injectable, CanActivate, UnauthorizedException, ExecutionContext } from '@nestjs/common';
import { RpcException } from '@nestjs/microservices';
import { Reflector } from '@nestjs/core';
import { AccessTokenVerifier } from '../tokens/access-token/access-token.verifier.js';
import { AuthContextResolver } from '../context/auth-context.resolver.js';
import { TransportContextResolver } from '../../common/transport-context.resolver.js';
import { IS_PUBLIC } from '../decorators/public-decorator.js';
import { rpcErrorForContext } from '../../common/rpc-context.js';

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly accessTokenVerifier: AccessTokenVerifier,
    private readonly authContextResolver: AuthContextResolver,
    private readonly transportResolver: TransportContextResolver,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(ctx: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);

    if (isPublic) {
      return true;
    }

    try {
      const token = this.resolveToken(ctx);
      const claims = await this.accessTokenVerifier.verify(token);
      if (typeof claims.sub !== 'string' || claims.sub.trim().length === 0) {
        throw new UnauthorizedException();
      }
      this.authContextResolver.setPrincipal(ctx, claims);
      return true;
    } catch {
      if (ctx.getType() === 'rpc') {
        throw new RpcException(
          rpcErrorForContext(
            { code: 'unauthorized', message: 'unauthorized', retryable: false },
            ctx,
          ),
        );
      }
      throw new UnauthorizedException();
    }
  }

  resolveToken(ctx: ExecutionContext): string {
    const authorization = this.transportResolver.authorization(ctx);
    if (typeof authorization !== 'string') {
      throw new UnauthorizedException('Missing authorization header');
    }
    const match = authorization.match(/^Bearer\s+(\S+)$/i);
    if (!match) {
      throw new UnauthorizedException('Invalid authorization scheme');
    }
    return match[1];
  }
}
