/** Onde está o foco quando uma tecla chega, sem depender do DOM real (testável em node). */
export type FocusContext = {
  /** none = nada focado (body) ou a própria tela; screen = algo dentro da tela; outside = controle fora dela. */
  where: 'none' | 'screen' | 'outside';
  tag: string;
  type: string;
  /** Controles em que as setas já têm função nativa (range, radio, slider, radiogroup, abas). */
  nativeArrows: boolean;
};

type FocusLike = {
  tagName?: unknown;
  type?: unknown;
  closest?: (selector: string) => unknown;
};

const NATIVE_ARROW_INPUTS = new Set(['range', 'radio']);
const NATIVE_ARROW_ROLES = '[role="slider"], [role="radiogroup"], [role="tablist"]';
const SPACE_NATIVE_INPUTS = new Set(['checkbox', 'radio']);

export function describeFocus(
  el: FocusLike | null,
  where: { inScreen: boolean; isScreen: boolean },
): FocusContext {
  const tag = typeof el?.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (!el || tag === '' || tag === 'BODY' || tag === 'HTML' || where.isScreen) {
    return { where: 'none', tag: '', type: '', nativeArrows: false };
  }
  const type = typeof el.type === 'string' ? el.type.toLowerCase() : '';
  const nativeArrows =
    (tag === 'INPUT' && NATIVE_ARROW_INPUTS.has(type)) ||
    (typeof el.closest === 'function' && Boolean(el.closest(NATIVE_ARROW_ROLES)));
  return { where: where.inScreen ? 'screen' : 'outside', tag, type, nativeArrows };
}

function isArrow(key: string): boolean {
  return key.startsWith('Arrow');
}

/**
 * O console só age se a tecla não tiver dono melhor:
 * - foco num controle fora da tela: Enter, Espaço, setas e letras ficam com o controle (Escape e Shift agem);
 * - dentro da tela: setas não mexem em controles nativos; Espaço é START (nativo só em checkbox e radio).
 */
export function shouldConsoleHandleKey(key: string, focus: FocusContext): boolean {
  if (focus.where === 'none') return true;
  // Fora da tela: as letras não agem (o controle focado é o dono); Escape e Shift sim.
  if (focus.where === 'outside') return !(key === 'Enter' || key === ' ' || isArrow(key) || /^[a-z]$/i.test(key));
  if (isArrow(key) && focus.nativeArrows) return false;
  // Dentro da tela, Espaço é sempre START (o A já tem Enter/Z/J); só checkbox e radio mantêm o nativo.
  if (key === ' ' && focus.tag === 'INPUT' && SPACE_NATIVE_INPUTS.has(focus.type)) return false;
  return true;
}

/**
 * Um diálogo aberto bloqueia o teclado do console, menos o que é desenhado como tela do próprio
 * console (marcado com `data-console-dialog`, como o MENU).
 */
export function modalBlocksConsole(modal: { hasAttribute(name: string): boolean } | null): boolean {
  return modal !== null && !modal.hasAttribute('data-console-dialog');
}
