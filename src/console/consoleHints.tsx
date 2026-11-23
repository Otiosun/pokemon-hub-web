import type { ReactNode } from 'react';

/**
 * Rodapé de dicas do console: pares [tecla, ação] em ordem de importância.
 * No celular só duas aparecem, e as do direcional (✚, ◀ ▶) são as que saem primeiro: A e B ficam
 * (console.css: `.cs-hint.is-dpad` e `:nth-child(n + 3 of …)`).
 */
const DPAD_KEYS = new Set(['✚', '◀ ▶']);

export function consoleHints(...items: readonly (readonly [key: string, action: string])[]): ReactNode {
  return items.map(([key, action]) => (
    <span key={`${key}-${action}`} className={DPAD_KEYS.has(key) ? 'cs-hint is-dpad' : 'cs-hint'}>
      <b>{key}</b> {action}
    </span>
  ));
}
