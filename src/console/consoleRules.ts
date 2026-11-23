import type { SfxName } from './sfx';

/**
 * Tipo da navegação que o App avisa no evento `pokemon-beyond:navigation` (Ruling 11):
 * push (pushState), replace (replaceState), up (subir por replaceState) e pop (popstate: voltar/avançar).
 */
export type NavigationKind = 'push' | 'replace' | 'up' | 'pop';

const NAVIGATION_KINDS: ReadonlySet<string> = new Set(['push', 'replace', 'up', 'pop']);

/** Lê o `detail.kind` do evento do App; qualquer outra coisa é desconhecida (null). */
export function navigationKind(detail: unknown): NavigationKind | null {
  const kind = detail && typeof detail === 'object' ? (detail as { kind?: unknown }).kind : undefined;
  return typeof kind === 'string' && NAVIGATION_KINDS.has(kind) ? (kind as NavigationKind) : null;
}

function validMark(mark: unknown): number | null {
  return typeof mark === 'number' && Number.isInteger(mark) && mark >= 0 ? mark : null;
}

/**
 * Profundidade dentro do Hub: quantas telas do Hub há atrás da entrada atual do histórico.
 * Vem do tipo da navegação, nunca do `history.length` (voltar e abrir outra tela corta o futuro e deixa o
 * length igual; com a aba cheia o length fica travado em 50):
 * - push: um degrau a mais; replace: o mesmo; up (subir trocando a entrada no lugar): o mesmo, porque as
 *   entradas de trás não mudam (a subida que volta de verdade chega como pop, com a marca do pai);
 * - pop (voltar/avançar): a marca gravada na entrada, ou 0 sem marca (o erro fica para o lado seguro: o B avisa
 *   em vez de sair do Hub);
 * - init (a casca montou): o registro atual, senão a marca da entrada, senão 0;
 * - evento sem tipo: a marca, senão o registro.
 */
export function nextHubDepth(input: {
  kind: NavigationKind | 'init' | null;
  current: number | null;
  mark: unknown;
}): number {
  const mark = validMark(input.mark);
  const current = input.current ?? 0;
  switch (input.kind) {
    case 'push':
      return current + 1;
    case 'replace':
    case 'up':
      return current;
    case 'pop':
      return mark ?? 0;
    case 'init':
      return input.current ?? mark ?? 0;
    default:
      return mark ?? current;
  }
}

/** O pedaço do `window.history` que a profundidade usa (testável em node). */
export type HistoryLike = {
  readonly state: unknown;
  readonly length: number;
  replaceState(state: unknown, unused: string, url?: string): void;
};

function stateObject(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
}

/**
 * Resolve a profundidade da entrada atual depois de uma navegação e grava `hubDepth` na própria entrada
 * (preservando o estado do App). Devolve a profundidade nova (o registro).
 */
export function applyHubDepth(
  history: HistoryLike,
  current: number | null,
  kind: NavigationKind | 'init' | null,
  url?: string,
): number {
  const state = stateObject(history.state);
  const depth = nextHubDepth({ kind, current, mark: state.hubDepth });
  if (state.hubDepth !== depth) {
    try {
      history.replaceState({ ...state, hubDepth: depth }, '', url);
    } catch {
      // histórico bloqueado: segue sem a marca
    }
  }
  return depth;
}

/**
 * O MENU grava a própria entrada (pushState): ela já nasce marcada com d+1, e o registro passa a d+1.
 * Um tile que troca a entrada do MENU (replace) fica com d+1; fechar o MENU pelo histórico volta à marca d.
 */
export function menuEntryState(
  state: unknown,
  current: number | null,
): { state: Record<string, unknown>; depth: number } {
  const base = stateObject(state);
  const depth = (current ?? validMark(base.hubDepth) ?? 0) + 1;
  return { state: { ...base, hubDepth: depth }, depth };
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
  depth: number;
}): { plan: ReturnType<typeof backAction>; depth: number } {
  const plan = backAction(input);
  return { plan, depth: plan === 'history' ? Math.max(0, input.depth - 1) : input.depth };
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
