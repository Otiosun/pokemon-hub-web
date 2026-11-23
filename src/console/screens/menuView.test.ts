import { describe, expect, it } from 'vitest';
import { modalBlocksConsole } from '../keyGuard';
import { menuBack, planMenuOpen } from './menuView';

describe('sub-telas do MENU', () => {
  it('B em Opções ou Ajuda volta ao MENU sem fechar', () => {
    expect(menuBack('options')).toEqual({ view: 'main', close: false });
    expect(menuBack('help')).toEqual({ view: 'main', close: false });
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
