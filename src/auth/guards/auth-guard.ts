import {
    Injectable,
    CanActivate,
    UnauthorizedException,
    ExecutionContext
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { AccessTokenVerifier } from "../tokens/access-token/access-token.verifier";
import { AuthContextResolver } from "../context/auth-context.resolver";
import { TransportContextResolver } from "../../common/transport-context.resolver";
import { IS_PUBLIC } from "../decorators/public-decorator";

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(
        private readonly accessTokenVerifier: AccessTokenVerifier,
        private readonly authContextResolver: AuthContextResolver,
        private readonly transportResolver: TransportContextResolver,
        private readonly reflector: Reflector,
    ) { }

    async canActivate(ctx: ExecutionContext): Promise<boolean> {

        const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
            ctx.getHandler(),
            ctx.getClass()
        ])

        if (isPublic){ return true; }

        try {
            const token = this.resolveToken(ctx);
            const claims = await this.accessTokenVerifier.verify(token);
            this.authContextResolver.setPrincipal(ctx, claims);
            return true
        } catch {
            throw new UnauthorizedException();
        }
    }

    resolveToken(ctx: ExecutionContext): string {
        const source = this.transportResolver.resolve(ctx);
        const authorization = source.headers?.authorization;
        if (typeof authorization !== 'string') {
            throw new UnauthorizedException(
                'Missing authorization header',
            );
        }
        const match = authorization.match(/^Bearer\s+(\S+)$/i);
        if (!match) {
            throw new UnauthorizedException(
                'Invalid authorization scheme',
            );
        }
        return match[1];
    }
}
