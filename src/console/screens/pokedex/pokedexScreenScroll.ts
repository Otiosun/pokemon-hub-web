/**
 * Memória da tela do índice da Pokédex, só de view (Ruling 1): onde `#console-screen` estava rolado e qual
 * cartão foi aberto. Vive em memória (some ao recarregar), como a sessão de filtros do motor.
 * O `rememberPokedexIndexScroll` do motor continua sendo chamado pelo App (window.scrollY, sempre 0 no console);
 * a tela usa esta memória própria.
 */
let screenTop = 0;
let openedCard: number | null = null;

export function rememberPokedexScreenScroll(top: number): void {
  screenTop = Number.isFinite(top) ? Math.max(0, Math.round(top)) : 0;
}

/** 0 se nunca gravado. */
export function readPokedexScreenScroll(): number {
  return screenTop;
}

export function rememberPokedexScreenCard(dex: number): void {
  openedCard = dex;
}

/** O último cartão aberto (o cursor volta para ele), ou null. */
export function readPokedexScreenCard(): number | null {
  return openedCard;
}
