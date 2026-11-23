import type { ReactNode } from 'react';

/**
 * Rodapé de dicas do console: pares [tecla, ação] em ordem de importância.
 * No celular só as duas primeiras aparecem (console.css: `.cs-hint:nth-child(n + 3)`).
 */
export function consoleHints(...items: readonly (readonly [key: string, action: string])[]): ReactNode {
  return items.map(([key, action]) => (
    <span key={`${key}-${action}`} className="cs-hint">
      <b>{key}</b> {action}
    </span>
  ));
}
