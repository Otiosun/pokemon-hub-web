import { describe, expect, it } from 'vitest';
import { createActionLatch } from './actionLatch';

describe('trava de ação (A + clique + Enter no mesmo tick)', () => {
  it('três gatilhos no mesmo tick fazem uma requisição só', async () => {
    const latch = createActionLatch();
    let requests = 0;
    const act = async () => {
      if (!latch.enter()) return;
      try {
        requests += 1;
        await Promise.resolve();
      } finally {
        latch.leave();
      }
    };
    await Promise.all([act(), act(), act()]);
    expect(requests).toBe(1);
  });

  it('depois de terminar (sucesso ou erro), a próxima ação entra', async () => {
    const latch = createActionLatch();
    expect(latch.enter()).toBe(true);
    expect(latch.busy).toBe(true);
    expect(latch.enter()).toBe(false);
    latch.leave();
    expect(latch.busy).toBe(false);
    expect(latch.enter()).toBe(true);
  });
});
