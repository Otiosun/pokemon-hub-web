export const TITLE_SEEN_KEY = 'pokemon-beyond:title-seen';

export function shouldShowTitle(input: { pathname: string; hash: string; alreadySeen: boolean }): boolean {
  if (input.alreadySeen) return false;
  if (input.hash.includes('hub_ticket')) return false;
  const path = input.pathname.length > 1 ? input.pathname.replace(/\/+$/, '') : input.pathname;
  return path === '/' || path === '/jornada';
}
