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

/**
 * Mouse passando sobre um item leva o cursor até ele, mas só com movimento real (a posição mudou): uma tela
 * nova ou o MENU abrindo sob o mouse parado não roubam o cursor. Com um campo de texto focado, o mouse não
 * tira o foco dele. Toque, caneta e telas sem hover ficam de fora.
 */
export function hoverMovesCursor(input: {
  pointerType: string;
  hoverCapable: boolean;
  editableFocused: boolean;
  last: { x: number; y: number } | null;
  x: number;
  y: number;
}): boolean {
  if (input.pointerType !== 'mouse' || !input.hoverCapable || input.editableFocused) return false;
  if (!input.last) return false;
  return input.last.x !== input.x || input.last.y !== input.y;
}

/** B sem ter para onde voltar: o que a telinha verde e o LCD dizem por um instante (~1,5s). */
export const NO_BACK_TEXT = {
  green: 'SEM VOLTA',
  /** 2ª linha da telinha verde no celular (lá não há LCD). */
  greenHint: 'START=MENU',
  lcd: 'Você já está no começo. START abre o MENU.',
  ms: 1500,
} as const;

/**
 * O B com a profundidade conhecida: decide o que fazer e, se for voltar no histórico, já desconta um degrau
 * (um 2º B antes do popstate chegar vê a profundidade nova e não sai do Hub).
 */
export function planBack(input: {
  hasBackTarget: boolean;
  swallow: boolean;
  entry: HubEntry | null;
}): { plan: ReturnType<typeof backAction>; entry: HubEntry | null } {
  const { entry } = input;
  const plan = backAction({ hasBackTarget: input.hasBackTarget, swallow: input.swallow, depth: entry?.depth ?? 0 });
  if (plan !== 'history' || !entry) return { plan, entry };
  return { plan, entry: { depth: Math.max(0, entry.depth - 1), length: entry.length } };
}

/** Dica do B no rodapé: na tela raiz do Hub ele não promete voltar (lá o START abre o MENU). */
export function backHint(input: { depth: number }): readonly [string, string] {
  return input.depth > 0 ? ['B', 'voltar'] : ['START', 'menu'];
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
