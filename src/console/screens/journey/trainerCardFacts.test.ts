import { describe, expect, it } from 'vitest';
import {
  factsCompactWorth,
  factsPlacement,
  keepFactsPlacement,
  tabFromOutside,
  trainerCardFacts,
} from './trainerCardFacts';

const badge = (key: string, earned: boolean) => ({ key, name: key, earned });

describe('trainerCardFacts (G5: o cartão legível no celular em pé)', () => {
  it('nome, ID, região, local e insígnias x/8', () => {
    expect(
      trainerCardFacts({
        trainerName: 'Aster Vale',
        trainerId: 'KNT-073-0386',
        originRegion: 'Kanto',
        currentLocation: 'Indigo Plateau',
        badges: [badge('boulder', true), badge('cascade', false)],
      }),
    ).toEqual([
      { term: 'Nome', value: 'Aster Vale' },
      { term: 'ID', value: 'KNT-073-0386' },
      { term: 'Região', value: 'Kanto' },
      { term: 'Local', value: 'Indigo Plateau' },
      { term: 'Insígnias', value: '1/2' },
    ]);
  });

  it('o que falta não quebra; sem insígnias, sem a linha', () => {
    expect(
      trainerCardFacts({
        trainerName: 'X',
        trainerId: null,
        originRegion: null,
        currentLocation: null,
        badges: [],
      }),
    ).toEqual([
      { term: 'Nome', value: 'X' },
      { term: 'ID', value: '—' },
      { term: 'Região', value: 'Não disponível' },
      { term: 'Local', value: 'Não disponível' },
    ]);
  });
});

describe('factsPlacement (r3: empurrar a ficha pela medida, não por limites fixos de altura)', () => {
  it('a ficha que cabe inteira na primeira tela fica onde está', () => {
    expect(factsPlacement({ clientHeight: 800, tagTop: 600, factsEnd: 790 })).toEqual({
      push: 0,
      hint: false,
    });
  });

  it('a que não cabe começa na tela seguinte: a etiqueta 4px abaixo da dobra', () => {
    expect(factsPlacement({ clientHeight: 600, tagTop: 450, factsEnd: 640 })).toEqual({
      push: 154,
      hint: true,
    });
  });

  it('o aviso ▼ ficha só aparece com papel vazio bastante acima da dobra (≥ 44px)', () => {
    // a etiqueta nasceria 30px acima da dobra: o vão de papel vazio é pequeno, sem aviso
    expect(factsPlacement({ clientHeight: 600, tagTop: 570, factsEnd: 760 })).toEqual({
      push: 34,
      hint: false,
    });
  });

  it('encostar na dobra (sombra a menos de 4px dela) também empurra', () => {
    expect(factsPlacement({ clientHeight: 600, tagTop: 400, factsEnd: 598 }).push).toBe(204);
  });
});

describe('r4 D5: compactar em vez de empurrar; não pular a rolagem de quem já rolou', () => {
  it('falta pouco (≤ 40px) para a ficha caber: vale tentar a ficha compacta', () => {
    expect(factsCompactWorth({ clientHeight: 600, factsEnd: 596 })).toBe(false);
    expect(factsCompactWorth({ clientHeight: 600, factsEnd: 597 })).toBe(true);
    expect(factsCompactWorth({ clientHeight: 600, factsEnd: 636 })).toBe(true);
    expect(factsCompactWorth({ clientHeight: 600, factsEnd: 637 })).toBe(false);
  });

  it('com a moldura rolada, um empurrão novo não é aplicado (salto); no alto, ou sem mudança, aplica', () => {
    const was = { push: '54px', next: true, hint: true, compact: false };
    const now = { push: '60px', next: true, hint: true, compact: false };
    expect(keepFactsPlacement({ scrollTop: 0, was, now })).toBe(false);
    expect(keepFactsPlacement({ scrollTop: 120, was, now })).toBe(true);
    expect(keepFactsPlacement({ scrollTop: 120, was, now: { ...was } })).toBe(false);
  });
});

describe('r4 D10: Tab a partir da ficha segue a ordem do documento', () => {
  it('fora da lista do Tab (a ficha), Tab vai ao primeiro item depois dela e Shift+Tab ao de antes', () => {
    // itens: fechar, BAIXAR, FECHAR (antes da ficha) → nenhum depois: Tab dá a volta ao primeiro
    expect(tabFromOutside({ count: 3, before: 3, shift: false })).toBe(0);
    expect(tabFromOutside({ count: 3, before: 3, shift: true })).toBe(2);
    // a ficha entre o fechar e as ações
    expect(tabFromOutside({ count: 3, before: 1, shift: false })).toBe(1);
    expect(tabFromOutside({ count: 3, before: 1, shift: true })).toBe(0);
    // antes de todos
    expect(tabFromOutside({ count: 3, before: 0, shift: true })).toBe(2);
    expect(tabFromOutside({ count: 0, before: 0, shift: false })).toBeNull();
  });
});
