import { useEffect, useEffectEvent } from 'react';
import {
  type ConsoleAction,
  isEditableTarget,
  keyToAction,
  lockHoldsKey,
  shiftSelect,
} from './consoleInput';
import {
  effectiveColumns,
  geometryStep,
  isCursorDisabled,
  nextCursorIndex,
  readingStep,
  visualRows,
} from './cursorGrid';
import {
  describeFocus,
  modalBlocksConsole,
  PAGE_MODAL_SELECTOR,
  pageModalOpen,
  shouldConsoleHandleKey,
} from './keyGuard';

type Direction = 'up' | 'down' | 'left' | 'right';

const ONE_SHOT: ReadonlySet<ConsoleAction> = new Set(['a', 'b', 'start', 'select', 'skin']);

/**
 * Teclado do console no documento inteiro.
 * - Campo de texto com foco: só Escape chega aqui, e ele apenas tira o foco do campo.
 * - Diálogo da página aberto (Trainer Card, filtros...), com o foco nele ou no body: o console não mexe em nada;
 *   os diálogos desenhados na tela (`data-console-dialog`: MENU, SIM/NÃO) não contam.
 * - Foco num controle fora da tela (atalho, A/B da tela, player do FM...): Enter, Espaço e setas ficam com ele.
 * - Dentro da tela: setas não mexem em range/radio/slider/radiogroup/abas; Espaço é START (nativo em checkbox,
 *   radio, role=switch e summary).
 * - Shift sozinho é SELECT, mas só ao soltar e se nenhuma tecla, clique ou toque veio no meio (Shift+Tab normal).
 * - Atalhos de uma tecla (letras e Shift sozinho) só com foco no body ou na tela, e só se estiverem ligados em
 *   Opções (WCAG 2.1.4).
 * - Enquanto a casca segura a tela (`held`: trava da cortina/página ou peça andando, Q8), A, B e setas que a tela
 *   receberia ficam parados — na captura, antes até do palco da ficha (que trata as setas dele).
 */
export function useConsoleKeyboard(
  press: (action: ConsoleAction, opts?: { repeat?: boolean }) => void,
  onEscapeField: (field: HTMLElement) => void,
  getScreen: () => HTMLElement | null,
  lettersOn: () => boolean = () => true,
  held: () => boolean = () => false,
): void {
  const onPress = useEffectEvent(press);
  const isHeld = useEffectEvent(held);
  const leaveField = useEffectEvent(onEscapeField);
  const screenOf = useEffectEvent(getScreen);
  const letters = useEffectEvent(lettersOn);

  useEffect(() => {
    let shiftAlone = false;

    const ignored = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing) return true;
      if (pageModalOpen(document.querySelectorAll(PAGE_MODAL_SELECTOR))) return true;
      const target = event.target;
      if (!(target instanceof Element)) return false;
      return modalBlocksConsole(target.closest('dialog[open], [aria-modal="true"]'));
    };

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Shift') shiftAlone = shiftSelect(shiftAlone, 'other-key').armed;
      if (ignored(event)) return;
      const editable = isEditableTarget(event.target);
      const action = keyToAction(event.key, {
        editable,
        modifier: event.ctrlKey || event.metaKey || event.altKey,
        letters: letters(),
      });
      if (!action) return;
      if (editable) {
        event.preventDefault();
        if (event.target instanceof HTMLElement) leaveField(event.target);
        return;
      }
      const active = document.activeElement;
      const screen = screenOf();
      const focus = describeFocus(active, {
        inScreen: Boolean(screen && active && screen.contains(active)),
        isScreen: active !== null && active === screen,
      });
      if (!shouldConsoleHandleKey(event.key, focus)) return;
      if (action === 'select') {
        shiftAlone = shiftSelect(shiftAlone, event.repeat ? 'shift-repeat' : 'shift-down').armed;
        return;
      }
      event.preventDefault();
      if (event.repeat && ONE_SHOT.has(action)) return;
      onPress(action, { repeat: event.repeat });
    };

    // Captura: com a tela segura, a tecla nem chega ao item com foco (nada de Enter clicar no meio da troca).
    const onKeyDownHeld = (event: KeyboardEvent) => {
      if (ignored(event) || isEditableTarget(event.target)) return;
      const action = keyToAction(event.key, {
        editable: false,
        modifier: event.ctrlKey || event.metaKey || event.altKey,
        letters: letters(),
      });
      if (!action || !lockHoldsKey(action, isHeld())) return;
      const active = document.activeElement;
      const screen = screenOf();
      const focus = describeFocus(active, {
        inScreen: Boolean(screen && active && screen.contains(active)),
        isScreen: active !== null && active === screen,
      });
      if (!shouldConsoleHandleKey(event.key, focus)) return;
      event.preventDefault();
      event.stopPropagation();
    };

    const onKeyUp = (event: KeyboardEvent) => {
      if (event.key !== 'Shift') return;
      const result = shiftSelect(shiftAlone, 'shift-up');
      shiftAlone = result.armed;
      if (!result.fire || ignored(event) || isEditableTarget(event.target) || !letters()) return;
      onPress('select');
    };

    const onBlur = () => {
      shiftAlone = shiftSelect(shiftAlone, 'blur').armed;
    };
    // Shift+clique (selecionar texto, abrir em nova janela) não vira SELECT.
    const onPointer = () => {
      shiftAlone = shiftSelect(shiftAlone, 'pointer').armed;
    };

    document.addEventListener('keydown', onKeyDownHeld, true);
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
    document.addEventListener('pointerdown', onPointer, true);
    window.addEventListener('blur', onBlur);
    return () => {
      document.removeEventListener('keydown', onKeyDownHeld, true);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      document.removeEventListener('pointerdown', onPointer, true);
      window.removeEventListener('blur', onBlur);
    };
  }, []);
}

