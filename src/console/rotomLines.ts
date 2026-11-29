/** Fala do Rotom (DA §7.5): ~30 letras por segundo; A completa a frase e, completa, passa para a próxima. */
export const LETTER_MS = 33;

export type DialogState = { line: number; shown: number };

export type DialogPress = { kind: 'complete' | 'next' | 'end'; state: DialogState };

/** Letras de verdade (pontos de código): um emoji conta uma vez e nunca é cortado no meio. */
function lengthOf(lines: readonly string[], line: number): number {
  const text = lines[line];
  return text ? Array.from(text).length : 0;
}

/** A parte já escrita e o resto da fala, fatiados por ponto de código. */
export function splitShown(text: string, shown: number): [string, string] {
  const chars = Array.from(text);
  return [chars.slice(0, shown).join(''), chars.slice(shown).join('')];
}

/** Movimento reduzido: a frase aparece inteira de uma vez. */
export function dialogStart(lines: readonly string[], reduced: boolean, line = 0): DialogState {
  return { line, shown: reduced ? lengthOf(lines, line) : 0 };
}

export function lineDone(state: DialogState, lines: readonly string[]): boolean {
  return state.shown >= lengthOf(lines, state.line);
}

export function dialogTick(state: DialogState, lines: readonly string[]): DialogState {
  if (lineDone(state, lines)) return state;
  return { line: state.line, shown: state.shown + 1 };
}

export function dialogPress(state: DialogState, lines: readonly string[], reduced: boolean): DialogPress {
  if (!lineDone(state, lines)) {
    return { kind: 'complete', state: { line: state.line, shown: lengthOf(lines, state.line) } };
  }
  if (state.line + 1 < lines.length) {
    return { kind: 'next', state: dialogStart(lines, reduced, state.line + 1) };
  }
  return { kind: 'end', state };
}
