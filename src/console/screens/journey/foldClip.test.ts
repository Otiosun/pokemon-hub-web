import { describe, expect, it } from 'vitest';
import { foldCuts, foldLine } from './foldClip';

describe('foldClip (r3 arte 3): nada de cartão cortado na dobra', () => {
  it('a dobra é o topo do pé preso; sem pé preso, o fim da tela', () => {
    expect(foldLine({ screenBottom: 600, stickyFootTop: 520 })).toBe(520);
    expect(foldLine({ screenBottom: 600, stickyFootTop: null })).toBe(600);
  });

  it('só o item que atravessa a dobra é cortado (acima ou abaixo dela inteiro não)', () => {
    const items = [
      { top: 100, bottom: 200 }, // inteiro acima
      { top: 480, bottom: 560 }, // atravessa
      { top: 520, bottom: 600 }, // começa na dobra: escondido pelo pé, não é lasca
      { top: 600, bottom: 700 }, // abaixo
      { top: 440, bottom: 520.4 }, // encosta (meio pixel de folga)
    ];
    expect(foldCuts(items, 520)).toEqual([false, true, false, false, false]);
  });

  it('a borda de cima também: o item que sobe para fora da tela pela metade sai da vista', () => {
    const items = [
      { top: 90, bottom: 140 }, // atravessa o topo (100)
      { top: 100, bottom: 200 }, // começa no topo
      { top: 20, bottom: 99 }, // inteiro acima (fora da tela)
    ];
    expect(foldCuts(items, 600, 100)).toEqual([true, false, false]);
  });

  it('a lasca de poucos pixels também conta', () => {
    expect(foldCuts([{ top: 590, bottom: 640 }], 600)).toEqual([true]);
  });
});
