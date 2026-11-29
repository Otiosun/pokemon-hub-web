import { describe, expect, it } from 'vitest';
import { createSfx, type SfxName } from './sfx';

let criados = 0;
const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {}, value: 0 });
class FakeCtx {
  currentTime = 0;
  state = 'running';
  destination = {};
  constructor() {
    criados++;
  }
  resume() {
    return Promise.resolve();
  }
  createOscillator() {
    return { type: 'square', frequency: param(), connect: (d: unknown) => d, start() {}, stop() {} };
  }
  createGain() {
    return { gain: param(), connect: (d: unknown) => d };
  }
}

describe('sfx', () => {
  it('só cria o contexto depois do gesto e com o som ligado', () => {
    criados = 0;
    const s = createSfx({ AudioContextCtor: FakeCtx as never, soundOn: () => true });
    s.play('cursor');
    expect(criados).toBe(0);
    s.unlock();
    s.play('cursor');
    expect(criados).toBe(1);
    const nomes: SfxName[] = ['cursor', 'select', 'back', 'error', 'start', 'boot', 'skin', 'page'];
    for (const n of nomes) s.play(n);
    s.play('inexistente' as SfxName);
    expect(criados).toBe(1);
  });

  it('som desligado não cria contexto', () => {
    criados = 0;
    const mudo = createSfx({ AudioContextCtor: FakeCtx as never, soundOn: () => false });
    mudo.unlock();
    mudo.play('select');
    expect(criados).toBe(0);
  });

  it('sem AudioContext não quebra', () => {
    const semAudio = createSfx({ AudioContextCtor: undefined, soundOn: () => true });
    expect(() => {
      semAudio.unlock();
      semAudio.play('error');
    }).not.toThrow();
  });
});
