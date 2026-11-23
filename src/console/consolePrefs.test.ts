import { describe, expect, it } from 'vitest';
import {
  SKINS,
  cycleSkin,
  LETTERS_KEY,
  readLettersOn,
  readSkin,
  readSoundOn,
  safeStorage,
  writeLettersOn,
  writeSkin,
  writeSoundOn,
} from './consolePrefs';

function memoria(inicial: Record<string, string> = {}): Storage {
  const m = new Map(Object.entries(inicial));
  return {
    get length() {
      return m.size;
    },
    clear: () => m.clear(),
    getItem: (k: string) => m.get(k) ?? null,
    key: (i: number) => [...m.keys()][i] ?? null,
    removeItem: (k: string) => {
      m.delete(k);
    },
    setItem: (k: string, v: string) => {
      m.set(k, String(v));
    },
  };
}

const quebrado = {
  getItem() {
    throw new Error('x');
  },
  setItem() {
    throw new Error('x');
  },
} as unknown as Storage;

describe('consolePrefs', () => {
  it('sem armazenamento usa skin Kanto e som desligado', () => {
    expect(readSkin(null)).toBe('kanto');
    expect(readSkin(quebrado)).toBe('kanto');
    expect(readSoundOn(null)).toBe(false);
    expect(readSoundOn(quebrado)).toBe(false);
    expect(() => writeSkin(quebrado, 'sombra')).not.toThrow();
    expect(() => writeSoundOn(quebrado, true)).not.toThrow();
    expect(() => writeSkin(null, 'sombra')).not.toThrow();
  });
  it('valor inválido volta ao padrão', () => {
    expect(readSkin(memoria({ 'pokemon-beyond:console-skin': 'nada' }))).toBe('kanto');
  });
  it('grava e lê skin e som', () => {
    const s = memoria();
    writeSkin(s, 'mare');
    writeSoundOn(s, true);
    expect(readSkin(s)).toBe('mare');
    expect(readSoundOn(s)).toBe(true);
    writeSoundOn(s, false);
    expect(readSoundOn(s)).toBe(false);
  });
  it('cicla as skins', () => {
    expect(cycleSkin('perola', 1)).toBe('kanto');
    expect(cycleSkin('kanto', -1)).toBe('perola');
    expect(cycleSkin('kanto', 1)).toBe('pikachu');
  });
  it('lista as seis skins com nomes', () => {
    expect(SKINS.map((s) => s.name)).toEqual(['Kanto (clássica)', 'Pikachu', 'Sombra', 'Maré', 'Champion Neon', 'Pérola']);
  });
  it('safeStorage não lança fora do navegador', () => {
    expect(() => safeStorage('local')).not.toThrow();
  });
});

describe('atalhos de letra', () => {
  it('começam ligados e guardam a escolha em pokemon-beyond:console-letters', () => {
    const s = memoria();
    expect(LETTERS_KEY).toBe('pokemon-beyond:console-letters');
    expect(readLettersOn(s)).toBe(true);
    writeLettersOn(s, false);
    expect(s.getItem(LETTERS_KEY)).toBe('off');
    expect(readLettersOn(s)).toBe(false);
    writeLettersOn(s, true);
    expect(readLettersOn(s)).toBe(true);
  });

  it('sem armazenamento (modo privado) ficam ligados e não quebram', () => {
    expect(readLettersOn(null)).toBe(true);
    expect(readLettersOn(quebrado)).toBe(true);
    expect(() => writeLettersOn(quebrado, false)).not.toThrow();
  });
});
