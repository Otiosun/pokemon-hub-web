import { useEffect, useRef } from 'react';

/** Trava entre dois gatilhos de recarga (voltar à aba dispara `focus` e `visibilitychange` quase juntos, G19). */
export const REFRESH_LOCK_MS = 1000;

/** Um portão de recarga: o primeiro gatilho passa; outro dentro da trava não passa. */
export function createRefreshGate(lockMs = REFRESH_LOCK_MS) {
  let last = Number.NEGATIVE_INFINITY;
  return {
    pass(now: number): boolean {
      if (now - last < lockMs) return false;
      last = now;
      return true;
    },
  };
}

/**
 * Recarrega quando o jogador volta à página (foco da janela ou a aba visível de novo), uma vez só por volta: os
 * dois eventos chegam juntos e o portão deixa passar só o primeiro (G19). Com a aba escondida, nada.
 */
export function useRefreshOnReturn(onReturn: () => void): void {
  const callback = useRef(onReturn);
  callback.current = onReturn;
  useEffect(() => {
    const gate = createRefreshGate();
    const trigger = () => {
      if (document.visibilityState !== 'visible') return;
      if (gate.pass(performance.now())) callback.current();
    };
    window.addEventListener('focus', trigger);
    document.addEventListener('visibilitychange', trigger);
    return () => {
      window.removeEventListener('focus', trigger);
      document.removeEventListener('visibilitychange', trigger);
    };
  }, []);
}

/** Um relógio que bate a cada `ms` só com a aba visível (G19); ao voltar a ficar visível, bate na hora. */
export function useVisibleClock(ms: number, onTick: () => void): void {
  const callback = useRef(onTick);
  callback.current = onTick;
  useEffect(() => {
    let timer: number | null = null;
    const start = () => {
      if (timer !== null || document.visibilityState !== 'visible') return;
      timer = window.setInterval(() => callback.current(), ms);
    };
    const stop = () => {
      if (timer === null) return;
      window.clearInterval(timer);
      timer = null;
    };
    const sync = () => {
      if (document.visibilityState === 'visible') start();
      else stop();
    };
    start();
    document.addEventListener('visibilitychange', sync);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [ms]);
}

/** Só a consulta mais recente pode publicar o resultado; desmontar invalida todas as pendentes. */
export function createLatestRequestGate() {
  let generation = 0;
  return {
    begin(): () => boolean {
      const request = ++generation;
      return () => request === generation;
    },
    invalidate(): void {
      generation += 1;
    },
  };
}
