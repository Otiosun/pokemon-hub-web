import { useEffect, useState } from 'react';
import { useMediaQuery } from './useMediaQuery';

/** Largura da tela do console a partir da qual ela é "larga" (celular deitado e computador). */
export const WIDE_SCREEN_PX = 440;

/**
 * Antes de a tela do console existir (a 1ª montagem), a janela responde pelos arranjos da casca (console.css), medidos
 * de 1 em 1px (A21): o computador; o deitado baixo (< 520px de altura) a partir de 786px; o resto a partir de 542px —
 * a largura em que a tela passa de 440px em qualquer altura. O ResizeObserver acerta logo depois, se for o caso.
 */
export const WIDE_SCREEN_QUERY =
  '(min-width: 900px) and (min-height: 520px), (min-width: 786px) and (max-height: 519px), (min-width: 542px) and (min-height: 520px)';

/**
 * O valor do 1º quadro (portão r2 da etapa 6, M2): mede a tela do console se ela já existe; senão pergunta à janela;
 * sem janela (servidor, testes), estreita. Assim o pc não pisca o título estreito antes do largo.
 */
export function initialWideScreen(env: {
  screen: { clientWidth: number } | null;
  matches: ((query: string) => boolean) | null;
}): boolean {
  if (env.screen) return env.screen.clientWidth >= WIDE_SCREEN_PX;
  return env.matches ? env.matches(WIDE_SCREEN_QUERY) : false;
}

/** A tela do console já montada, medida (null antes dela existir ou sem documento). */
function measuredWide(): boolean | null {
  if (typeof document === 'undefined') return null;
  const screen = document.getElementById('console-screen');
  return screen ? initialWideScreen({ screen, matches: null }) : null;
}

/**
 * A tela do console é larga (≥ 440px)? Guarda só o booleano (X6): o ResizeObserver não redesenha a tela a cada
 * pixel, só quando ela cruza o limite. Começa com o valor certo (sem piscar no 1º quadro): a tela medida, ou a janela
 * pelo `useMediaQuery` enquanto a tela ainda não existe.
 */
export function useWideScreen(): boolean {
  const byWindow = useMediaQuery(WIDE_SCREEN_QUERY);
  const [measured, setMeasured] = useState(measuredWide);
  useEffect(() => {
    const screen = document.getElementById('console-screen');
    if (!screen) return;
    const check = () => setMeasured(screen.clientWidth >= WIDE_SCREEN_PX);
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(check);
    observer.observe(screen);
    return () => observer.disconnect();
  }, []);
  return measured ?? byWindow;
}
