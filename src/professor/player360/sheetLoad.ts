import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';

/*
 * Carga e recarga da ficha (portão r1). A recarga depois de uma ação que falha não apaga a ficha: o jogador fica na
 * tela (com a aba, os rascunhos, a mensagem de sucesso e o foco) e aparece o aviso com TENTAR DE NOVO. Respostas
 * velhas (duas recargas seguidas) são descartadas pela sequência.
 */

export type SheetLoad = 'loading' | 'ready' | 'not-found' | 'error';

export type SheetState = {
  player: AdminPlayer360 | null;
  load: SheetLoad;
  /** a última recarga falhou, mas a ficha anterior do mesmo jogador continua na tela */
  refreshFailed: boolean;
};

export type SheetResult =
  | { status: 'ok'; player: AdminPlayer360 }
  | { status: 'not-found' }
  | { status: 'error' };

export const EMPTY_SHEET: SheetState = { player: null, load: 'loading', refreshFailed: false };

export const REFRESH_FAILED = 'Não deu para atualizar a ficha.';

export function settleSheet(prev: SheetState, result: SheetResult, playerId: string): SheetState {
  if (result.status === 'ok') return { player: result.player, load: 'ready', refreshFailed: false };
  if (prev.player !== null && prev.player.player.id === playerId) {
    return { player: prev.player, load: 'ready', refreshFailed: true };
  }
  return { player: null, load: result.status, refreshFailed: false };
}

/** Um número por carga: só a resposta da última vale. */
export function createLoadSequence(): { next(): number; isCurrent(n: number): boolean } {
  let current = 0;
  return {
    next: () => {
      current += 1;
      return current;
    },
    isCurrent: (n) => n === current,
  };
}
