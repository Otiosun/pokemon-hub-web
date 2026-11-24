import { describe, expect, it } from 'vitest';
import { copyLabel, nextCursorSku } from './storeView';

describe('nextCursorSku: o cursor numa linha que sumiu (outra aba, REMOVER, − até zero)', () => {
  it('vai para a linha seguinte', () => {
    expect(nextCursorSku(['a', 'b', 'c'], ['a', 'c'], 'b')).toBe('c');
  });

  it('sem seguinte, vai para a anterior', () => {
    expect(nextCursorSku(['a', 'b'], ['a'], 'b')).toBe('a');
  });

  it('sem nenhuma, null (o cursor vai para COPIAR RESUMO)', () => {
    expect(nextCursorSku(['a'], [], 'a')).toBeNull();
  });

  it('a linha continua lá: fica nela', () => {
    expect(nextCursorSku(['a', 'b'], ['b', 'a'], 'a')).toBe('a');
  });

  it('pula as linhas que também sumiram', () => {
    expect(nextCursorSku(['a', 'b', 'c', 'd'], ['a', 'd'], 'b')).toBe('d');
    expect(nextCursorSku(['a', 'b', 'c'], ['a'], 'b')).toBe('a');
  });

  it('linha que não estava na lista antes: a primeira que sobrou, ou null', () => {
    expect(nextCursorSku(['a'], ['c'], 'x')).toBe('c');
    expect(nextCursorSku([], [], 'x')).toBeNull();
  });
});

describe('copyLabel: o rótulo de COPIAR RESUMO', () => {
  it('os três estados, com os textos de hoje', () => {
    expect(copyLabel('idle')).toBe('COPIAR RESUMO');
    expect(copyLabel('copied')).toBe('RESUMO COPIADO');
    expect(copyLabel('failed')).toBe('NÃO FOI POSSÍVEL COPIAR');
  });
});
