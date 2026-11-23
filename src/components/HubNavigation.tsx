import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react';
import type { HubDestinations, HubSection } from '../navigation/hubNavigationSession';
import { preloadProductRoute } from '../navigation/productRoutePreload';
import { usePlayerPortalAdmin } from '../player-api/usePlayerPortalAdmin';
import './hub-navigation.css';
import './hub-navigation-pokedex-compact.css';

export type { HubSection } from '../navigation/hubNavigationSession';

type HubNavigationProps = {
  active: HubSection | null;
  destinations: HubDestinations;
  children: ReactNode;
};

type NavItem = {
  id: HubSection;
  label: string;
  description: string;
  asset: string;
};

type MenuHistoryState = Record<string, unknown> & {
  hubMenu?: boolean;
};

type HubMenuContextValue = {
  open: boolean;
  openMenu: () => void;
  triggerRef: RefObject<HTMLButtonElement | null>;
  destinations: HubDestinations;
};

const HubMenuContext = createContext<HubMenuContextValue | null>(null);

const POKESPRITE_ITEMS = 'https://raw.githubusercontent.com/msikma/pokesprite/master/items-outline';
const HUB_BRAND_ASSET = `${POKESPRITE_ITEMS}/ball/poke.png`;

const NAV_ITEMS: NavItem[] = [
  {
    id: 'journey',
    label: 'JORNADA',
    description: 'Perfil e registro do treinador',
    asset: `${POKESPRITE_ITEMS}/key-item/adventure-guide.png`,
  },
  {
    id: 'pokedex',
    label: 'POKÉDEX',
    description: 'Espécies, descoberta e pesquisa',
    asset: `${POKESPRITE_ITEMS}/key-item/poke-radar.png`,
  },
  {
    id: 'box',
    label: 'BOX',
    description: 'Time, coleção e organização',
    asset: `${POKESPRITE_ITEMS}/storage/pokemon-box.png`,
  },
  {
    id: 'store',
    label: 'CHAMPION STORE',
    description: 'Gamepasses e benefícios especiais',
    asset: `${POKESPRITE_ITEMS}/key-item/coin-case.png`,
  },
];

function warmProductPath(path: string) {
  const pending = preloadProductRoute(path);
  if (pending) void pending.catch(() => undefined);
}

function currentHistoryState(): MenuHistoryState {
  const state = window.history.state;
  return state && typeof state === 'object' ? (state as MenuHistoryState) : {};
}

