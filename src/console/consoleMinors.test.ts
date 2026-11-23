import { describe, expect, it } from 'vitest';
import { chromeHintsKey, consoleHints, touchVisibleHints } from './consoleHints';
import { createSoundSetting } from './consolePrefs';
import { dialogPress, dialogStart, dialogTick, lineDone, splitShown } from './rotomLines';
import { isAudioActivation } from './sfx';

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => data.clear(),
    getItem: (key) => data.get(key) ?? null,
    key: (index) => Array.from(data.keys())[index] ?? null,
    removeItem: (key) => {
      data.delete(key);
    },
    setItem: (key, value) => {
      data.set(key, value);
    },
  };
}

describe('som: estado espelhado em memória (m1)', () => {
  it('sem storage (modo privado): desligado no começo, e ligar funciona', () => {
    const sound = createSoundSetting(() => null);
    expect(sound.get()).toBe(false);
    sound.set(true);
    expect(sound.get()).toBe(true);
    sound.set(false);
    expect(sound.get()).toBe(false);
  });

  it('storage que lança: a memória vale', () => {
    const throwing = {
      getItem() {
        throw new Error('SecurityError');
      },
      setItem() {
        throw new Error('QuotaExceeded');
      },
    } as unknown as Storage;
    const sound = createSoundSetting(() => throwing);
    sound.set(true);
    expect(sound.get()).toBe(true);
  });

  it('com storage: lê o salvo e grava a mudança', () => {
    const storage = memoryStorage();
    storage.setItem('pokemon-beyond:console-sound', 'on');
    const sound = createSoundSetting(() => storage);
    expect(sound.get()).toBe(true);
    sound.set(false);
    expect(storage.getItem('pokemon-beyond:console-sound')).toBe('off');
    expect(sound.get()).toBe(false);
  });
});

describe('desbloqueio do áudio só com ativação de verdade (m2)', () => {
  it('com a API userActivation: vale só o isActive', () => {
    expect(isAudioActivation({ type: 'keydown', key: 'Enter', userActivation: true })).toBe(true);
    expect(isAudioActivation({ type: 'keydown', key: 'Escape', userActivation: false })).toBe(false);
    expect(isAudioActivation({ type: 'click', key: '', userActivation: false })).toBe(false);
  });

  it('sem a API: click, pointerup e keyup (menos Escape); nunca pointerdown/keydown', () => {
    for (const type of ['click', 'pointerup', 'keyup']) {
      expect(isAudioActivation({ type, key: 'Enter', userActivation: undefined })).toBe(true);
    }
    expect(isAudioActivation({ type: 'keyup', key: 'Escape', userActivation: undefined })).toBe(false);
    expect(isAudioActivation({ type: 'pointerdown', key: '', userActivation: undefined })).toBe(false);
    expect(isAudioActivation({ type: 'keydown', key: 'Enter', userActivation: undefined })).toBe(false);
  });
});

describe('dicas comparadas por chave estável (m4)', () => {
  it('as mesmas dicas montadas de novo dão a mesma chave', () => {
    const a = consoleHints(['✚', 'escolher'], ['A', 'abrir']);
    const b = consoleHints(['✚', 'escolher'], ['A', 'abrir']);
    expect(a).not.toBe(b);
    expect(chromeHintsKey(a)).toBe(chromeHintsKey(b));
  });

  it('dicas diferentes dão chaves diferentes; sem dicas = undefined', () => {
    expect(chromeHintsKey(consoleHints(['A', 'abrir']))).not.toBe(chromeHintsKey(consoleHints(['B', 'voltar'])));
    expect(chromeHintsKey(undefined)).toBeUndefined();
    expect(chromeHintsKey('B voltar')).toBe('B voltar');
  });
});

describe('Rotom fatia por código, não por unidade UTF-16 (m7)', () => {
  const LINES = ['Oi 😀!'] as const;

  it('a fala conta letras de verdade (o emoji é uma letra)', () => {
    let state = dialogStart(LINES, false);
    let ticks = 0;
    while (!lineDone(state, LINES)) {
      state = dialogTick(state, LINES);
      ticks += 1;
    }
    expect(ticks).toBe(5);
  });

  it('nenhuma fatia corta o emoji no meio', () => {
    for (let shown = 0; shown <= 5; shown += 1) {
      const [head, rest] = splitShown(LINES[0], shown);
      expect(head + rest).toBe(LINES[0]);
      expect(head).not.toMatch(/[\uD800-\uDBFF]$/);
    }
    expect(splitShown(LINES[0], 4)).toEqual(['Oi 😀', '!']);
  });

  it('A completa a fala inteira, com o emoji', () => {
    const result = dialogPress(dialogStart(LINES, false), LINES, false);
    expect(splitShown(LINES[0], result.state.shown)).toEqual([LINES[0], '']);
  });
});

describe('dicas só do celular nunca saem como direcional (R8)', () => {
  it('✚ com "touch" fica no celular (não é is-dpad)', () => {
    const nodes = consoleHints(['✚', 'espécie', 'touch'], ['◀ ▶', 'espécie']) as {
      props: { className: string };
    }[];
    expect(nodes[0]?.props.className).toBe('cs-hint is-touch');
    expect(nodes[1]?.props.className).toBe('cs-hint is-dpad');
  });
  it('▼ é direcional', () => {
    const nodes = consoleHints(['▼', 'dados']) as { props: { className: string } }[];
    expect(nodes[0]?.props.className).toBe('cs-hint is-dpad');
  });
});

describe('dica só do computador (M5)', () => {
  it('"desk" some no celular e não é direcional', () => {
    const nodes = consoleHints(['B', 'voltar', 'touch'], ['B', 'voltar', 'desk']) as {
      key: string;
      props: { className: string };
    }[];
    expect(nodes[0]?.props.className).toBe('cs-hint is-touch');
    expect(nodes[1]?.props.className).toBe('cs-hint is-desk');
    expect(nodes[0]?.key).not.toBe(nodes[1]?.key);
  });
  it('no celular aparecem as duas primeiras que não são direcional nem do computador', () => {
    expect(
      touchVisibleHints([
        ['✚', 'espécie', 'touch'],
        ['◀ ▶', 'espécie'],
        ['B', 'voltar', 'touch'],
        ['A', 'girar'],
        ['B', 'voltar', 'desk'],
      ]).map(([key]) => key),
    ).toEqual(['✚', 'B']);
  });
});
