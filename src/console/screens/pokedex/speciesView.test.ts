import { describe, expect, it } from 'vitest';
import {
  acceptStageKey,
  evolutionNodeView,
  evolutionTreeView,
  isSpeciesRoute,
  neighbourDex,
  shouldWarm3d,
  speciesHints,
  speciesLcd,
  spriteScale,
  stageKeyAction,
} from './speciesView';

describe('vizinhos da ficha (sem volta ao começo, como o Hub de hoje)', () => {
  it('para nas pontas', () => {
    expect(neighbourDex(1, -1)).toBeNull();
    expect(neighbourDex(386, 1)).toBeNull();
  });
  it('anda um número', () => {
    expect(neighbourDex(25, 1)).toBe(26);
    expect(neighbourDex(25, -1)).toBe(24);
    expect(neighbourDex(1, 1)).toBe(2);
    expect(neighbourDex(386, -1)).toBe(385);
  });
});

describe('teclas do palco', () => {
  it('◀ anterior, ▶ próximo, ▲ alterna 2D/3D, ▼ desce o cursor para os dados', () => {
    expect(stageKeyAction('ArrowLeft')).toBe('prev');
    expect(stageKeyAction('ArrowRight')).toBe('next');
    expect(stageKeyAction('ArrowUp')).toBe('toggle-view');
    expect(stageKeyAction('ArrowDown')).toBe('move');
  });
});

describe('rota da ficha', () => {
  it('só casa com /pokedex/<número>', () => {
    expect(isSpeciesRoute('/pokedex/150')).toBe(true);
    expect(isSpeciesRoute('/pokedex/001?showcase=advanced')).toBe(true);
    expect(isSpeciesRoute('/pokedex/')).toBe(false);
    expect(isSpeciesRoute('/pokedex')).toBe(false);
    expect(isSpeciesRoute('/pokedex/abc')).toBe(false);
    expect(isSpeciesRoute(null)).toBe(false);
  });
});

describe('LCD da ficha', () => {
  it('desconhecido nunca mostra nome nem tipos', () => {
    const lcd = speciesLcd({ dex: 150, name: 'Mewtwo', discovery: 'unknown', types: ['Psíquico'] });
    expect(JSON.stringify(lcd)).not.toMatch(/Mewtwo|Psíquico/i);
    expect(lcd).toEqual({ title: 'Nº 150 ???', text: 'Registro não identificado.' });
  });
  it('avistado e capturado mostram nome, tipos e o estado', () => {
    expect(
      speciesLcd({ dex: 1, name: 'Bulbasaur', discovery: 'caught', types: ['Planta', 'Veneno'] }),
    ).toEqual({
      title: 'Nº 001 BULBASAUR',
      text: 'Planta · Veneno · capturado.',
    });
    expect(speciesLcd({ dex: 25, name: 'Pikachu', discovery: 'seen', types: [] })).toEqual({
      title: 'Nº 025 PIKACHU',
      text: 'Avistado.',
    });
  });
});

describe('LCD da ficha sem nome carregado (C1)', () => {
  it('o nome reserva "Nº NNN" não repete o número', () => {
    expect(speciesLcd({ dex: 150, name: 'Nº 150', discovery: 'seen', types: [] }).title).toBe('Nº 150');
    expect(speciesLcd({ dex: 150, name: '', discovery: 'seen', types: [] }).title).toBe('Nº 150');
  });
});

describe('segurar as setas no palco (I1)', () => {
  it('▲ segurado não alterna de novo', () => {
    expect(acceptStageKey({ action: 'toggle-view', repeat: false, now: 0, lastAt: null })).toBe(true);
    expect(acceptStageKey({ action: 'toggle-view', repeat: true, now: 900, lastAt: 0 })).toBe(false);
  });
  it('◀ ▶ segurados andam no máximo a cada 250ms', () => {
    expect(acceptStageKey({ action: 'next', repeat: false, now: 10, lastAt: 0 })).toBe(true);
    expect(acceptStageKey({ action: 'next', repeat: true, now: 100, lastAt: 0 })).toBe(false);
    expect(acceptStageKey({ action: 'prev', repeat: true, now: 250, lastAt: 0 })).toBe(true);
    expect(acceptStageKey({ action: 'prev', repeat: true, now: 250, lastAt: null })).toBe(true);
  });
  it('▼ é sempre do cursor', () => {
    expect(acceptStageKey({ action: 'move', repeat: true, now: 1, lastAt: 0 })).toBe(true);
  });
});

