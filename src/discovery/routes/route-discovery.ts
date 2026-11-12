import { Injectable } from '@nestjs/common';
import { DiscoveryService, MetadataScanner, Reflector, type DiscoverableDecorator } from '@nestjs/core';
import { DiscoveredRoute } from './types';
import { normalize } from '../../utils';
import { PATH_METADATA } from '@nestjs/common/constants.js';
import { assertUnique } from './utils';

@Injectable()
export class RouteScanner {
  constructor(
    private readonly discoveryService: DiscoveryService,
    private readonly scanner: MetadataScanner,
    private readonly reflector: Reflector,
  ) {}

  scan<T>(decorator: DiscoverableDecorator<T>): DiscoveredRoute<T>[] {
    const routes: DiscoveredRoute<T>[] = [];

    const controllers = this.discoveryService.getControllers();
    for (const controller of controllers){
      if (!controller || !controller.metatype) continue; 
      const prototype = Object.getPrototypeOf(controller.instance);
      const base = normalize(this.reflector.get(PATH_METADATA, controller.metatype));

      const controllerMethodNames = this.scanner.getAllMethodNames(controller);

      for (const method of controllerMethodNames){
        const value = this.discoveryService.getMetadataByDecorator(decorator, controller, method);
        if (value === undefined) continue; 

        const route = normalize(this.reflector.get(PATH_METADATA, prototype[method]));
        routes.push({ value, path: `${base}${route}`});
      }
      
    }
    assertUnique(routes);
    return routes;
  }
}
