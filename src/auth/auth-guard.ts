import { Injectable, CanActivate, OnModuleInit, UnauthorizedException, ExecutionContext } from "@nestjs/common";
import { Observable } from "rxjs";
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";
import { AuthConfig } from "./auth-config";

@Injectable()
export class AuthGuard implements CanActivate, OnModuleInit {

    private jwks: ReturnType<typeof createRemoteJWKSet>;

    constructor(
        private readonly authConfig: AuthConfig
    ){}

    async onModuleInit(): Promise<void> {
        const result = await fetch(`${this.authConfig.issuer}/.well-known/openid-configuration`)
        const { jwks_uri } = (await result.json()) as { jwks_uri: string };
        this.jwks = createRemoteJWKSet(new URL(jwks_uri));
    }
    async canActivate(context: ExecutionContext): boolean | Promise<boolean> | Observable<boolean> {
        const request = context.switchToHttp().getRequest();
        const token = "" // implement method 
        if (!token) { throw new UnauthorizedException() };

        try {
            const { payload } = await jwtVerify(
                token,
                this.jwks,
                {
                    issuer: this.authConfig.issuer,
                    audience: this.authConfig, audience,
                    algorithms: ['RS256'],
                    clockTolerance: 60
                }
            );
            request.user = payload satisfies JWTPayload;
            return true;
        } catch {
            throw new UnauthorizedException()
        }
    }
}