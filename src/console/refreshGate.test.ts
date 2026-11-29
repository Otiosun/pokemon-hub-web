import { describe, expect, it } from 'vitest';
import { createLatestRequestGate, createRefreshGate, REFRESH_LOCK_MS } from './refreshGate';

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

describe('createLatestRequestGate (respostas fora de ordem)', () => {
  it('não deixa uma resposta antiga sobrescrever a mais recente', async () => {
    const gate = createLatestRequestGate();
    const published: string[] = [];
    let resolveOld: (value: string) => void = () => undefined;
    const oldResponse = new Promise<string>((resolve) => {
      resolveOld = resolve;
    });
    const old = gate.begin();
    const pending = oldResponse.then((value) => {
      if (old()) published.push(value);
    });
    const latest = gate.begin();
    if (latest()) published.push('revogado');
    resolveOld('ativo');
    await pending;
    expect(published).toEqual(['revogado']);
  });

  it('invalida a consulta pendente no cleanup, mesmo após uma nova montagem', () => {
    const gate = createLatestRequestGate();
    const old = gate.begin();
    gate.invalidate();
    expect(old()).toBe(false);
    const next = gate.begin();
    expect(old()).toBe(false);
    expect(next()).toBe(true);
    gate.invalidate();
    expect(next()).toBe(false);
  });
});
