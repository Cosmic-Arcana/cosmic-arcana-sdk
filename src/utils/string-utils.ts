export const  normalize = (raw: string | string[] | undefined): string => {
  const p = Array.isArray(raw) ? raw[0] : raw;
  return !p || p === '/' ? '' : `/${p.replace(/^\/|\/$/g, '')}`;
}
