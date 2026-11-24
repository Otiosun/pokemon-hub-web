import { type KeyboardEvent, type RefObject, useEffect, useRef } from 'react';
import { dialogAccepts, trapTab } from './dialogGuard';
import { stickyHeadsHeight } from './useStickyHeads';
import { focusCursor } from './useConsoleInput';

/** Respiro entre o diálogo e a borda da tela do console (a moldura do cursor e a sombra cabem). */
const ROOM_GAP_PX = 20;
/** Doca com teto: folga entre a faixa e o topo do menu, o pé da doca (bottom: 8px) e o menor menu útil. */
const CEILING_GAP_PX = 4;
const DOCK_BOTTOM_PX = 8;
const MIN_CEILING_ROOM_PX = 100;
/** Docas presas no pé da tela: o diálogo já nasce à vista, a tela não rola. */
const DOCKS = '.box-choose-dock, .team-choose-dock, .journey-edit-dock';

/** O diálogo está inteiro dentro da parte visível da área que rola (com 8px de folga para a moldura)? */
function insideView(dialog: HTMLElement, scroller: HTMLElement): boolean {
  const box = dialog.getBoundingClientRect();
  const view = scroller.getBoundingClientRect();
  return box.top >= view.top + stickyHeadsHeight(scroller) + 8 && box.bottom <= view.bottom - 8;
}

/** O rolável mais próximo do diálogo dentro da tela (overflow-y auto/scroll), ou a tela. */
function scrollArea(dialog: HTMLElement, screen: HTMLElement | null): HTMLElement | null {
  for (let node = dialog.parentElement; node && node !== screen; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if (overflow === 'auto' || overflow === 'scroll') return node;
  }
  return screen;
}

/**
 * O que todo diálogo da tela faz (X1, M1, M2): ao abrir, guarda quem o abriu, cabe na tela (`--dialog-room`, com
 * rolagem interna), entra à vista e põe o cursor no item pedido; Tab fica preso dentro; ao fechar, o cursor volta
 * a quem abriu (se ninguém o levou a outro lugar). `accepts()` recusa a resposta do mesmo toque que abriu.
 */
export function useConsoleDialog(
  dialogRef: RefObject<HTMLElement | null>,
  initialFocus: () => HTMLElement | null | undefined,
): { accepts: () => boolean; onKeyDown: (event: KeyboardEvent<HTMLElement>) => void } {
  const openedAtRef = useRef(Number.NEGATIVE_INFINITY);
  const initial = useRef(initialFocus);
  initial.current = initialFocus;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    openedAtRef.current = performance.now();
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const screen = dialog.closest<HTMLElement>('#console-screen');
    // A área que rola em volta do diálogo (a coluna de dados da ficha deitada, ou a própria tela): ele cabe nela.
    const scroller = scrollArea(dialog, screen);
    // os cabeçalhos presos (abas, faixa com recado) tomam o topo da área: o diálogo do fluxo cabe no que sobra (E4);
    // o das docas do pé fica por cima deles (z-index), e usa a altura inteira
    const docked = Boolean(dialog.closest(DOCKS));
    // a altura que sobra é medida ao abrir e de novo quando a área muda de tamanho (girar o celular, code-r4)
    const fitRoom = () => {
      if (!scroller?.isConnected) return;
      const heads = docked ? 0 : stickyHeadsHeight(scroller);
      let room = Math.max(140, scroller.clientHeight - heads - ROOM_GAP_PX);
      // doca com teto (a faixa do Time, G4): o menu do pé para 4px abaixo dela quando ela está à vista
      const ceiling = docked ? scroller.querySelector<HTMLElement>('[data-dock-ceiling]') : null;
      if (ceiling) {
        const view = scroller.getBoundingClientRect();
        const top = Math.max(view.top, ceiling.getBoundingClientRect().bottom + CEILING_GAP_PX);
        room = Math.max(MIN_CEILING_ROOM_PX, Math.floor(view.bottom - DOCK_BOTTOM_PX - top));
      }
      dialog.style.setProperty('--dialog-room', `${room}px`);
    };
    fitRoom();
    const roomObserver = scroller && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fitRoom) : null;
    if (scroller) roomObserver?.observe(scroller);
    // A rolagem de quando abriu: fechando com o cursor de volta a quem abriu, a tela volta para onde estava (D1).
    // Uma área marcada `data-dialog-scroll-owner` (a coluna da ficha larga) cuida da própria rolagem: ela empurra
    // ao abrir e devolve ao fechar — o diálogo não devolve por cima (I1).
    const ownsScroll = Boolean(scroller?.hasAttribute('data-dialog-scroll-owner'));
    const savedTop = scroller?.scrollTop ?? 0;
    const first = initial.current();
    if (first) focusCursor(screen ?? dialog, first, { scroll: false });
    // Só rola se o diálogo não estiver inteiro à vista (nunca nas docas do pé da tela).
    // ancorado (posição absoluta: as docas do pé, o menu de golpe ao lado do cartão no computador): já nasce no
    // lugar certo, a área não rola
    const anchored = docked || getComputedStyle(dialog).position === 'absolute';
    if (scroller && !anchored && !insideView(dialog, scroller)) {
      dialog.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    return () => {
      roomObserver?.disconnect();
      const active = document.activeElement;
      const lost = !active || active === document.body || !active.isConnected || dialog.contains(active);
      if (!lost || !opener?.isConnected) return;
      if (scroller?.isConnected && !ownsScroll) scroller.scrollTop = savedTop;
      const home = opener.closest<HTMLElement>('#console-screen');
      if (home) focusCursor(home, opener, { scroll: false });
      else opener.focus({ preventScroll: true });
    };
  }, [dialogRef]);

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Tab') return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const items = Array.from(dialog.querySelectorAll<HTMLElement>('[data-cursor]'));
    const index = items.indexOf(document.activeElement as HTMLElement);
    const next = trapTab({ count: items.length, index, shift: event.shiftKey });
    if (next === null) return;
    const target = items[next];
    if (!target) return;
    event.preventDefault();
    const screen = dialog.closest<HTMLElement>('#console-screen') ?? dialog;
    focusCursor(screen, target);
  };

  return { accepts: () => dialogAccepts(openedAtRef.current, performance.now()), onKeyDown };
}
