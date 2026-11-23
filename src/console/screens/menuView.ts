/** Sub-telas do MENU do console. */
export type MenuView = 'main' | 'options' | 'help';

/** B (ou Escape): das sub-telas volta ao MENU; no MENU principal, fecha. */
export function menuBack(view: MenuView): { view: MenuView; close: boolean } {
  return { view: 'main', close: view === 'main' };
}

/** Abrir o menu numa sub-tela: só grava no histórico se ele ainda estava fechado. */
export function planMenuOpen(isOpen: boolean, view: MenuView): { pushHistory: boolean; view: MenuView } {
  return { pushHistory: !isOpen, view };
}
