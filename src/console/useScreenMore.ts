import { type RefObject, useEffect, useState } from 'react';

/**
 * Há conteúdo da tela do console abaixo do rodapé de dicas? (o ▼ de canto, como a ficha; arte r2 item 9).
 * Olha a rolagem de #console-screen e o tamanho do conteúdo (`contentRef`); recalcula um quadro depois de cada
 * mudança. `contentKey` muda quando a tela troca de conteúdo (aba, sub-tela) e refaz a ligação.
 */
export function useScreenMore(
  contentRef: RefObject<HTMLElement | null>,
  contentKey: string,
  /** O que rola: a tela do console (as páginas) ou o papel do MENU (`hub-global-menu`, a BEYOND FM). */
  scrollerId = 'console-screen',
): boolean {
  const [more, setMore] = useState(false);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a chave do conteúdo é o gatilho
  useEffect(() => {
    const screen = document.getElementById(scrollerId);
    const content = contentRef.current;
    // sem o conteúdo (sub-tela FILTROS, esqueleto, NADA ACHADO): nada a rolar, o ▼ de antes sai (I2)
    if (!screen || !content) {
      setMore(false);
      return;
    }
    let frame = 0;
    const check = () => setMore(screen.scrollTop + screen.clientHeight < screen.scrollHeight - 8);
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(check);
    };
    check();
    screen.addEventListener('scroll', schedule, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(screen);
    observer?.observe(content);
    return () => {
      cancelAnimationFrame(frame);
      screen.removeEventListener('scroll', schedule);
      observer?.disconnect();
    };
  }, [contentRef, contentKey, scrollerId]);
  return more;
}
