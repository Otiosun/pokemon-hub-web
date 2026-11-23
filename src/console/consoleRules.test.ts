import { describe, expect, it } from 'vitest';
import {
  applyHubDepth,
  backAction,
  backHint,
  documentTitle,
  type HistoryLike,
  hoverMovesCursor,
  itemSound,
  menuEntryState,
  NO_BACK_TEXT,
  navigationKind,
  nextHubDepth,
  planBack,
} from './consoleRules';

/**
 * Histórico de mentira com as regras do navegador: push corta o futuro, back não muda o length.
 * `cap` imita a aba cheia: o navegador descarta as entradas mais velhas e o length fica travado.
 */
class FakeHistory implements HistoryLike {
  entries: unknown[] = [null];
  index = 0;
  constructor(private readonly cap = Number.POSITIVE_INFINITY) {}
  get length() {
    return this.entries.length;
  }
  get state() {
    return this.entries[this.index];
  }
  replaceState(state: unknown) {
    this.entries[this.index] = state;
  }
  pushState(state: unknown) {
    this.entries = this.entries.slice(0, this.index + 1);
    this.entries.push(state);
    this.index += 1;
    if (this.entries.length > this.cap) {
      this.entries.shift();
      this.index -= 1;
    }
  }
  back() {
    this.index = Math.max(0, this.index - 1);
  }
}

/** A casca + o App: cada navegação do App avisa o tipo (Ruling 11) e a casca grava a marca. */
function hub(cap?: number) {
  const history = new FakeHistory(cap);
  let depth = applyHubDepth(history, null, 'init');
  return {
    history,
    get depth() {
      return depth;
    },
    push(state: Record<string, unknown> = {}) {
      history.pushState(state);
      depth = applyHubDepth(history, depth, 'push');
    },
    replace(state: Record<string, unknown> = {}, kind: 'replace' | 'up' = 'replace') {
      history.replaceState(state);
      depth = applyHubDepth(history, depth, kind);
    },
    back() {
      history.back();
      depth = applyHubDepth(history, depth, 'pop');
    },
    /** START: o MENU grava a própria entrada (pushState) já com a marca d+1. */
    openMenu() {
      const next = menuEntryState(history.state, depth);
      history.pushState({ ...next.state, hubMenu: true, hubMenuId: 'x' });
      depth = next.depth;
    },
    b() {
      return backAction({ hasBackTarget: false, swallow: false, depth });
    },
  };
}

describe('tipo da navegação (detail.kind do App)', () => {
  it('lê push, replace, up e pop; o resto é desconhecido', () => {
    for (const kind of ['push', 'replace', 'up', 'pop'] as const) expect(navigationKind({ kind })).toBe(kind);
    expect(navigationKind(null)).toBeNull();
    expect(navigationKind({ kind: 'jump' })).toBeNull();
    expect(navigationKind(undefined)).toBeNull();
  });
});

