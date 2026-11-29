import {
  type ComponentProps,
  createContext,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { trapTab } from '../../dialogGuard';
import { PlateText } from '../../PlateText';
import { useConsoleDialog } from '../../useConsoleDialog';
import { focusCursor } from '../../useConsoleInput';
import { anchoredScrollTop, frameAnchor, tabFromOutside } from './trainerCardFacts';
import '../../../styles/tokens.css';
import './trainer-card-frame.css';

/** A tela do console, se o cartão está dentro dela (a página de UAT do CI desenha o cartão fora do console). */
function consoleScreen(): HTMLElement | null {
  return typeof document === 'undefined' ? null : document.getElementById('console-screen');
}

/**
 * A moldura para os botões do cartão: a guarda de 180 ms (dialogGuard) e o fechar único (o FECHAR do Zhoulia passa
 * pelo mesmo `requestClose` do × e do B: fecha uma vez só, code-r1 M6).
 */
const FrameContext = createContext<{ accepts: () => boolean; requestClose: () => void }>({
  accepts: () => true,
  requestClose: () => undefined,
});

/** O fechar da moldura (o FECHAR do Zhoulia usa este, não o `onClose` direto). */
export function useCardFrameClose(): () => void {
  return useContext(FrameContext).requestClose;
}

/**
 * Botão do cartão dentro da moldura (BAIXAR PNG, FECHAR, TENTAR NOVAMENTE): o toque que abriu o cartão não vale
 * dentro dele (M1) — A, Enter ou clique nos primeiros 180 ms são ignorados, como no ChooseMenu e na ConfirmBox.
 */
export function CardFrameButton({
  onPress,
  ...rest
}: Omit<ComponentProps<'button'>, 'onClick' | 'type'> & { onPress(): void }) {
  const { accepts } = useContext(FrameContext);
  return (
    <button
      type="button"
      {...rest}
      onClick={() => {
        if (accepts()) onPress();
      }}
    />
  );
}

/**
 * Os itens do Tab que estão de fato na tela (o fechar some da vista no Zhoulia pronto em tela baixa). A ficha em texto
 * é item de leitura do cursor (▼ leva até ela), mas não para o Tab: nada se ativa nela (r3, a11y 2).
 */
function visibleCursorItems(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>('[data-cursor]:not([data-card-facts])'),
  ).filter((el) => el.getClientRects().length > 0);
}

/** Borda e padding contam: o que cresce acima da âncora também cresce assim (r5 E1). */
const BORDER_BOX: ResizeObserverOptions = { box: 'border-box' };

/** Os itens que ocupam lugar na moldura (o que o cursor ou o olho vê), na ordem do documento. */
function frameItems(dialog: HTMLElement): HTMLElement[] {
  return Array.from(
    dialog.querySelectorAll<HTMLElement>(
      ':scope > :not(.cs-sr), :scope > .cs-card-frame-group > *',
    ),
  ).filter((el) => getComputedStyle(el).display !== 'contents' && el.getClientRects().length > 0);
}

/**
 * Segura a vista da moldura (r5 E1): o primeiro item à vista no alto é a âncora; quando algo entra ou cresce acima dela
 * (as ações e o PNG do Zhoulia chegando com a moldura rolada), a rolagem soma o que entrou — a vista não salta. Faz o
 * que o `overflow-anchor` do Chrome faz, também no Safari (a moldura tem `overflow-anchor: none`: um só ajuste).
 */
function holdFrameView(frame: HTMLElement, dialog: HTMLElement): { pick(): void; hold(): void } {
  let anchor: { el: HTMLElement; top: number } | null = null;
  const topOf = (el: HTMLElement) =>
    el.getBoundingClientRect().top -
    (frame.getBoundingClientRect().top + frame.clientTop) +
    frame.scrollTop;
  const pick = () => {
    const items = frameItems(dialog);
    const boxes = items.map((el) => ({ top: topOf(el), bottom: topOf(el) + el.offsetHeight }));
    const index = frameAnchor(boxes, frame.scrollTop);
    const el = items[index];
    anchor = el ? { el, top: boxes[index]?.top ?? 0 } : null;
  };
  const hold = () => {
    if (anchor?.el.isConnected && frame.scrollTop > 0) {
      const next = anchoredScrollTop({
        scrollTop: frame.scrollTop,
        was: anchor.top,
        now: topOf(anchor.el),
      });
      if (next !== frame.scrollTop) frame.scrollTop = next;
    }
    pick();
  };
  return { pick, hold };
}

