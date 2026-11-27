import { useEffect, useState } from 'react';

/** Largura da tela do console a partir da qual ela é "larga" (celular deitado e computador). */
export const WIDE_SCREEN_PX = 440;

/**
 * Antes de a tela do console existir (a 1ª montagem), a janela responde pela mesma faixa: a tela de 440px vem de uma
 * janela de ~520px (a moldura come o resto). O ResizeObserver acerta logo depois, se for o caso.
 */
export const WIDE_SCREEN_QUERY = '(min-width: 520px)';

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

function readWideScreen(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  return initialWideScreen({
    screen: document.getElementById('console-screen'),
    matches:
      typeof window.matchMedia === 'function' ? (query) => window.matchMedia(query).matches : null,
  });
}

/**
 * A tela do console é larga (≥ 440px)? Guarda só o booleano (X6): o ResizeObserver não redesenha a tela a cada
 * pixel, só quando ela cruza o limite. Começa com o valor certo (sem piscar no 1º quadro).
 */
export function useWideScreen(): boolean {
  const [wide, setWide] = useState(readWideScreen);
  useEffect(() => {
    const screen = document.getElementById('console-screen');
    if (!screen) return;
    const check = () => setWide(screen.clientWidth >= WIDE_SCREEN_PX);
    check();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(check);
    observer.observe(screen);
    return () => observer.disconnect();
  }, []);
  return wide;
}
