import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
import { MenuHelp } from '../console/screens/MenuHelp';
import { menuHistoryState } from '../console/hubDepth';
import { focusCursor } from '../console/useConsoleInput';
import { MenuOptions } from '../console/screens/MenuOptions';
import { MenuFm } from '../console/screens/fm/FmScreen';
import {
  menuBack,
  OPTIONS_TEXT,
  type MenuView,
  planMenuClose,
  planMenuOpen,
  shouldCloseOnPop,
} from '../console/screens/menuView';
import type { HubDestinations, HubSection } from '../navigation/hubNavigationSession';
import { preloadProductRoute } from '../navigation/productRoutePreload';
import { usePlayerPortalAdmin } from '../player-api/usePlayerPortalAdmin';
import '../console/screens/menu.css';

export type { HubSection } from '../navigation/hubNavigationSession';
export type { MenuView } from '../console/screens/menuView';

type HubNavigationProps = {
  active: HubSection | null;
  destinations: HubDestinations;
  children: ReactNode;
};

type NavItem = {
  id: HubSection;
  label: string;
  /** Parte do nome que some no celular (o tile nunca quebra no meio da palavra). */
  prefix?: string;
  description: string;
  asset: string;
};

type MenuHistoryState = Record<string, unknown> & {
  hubMenu?: boolean;
  /** Identifica qual abertura do menu gravou esta entrada (entradas velhas não seguram o menu aberto). */
  hubMenuId?: string;
};

type HubMenuContextValue = {
  open: boolean;
  view: MenuView;
  openMenu: () => void;
  openMenuAt: (view: MenuView) => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  destinations: HubDestinations;
  registerOutlet: () => () => void;
  active: HubSection | null;
  adminVisible: boolean;
  closeMenu: () => void;
  dismiss: () => void;
  goBack: () => void;
  setView: (view: MenuView) => void;
  panelRef: RefObject<HTMLDialogElement | null>;
};

const HubMenuContext = createContext<HubMenuContextValue | null>(null);

const NAV_ITEMS: NavItem[] = [
  {
    id: 'journey',
    label: 'JORNADA',
    description: 'Seu Trainer Card, insígnias e benefícios.',
    asset: '/assets/console/icons/key-item-town-map.png',
  },
  {
    id: 'pokedex',
    label: 'POKÉDEX',
    description: 'Espécies, descoberta e pesquisa.',
    asset: '/assets/console/icons/evo-item-thunder-stone.png',
  },
  {
    id: 'box',
    label: 'BOX',
    description: 'Seu time, sua coleção e a organização da Box.',
    asset: '/assets/console/icons/storage-pokemon-box.png',
  },
  {
    id: 'store',
    prefix: 'CHAMPION',
    label: 'STORE',
    description: 'Gamepasses e benefícios especiais.',
    asset: '/assets/console/icons/ball-master.png',
  },
];

const SYSTEMS_ITEM = {
  label: 'SISTEMAS',
  description: 'Profissões, progressão e treinamentos.',
  asset: '/assets/console/icons/key-item-rotom-catalog.png',
};

const VIEW_ITEMS: {
  view: Exclude<MenuView, 'main'>;
  label: string;
  /** Parte do nome que some no celular (como CHAMPION STORE). */
  prefix?: string;
  description: string;
  asset: string;
}[] = [
  {
    view: 'fm',
    prefix: 'BEYOND',
    label: 'FM',
    description: 'A rádio do Beyond enquanto você explora.',
    asset: '/assets/console/icons/key-item-poke-flute.png',
  },
  {
    view: 'options',
    label: 'OPÇÕES',
    description: OPTIONS_TEXT,
    asset: '/assets/console/icons/key-item-bicycle.png',
  },
  {
    view: 'help',
    label: 'AJUDA',
    description: 'O Rotom explica os botões do console.',
    asset: '/assets/console/icons/other-item-escape-rope.png',
  },
];

