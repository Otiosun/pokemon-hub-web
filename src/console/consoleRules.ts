import type { SfxName } from './sfx';

/**
 * Profundidade dentro do Hub: quantas telas do Hub há atrás da entrada atual do histórico.
 * O console grava `hubDepth` na própria entrada (replaceState), sem mexer no roteamento do App:
 * - entrada já marcada (voltar, avançar, recarregar): vale a marca;
 * - entrada nova com o histórico maior (pushState): um degrau a mais que a última vista;
 * - entrada nova do mesmo tamanho (replaceState): a mesma profundidade;
 * - primeira entrada vista (link do WhatsApp, aba nova): 0.
 */
export function resolveHubDepth(input: {
  stateDepth: unknown;
  length: number;
  last: { depth: number; length: number } | null;
}): { depth: number; write: boolean } {
  const { stateDepth, length, last } = input;
  if (typeof stateDepth === 'number' && Number.isInteger(stateDepth) && stateDepth >= 0) {
    return { depth: stateDepth, write: false };
  }
  if (!last) return { depth: 0, write: true };
  return { depth: length > last.length ? last.depth + 1 : last.depth, write: true };
}

/** O B: volta própria da tela, engole o duplo toque, volta no Hub ou avisa que não há para onde voltar. */
export function backAction(input: {
  hasBackTarget: boolean;
  swallow: boolean;
  depth: number;
}): 'target' | 'ignore' | 'history' | 'error' {
  if (input.hasBackTarget) return 'target';
  if (input.swallow) return 'ignore';
  return input.depth > 0 ? 'history' : 'error';
}

/** Um som por ação: item com som próprio (`data-sfx`) não recebe o select do A nem do clique. */
export function itemSound(item: { ownSound: boolean }): SfxName | null {
  return item.ownSound ? null : 'select';
}
