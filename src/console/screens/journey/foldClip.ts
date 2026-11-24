import { type RefObject, useEffect } from 'react';

type Span = { top: number; bottom: number };

/** A dobra da tela: o topo do pé preso (PERFIL), ou o fim da parte visível da tela. */
export function foldLine({
  screenBottom,
  stickyFootTop,
}: {
  screenBottom: number;
  stickyFootTop: number | null;
}): number {
  return stickyFootTop ?? screenBottom;
}

/**
 * Quais itens atravessam a dobra (começam acima dela e terminam abaixo: um cartão sem base) ou, com `top`, a borda
 * de cima da tela (um cartão sem topo).
 */
export function foldCuts(items: readonly Span[], fold: number, top = -Infinity): boolean[] {
  const crosses = (item: Span, line: number) => item.top < line - 0.5 && item.bottom > line + 0.5;
  return items.map((item) => crosses(item, fold) || crosses(item, top));
}

/**
 * Lista do console sem lasca na dobra (r3, arte 3): o item que a dobra cortaria (uma linha do PERFIL sobre a máscara
 * do pé, o VS da batalha sob a barra de dicas, a fala do Rotom saindo pelo alto) sai da vista com `data-fold-cut` até a rolagem mostrá-lo inteiro.
 * A tela mostra só itens inteiros, como as listas dos jogos de bolso; o ▼ da barra continua avisando que há mais.
 * O pé preso é o `[data-fold-foot]` com `position: sticky`; sem ele, a dobra é o fim da tela.
 */
export function useFoldClip(rootRef: RefObject<HTMLElement | null>, selector: string): void {
  useEffect(() => {
    const root = rootRef.current;
    const screen = root?.closest<HTMLElement>('#console-screen');
    if (!root || !screen) return;
    let frame = 0;
    const run = () => {
      frame = 0;
      const view = screen.getBoundingClientRect();
      const viewTop = view.top + screen.clientTop;
      const foot = root.querySelector<HTMLElement>('[data-fold-foot]');
      const sticky = foot && getComputedStyle(foot).position === 'sticky';
      const fold = foldLine({
        screenBottom: viewTop + screen.clientHeight,
        stickyFootTop: sticky ? foot.getBoundingClientRect().top : null,
      });
      const items = Array.from(root.querySelectorAll<HTMLElement>(selector));
      const cuts = foldCuts(
        items.map((el) => el.getBoundingClientRect()),
        fold,
        viewTop,
      );
      items.forEach((el, i) => {
        if (cuts[i]) el.setAttribute('data-fold-cut', '');
        else el.removeAttribute('data-fold-cut');
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(run);
    };
    run();
    screen.addEventListener('scroll', schedule, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    observer?.observe(screen);
    observer?.observe(root);
    return () => {
      screen.removeEventListener('scroll', schedule);
      observer?.disconnect();
      if (frame) cancelAnimationFrame(frame);
      for (const el of root.querySelectorAll(selector)) el.removeAttribute('data-fold-cut');
    };
  }, [rootRef, selector]);
}
