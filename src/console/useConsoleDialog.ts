import { type KeyboardEvent, type RefObject, useEffect, useRef } from 'react';
import { dialogAccepts, trapTab } from './dialogGuard';
import { CONSOLE_DIALOG_DOCKS, focusCursor } from './useConsoleInput';
import { stickyHeadsHeight } from './useStickyHeads';

/** Respiro entre o diálogo e a borda da tela do console (a moldura do cursor e a sombra cabem). */
const ROOM_GAP_PX = 20;
/** Doca com teto: folga entre a faixa e o topo do menu, o pé da doca (bottom: 8px) e o menor menu útil. */
const CEILING_GAP_PX = 4;
const DOCK_BOTTOM_PX = 8;
const MIN_CEILING_ROOM_PX = 100;
/**
 * Tela baixa (A1): o teto só vale se embaixo dele couber o título (~30px), 1,5 opção de 44px, o ▼ (20px) e a moldura
 * (16px); senão o menu sobe até 4px do alto da tela e cobre a faixa inteira — nunca o bezel (fica dentro da tela).
 */
export const MIN_SHORT_CEILING_ROOM_PX = 140;
/** Docas presas no pé da tela: o diálogo já nasce à vista, a tela não rola. */
const DOCKS = CONSOLE_DIALOG_DOCKS;

/**
 * A altura do menu do pé (doca) com teto (a faixa do Time, G4): ele para 4px abaixo da faixa quando ela está à vista,
 * com no mínimo 100px; na tela baixa, se não couber o mínimo útil embaixo da faixa, o menu cobre a faixa (A1). `base` é
 * a altura da doca sem teto; `ceilingBottom`, onde a faixa acaba (null = sem teto).
 */
export function dockedRoom(input: {
  base: number;
  viewTop: number;
  viewBottom: number;
  ceilingBottom: number | null;
  short: boolean;
}): number {
  if (input.ceilingBottom === null) return input.base;
  const top = Math.max(input.viewTop, input.ceilingBottom + CEILING_GAP_PX);
  const under = Math.floor(input.viewBottom - DOCK_BOTTOM_PX - top);
  // sem lugar embaixo da faixa (tela baixa): o menu sobe até 4px do alto da tela e cobre a faixa inteira — nenhuma
  // fatia dela fica cortada na borda de cima dele (A1)
  if (input.short && under < MIN_SHORT_CEILING_ROOM_PX) {
    return Math.floor(input.viewBottom - DOCK_BOTTOM_PX - input.viewTop - CEILING_GAP_PX);
  }
  return Math.max(MIN_CEILING_ROOM_PX, under);
}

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
  /** Quem abriu, quando ele já perdeu o foco ao abrir (ConfirmBox `returnTo`); sem ele, o foco de quando abriu. */
  returnTo?: () => HTMLElement | null,
): { accepts: () => boolean; onKeyDown: (event: KeyboardEvent<HTMLElement>) => void } {
  const openedAtRef = useRef(Number.NEGATIVE_INFINITY);
  const initial = useRef(initialFocus);
  initial.current = initialFocus;
  const returnRef = useRef(returnTo);
  returnRef.current = returnTo;

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    openedAtRef.current = performance.now();
    const opener =
      returnRef.current?.() ??
      (document.activeElement instanceof HTMLElement ? document.activeElement : null);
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
      // doca com teto (a faixa do Time, G4): o menu do pé para 4px abaixo dela quando ela está à vista; na tela
      // baixa sem lugar embaixo dela, cobre a faixa (A1)
      const ceiling = docked ? scroller.querySelector<HTMLElement>('[data-dock-ceiling]') : null;
      let overCeiling = false;
      if (ceiling) {
        const view = scroller.getBoundingClientRect();
        const ceilingBottom = ceiling.getBoundingClientRect().bottom;
        const short = Boolean(screen?.hasAttribute('data-short'));
        room = dockedRoom({
          base: room,
          viewTop: view.top,
          viewBottom: view.bottom,
          ceilingBottom,
          short,
        });
        // só na tela baixa: cobrindo a faixa (A1), o menu vai até o alto e nenhuma fatia dela fica cortada (CSS); na
        // tela alta o mínimo de 100px não marca nada
        overCeiling = short && room > view.bottom - DOCK_BOTTOM_PX - ceilingBottom - CEILING_GAP_PX;
      }
      dialog.toggleAttribute('data-over-ceiling', overCeiling);
      dialog.style.setProperty('--dialog-room', `${room}px`);
    };
    fitRoom();
    const roomObserver = scroller && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fitRoom) : null;
    if (scroller) roomObserver?.observe(scroller);
    // girar o celular e fechar o teclado sem tirar o foco também remedem (A10)
    window.visualViewport?.addEventListener('resize', fitRoom);
    window.addEventListener('orientationchange', fitRoom);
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
      window.visualViewport?.removeEventListener('resize', fitRoom);
      window.removeEventListener('orientationchange', fitRoom);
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
