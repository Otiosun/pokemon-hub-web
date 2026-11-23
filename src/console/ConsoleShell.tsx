import {
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  type HubSection,
  HubMenuScreen,
  type MenuView,
  useHubMenu,
  warmProductPath,
} from '../components/HubNavigation';
import type { HubDestinations } from '../navigation/hubNavigationSession';
import { ConsoleProviders, useConsoleShellState } from './ConsoleContext';
import type { ConsoleAction } from './consoleInput';
import { cycleSkin, SKINS } from './consolePrefs';
import { prefersReducedMotion } from './reducedMotion';
import { swallowBackAfterMenuClose } from './screens/menuView';
import { TitleScreen, useTitleBoot } from './screens/TitleScreen';
import { sfx } from './sfx';
import { titlePress } from './titleBoot';
import { cursorItems, focusCursor, stepCursor, useConsoleKeyboard } from './useConsoleInput';
import './console.css';

const ITEM_ICONS = 'https://raw.githubusercontent.com/msikma/pokesprite/master/items';

type SectionInfo = { title: string; green: string; text: string };

const SECTION_INFO: Record<HubSection, SectionInfo> = {
  journey: { title: 'JORNADA', green: 'JORNADA', text: 'Seu Trainer Card, insígnias e benefícios.' },
  pokedex: { title: 'POKÉDEX', green: 'POKÉDEX', text: 'Espécies, descoberta e pesquisa.' },
  box: { title: 'BOX', green: 'BOX', text: 'Seu time, sua coleção e a organização da Box.' },
  store: { title: 'CHAMPION STORE', green: 'STORE', text: 'Gamepasses e benefícios especiais.' },
};

const SYSTEMS_INFO: SectionInfo = {
  title: 'SISTEMAS',
  green: 'SISTEMAS',
  text: 'Profissões, progressão e treinamentos.',
};
const HUB_INFO: SectionInfo = { title: 'POKÉMON BEYOND', green: 'BEYOND', text: 'O Hub do treinador.' };

type Shortcut = {
  key: string;
  label: string;
  name: string;
  icon: string;
  href?: (destinations: HubDestinations) => string;
  /** Atalhos sem rota abrem o MENU direto na sub-tela. */
  view?: MenuView;
};

// FM entra na etapa 6 (Beyond FM vira tela do console); MENU ocupa as duas últimas casas.
const SHORTCUTS: readonly Shortcut[] = [
  { key: 'journey', label: 'JORN', name: 'Jornada', icon: 'key-item/town-map', href: (d) => d.journey },
  { key: 'dex', label: 'DEX', name: 'Pokédex', icon: 'evo-item/thunder-stone', href: (d) => d.pokedex },
  { key: 'team', label: 'TIME', name: 'Time', icon: 'ball/poke', href: () => '/team' },
  { key: 'bag', label: 'BOLSA', name: 'Bolsa', icon: 'medicine/potion', href: () => '/jornada/inventario' },
  { key: 'store', label: 'STORE', name: 'Champion Store', icon: 'ball/master', href: (d) => d.store },
  { key: 'benefits', label: 'BENEF', name: 'Benefícios', icon: 'hold-item/lucky-egg', href: () => '/jornada/beneficios' },
  { key: 'options', label: 'OPÇ', name: 'Opções', icon: 'key-item/bicycle', view: 'options' },
  { key: 'help', label: 'AJUDA', name: 'Ajuda', icon: 'other-item/escape-rope', view: 'help' },
  { key: 'menu', label: 'MENU', name: 'Menu principal', icon: 'ball/great', view: 'main' },
];

function sectionInfo(section: HubSection | null): SectionInfo {
  if (section) return SECTION_INFO[section];
  return window.location.pathname.startsWith('/sistemas') ? SYSTEMS_INFO : HUB_INFO;
}

