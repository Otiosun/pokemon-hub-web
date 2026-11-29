import { describe, expect, it } from 'vitest';
import { modalBlocksConsole } from '../keyGuard';
import {
  MENU_CLOSE_GRACE_MS,
  menuBack,
  planMenuClose,
  planMenuOpen,
  shouldCloseOnPop,
  swallowBackAfterMenuClose,
} from './menuView';

describe('sub-telas do MENU', () => {
  it('B em Opções ou Ajuda volta ao MENU sem fechar', () => {
    expect(menuBack('options')).toEqual({ view: 'main', close: false });
    expect(menuBack('help')).toEqual({ view: 'main', close: false });
  });

  it('B na Beyond FM volta ao MENU sem fechar', () => {
    expect(menuBack('fm')).toEqual({ view: 'main', close: false });
  });

  it('B no MENU principal fecha o menu', () => {
    expect(menuBack('main')).toEqual({ view: 'main', close: true });
  });

  it('abrir com o menu fechado grava uma entrada no histórico; com ele aberto só troca a sub-tela', () => {
    expect(planMenuOpen(false, 'options')).toEqual({ pushHistory: true, view: 'options' });
    expect(planMenuOpen(false, 'main')).toEqual({ pushHistory: true, view: 'main' });
    expect(planMenuOpen(true, 'help')).toEqual({ pushHistory: false, view: 'help' });
  });
});

describe('teclado com diálogos abertos', () => {
  const el = (attrs: string[]) => ({ hasAttribute: (name: string) => attrs.includes(name) });

  it('o menu desenhado na tela do console continua com o teclado do console', () => {
    expect(modalBlocksConsole(el(['data-console-dialog']))).toBe(false);
  });

  it('qualquer outro diálogo continua bloqueando o console', () => {
    expect(modalBlocksConsole(el(['open']))).toBe(true);
  });

  it('sem diálogo, nada bloqueia', () => {
    expect(modalBlocksConsole(null)).toBe(false);
  });
});

describe('histórico do MENU', () => {
  it('popstate fecha quando a entrada atual não é a do menu aberto agora', () => {
    expect(shouldCloseOnPop({ hubSection: 'journey' }, 'a')).toBe(true);
    expect(shouldCloseOnPop(null, 'a')).toBe(true);
    // entrada velha de um menu anterior (ficou para trás): fecha também
    expect(shouldCloseOnPop({ hubMenu: true, hubMenuId: 'velho' }, 'a')).toBe(true);
    expect(shouldCloseOnPop({ hubMenu: true }, 'a')).toBe(true);
    expect(shouldCloseOnPop({ hubMenu: true, hubMenuId: 'a' }, 'a')).toBe(false);
  });

  it('fechar volta no histórico só uma vez e só da entrada do menu aberto', () => {
    const mine = { hubMenu: true, hubMenuId: 'a' };
    expect(planMenuClose({ closing: false, state: mine, token: 'a' })).toBe('back');
    expect(planMenuClose({ closing: true, state: mine, token: 'a' })).toBe('ignore');
    expect(planMenuClose({ closing: false, state: { hubMenu: true, hubMenuId: 'velho' }, token: 'a' })).toBe(
      'local',
    );
    expect(planMenuClose({ closing: false, state: {}, token: 'a' })).toBe('local');
  });
});

describe('B logo depois de fechar o MENU', () => {
  it('um segundo B colado no que fechou o menu não volta a página', () => {
    expect(swallowBackAfterMenuClose(1000, 1200)).toBe(true);
    expect(swallowBackAfterMenuClose(1000, 1000 + MENU_CLOSE_GRACE_MS)).toBe(false);
    expect(swallowBackAfterMenuClose(null, 1200)).toBe(false);
  });
});
