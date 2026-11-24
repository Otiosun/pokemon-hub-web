import { describe, expect, it } from 'vitest';
import { createRefreshGate, REFRESH_LOCK_MS } from './refreshGate';

describe('createRefreshGate (G19: focus + visibilitychange = uma recarga)', () => {
  it('o primeiro gatilho passa; o segundo dentro da trava, não', () => {
    const gate = createRefreshGate();
    expect(gate.pass(5000)).toBe(true);
    expect(gate.pass(5004)).toBe(false);
    expect(gate.pass(5000 + REFRESH_LOCK_MS - 1)).toBe(false);
  });

  it('passada a trava, passa de novo', () => {
    const gate = createRefreshGate(1000);
    expect(gate.pass(0)).toBe(true);
    expect(gate.pass(1000)).toBe(true);
  });

  it('a trava é de cerca de 1 s', () => {
    expect(REFRESH_LOCK_MS).toBe(1000);
  });
});
