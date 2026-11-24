import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useConsoleChrome, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { readScreenItem, rememberScreenItem } from '../../console/screenMemory';
import { DetailCard, revealDetailCursor } from '../../console/screens/DetailCard';
import { ScreenState } from '../../console/screens/ScreenState';
import { StatusStrip, StripCount } from '../../console/screens/collection/StatusStrip';
import {
  type BagRow,
  bagItemLines,
  bagRows,
  bagStatePlate,
  bagTotal,
} from '../../console/screens/bag/bagView';
import { focusCursor } from '../../console/useConsoleInput';
import { useScreenMore } from '../../console/useScreenMore';
import {
  getPlayerPortalInventory,
  type PlayerPortalInventoryItem,
} from '../../player-api/playerPortalClient';
import '../../console/screens/collection/owned-parts.css';
import '../../console/screens/bag/bag-screen.css';

type InventoryState =
  | { status: 'loading' }
  | { status: 'authenticated'; inventory: readonly PlayerPortalInventoryItem[] }
  | { status: 'unauthenticated' }
  | { status: 'unavailable' };

/** Memória da tela (Ruling 1): o item aberto, para o cursor voltar à linha dele. */
const SCREEN = 'bag';
const LCD_TEXT = 'Itens e quantidades sincronizados com o estado oficial do RPG.';
const LIST_HINTS = consoleHints(['✚', 'escolher'], ['A', 'ver'], ['B', 'voltar']);
const BACK_HINTS = consoleHints(['B', 'voltar']);

function consoleScreen(): HTMLElement | null {
  return document.getElementById('console-screen');
}

