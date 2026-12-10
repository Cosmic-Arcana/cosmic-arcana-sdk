import { AsyncLocalStorage } from 'node:async_hooks';
import { randomUUID } from 'node:crypto';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { HttpException, Injectable } from '@nestjs/common';
import { APP_INTERCEPTOR } from '@nestjs/core';
import type { ClientProxy, TcpContext } from '@nestjs/microservices';
import { RpcException } from '@nestjs/microservices';
import type { Provider } from '@nestjs/common';
import type { RpcError } from '@cosmic-arcana/contracts';
import { RPC_CORRELATION_ID_METADATA_KEY } from '@cosmic-arcana/contracts';
import { catchError, Observable, throwError } from 'rxjs';

const CORRELATION_ID_PATTERN = /^[A-Za-z0-9_-]{8,128}$/;
const correlationStorage = new AsyncLocalStorage<{ correlationId: string }>();

export const getCorrelationId = (): string | null =>
  correlationStorage.getStore()?.correlationId ?? null;

export const resolveCorrelationId = (candidate?: unknown): string =>
  typeof candidate === 'string' && CORRELATION_ID_PATTERN.test(candidate)
    ? candidate
    : randomUUID();

export const runWithCorrelationId = <T>(correlationId: string, callback: () => T): T =>
  correlationStorage.run({ correlationId: resolveCorrelationId(correlationId) }, callback);

export const correlationMiddleware = (
  request: { headers: Record<string, unknown> },
  response: { setHeader(name: string, value: string): void },
  next: () => void,
): void => {
  const correlationId = resolveCorrelationId(request.headers[RPC_CORRELATION_ID_METADATA_KEY]);
  request.headers[RPC_CORRELATION_ID_METADATA_KEY] = correlationId;
  response.setHeader(RPC_CORRELATION_ID_METADATA_KEY, correlationId);
  runWithCorrelationId(correlationId, next);
};

export const attachCorrelationMetadata = (client: ClientProxy): void => {
  client.setOnDispatchHook((packet) => {
    packet.metadata = {
      ...packet.metadata,
      [RPC_CORRELATION_ID_METADATA_KEY]: getCorrelationId() ?? randomUUID(),
    };
  });
};

export const correlationIdFromExecutionContext = (context: ExecutionContext): string => {
  if (context.getType() !== 'rpc') return getCorrelationId() ?? randomUUID();

  const rpcContext = context.switchToRpc().getContext<TcpContext>();
  const metadata = rpcContext?.getMetadata?.();
  return resolveCorrelationId(metadata?.[RPC_CORRELATION_ID_METADATA_KEY]);
};

const rpcErrorFrom = (error: unknown, correlationId: string): RpcError => {
  if (error instanceof RpcCallError) {
    return { ...error.rpcError, correlationId };
  }
  const raw = error instanceof RpcException ? error.getError() : error;
  const candidate =
    raw && typeof raw === 'object' && 'error' in raw ? (raw as { error?: unknown }).error : raw;

  if (
    candidate &&
    typeof candidate === 'object' &&
    'code' in candidate &&
    typeof (candidate as { code?: unknown }).code === 'string' &&
    'message' in candidate &&
    typeof (candidate as { message?: unknown }).message === 'string'
  ) {
    const value = candidate as Partial<RpcError>;
    return {
      code: value.code!,
      message: value.message!,
      correlationId,
      retryable:
        typeof value.retryable === 'boolean'
          ? value.retryable
          : ['reading_generation_unavailable', 'dependency_unavailable', 'timeout'].includes(
              value.code!,
            ),
    };
  }

  if (error instanceof HttpException) {
    const status = error.getStatus();
    const codeByStatus: Record<number, string> = {
      400: 'invalid_request',
      401: 'unauthorized',
      403: 'forbidden',
      404: 'not_found',
      409: 'conflict',
      429: 'rate_limited',
    };
    const retryable = status === 429 || status >= 500;
    return {
      code: codeByStatus[status] ?? (retryable ? 'dependency_unavailable' : 'request_failed'),
      message: retryable ? 'downstream service is unavailable' : 'request was rejected',
      correlationId,
      retryable,
    };
  }

  const message = error instanceof Error ? error.message : '';
  if (error instanceof Error && error.name === 'TimeoutError') {
    return {
      code: 'timeout',
      message: 'downstream request timed out',
      correlationId,
      retryable: true,
    };
  }
  if (/ECONNREFUSED|EHOSTUNREACH|ENETUNREACH|ENOTFOUND|Connection closed/.test(message)) {
    return {
      code: 'dependency_unavailable',
      message: 'downstream service is unavailable',
      correlationId,
      retryable: true,
    };
  }

  return {
    code: 'internal_error',
    message: 'internal service error',
    correlationId,
    retryable: false,
  };
};

export class RpcCallError extends Error {
  constructor(
    readonly rpcError: RpcError,
    readonly originalError?: unknown,
  ) {
    super(rpcError.message);
    this.name = 'RpcCallError';
  }
}

export const toRpcCallError = (error: unknown, correlationId?: string): RpcCallError =>
  new RpcCallError(rpcErrorFrom(error, correlationId ?? getCorrelationId() ?? randomUUID()), error);

@Injectable()
export class RpcContextInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    if (context.getType() !== 'rpc') return next.handle();

    const correlationId = correlationIdFromExecutionContext(context);
    return new Observable((subscriber) =>
      runWithCorrelationId(correlationId, () =>
        next
          .handle()
          .pipe(
            catchError((error: unknown) =>
              throwError(() => new RpcException(rpcErrorFrom(error, correlationId))),
            ),
          )
          .subscribe(subscriber),
      ),
    );
  }
}

export const RPC_CONTEXT_INTERCEPTORS: Provider[] = [
  { provide: APP_INTERCEPTOR, useClass: RpcContextInterceptor },
];

export const rpcErrorForContext = (error: unknown, context: ExecutionContext): RpcError =>
  rpcErrorFrom(error, correlationIdFromExecutionContext(context));