describe('dicas da ficha por modo e estado (I4, I9, R8)', () => {
  const keys = (list: ReturnType<typeof speciesHints>) => list.map(([key, action]) => `${key} ${action}`);
  it('2D: girar com A e ▼ leva aos dados; o celular vê ✚', () => {
    const hints = speciesHints({ authenticated: true, discovered: true, view: '2d' });
    expect(keys(hints)).toEqual([
      '✚ espécie·2D/3D·dados',
      '◀ ▶ espécie',
      '▲ 2D/3D',
      '▼ dados',
      'A girar',
      'B voltar',
    ]);
    expect(hints[0]?.[2]).toBe('touch');
  });
  it('3D (pronto, carregando ou com erro) não promete girar com A', () => {
    for (const view of ['3d-ready', '3d-busy'] as const) {
      const text = keys(speciesHints({ authenticated: true, discovered: true, view })).join('|');
      expect(text).not.toContain('girar');
      expect(text).toContain('▲ 2D/3D');
    }
  });
  it('desconhecido e telas de estado', () => {
    expect(keys(speciesHints({ authenticated: true, discovered: false, view: '2d' }))).toEqual([
      '✚ espécie',
      '◀ ▶ espécie',
      'B voltar',
    ]);
    expect(keys(speciesHints({ authenticated: false, discovered: false, view: '2d' }))).toEqual(['B voltar']);
  });
});

describe('3D só aquece com intenção (A4)', () => {
  it('sem intenção, não', () => {
    expect(shouldWarm3d({ intent: false, saveData: false, effectiveType: '4g' })).toBe(false);
  });
  it('com intenção, sim, menos com economia de dados ou rede lenta', () => {
    expect(shouldWarm3d({ intent: true, saveData: false, effectiveType: '4g' })).toBe(true);
    expect(shouldWarm3d({ intent: true, saveData: false, effectiveType: null })).toBe(true);
    expect(shouldWarm3d({ intent: true, saveData: true, effectiveType: '4g' })).toBe(false);
    for (const slow of ['slow-2g', '2g', '3g']) {
      expect(shouldWarm3d({ intent: true, saveData: false, effectiveType: slow })).toBe(false);
    }
  });
});

describe('escala inteira do sprite do palco (R1)', () => {
  it('maior inteiro que cabe, com teto', () => {
    expect(spriteScale({ width: 96, height: 96, boxWidth: 320, boxHeight: 300, max: 3 })).toBe(3);
    expect(spriteScale({ width: 96, height: 96, boxWidth: 200, boxHeight: 300, max: 3 })).toBe(2);
    expect(spriteScale({ width: 40, height: 40, boxWidth: 400, boxHeight: 400, max: 3 })).toBe(3);
    expect(spriteScale({ width: 60, height: 90, boxWidth: 400, boxHeight: 200, max: 4 })).toBe(2);
  });
  it('se nem 1× cabe, encolhe só o necessário; sem medida, 1', () => {
    expect(spriteScale({ width: 96, height: 96, boxWidth: 48, boxHeight: 96, max: 3 })).toBe(0.5);
    expect(spriteScale({ width: 0, height: 0, boxWidth: 100, boxHeight: 100, max: 3 })).toBe(1);
  });
});

describe('linha evolutiva esconde o que o jogador não descobriu (EV)', () => {
  const tree = {
    species: { dex: 1, name: 'Bulbasaur', slug: 'bulbasaur' },
    conditions: [],
    children: [
      {
        species: { dex: 2, name: 'Ivysaur', slug: 'ivysaur' },
        conditions: ['Nível 16'],
        children: [
          { species: { dex: 3, name: 'Venusaur', slug: 'venusaur' }, conditions: ['Nível 32'], children: [] },
        ],
      },
    ],
  };
  const known = (dex: number) => dex === 1;

  it('descoberto: nome, sprite e rótulo de verdade', () => {
    expect(evolutionNodeView({ dex: 1, name: 'Bulbasaur' }, known)).toEqual({
      known: true,
      name: 'Bulbasaur',
      showSprite: true,
      lcdTitle: 'Nº 001 BULBASAUR',
      ariaLabel: 'Abrir Bulbasaur, número 1',
      href: '/pokedex/001',
    });
  });

  it('não descoberto: "?" sem imagem, "???", sem nome em lugar nenhum; o link continua', () => {
    expect(evolutionNodeView({ dex: 2, name: 'Ivysaur' }, known)).toEqual({
      known: false,
      name: '???',
      showSprite: false,
      lcdTitle: 'Nº 002 ???',
      ariaLabel: 'Abrir registro desconhecido número 2',
      href: '/pokedex/002',
    });
  });

  it('cadeia parcialmente descoberta: as condições ficam, os nomes escondidos não vazam', () => {
    const view = evolutionTreeView(tree, known);
    const text = JSON.stringify(view);
    expect(text).not.toMatch(/Ivysaur|Venusaur|ivysaur|venusaur/);
    expect(text).toContain('Bulbasaur');
    expect(view.children[0]?.conditions).toEqual(['Nível 16']);
    expect(view.children[0]?.children[0]?.conditions).toEqual(['Nível 32']);
    expect(view.children[0]?.node.showSprite).toBe(false);
  });
});
