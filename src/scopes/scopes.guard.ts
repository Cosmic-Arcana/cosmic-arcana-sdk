import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable } from 'rxjs';
import { ScopesDecorator } from './scopes.decorator';

@Injectable()
export class ScopesGuard implements CanActivate {
    constructor(
        private readonly reflector: Reflector
    ){

    }

    canActivate(context: ExecutionContext): boolean {
        const requiredScopes = this.reflector.getAllAndOverride(
            ScopesDecorator,
            [
                context.getHandler(),
                context.getClass()
            ]
        )

        if (!requiredScopes?.length) {
            return true;
        }

        const request = context.switchToHttp().getRequest();
        const user = request.user;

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