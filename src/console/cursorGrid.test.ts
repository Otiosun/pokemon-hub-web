import { describe, expect, it } from 'vitest';
import {
  effectiveColumns,
  isCursorDisabled,
  nextCursorIndex,
  readingStep,
  visualRows,
} from './cursorGrid';

describe('isCursorDisabled (aria-disabled continua no cursor; só o disabled nativo sai)', () => {
  const el = (disabled: boolean, aria: string | null) => ({ disabled, getAttribute: () => aria });
  it('disabled nativo sai do cursor', () => {
    expect(isCursorDisabled(el(true, null))).toBe(true);
  });
  it('aria-disabled fica no cursor (a ordem da linha não muda) e a tela recusa no clique', () => {
    expect(isCursorDisabled(el(false, 'true'))).toBe(false);
    expect(isCursorDisabled(el(false, null))).toBe(false);
  });
});

describe('nextCursorIndex', () => {
  it('move na horizontal sem atravessar a borda', () => {
    expect(nextCursorIndex(0, 'right', 10, 2)).toBe(1);
    expect(nextCursorIndex(1, 'right', 10, 2)).toBe(1);
    expect(nextCursorIndex(1, 'left', 10, 2)).toBe(0);
    expect(nextCursorIndex(0, 'left', 10, 2)).toBe(0);
  });
  it('move na vertical', () => {
    expect(nextCursorIndex(0, 'down', 10, 2)).toBe(2);
    expect(nextCursorIndex(8, 'down', 10, 2)).toBe(8);
    expect(nextCursorIndex(9, 'down', 11, 2)).toBe(10);
    expect(nextCursorIndex(3, 'down', 5, 2)).toBe(4);
    expect(nextCursorIndex(0, 'up', 10, 2)).toBe(0);
    expect(nextCursorIndex(2, 'up', 10, 2)).toBe(0);
  });
  it('não passa do último item na horizontal', () => {
    expect(nextCursorIndex(4, 'right', 5, 2)).toBe(4);
  });
  it('MENU deitado (7 tiles em 4 colunas, AJUDA largo no fim): baixo do STORE vai ao AJUDA, cima do AJUDA ao BOX', () => {
    expect(nextCursorIndex(3, 'down', 7, 4)).toBe(6);
    expect(nextCursorIndex(6, 'up', 7, 4)).toBe(2);
    expect(nextCursorIndex(5, 'right', 7, 4)).toBe(6);
  });
  it('lista vazia devolve -1', () => {
    expect(nextCursorIndex(0, 'left', 0, 2)).toBe(-1);
  });
});

describe('effectiveColumns (data-cursor-cols coerente com a grade desenhada)', () => {
  it('usa o número declarado quando a grade tem essas colunas', () => {
    expect(effectiveColumns('2', '140px 140px')).toBe(2);
  });
  it('arranjo minúsculo com uma coluna só: o cursor anda em 1 coluna', () => {
    expect(effectiveColumns('2', '240px')).toBe(1);
  });
  it('a grade desenhada manda: 4 colunas no celular deitado mesmo com data-cursor-cols=2', () => {
    expect(effectiveColumns('2', '100px 100px 100px 100px')).toBe(4);
  });
  it('nomes de linha ([a]) não contam como colunas', () => {
    expect(effectiveColumns('2', '[full-start] 120px [mid] 120px [full-end]')).toBe(2);
    expect(effectiveColumns('2', '[a b] 240px [c]')).toBe(1);
  });
  it('sem grade (none, vazio, null) ou declaração inválida: vale o declarado ou 1', () => {
    expect(effectiveColumns('2', 'none')).toBe(2);
    expect(effectiveColumns('2', null)).toBe(2);
    expect(effectiveColumns(undefined, '100px 100px')).toBe(2);
    expect(effectiveColumns('x', '')).toBe(1);
  });
});

describe('readingStep / visualRows (r4b: o PERFIL do pc, grade de 12 trilhas com itens de larguras diferentes)', () => {
  // TÍTULO IDADE ALTURA | APARÊNCIA | DESCRIÇÃO | COR BANNER FOTO
  const tops = [100, 100.4, 99.8, 170, 240, 310, 310, 310];

  it('agrupa os itens em fileiras visuais pelo alto (com folga de 4px)', () => {
    expect(visualRows(tops)).toEqual([0, 0, 0, 1, 2, 3, 3, 3]);
  });

  it('▲▼ andam um item na ordem de leitura: toda linha é alcançada só com ▲▼', () => {
    const rows = visualRows(tops);
    const seen = [0];
    let at = 0;
    for (let i = 0; i < 10; i += 1) {
      at = readingStep(at, 'down', rows);
      seen.push(at);
    }
    expect([...new Set(seen)]).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
    expect(readingStep(7, 'down', rows)).toBe(7); // o último: a casca passa à lista seguinte (o pé)
    expect(readingStep(3, 'up', rows)).toBe(2);
    expect(readingStep(0, 'up', rows)).toBe(0);
  });

  it('◀▶ só dentro da mesma fileira visual', () => {
    const rows = visualRows(tops);
    expect(readingStep(0, 'right', rows)).toBe(1);
    expect(readingStep(2, 'right', rows)).toBe(2);
    expect(readingStep(3, 'left', rows)).toBe(3);
    expect(readingStep(6, 'left', rows)).toBe(5);
  });
});
