import type { ConsoleAction } from './consoleInput';
import { TITLE_SEEN_KEY } from './titleGate';

/** Durante a tela-título: A e START ligam o console, a skin funciona junto, o resto fica parado. */
export function titlePress(action: ConsoleAction): 'start' | 'pass' | 'ignore' {
  if (action === 'a' || action === 'start') return 'start';
  if (action === 'skin') return 'pass';
  return 'ignore';
}

/**
 * A/START durante a sequência de ligar: o primeiro liga; um segundo, com o logo na tela, pula para o fim.
 * No flash não pula (um toque duplo acidental não some com a abertura inteira).
 */
export function titleBootPress(input: { started: boolean; phase: TitlePhase }): 'start' | 'skip' | 'ignore' {
  if (!input.started) return 'start';
  return input.phase === 'logo' ? 'skip' : 'ignore';
}

/** Arte da tela-título (SILPHWAVE): 1024px para 1x e a original de 1472px para 2x. */
export const TITLE_ART = '/assets/console/titulo-1024.webp';
export const TITLE_ART_SRCSET = '/assets/console/titulo-1024.webp 1x, /assets/console/titulo.webp 2x';

// A decisão de mostrar a tela-título é tomada no main.tsx, antes do React montar
// (o hook de sessão limpa o #hub_ticket da URL logo depois). Fica guardada aqui,
// fora do React, para sobreviver às remontagens do console entre rotas.

let pending = false;

export function setTitlePending(value: boolean): void {
  pending = value;
}

export function isTitlePending(): boolean {
  return pending;
}

export function readTitleSeen(storage: Storage | null): boolean {
  try {
    return storage?.getItem(TITLE_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

/** Ligou o console: não mostra de novo nesta aba (recarregar não repete). */
export function markTitleSeen(storage: Storage | null): void {
  pending = false;
  try {
    storage?.setItem(TITLE_SEEN_KEY, '1');
  } catch {
    // armazenamento indisponível (modo privado): só não lembra na próxima carga
  }
}

export type TitlePhase = 'idle' | 'flash' | 'logo' | 'fade';

/**
 * DA §7.1: START → flash branco (1,1s) → logo cai em steps(12) por 1,3s e fica um instante → rota.
 * Movimento reduzido: corte direto com fade de 200ms.
 */
export function titleSteps(reduced: boolean): { phase: Exclude<TitlePhase, 'idle'>; ms: number }[] {
  if (reduced) return [{ phase: 'fade', ms: 200 }];
  return [
    { phase: 'flash', ms: 1100 },
    { phase: 'logo', ms: 1700 },
  ];
}