function pathOnly(href: string): string {
  return href.split(/[?#]/, 1)[0]?.replace(/\/+$/, '') || '/';
}

function clockText(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

/** Hora local HH:MM, trocando na virada de cada minuto. */
function useClock(): string {
  const [now, setNow] = useState(() => clockText(new Date()));
  useEffect(() => {
    let interval = 0;
    const tick = () => setNow(clockText(new Date()));
    const timeout = window.setTimeout(
      () => {
        tick();
        interval = window.setInterval(tick, 60_000);
      },
      60_000 - (Date.now() % 60_000),
    );
    return () => {
      window.clearTimeout(timeout);
      window.clearInterval(interval);
    };
  }, []);
  return now;
}

/**
 * O diálogo desenhado na tela que está por cima (MENU, caixa SIM/NÃO): o último que não está inerte.
 * Com ele aberto, cursor, A e B andam só dentro dele.
 */
function topConsoleDialog(view: HTMLElement): HTMLElement | null {
  const open = Array.from(view.querySelectorAll<HTMLElement>('[data-console-dialog]')).filter(
    (dialog) => !dialog.closest('[inert]'),
  );
  return open[open.length - 1] ?? null;
}

function itemText(el: HTMLElement): string {
  const text =
    el.dataset.lcd ?? el.getAttribute('aria-label') ?? el.textContent?.replace(/\s+/g, ' ') ?? '';
  return text.trim().slice(0, 90);
}

/** Os botões do console não roubam o foco da tela: o cursor continua onde estava. */
function keepScreenFocus(event: MouseEvent) {
  event.preventDefault();
}

// Enquanto a tela-título está ligada, a moldura fala dela.
const TITLE_CHROME = {
  title: 'POKÉMON BEYOND',
  green: 'BEYOND',
  lcd: { title: 'POKÉMON BEYOND', text: 'Aperte START, A ou toque na tela.' },
  hints: (
    <>
      <b>A</b> ou <b>START</b> ligar o console
    </>
  ),
};

const DEFAULT_HINTS = (
  <>
    <b>✚</b> escolher <b>A</b> abrir <b>B</b> voltar
  </>
);

// Enquanto o MENU está aberto, a moldura fala dele (sem mexer no que a página declarou).
const MENU_CHROME: Record<MenuView, { title: string; hints: ReactNode }> = {
  main: {
    title: 'MENU',
    hints: (
      <>
        <b>✚</b> escolher <b>A</b> abrir <b>SELECT</b> ajuda
      </>
    ),
  },
  options: {
    title: 'OPÇÕES',
    hints: (
      <>
        <b>◀ ▶</b> mudar <b>A</b> trocar <b>B</b> voltar
      </>
    ),
  },
  help: {
    title: 'AJUDA',
    hints: (
      <>
        <b>A</b> próxima fala <b>B</b> voltar
      </>
    ),
  },
};

export function ConsoleShell({
  section,
  children,
}: {
  section: HubSection | null;
  children: ReactNode;
}) {
  const menu = useHubMenu();
  const { chrome, setChrome, prefs, talking, setTalking } = useConsoleShellState();
  const clock = useClock();
  const screenRef = useRef<HTMLDivElement>(null);
  const lastCursorRef = useRef<HTMLElement | null>(null);
  const [pressed, setPressed] = useState<ConsoleAction | null>(null);
  const [toast, setToast] = useState(0);
  const [focusText, setFocusText] = useState<string | null>(null);
  const path = window.location.pathname;
  const info = sectionInfo(section);
  const titleBoot = useTitleBoot(() => {
    setLidOpening(false);
    screenRef.current?.focus({ preventScroll: true });
  });
  const titleOn = titleBoot.active;
  // Computador: a tampa abre na dobradiça só na primeira entrada (quando a tela-título aparece).
  // Movimento reduzido: a tampa já está aberta (sem animationend, a perspective ficaria presa).
  const [lidOpening, setLidOpening] = useState(() => titleOn && !prefersReducedMotion());

  // A página inteira não rola enquanto o console está montado; só a tela do console rola.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('cs-mounted');
    return () => root.classList.remove('cs-mounted');
  }, []);

  // Sons só depois do primeiro gesto.
  useEffect(() => {
    const unlock = () => {
      sfx.unlock();
      document.removeEventListener('pointerdown', unlock, true);
      document.removeEventListener('keydown', unlock, true);
    };
    document.addEventListener('pointerdown', unlock, true);
    document.addEventListener('keydown', unlock, true);
    return () => {
      document.removeEventListener('pointerdown', unlock, true);
      document.removeEventListener('keydown', unlock, true);
    };
  }, []);

  // Nova rota: a tela volta ao topo e o cursor recomeça.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a troca de rota é o gatilho
  useEffect(() => {
    screenRef.current?.scrollTo({ top: 0 });
    lastCursorRef.current = null;
    setFocusText(null);
  }, [path]);

  // Ao abrir ou fechar o MENU, o cursor e o LCD recomeçam.
  const menuOpen = menu?.open === true;
  const menuClosedAtRef = useRef<number | null>(null);
  const menuWasOpenRef = useRef(false);
  useEffect(() => {
    lastCursorRef.current = null;
    setFocusText(null);
    if (menuWasOpenRef.current && !menuOpen) menuClosedAtRef.current = Date.now();
    menuWasOpenRef.current = menuOpen;
  }, [menuOpen]);

  // O LCD preto comenta o item sob o cursor.
  useEffect(() => {
    const screen = screenRef.current;
    if (!screen) return;
    const onFocusIn = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement)) return;
      const item = event.target.closest<HTMLElement>('[data-cursor]');
      if (!item) return;
      lastCursorRef.current = item;
      setFocusText(itemText(item));
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) event.target.removeAttribute('data-cursor-on');
    };
    screen.addEventListener('focusin', onFocusIn);
    screen.addEventListener('focusout', onFocusOut);
    return () => {
      screen.removeEventListener('focusin', onFocusIn);
      screen.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  // Botão apertado pelo teclado também afunda na tela.
  useEffect(() => {
    if (!pressed) return;
    const timer = window.setTimeout(() => setPressed(null), 140);
    return () => window.clearTimeout(timer);
  }, [pressed]);

  const currentTarget = useCallback((scope: HTMLElement): HTMLElement | null => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== scope && scope.contains(active)) return active;
    const last = lastCursorRef.current;
    return last?.isConnected && scope.contains(last) ? last : null;
  }, []);

  const openMenuAt = (view: MenuView) => {
    sfx.play('start');
    menu?.openMenuAt(view);
  };

  const press = (action: ConsoleAction) => {
    setPressed(action);
    // Tela-título: A e START ligam; só a skin funciona junto; o resto fica parado.
    if (titleOn) {
      const gate = titlePress(action);
      if (gate === 'start') titleBoot.start();
      if (gate !== 'pass') return;
    }
    const view = screenRef.current;
    if (!view) return;
    // Com o MENU ou uma caixa SIM/NÃO aberta, cursor, A e B andam só dentro dela.
    const screen = topConsoleDialog(view) ?? view;

    switch (action) {
      case 'up':
      case 'down':
      case 'left':
      case 'right': {
        const items = cursorItems(screen);
        if (items.length === 0) {
          if (action === 'up' || action === 'down') {
            const step = Math.max(48, screen.clientHeight * 0.3);
            screen.scrollBy({ top: action === 'down' ? step : -step });
          }
          return;
        }
        const current = currentTarget(screen)?.closest<HTMLElement>('[data-cursor]') ?? null;
        // Linhas de opção (◀ valor ▶): esquerda/direita mudam o valor em vez de mover o cursor.
        if (current?.hasAttribute('data-cursor-adjust') && (action === 'left' || action === 'right')) {
          current.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: action === 'left' ? 'ArrowLeft' : 'ArrowRight',
              bubbles: true,
              cancelable: true,
            }),
          );
          return;
        }
        const next =
          current && items.includes(current) ? stepCursor(screen, items, current, action) : items[0];
        if (!next || next === current) return;
        focusCursor(screen, next);
        sfx.play('cursor');
        return;
      }
      case 'a': {
        const current = currentTarget(screen);
        if (current) {
          sfx.play('select');
          current.click();
          return;
        }
        const first = cursorItems(screen)[0];
        if (first) {
          focusCursor(screen, first);
          sfx.play('cursor');
        } else {
          sfx.play('error');
        }
        return;
      }
      case 'b': {
        const back = screen.querySelector<HTMLElement>('[data-console-back]');
        // Duplo toque no B: o primeiro fechou o MENU, o segundo não sai da página.
        if (!back && swallowBackAfterMenuClose(menuClosedAtRef.current, Date.now())) return;
        if (back) {
          sfx.play('back');
          back.click();
        } else if (window.history.length > 1) {
          sfx.play('back');
          window.history.back();
        } else {
          sfx.play('error');
        }
        return;
      }
      case 'start':
        openMenuAt('main');
        return;
      case 'select':
        openMenuAt('help');
        return;
      case 'skin': {
        const next = cycleSkin(prefs.skin, 1);
        prefs.setSkin(next);
        setToast((n) => n + 1);
        sfx.play('skin');
        return;
      }
    }
  };

  useConsoleKeyboard(
    press,
    (field) => {
      field.blur();
      screenRef.current?.focus({ preventScroll: true });
    },
    () => screenRef.current,
  );

  const menuChrome = menu?.open ? MENU_CHROME[menu.view] : null;
  const title = titleOn ? TITLE_CHROME.title : (menuChrome?.title ?? chrome?.title ?? info.title);
  const hints = titleOn ? TITLE_CHROME.hints : (menuChrome?.hints ?? chrome?.hints ?? DEFAULT_HINTS);
  const green = titleOn ? TITLE_CHROME.green : menuChrome ? 'MENU' : (chrome?.green ?? info.green);
  const lcd = titleOn
    ? TITLE_CHROME.lcd
    : focusText
      ? { title, text: focusText }
      : (chrome?.lcd ?? { title: info.title, text: info.text });
  const skinName = SKINS.find((s) => s.id === prefs.skin)?.name ?? '';
  const isPressed = (action: ConsoleAction) => (pressed === action ? '' : undefined);
  const currentPath = pathOnly(path);

  return (
    <ConsoleProviders setChrome={setChrome} prefs={prefs} setTalking={setTalking}>
      <div className="cs-stage">
        <div
          className={talking ? 'cs-dex is-talking' : 'cs-dex'}
          data-skin={prefs.skin}
          data-lid={lidOpening ? 'opening' : undefined}
          onAnimationEnd={(event) => {
            if (event.animationName === 'cs-lid-open') setLidOpening(false);
          }}
        >
          <span className="cs-body" aria-hidden="true" />

          <div className="cs-lid">
            <div className="cs-top" aria-hidden="true">
              <span className="cs-lens">
                <i />
              </span>
              <span className="cs-leds">
                <i className="cs-led-r" />
                <i className="cs-led-y" />
                <i className="cs-led-g" />
              </span>
            </div>

            <div className="cs-bezel">
              <span className="cs-bezel-plate" aria-hidden="true" />
              <span className="cs-bezel-dots" aria-hidden="true">
                <i />
                <i />
              </span>
              <div className="cs-glass">
                <div className="cs-screen">
                  <div className="cs-bar">
                    <span className="cs-bar-title">{title}</span>
                    <span className="cs-bar-right">
                      <time className="cs-clock">{clock}</time>
                      <span className="cs-bat" aria-hidden="true" />
                    </span>
                  </div>
                  <div
                    id="console-screen"
                    className={titleOn ? 'cs-view cs-view-title' : 'cs-view'}
                    ref={screenRef}
                    tabIndex={-1}
                  >
                    {/* A rota já carrega embaixo da tela-título, mas fica inerte até ligar. */}
                    <div className="cs-route" inert={titleOn || undefined}>
                      {children}
                    </div>
                    {titleOn ? <TitleScreen phase={titleBoot.phase} onStart={titleBoot.start} /> : null}
                  </div>
                  <div className="cs-hints">{hints}</div>
                </div>
              </div>
              <span className="cs-bezel-led" aria-hidden="true" />
              <span className="cs-bezel-speaker" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
            </div>
          </div>

          <div className="cs-base">
            <nav className="cs-keypad" aria-label="Atalhos" inert={titleOn || undefined}>
              {SHORTCUTS.map((shortcut) => {
                const content = (
                  <>
                    <img src={`${ITEM_ICONS}/${shortcut.icon}.png`} alt="" decoding="async" />
                    <span>{shortcut.label}</span>
                  </>
                );
                if (shortcut.href && menu) {
                  const href = shortcut.href(menu.destinations);
                  const here = pathOnly(href) === currentPath;
                  const warm = () => warmProductPath(pathOnly(href));
                  return (
                    <a
                      key={shortcut.key}
                      className="cs-key"
                      href={href}
                      aria-label={shortcut.name}
                      aria-current={here ? 'page' : undefined}
                      onClick={(event) => {
                        warm();
                        if (here) {
                          // Já está nesta tela: nada de recarregar.
                          event.preventDefault();
                          sfx.play('error');
                          return;
                        }
                        sfx.play('select');
                      }}
                      onFocus={warm}
                      onPointerDown={warm}
                      onPointerEnter={warm}
                    >
                      {content}
                    </a>
                  );
                }
                return (
                  <button
                    key={shortcut.key}
                    type="button"
                    className={`cs-key${shortcut.key === 'menu' ? ' cs-key-wide' : ''}`}
                    aria-label={shortcut.name}
                    onClick={() => openMenuAt(shortcut.view ?? 'main')}
                  >
                    {content}
                  </button>
                );
              })}
            </nav>
            <div className="cs-info">
              <b>{lcd.title}</b>
              <span>{lcd.text}</span>
            </div>
            <div className="cs-minis" aria-hidden="true">
              <i>---/386</i>
              <i>Nv--</i>
            </div>
          </div>

          <div className="cs-controls">
            <div className="cs-dpad">
              <button
                type="button"
                className="cs-d-up"
                aria-label="Cima"
                data-pressed={isPressed('up')}
                onMouseDown={keepScreenFocus}
                onClick={() => press('up')}
              />
              <button
                type="button"
                className="cs-d-left"
                aria-label="Esquerda"
                data-pressed={isPressed('left')}
                onMouseDown={keepScreenFocus}
                onClick={() => press('left')}
              />
              <i className="cs-d-mid" aria-hidden="true" />
              <button
                type="button"
                className="cs-d-right"
                aria-label="Direita"
                data-pressed={isPressed('right')}
                onMouseDown={keepScreenFocus}
                onClick={() => press('right')}
              />
              <button
                type="button"
                className="cs-d-down"
                aria-label="Baixo"
                data-pressed={isPressed('down')}
                onMouseDown={keepScreenFocus}
                onClick={() => press('down')}
              />
            </div>

            <div className="cs-pills">
              <button
                type="button"
                className="cs-start"
                data-console-action="start"
                aria-label="START: abre o menu"
                data-pressed={isPressed('start')}
                onMouseDown={keepScreenFocus}
                onClick={() => press('start')}
              >
                <span>START</span>
              </button>
              <button
                type="button"
                className="cs-skin"
                aria-label={`Trocar a skin do console (agora: ${skinName})`}
                data-pressed={isPressed('skin')}
                onMouseDown={keepScreenFocus}
                onClick={() => press('skin')}
              >
                <span className="cs-skin-dome" aria-hidden="true" />
                <span className="cs-skin-label" aria-hidden="true">
                  SKIN
                </span>
              </button>
            </div>

            <button
              type="button"
              className="cs-green"
              aria-label={`Tela verde: ${green}. Abre a ajuda (SELECT)`}
              data-pressed={isPressed('select')}
              onMouseDown={keepScreenFocus}
              onClick={() => press('select')}
            >
              <span className="cs-green-os" aria-hidden="true">
                BEYOND OS
              </span>
              <span className="cs-green-text">{green}</span>
            </button>

            <div className="cs-ab">
              <button
                type="button"
                className="cs-key-b"
                data-console-action="b"
                aria-label="B: voltar"
                data-pressed={isPressed('b')}
                onMouseDown={keepScreenFocus}
                onClick={() => press('b')}
              >
                <span>B</span>
              </button>
              <button
                type="button"
                className="cs-key-a"
                data-console-action="a"
                aria-label="A: confirmar"
                data-pressed={isPressed('a')}
                onMouseDown={keepScreenFocus}
                onClick={() => press('a')}
              >
                <span>A</span>
              </button>
            </div>
          </div>

          <HubMenuScreen />

          {toast > 0 ? (
            <p key={toast} className="cs-skin-name" role="status">
              {skinName}
            </p>
          ) : null}
        </div>
      </div>
    </ConsoleProviders>
  );
}
