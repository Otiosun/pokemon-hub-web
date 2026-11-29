import { useEffect, useRef } from 'react';

/** Quadros (`requestAnimationFrame`) e esperas (`setTimeout`) de uma vez que se cancelam juntos. */
export type FrameQueue = {
  frame: (run: () => void) => void;
  later: (run: () => void, ms: number) => void;
  cancelAll: () => void;
};

export function createFrameQueue(): FrameQueue {
  const frames = new Set<number>();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  return {
    frame(run) {
      const id = requestAnimationFrame(() => {
        frames.delete(id);
        run();
      });
      frames.add(id);
    },
    later(run, ms) {
      const id = setTimeout(() => {
        timers.delete(id);
        run();
      }, ms);
      timers.add(id);
    },
    cancelAll() {
      for (const id of frames) cancelAnimationFrame(id);
      for (const id of timers) clearTimeout(id);
      frames.clear();
      timers.clear();
    },
  };
}

/** A fila presa à montagem do componente: ao desmontar, tudo o que ainda não rodou é cancelado de uma vez. */
export function useFrameQueue(): FrameQueue {
  const ref = useRef<FrameQueue | null>(null);
  if (!ref.current) ref.current = createFrameQueue();
  const queue = ref.current;
  useEffect(() => () => queue.cancelAll(), [queue]);
  return queue;
}
