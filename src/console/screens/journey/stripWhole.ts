import { type RefObject, useEffect } from 'react';
import { anchoredDialogOf } from '../../useConsoleInput';

type Span = { top: number; bottom: number };

/** Folga do cursor (a moldura vermelha inteira), a mesma da casca. */
const GAP_PX = 8;

/**
 * Para onde rolar depois que o cursor rolou a tela, para a faixa de contadores não ficar fatiada sob a barra de título
 * (r4 D2): ela fica inteira à vista ou toda fora. Subindo, prefere mostrá-la; descendo, prefere tirá-la; nas duas,
 * o item com cursor continua inteiro (8px de folga, acima do pé preso). Sem opção boa, a rolagem fica como está.
 * Retângulos em coordenadas da janela; devolve o novo `scrollTop`.
 */
export function stripSnap({
  viewTop,
  viewBottom,
  bottomLimit = viewBottom,
  scrollTop,
  strip,
  item,
  dir,
}: {
  viewTop: number;
  viewBottom: number;
  bottomLimit?: number;
  scrollTop: number;
  strip: Span;
  item: Span;
  dir: number;
}): number {
  if (strip.bottom <= viewTop + 0.5 || strip.top >= viewTop - 0.5) return scrollTop;
  // onde a faixa começa no conteúdo: mostrá-la deixa 8px de papel em cima (ou volta ao alto, se for logo ali)
  const stripStart = scrollTop + strip.top - viewTop;
  const reveal = Math.max(0, stripStart - GAP_PX) < GAP_PX ? 0 : stripStart - GAP_PX;
  const hide = scrollTop + strip.bottom - viewTop;
  const fits = (next: number) => {
    const shift = next - scrollTop;
    return (
      item.top - shift >= viewTop + GAP_PX - 0.5 &&
      item.bottom - shift <= bottomLimit - GAP_PX + 0.5
    );
  };
  const order = dir < 0 ? [reveal, hide] : [hide, reveal];
  return order.find(fits) ?? scrollTop;
}

/**
 * Liga o `stripSnap` à tela: depois de cada rolagem feita pelo cursor (o foco muda e a tela rola), acerta a faixa.
 * A rolagem livre (roda, dedo) não é tocada. A faixa presa (`position: sticky`) já fica inteira e fica de fora.
 */
export function useStripWhole(rootRef: RefObject<HTMLElement | null>, key: string): void {
  // biome-ignore lint/correctness/useExhaustiveDependencies: a chave (a sub-tela) é o gatilho
  useEffect(() => {
    const root = rootRef.current;
    const screen = root?.closest<HTMLElement>('#console-screen');
    if (!root || !screen) return;
    let frame = 0;
    const snap = (item: HTMLElement, dir: number) => {
      const strip = root.querySelector<HTMLElement>('.cs-strip');
      if (!strip || !item.isConnected || getComputedStyle(strip).position === 'sticky') return;
      const view = screen.getBoundingClientRect();
      const viewTop = view.top + screen.clientTop;
      const foot = root.querySelector<HTMLElement>('.journey-edit-foot');
      const footSticky = foot && getComputedStyle(foot).position === 'sticky';
      const next = stripSnap({
        viewTop,
        viewBottom: viewTop + screen.clientHeight,
        ...(footSticky ? { bottomLimit: foot.getBoundingClientRect().top } : {}),
        scrollTop: screen.scrollTop,
        strip: strip.getBoundingClientRect(),
        item: item.getBoundingClientRect(),
        dir,
      });
      if (next !== screen.scrollTop) screen.scrollTop = next;
    };
    // r5 E8: com o Tab nativo o navegador rola ao focar antes do `focusin`: a rolagem de antes é guardada no keydown
    let tabBefore: number | null = null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      tabBefore = screen.scrollTop;
      // o foco do Tab chega na mesma volta do evento; sem foco novo, a medida não vale para depois
      window.setTimeout(() => {
        tabBefore = null;
      }, 0);
    };
    const onFocus = (event: FocusEvent) => {
      const item = event.target as HTMLElement | null;
      const saved = tabBefore;
      tabBefore = null;
      // code-r5 M2: o foco numa doca do PERFIL (diálogo ancorado) não rola junto com o conteúdo: fica de fora
      if (!item || !root.contains(item) || anchoredDialogOf(item)) return;
      const before = saved ?? screen.scrollTop;
      if (frame) cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        frame = 0;
        const after = screen.scrollTop;
        if (after !== before) snap(item, Math.sign(after - before));
      });
    };
    // a sub-tela nova já nasce com o cursor (posto antes deste efeito): acerta a faixa uma vez, preferindo mostrá-la
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== root && root.contains(active)) {
      frame = requestAnimationFrame(() => {
        frame = 0;
        snap(active, -1);
      });
    }
    screen.addEventListener('focusin', onFocus);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      screen.removeEventListener('focusin', onFocus);
      document.removeEventListener('keydown', onKeyDown, true);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [rootRef, key]);
}
