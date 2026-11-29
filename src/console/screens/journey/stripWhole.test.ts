import { describe, expect, it } from 'vitest';
import { stripSnap } from './stripWhole';

// tela de 469px que começa em 130 (fim útil 599); faixa de 38px; o cursor acabou de rolar
const view = { viewTop: 130, viewBottom: 599 };

describe('stripSnap (r4 D2): a faixa nunca fica fatiada sob a barra depois de uma rolagem do cursor', () => {
  it('faixa inteira à vista ou toda fora: não mexe', () => {
    expect(
      stripSnap({
        ...view,
        scrollTop: 0,
        strip: { top: 140, bottom: 178 },
        item: { top: 190, bottom: 238 },
        dir: -1,
      }),
    ).toBe(0);
    expect(
      stripSnap({
        ...view,
        scrollTop: 300,
        strip: { top: -200, bottom: -162 },
        item: { top: 140, bottom: 200 },
        dir: 1,
      }),
    ).toBe(300);
    // encostada na borda (meio px de folga)
    expect(
      stripSnap({
        ...view,
        scrollTop: 48,
        strip: { top: 91.6, bottom: 130.2 },
        item: { top: 150, bottom: 200 },
        dir: 1,
      }),
    ).toBe(48);
  });

  it('subindo (cel-03): mostra a faixa inteira, com a folga de cima, quando o item continua inteiro', () => {
    // resumo a 146..194, faixa a 96..134 (4px à vista): volta 44 → faixa a 140 (10px de papel em cima)
    expect(
      stripSnap({
        ...view,
        scrollTop: 44,
        strip: { top: 96, bottom: 134 },
        item: { top: 146, bottom: 194 },
        dir: -1,
      }),
    ).toBe(0);
    // longe do topo: a faixa fica 8px abaixo da borda
    expect(
      stripSnap({
        ...view,
        scrollTop: 200,
        strip: { top: 100, bottom: 138 },
        item: { top: 150, bottom: 200 },
        dir: -1,
      }),
    ).toBe(162);
  });

  it('descendo: tira a faixa toda, quando o item continua inteiro abaixo da borda (com 8px)', () => {
    // o item logo abaixo da faixa: tirá-la o poria sob a barra; mostra a faixa inteira
    expect(
      stripSnap({
        ...view,
        scrollTop: 30,
        strip: { top: 110, bottom: 148 },
        item: { top: 140, bottom: 180 },
        dir: 1,
      }),
    ).toBe(0);
    expect(
      stripSnap({
        ...view,
        scrollTop: 30,
        strip: { top: 110, bottom: 148 },
        item: { top: 170, bottom: 220 },
        dir: 1,
      }),
    ).toBe(48);
  });

  it('cai na outra opção quando a preferida cortaria o item; sem nenhuma, não mexe', () => {
    // subindo, mas mostrar a faixa empurraria o item para baixo do pé: tira a faixa
    expect(
      stripSnap({
        ...view,
        scrollTop: 100,
        strip: { top: 110, bottom: 148 },
        item: { top: 170, bottom: 590 },
        dir: -1,
        bottomLimit: 599,
      }),
    ).toBe(118);
    // item enorme: nenhuma opção o deixa inteiro
    expect(
      stripSnap({
        ...view,
        scrollTop: 100,
        strip: { top: 110, bottom: 148 },
        item: { top: 140, bottom: 598 },
        dir: -1,
      }),
    ).toBe(100);
  });

  it('o pé preso (PERFIL) é o limite de baixo', () => {
    expect(
      stripSnap({
        ...view,
        scrollTop: 44,
        strip: { top: 96, bottom: 134 },
        item: { top: 440, bottom: 500 },
        dir: -1,
        bottomLimit: 513,
      }),
    ).toBe(48);
  });
});
