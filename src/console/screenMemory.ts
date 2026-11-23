/**
 * Memória das telas do console, só de view (Ruling 1): onde `#console-screen` estava rolado e qual item foi
 * aberto, uma entrada por tela ('pokedex', 'box', …). Vive em memória (some ao recarregar), como a sessão de
 * filtros do motor; uma tela nunca mexe na memória da outra.
 */
const scrolls = new Map<string, number>();
const items = new Map<string, string | null>();

export function rememberScreenScroll(screen: string, top: number): void {
  scrolls.set(screen, Number.isFinite(top) ? Math.max(0, Math.round(top)) : 0);
}

/** 0 se nunca gravado. */
export function readScreenScroll(screen: string): number {
  return scrolls.get(screen) ?? 0;
}

export function rememberScreenItem(screen: string, id: string | null): void {
  items.set(screen, id);
}

/** O último item aberto na tela (o cursor volta para ele), ou null. */
export function readScreenItem(screen: string): string | null {
  return items.get(screen) ?? null;
}
