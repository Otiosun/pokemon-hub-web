import { type RefObject, useLayoutEffect } from 'react';

/** Folga entre o fim dos cabeçalhos presos e o item com cursor (a moldura vermelha inteira). */
const CURSOR_GAP_PX = 8;
/** O filete de baixo desenhado no prolongamento do recado (box-shadow de 3px). */
const OVERHANG_EDGE_PX = 3;

function consoleScreenOf(section: HTMLElement): HTMLElement | null {
  return section.closest<HTMLElement>('#console-screen') ?? document.getElementById('console-screen');
}

/**
 * Mede agora os cabeçalhos presos (`[data-sticky-head]`) da seção: cada um ganha o `top` = soma das alturas dos de
 * cima e a tela do console ganha `scroll-padding-top` = altura de todos + 8px. Quem vai levar o cursor a um item
 * logo depois de um desenho (o cursor pendente da Box e do Time) chama antes do `focusCursor` (F2): o
 * `scrollIntoView` usa a folga certa, nunca a de antes do recado.
 */
export function measureStickyHeads(section: HTMLElement | null): void {
  if (!section) return;
  const screen = consoleScreenOf(section);
  if (!screen) return;
  let top = 0;
  // até onde os presos cobrem a tela: o prolongamento do recado longo (`data-sticky-overhang`, por cima da grade)
  // também conta — o cursor nunca para embaixo dele
  let reach = 0;
  for (const head of Array.from(section.querySelectorAll<HTMLElement>('[data-sticky-head]'))) {
    if (getComputedStyle(head).position !== 'sticky') continue;
    head.style.top = `${top}px`;
    const box = head.getBoundingClientRect();
    let bottom = head.offsetHeight;
    for (const overhang of Array.from(head.querySelectorAll<HTMLElement>('[data-sticky-overhang]'))) {
      bottom = Math.max(bottom, Math.ceil(overhang.getBoundingClientRect().bottom - box.top) + OVERHANG_EDGE_PX);
    }
    reach = Math.max(reach, top + bottom);
    top += head.offsetHeight;
  }
  screen.style.scrollPaddingTop = `${Math.max(top, reach) + CURSOR_GAP_PX}px`;
}

/**
 * Cabeçalhos presos no topo da tela (`[data-sticky-head]`: abas da Box, faixa com recado), medidos de verdade (E4)
 * antes da pintura (F2: layout effect — a faixa presa nunca pinta um quadro com `top: 0` por baixo das abas, e os
 * efeitos de cursor da tela já encontram a folga nova). `contentKey` refaz a medida quando o conjunto muda (aba,
 * recado aparecendo); um ResizeObserver mede de novo quando um deles muda de altura.
 */
export function useStickyHeads(sectionRef: RefObject<HTMLElement | null>, contentKey: string): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: a chave do conteúdo é o gatilho
  useLayoutEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const screen = consoleScreenOf(section);
    if (!screen) return;
    const measure = () => measureStickyHeads(section);
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    for (const head of Array.from(section.querySelectorAll<HTMLElement>('[data-sticky-head], [data-sticky-overhang]'))) {
      observer?.observe(head);
    }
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
