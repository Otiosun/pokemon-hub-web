import { describe, expect, it } from 'vitest';
import shell from './ConsoleShell.tsx?raw';
import {
  DIALOG_OPEN_SELECTOR,
  describeFocus,
  dialogHoldsAction,
  type FocusContext,
  PAGE_MODAL_SELECTOR,
  pageModalOpen,
  shouldConsoleHandleKey,
} from './keyGuard';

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
      const tags = selector
        .split(',')
        .map((part) => part.trim())
        .filter((part) => /^[a-z]+$/.test(part))
        .map((tag) => tag.toUpperCase());
      let node: FakeEl | undefined = el;
      while (node) {
        if (node.role && roles.includes(node.role)) return node;
        if (tags.includes(node.tagName.toUpperCase())) return node;
        node = node.parent;
      }
      return null;
    },
  };
}

const none: FocusContext = { where: 'none', tag: '', type: '', nativeArrows: false, nativeSpace: false };
const outsideLink: FocusContext = {
  where: 'outside',
  tag: 'A',
  type: '',
  nativeArrows: false,
  nativeSpace: false,
};
const screenButton: FocusContext = {
  where: 'screen',
  tag: 'BUTTON',
  type: 'button',
  nativeArrows: false,
  nativeSpace: false,
};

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
    const native: FocusContext = {
      where: 'screen',
      tag: 'INPUT',
      type: 'range',
      nativeArrows: true,
      nativeSpace: false,
    };
    for (const key of ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']) {
      expect(shouldConsoleHandleKey(key, native)).toBe(false);
    }
    expect(shouldConsoleHandleKey('ArrowDown', screenButton)).toBe(true);
  });

  it('dentro da tela, Espaço é START; controles de alternância nativos mantêm o nativo (Ruling 13)', () => {
    expect(shouldConsoleHandleKey(' ', screenButton)).toBe(true);
    const ctx = { inScreen: true, isScreen: false };
    for (const toggle of [
      fake({ tagName: 'INPUT', type: 'radio' }),
      fake({ tagName: 'INPUT', type: 'checkbox' }),
      fake({ tagName: 'BUTTON', type: 'button', role: 'switch' }),
      fake({ tagName: 'SUMMARY' }),
    ]) {
      const focus = describeFocus(toggle, ctx);
      expect(focus.nativeSpace).toBe(true);
      expect(shouldConsoleHandleKey(' ', focus)).toBe(false);
      // o resto das teclas do console continua (Enter = A)
      expect(shouldConsoleHandleKey('Enter', focus)).toBe(true);
    }
    // botão comum: Espaço = START (o A ativa o botão)
    expect(describeFocus(fake({ tagName: 'BUTTON', type: 'button' }), ctx).nativeSpace).toBe(false);
    const card: FocusContext = { where: 'screen', tag: 'A', type: '', nativeArrows: false, nativeSpace: false };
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
      nativeSpace: false,
    });
  });

  it('foco fora da tela é "outside"', () => {
    expect(
      describeFocus(fake({ tagName: 'A' }), { inScreen: false, isScreen: false }).where,
    ).toBe('outside');
  });
});

describe('diálogo da página aberto (I1)', () => {
  const el = (consoleDialog: boolean) => ({
    hasAttribute: (name: string) => consoleDialog && name === 'data-console-dialog',
  });

  it('nenhum diálogo, ou só os do console (MENU, SIM/NÃO): o console age', () => {
    expect(pageModalOpen([])).toBe(false);
    expect(pageModalOpen([el(true)])).toBe(false);
    expect(pageModalOpen([el(true), el(true)])).toBe(false);
  });

  it('qualquer dialog[open] ou [aria-modal="true"] da página (Trainer Card, filtros, carrinho): ignora tudo', () => {
    expect(pageModalOpen([el(false)])).toBe(true);
    expect(pageModalOpen([el(true), el(false)])).toBe(true);
  });

  it('o seletor cobre dialog aberto e aria-modal', () => {
    expect(PAGE_MODAL_SELECTOR).toContain('dialog[open]');
    expect(PAGE_MODAL_SELECTOR).toContain('[aria-modal="true"]');
  });
});

// Etapa 8, A20 (e5 a11y r3): com um diálogo `aria-modal` aberto (menu de escolha, SIM/NÃO, Trainer Card, campo de
// texto), só o que anda dentro dele vale — A, B (e o Escape, que é B) e as setas. START (o MENU), SELECT, a skin e os
// atalhos do teclado da casca ficam parados até ele fechar.
describe('dialogHoldsAction: o diálogo aberto segura o MENU e os atalhos (A20)', () => {
  it('sem diálogo, nada é segurado', () => {
    for (const action of [
      'a',
      'b',
      'up',
      'down',
      'left',
      'right',
      'start',
      'select',
      'skin',
    ] as const) {
      expect(dialogHoldsAction(action, false)).toBe(false);
    }
  });

  it('com diálogo, A, B e as setas andam dentro dele', () => {
    for (const action of ['a', 'b', 'up', 'down', 'left', 'right'] as const) {
      expect(dialogHoldsAction(action, true)).toBe(false);
    }
  });

  it('com diálogo, START, SELECT e a skin não agem', () => {
    for (const action of ['start', 'select', 'skin'] as const) {
      expect(dialogHoldsAction(action, true)).toBe(true);
    }
  });

  it('o diálogo aberto é qualquer aria-modal="true"', () => {
    expect(DIALOG_OPEN_SELECTOR).toBe('[aria-modal="true"]');
  });

  it('a casca pergunta antes de cada ação e deixa os atalhos inertes com o diálogo aberto', () => {
    expect(shell).toMatch(
      /if \(dialogHoldsAction\(action, Boolean\(view\.querySelector\(DIALOG_OPEN_SELECTOR\)\)\)\) return;/,
    );
    expect(shell).toMatch(
      /className="cs-keypad"\s+aria-label="Atalhos"\s+inert=\{titleOn \|\| dialogOpen \|\| undefined\}/,
    );
    expect(shell).toContain('setDialogOpen(Boolean(screen.querySelector(DIALOG_OPEN_SELECTOR)))');
  });
});
