import { Injectable, ExecutionContext } from "@nestjs/common";

@Injectable()
export class TransportContextResolver {
  resolve(ctx: ExecutionContext) {
    switch (ctx.getType()) {
      case 'http':
        return ctx.switchToHttp().getRequest();

      case 'rpc':
        return ctx.switchToRpc().getContext();

      default:
        throw new Error('Unsupported transport');
    }
  }
}