const ADMIN_ITEM = {
  label: 'ADMIN',
  description: 'Central ADM: operações, jogadores, conteúdo e auditoria.',
  asset: '/assets/console/icons/key-item-devon-scope.png',
};

const VIEW_LABELS: Record<MenuView, string> = {
  main: 'Menu principal do Pokémon Beyond',
  options: 'Opções do console',
  help: 'Ajuda do Rotom',
  fm: 'Beyond FM',
};

/** Aquece a rota de um destino do Hub (o mesmo aquecimento dos itens do menu e dos atalhos). */
export function warmProductPath(path: string) {
  const pending = preloadProductRoute(path);
  if (pending) void pending.catch(() => undefined);
}

function currentHistoryState(): MenuHistoryState {
  const state = window.history.state;
  return state && typeof state === 'object' ? (state as MenuHistoryState) : {};
}

function pathIs(prefix: string): boolean {
  return window.location.pathname.replace(/\/+$/, '').startsWith(prefix);
}

/** Leva o foco (o cursor do console) até um item do menu. */
function focusMenuItem(el: HTMLElement | null | undefined) {
  if (!el) return;
  el.setAttribute('data-cursor-on', '');
  el.focus({ preventScroll: true });
}

/** Estado do menu principal para a casca do console (START, SELECT e atalhos). */
export function useHubMenu(): {
  open: boolean;
  view: MenuView;
  openMenu: () => void;
  openMenuAt: (view: MenuView) => void;
  destinations: HubDestinations;
} | null {
  const menu = useContext(HubMenuContext);
  if (!menu) return null;
  return {
    open: menu.open,
    view: menu.view,
    openMenu: menu.openMenu,
    openMenuAt: menu.openMenuAt,
    destinations: menu.destinations,
  };
}

export function HubMenuTrigger() {
  const menu = useContext(HubMenuContext);
  if (!menu) return null;

  return (
    <button
      ref={menu.triggerRef}
      type="button"
      className="hub-menu-trigger"
      aria-haspopup="dialog"
      aria-expanded={menu.open}
      aria-controls="hub-global-menu"
      aria-label="Abrir menu principal"
      onClick={menu.openMenu}
    >
      <span className="hub-menu-trigger-grid" aria-hidden="true">
        <i />
        <i />
        <i />
        <i />
      </span>
      <span>MENU</span>
    </button>
  );
}

/**
 * Onde o MENU é desenhado dentro do console: um portal para `#console-screen`.
 * Enquanto ele está aberto, o conteúdo da página atrás fica inerte (o cursor só anda nos tiles).
 */
export function HubMenuScreen() {
  const menu = useContext(HubMenuContext);
  const [host, setHost] = useState<HTMLElement | null>(null);
  const register = menu?.registerOutlet;
  const open = menu?.open === true;
  const panelRef = menu?.panelRef;

  useLayoutEffect(() => {
    setHost(document.getElementById('console-screen'));
    return register?.();
  }, [register]);

  useLayoutEffect(() => {
    if (!open || !host) return;
    const panel = panelRef?.current;
    if (panel) panel.style.top = `${host.scrollTop}px`;
    host.classList.add('cs-view-menu');
    const behind = Array.from(host.children).filter(
      (child) => child !== panel && !child.hasAttribute('inert'),
    );
    for (const child of behind) child.setAttribute('inert', '');
    return () => {
      host.classList.remove('cs-view-menu');
      for (const child of behind) child.removeAttribute('inert');
    };
  }, [open, host, panelRef]);

  if (!open || !host) return null;
  return createPortal(<HubMenuDialog inConsole />, host);
}

