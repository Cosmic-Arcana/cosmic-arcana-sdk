import type { JWTPayload } from 'jose';

export type Principal = JWTPayload & { user?: string };
