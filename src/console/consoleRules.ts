import type { SfxName } from './sfx';

/**
 * Profundidade dentro do Hub: quantas telas do Hub há atrás da entrada atual do histórico.
 * O console grava `hubDepth` na própria entrada (replaceState), sem mexer no roteamento do App:
 * - entrada já marcada (voltar, avançar, recarregar): vale a marca;
 * - entrada nova com o histórico maior (pushState): um degrau a mais que a última vista;
 * - entrada nova do mesmo tamanho (replaceState): a mesma profundidade;
 * - primeira entrada vista (link do WhatsApp, aba nova): 0;
 * - entrada sem marca alcançada por travessia (popstate: voltar/avançar): 0. Travessia não cria entrada, então
 *   ela não herda a profundidade da página anterior (o erro fica para o lado seguro: o B avisa em vez de sair).
 */
export function resolveHubDepth(input: {
  stateDepth: unknown;
  length: number;
  last: HubEntry | null;
  traversal?: boolean;
}): { depth: number; write: boolean } {
  const { stateDepth, length, last } = input;
  if (typeof stateDepth === 'number' && Number.isInteger(stateDepth) && stateDepth >= 0) {
    return { depth: stateDepth, write: false };
  }
  if (!last || input.traversal) return { depth: 0, write: true };
  return { depth: length > last.length ? last.depth + 1 : last.depth, write: true };
}

export type HubEntry = { depth: number; length: number };

/** O pedaço do `window.history` que a profundidade usa (testável em node). */
export type HistoryLike = {
  readonly state: unknown;
  readonly length: number;
  replaceState(state: unknown, unused: string, url?: string): void;
};

/**
 * Lê a entrada atual, resolve a profundidade e grava `hubDepth` na própria entrada (preservando o estado
 * do App). Devolve a nova "última entrada vista".
 */
export function syncHubDepthOn(
  history: HistoryLike,
  last: HubEntry | null,
  opts: { traversal?: boolean; url?: string } = {},
): HubEntry {
  const raw = history.state;
  const state = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
  const length = history.length;
  const result = resolveHubDepth({ stateDepth: state.hubDepth, length, last, traversal: opts.traversal === true });
  if (result.write) {
    try {
      history.replaceState({ ...state, hubDepth: result.depth }, '', opts.url);
    } catch {
      // histórico bloqueado: segue sem a marca
    }
  }
  return { depth: result.depth, length };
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

const APP_NAME = 'Pokémon Beyond';
// Títulos curtos da barra que pedem outra frase na aba do navegador.
const TAB_NAMES: Readonly<Record<string, string>> = {
  'ERRO 404': 'Endereço indisponível',
  'POKÉMON BEYOND': '',
};

/** Título da aba a partir do título da barra: "JORNADA" vira "Jornada · Pokémon Beyond". */
export function documentTitle(barTitle: string | null): string {
  const raw = barTitle?.trim() ?? '';
  const mapped = Object.hasOwn(TAB_NAMES, raw) ? TAB_NAMES[raw] : undefined;
  const name =
    mapped ??
    raw
      .toLocaleLowerCase('pt-BR')
      .replace(/(^|\s)(\p{L})/gu, (_, space: string, letter: string) => space + letter.toLocaleUpperCase('pt-BR'));
  return name ? `${name} · ${APP_NAME}` : APP_NAME;
}
