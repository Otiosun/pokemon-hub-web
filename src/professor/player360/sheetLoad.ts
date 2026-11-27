import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';

/*
 * Carga e recarga da ficha (portão r1 e r2). A recarga com erro depois de uma ação não apaga a ficha: o jogador fica
 * na tela (com a aba, os rascunhos, a mensagem de sucesso e o foco) e aparece o aviso com TENTAR DE NOVO e a hora da
 * última tentativa. Cada falha ganha a própria hora (assim o aviso é anunciado de novo). Uma recarga que volta "não
 * encontrado" mostra a frase própria: a ficha velha de um jogador que não existe mais não fica de reserva. Respostas
 * velhas (duas recargas seguidas) são descartadas pela sequência.
 */

export type SheetLoad = 'loading' | 'ready' | 'not-found' | 'error';

export type SheetState = {
  player: AdminPlayer360 | null;
  load: SheetLoad;
  /** a última recarga falhou, mas a ficha anterior do mesmo jogador continua na tela */
  refreshFailed: boolean;
  /** quando a última recarga falhou (ms); muda a cada falha */
  failedAt: number | null;
};

export type SheetResult =
  | { status: 'ok'; player: AdminPlayer360 }
  | { status: 'not-found' }
  | { status: 'error' };

export const EMPTY_SHEET: SheetState = {
  player: null,
  load: 'loading',
  refreshFailed: false,
  failedAt: null,
};

export const REFRESH_FAILED = 'Não deu para atualizar a ficha.';

export function settleSheet(
  prev: SheetState,
  result: SheetResult,
  playerId: string,
  at: number,
): SheetState {
  if (result.status === 'ok') {
    return { player: result.player, load: 'ready', refreshFailed: false, failedAt: null };
  }
  if (result.status === 'error' && prev.player !== null && prev.player.player.id === playerId) {
    return { player: prev.player, load: 'ready', refreshFailed: true, failedAt: at };
  }
  return { player: null, load: result.status, refreshFailed: false, failedAt: null };
}

/** "Última tentativa: 9:05" (hora local, sem zero à esquerda na hora; os minutos com dois dígitos). */
export function lastTryText(at: number): string {
  const date = new Date(at);
  return `Última tentativa: ${date.getHours()}:${String(date.getMinutes()).padStart(2, '0')}`;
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
