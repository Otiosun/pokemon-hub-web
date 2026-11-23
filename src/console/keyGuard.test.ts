import { describe, expect, it } from 'vitest';
import { describeFocus, type FocusContext, shouldConsoleHandleKey } from './keyGuard';

type FakeEl = {
  tagName: string;
  type?: string;
  role?: string;
  parent?: FakeEl;
};

function fake(el: FakeEl) {
  return {
    tagName: el.tagName,
    type: el.type,
    closest(selector: string) {
      const roles = [...selector.matchAll(/role="?([a-z]+)"?/g)].map((m) => m[1]);
      let node: FakeEl | undefined = el;
      while (node) {
        if (node.role && roles.includes(node.role)) return node;
        node = node.parent;
      }
      return null;
    },
  };
}

const none: FocusContext = { where: 'none', tag: '', type: '', nativeArrows: false };
const outsideLink: FocusContext = { where: 'outside', tag: 'A', type: '', nativeArrows: false };
const screenButton: FocusContext = { where: 'screen', tag: 'BUTTON', type: 'button', nativeArrows: false };

describe('quando o console pode agir numa tecla', () => {
  it('sem foco em nada, todas as teclas do console agem', () => {
    for (const key of ['Enter', ' ', 'ArrowDown', 'w', 'Escape']) {
      expect(shouldConsoleHandleKey(key, none)).toBe(true);
    }
  });

  it('com foco num controle fora da tela, Enter, Espaço e setas ficam com o controle', () => {
    for (const key of ['Enter', ' ', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      expect(shouldConsoleHandleKey(key, outsideLink)).toBe(false);
    }
  });

  it('fora da tela, letras não agem (só com foco no body ou na tela); Escape e Shift continuam', () => {
    for (const key of ['w', 'z', 'x', 'c', 'W']) {
      expect(shouldConsoleHandleKey(key, outsideLink)).toBe(false);
    }
    expect(shouldConsoleHandleKey('Escape', outsideLink)).toBe(true);
    expect(shouldConsoleHandleKey('Shift', outsideLink)).toBe(true);
    expect(shouldConsoleHandleKey('w', none)).toBe(true);
    expect(shouldConsoleHandleKey('w', screenButton)).toBe(true);
  });

  it('dentro da tela, setas não mexem em controles nativos (range, radio, abas, slider)', () => {
    const native: FocusContext = { where: 'screen', tag: 'INPUT', type: 'range', nativeArrows: true };
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      expect(shouldConsoleHandleKey(key, native)).toBe(false);
    }
    expect(shouldConsoleHandleKey('ArrowDown', screenButton)).toBe(true);
  });

  it('dentro da tela, Espaço é sempre START; só checkbox e radio mantêm o nativo', () => {
    expect(shouldConsoleHandleKey(' ', screenButton)).toBe(true);
    const radio: FocusContext = { where: 'screen', tag: 'INPUT', type: 'radio', nativeArrows: true };
    expect(shouldConsoleHandleKey(' ', radio)).toBe(false);
    const checkbox: FocusContext = { where: 'screen', tag: 'INPUT', type: 'checkbox', nativeArrows: false };
    expect(shouldConsoleHandleKey(' ', checkbox)).toBe(false);
    const card: FocusContext = { where: 'screen', tag: 'A', type: '', nativeArrows: false };
    expect(shouldConsoleHandleKey(' ', card)).toBe(true);
    expect(shouldConsoleHandleKey('Enter', screenButton)).toBe(true);
  });
});

describe('descrição do foco', () => {
  it('body ou a própria tela contam como sem foco', () => {
    expect(describeFocus(null, { inScreen: false, isScreen: false }).where).toBe('none');
    expect(describeFocus(fake({ tagName: 'BODY' }), { inScreen: false, isScreen: false }).where).toBe(
      'none',
    );
    expect(describeFocus(fake({ tagName: 'DIV' }), { inScreen: true, isScreen: true }).where).toBe('none');
  });

  it('marca range, radio e itens dentro de slider/radiogroup/tablist como nativos', () => {
    const ctx = { inScreen: true, isScreen: false };
    expect(describeFocus(fake({ tagName: 'INPUT', type: 'range' }), ctx).nativeArrows).toBe(true);
    expect(describeFocus(fake({ tagName: 'INPUT', type: 'radio' }), ctx).nativeArrows).toBe(true);
    const tablist = { tagName: 'DIV', role: 'tablist' };
    expect(describeFocus(fake({ tagName: 'BUTTON', parent: tablist }), ctx).nativeArrows).toBe(true);
    expect(describeFocus(fake({ tagName: 'DIV', role: 'slider' }), ctx).nativeArrows).toBe(true);
    const radiogroup = { tagName: 'DIV', role: 'radiogroup' };
    expect(describeFocus(fake({ tagName: 'SPAN', parent: radiogroup }), ctx).nativeArrows).toBe(true);
    expect(describeFocus(fake({ tagName: 'BUTTON', type: 'button' }), ctx)).toEqual({
      where: 'screen',
      tag: 'BUTTON',
      type: 'button',
      nativeArrows: false,
    });
  });

  it('foco fora da tela é "outside"', () => {
    expect(
      describeFocus(fake({ tagName: 'A' }), { inScreen: false, isScreen: false }).where,
    ).toBe('outside');
  });
});
