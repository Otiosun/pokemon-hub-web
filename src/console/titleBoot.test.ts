import { describe, expect, it } from 'vitest';
import { TITLE_SEEN_KEY } from './titleGate';
import { markTitleSeen, readTitleSeen, titleSteps } from './titleBoot';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

const broken = {
  getItem() {
    throw new Error('bloqueado');
  },
  setItem() {
    throw new Error('bloqueado');
  },
} as unknown as Storage;

describe('boot da tela-título', () => {
  it('lê e grava a marca de "já vi" na sessão', () => {
    const storage = memoryStorage();
    expect(readTitleSeen(storage)).toBe(false);
    markTitleSeen(storage);
    expect(storage.getItem(TITLE_SEEN_KEY)).toBe('1');
    expect(readTitleSeen(storage)).toBe(true);
  });

  it('sem armazenamento (modo privado) segue sem erro', () => {
    expect(readTitleSeen(null)).toBe(false);
    expect(readTitleSeen(broken)).toBe(false);
    expect(() => markTitleSeen(null)).not.toThrow();
    expect(() => markTitleSeen(broken)).not.toThrow();
  });

  it('sequência completa: flash, logo caindo, rota', () => {
    expect(titleSteps(false)).toEqual([
      { phase: 'flash', ms: 1100 },
      { phase: 'logo', ms: 1700 },
    ]);
  });

  it('movimento reduzido: só o fade de 200ms', () => {
    expect(titleSteps(true)).toEqual([{ phase: 'fade', ms: 200 }]);
  });
});
