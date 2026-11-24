import { useEffect, useState } from 'react';

/** Largura da tela do console a partir da qual ela é "larga" (celular deitado e computador). */
export const WIDE_SCREEN_PX = 440;

/**
 * A tela do console é larga (≥ 440px)? Guarda só o booleano (X6): o ResizeObserver não redesenha a tela a cada
 * pixel, só quando ela cruza o limite.
 */
export function useWideScreen(): boolean {
  const [wide, setWide] = useState(false);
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