function HubMenuDialog({ inConsole }: { inConsole: boolean }) {
  const menu = useContext(HubMenuContext);
  const [description, setDescription] = useState('');
  if (!menu) return null;
  const { view, active, adminVisible, destinations, dismiss, closeMenu, goBack, setView, panelRef } = menu;
  const adminSelected = pathIs('/admin');
  const systemsSelected = pathIs('/sistemas');

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      goBack();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]') ?? [],
    ).filter((element) => !element.hasAttribute('hidden') && element.tabIndex >= 0);
    if (focusable.length < 2) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  };

  const describe = (text: string) => () => setDescription(text);

  // SISTEMAS (tile do MENU e link da AJUDA): já estando lá, só fecha o menu pelo histórico.
  const openSystems = (event: MouseEvent<HTMLAnchorElement>) => {
    if (systemsSelected) {
      event.preventDefault();
      closeMenu();
      return;
    }
    dismiss();
  };

  const dialog = (
    <dialog
      id="hub-global-menu"
      ref={panelRef}
      open
      className={`hub-menu-screen is-${view}`}
      // Sem aria-modal: com ele o leitor de tela esconderia os controles do console (A, B, START, atalhos),
      // que continuam valendo com o MENU aberto. O que fica atrás na tela está inerte.
      aria-label={VIEW_LABELS[view]}
      data-console-dialog=""
      onKeyDown={onMenuKeyDown}
    >
      {/* B do console e Escape: das sub-telas volta ao MENU; no MENU, fecha. Só para leitor de tela (fora do Tab:
          o teclado tem o B e o Escape). */}
      <button type="button" className="hub-menu-back" tabIndex={-1} data-console-back="" onClick={goBack}>
        Voltar
      </button>

      {view === 'main' ? (
        <>
          <nav className="hub-menu-grid" aria-label="Destinos principais" data-cursor-cols="2">
            {NAV_ITEMS.map((item) => {
              const selected = active === item.id;
              const warmRoute = () => warmProductPath(destinations[item.id]);
              return (
                <a
                  key={item.id}
                  className={`hub-menu-tile is-${item.id}${selected ? ' is-active' : ''}`}
                  href={destinations[item.id]}
                  aria-current={selected ? 'page' : undefined}
                  // o prefixo some no celular, mas o nome acessível continua completo ("CHAMPION STORE")
                  aria-label={item.prefix ? `${item.prefix} ${item.label}` : undefined}
                  data-hub-primary={item.id}
                  data-cursor=""
                  data-lcd={item.description}
                  onClick={(event) => {
                    if (selected) {
                      event.preventDefault();
                      closeMenu();
                      return;
                    }
                    dismiss();
                  }}
                  onFocus={() => {
                    warmRoute();
                    setDescription(item.description);
                  }}
                  onPointerDown={warmRoute}
                  onPointerEnter={() => {
                    warmRoute();
                    setDescription(item.description);
                  }}
                >
                  <img src={item.asset} width={32} height={32} alt="" loading="eager" decoding="async" />
                  <span>
                    {item.prefix ? <span className="hub-menu-tile-prefix">{item.prefix} </span> : null}
                    {item.label}
                  </span>
                </a>
              );
            })}
            <a
              className={`hub-menu-tile is-systems${systemsSelected ? ' is-active' : ''}`}
              href="/sistemas"
              aria-current={systemsSelected ? 'page' : undefined}
              data-hub-primary="systems"
              data-cursor=""
              data-lcd={SYSTEMS_ITEM.description}
              onClick={openSystems}
              onFocus={() => {
                warmProductPath('/sistemas');
                setDescription(SYSTEMS_ITEM.description);
              }}
              onPointerDown={() => warmProductPath('/sistemas')}
              onPointerEnter={() => {
                warmProductPath('/sistemas');
                setDescription(SYSTEMS_ITEM.description);
              }}
            >
              <img src={SYSTEMS_ITEM.asset} width={32} height={32} alt="" loading="eager" decoding="async" />
              <span>{SYSTEMS_ITEM.label}</span>
            </a>
            {inConsole
              ? VIEW_ITEMS.map((item) => (
                  <button
                    key={item.view}
                    type="button"
                    className={`hub-menu-tile is-${item.view}`}
                    aria-label={item.prefix ? `${item.prefix} ${item.label}` : undefined}
                    data-menu-view={item.view}
                    data-cursor=""
                    data-lcd={item.description}
                    onClick={() => setView(item.view)}
                    onFocus={describe(item.description)}
                    onPointerEnter={describe(item.description)}
                  >
                    <img src={item.asset} width={32} height={32} alt="" loading="eager" decoding="async" />
                    <span>
                      {item.prefix ? <span className="hub-menu-tile-prefix">{item.prefix} </span> : null}
                      {item.label}
                    </span>
                  </button>
                ))
              : null}
            {adminVisible ? (
              <a
                className={`hub-menu-tile is-admin${adminSelected ? ' is-active' : ''}`}
                href="/admin"
                aria-current={adminSelected ? 'page' : undefined}
                data-hub-primary="admin"
                data-cursor=""
                data-lcd={ADMIN_ITEM.description}
                onClick={() => dismiss()}
                onFocus={() => {
                  warmProductPath('/admin');
                  setDescription(ADMIN_ITEM.description);
                }}
                onPointerDown={() => warmProductPath('/admin')}
                onPointerEnter={() => {
                  warmProductPath('/admin');
                  setDescription(ADMIN_ITEM.description);
                }}
              >
                <img src={ADMIN_ITEM.asset} width={32} height={32} alt="" loading="eager" decoding="async" />
                <span>{ADMIN_ITEM.label}</span>
              </a>
            ) : null}
          </nav>
          <p className="hub-menu-desc" aria-live="polite">
            {description || 'Escolha um destino com o ✚ e abra com A.'}
          </p>
        </>
      ) : null}

      {view === 'options' ? <MenuOptions /> : null}
      {view === 'help' ? <MenuHelp onSystems={openSystems} /> : null}
      {view === 'fm' ? <MenuFm /> : null}
    </dialog>
  );

  if (inConsole) return dialog;
  return (
    <div
      className="hub-menu-standalone"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) closeMenu();
      }}
    >
      {dialog}
    </div>
  );
}

