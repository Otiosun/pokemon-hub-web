import { applyHubDepth, menuEntryState, type NavigationKind } from './consoleRules';

/**
 * Registro da profundidade da entrada atual dentro do Hub, guardado fora do React: a casca pode remontar entre
 * rotas e o MENU (HubNavigation) também precisa dele ao gravar a própria entrada.
 */
let current: number | null = null;
const listeners = new Set<() => void>();

function set(depth: number): void {
  if (depth === current) return;
  current = depth;
  for (const listener of listeners) listener();
}

/** Profundidade conhecida (0 antes da casca montar). */
export function hubDepth(): number {
  return current ?? 0;
}

export function subscribeHubDepth(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Depois de uma navegação (ou ao montar, `init`): resolve, grava a marca na entrada e avisa quem ouve. */
export function recordHubNavigation(kind: NavigationKind | 'init' | null): void {
  set(applyHubDepth(window.history, current, kind, window.location.href));
}

/** B voltando no histórico: a profundidade já cai antes do popstate (um 2º B rápido não sai do Hub). */
export function setHubDepth(depth: number): void {
  set(depth);
}

/** Estado da entrada que o MENU grava (pushState), já marcada com d+1; o registro passa a d+1. */
export function menuHistoryState(state: unknown): Record<string, unknown> {
  const next = menuEntryState(state, current);
  set(next.depth);
  return next.state;
}
