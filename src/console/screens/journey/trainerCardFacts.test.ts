import { describe, expect, it } from 'vitest';
import { trainerCardFacts } from './trainerCardFacts';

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
