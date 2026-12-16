import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { RequireScopes } from '../decorators/scopes.decorator.js';
import { AuthContextResolver } from '../context/auth-context.resolver.js';
import { RpcException } from '@nestjs/microservices';
import { rpcErrorForContext } from '../../common/rpc-context.js';

@Injectable()
export class ScopesGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly authContextResolver: AuthContextResolver,
  ) {}

  canActivate(ctx: ExecutionContext): boolean {
    const requiredScopes = this.reflector.getAllAndOverride(RequireScopes, [
      ctx.getHandler(),
      ctx.getClass(),
    ]);

    if (!requiredScopes?.length) {
      return true;
    }
    const user = this.authContextResolver.getPrincipal(ctx);
    if (!user) {
      if (ctx.getType() === 'rpc') {
        throw new RpcException(
          rpcErrorForContext({ code: 'forbidden', message: 'forbidden', retryable: false }, ctx),
        );
      }
      throw new ForbiddenException();
    }

    const grantScopes = new Set<string>(
      typeof user.scope == 'string' ? user.scope.split(' ').filter(Boolean) : [],
    );
    const hasAllRequiredScopes = requiredScopes.every((scope) => grantScopes.has(scope));
    if (!hasAllRequiredScopes) {
      if (ctx.getType() === 'rpc') {
        throw new RpcException(
          rpcErrorForContext({ code: 'forbidden', message: 'forbidden', retryable: false }, ctx),
        );
      }
      throw new ForbiddenException('Insufficient permissions');
    }
    return true;
  }
}
