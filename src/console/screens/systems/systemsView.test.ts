import { describe, expect, it } from 'vitest';
import { SYSTEMS_GUIDES } from './systemsContent';
import { guideByRoute, pageCard, pageCounter, pageNeighbors, xpRows } from './systemsView';

const [professions, progression, training] = SYSTEMS_GUIDES;
if (!professions || !progression || !training) throw new Error('guias');

describe('regras das telas dos Sistemas', () => {
  it('guideByRoute aceita barra final; o índice e rota estranha dão null', () => {
    expect(guideByRoute('/sistemas/progressao/')).toBe(progression);
    expect(guideByRoute('/sistemas/progressao')).toBe(progression);
    expect(guideByRoute('/sistemas/profissoes')).toBe(professions);
    expect(guideByRoute('/sistemas/treinamentos')).toBe(training);
    expect(guideByRoute('/sistemas')).toBeNull();
    expect(guideByRoute('/sistemas/')).toBeNull();
    expect(guideByRoute('/loja')).toBeNull();
  });

  it('pageNeighbors não dá a volta nas pontas', () => {
    const first = pageNeighbors(professions, 'abertura');
    expect(first).toEqual({ prev: null, next: 'criador', index: 0, total: 12 });
    const last = pageNeighbors(professions, 'colecionador-tcg');
    expect(last).toEqual({ prev: 'campeao', next: null, index: 11, total: 12 });
    expect(pageNeighbors(progression, 'tabela').next).toBeNull();
    expect(pageNeighbors(training, 'especial')).toMatchObject({ next: null, index: 9, total: 10 });
  });

  it('pageCounter começa em 1 e não tem zero à esquerda', () => {
    expect(pageCounter(0, 12)).toBe('1/12');
    expect(pageCounter(7, 8)).toBe('8/8');
  });

  it('pageCard: placa, título e LCD com o 1º fato', () => {
    const fotografo = professions.pages.find((page) => page.id === 'fotografo');
    if (!fotografo) throw new Error('fotógrafo');
    expect(pageCard(fotografo)).toEqual({
      id: 'fotografo',
      plate: 'PREMIUM',
      title: 'Fotógrafo',
      lcd: { title: 'Fotógrafo', text: 'Preço · R$ 35,00' },
    });
    const regra = training.pages[1];
    if (!regra) throw new Error('regra');
    expect(pageCard(regra).lcd).toEqual({ title: 'TREINAR É UMA CENA', text: 'Regra base' });
  });

  it('xpRows: Nv. 1 → Nv. 2 · 100 XP', () => {
    const rows = xpRows(progression.pages.at(-1)?.xp ?? []);
    expect(rows).toHaveLength(9);
    expect(rows[0]).toEqual({ label: 'Nv. 1 → Nv. 2', value: '100 XP' });
    expect(rows.at(-1)).toEqual({ label: 'Nv. 9 → Nv. 10', value: '500 XP' });
  });
});
