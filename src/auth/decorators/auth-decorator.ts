import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { TransportContextResolver } from '../../common/transport-context.resolver.js';
import { PRINCIPAL } from '../constants.js';
import type { Principal } from '../context/principal.js';

const transportResolver = new TransportContextResolver();

const readPrincipal = (ctx: ExecutionContext): Principal => {
  const principal = transportResolver.resolve(ctx)[PRINCIPAL] as Principal | undefined;
  if (!principal) {
    throw new Error('Principal not found. AuthGuard was not applied.');
  }
  return principal;
};

export const CurrentUser = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): string => readPrincipal(ctx).user as string,
);

export const CurrentAccessToken = createParamDecorator(
  (_: unknown, ctx: ExecutionContext): string => {
    const authorization = transportResolver.authorization(ctx);
    const token = authorization?.match(/^Bearer\s+(\S+)$/i)?.[1];
    if (!token) throw new Error('Access token not found. AuthGuard was not applied.');
    return token;
  },
);
