import type { Provider } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AuthGuard } from './auth-guard.js';
import { ScopesGuard } from './scopes.guard.js';

// Registration order is execution order: ScopesGuard reads the principal that AuthGuard stores.
export const AUTH_GUARDS: Provider[] = [
  { provide: APP_GUARD, useClass: AuthGuard },
  { provide: APP_GUARD, useClass: ScopesGuard },
];
