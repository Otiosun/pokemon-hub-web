import { describe, expect, it } from 'vitest';
import { TITLE_SEEN_KEY } from './titleGate';
import shell from './ConsoleShell.tsx?raw';
import title from './screens/TitleScreen.tsx?raw';
import {
  isTitlePending,
  markTitleSeen,
  readTitleSeen,
  setTitlePending,
  titleBootPress,
  titlePress,
  titleSteps,
} from './titleBoot';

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

  it('durante a tela-título só A, START e a skin agem', () => {
    expect(titlePress('a')).toBe('start');
    expect(titlePress('start')).toBe('start');
    expect(titlePress('skin')).toBe('pass');
    for (const action of ['up', 'down', 'left', 'right', 'b', 'select'] as const) {
      expect(titlePress(action)).toBe('ignore');
    }
    expect(shell).toContain('titlePress(action)');
  });

  it('segundo A/START durante o logo pula para o fim; no flash e no fade não faz nada', () => {
    expect(titleBootPress({ started: false, phase: 'idle' })).toBe('start');
    expect(titleBootPress({ started: true, phase: 'logo' })).toBe('skip');
    expect(titleBootPress({ started: true, phase: 'flash' })).toBe('ignore');
    expect(titleBootPress({ started: true, phase: 'fade' })).toBe('ignore');
    expect(titleBootPress({ started: true, phase: 'idle' })).toBe('ignore');
  });

  it('marcar como visto tira a pendência (a casca remontada não mostra o título de novo)', () => {
    setTitlePending(true);
    markTitleSeen(null);
    expect(isTitlePending()).toBe(false);
  });

  it('marca o título como visto assim que a sequência começa', () => {
    const start = title.slice(title.indexOf('const start = useCallback'));
    expect(start.indexOf('markTitleSeen(')).toBeGreaterThan(-1);
    expect(start.indexOf('markTitleSeen(')).toBeLessThan(start.indexOf('titleSteps('));
  });

  it('movimento reduzido: a tampa não abre (sem perspective num ancestral da tela)', () => {
    expect(shell).toMatch(/useState\(\s*\(\) => titleOn && !prefersReducedMotion\(\)/);
  });
});
