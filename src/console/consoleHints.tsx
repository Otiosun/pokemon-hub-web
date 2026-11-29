import { isValidElement, type ReactNode } from 'react';

/**
 * Rodapé de dicas do console: pares [tecla, ação] em ordem de importância.
 * No celular só duas aparecem, e as do direcional (✚, ◀ ▶, ▲ ▼, ▲) são as que saem primeiro: A e B ficam
 * (console.css: `.cs-hint.is-dpad` e `:nth-child(n + 3 of …)`). `touch` = só no celular (no computador o
 * direcional já diz o mesmo); uma dica `touch` nunca sai como direcional (o ✚ que resume as setas no celular).
 */
const DPAD_KEYS = new Set(['✚', '◀ ▶', '▲ ▼', '▲', '▼']);
const noSpaces = (key: string) => key.replace(/\s+/g, '');
const DPAD_COMPACT = new Set(Array.from(DPAD_KEYS, noSpaces));

/** A tecla é do direcional? '▲▼' e '▲ ▼' valem o mesmo (compara sem espaços, E5). */
export function isDpadKey(key: string): boolean {
  return DPAD_COMPACT.has(noSpaces(key));
}
/** Quantas dicas o celular mostra (console.css: `:nth-child(n + 3 of …)`). */
const TOUCH_HINTS = 2;

/** `touch` = só no celular; `desk` = só no computador (a mesma dica pode vir nas duas posições, M5). */
export type HintItem = readonly [key: string, action: string, only?: 'touch' | 'desk'];

function hintClass(key: string, only: HintItem[2]): string {
  if (only === 'touch') return ' is-touch';
  if (only === 'desk') return ' is-desk';
  return isDpadKey(key) ? ' is-dpad' : '';
}

/** As dicas que o celular de fato mostra: as primeiras que não são do direcional nem só do computador. */
export function touchVisibleHints<T extends HintItem>(items: readonly T[]): T[] {
  const shown = new Set(['', ' is-touch']);
  return items.filter(([key, , only]) => shown.has(hintClass(key, only))).slice(0, TOUCH_HINTS);
}

/**
 * "espécie·2D/3D·dados" vira "espécie · 2D/3D · dados" (o ponto com respiro dos dois lados, F9); no celular as
 * partes do fim saem quando não cabem (console.css: `.cs-hint-more`) — nada corta nem encosta no ▼.
 */
function hintAction(action: string): ReactNode {
  const [first, ...more] = action.split('·');
  if (more.length === 0) return action;
  return (
    <>
      {first}
      {more.map((part) => (
        <span key={part} className="cs-hint-more">
          <span className="cs-hint-dot">·</span>
          {part}
        </span>
      ))}
    </>
  );
}

export function consoleHints(...items: readonly HintItem[]): ReactNode {
  return items.map(([key, action, only]) => (
    <span key={`${key}-${action}${only ? `-${only}` : ''}`} className={`cs-hint${hintClass(key, only)}`}>
      <b>{key}</b> {hintAction(action)}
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