describe('profundidade dentro do Hub pelo tipo da navegação (nunca pelo history.length)', () => {
  it('push soma um; replace e up mantêm; pop vale a marca da entrada ou 0 sem marca', () => {
    expect(nextHubDepth({ kind: 'push', current: 2, mark: null })).toBe(3);
    expect(nextHubDepth({ kind: 'replace', current: 2, mark: null })).toBe(2);
    expect(nextHubDepth({ kind: 'up', current: 2, mark: null })).toBe(2);
    expect(nextHubDepth({ kind: 'pop', current: 2, mark: 1 })).toBe(1);
    expect(nextHubDepth({ kind: 'pop', current: 2, mark: null })).toBe(0);
  });

  it('primeira tela (init): o registro atual, senão a marca da entrada, senão 0', () => {
    expect(nextHubDepth({ kind: 'init', current: 3, mark: 1 })).toBe(3);
    expect(nextHubDepth({ kind: 'init', current: null, mark: 1 })).toBe(1);
    expect(nextHubDepth({ kind: 'init', current: null, mark: null })).toBe(0);
  });

  it('evento sem tipo: a marca, senão o registro', () => {
    expect(nextHubDepth({ kind: null, current: 2, mark: 4 })).toBe(4);
    expect(nextHubDepth({ kind: null, current: 2, mark: null })).toBe(2);
  });

  it('marca estragada vale como ausente', () => {
    expect(nextHubDepth({ kind: 'pop', current: 2, mark: -1 })).toBe(0);
    expect(nextHubDepth({ kind: 'pop', current: 2, mark: 1.5 })).toBe(0);
    expect(nextHubDepth({ kind: 'pop', current: 2, mark: '1' })).toBe(0);
  });

  it('grava a marca na própria entrada, preservando o estado do App', () => {
    const h = hub();
    h.push({ hubSection: 'pokedex' });
    expect(h.history.state).toEqual({ hubSection: 'pokedex', hubDepth: 1 });
  });

  it('histórico bloqueado (replaceState lança): segue sem a marca', () => {
    const history = new FakeHistory();
    history.replaceState = () => {
      throw new Error('SecurityError');
    };
    expect(applyHubDepth(history, null, 'init')).toBe(0);
  });
});

