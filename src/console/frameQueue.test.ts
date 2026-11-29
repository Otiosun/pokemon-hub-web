import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import consoleShellSource from './ConsoleShell.tsx?raw';
import { createFrameQueue } from './frameQueue';
import fmSource from './screens/fm/FmScreen.tsx?raw';
import speciesStageSource from './screens/pokedex/SpeciesStage.tsx?raw';
import storeCartSource from './screens/store/StoreCart.tsx?raw';

describe('createFrameQueue (M4: quadros e esperas de uma vez cancelados ao desmontar)', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    // o Node não tem quadro: um quadro aqui é uma espera de 16 ms no relógio falso
    vi.stubGlobal('requestAnimationFrame', (run: () => void) => setTimeout(run, 16));
    vi.stubGlobal('cancelAnimationFrame', (id: ReturnType<typeof setTimeout>) => clearTimeout(id));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('roda o quadro e a espera normalmente', () => {
    const queue = createFrameQueue();
    const ran: string[] = [];
    queue.frame(() => ran.push('frame'));
    queue.later(() => ran.push('later'), 0);
    vi.advanceTimersByTime(20);
    expect(ran).toEqual(['later', 'frame']);
  });

  it('cancelAll cancela tudo o que ainda não rodou, de uma vez', () => {
    const queue = createFrameQueue();
    const ran: string[] = [];
    queue.frame(() => ran.push('a'));
    queue.frame(() => ran.push('b'));
    queue.later(() => ran.push('c'), 0);
    queue.cancelAll();
    vi.advanceTimersByTime(50);
    expect(ran).toEqual([]);
  });

  it('o que já rodou sai da fila (cancelAll depois não quebra)', () => {
    const queue = createFrameQueue();
    const ran: string[] = [];
    queue.frame(() => ran.push('a'));
    vi.advanceTimersByTime(20);
    queue.cancelAll();
    queue.frame(() => ran.push('b'));
    vi.advanceTimersByTime(20);
    expect(ran).toEqual(['a', 'b']);
  });
});

describe('M4: nenhum quadro de uma vez solto nas telas apontadas', () => {
  it('SpeciesStage, StoreCart e FmScreen usam a fila presa à montagem', () => {
    for (const source of [speciesStageSource, storeCartSource]) {
      expect(source).not.toMatch(/(?<![.\w])requestAnimationFrame\(/);
      expect(source).toContain('useFrameQueue()');
    }
    expect(fmSource).not.toMatch(/window\.setTimeout\(\(\) => latch\.leave\(\), 0\)/);
    expect(fmSource).toContain('useFrameQueue()');
  });

  it('ConsoleShell: o quadro depois do campo é cancelado ao desmontar', () => {
    expect(consoleShellSource).not.toContain(
      'const afterField = () => requestAnimationFrame(mark);',
    );
    expect(consoleShellSource).toMatch(/cancelAnimationFrame\(afterFieldFrame\)/);
  });
});
