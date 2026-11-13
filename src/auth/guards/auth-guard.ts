import {
    Injectable,
    CanActivate,
    UnauthorizedException,
    ExecutionContext
} from "@nestjs/common";
import { AccessTokenVerifier } from "../tokens/access-token/access-token.verifier";
import { AuthContextResolver } from "../context/auth-context.resolver";
import { TransportContextResolver } from "../../common/transport-context.resolver";

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(
        private readonly accessTokenVerifier: AccessTokenVerifier,
        private readonly authContextResolver: AuthContextResolver,
        private readonly transportResolver: TransportContextResolver
    ) { }

    async canActivate(ctx: ExecutionContext): Promise<boolean> {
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