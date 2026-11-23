import {
  readScreenItem,
  readScreenScroll,
  rememberScreenItem,
  rememberScreenScroll,
} from '../../screenMemory';

/**
 * Memória da tela do índice da Pokédex, só de view (Ruling 1): onde `#console-screen` estava rolado e qual
 * cartão foi aberto. É a entrada 'pokedex' da memória de tela (some ao recarregar), como a sessão de filtros
 * do motor. O `rememberPokedexIndexScroll` do motor continua sendo chamado pelo App (window.scrollY, sempre 0
 * no console); a tela usa esta memória própria.
 */
const SCREEN = 'pokedex';

export function rememberPokedexScreenScroll(top: number): void {
  rememberScreenScroll(SCREEN, top);
}

/** 0 se nunca gravado. */
export function readPokedexScreenScroll(): number {
  return readScreenScroll(SCREEN);
}

export function rememberPokedexScreenCard(dex: number): void {
  rememberScreenItem(SCREEN, String(dex));
}

/** O último cartão aberto (o cursor volta para ele), ou null. */
export function readPokedexScreenCard(): number | null {
  const id = readScreenItem(SCREEN);
  const dex = id === null ? Number.NaN : Number(id);
  return Number.isInteger(dex) ? dex : null;
}
