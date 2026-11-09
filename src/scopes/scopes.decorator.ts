import { Reflector } from "@nestjs/core";

export const ScopesDecorator = Reflector.createDecorator<string[]>();
