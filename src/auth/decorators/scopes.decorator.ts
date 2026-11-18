import { Reflector } from "@nestjs/core";

export const RequireScopes = Reflector.createDecorator<string[]>();
