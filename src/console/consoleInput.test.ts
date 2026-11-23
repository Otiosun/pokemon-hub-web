import { describe, expect, it } from 'vitest';
import { isEditableTarget, keyToAction } from './consoleInput';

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
    expect(keyToAction('Backspace', n)).toBe('b');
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

  it('ignora Ctrl/Cmd/Alt', () => {
    expect(keyToAction('z', { editable: false, modifier: true })).toBeNull();
    expect(keyToAction('Escape', { editable: false, modifier: true })).toBeNull();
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
