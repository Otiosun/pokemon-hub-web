import { describe, expect, it } from 'vitest';
import { backAction, documentTitle, itemSound, resolveHubDepth } from './consoleRules';

describe('profundidade dentro do Hub (B nunca sai do Hub)', () => {
  it('primeira tela aberta (link do WhatsApp, entrada nova): profundidade 0 e grava na entrada', () => {
    expect(resolveHubDepth({ stateDepth: undefined, length: 3, last: null })).toEqual({ depth: 0, write: true });
  });

  it('entrada que já tem a marca (voltar/avançar, recarregar): usa a marca e não grava', () => {
    expect(resolveHubDepth({ stateDepth: 2, length: 5, last: { depth: 0, length: 3 } })).toEqual({
      depth: 2,
      write: false,
    });
  });

  it('entrada nova com o histórico maior (pushState): um degrau a mais', () => {
    expect(resolveHubDepth({ stateDepth: undefined, length: 4, last: { depth: 1, length: 3 } })).toEqual({
      depth: 2,
      write: true,
    });
  });

  it('entrada trocada no lugar (replaceState): mesma profundidade', () => {
    expect(resolveHubDepth({ stateDepth: undefined, length: 3, last: { depth: 1, length: 3 } })).toEqual({
      depth: 1,
      write: true,
    });
  });

  it('marca estragada vale como ausente', () => {
    expect(resolveHubDepth({ stateDepth: -1, length: 3, last: null })).toEqual({ depth: 0, write: true });
    expect(resolveHubDepth({ stateDepth: '2', length: 3, last: null })).toEqual({ depth: 0, write: true });
  });
});

describe('o que o B faz', () => {
  it('a tela tem uma volta própria (MENU, SIM/NÃO, 404): usa ela', () => {
    expect(backAction({ hasBackTarget: true, swallow: true, depth: 0 })).toBe('target');
  });

  it('B colado no B que fechou o MENU: engole', () => {
    expect(backAction({ hasBackTarget: false, swallow: true, depth: 3 })).toBe('ignore');
  });

  it('há tela do Hub atrás: volta no histórico', () => {
    expect(backAction({ hasBackTarget: false, swallow: false, depth: 1 })).toBe('history');
  });

  it('tela raiz do Hub: erro (não sai do Hub)', () => {
    expect(backAction({ hasBackTarget: false, swallow: false, depth: 0 })).toBe('error');
  });
});

describe('um som por ação', () => {
  it('item sem som próprio toca select ao ser aberto (A ou clique)', () => {
    expect(itemSound({ ownSound: false })).toBe('select');
  });

  it('item com som próprio (data-sfx) não recebe o select', () => {
    expect(itemSound({ ownSound: true })).toBeNull();
  });
});

describe('título da aba', () => {
  it('vem do título da barra, em caixa de frase', () => {
    expect(documentTitle('JORNADA')).toBe('Jornada · Pokémon Beyond');
    expect(documentTitle('POKÉDEX')).toBe('Pokédex · Pokémon Beyond');
    expect(documentTitle('MENU')).toBe('Menu · Pokémon Beyond');
    expect(documentTitle('CHAMPION STORE')).toBe('Champion Store · Pokémon Beyond');
    expect(documentTitle('OPÇÕES')).toBe('Opções · Pokémon Beyond');
  });

  it('404 diz o que aconteceu; título e barra vazia ficam só com o nome', () => {
    expect(documentTitle('ERRO 404')).toBe('Endereço indisponível · Pokémon Beyond');
    expect(documentTitle(null)).toBe('Pokémon Beyond');
    expect(documentTitle('  ')).toBe('Pokémon Beyond');
    expect(documentTitle('POKÉMON BEYOND')).toBe('Pokémon Beyond');
  });
});
