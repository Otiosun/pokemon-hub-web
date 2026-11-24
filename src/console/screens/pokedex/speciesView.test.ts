import { describe, expect, it } from 'vitest';
import {
  acceptStageKey,
  evolutionNodeView,
  foldHeight,
  joinAnnouncements,
  pageTurnDecision,
  seatHeight,
  evolutionTreeView,
  isSpeciesRoute,
  neighbourDex,
  shouldWarm3d,
  speciesHints,
  speciesLcd,
  conditionLines,
  speciesAnnouncement,
  spriteFit,
  spriteScale,
  stageDragHint,
  stageKeyAction,
  visibleBounds,
} from './speciesView';
import { touchVisibleHints } from '../../consoleHints';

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
      'B voltar',
      '◀ ▶ espécie',
      '▲ 2D/3D',
      '▼ dados',
      'A girar',
      'B voltar',
    ]);
    expect(hints[0]?.[2]).toBe('touch');
    expect(hints[1]?.[2]).toBe('touch');
    expect(hints[6]?.[2]).toBe('desk');
  });
  it('3D (pronto, carregando ou com erro) não promete girar com A', () => {
    for (const view of ['3d-ready', '3d-busy'] as const) {
      const text = keys(speciesHints({ authenticated: true, discovered: true, view })).join('|');
      expect(text).not.toContain('girar');
      expect(text).toContain('▲ 2D/3D');
    }
  });
  it('r3: no Nº 001 só ▶ espécie (a seta ◀ tracejada não aparece na barra); no último, só ◀', () => {
    const first = keys(
      speciesHints({ authenticated: true, discovered: true, view: '2d', neighbours: { prev: false, next: true } }),
    );
    expect(first).toContain('▶ espécie');
    expect(first).not.toContain('◀ ▶ espécie');
    const last = keys(
      speciesHints({ authenticated: true, discovered: false, view: '2d', neighbours: { prev: true, next: false } }),
    );
    expect(last).toContain('◀ espécie');
    // com os dois vizinhos, o texto aprovado da etapa 3 não muda
    expect(
      speciesHints({ authenticated: true, discovered: true, view: '2d', neighbours: { prev: true, next: true } }),
    ).toEqual(speciesHints({ authenticated: true, discovered: true, view: '2d' }));
  });
  it('desconhecido e telas de estado', () => {
    expect(keys(speciesHints({ authenticated: true, discovered: false, view: '2d' }))).toEqual([
      '✚ espécie',
      'B voltar',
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

describe('B sempre nas dicas do celular (M5)', () => {
  it('em todo estado da ficha, o B é uma das duas dicas que o celular mostra', () => {
    for (const view of ['2d', '3d-ready', '3d-busy'] as const) {
      for (const discovered of [true, false]) {
        const visible = touchVisibleHints(speciesHints({ authenticated: true, discovered, view }));
        expect(visible.map(([key]) => key)).toContain('B');
      }
    }
  });
});

describe('recorte visível do sprite (P1, P5)', () => {
  const sprite = (w: number, h: number, box: { x: number; y: number; w: number; h: number }) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = box.y; y < box.y + box.h; y++)
      for (let x = box.x; x < box.x + box.w; x++) data[(y * w + x) * 4 + 3] = 255;
    return data;
  };
  it('acha a caixa dos pixels não transparentes', () => {
    expect(visibleBounds(sprite(96, 96, { x: 20, y: 30, w: 50, h: 40 }), 96, 96)).toEqual({
      left: 20,
      top: 30,
      width: 50,
      height: 40,
    });
  });
  it('imagem toda transparente: sem recorte', () => {
    expect(visibleBounds(new Uint8ClampedArray(4 * 4 * 4), 4, 4)).toBeNull();
  });
  it('a escala usa o recorte (não a sobra) e o pé do recorte vai para a âncora', () => {
    const fit = spriteFit({
      width: 96,
      height: 96,
      bounds: { left: 20, top: 30, width: 50, height: 40 },
      boxWidth: 300,
      boxHeight: 200,
      max: 3,
    });
    // 96px inteiros só caberiam 2× na altura (192); o recorte de 40px cabe 3× (o máximo)
    expect(fit.scale).toBe(3);
    // 26px de folga embaixo × 3; centro do recorte 45 vs 48 do quadro → 3px × 3 para a direita
    expect(fit.offsetY).toBe(78);
    expect(fit.offsetX).toBe(9);
  });
  it('sem recorte (imagem de outro domínio sem CORS) usa o quadro inteiro', () => {
    const fit = spriteFit({ width: 96, height: 96, bounds: null, boxWidth: 300, boxHeight: 200, max: 3 });
    expect(fit).toEqual({ scale: 2, offsetX: 0, offsetY: 0 });
  });
});

describe('condição da evolução em duas linhas (P4)', () => {
  it('primeira palavra em cima, o resto embaixo', () => {
    expect(conditionLines('Nível 16')).toEqual(['Nível', '16']);
    expect(conditionLines('Usar Pedra do Fogo')).toEqual(['Usar', 'Pedra do Fogo']);
    expect(conditionLines('Troca')).toEqual(['Troca']);
  });
});

describe('aviso ao virar a página (X2)', () => {
  it('número e nome; desconhecido não revela', () => {
    expect(speciesAnnouncement({ dex: 2, name: 'Ivysaur', discovered: true })).toBe('Nº 002 Ivysaur');
    expect(speciesAnnouncement({ dex: 2, name: 'Ivysaur', discovered: false })).toBe('Nº 002 desconhecido');
    expect(speciesAnnouncement({ dex: 2, name: 'Nº 002', discovered: true })).toBe('Nº 002');
  });
});

describe('dica de arrastar o 3D (M7)', () => {
  it('toque: de lado gira (a vertical rola a ficha)', () => {
    expect(stageDragHint(false)).toBe('Arraste de lado para girar · pinça para zoom');
    expect(stageDragHint(true)).toBe('Arraste para girar · roda para zoom');
  });
});

describe('◀ ▶ só viram a página com clique primário sem modificadores, no máximo a cada 250ms (Q7)', () => {
  const click = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };
  it('clique primário: vira; o seguinte cedo demais é bloqueado', () => {
    expect(pageTurnDecision({ ...click, now: 1000, lastAt: null })).toBe('turn');
    expect(pageTurnDecision({ ...click, now: 1100, lastAt: 1000 })).toBe('block');
    expect(pageTurnDecision({ ...click, now: 1250, lastAt: 1000 })).toBe('turn');
  });
  it('botão do meio ou com Ctrl/Meta/Shift/Alt: o navegador faz o dele (nova aba), sem virar a página', () => {
    expect(pageTurnDecision({ ...click, button: 1, now: 1000, lastAt: null })).toBe('native');
    for (const mod of ['ctrlKey', 'metaKey', 'shiftKey', 'altKey'] as const) {
      expect(pageTurnDecision({ ...click, [mod]: true, now: 1000, lastAt: 999 })).toBe('native');
    }
  });
});

describe('espécie e 3D numa frase só para o leitor de tela (Q10)', () => {
  it('junta as partes com ponto', () => {
    expect(joinAnnouncements(['Nº 002 Ivysaur', 'Preparando o modelo 3D.'])).toBe(
      'Nº 002 Ivysaur. Preparando o modelo 3D.',
    );
    expect(joinAnnouncements(['Nº 002 Ivysaur', ''])).toBe('Nº 002 Ivysaur');
    expect(joinAnnouncements(['', 'Modelo 3D indisponível.'])).toBe('Modelo 3D indisponível.');
  });
});

describe('altura da arte da linha evolutiva (Q5)', () => {
  it('maior recorte da linha × escala da linha, nunca abaixo de 48px', () => {
    expect(seatHeight([40, 56, 62], 2)).toBe(124);
    expect(seatHeight([20, 18], 1)).toBe(48);
    expect(seatHeight([], 2)).toBeNull();
    expect(seatHeight([40], null)).toBeNull();
  });
});

describe('a primeira tela dos dados não corta uma linha ao meio (Q6)', () => {
  const rows = [
    { top: 0, bottom: 30 },
    { top: 30, bottom: 60 },
    { top: 60, bottom: 90 },
  ];
  it('esconde a parte visível da linha cortada pela borda de baixo', () => {
    expect(foldHeight(75, rows, 48)).toBe(15);
    expect(foldHeight(60, rows, 48)).toBe(0);
    expect(foldHeight(95, rows, 48)).toBe(0);
  });
  it('uma peça alta demais (cartão) fica cortada mesmo', () => {
    expect(foldHeight(100, [{ top: 20, bottom: 160 }], 48)).toBe(0);
  });
});
