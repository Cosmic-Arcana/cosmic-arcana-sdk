import { Injectable, ExecutionContext } from "@nestjs/common";

@Injectable()
export class TransportContextResolver {
  resolve(ctx: ExecutionContext) {
    switch (ctx.getType()) {
      case 'http':
        return ctx.switchToHttp().getRequest();

      case 'rpc':
        // Nest TCP context objects carry connection metadata. The message data is the
        // per-request carrier, so auth state must be attached there.
        return ctx.switchToRpc().getData();

      default:
        throw new Error('Unsupported transport');
    }
  }

  authorization(ctx: ExecutionContext): string | undefined {
    if (ctx.getType() === 'http') {
      const request = ctx.switchToHttp().getRequest<{ headers?: Record<string, unknown> }>();
      const value = request.headers?.authorization;
      return typeof value === 'string' ? value : undefined;
    }

    if (ctx.getType() === 'rpc') {
      const envelope = ctx.switchToRpc().getData<{
        meta?: { authorization?: unknown };
      }>();
      return typeof envelope?.meta?.authorization === 'string'
        ? envelope.meta.authorization
        : undefined;
    }

    return undefined;
  }
}
