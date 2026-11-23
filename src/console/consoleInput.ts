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
  Backspace: 'b',
  x: 'b',
  k: 'b',
  ' ': 'start',
  Shift: 'select',
  c: 'skin',
};

export function keyToAction(key: string, opts: { editable: boolean; modifier: boolean }): ConsoleAction | null {
  if (opts.modifier) return null;
  const normalized = key.length === 1 ? key.toLowerCase() : key;
  const action = Object.hasOwn(KEYS, normalized) ? KEYS[normalized] : undefined;
  if (!action) return null;
  if (opts.editable) return normalized === 'Escape' ? action : null;
  return action;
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
