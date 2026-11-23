import { describe, expect, it } from 'vitest';
import {
  backAction,
  documentTitle,
  type HubEntry,
  type HistoryLike,
  backHint,
  hoverMovesCursor,
  itemSound,
  planBack,
  NO_BACK_TEXT,
  resolveHubDepth,
  syncHubDepthOn,
} from './consoleRules';

/** Histórico de mentira com as regras do navegador: push corta o futuro, back não muda o length. */
class FakeHistory implements HistoryLike {
  entries: unknown[] = [null];
  index = 0;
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
  }
  back() {
    this.index = Math.max(0, this.index - 1);
  }
}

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

  it('popstate (travessia) para uma entrada sem marca: profundidade 0, nunca a da página anterior', () => {
    expect(
      resolveHubDepth({ stateDepth: undefined, length: 4, last: { depth: 1, length: 4 }, traversal: true }),
    ).toEqual({ depth: 0, write: true });
  });

  it('popstate para uma entrada marcada: vale a marca', () => {
    expect(resolveHubDepth({ stateDepth: 2, length: 4, last: { depth: 0, length: 4 }, traversal: true })).toEqual({
      depth: 2,
      write: false,
    });
  });

  it('marca estragada vale como ausente', () => {
    expect(resolveHubDepth({ stateDepth: -1, length: 3, last: null })).toEqual({ depth: 0, write: true });
    expect(resolveHubDepth({ stateDepth: '2', length: 3, last: null })).toEqual({ depth: 0, write: true });
  });
});

describe('entrada por / (o App troca a entrada para /jornada depois da casca)', () => {
  it('voltar para a primeira entrada deixa o B sem volta (history.length inalterado depois do back)', () => {
    const history = new FakeHistory();
    let last: HubEntry | null = null;
    // 1. a casca monta em / e marca a entrada
    last = syncHubDepthOn(history, last);
    // 2. o efeito de montagem do App troca a entrada por /jornada e apaga a marca
    history.replaceState({ hubSection: 'journey' });
    // 3. a re-sincronização logo depois do efeito do App devolve a marca
    last = syncHubDepthOn(history, last);
    expect(history.state).toEqual({ hubSection: 'journey', hubDepth: 0 });
    // 4. navega para outra tela do Hub (push) e volta
    history.pushState({ hubSection: 'pokedex' });
    last = syncHubDepthOn(history, last);
    expect(last.depth).toBe(1);
    const lengthBefore = history.length;
    history.back();
    last = syncHubDepthOn(history, last, { traversal: true });
    expect(history.length).toBe(lengthBefore);
    expect(last.depth).toBe(0);
    expect(backAction({ hasBackTarget: false, swallow: false, depth: last.depth })).toBe('error');
  });

  it('mesmo sem a re-sincronização (marca apagada), o back por travessia dá 0', () => {
    const history = new FakeHistory();
    let last: HubEntry | null = syncHubDepthOn(history, null);
    history.replaceState({ hubSection: 'journey' });
    history.pushState({ hubSection: 'pokedex' });
    last = syncHubDepthOn(history, last);
    history.back();
    last = syncHubDepthOn(history, last, { traversal: true });
    expect(last.depth).toBe(0);
  });

  it('histórico bloqueado (replaceState lança): segue sem a marca', () => {
    const history = new FakeHistory();
    history.replaceState = () => {
      throw new Error('SecurityError');
    };
    expect(syncHubDepthOn(history, null)).toEqual({ depth: 0, length: 1 });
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
    const first = planBack({ hasBackTarget: false, swallow: false, entry: { depth: 1, length: 3 } });
    expect(first.plan).toBe('history');
    expect(first.entry).toEqual({ depth: 0, length: 3 });
    // o segundo B, antes do popstate, já vê a raiz: erro, não sai do Hub
    const second = planBack({ hasBackTarget: false, swallow: false, entry: first.entry });
    expect(second.plan).toBe('error');
    expect(second.entry).toEqual({ depth: 0, length: 3 });
  });

  it('volta própria da tela ou B engolido não mexem na profundidade', () => {
    const entry = { depth: 2, length: 5 };
    expect(planBack({ hasBackTarget: true, swallow: false, entry }).entry).toBe(entry);
    expect(planBack({ hasBackTarget: false, swallow: true, entry }).entry).toBe(entry);
  });

  it('sem entrada conhecida: raiz', () => {
    expect(planBack({ hasBackTarget: false, swallow: false, entry: null }).plan).toBe('error');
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
