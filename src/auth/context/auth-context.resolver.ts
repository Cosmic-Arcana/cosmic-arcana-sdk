import { Injectable } from "@nestjs/common";
import { TransportContextResolver } from "../../common/transport-context.resolver";
import { JWTPayload } from "jose";
import { ExecutionContext } from "@nestjs/common";
import { PRINCIPAL } from "../constants";
import type { Principal } from "./principal";

@Injectable()
export class AuthContextResolver {
  constructor(
    private readonly transportResolver: TransportContextResolver,
  ) {}

  setPrincipal(ctx: ExecutionContext, claims: JWTPayload): void {
    const carrier = this.transportResolver.resolve(ctx);
    const principal: Principal = { ...claims, user: claims.sub };
    carrier[PRINCIPAL] = principal;
  }

  getPrincipal(ctx: ExecutionContext): Principal {
    const carrier = this.transportResolver.resolve(ctx);
    const principal = carrier[PRINCIPAL];

    if (!principal) {
      throw new Error('Principal not found. AuthGuard was not applied.');
    }

    return principal as Principal;
  }
}