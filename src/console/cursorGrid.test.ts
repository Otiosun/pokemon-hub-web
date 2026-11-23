import { describe, expect, it } from 'vitest';
import { nextCursorIndex } from './cursorGrid';

describe('nextCursorIndex', () => {
  it('move na horizontal sem atravessar a borda', () => {
    expect(nextCursorIndex(0, 'right', 10, 2)).toBe(1);
    expect(nextCursorIndex(1, 'right', 10, 2)).toBe(1);
    expect(nextCursorIndex(1, 'left', 10, 2)).toBe(0);
    expect(nextCursorIndex(0, 'left', 10, 2)).toBe(0);
  });
  it('move na vertical', () => {
    expect(nextCursorIndex(0, 'down', 10, 2)).toBe(2);
    expect(nextCursorIndex(8, 'down', 10, 2)).toBe(8);
    expect(nextCursorIndex(9, 'down', 11, 2)).toBe(10);
    expect(nextCursorIndex(3, 'down', 5, 2)).toBe(4);
    expect(nextCursorIndex(0, 'up', 10, 2)).toBe(0);
    expect(nextCursorIndex(2, 'up', 10, 2)).toBe(0);
  });
  it('não passa do último item na horizontal', () => {
    expect(nextCursorIndex(4, 'right', 5, 2)).toBe(4);
  });
  it('lista vazia devolve -1', () => {
    expect(nextCursorIndex(0, 'left', 0, 2)).toBe(-1);
  });
});
