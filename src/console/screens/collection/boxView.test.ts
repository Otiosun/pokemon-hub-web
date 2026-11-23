import { describe, expect, it } from 'vitest';
import {
  boxCardAria,
  boxCardLcd,
  boxHints,
  boxTabs,
  hpGauge,
  moveOutcomeMessage,
  tabChangeClearsMessage,
  tabFromStep,
} from './boxView';

const volt = {
  nickname: 'Volt',
  species: 'Pikachu',
  level: 54,
  box: 'BOX 1',
  teamSlot: null,
  shiny: false,
  catalogResolved: true,
};

describe('mensagens de mover (os mesmos textos de antes)', () => {
  it('slot ocupado: troca', () => {
    expect(
      moveOutcomeMessage({ nick: 'Volt', occupant: 'Charizard', target: { kind: 'TEAM', boxNo: null, slotNo: 1 } }),
    ).toBe('Volt e Charizard trocaram de posição.');
  });
  it('slot vazio do Time', () => {
    expect(moveOutcomeMessage({ nick: 'Volt', occupant: null, target: { kind: 'TEAM', boxNo: null, slotNo: 6 } })).toBe(
      'Volt foi movido para Time · slot 6.',
    );
  });
  it('slot vazio da Box', () => {
    expect(moveOutcomeMessage({ nick: 'Volt', occupant: null, target: { kind: 'BOX', boxNo: 4, slotNo: 13 } })).toBe(
      'Volt foi movido para Box 4 · slot 13.',
    );
  });
});

describe('cartão da Box: leitor de tela e LCD', () => {
  it('aria igual ao texto de hoje', () => {
    expect(boxCardAria({ ...volt, sex: 'M' })).toBe('Abrir Volt, Pikachu, nível 54, Macho');
    expect(boxCardAria({ ...volt, sex: 'F' })).toBe('Abrir Volt, Pikachu, nível 54, Fêmea');
    expect(boxCardAria({ ...volt, sex: '—' })).toBe('Abrir Volt, Pikachu, nível 54, Sem sexo registrado');
  });
  it('LCD: apelido e nível no título; espécie, lugar e shiny no texto', () => {
    expect(boxCardLcd(volt)).toEqual({ title: 'VOLT Nv54', text: 'Pikachu · BOX 1' });
    expect(boxCardLcd({ ...volt, nickname: 'Charizard', species: 'Charizard', box: 'TIME', teamSlot: 1, shiny: true })).toEqual({
      title: 'CHARIZARD Nv54',
      text: 'Time · slot 1 · ✦ shiny',
    });
  });
  it('fora do catálogo: REGISTRO INDISPONÍVEL sem quebrar', () => {
    const lcd = boxCardLcd({
      ...volt,
      nickname: 'REGISTRO INDISPONÍVEL',
      species: 'REGISTRO INDISPONÍVEL',
      catalogResolved: false,
    });
    expect(lcd.title).toBe('REGISTRO INDISPONÍVEL');
    expect(lcd.text).toBe('Nv54 · BOX 1');
  });
});

describe('abas da Box', () => {
  it('sem Box ocupada: TIME e BOX 1', () => {
    expect(boxTabs([])).toEqual(['TIME', 'BOX 1']);
  });
  it('até a última Box ocupada, mais uma vazia (o destino novo sempre existe)', () => {
    expect(boxTabs([3, 1, 2, 2])).toEqual(['TIME', 'BOX 1', 'BOX 2', 'BOX 3', 'BOX 4']);
    expect(boxTabs([2])).toEqual(['TIME', 'BOX 1', 'BOX 2', 'BOX 3']);
  });
  it('◀ ▶ dão a volta', () => {
    const tabs = ['TIME', 'BOX 1', 'TODOS'];
    expect(tabFromStep(tabs, 'TIME', -1)).toBe('TODOS');
    expect(tabFromStep(tabs, 'TODOS', 1)).toBe('TIME');
    expect(tabFromStep(tabs, 'BOX 9', 1)).toBe('TIME');
  });
});

describe('dicas e HP', () => {
  it('dicas por estado (mover diz trocar aqui / cancelar, como o protótipo)', () => {
    expect(boxHints({ view: 'grid', depth: 1 })).toEqual([['✚', 'escolher'], ['A', 'opções'], ['B', 'voltar']]);
    expect(boxHints({ view: 'grid', depth: 0 })).toEqual([['✚', 'escolher'], ['A', 'opções'], ['START', 'menu']]);
    expect(boxHints({ view: 'move', depth: 1 })).toEqual([['✚', 'escolher'], ['A', 'trocar aqui'], ['B', 'cancelar']]);
    expect(boxHints({ view: 'filters', depth: 1 })[1]).toEqual(['B', 'ver resultados']);
    expect(boxHints({ view: 'state', depth: 1 })).toEqual([['B', 'voltar']]);
  });
  it('barra de HP: fração e cor (verde > 1/2, amarelo > 1/5, vermelho)', () => {
    expect(hpGauge(100, 100)).toEqual({ ratio: 1, tone: 'ok' });
    expect(hpGauge(40, 100)).toEqual({ ratio: 0.4, tone: 'mid' });
    expect(hpGauge(10, 100)).toEqual({ ratio: 0.1, tone: 'low' });
    expect(hpGauge(10, null)).toEqual({ ratio: 1, tone: 'ok' });
    expect(hpGauge(0, 100)).toEqual({ ratio: 0, tone: 'low' });
  });
});

describe('recado ao trocar de aba', () => {
  const base = { hasUndo: false, moving: false, saving: false, keepMessage: false };
  it('recado solto (cancelado, bloqueado) não segue para a outra aba', () => {
    expect(tabChangeClearsMessage(base)).toBe(true);
  });
  it('DESFAZER, mover em curso ou salvando mantêm o recado', () => {
    expect(tabChangeClearsMessage({ ...base, hasUndo: true })).toBe(false);
    expect(tabChangeClearsMessage({ ...base, moving: true })).toBe(false);
    expect(tabChangeClearsMessage({ ...base, saving: true })).toBe(false);
  });
  it('MOVER a partir de TODOS pede para manter o "selecionado" (keepMessage)', () => {
    expect(tabChangeClearsMessage({ ...base, keepMessage: true })).toBe(false);
  });
});
