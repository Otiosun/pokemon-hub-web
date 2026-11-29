import { describe, expect, it } from 'vitest';
import {
  anchoredScrollTop,
  frameAnchor,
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

describe('r5 E1: a ficha logo depois das ações, sem empurrão; o que entra acima da vista não a faz saltar', () => {
  const items = [
    { top: 0, bottom: 56 }, // legenda + ×
    { top: 68, bottom: 330 }, // o cartão
    { top: 342, bottom: 390 }, // as ações
    { top: 402, bottom: 560 }, // a ficha
  ];

  it('a âncora é o primeiro item que ainda aparece no alto da vista', () => {
    expect(frameAnchor(items, 0)).toBe(0);
    expect(frameAnchor(items, 56)).toBe(1);
    expect(frameAnchor(items, 380)).toBe(2);
    expect(frameAnchor(items, 400)).toBe(3);
    expect(frameAnchor(items, 600)).toBe(-1);
  });

  it('a âncora desceu (as ações entraram acima dela): a rolagem soma o que entrou', () => {
    expect(anchoredScrollTop({ scrollTop: 300, was: 342, now: 402 })).toBe(360);
    expect(anchoredScrollTop({ scrollTop: 300, was: 402, now: 342 })).toBe(240);
  });

  it('no alto, ou com a âncora parada, a rolagem não muda', () => {
    expect(anchoredScrollTop({ scrollTop: 0, was: 342, now: 402 })).toBe(0);
    expect(anchoredScrollTop({ scrollTop: 120, was: 68, now: 68 })).toBe(120);
    expect(anchoredScrollTop({ scrollTop: 20, was: 342, now: 200 })).toBe(0);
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
