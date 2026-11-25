import { describe, expect, it } from 'vitest';
import { copyLabel, copyLcd, copySpoken, nextCursorSku } from './storeView';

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
  it('os três estados; o erro em placa curta, numa linha (gate r1, S10)', () => {
    expect(copyLabel('idle')).toBe('COPIAR RESUMO');
    expect(copyLabel('copied')).toBe('RESUMO COPIADO');
    expect(copyLabel('failed')).toBe('NÃO COPIOU');
  });

  it('S7: o retorno fica no botão e no LCD (o texto de hoje do erro vai ao LCD) e na fala', () => {
    expect(copyLcd('idle')).toEqual({
      title: 'RESUMO',
      text: 'Copia o pedido para mandar ao atendimento.',
    });
    expect(copyLcd('copied').title).toBe('RESUMO COPIADO');
    expect(copyLcd('failed')).toEqual({
      title: 'NÃO COPIOU',
      text: 'Não foi possível copiar. Tente de novo, ou anote os itens para o atendimento.',
    });
    expect(copySpoken('copied')).toBe('Resumo copiado.');
    expect(copySpoken('failed')).toBe('Não foi possível copiar o resumo.');
  });
});
