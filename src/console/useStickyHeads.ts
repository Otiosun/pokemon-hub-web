import { type RefObject, useEffect } from 'react';

/** Folga entre o fim dos cabeçalhos presos e o item com cursor (a moldura vermelha inteira). */
const CURSOR_GAP_PX = 8;

/**
 * Cabeçalhos presos no topo da tela (`[data-sticky-head]`: abas da Box, faixa com recado), medidos de verdade (E4):
 * cada um ganha o `top` = soma das alturas dos de cima, e a tela do console ganha `scroll-padding-top` = altura de
 * todos + 8px — o cursor do d-pad (scrollIntoView) nunca para embaixo deles. `contentKey` refaz a medida quando o
 * conjunto muda (aba, recado aparecendo).
 */
export function useStickyHeads(sectionRef: RefObject<HTMLElement | null>, contentKey: string): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: a chave do conteúdo é o gatilho
  useEffect(() => {
    const section = sectionRef.current;
    const screen = document.getElementById('console-screen');
    if (!section || !screen) return;
    const heads = Array.from(section.querySelectorAll<HTMLElement>('[data-sticky-head]'));
    const measure = () => {
      let top = 0;
      for (const head of heads) {
        if (getComputedStyle(head).position !== 'sticky') continue;
        head.style.top = `${top}px`;
        top += head.offsetHeight;
      }
      screen.style.scrollPaddingTop = `${top + CURSOR_GAP_PX}px`;
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    for (const head of heads) observer?.observe(head);
    return () => {
      observer?.disconnect();
      screen.style.scrollPaddingTop = '';
    };
  }, [sectionRef, contentKey]);
}

/** Altura somada dos cabeçalhos presos dentro de `scope` (o diálogo desconta esse espaço, E4). */
export function stickyHeadsHeight(scope: ParentNode): number {
  let total = 0;
  for (const head of Array.from(scope.querySelectorAll<HTMLElement>('[data-sticky-head]'))) {
    if (getComputedStyle(head).position === 'sticky') total += head.offsetHeight;
  }
  return total;
}
