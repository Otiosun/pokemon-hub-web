import { describe, expect, it } from 'vitest';
import { readingTitle } from '../../textCase';
import { SYSTEMS_GUIDES } from './systemsContent';
import {
  guideBarTitle,
  guideByRoute,
  guideHeading,
  guideSections,
  pageCard,
  pageCounter,
  pageIcon,
  pageNeighbors,
  pageStatus,
  xpRows,
} from './systemsView';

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
    expect(pageCard(regra)).toMatchObject({
      title: 'Treinar é uma cena',
      lcd: { title: 'Treinar é uma cena', text: 'Regra base' },
    });
    // a sigla fica: nada de "Xp" no LCD
    const xp = progression.pages.find((page) => page.id === 'xp');
    if (!xp) throw new Error('xp');
    expect(pageCard(xp).lcd).toEqual({ title: 'Progressão de XP', text: 'XP' });
  });

  it('xpRows: Nv. 1 → Nv. 2 · 100 XP', () => {
    const rows = xpRows(progression.pages.at(-1)?.xp ?? []);
    expect(rows).toHaveLength(9);
    expect(rows[0]).toEqual({ label: 'Nv. 1 → Nv. 2', value: '100 XP' });
    expect(rows.at(-1)).toEqual({ label: 'Nv. 9 → Nv. 10', value: '500 XP' });
  });

  it('pageStatus: o leitor de tela ouve só a página (o título já foi lido no foco)', () => {
    expect(pageStatus(2, 12)).toBe('Página 3 de 12');
  });

  it('guideBarTitle: na tela estreita, só a página (o nome não cabe ao lado do relógio)', () => {
    // 320px: a barra tem ~11 letras de 12px ao lado do relógio (a tela larga: o teste do portão r2, abaixo)
    expect(guideBarTitle(training, '10/10', false)).toBe('PÁG. 10/10');
    expect(guideBarTitle(training, '10/10', false).length).toBeLessThanOrEqual(11);
  });

  it('guideSections: a abertura (e a abertura premium) viram cabeçalho de seção, o resto a grade', () => {
    const sections = guideSections(professions);
    expect(sections.map((section) => section.lead.id)).toEqual(['abertura', 'premium']);
    expect(sections[0]?.pages.map((page) => page.id)).toHaveLength(7);
    expect(sections[1]?.pages.map((page) => page.id)).toEqual([
      'fotografo',
      'campeao',
      'colecionador-tcg',
    ]);
    expect(guideSections(progression)).toHaveLength(1);
    expect(guideSections(progression)[0]?.pages).toHaveLength(7);
    expect(guideSections(training)[0]?.pages).toHaveLength(9);
    // nenhuma página some
    for (const guide of SYSTEMS_GUIDES) {
      const count = guideSections(guide).reduce((total, s) => total + 1 + s.pages.length, 0);
      expect(count, guide.key).toBe(guide.pages.length);
    }
  });

  it('pageIcon: cada página sem arte tem o seu ícone de pixel (nada de folha genérica repetida)', () => {
    const icons = training.pages.filter((page) => !page.art).map((page) => pageIcon(page));
    expect(icons).toEqual(['movimentos', 'tecnica', 'vinculo', 'especial']);
    const tabela = progression.pages.find((page) => page.id === 'tabela');
    if (!tabela) throw new Error('tabela');
    expect(pageIcon(tabela)).toBe('tabela');
    expect(pageIcon({ ...tabela, id: 'outra' })).toBe('doc');
  });
});

describe('portão r2 da etapa 6 (B5, M2): um contador por tela e o h1 completo', () => {
  it('guideBarTitle: na tela larga a barra fica só com o nome (o contador é da barra de virar)', () => {
    expect(guideBarTitle(professions, '3/12', true)).toBe('PROFISSÕES');
    expect(guideBarTitle(training, '10/10', true)).toBe('TREINAMENTOS');
    // na estreita a barra de virar fica longe, abaixo da dobra: a barra de título leva a página
    expect(guideBarTitle(training, '10/10', false)).toBe('PÁG. 10/10');
  });

  it('guideHeading (C47): o h1 escondido diz o guia e a página pelo nome; o número fica só com o status', () => {
    const third = professions.pages[2];
    const seventh = progression.pages[6];
    if (!third || !seventh) throw new Error('páginas');
    expect(guideHeading(professions, third)).toBe(`Profissões: ${readingTitle(third.title)}`);
    expect(guideHeading(progression, seventh)).toBe(`Progressão: ${readingTitle(seventh.title)}`);
    expect(guideHeading(professions, third)).not.toMatch(/página|\d+ de \d+/i);
  });

  it('pageCard com a posição: sem fato, a 2ª linha do LCD é "Página N de M" (não a placa repetida)', () => {
    const xp = progression.pages.find((page) => page.id === 'xp');
    if (!xp) throw new Error('xp');
    expect(pageCard(xp, { index: 6, total: 8 }).lcd).toEqual({
      title: 'Progressão de XP',
      text: 'Página 7 de 8',
    });
    // com fato, o fato continua
    const fotografo = professions.pages.find((page) => page.id === 'fotografo');
    if (!fotografo) throw new Error('fotógrafo');
    expect(pageCard(fotografo, { index: 8, total: 12 }).lcd.text).toBe('Preço · R$ 35,00');
  });
});
