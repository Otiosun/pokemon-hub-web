import type { ReactNode } from 'react';

/**
 * Rodapé de dicas do console: pares [tecla, ação] em ordem de importância.
 * No celular só duas aparecem, e as do direcional (✚, ◀ ▶) são as que saem primeiro: A e B ficam
 * (console.css: `.cs-hint.is-dpad` e `:nth-child(n + 3 of …)`). `touch` = só no celular (no computador o
 * direcional já diz o mesmo).
 */
const DPAD_KEYS = new Set(['✚', '◀ ▶']);

export function consoleHints(
  ...items: readonly (readonly [key: string, action: string, only?: 'touch'])[]
): ReactNode {
  return items.map(([key, action, only]) => (
    <span
      key={`${key}-${action}`}
      className={`cs-hint${DPAD_KEYS.has(key) ? ' is-dpad' : ''}${only === 'touch' ? ' is-touch' : ''}`}
    >
      <b>{key}</b> {action}
    </span>
  ));
}
