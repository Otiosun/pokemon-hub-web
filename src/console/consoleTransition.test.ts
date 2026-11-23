import { describe, expect, it } from 'vitest';
import { createScreenTransition, planScreenChange, relativeBox } from './consoleTransition';

const card = { left: 110, top: 220, width: 80, height: 100 };
const glass = { left: 100, top: 200, width: 600, height: 400 };

describe('cartão que cresce até virar a tela (I5)', () => {
  it('caixa relativa à moldura', () => {
    expect(relativeBox(card, glass)).toEqual({ x: 10, y: 20, w: 80, h: 100 });
  });

  it('o pedido de crescer vale para a próxima troca de tela, uma vez, e expira', () => {
    const store = createScreenTransition();
    store.request({ kind: 'grow', from: card }, 1000);
    expect(store.take(1200)).toEqual({ kind: 'grow', from: card });
    expect(store.take(1210)).toBeNull();
    store.request({ kind: 'grow', from: card }, 1000);
    expect(store.take(2500)).toBeNull();
  });

  it('encolher: o pedido vale até a tela de destino mandar o cartão', () => {
    const store = createScreenTransition();
    store.request({ kind: 'shrink' }, 0);
    expect(store.take(100)).toEqual({ kind: 'shrink' });
  });
});

describe('virar página e trava de clique (Ruling 4, M2, M8)', () => {
  it('◀▶ entre espécies vira página: sem cortina, sem peça, trava curta', () => {
    expect(planScreenChange({ kind: 'page' }, false)).toEqual({ piece: 'none', lockMs: 150 });
    expect(planScreenChange({ kind: 'page' }, true)).toEqual({ piece: 'none', lockMs: 150 });
  });
  it('troca comum: cortina; reduzido: só a trava', () => {
    expect(planScreenChange(null, false)).toEqual({ piece: 'wipe', lockMs: 380 });
    expect(planScreenChange(null, true)).toEqual({ piece: 'none', lockMs: 250 });
  });
  it('abrir/fechar cartão: a peça segura a trava enquanto existir; reduzido: troca instantânea', () => {
    expect(planScreenChange({ kind: 'grow', from: card }, false)).toEqual({ piece: 'morph', lockMs: null });
    expect(planScreenChange({ kind: 'shrink' }, false)).toEqual({ piece: 'morph', lockMs: null });
    expect(planScreenChange({ kind: 'shrink' }, true)).toEqual({ piece: 'none', lockMs: 250 });
  });
  it('a peça desconta a borda do vidro (sem faixa descoberta)', () => {
    expect(relativeBox(card, glass, { left: 4, top: 4 })).toEqual({ x: 6, y: 16, w: 80, h: 100 });
  });
});
