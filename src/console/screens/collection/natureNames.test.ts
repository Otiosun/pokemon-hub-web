import { describe, expect, it } from 'vitest';
import { NATURE_COUNT, natureLabel } from './natureNames';

describe('natureza em português (só na exibição, D8)', () => {
  it('as 25 naturezas do jogo', () => {
    expect(NATURE_COUNT).toBe(25);
  });

  it('traduz o nome em inglês do motor, sem diferenciar maiúsculas', () => {
    expect(natureLabel('Adamant')).toBe('Firme');
    expect(natureLabel('Timid')).toBe('Tímida');
    expect(natureLabel('calm')).toBe('Calma');
  });

  it('nome desconhecido aparece como veio', () => {
    expect(natureLabel('Misteriosa')).toBe('Misteriosa');
  });
});
