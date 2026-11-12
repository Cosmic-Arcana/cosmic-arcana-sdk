import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ScopesDecorator } from '../decorators/scopes.decorator';
import { AuthContextResolver } from '../context/auth-context.resolver';


@Injectable()
export class ScopesGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector,
        private readonly authContextResolver: AuthContextResolver
    ){}

    canActivate(ctx: ExecutionContext): boolean {
        const requiredScopes = this.reflector.getAllAndOverride(
            ScopesDecorator,
            [
                ctx.getHandler(),
                ctx.getClass()
            ]
        )

        if (!requiredScopes?.length) {
            return true;
        }
        const user = this.authContextResolver.getPrincipal(ctx);
        if (!user) {
            throw new ForbiddenException();
        }

        const grantScopes = new Set<string>(
            typeof user.scope == 'string' ? user.scope.split(' ').filter(Boolean) : []
        );
        const hasAllRequiredScopes = requiredScopes.every(scope => grantScopes.has(scope));
        if (!hasAllRequiredScopes) {
            throw new ForbiddenException(
                'Insufficient permissions',
            );
        }
        return true;
    }
}