export function HubNavigation({ active, destinations, children }: HubNavigationProps) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState<MenuView>('main');
  const [outlets, setOutlets] = useState(0);
  const adminState = usePlayerPortalAdmin();
  const adminVisible = adminState.status === 'admin';
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDialogElement>(null);
  const previousViewRef = useRef<MenuView>('main');
  const tokenRef = useRef('');
  const closingRef = useRef(false);

  // Aquecimento das rotas do MENU: o mesmo de antes, mas só quando o navegador está ocioso
  // (não disputa com a primeira tela, a arte do título e as fontes).
  useEffect(() => {
    const prioritySection = active ?? 'journey';
    const preloadTimers: number[] = [];
    const warmAll = () => {
      warmProductPath(destinations[prioritySection]);
      NAV_ITEMS.filter((item) => item.id !== prioritySection).forEach((item, index) => {
        preloadTimers.push(window.setTimeout(() => warmProductPath(destinations[item.id]), 1800 + index * 900));
      });
    };
    const idle = typeof window.requestIdleCallback === 'function';
    const handle = idle
      ? window.requestIdleCallback(warmAll, { timeout: 4000 })
      : window.setTimeout(warmAll, 1200);
    return () => {
      if (idle) window.cancelIdleCallback(handle);
      else window.clearTimeout(handle);
      for (const timer of preloadTimers) window.clearTimeout(timer);
    };
  }, [active, destinations]);

  useEffect(() => {
    const onPopState = () => {
      closingRef.current = false;
      if (open && shouldCloseOnPop(currentHistoryState(), tokenRef.current)) {
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    // Trocou de rota (atalho do console, link de dentro do menu): o menu não fica aberto sobre a nova tela.
    const onNavigation = () => {
      if (open) setOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('pokemon-beyond:navigation', onNavigation);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('pokemon-beyond:navigation', onNavigation);
    };
  }, [open]);

  useEffect(() => {
    if (!open) closingRef.current = false;
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [open]);

  // Ao abrir ou trocar de sub-tela, o cursor vai para o item certo (o atual, ou o tile de onde se veio).
  useEffect(() => {
    if (!open) {
      previousViewRef.current = 'main';
      return;
    }
    const cameFrom = previousViewRef.current;
    previousViewRef.current = view;
    const focusFrame = window.requestAnimationFrame(() => {
      const panel = panelRef.current;
      if (!panel) return;
      // cada sub-tela abre no alto do papel (uma fala que pegou o cursor antes não deixa a tela rolada)
      panel.scrollTop = 0;
      const back = view === 'main' && cameFrom !== 'main'
        ? panel.querySelector<HTMLElement>(`[data-menu-view="${cameFrom}"]`)
        : null;
      const preferred =
        panel.querySelector<HTMLElement>('[data-cursor-start]') ??
        panel.querySelector<HTMLElement>('[aria-current="page"][data-cursor]');
      const fallback = panel.querySelector<HTMLElement>(
        '[data-cursor], a[href], button:not([hidden]):not([data-console-back])',
      );
      // de volta ao MENU: o cursor no tile de onde se veio, rolado até ele ficar inteiro (tela baixa)
      if (back) focusCursor(panel, back);
      // Ajuda (aprovada na etapa 1): rola até a fala do Rotom, onde está o cursor (tela baixa: o Rotom inteiro)
      else if (view === 'help' && preferred) focusCursor(panel, preferred);
      // FM pelo link de recuperação: o cursor no bloco de recuperação, rolado até ele (o ZIP inteiro à vista)
      else if (view === 'fm' && preferred?.classList.contains('fm-recovery-key'))
        focusCursor(panel, preferred);
      else focusMenuItem(preferred ?? fallback);
    });
    return () => window.cancelAnimationFrame(focusFrame);
  }, [open, view]);

  const registerOutlet = useCallback(() => {
    setOutlets((count) => count + 1);
    return () => setOutlets((count) => count - 1);
  }, []);

  const openMenuAt = (nextView: MenuView) => {
    const plan = planMenuOpen(open, nextView);
    if (plan.pushHistory) {
      for (const item of NAV_ITEMS) warmProductPath(destinations[item.id]);
      warmProductPath('/sistemas');
      if (adminVisible) warmProductPath('/admin');
      const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      tokenRef.current = token;
      closingRef.current = false;
      // A entrada do MENU já nasce com a profundidade d+1 (o B de quem navegar dali volta certo).
      window.history.pushState(
        { ...menuHistoryState(currentHistoryState()), hubMenu: true, hubMenuId: token },
        '',
        window.location.href,
      );
      setOpen(true);
    }
    setView(plan.view);
  };

  const openMenu = () => openMenuAt('main');

  const closeMenu = () => {
    if (!open) return;
    const plan = planMenuClose({
      closing: closingRef.current,
      state: currentHistoryState(),
      token: tokenRef.current,
    });
    if (plan === 'ignore') return;
    if (plan === 'back') {
      // Uma volta só: um segundo B/Escape antes do popstate não pode sair da página.
      closingRef.current = true;
      window.history.back();
      return;
    }
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const goBack = () => {
    const next = menuBack(view);
    if (next.close) closeMenu();
    else setView(next.view);
  };

  const value: HubMenuContextValue = {
    open,
    view,
    openMenu,
    openMenuAt,
    triggerRef,
    destinations,
    registerOutlet,
    active,
    adminVisible,
    closeMenu,
    dismiss: () => setOpen(false),
    goBack,
    setView,
    panelRef,
  };

  return (
    <HubMenuContext.Provider value={value}>
      <div className="hub-with-navigation">
        <div className="hub-navigation-content">{children}</div>
        {open && outlets === 0 ? <HubMenuDialog inConsole={false} /> : null}
      </div>
    </HubMenuContext.Provider>
  );
}
