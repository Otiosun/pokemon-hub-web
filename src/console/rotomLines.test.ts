import { describe, expect, it } from 'vitest';
import { LETTER_MS, dialogPress, dialogStart, dialogTick, lineDone } from './rotomLines';

const LINES = ['Bzzt!', 'Oi.'] as const;

describe('fala do Rotom, letra a letra', () => {
  it('escreve ~30 letras por segundo', () => {
    expect(Math.round(1000 / LETTER_MS)).toBe(30);
  });

  it('começa vazia; com movimento reduzido, a frase inteira de uma vez', () => {
    expect(dialogStart(LINES, false)).toEqual({ line: 0, shown: 0 });
    expect(dialogStart(LINES, true)).toEqual({ line: 0, shown: 5 });
  });

  it('cada tique mostra mais uma letra e para no fim da frase', () => {
    let state = dialogStart(LINES, false);
    for (let i = 0; i < 9; i++) state = dialogTick(state, LINES);
    expect(state).toEqual({ line: 0, shown: 5 });
    expect(lineDone(state, LINES)).toBe(true);
  });

  it('A no meio da frase completa; A de novo passa para a próxima', () => {
    const typing = { line: 0, shown: 2 };
    expect(dialogPress(typing, LINES, false)).toEqual({ kind: 'complete', state: { line: 0, shown: 5 } });
    expect(dialogPress({ line: 0, shown: 5 }, LINES, false)).toEqual({
      kind: 'next',
      state: { line: 1, shown: 0 },
    });
    expect(dialogPress({ line: 0, shown: 5 }, LINES, true)).toEqual({
      kind: 'next',
      state: { line: 1, shown: 3 },
    });
  });

  it('A depois da última frase termina a conversa', () => {
    expect(dialogPress({ line: 1, shown: 3 }, LINES, false)).toEqual({
      kind: 'end',
      state: { line: 1, shown: 3 },
    });
  });

  it('sem falas, não quebra', () => {
    expect(dialogStart([], false)).toEqual({ line: 0, shown: 0 });
    expect(lineDone({ line: 0, shown: 0 }, [])).toBe(true);
    expect(dialogPress({ line: 0, shown: 0 }, [], false).kind).toBe('end');
  });
});
