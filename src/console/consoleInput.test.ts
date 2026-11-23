import { describe, expect, it } from 'vitest';
import {
  isEditableTarget,
  isSingleKeyShortcut,
  keyToAction,
  lockHoldsKey,
  shiftSelect,
} from './consoleInput';

const n = { editable: false, modifier: false };

describe('keyToAction', () => {
  it('mapeia setas e WASD', () => {
    expect(keyToAction('ArrowUp', n)).toBe('up');
    expect(keyToAction('ArrowDown', n)).toBe('down');
    expect(keyToAction('ArrowLeft', n)).toBe('left');
    expect(keyToAction('ArrowRight', n)).toBe('right');
    expect(keyToAction('w', n)).toBe('up');
    expect(keyToAction('A', n)).toBe('left');
    expect(keyToAction('s', n)).toBe('down');
    expect(keyToAction('d', n)).toBe('right');
  });

  it('mapeia A, B, start, select e skin', () => {
    expect(keyToAction('Enter', n)).toBe('a');
    expect(keyToAction('z', n)).toBe('a');
    expect(keyToAction('j', n)).toBe('a');
    expect(keyToAction('Escape', n)).toBe('b');
    expect(keyToAction('x', n)).toBe('b');
    expect(keyToAction('k', n)).toBe('b');
    expect(keyToAction(' ', n)).toBe('start');
    expect(keyToAction('Shift', n)).toBe('select');
    expect(keyToAction('c', n)).toBe('skin');
    expect(keyToAction('q', n)).toBeNull();
  });

  it('digitando num campo, só Escape conta', () => {
    for (const k of ['w', 'a', 's', 'd', 'z', 'x', 'j', 'k', 'c', ' ', 'Backspace', 'Shift', 'Enter', 'ArrowUp']) {
      expect(keyToAction(k, { editable: true, modifier: false })).toBeNull();
    }
    expect(keyToAction('Escape', { editable: true, modifier: false })).toBe('b');
  });

  it('Backspace não é B (atalho de uma tecla que apaga, WCAG 2.1.4)', () => {
    expect(keyToAction('Backspace', n)).toBeNull();
  });

  it('atalhos de uma tecla desligados (Ruling 12): letras e Shift sozinho não agem; setas, Enter, Escape e Espaço continuam', () => {
    const off = { editable: false, modifier: false, letters: false };
    for (const k of ['w', 'a', 's', 'd', 'z', 'x', 'j', 'k', 'c', 'W']) {
      expect(keyToAction(k, off)).toBeNull();
    }
    expect(keyToAction('ArrowUp', off)).toBe('up');
    expect(keyToAction('Enter', off)).toBe('a');
    expect(keyToAction('Escape', off)).toBe('b');
    expect(keyToAction(' ', off)).toBe('start');
    expect(keyToAction('Shift', off)).toBeNull();
    expect(keyToAction('w', { ...off, letters: true })).toBe('up');
    expect(keyToAction('Shift', { ...off, letters: true })).toBe('select');
  });

  it('o mesmo interruptor cobre letras e Shift sozinho', () => {
    for (const k of ['w', 'Z', 'Shift']) expect(isSingleKeyShortcut(k)).toBe(true);
    for (const k of ['Enter', 'Escape', ' ', 'ArrowUp', 'Tab']) expect(isSingleKeyShortcut(k)).toBe(false);
  });

  it('ignora Ctrl/Cmd/Alt', () => {
    expect(keyToAction('z', { editable: false, modifier: true })).toBeNull();
    expect(keyToAction('Escape', { editable: false, modifier: true })).toBeNull();
  });
});

describe('Shift sozinho é SELECT', () => {
  it('Shift solto sem nada no meio dispara', () => {
    const armed = shiftSelect(false, 'shift-down');
    expect(armed).toEqual({ armed: true, fire: false });
    expect(shiftSelect(armed.armed, 'shift-up')).toEqual({ armed: false, fire: true });
  });

  it('outra tecla, clique ou perda de foco entre o keydown e o keyup cancelam', () => {
    for (const ev of ['other-key', 'pointer', 'blur'] as const) {
      const after = shiftSelect(true, ev);
      expect(after).toEqual({ armed: false, fire: false });
      expect(shiftSelect(after.armed, 'shift-up').fire).toBe(false);
    }
  });

  it('Shift repetido (segurado) não arma', () => {
    expect(shiftSelect(false, 'shift-repeat')).toEqual({ armed: false, fire: false });
    expect(shiftSelect(true, 'shift-repeat')).toEqual({ armed: false, fire: false });
  });
});

describe('isEditableTarget', () => {
  const alvo = (o: object) => o as unknown as EventTarget;
  it('reconhece campos de texto', () => {
    expect(isEditableTarget(alvo({ tagName: 'INPUT', type: 'text' }))).toBe(true);
    expect(isEditableTarget(alvo({ tagName: 'INPUT', type: 'search' }))).toBe(true);
    expect(isEditableTarget(alvo({ tagName: 'TEXTAREA' }))).toBe(true);
    expect(isEditableTarget(alvo({ tagName: 'SELECT' }))).toBe(true);
    expect(isEditableTarget(alvo({ tagName: 'DIV', isContentEditable: true }))).toBe(true);
  });
  it('não trata checkbox, radio, botão e nulo como campo', () => {
    expect(isEditableTarget(alvo({ tagName: 'INPUT', type: 'checkbox' }))).toBe(false);
    expect(isEditableTarget(alvo({ tagName: 'INPUT', type: 'radio' }))).toBe(false);
    expect(isEditableTarget(alvo({ tagName: 'INPUT', type: 'button' }))).toBe(false);
    expect(isEditableTarget(alvo({ tagName: 'BUTTON' }))).toBe(false);
    expect(isEditableTarget(null)).toBe(false);
  });
});

describe('trava da troca de tela também segura o teclado (Q8)', () => {
  it('com trava ou peça, A, B e setas ficam parados', () => {
    for (const action of ['a', 'b', 'up', 'down', 'left', 'right'] as const) {
      expect(lockHoldsKey(action, true)).toBe(true);
      expect(lockHoldsKey(action, false)).toBe(false);
    }
  });
  it('START, SELECT e a skin não são da tela: passam', () => {
    for (const action of ['start', 'select', 'skin'] as const) expect(lockHoldsKey(action, true)).toBe(false);
  });
});
