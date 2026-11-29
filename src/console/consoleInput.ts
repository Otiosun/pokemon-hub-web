export type ConsoleAction = 'up' | 'down' | 'left' | 'right' | 'a' | 'b' | 'start' | 'select' | 'skin';

const KEYS: Readonly<Record<string, ConsoleAction>> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  w: 'up',
  a: 'left',
  s: 'down',
  d: 'right',
  Enter: 'a',
  z: 'a',
  j: 'a',
  Escape: 'b',
  x: 'b',
  k: 'b',
  ' ': 'start',
  Shift: 'select',
  c: 'skin',
};

/** Teclas de uma letra. */
export function isLetterKey(key: string): boolean {
  return /^[a-z]$/i.test(key);
}

/**
 * Atalhos de uma tecla (WCAG 2.1.4): as letras e o Shift sozinho (SELECT), todos sob o mesmo interruptor
 * de Opções, "ATALHOS DE UMA TECLA" (Ruling 12). Desligado, o SELECT continua na telinha verde e na tecla AJUDA.
 */
export function isSingleKeyShortcut(key: string): boolean {
  return key === 'Shift' || isLetterKey(key);
}

export function keyToAction(
  key: string,
  opts: { editable: boolean; modifier: boolean; letters?: boolean },
): ConsoleAction | null {
  if (opts.modifier) return null;
  const normalized = key.length === 1 ? key.toLowerCase() : key;
  const action = Object.hasOwn(KEYS, normalized) ? KEYS[normalized] : undefined;
  if (!action) return null;
  if (opts.editable) return normalized === 'Escape' ? action : null;
  if (opts.letters === false && isSingleKeyShortcut(normalized)) return null;
  return action;
}

export type ShiftEvent = 'shift-down' | 'shift-repeat' | 'shift-up' | 'other-key' | 'pointer' | 'blur';

/**
 * Shift sozinho = SELECT: arma no keydown, dispara no keyup se nada aconteceu no meio
 * (outra tecla, clique ou toque, a janela perdendo o foco). Shift segurado (repetição) não arma.
 */
export function shiftSelect(armed: boolean, event: ShiftEvent): { armed: boolean; fire: boolean } {
  switch (event) {
    case 'shift-down':
      return { armed: true, fire: false };
    case 'shift-up':
      return { armed: false, fire: armed };
    default:
      return { armed: false, fire: false };
  }
}

const NON_TEXT_INPUT_TYPES = new Set(['checkbox', 'radio', 'button', 'submit', 'reset', 'image', 'file', 'range', 'color']);

export function isEditableTarget(target: EventTarget | null): boolean {
  if (!target) return false;
  const el = target as { tagName?: unknown; type?: unknown; isContentEditable?: unknown };
  const tag = typeof el.tagName === 'string' ? el.tagName.toUpperCase() : '';
  if (tag === 'TEXTAREA' || tag === 'SELECT') return true;
  if (tag === 'INPUT') {
    const type = typeof el.type === 'string' ? el.type.toLowerCase() : 'text';
    return !NON_TEXT_INPUT_TYPES.has(type);
  }
  return el.isContentEditable === true;
}

/** Teclas da tela que a trava da troca (cortina, página ou peça) segura (Q8); START, SELECT e skin passam. */
const HELD_BY_LOCK: ReadonlySet<ConsoleAction> = new Set(['a', 'b', 'up', 'down', 'left', 'right']);

export function lockHoldsKey(action: ConsoleAction, held: boolean): boolean {
  return held && HELD_BY_LOCK.has(action);
}