/**
 * Leva o cursor a um item da moldura: dentro do console pelo cursor da casca (moldura vermelha), fora dele pelo
 * foco comum. Usado quando a ação do cartão Zhoulia fica pronta (o PNG chegou, ou a emissão falhou).
 */
export function focusCardFrameItem(el: HTMLElement): void {
  const screen = el.closest<HTMLElement>('#console-screen');
  if (screen) focusCursor(screen, el, { scroll: false });
  else el.focus({ preventScroll: true });
}

/**
 * A moldura do Trainer Card (Kanto e Zhoulia): um diálogo do console que cobre a tela inteira do console, com o
 * papel pautado da tela; fora do console (página de UAT), cobre a janela. Só a moldura: o cartão vem em `children`.
 *
 * - Dentro de `#console-screen` ela é posta direto na tela (portal), no ponto da rolagem de agora, e a tela para de
 *   rolar enquanto o cartão está aberto (o cartão encaixa na tela, não se rola até ele).
 * - Foco entra no item `[data-card-action]` pronto ou no fechar; Tab fica preso; B (o fechar é `data-console-back`)
 *   e Escape fecham; o cursor volta a quem abriu (useConsoleDialog) e a rolagem volta à de antes.
 */
export function TrainerCardFrame({
  label,
  dialogClassName,
  onClose,
  closeClassName,
  facts,
  status,
  children,
}: {
  label: string;
  dialogClassName: string;
  onClose(): void;
  closeClassName: string;
  /** A ficha em texto (G5): nome, ID, região, local, insígnias — embaixo do cartão no celular em pé, ao lado no pc. */
  facts?: readonly { term: string; value: string }[];
  /** A linha única do leitor de tela da moldura (G5: "Emitindo…", "Trainer Card emitido", o erro). */
  status?: string;
  children: ReactNode;
}) {
  const [host] = useState(consoleScreen);
  const frameRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // B pela casca e o Escape da janela chegam juntos: fecha uma vez só.
  const closedRef = useRef(false);
  const close = useRef(onClose);
  close.current = onClose;
  const requestClose = useRef(() => {
    if (closedRef.current) return;
    closedRef.current = true;
    close.current();
  }).current;

  const { accepts } = useConsoleDialog(
    frameRef,
    () => frameRef.current?.querySelector<HTMLElement>('[data-card-action]') ?? closeRef.current,
  );

  // Tab preso só entre os itens à vista: um item escondido (display: none) não prende nem deixa o foco escapar.
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDialogElement>) => {
    if (event.key !== 'Tab') return;
    const items = visibleCursorItems(event.currentTarget);
    const active = document.activeElement as HTMLElement | null;
    const index = active ? items.indexOf(active) : -1;
    // fora da lista do Tab (a ficha em texto): segue a ordem do documento a partir dela (r4 D10)
    const next =
      index < 0 && active && event.currentTarget.contains(active)
        ? tabFromOutside({
            count: items.length,
            // a11y r5: um item que contém o foco não conta como "antes" dele
            before: items.filter(
              (item) =>
                !item.contains(active) &&
                item.compareDocumentPosition(active) & Node.DOCUMENT_POSITION_FOLLOWING,
            ).length,
            shift: event.shiftKey,
          })
        : trapTab({ count: items.length, index, shift: event.shiftKey });
    if (next === null) return;
    const target = items[next];
    if (!target) return;
    event.preventDefault();
    focusCardFrameItem(target);
  };

  // O fechar: o A/clique do mesmo toque que abriu o cartão não fecha (o B e o Escape fecham sempre, regra E10).
  const onCloseClick = () => {
    if (!accepts()) return;
    requestClose();
  };

  // Na tela do console: a moldura nasce onde a tela está rolada agora (e acompanha se a tela muda de tamanho).
  useLayoutEffect(() => {
    const frame = frameRef.current;
    if (!host || !frame) return;
    const place = () => frame.style.setProperty('--card-frame-top', `${host.scrollTop}px`);
    place();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null;
    observer?.observe(host);
    return () => observer?.disconnect();
  }, [host]);

  // A vista da moldura não salta quando algo muda acima dela (r5 E1): medida logo depois do layout, antes de pintar.
  useEffect(() => {
    const frame = frameRef.current;
    const dialog = frame?.querySelector<HTMLElement>(':scope > dialog');
    if (!frame || !dialog) return;
    const view = holdFrameView(frame, dialog);
    view.pick();
    // a rolagem escolhe a âncora uma vez por quadro, não a cada evento (code-r6 5, a11y r6 3)
    let pickFrame = 0;
    const schedulePick = () => {
      if (pickFrame) return;
      pickFrame = requestAnimationFrame(() => {
        pickFrame = 0;
        view.pick();
      });
    };
    frame.addEventListener('scroll', schedulePick, { passive: true });
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(view.hold) : null;
    observer?.observe(frame);
    for (const child of Array.from(dialog.children)) observer?.observe(child, BORDER_BOX);
    // a ficha mora num grupo `display: contents` (sem caixa para observar): ela própria é observada (code-r4 M3)
    const factsEl = dialog.querySelector('.cs-card-frame-facts');
    if (factsEl) observer?.observe(factsEl, BORDER_BOX);
    // o Zhoulia ganha as ações (e o PNG) depois: os filhos novos também são observados
    const mutations =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            for (const child of Array.from(dialog.children)) observer?.observe(child, BORDER_BOX);
            view.hold();
          })
        : null;
    mutations?.observe(dialog, { childList: true, subtree: true });
    return () => {
      frame.removeEventListener('scroll', schedulePick);
      cancelAnimationFrame(pickFrame);
      observer?.disconnect();
      mutations?.disconnect();
    };
  }, []);

  // Escape na janela (como antes): fecha também fora do console, na página de UAT.
  useEffect(() => {
    const onWindowKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') requestClose();
    };
    window.addEventListener('keydown', onWindowKey);
    return () => window.removeEventListener('keydown', onWindowKey);
  }, [requestClose]);

  const content = (
    <div
      ref={frameRef}
      className={`journey-card-v2-backdrop cs-card-frame${host ? ' is-console' : ''}`}
      data-console-dialog=""
    >
      <dialog
        open
        aria-modal="true"
        className={dialogClassName}
        aria-label={label}
        data-console-dialog=""
        onKeyDown={onKeyDown}
      >
        {/* a legenda do alto (o nome já está no rótulo do diálogo), em todos os tamanhos */}
        <span className="cs-card-frame-plate" aria-hidden="true">
          TRAINER CARD
        </span>
        {/* cada item de fora do cartão é um grupo de uma coluna para o cursor (a grade do diálogo tem 2–3 colunas) */}
        <span className="cs-card-frame-group" data-cursor-cols="1">
          <button
            ref={closeRef}
            className={closeClassName}
            type="button"
            data-cursor=""
            data-lcd-title="FECHAR"
            data-lcd="Fecha o Trainer Card e volta à Jornada."
            aria-label="Fechar Trainer Card"
            onClick={onCloseClick}
          >
            <svg viewBox="0 0 7 7" aria-hidden="true" focusable="false" shapeRendering="crispEdges">
              <path d="M0 0h1v1H0zM1 1h1v1H1zM2 2h1v1H2zM3 3h1v1H3zM4 4h1v1H4zM5 5h1v1H5zM6 6h1v1H6zM6 0h1v1H6zM5 1h1v1H5zM4 2h1v1H4zM2 4h1v1H2zM1 5h1v1H1zM0 6h1v1H0z" />
            </svg>
          </button>
        </span>
        {/* a plaquinha presa no canto do cartão */}
        <span className="cs-card-frame-tag" aria-hidden="true">
          <PlateText text="LICENÇA OFICIAL" />
        </span>
        <FrameContext.Provider value={{ accepts, requestClose }}>{children}</FrameContext.Provider>
        {facts && facts.length > 0 ? (
          // a ficha é um item de leitura do cursor (R5): ▼ leva o cursor (e a rolagem da moldura) até ela
          <span className="cs-card-frame-group" data-cursor-cols="1">
            <dl
              className="cs-card-frame-facts"
              tabIndex={-1}
              data-cursor=""
              data-card-facts=""
              data-lcd-title="FICHA"
              data-lcd="Nome, ID, região, local e insígnias do cartão."
            >
              {facts.map((fact) => (
                <div key={fact.term}>
                  <dt>{fact.term}</dt>
                  <dd>{fact.value}</dd>
                </div>
              ))}
            </dl>
          </span>
        ) : null}
        {status !== undefined ? (
          <p className="cs-sr" role="status">
            {status}
          </p>
        ) : null}
        {/* Alvo do B: fecha sempre, sem a guarda dos 180 ms (só o A/clique no × espera, E10) */}
        <button
          type="button"
          className="cs-sr"
          tabIndex={-1}
          data-console-back=""
          onClick={requestClose}
        >
          Fechar Trainer Card
        </button>
      </dialog>
    </div>
  );

  return host ? createPortal(content, host) : content;
}
