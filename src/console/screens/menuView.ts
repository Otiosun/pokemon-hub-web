/** Sub-telas do MENU do console. */
export type MenuView = 'main' | 'options' | 'help' | 'fm';

/** O que as OPÇÕES guardam: a mesma frase no tile do MENU, na tecla OPÇ e no LCD. */
export const OPTIONS_TEXT = 'Skin do console, sons, atalhos de uma tecla e 2D/3D.';

/** B (ou Escape): das sub-telas volta ao MENU; no MENU principal, fecha. */
export function menuBack(view: MenuView): { view: MenuView; close: boolean } {
  return { view: 'main', close: view === 'main' };
}

/** Abrir o menu numa sub-tela: só grava no histórico se ele ainda estava fechado. */
export function planMenuOpen(isOpen: boolean, view: MenuView): { pushHistory: boolean; view: MenuView } {
  return { pushHistory: !isOpen, view };
}

type MenuHistoryEntry = (Record<string, unknown> & { hubMenu?: unknown; hubMenuId?: unknown }) | null | undefined;

/**
 * Popstate com o menu aberto: fecha sempre que a entrada atual não for a que este menu gravou
 * (inclusive entradas `hubMenu` velhas que ficaram para trás no histórico).
 */
export function shouldCloseOnPop(state: MenuHistoryEntry, token: string): boolean {
  return !(state?.hubMenu && state.hubMenuId === token);
}

/**
 * Fechar o menu: volta no histórico só se a entrada atual for a dele e nenhuma volta já estiver
 * a caminho (dois B rápidos não podem sair da página); senão fecha sem mexer no histórico.
 */
export function planMenuClose(input: {
  closing: boolean;
  state: MenuHistoryEntry;
  token: string;
}): 'back' | 'local' | 'ignore' {
  if (input.closing) return 'ignore';
  return shouldCloseOnPop(input.state, input.token) ? 'local' : 'back';
}

/** Janela depois de o MENU fechar em que um B a mais (duplo toque) é engolido. */
export const MENU_CLOSE_GRACE_MS = 450;

/** B colado no B que fechou o menu (duplo toque): não volta a página de trás. */
export function swallowBackAfterMenuClose(closedAt: number | null, now: number): boolean {
  return closedAt !== null && now - closedAt < MENU_CLOSE_GRACE_MS;
}
