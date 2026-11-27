import type { ConsoleAction } from './consoleInput';

/** Onde está o foco quando uma tecla chega, sem depender do DOM real (testável em node). */
export type FocusContext = {
  /** none = nada focado (body) ou a própria tela; screen = algo dentro da tela; outside = controle fora dela. */
  where: 'none' | 'screen' | 'outside';
  tag: string;
  type: string;
  /** Controles em que as setas já têm função nativa (range, radio, slider, radiogroup, abas). */
  nativeArrows: boolean;
  /** Controles de alternância em que o Espaço já tem função nativa (checkbox, radio, role=switch, summary). */
  nativeSpace: boolean;
};

type FocusLike = {
  tagName?: unknown;
  type?: unknown;
  closest?: (selector: string) => unknown;
};

const NATIVE_ARROW_INPUTS = new Set(['range', 'radio']);
const NATIVE_ARROW_ROLES = '[role="slider"], [role="radiogroup"], [role="tablist"]';
const SPACE_NATIVE_INPUTS = new Set(['checkbox', 'radio']);
const SPACE_NATIVE_ELEMENTS = '[role="switch"], summary';

export function describeFocus(
  el: FocusLike | null,
  where: { inScreen: boolean; isScreen: boolean },
): FocusContext {
  const tag = typeof el?.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (!el || tag === '' || tag === 'BODY' || tag === 'HTML' || where.isScreen) {
    return { where: 'none', tag: '', type: '', nativeArrows: false, nativeSpace: false };
  }
  const type = typeof el.type === 'string' ? el.type.toLowerCase() : '';
  const nativeArrows =
    (tag === 'INPUT' && NATIVE_ARROW_INPUTS.has(type)) ||
    (typeof el.closest === 'function' && Boolean(el.closest(NATIVE_ARROW_ROLES)));
  const nativeSpace =
    (tag === 'INPUT' && SPACE_NATIVE_INPUTS.has(type)) ||
    tag === 'SUMMARY' ||
    (typeof el.closest === 'function' && Boolean(el.closest(SPACE_NATIVE_ELEMENTS)));
  return { where: where.inScreen ? 'screen' : 'outside', tag, type, nativeArrows, nativeSpace };
}

function isArrow(key: string): boolean {
  return key.startsWith('Arrow');
}

/**
 * O console só age se a tecla não tiver dono melhor:
 * - foco num controle fora da tela: Enter, Espaço, setas e letras ficam com o controle (Escape e Shift agem);
 * - dentro da tela: setas não mexem em controles nativos; Espaço é START, menos nos controles de alternância
 *   nativos (checkbox, radio, role=switch, summary), que mantêm o nativo; botões comuns são ativados pelo A
 *   (Ruling 13).
 */
export function shouldConsoleHandleKey(key: string, focus: FocusContext): boolean {
  if (focus.where === 'none') return true;
  // Fora da tela: as letras não agem (o controle focado é o dono); Escape e Shift sim.
  if (focus.where === 'outside') return !(key === 'Enter' || key === ' ' || isArrow(key) || /^[a-z]$/i.test(key));
  if (isArrow(key) && focus.nativeArrows) return false;
  // Dentro da tela, Espaço é START (o A já tem Enter/Z/J); controles de alternância mantêm o nativo.
  if (key === ' ' && focus.nativeSpace) return false;
  return true;
}

/**
 * Um diálogo aberto bloqueia o teclado do console, menos o que é desenhado como tela do próprio
 * console (marcado com `data-console-dialog`, como o MENU).
 */
export function modalBlocksConsole(modal: { hasAttribute(name: string): boolean } | null): boolean {
  return modal !== null && !modal.hasAttribute('data-console-dialog');
}

/** Diálogos da página: qualquer `<dialog open>` ou `aria-modal="true"`. */
export const PAGE_MODAL_SELECTOR = 'dialog[open], [aria-modal="true"]';

/**
 * Um diálogo da página aberto (Trainer Card, filtros da Pokédex, carrinho) é o dono do teclado: o console
 * ignora todas as teclas, mesmo com o foco no body (o Escape fecha só o diálogo). Os diálogos desenhados como
 * tela do próprio console (`data-console-dialog`: MENU, SIM/NÃO) não contam.
 */
export function pageModalOpen(modals: Iterable<{ hasAttribute(name: string): boolean }>): boolean {
  for (const modal of modals) {
    if (!modal.hasAttribute('data-console-dialog')) return true;
  }
  return false;
}

/** Um diálogo aberto na tela do console: o menu de escolha, o SIM/NÃO, o Trainer Card, o campo de texto (A20). */
export const DIALOG_OPEN_SELECTOR = '[aria-modal="true"]';

/** O que anda dentro de um diálogo aberto: A, B (e o Escape, que é B) e as setas. */
const DIALOG_ACTIONS: ReadonlySet<ConsoleAction> = new Set([
  'a',
  'b',
  'up',
  'down',
  'left',
  'right',
]);

/**
 * Com um diálogo `aria-modal` aberto, a casca segura o que mexeria atrás dele (A20): START (o MENU), SELECT (a
 * ajuda) e a skin — do teclado e dos botões da casca. Os atalhos do teclado da casca ficam inertes no mesmo tempo.
 */
export function dialogHoldsAction(action: ConsoleAction, dialogOpen: boolean): boolean {
  return dialogOpen && !DIALOG_ACTIONS.has(action);
}