function isBagRoute(route: string | null): boolean {
  if (!route) return false;
  return route.split(/[?#]/)[0]?.replace(/\/$/, '') === '/jornada/inventario';
}

/** Linha da lista pelo id do item (o id vem do motor: procurado sem montar seletor com ele). */
function rowById(root: HTMLElement | null, id: string): HTMLElement | null {
  if (!root) return null;
  for (const row of root.querySelectorAll<HTMLElement>('.bag-row[data-item]')) {
    if (row.dataset.item === id) return row;
  }
  return null;
}

/** Saquinho de pixel: o ícone de todo item que não tem PNG local (Decisão 2). */
function BagSack() {
  return <span className="bag-sack" />;
}

function BagArt({ row }: { row: BagRow }) {
  return row.icon ? (
    <img src={row.icon} alt="" width={64} height={64} decoding="async" />
  ) : (
    <BagSack />
  );
}

/**
 * Inventário como a tela BOLSA do console (protótipo SCREENS.bag, sem bolsos): a faixa com ITENS e TOTAL, a lista
 * de linhas com cursor; A abre o item (o cartão cresce da linha) e B encolhe de volta, com o cursor na linha.
 */
export function InventoryPage() {
  const [state, setState] = useState<InventoryState>({ status: 'loading' });
  const [openId, setOpenId] = useState<string | null>(null);
  const route = useConsoleRoute();
  const sectionRef = useRef<HTMLElement>(null);
  // A rolagem da lista quando o item abriu: volta junto com o cursor (a sub-tela abre no topo).
  const listTopRef = useRef(0);
  // Item que acabou de fechar: o cursor volta à linha dele e o cartão encolhe até ela.
  const returningRef = useRef<string | null>(null);
  const enteredRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const load = async (preserveSnapshot = false) => {
      if (!preserveSnapshot) setState({ status: 'loading' });
      try {
        const result = await getPlayerPortalInventory();
        if (!cancelled) setState(result);
      } catch {
        if (!cancelled && !preserveSnapshot) setState({ status: 'unavailable' });
      }
    };

    void load();

    const onFocus = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    const onVisibility = () => {
      if (document.visibilityState === 'visible') void load(true);
    };
    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      cancelled = true;
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const inventory = useMemo(
    () => (state.status === 'authenticated' ? state.inventory : []),
    [state],
  );
  const rows = useMemo(() => bagRows(inventory), [inventory]);
  const total = useMemo(() => bagTotal(inventory), [inventory]);
  const ready = state.status === 'authenticated';
  // A recarga ao focar pode tirar o item aberto da Bolsa: a tela volta à lista.
  const openRow = openId ? (rows.find((row) => row.id === openId) ?? null) : null;
  const view: 'list' | 'item' = ready && openRow ? 'item' : 'list';
  const stateKind =
    state.status === 'authenticated' ? (rows.length === 0 ? 'empty' : null) : state.status;
  const statePlate = stateKind ? bagStatePlate(stateKind) : null;

  // Entrando na Bolsa: o cursor começa na primeira linha (um quadro depois: a casca volta a tela ao topo e
  // recomeça o cursor no efeito da troca de rota).
  const onBagRoute = isBagRoute(route);
  useEffect(() => {
    if (!onBagRoute || !ready || enteredRef.current) return;
    const frame = requestAnimationFrame(() => {
      enteredRef.current = true;
      const screen = consoleScreen();
      const first = sectionRef.current?.querySelector<HTMLElement>('.bag-row[data-cursor]');
      if (!screen) return;
      // a caixa do Rotom do SINCRONIZANDO rolou a tela até ela: a lista começa no topo, com a faixa à vista
      screen.scrollTop = 0;
      if (first) focusCursor(screen, first, { scroll: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [onBagRoute, ready]);

  // Troca entre a lista e o item, antes da pintura: o item abre no topo com o cursor na caixa do Rotom (rolando só
  // o que falta para ela aparecer no celular baixo); a volta
  // devolve a rolagem da lista, o cursor à linha e diz à casca até onde o cartão encolhe (um quadro depois: a
  // peça do encolher nasce no efeito da troca de sub-tela).
  const previousViewRef = useRef(view);
  useLayoutEffect(() => {
    if (previousViewRef.current === view) return;
    previousViewRef.current = view;
    const screen = consoleScreen();
    if (!screen) return;
    if (view === 'item') {
      screen.scrollTop = 0;
      const talk = sectionRef.current?.querySelector<HTMLElement>('.bag-detail [data-cursor]');
      if (talk) {
        focusCursor(screen, talk, { scroll: false });
        revealDetailCursor(screen, talk);
      } else screen.focus({ preventScroll: true });
      return;
    }
    screen.scrollTop = listTopRef.current;
    const id = returningRef.current ?? readScreenItem(SCREEN);
    returningRef.current = null;
    const row = id ? rowById(sectionRef.current, id) : null;
    if (!row) {
      requestAnimationFrame(() => shrinkTo(null));
      return;
    }
    focusCursor(screen, row);
    requestAnimationFrame(() => shrinkTo(row.getBoundingClientRect()));
  }, [view]);

  const openItem = (row: BagRow, anchor: HTMLElement) => {
    listTopRef.current = consoleScreen()?.scrollTop ?? 0;
    rememberScreenItem(SCREEN, row.id);
    screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    setOpenId(row.id);
  };

  const closeItem = () => {
    returningRef.current = openId;
    screenTransition.request({ kind: 'shrink' }, Date.now());
    setOpenId(null);
  };

  // O item sumiu da Bolsa numa recarga: o id sai (a lista já está na tela).
  useEffect(() => {
    if (openId && ready && !openRow) setOpenId(null);
  }, [openId, ready, openRow]);

  const itemLcd = openRow ? { title: openRow.name, text: `×${openRow.quantity} · ${openRow.slug}` } : null;
  const moreBelow = useScreenMore(sectionRef, `${view}|${state.status}|${rows.length}`);
  useConsoleChrome({
    title: 'BOLSA',
    green: 'BOLSA',
    hints: view === 'list' && ready && rows.length > 0 ? LIST_HINTS : BACK_HINTS,
    lcd:
      view === 'item' && itemLcd ? itemLcd : { title: 'BOLSA', text: LCD_TEXT },
    minis: ready ? { left: `ITENS ${rows.length}` } : {},
    more: moreBelow,
    ...(view === 'item' ? { subview: 'item' } : {}),
  });

  // Uma só região do leitor de tela, fora dos ramos: o estado da tela ou a contagem da Bolsa.
  const srText = statePlate
    ? (statePlate.lines[0] ?? '')
    : `${rows.length} ${rows.length === 1 ? 'item' : 'itens'} na Bolsa.`;

  return (
    <section
      ref={sectionRef}
      className={`bag-screen${statePlate ? ' is-state' : ''}${view === 'item' ? ' is-item' : ''}`}
      aria-label="Bolsa"
    >
      <h1 className="cs-sr">Inventário</h1>
      <p className="cs-sr" role="status">
        {srText}
      </p>
      {view === 'item' && openRow && itemLcd ? (
        <>
          <div className="cs-detail bag-detail">
            {/* com o cursor na fala, o LCD nomeia o item (e não "A completa a fala.") */}
            <DetailCard
              lcd={itemLcd}
              category="ITEM"
              art={<BagArt row={openRow} />}
              name={openRow.name}
              facts={[
                { term: 'QUANTIDADE', value: `×${openRow.quantity}` },
                { term: 'CÓDIGO', value: openRow.slug },
              ]}
              lines={bagItemLines(openRow)}
            />
          </div>
          {/* Alvo do B no item: encolhe de volta à linha (só o leitor de tela o vê). */}
          <button
            type="button"
            className="cs-sr"
            tabIndex={-1}
            data-console-back=""
            onClick={closeItem}
          >
            Voltar à Bolsa
          </button>
        </>
      ) : (
        <>
          <a href="/jornada" data-nav-mode="up" data-console-back className="cs-sr" tabIndex={-1}>
            VOLTAR À JORNADA
          </a>
          {statePlate ? (
            <ScreenState plate={statePlate.plate} mark={statePlate.mark} lines={statePlate.lines} />
          ) : (
            <>
              <StatusStrip
                kind="bag"
                message=""
                error={false}
                counters={
                  <>
                    <StripCount label="ITENS" value={rows.length} />
                    <span className={`bag-total${total.length > 9 ? ' is-long' : ''}`}>
                      <StripCount label="TOTAL" value={total} end />
                    </span>
                  </>
                }
              />
              <ul className="bag-list" data-cursor-cols="1">
                {rows.map((row) => (
                  <li key={row.id}>
                    <button
                      type="button"
                      // quantidade longa (milhões para cima): a plaquinha desce para baixo do nome
                      className={`bag-row${row.quantity.length > 7 ? ' is-long' : ''}`}
                      data-cursor=""
                      data-item={row.id}
                      data-lcd-title={row.name}
                      data-lcd={`×${row.quantity} · ${row.slug}`}
                      aria-label={row.aria}
                      onClick={(event) => openItem(row, event.currentTarget)}
                    >
                      <span className="bag-row-art" aria-hidden="true">
                        <BagArt row={row} />
                      </span>
                      <span className="bag-row-main">
                        <b className="bag-row-name">{row.name}</b>
                        <small className="bag-row-code">{row.slug}</small>
                      </span>
                      <span className="bag-row-qty">×{row.quantity}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </section>
  );
}
