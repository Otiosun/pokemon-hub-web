import { describe, expect, it } from 'vitest';
import { createScreenTransition, relativeBox } from './consoleTransition';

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