/**
 * Itens navegáveis da tela, na ordem do documento. Escondidos e `disabled` ficam de fora; `aria-disabled`
 * fica (a tela recusa a ação no clique), para a ordem de uma linha não mudar quando um item bloqueia.
 */
export function cursorItems(screen: HTMLElement): HTMLElement[] {
  return Array.from(screen.querySelectorAll<HTMLElement>('[data-cursor]')).filter(
    (el) =>
      !isCursorDisabled(el as HTMLButtonElement) &&
      !el.closest('[hidden], [inert]') &&
      el.getClientRects().length > 0 &&
      !readerOnly(el),
  );
}

/**
 * Um item que só o leitor de tela lê (a caixa de 1 × 1 px do padrão .pdx-long) não é parada do cursor. A medida é a
 * do layout (offsetWidth/offsetHeight): um `scale()` no meio de crescer/encolher não a muda (polimento final).
 */
const readerOnly = (el: HTMLElement) => el.offsetWidth <= 1 && el.offsetHeight <= 1;

function groupOf(el: HTMLElement, screen: HTMLElement): HTMLElement {
  const group = el.parentElement?.closest<HTMLElement>('[data-cursor-cols]');
  return group && screen.contains(group) ? group : screen;
}

function columnsOf(group: HTMLElement): number {
  const tracks = typeof getComputedStyle === 'function' ? getComputedStyle(group).gridTemplateColumns : null;
  return effectiveColumns(group.dataset.cursorCols, tracks);
}

/**
 * Próximo item do cursor. Dentro de uma lista (`data-cursor-cols`) usa a grade;
 * na borda de cima/baixo passa para o item vizinho da lista anterior/seguinte.
 */
export function stepCursor(
  screen: HTMLElement,
  items: HTMLElement[],
  current: HTMLElement,
  direction: Direction,
): HTMLElement {
  const group = groupOf(current, screen);
  const members = items.filter((el) => groupOf(el, screen) === group);
  const at = members.indexOf(current);
  // r4b: a lista em ordem de leitura (o PERFIL do pc, itens de larguras diferentes) anda um item por ▲▼
  const mode = group.dataset.cursorCols;
  // r5 E7: a lista em geometria (a batalha do pc) anda pela coluna/fileira desenhada; sem ninguém, fica (a ponta)
  const geometric =
    mode === 'geometry'
      ? geometryStep(
          members.map((el) => el.getBoundingClientRect()),
          at,
          direction,
        )
      : -1;
  const index =
    mode === 'reading'
      ? readingStep(at, direction, visualRows(members.map((el) => el.getBoundingClientRect().top)))
      : mode === 'geometry'
        ? geometric < 0
          ? at
          : geometric
        : nextCursorIndex(at, direction, members.length, columnsOf(group));
  const next = members[index];
  if (next && next !== current) return next;
  if (direction === 'down') {
    const last = members[members.length - 1];
    const after = last ? items[items.indexOf(last) + 1] : undefined;
    return after ?? current;
  }
  if (direction === 'up') {
    const first = members[0];
    const before = first ? items[items.indexOf(first) - 1] : undefined;
    return before ?? current;
  }
  return current;
}

/** Docas presas na tela (o menu da Box e do Time, os diálogos da edição de perfil): uma só lista, usada aqui e em
 * `useConsoleDialog`. */
export const CONSOLE_DIALOG_DOCKS = '.box-choose-dock, .team-choose-dock, .journey-edit-dock';

/**
 * O diálogo ancorado em volta do item (na doca do pé, ou em posição absoluta/fixa ao lado do cartão), ou null.
 * Ancorado, ele já nasce no lugar: o cursor anda só dentro dele.
 */
export function anchoredDialogOf(el: HTMLElement): HTMLElement | null {
  const dialog = el.closest<HTMLElement>('[data-console-dialog]');
  if (!dialog) return null;
  // O MENU cobre a tela inteira e rola como uma tela (a BEYOND FM é mais alta que o vidro): não é ancorado.
  if (dialog.id === 'hub-global-menu') return null;
  if (dialog.closest(CONSOLE_DIALOG_DOCKS)) return dialog;
  const position = typeof getComputedStyle === 'function' ? getComputedStyle(dialog).position : '';
  return position === 'absolute' || position === 'fixed' ? dialog : null;
}

/** Rola só `list` (a lista de opções do diálogo) até `el` ficar inteiro à vista — nada em volta se mexe (F3). */
export function scrollWithin(list: HTMLElement, el: HTMLElement): void {
  const view = list.getBoundingClientRect();
  const box = el.getBoundingClientRect();
  if (box.top < view.top) list.scrollTop -= view.top - box.top;
  else if (box.bottom > view.bottom) list.scrollTop += box.bottom - view.bottom;
}

/**
 * Leva o cursor (o foco) até o item, rolando só a tela do console (o mouse passando não rola). Dentro de um diálogo
 * ancorado (doca, menu ao lado do cartão), ▲▼ rolam só a lista de opções: a tela de trás não se mexe (F3).
 */
export function focusCursor(screen: HTMLElement, el: HTMLElement, opts: { scroll?: boolean } = {}): void {
  for (const marked of screen.querySelectorAll('[data-cursor-on]')) {
    if (marked !== el) marked.removeAttribute('data-cursor-on');
  }
  el.setAttribute('data-cursor-on', '');
  el.focus({ preventScroll: true });
  if (opts.scroll === false) return;
  const anchored = anchoredDialogOf(el);
  if (anchored) {
    const list = el.closest<HTMLElement>('.cs-choose-options');
    if (list && anchored.contains(list)) scrollWithin(list, el);
    return;
  }
  el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