/** Estado do menu principal para a casca do console (START, SELECT e atalhos). */
export function useHubMenu(): { open: boolean; openMenu: () => void; destinations: HubDestinations } | null {
  const menu = useContext(HubMenuContext);
  if (!menu) return null;
  return { open: menu.open, openMenu: menu.openMenu, destinations: menu.destinations };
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

export function HubNavigation({ active, destinations, children }: HubNavigationProps) {
  const [open, setOpen] = useState(false);
  const adminState = usePlayerPortalAdmin();
  const adminVisible = adminState.status === 'admin';
  const adminSelected = window.location.pathname.replace(/\/+$/, '').startsWith('/admin');
  const systemsSelected = window.location.pathname.replace(/\/+$/, '').startsWith('/sistemas');
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const prioritySection = active ?? 'journey';
    warmProductPath(destinations[prioritySection]);
    const preloadTimers = NAV_ITEMS
      .filter((item) => item.id !== prioritySection)
      .map((item, index) =>
        window.setTimeout(() => warmProductPath(destinations[item.id]), 1800 + index * 900),
      );
    return () => {
      for (const timer of preloadTimers) window.clearTimeout(timer);
    };
  }, [active, destinations]);

  useEffect(() => {
    const onPopState = () => {
      if (open && !currentHistoryState().hubMenu) {
        setOpen(false);
        requestAnimationFrame(() => triggerRef.current?.focus());
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    const focusFrame = window.requestAnimationFrame(() => {
      const preferred = panelRef.current?.querySelector<HTMLElement>('[aria-current="page"]');
      const fallback = panelRef.current?.querySelector<HTMLElement>('a[href], button');
      (preferred ?? fallback)?.focus();
    });
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.documentElement.style.overflow = previousOverflow;
    };
  }, [open]);

  const openMenu = () => {
    if (open) return;
    for (const item of NAV_ITEMS) warmProductPath(destinations[item.id]);
    warmProductPath('/sistemas');
    if (adminVisible) warmProductPath('/admin');
    window.history.pushState({ ...currentHistoryState(), hubMenu: true }, '', window.location.href);
    setOpen(true);
  };

  const closeMenu = () => {
    if (!open) return;
    if (currentHistoryState().hubMenu) {
      window.history.back();
      return;
    }
    setOpen(false);
    requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDialogElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      closeMenu();
      return;
    }
    if (event.key !== 'Tab') return;
    const focusable = Array.from(
      panelRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex="0"]') ?? [],
    ).filter((element) => !element.hasAttribute('hidden'));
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

  return (
    <HubMenuContext.Provider value={{ open, openMenu, triggerRef, destinations }}>
      <div className="hub-with-navigation">
        <div className="hub-navigation-content">{children}</div>

        {active === 'pokedex' ? (
          <button
            ref={triggerRef}
            type="button"
            className="hub-menu-trigger hub-pokedex-menu-trigger"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls="hub-global-menu"
            aria-label="Abrir menu principal"
            onClick={openMenu}
          >
            <span className="hub-menu-trigger-grid" aria-hidden="true">
              <i />
              <i />
              <i />
              <i />
            </span>
            <span>MENU</span>
          </button>
        ) : null}

        {open ? (
          <div
            className="hub-menu-backdrop"
            onPointerDown={(event) => {
              if (event.target === event.currentTarget) closeMenu();
            }}
          >
            <dialog
              id="hub-global-menu"
              ref={panelRef}
              open
              className="hub-menu-panel"
              aria-modal="true"
              aria-label="Navegação principal do Pokémon Beyond"
              onKeyDown={onMenuKeyDown}
            >
              <header className="hub-menu-header">
                <div className="hub-menu-brand">
                  <span className="hub-menu-brand-asset" aria-hidden="true">
                    <img src={HUB_BRAND_ASSET} alt="" decoding="async" />
                  </span>
                  <div>
                    <strong>POKÉMON BEYOND</strong>
                    <span>{adminVisible ? 'JORNADA · POKÉDEX · BOX · STORE · SISTEMAS · ADM' : 'JORNADA · POKÉDEX · BOX · STORE · SISTEMAS'}</span>
                  </div>
                </div>
                <button type="button" className="hub-menu-close" onClick={closeMenu} aria-label="Fechar menu">
                  ×
                </button>
              </header>

              <nav className="hub-menu-grid" aria-label="Destinos principais">
                {NAV_ITEMS.map((item) => {
                  const selected = active === item.id;
                  const warmRoute = () => warmProductPath(destinations[item.id]);
                  return (
                    <a
                      key={item.id}
                      className={`hub-menu-tile is-${item.id}${selected ? ' is-active' : ''}`}
                      href={destinations[item.id]}
                      aria-current={selected ? 'page' : undefined}
                      data-hub-primary={item.id}
                      onClick={(event) => {
                        if (selected) {
                          event.preventDefault();
                          closeMenu();
                          return;
                        }
                        setOpen(false);
                      }}
                      onFocus={warmRoute}
                      onPointerDown={warmRoute}
                      onPointerEnter={warmRoute}
                    >
                      <span className="hub-menu-tile-icon" aria-hidden="true">
                        <img src={item.asset} alt="" loading="eager" decoding="async" />
                      </span>
                      <span className="hub-menu-tile-copy">
                        <strong>{item.label}</strong>
                        <small>{item.description}</small>
                      </span>
                      <span className="hub-menu-tile-end">
                        {selected ? <small>ATUAL</small> : null}
                        <span aria-hidden="true">›</span>
                      </span>
                    </a>
                  );
                })}
                <a
                  className={`hub-menu-tile is-systems${systemsSelected ? ' is-active' : ''}`}
                  href="/sistemas"
                  aria-current={systemsSelected ? 'page' : undefined}
                  data-hub-primary="systems"
                  onClick={() => setOpen(false)}
                  onFocus={() => warmProductPath('/sistemas')}
                  onPointerDown={() => warmProductPath('/sistemas')}
                  onPointerEnter={() => warmProductPath('/sistemas')}
                >
                  <span className="hub-menu-tile-icon hub-menu-admin-icon" aria-hidden="true">
                    SYS
                  </span>
                  <span className="hub-menu-tile-copy">
                    <strong>SISTEMAS</strong>
                    <small>Profissões, progressão e treinamentos</small>
                  </span>
                  <span className="hub-menu-tile-end">
                    {systemsSelected ? <small>ATUAL</small> : null}
                    <span aria-hidden="true">›</span>
                  </span>
                </a>
                {adminVisible ? (
                  <a
                    className={`hub-menu-tile is-admin${adminSelected ? ' is-active' : ''}`}
                    href="/admin"
                    aria-current={adminSelected ? 'page' : undefined}
                    data-hub-primary="admin"
                    onClick={() => setOpen(false)}
                    onFocus={() => warmProductPath('/admin')}
                    onPointerDown={() => warmProductPath('/admin')}
                    onPointerEnter={() => warmProductPath('/admin')}
                  >
                    <span className="hub-menu-tile-icon hub-menu-admin-icon" aria-hidden="true">
                      ADM
                    </span>
                    <span className="hub-menu-tile-copy">
                      <strong>CENTRAL ADM</strong>
                      <small>Operações, jogadores, conteúdo e auditoria</small>
                    </span>
                    <span className="hub-menu-tile-end">
                      {adminSelected ? <small>ATUAL</small> : null}
                      <span aria-hidden="true">›</span>
                    </span>
                  </a>
                ) : null}
              </nav>

              <footer className="hub-menu-foot">
                <span>TIME</span>
                <strong>DENTRO DA BOX</strong>
              </footer>
            </dialog>
          </div>
        ) : null}
      </div>
    </HubMenuContext.Provider>
  );
}