describe('B volta sempre para a tela certa (FakeHistory)', () => {
  it('lista → abrir espécie → B → abrir outra → B volta à lista (não SEM VOLTA)', () => {
    const h = hub();
    h.replace({ hubSection: 'pokedex' });
    expect(h.depth).toBe(0);
    h.push({ hubSection: 'pokedex', hubParent: '/pokedex' });
    expect(h.depth).toBe(1);
    expect(h.b()).toBe('history');
    h.back();
    expect(h.depth).toBe(0);
    // o push corta o futuro: o history.length não muda, mas a profundidade sobe
    const lengthBefore = h.history.length;
    h.push({ hubSection: 'pokedex', hubParent: '/pokedex' });
    expect(h.history.length).toBe(lengthBefore);
    expect(h.depth).toBe(1);
    expect(h.b()).toBe('history');
    h.back();
    expect(h.depth).toBe(0);
    expect(h.history.state).toMatchObject({ hubSection: 'pokedex', hubDepth: 0 });
  });

  it('MENU abre e fecha (push + back) → navegar: profundidade 1 e o B volta', () => {
    const h = hub();
    h.openMenu();
    expect(h.depth).toBe(1);
    expect(h.history.state).toMatchObject({ hubMenu: true, hubDepth: 1 });
    h.back();
    expect(h.depth).toBe(0);
    h.push({ hubSection: 'pokedex' });
    expect(h.depth).toBe(1);
    expect(h.b()).toBe('history');
    h.back();
    expect(h.depth).toBe(0);
    expect(h.b()).toBe('error');
  });

  it('tile principal do MENU (replace sobre a entrada do MENU) fica com d+1; o B volta à tela de antes', () => {
    const h = hub();
    h.push({ hubSection: 'pokedex' });
    expect(h.depth).toBe(1);
    h.openMenu();
    expect(h.depth).toBe(2);
    h.replace({ hubSection: 'box' });
    expect(h.depth).toBe(2);
    expect(h.history.state).toEqual({ hubSection: 'box', hubDepth: 2 });
    h.back();
    expect(h.depth).toBe(1);
    expect(h.history.state).toMatchObject({ hubSection: 'pokedex' });
  });

  it('atalho do teclado azul com o MENU aberto (data-hub-primary → replace) não deixa entrada morta', () => {
    const h = hub();
    h.openMenu();
    h.replace({ hubSection: 'journey' });
    expect(h.depth).toBe(1);
    h.back();
    expect(h.depth).toBe(0);
    expect(h.b()).toBe('error');
  });

  it('subir (up por replace) mantém a profundidade', () => {
    const h = hub();
    h.push({ hubSection: 'pokedex' });
    h.replace({ hubSection: 'pokedex' }, 'up');
    expect(h.depth).toBe(1);
  });

  it('entrada por /: o App troca a entrada e apaga a marca; a re-sincronização (replace) devolve', () => {
    const h = hub();
    h.history.replaceState({ hubSection: 'journey' });
    const depth = applyHubDepth(h.history, h.depth, 'replace');
    expect(depth).toBe(0);
    expect(h.history.state).toEqual({ hubSection: 'journey', hubDepth: 0 });
  });

  it('aba cheia (history.length travado em 50) continua contando certo', () => {
    const h = hub(50);
    for (let i = 0; i < 60; i += 1) h.push({ n: i });
    expect(h.history.length).toBe(50);
    expect(h.depth).toBe(60);
    h.back();
    expect(h.depth).toBe(59);
    h.push({ n: 'outra' });
    expect(h.history.length).toBe(50);
    expect(h.depth).toBe(60);
    h.openMenu();
    expect(h.depth).toBe(61);
    h.back();
    expect(h.depth).toBe(60);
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

describe('mouse passando leva o cursor (só com movimento de verdade)', () => {
  const base = { pointerType: 'mouse', hoverCapable: true, editableFocused: false, last: { x: 10, y: 10 }, x: 12, y: 10 };

  it('mouse que se mexeu sobre um item: leva o cursor', () => {
    expect(hoverMovesCursor(base)).toBe(true);
  });

  it('evento sem mudança de posição (troca de tela, MENU abrindo sob o mouse parado): não leva', () => {
    expect(hoverMovesCursor({ ...base, x: 10, y: 10 })).toBe(false);
  });

  it('primeiro evento (posição anterior desconhecida): não leva', () => {
    expect(hoverMovesCursor({ ...base, last: null })).toBe(false);
  });

  it('campo de texto com foco: passar o mouse não tira o foco dele', () => {
    expect(hoverMovesCursor({ ...base, editableFocused: true })).toBe(false);
  });

  it('toque, caneta ou tela sem hover: não leva', () => {
    expect(hoverMovesCursor({ ...base, pointerType: 'touch' })).toBe(false);
    expect(hoverMovesCursor({ ...base, hoverCapable: false })).toBe(false);
  });
});

describe('B sem volta', () => {
  it('a telinha verde e o LCD dizem o que aconteceu', () => {
    expect(NO_BACK_TEXT.green).toBe('SEM VOLTA');
    // no celular não há LCD: a telinha verde ganha a 2ª linha
    expect(NO_BACK_TEXT.greenHint).toBe('START=MENU');
    expect(NO_BACK_TEXT.lcd).toBe('Você já está no começo. START abre o MENU.');
    expect(NO_BACK_TEXT.ms).toBeGreaterThanOrEqual(1400);
    expect(NO_BACK_TEXT.ms).toBeLessThanOrEqual(1600);
  });
});

describe('B duplo rápido não volta duas vezes', () => {
  it('a volta já desconta a profundidade antes do popstate chegar', () => {
    const first = planBack({ hasBackTarget: false, swallow: false, depth: 1 });
    expect(first).toEqual({ plan: 'history', depth: 0 });
    // o segundo B, antes do popstate, já vê a raiz: erro, não sai do Hub
    expect(planBack({ hasBackTarget: false, swallow: false, depth: first.depth })).toEqual({
      plan: 'error',
      depth: 0,
    });
  });

  it('volta própria da tela ou B engolido não mexem na profundidade', () => {
    expect(planBack({ hasBackTarget: true, swallow: false, depth: 2 }).depth).toBe(2);
    expect(planBack({ hasBackTarget: false, swallow: true, depth: 2 }).depth).toBe(2);
  });
});

describe('dica do B na tela raiz', () => {
  it('com tela do Hub atrás: B voltar', () => {
    expect(backHint({ depth: 1 })).toEqual(['B', 'voltar']);
  });
  it('na raiz o B não promete voltar: START menu', () => {
    expect(backHint({ depth: 0 })).toEqual(['START', 'menu']);
  });
});
