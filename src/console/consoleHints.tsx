import { isValidElement, type ReactNode } from 'react';

/**
 * Rodapé de dicas do console: pares [tecla, ação] em ordem de importância.
 * No celular só duas aparecem, e as do direcional (✚, ◀ ▶, ▲ ▼, ▲) são as que saem primeiro: A e B ficam
 * (console.css: `.cs-hint.is-dpad` e `:nth-child(n + 3 of …)`). `touch` = só no celular (no computador o
 * direcional já diz o mesmo); uma dica `touch` nunca sai como direcional (o ✚ que resume as setas no celular).
 */
const DPAD_KEYS = new Set(['✚', '◀ ▶', '▲ ▼', '▲', '▼']);

export function consoleHints(
  ...items: readonly (readonly [key: string, action: string, only?: 'touch'])[]
): ReactNode {
  return items.map(([key, action, only]) => (
    <span
      key={`${key}-${action}`}
      className={`cs-hint${only === 'touch' ? ' is-touch' : DPAD_KEYS.has(key) ? ' is-dpad' : ''}`}
    >
      <b>{key}</b> {action}
    </span>
  ));
}

/**
 * Chave estável de um conjunto de dicas: as chaves dos itens (`consoleHints` dá `tecla-ação`), ou o próprio
 * texto. Duas montagens das mesmas dicas dão a mesma chave; sem dicas, undefined.
 */
export function chromeHintsKey(hints: ReactNode): string | undefined {
  if (hints === undefined || hints === null || typeof hints === 'boolean') return undefined;
  if (typeof hints === 'string' || typeof hints === 'number' || typeof hints === 'bigint')
    return String(hints);
  if (Array.isArray(hints)) return hints.map((item) => chromeHintsKey(item) ?? '').join('|');
  if (isValidElement(hints)) return hints.key ?? String(hints.type);
  return undefined;
}
