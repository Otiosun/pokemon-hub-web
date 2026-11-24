import { describe, expect, it } from 'vitest';
import { factsPlacement, trainerCardFacts } from './trainerCardFacts';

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
