import { DiscoveredRoute } from './types';

export const assertUnique = <T>(routes: DiscoveredRoute<T>[]): void => {
  const seen = new Set<T>();
  for (const { value } of routes) {
    if (seen.has(value)) throw new Error(`Duplicate route for ${String(value)}`);
    seen.add(value);
  }
}
