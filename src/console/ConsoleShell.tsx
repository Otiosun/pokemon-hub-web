import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import {
  type HubSection,
  HubMenuScreen,
  type MenuView,
  useHubMenu,
  warmProductPath,
} from '../components/HubNavigation';
import type { HubDestinations } from '../navigation/hubNavigationSession';
import { usePlayerPortalBrowserSession } from '../player-api/playerPortalBrowserSession';
import { ConsoleProviders, useConsoleShellState } from './ConsoleContext';
import { consoleHints } from './consoleHints';
import type { ConsoleAction } from './consoleInput';
import { cycleSkin, SKINS } from './consolePrefs';
import {
  backHint,
  documentTitle,
  hoverMovesCursor,
  itemSound,
  NO_BACK_TEXT,
  navigationKind,
  planBack,
} from './consoleRules';
import { adjustAxisFor } from './cursorGrid';
import { hubDepth, recordHubNavigation, setHubDepth, subscribeHubDepth } from './hubDepth';
import { isEditableTarget } from './consoleInput';
import { lidFitsNow, prefersReducedMotion } from './reducedMotion';
import { DIALOG_OPEN_SELECTOR, dialogHoldsAction } from './keyGuard';
import { moreShouldBlink, nextShortMark } from './shortScreen';
import { OPTIONS_TEXT, swallowBackAfterMenuClose } from './screens/menuView';
import { TitleScreen, useTitleBoot } from './screens/TitleScreen';
import { PlateText } from './PlateText';
import { plateFont } from './plateFont';
import {
  knownDexMini,
  knownLevelMini,
  learnFromMinis,
  miniOwner,
  syncMiniOwner,
} from './screenMemory';
import { isAudioActivation, sfx } from './sfx';
import { readItemLcd } from './consoleLcd';
import { fmStation, useFmSelect } from './fm/fmStation';
import { fmRecoveryStep } from './fm/fmRecovery';
import { fmGreen, fmHints, fmLcd } from './fm/fmView';
import {
  type Box,
  onShrinkTarget,
  planScreenChange,
  relativeBox,
  type ScreenTransition,
  screenTransition,
} from './consoleTransition';
import { titlePress } from './titleBoot';
import { cursorItems, focusCursor, stepCursor, useConsoleKeyboard } from './useConsoleInput';
import { useScreenMore } from './useScreenMore';
import './console.css';

const ITEM_ICONS = '/assets/console/icons';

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
  /** O que o LCD diz com a tecla sob o mouse ou com foco. */
  lcdTitle: string;
  lcdText: string;
};

// As 10 teclas da DA §5, em duas fileiras regulares de 5 (como o protótipo).
const SHORTCUTS: readonly Shortcut[] = [
  {
    key: 'journey',
    label: 'JORN',
    name: 'Jornada',
    icon: 'key-item/town-map',
    href: (d) => d.journey,
    lcdTitle: 'JORNADA',
    lcdText: 'Seu Trainer Card, insígnias e benefícios.',
  },
  {
    key: 'dex',
    label: 'DEX',
    name: 'Pokédex',
    icon: 'evo-item/thunder-stone',
    href: (d) => d.pokedex,
    lcdTitle: 'POKÉDEX',
    lcdText: 'Espécies, descoberta e pesquisa.',
  },
  {
    key: 'team',
    label: 'TIME',
    name: 'Time',
    icon: 'ball/poke',
    href: () => '/team',
    lcdTitle: 'TIME',
    lcdText: 'Seu time ativo e a organização da Box.',
  },
  {
    key: 'bag',
    label: 'BOLSA',
    name: 'Bolsa',
    icon: 'medicine/potion',
    href: () => '/jornada/inventario',
    lcdTitle: 'BOLSA',
    lcdText: 'Itens e o que você guardou na mochila.',
  },
  {
    key: 'store',
    label: 'STORE',
    name: 'Champion Store',
    icon: 'ball/master',
    href: (d) => d.store,
    lcdTitle: 'CHAMPION STORE',
    lcdText: 'Gamepasses e benefícios especiais.',
  },
  {
    key: 'fm',
    label: 'FM',
    name: 'Beyond FM',
    icon: 'key-item/poke-flute',
    view: 'fm',
    lcdTitle: 'BEYOND FM',
    lcdText: 'A rádio do Beyond enquanto você explora.',
  },
  {
    key: 'benefits',
    label: 'BENEF',
    name: 'Benefícios',
    icon: 'hold-item/lucky-egg',
    href: () => '/jornada/beneficios',
    lcdTitle: 'BENEFÍCIOS',
    lcdText: 'Os benefícios ativos da sua conta.',
  },
  {
    key: 'options',
    label: 'OPÇ',
    name: 'Opções',
    icon: 'key-item/bicycle',
    view: 'options',
    lcdTitle: 'OPÇÕES',
    lcdText: OPTIONS_TEXT,
  },
  {
    key: 'help',
    label: 'AJUDA',
    name: 'Ajuda',
    icon: 'other-item/escape-rope',
    view: 'help',
    lcdTitle: 'AJUDA',
    lcdText: 'O Rotom explica os botões do console.',
  },
  {
    key: 'menu',
    label: 'MENU',
    name: 'Menu principal',
    icon: 'ball/great',
    view: 'main',
    lcdTitle: 'MENU',
    lcdText: 'Todos os destinos do Hub.',
  },
];

/** O link de recuperação já abriu a FM nesta carga da página (vale para a casca remontada e o StrictMode). */
let fmRecoveryOpened = false;

function sectionInfo(section: HubSection | null, path: string): SectionInfo {
  if (section) return SECTION_INFO[section];
  return path.startsWith('/sistemas') ? SYSTEMS_INFO : HUB_INFO;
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

/** Rolagem que sobra quando o cursor não tem para onde ir (C4): o rolável mais próximo do item, ou a tela. */
function scrollerOf(el: HTMLElement, screen: HTMLElement): HTMLElement {
  for (let node: HTMLElement | null = el.parentElement; node && node !== screen; node = node.parentElement) {
    const overflow = getComputedStyle(node).overflowY;
    if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight + 1) return node;
  }
  return screen;
}

/** Os botões do console não roubam o foco da tela: o cursor continua onde estava. */
function keepScreenFocus(event: MouseEvent) {
  event.preventDefault();
}

// Enquanto a tela-título está ligada, a arte ocupa o vidro inteiro (sem barra nem dicas);
// a telinha verde e o LCD dizem o que fazer.
const TITLE_CHROME = {
  green: 'PRESS START',
  lcd: { title: 'POKÉMON BEYOND', text: 'Aperte START, A ou toque na tela.' },
};

// Dicas padrão: com tela do Hub atrás, B volta; na raiz o B não promete voltar (START abre o MENU).
const DEFAULT_HINTS = consoleHints(['✚', 'escolher'], ['A', 'abrir'], backHint({ depth: 1 }));
const ROOT_HINTS = consoleHints(['✚', 'escolher'], ['A', 'abrir'], backHint({ depth: 0 }));

// Enquanto o MENU está aberto, a moldura fala dele (sem mexer no que a página declarou).
const MENU_CHROME: Record<MenuView, { title: string; hints: ReactNode; lcd: string; key: string }> = {
  main: {
    title: 'MENU',
    hints: consoleHints(['✚', 'escolher'], ['A', 'abrir'], ['B', 'fechar']),
    lcd: 'Escolha um destino com o ✚ e abra com A.',
    key: 'menu',
  },
  options: {
    title: 'OPÇÕES',
    // no computador só ◀▶ e B (sem redundância); no celular o ◀▶ sai e o A trocar entra no lugar
    // A antes de B (a ordem de todas as dicas)
    hints: consoleHints(['◀ ▶', 'mudar'], ['A', 'trocar', 'touch'], ['B', 'voltar']),
    lcd: OPTIONS_TEXT,
    key: 'options',
  },
  help: {
    title: 'AJUDA',
    hints: consoleHints(['A', 'próxima fala'], ['B', 'voltar']),
    lcd: 'O Rotom explica os botões do console.',
    key: 'help',
  },
  // as dicas e o LCD de verdade dependem do item com o cursor e da faixa (fmMenuChrome)
  fm: {
    title: 'BEYOND FM',
    hints: fmHints(null, false),
    lcd: 'A rádio do Beyond enquanto você explora.',
    key: 'fm',
  },
};

/**
 * BEYOND FM no MENU: o A diz o verbo do item sob o cursor (`data-hint-a`; a fala do Rotom só se lê), a linha de volume
 * troca as dicas pelas de ajuste (`data-cursor-adjust`), e o LCD diz a faixa que toca.
 */
function fmMenuChrome(focus: HTMLElement | null, lcd: string): (typeof MENU_CHROME)['fm'] {
  const adjust = focus?.hasAttribute('data-cursor-adjust') === true;
  const hintA = focus?.dataset.hintA ?? (focus?.classList.contains('cs-rotom') ? 'ler' : null);
  return { title: 'BEYOND FM', hints: fmHints(hintA, adjust), lcd, key: 'fm' };
}

/** O conteúdo da sub-tela aberta do MENU (FM, Opções, Ajuda; lido na hora: a sub-tela entra pelo portal do MENU). */
const MENU_SUB_CONTENT: { readonly current: HTMLElement | null } = {
  get current() {
    return typeof document === 'undefined'
      ? null
      : document.querySelector<HTMLElement>('#hub-global-menu .hub-menu-sub');
  },
};

/** A grade do MENU principal (o ▼ quando ela continua embaixo do papel, portão final, arte 3). */
const MENU_MAIN_CONTENT: { readonly current: HTMLElement | null } = {
  get current() {
    return typeof document === 'undefined'
      ? null
      : document.querySelector<HTMLElement>('#hub-global-menu .hub-menu-grid');
  },
};

/** A consulta `(hover: hover)`, criada uma vez por efeito (null sem matchMedia). */
const hoverQuery = () => (typeof window.matchMedia === 'function' ? window.matchMedia('(hover: hover)') : null);

/**
 * A casca do console. `path` é a rota comprometida pelo App (o estado `path` dele, Ruling 11b), não o
 * `window.location`: cortina, trava, rolagem ao topo, cursor, `aria-current` das teclas e o título da aba
 * trocam quando a rota realmente troca (o App muda a URL antes e a tela depois, numa transição).
 */
/** Contadores padrão das telinhas quando a tela não declara `minis`. */
const MINIS_DEFAULT = { left: '---/386' } as const;
/** Sem minis declarados: o mesmo objeto sempre (um `{}` novo rodaria o efeito do learnFromMinis a cada render). */
const NO_MINIS: { left?: string; right?: string } = Object.freeze({});

/**
 * ▼ "tem mais embaixo" na ponta da barra de dicas (E1): pisca 3 vezes na primeira vez em cada tela e depois só
 * aparece parado (F7). A decisão é tomada ao montar; a tela fica marcada depois de mostrada.
 */
function HintsMore({ screenKey, seen }: { screenKey: string; seen: Set<string> }) {
  const [blink] = useState(() => moreShouldBlink(seen, screenKey));
  useEffect(() => {
    seen.add(screenKey);
  }, [seen, screenKey]);
  return (
    <i className={`cs-hints-more${blink ? '' : ' is-still'}`} aria-hidden="true">
      ▼
    </i>
  );
}

/**
 * O título do LCD é placa (Press Start) quando é MAIÚSCULO; um nome com minúsculas (item, benefício) sai em DotGothic
 * (G7). "Nv78" é o nível do jogo, como o "POKé" da marca: continua placa (o LCD da ficha da etapa 3 fica igual).
 */
function lcdTitleGame(title: string): boolean {
  return plateFont(title.replace(/Nv(?=\d)/g, 'NV')) === 'game';
}

export function ConsoleShell({
  section,
  path,
  children,
}: {
  section: HubSection | null;
  path: string;
  children: ReactNode;
}) {
  const menu = useHubMenu();
  // só para saber de quem é a memória dos minis do LCD; a sessão é a mesma promessa compartilhada do App
  const portalSession = usePlayerPortalBrowserSession();
  const { chrome, setChrome, prefs, talking, setTalking, hint, setHint } = useConsoleShellState();
  // O LCD comenta também a tecla de atalho sob o mouse ou com foco (nome completo e o que abre).
  const [keyInfo, setKeyInfo] = useState<{ title: string; text: string } | null>(null);
  const [routeHasMain, setRouteHasMain] = useState(true);
  // Um diálogo aria-modal aberto na tela: os atalhos do teclado da casca ficam inertes atrás dele (A20).
  const [dialogOpen, setDialogOpen] = useState(false);
  const clock = useClock();
  const screenRef = useRef<HTMLDivElement>(null);
  const lastCursorRef = useRef<HTMLElement | null>(null);
  const [pressed, setPressed] = useState<ConsoleAction | null>(null);
  const [toast, setToast] = useState(0);
  // O LCD comenta o item sob o cursor: a casca guarda o ELEMENTO e lê `data-lcd`/`data-lcd-title` a cada
  // renderização (C1); quando os atributos ou o texto dele mudam, `lcdTick` renderiza de novo.
  const [focusItem, setFocusItem] = useState<HTMLElement | null>(null);
  const [, setLcdTick] = useState(0);
  // Abrir/fechar um item (DA §7.3): a peça que cresce do cartão (ou encolhe até ele), no lugar da cortina.
  const glassRef = useRef<HTMLDivElement>(null);
  const [morph, setMorph] = useState<{
    n: number;
    kind: 'grow' | 'shrink';
    from: { x: number; y: number; w: number; h: number };
    to: { x: number; y: number; w: number; h: number } | null;
    /** A tela inteira: no crescer, um véu creme desse tamanho fica por baixo da peça (M1). */
    full: { x: number; y: number; w: number; h: number };
  } | null>(null);
  const [blink, setBlink] = useState(0);
  // B sem volta: a telinha verde e o LCD trocam o texto por ~1,5s.
  const [noBack, setNoBack] = useState(false);
  // Região viva (role=status): avisos curtos para leitor de tela (B sem volta, skin e a rádio ligada no primeiro
  // toque, que a estação da FM manda por `fmStation.announce`).
  const [announce, setAnnounce] = useState('');
  const [wipe, setWipe] = useState(0);
  // A trava de cliques de cada troca de tela (cortina, página ou peça): sai pelo animationend ou, se ele não
  // vier, por um tempo de segurança. `n` sobe a cada troca (a trava recomeça mesmo se ainda estava ligada, M2).
  const [lock, setLock] = useState<{ n: number; ms: number } | null>(null);
  const changeCount = useRef(0);
  // Profundidade conhecida (reativa, começa no registro atual): decide a dica do B na tela raiz.
  const depth = useSyncExternalStore(subscribeHubDepth, hubDepth, hubDepth);
  const sayTimerRef = useRef(0);
  const silentClickRef = useRef(false);
  const info = sectionInfo(section, path);
  const titleBoot = useTitleBoot(() => {
    setLidOpening(false);
    screenRef.current?.focus({ preventScroll: true });
  });
  const titleOn = titleBoot.active;
  // Computador: a tampa abre na dobradiça só na primeira entrada (quando a tela-título aparece).
  // Movimento reduzido: a tampa já está aberta (sem animationend, a perspective ficaria presa).
  const [lidOpening, setLidOpening] = useState(() => titleOn && !prefersReducedMotion() && lidFitsNow());

  // Tela baixa (F1): a altura útil da tela do console, medida nela (nunca na janela), vira `data-short` — antes da
  // pintura e de novo a cada mudança de tamanho (girar o celular).
  useLayoutEffect(() => {
    const screen = screenRef.current;
    if (!screen) return;
    let width = screen.clientWidth;
    const mark = () => {
      // digitando (busca da Box/Time), o teclado do celular encolhe a tela: o arranjo não troca no meio da
      // digitação (code-r5); girar o celular ou fechar o teclado sem tirar o foco remedem (A10)
      const short = nextShortMark({
        height: screen.clientHeight,
        current: screen.hasAttribute('data-short'),
        editableFocused:
          isEditableTarget(document.activeElement) && screen.contains(document.activeElement),
        widthChanged: screen.clientWidth !== width,
      });
      width = screen.clientWidth;
      if (short) screen.setAttribute('data-short', '');
      else screen.removeAttribute('data-short');
    };
    mark();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(mark);
    observer?.observe(screen);
    let afterFieldFrame = 0;
    const afterField = () => {
      cancelAnimationFrame(afterFieldFrame);
      afterFieldFrame = requestAnimationFrame(mark);
    };
    screen.addEventListener('focusout', afterField);
    // o teclado do celular abre e fecha pelo visualViewport; o giro avisa pelo orientationchange (A10)
    window.visualViewport?.addEventListener('resize', afterField);
    window.addEventListener('orientationchange', afterField);
    return () => {
      cancelAnimationFrame(afterFieldFrame);
      observer?.disconnect();
      screen.removeEventListener('focusout', afterField);
      window.visualViewport?.removeEventListener('resize', afterField);
      window.removeEventListener('orientationchange', afterField);
    };
  }, []);

  // A página inteira não rola enquanto o console está montado; só a tela do console rola.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.add('cs-mounted');
    return () => root.classList.remove('cs-mounted');
  }, []);

  // Sons só depois de uma ativação de verdade (navigator.userActivation; sem a API: click, pointerup, keyup).
  useEffect(() => {
    const types = ['keydown', 'pointerdown', 'pointerup', 'keyup', 'click'] as const;
    const remove = () => {
      for (const type of types) document.removeEventListener(type, unlock, true);
    };
    function unlock(event: Event) {
      const activation = (navigator as Navigator & { userActivation?: { isActive: boolean } }).userActivation;
      const ok = isAudioActivation({
        type: event.type,
        key: event instanceof KeyboardEvent ? event.key : '',
        userActivation: activation?.isActive,
      });
      if (!ok) return;
      sfx.unlock();
      remove();
    }
    for (const type of types) document.addEventListener(type, unlock, true);
    return remove;
  }, []);

  // Quantas telas do Hub há atrás desta (B na tela raiz não sai do Hub): o App avisa cada navegação com o
  // tipo (detail.kind: push, replace, up ou pop) e a casca grava a marca na entrada. Uma re-sincronização logo
  // depois do efeito de montagem do App, que troca / por /jornada e apaga a marca, devolve a marca.
  useEffect(() => {
    const onNavigation = (event: Event) => {
      recordHubNavigation(navigationKind((event as CustomEvent<unknown>).detail));
    };
    recordHubNavigation('init');
    const again = window.setTimeout(() => recordHubNavigation('replace'), 0);
    window.addEventListener('pokemon-beyond:navigation', onNavigation);
    return () => {
      window.clearTimeout(again);
      window.removeEventListener('pokemon-beyond:navigation', onNavigation);
    };
  }, []);

  // Nova rota: a tela volta ao topo e o cursor recomeça.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a troca de rota é o gatilho
  useEffect(() => {
    const screen = screenRef.current;
    screen?.scrollTo({ top: 0 });
    lastCursorRef.current = null;
    setFocusItem(null);
    setKeyInfo(null);
    // Chegou por uma tecla azul de atalho (clique ou Tab+Enter): o foco volta para a tela, e setas/Enter
    // voltam a ser do console.
    const active = document.activeElement;
    if (screen && active instanceof HTMLElement && active.closest('.cs-keypad')) {
      active.blur();
      screen.focus({ preventScroll: true });
    }
  }, [path]);

  // Avisos da região viva: um timer só (guardado em ref), limpo a cada aviso novo e ao desmontar;
  // `clear` esvazia o aviso. Cada aviso some sozinho depois de alguns segundos.
  const say = useCallback((text: string, ms = 4000) => {
    window.clearTimeout(sayTimerRef.current);
    // Esvazia antes: a mesma frase de novo também é anunciada.
    setAnnounce('');
    if (!text) return;
    sayTimerRef.current = window.setTimeout(() => {
      setAnnounce(text);
      sayTimerRef.current = window.setTimeout(() => setAnnounce(''), ms);
    }, 60);
  }, []);
  useEffect(() => () => window.clearTimeout(sayTimerRef.current), []);

  // A rádio ligou no primeiro toque (Decisão 4): a região viva avisa uma vez como pausar (quem usa leitor de tela).
  useEffect(() => fmStation.onAnnounce((text) => say(text, 6000)), [say]);

  // Cada B sem volta (blink) recomeça a contagem de ~1,5s.
  // biome-ignore lint/correctness/useExhaustiveDependencies: blink é o gatilho de recomeçar
  useEffect(() => {
    if (!noBack) return;
    const timer = window.setTimeout(() => {
      setNoBack(false);
      say('');
    }, NO_BACK_TEXT.ms);
    return () => window.clearTimeout(timer);
  }, [noBack, blink, say]);


  // O tempo de segurança recomeça a cada troca nova (lock.n), mesmo com a trava ainda ligada.
  useEffect(() => {
    if (!lock) return;
    const timer = window.setTimeout(
      () => setLock((current) => (current?.n === lock.n ? null : current)),
      lock.ms + 220,
    );
    return () => window.clearTimeout(timer);
  }, [lock]);

  // Ao abrir o MENU, o cursor e o LCD recomeçam; ao fechar, o cursor volta ao item marcado antes.
  const menuOpen = menu?.open === true;
  const menuClosedAtRef = useRef<number | null>(null);
  const menuWasOpenRef = useRef(false);
  const cursorBeforeMenuRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const closed = menuWasOpenRef.current && !menuOpen;
    if (menuOpen && !menuWasOpenRef.current) cursorBeforeMenuRef.current = lastCursorRef.current;
    lastCursorRef.current = null;
    setFocusItem(null);
    menuWasOpenRef.current = menuOpen;
    if (!closed) return;
    menuClosedAtRef.current = Date.now();
    const back = cursorBeforeMenuRef.current;
    cursorBeforeMenuRef.current = null;
    // Dois quadros: depois de o menu soltar a página (inert) e de devolver o foco ao gatilho antigo.
    let second = 0;
    const first = window.requestAnimationFrame(() => {
      second = window.requestAnimationFrame(() => {
        const screen = screenRef.current;
        if (!screen) return;
        if (back?.isConnected && screen.contains(back) && !back.closest('[inert]')) {
          focusCursor(screen, back);
          return;
        }
        // Sem item marcado antes: o foco fica na própria tela (o teclado do console segue nela), nunca no body.
        const active = document.activeElement;
        if (!active || active === document.body) screen.focus({ preventScroll: true });
      });
    });
    return () => {
      window.cancelAnimationFrame(first);
      window.cancelAnimationFrame(second);
    };
  }, [menuOpen]);

  // O LCD acompanha o item com o cursor enquanto ele muda (C1): atributos do LCD, rótulo ou texto.
  useEffect(() => {
    if (!focusItem || typeof MutationObserver === 'undefined') return;
    const observer = new MutationObserver(() => setLcdTick((n) => n + 1));
    observer.observe(focusItem, {
      attributes: true,
      attributeFilter: ['data-lcd', 'data-lcd-title', 'aria-label'],
      characterData: true,
      childList: true,
      subtree: true,
    });
    return () => observer.disconnect();
  }, [focusItem]);

  // Abrir/fechar um cartão (DA §7.3): a peça cresce do cartão até a tela, ou cobre a tela e encolhe até o
  // cartão que a tela de destino indicar. Movimento reduzido: troca instantânea (sem peça).
  const morphCount = useRef(0);
  const startMorph = useCallback((transition: ScreenTransition): boolean => {
    if (transition.kind === 'page') return false;
    const glassEl = glassRef.current;
    const glass: Box | undefined = glassEl?.getBoundingClientRect();
    const screen = screenRef.current?.getBoundingClientRect();
    if (!glassEl || !glass || !screen) return false;
    // A peça é posicionada pela borda de dentro do vidro (M8).
    const border = { left: glassEl.clientLeft, top: glassEl.clientTop };
    const full = relativeBox(screen, glass, border);
    morphCount.current += 1;
    if (transition.kind === 'grow') {
      setMorph({
        n: morphCount.current,
        kind: 'grow',
        from: relativeBox(transition.from, glass, border),
        to: full,
        full,
      });
    } else {
      setMorph({ n: morphCount.current, kind: 'shrink', from: full, to: null, full });
    }
    return true;
  }, []);
  useEffect(() => {
    onShrinkTarget((rect) => {
      const glassEl = glassRef.current;
      const glass = glassEl?.getBoundingClientRect();
      setMorph((current) => {
        if (current?.kind !== 'shrink' || current.to) return current;
        if (!rect || !glassEl || !glass) return null;
        const border = { left: glassEl.clientLeft, top: glassEl.clientTop };
        return { ...current, to: relativeBox(rect, glass, border) };
      });
    });
    return () => onShrinkTarget(null);
  }, []);
  // Tempo de segurança da peça (M3): parada (encolher esperando o cartão) no máximo ~400ms; andando, ~600ms.
  // Se o animationend não vier, a peça (e a trava que ela segura) sai sozinha.
  const morphN = morph?.n ?? 0;
  const morphMoving = Boolean(morph?.to);
  useEffect(() => {
    if (!morphN) return;
    const timer = window.setTimeout(
      () => setMorph((current) => (current?.n === morphN ? null : current)),
      morphMoving ? 600 : 400,
    );
    return () => window.clearTimeout(timer);
  }, [morphN, morphMoving]);

  // Cortina de troca de tela (DA §7.2) em toda troca: rota, abrir/fechar o MENU e as sub-telas dele.
  // Sub-telas da própria tela (FILTROS do índice) entram na chave: mesma cortina e trava de clique (I2).
  const screenKey = titleOn
    ? 'title'
    : `${path}|${menuOpen ? (menu?.view ?? 'main') : '-'}|${menuOpen ? '' : (chrome?.subview ?? '')}`;
  const screenKeyRef = useRef(screenKey);
  // Antes de pintar: a tela nova nunca aparece um quadro sem a cortina por cima.
  useLayoutEffect(() => {
    const was = screenKeyRef.current;
    if (was === screenKey) return;
    screenKeyRef.current = screenKey;
    // A saída da tela-título (depois do flash e do logo) usa a mesma cortina. A peça segura os cliques
    // enquanto a cortina passa (um clique duplo não atravessa para a tela nova); reduzido: só a trava, sem desenho.
    // Abrir/fechar um cartão troca a cortina pela peça que cresce/encolhe (a trava continua).
    // ◀ ▶ entre espécies vira a página (Ruling 4): sem cortina, só a trava curta contra o toque duplo.
    const transition = screenTransition.take(Date.now());
    let plan = planScreenChange(transition, prefersReducedMotion());
    if (plan.piece === 'morph' && !(transition && startMorph(transition))) plan = planScreenChange(null, false);
    if (plan.piece === 'wipe') setWipe((n) => n + 1);
    changeCount.current += 1;
    setLock(plan.lockMs === null ? null : { n: changeCount.current, ms: plan.lockMs });
    // Toda troca de tela (rota, MENU, sub-telas) limpa o SEM VOLTA, o aviso e a tecla azul do LCD.
    setNoBack(false);
    setKeyInfo(null);
    say('');
  }, [screenKey, say, startMorph]);

  // O LCD preto comenta o item sob o cursor.
  useEffect(() => {
    const screen = screenRef.current;
    if (!screen) return;
    const onFocusIn = (event: FocusEvent) => {
      if (!(event.target instanceof HTMLElement)) return;
      const item = event.target.closest<HTMLElement>('[data-cursor]');
      // Foco num controle sem cursor (o campo de busca): o LCD volta ao texto da tela.
      if (!item) {
        setFocusItem(null);
        return;
      }
      // Clique, toque ou Tab também deixam o cursor desenhado no item (e só nele).
      for (const marked of screen.querySelectorAll('[data-cursor-on]')) {
        if (marked !== item) marked.removeAttribute('data-cursor-on');
      }
      item.setAttribute('data-cursor-on', '');
      lastCursorRef.current = item;
      setFocusItem(item);
    };
    const onFocusOut = (event: FocusEvent) => {
      if (event.target instanceof HTMLElement) event.target.removeAttribute('data-cursor-on');
    };
    // Computador: passar o mouse sobre um item leva o cursor até ele (DA §8), só com movimento de verdade.
    let lastPoint: { x: number; y: number } | null = null;
    const hover = hoverQuery();
    const onPointerMove = (event: PointerEvent) => {
      const moved = hoverMovesCursor({
        pointerType: event.pointerType,
        hoverCapable: hover?.matches === true,
        editableFocused: isEditableTarget(document.activeElement),
        last: lastPoint,
        x: event.clientX,
        y: event.clientY,
      });
      lastPoint = { x: event.clientX, y: event.clientY };
      if (!moved || !(event.target instanceof Element) || !screen.contains(event.target)) return;
      const item = event.target.closest<HTMLElement>('[data-cursor]');
      if (!item || item === document.activeElement) return;
      const scope = topConsoleDialog(screen) ?? screen;
      if (!scope.contains(item) || !cursorItems(scope).includes(item)) return;
      focusCursor(scope, item, { scroll: false });
      sfx.play('cursor');
    };
    // Um som por ação: abrir um item (A ou clique) toca select, menos se o item tem som próprio.
    const onClick = (event: globalThis.MouseEvent) => {
      if (silentClickRef.current || !(event.target instanceof Element)) return;
      const item = event.target.closest<HTMLElement>('[data-cursor]');
      if (!item || !screen.contains(item)) return;
      const sound = itemSound({ ownSound: item.hasAttribute('data-sfx') });
      if (sound) sfx.play(sound);
    };
    screen.addEventListener('focusin', onFocusIn);
    screen.addEventListener('focusout', onFocusOut);
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    screen.addEventListener('click', onClick);
    return () => {
      screen.removeEventListener('focusin', onFocusIn);
      screen.removeEventListener('focusout', onFocusOut);
      document.removeEventListener('pointermove', onPointerMove);
      screen.removeEventListener('click', onClick);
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

  const press = (action: ConsoleAction, opts: { repeat?: boolean } = {}) => {
    setPressed(action);
    // O LCD deixa de falar da tecla azul assim que o cursor anda ou algo é apertado.
    if (action !== 'skin' && action !== 'start' && action !== 'select') setKeyInfo(null);
    // O SEM VOLTA sai na primeira ação que não seja outro B.
    if (action !== 'b' && noBack) {
      setNoBack(false);
      say('');
    }
    // Tela-título: A e START ligam; só a skin funciona junto; o resto fica parado.
    if (titleOn) {
      const gate = titlePress(action);
      if (gate === 'start') titleBoot.start();
      if (gate !== 'pass') return;
    }
    const view = screenRef.current;
    if (!view) return;
    // Com um diálogo aberto (menu de escolha, SIM/NÃO, Trainer Card, campo), só A, B e as setas dele valem: START,
    // SELECT e a skin não mexem atrás dele (A20).
    if (dialogHoldsAction(action, Boolean(view.querySelector(DIALOG_OPEN_SELECTOR)))) return;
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
        if (current && adjustAxisFor(current, action) === 'synthetic') {
          current.dispatchEvent(
            new KeyboardEvent('keydown', {
              key: { up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight' }[action],
              bubbles: true,
              cancelable: true,
              // Tecla segurada: o palco da ficha limita a repetição (I1).
              repeat: opts.repeat === true,
            }),
          );
          return;
        }
        const next =
          current && items.includes(current) ? stepCursor(screen, items, current, action) : items[0];
        if (current && (!next || next === current) && (action === 'up' || action === 'down')) {
          // Sem item para onde ir: o resto do conteúdo rola (nada fica fora do alcance do direcional, C4).
          const scroller = scrollerOf(current, screen);
          const step = Math.max(48, scroller.clientHeight * 0.4);
          scroller.scrollBy({ top: action === 'down' ? step : -step });
          return;
        }
        if (!next || next === current) return;
        focusCursor(screen, next);
        sfx.play('cursor');
        return;
      }
      case 'a': {
        const current = currentTarget(screen);
        if (current) {
          // O som sai pelo clique (um som por ação; itens com som próprio tocam o deles).
          if (!current.closest('[data-cursor]')) sfx.play('select');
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
        const { plan, depth: nextDepth } = planBack({
          hasBackTarget: Boolean(back),
          // Duplo toque no B: o primeiro fechou o MENU, o segundo não sai da página.
          swallow: swallowBackAfterMenuClose(menuClosedAtRef.current, Date.now()),
          depth: hubDepth(),
        });
        // Voltando no histórico, a profundidade já cai um degrau: um 2º B rápido não volta de novo.
        setHubDepth(nextDepth);
        if (plan === 'ignore') return;
        if (plan === 'error') {
          // Tela raiz do Hub: nada atrás. Som de erro e o LCD pisca; não sai do Hub.
          sfx.play('error');
          setBlink((n) => n + 1);
          setNoBack(true);
          say(`Sem volta. ${NO_BACK_TEXT.lcd}`);
          return;
        }
        sfx.play('back');
        if (plan === 'history' || !back) {
          window.history.back();
          return;
        }
        // O B já tocou o som dele; o clique da volta não toca o select.
        silentClickRef.current = true;
        try {
          back.click();
        } finally {
          silentClickRef.current = false;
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
        say(`Skin: ${SKINS.find((s) => s.id === next)?.name ?? ''}`, 2000);
        sfx.play('skin');
        return;
      }
    }
  };

  // A trava da troca (ou a peça andando) também segura o teclado (Q8).
  const heldRef = useRef(false);
  heldRef.current = Boolean(lock || morph);
  useConsoleKeyboard(
    press,
    (field) => {
      field.blur();
      screenRef.current?.focus({ preventScroll: true });
    },
    () => screenRef.current,
    () => prefs.lettersOn,
    () => heldRef.current,
  );

  const fmLcdText = useFmSelect((s) => fmLcd(s).text);
  // A faixa no ar (só tocando): o ♪ da telinha verde e o nome acessível dela. Seletor primitivo: a casca não redesenha
  // a cada tique da rádio.
  const fmTrack = useFmSelect((s) => fmGreen(s)?.replace(/^♪ /, '') ?? null);
  const fmRecovery = useFmSelect((s) => s.recovery);
  // O link de recuperação abre o MENU na FM (onde mora o bloco de recuperação), uma vez por carga, depois da
  // tela-título e fora de uma troca de tela (C33). Com o MENU já aberto, conta como usado (C32). Sem o som do START:
  // ninguém apertou nada.
  const held = Boolean(lock || morph);
  useEffect(() => {
    if (!menu) return;
    const step = fmRecoveryStep({
      recovery: fmRecovery,
      alreadyOpened: fmRecoveryOpened,
      titleOn,
      menuOpen,
      held,
    });
    if (step === 'consume' || step === 'open') fmRecoveryOpened = true;
    if (step === 'open') menu.openMenuAt('fm');
  }, [menu, fmRecovery, titleOn, menuOpen, held]);
  const menuFocus = focusItem?.isConnected && screenRef.current?.contains(focusItem) ? focusItem : null;
  const menuChrome = menu?.open
    ? menu.view === 'fm'
      ? fmMenuChrome(menuFocus, fmLcdText)
      : MENU_CHROME[menu.view]
    : null;
  const title = menuChrome?.title ?? chrome?.title ?? info.title;
  const hints = menuChrome?.hints ?? chrome?.hints ?? (depth > 0 ? DEFAULT_HINTS : ROOT_HINTS);
  const showMore = !titleOn && !menuChrome && chrome?.more === true;
  // O ▼ pisca 3× só na primeira vez em cada tela (rota + sub-tela, F7); depois aparece parado.
  const moreKey = `${path.split(/[?#]/)[0]}|${chrome?.subview ?? ''}`;
  // O MENU e toda sub-tela dele (FM, Opções, Ajuda) mostram o ▼ quando o papel continua embaixo.
  const menuView = menu?.open === true ? menu.view : null;
  // o papel do MENU rola sozinho: o ▼ olha a rolagem dele e o tamanho da grade ou da sub-tela (só o indicador)
  const subMore = useScreenMore(
    menuView === 'main' ? MENU_MAIN_CONTENT : MENU_SUB_CONTENT,
    menuView ? `menu|${menuView}` : '',
    // as Opções rolam a própria lista; o MENU, a FM e a Ajuda, o papel do MENU
    menuView === 'options' ? 'hub-menu-options-list' : 'hub-global-menu',
  );
  const hintsMore = showMore || (!titleOn && menuView !== null && subMore);
  const hintsMoreKey = menuView ? `menu|${menuView}` : moreKey;
  const moreSeenRef = useRef(new Set<string>());
  // O aviso do B sem volta (e a tela-título) têm prioridade sobre o ♪.
  const greenFm = !titleOn && !noBack ? fmTrack : null;
  const green = titleOn
    ? TITLE_CHROME.green
    : noBack
      ? NO_BACK_TEXT.green
      : menuChrome
        ? menuChrome.title
        : (chrome?.green ?? info.green);
  // O item com o cursor, lido agora (C1).
  const focusText =
    focusItem?.isConnected && screenRef.current?.contains(focusItem) ? readItemLcd(focusItem) : null;
  // O LCD e o teclado de atalhos seguem a tela VISÍVEL: título, MENU (e sub-telas) ou a rota.
  const lcd = noBack && !titleOn
    ? { title, text: NO_BACK_TEXT.lcd }
    : keyInfo
    ? keyInfo
    : titleOn
    ? TITLE_CHROME.lcd
    : focusText
      ? { title: focusText.title ?? title, text: focusText.text }
      : menuChrome
        ? { title: menuChrome.title, text: menuChrome.lcd }
        : (chrome?.lcd ?? { title: info.title, text: info.text });
  const minis = chrome?.minis ?? NO_MINIS;
  // o Nv e a contagem lembrados são do jogador da sessão: outro jogador, ou nenhum, apaga a memória (polimento final)
  syncMiniOwner(miniOwner(portalSession));
  // o que a tela declarou nos minis (contagem X/386, nível) fica para as telas que não declaram (portão final, arte 2)
  useEffect(() => {
    learnFromMinis(minis);
  }, [minis]);
  const skinName = SKINS.find((s) => s.id === prefs.skin)?.name ?? '';
  const isPressed = (action: ConsoleAction) => (pressed === action ? '' : undefined);
  const currentPath = pathOnly(path);
  const hereKey = titleOn ? null : (menuChrome?.key ?? null);
  const blinkClass = blink > 0 ? ' is-blink' : '';
  const docTitle = documentTitle(titleOn ? null : title);

  // A aba do navegador diz em que tela o console está.
  useEffect(() => {
    document.title = docTitle;
  }, [docTitle]);
  useEffect(
    () => () => {
      document.title = 'Pokémon Beyond';
    },
    [],
  );

  // Marco principal: a tela do console é o <main> quando a página de dentro não traz o seu
  // (as telas antigas ainda trazem; dois <main> aninhados não podem).
  useEffect(() => {
    const screen = screenRef.current;
    if (!screen) return;
    let frame = 0;
    const check = () => {
      frame = 0;
      setRouteHasMain(Boolean(screen.querySelector('main')));
      setDialogOpen(Boolean(screen.querySelector(DIALOG_OPEN_SELECTOR)));
    };
    check();
    const observer = new MutationObserver(() => {
      if (!frame) frame = window.requestAnimationFrame(check);
    });
    observer.observe(screen, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  const keyEnter = (shortcut: Shortcut) => () => setKeyInfo({ title: shortcut.lcdTitle, text: shortcut.lcdText });
  const keyLeave = () => setKeyInfo(null);

  return (
    <ConsoleProviders setChrome={setChrome} prefs={prefs} setTalking={setTalking} setHint={setHint} path={path}>
      <div className="cs-stage">
        <div
          className={talking ? 'cs-dex is-talking' : 'cs-dex'}
          data-skin={prefs.skin}
          data-hint={hint ?? undefined}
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
              <div className="cs-glass" ref={glassRef}>
                <div className={titleOn ? 'cs-screen is-title' : 'cs-screen'}>
                  <div className="cs-bar">
                    <span className="cs-bar-title">
                      <PlateText text={title} />
                    </span>
                    <span className="cs-bar-right">
                      <time className="cs-clock" dateTime={clock}>
                        {clock}
                      </time>
                      <span className="cs-bat" aria-hidden="true" />
                    </span>
                  </div>
                  <div
                    id="console-screen"
                    className={titleOn ? 'cs-view cs-view-title' : 'cs-view'}
                    ref={screenRef}
                    tabIndex={-1}
                    role={titleOn || routeHasMain ? undefined : 'main'}
                  >
                    {/* A rota já carrega embaixo da tela-título, mas fica inerte até ligar. */}
                    <div className="cs-route" inert={titleOn || undefined}>
                      {children}
                    </div>
                    {titleOn ? <TitleScreen phase={titleBoot.phase} onStart={titleBoot.start} /> : null}
                  </div>
                  {/* ▼ "tem mais embaixo" na ponta da barra de dicas (E1): fora do conteúdo, nunca cobre nada */}
                  <div className={`cs-hints${hintsMore ? ' has-more' : ''}`}>
                    {/* as dicas cortam antes do ▼ (a linha tem a própria borda): nada encosta nele (F7) */}
                    <span className="cs-hints-row">{hints}</span>
                    {hintsMore ? (
                      <HintsMore key={hintsMoreKey} screenKey={hintsMoreKey} seen={moreSeenRef.current} />
                    ) : null}
                  </div>
                </div>
                {/* A cortina cobre a tela inteira (barra, área e dicas), como no protótipo; é irmã
                    da tela, nunca ancestral de #console-screen (o clip-path dela não prende nada). */}
                {wipe > 0 ? <i key={wipe} className="cs-wipe" aria-hidden="true" /> : null}
                {/* Abrir/fechar um cartão: peça própria por cima da tela (irmã, nunca ancestral de #console-screen). */}
                {/* Crescer: o véu creme cobre a tela nova enquanto o cartão cresce (índice → cartão → ficha, M1). */}
                {morph?.kind === 'grow' ? (
                  <i
                    key={`veil-${morph.n}`}
                    className="cs-morph-veil"
                    aria-hidden="true"
                    style={{
                      top: morph.full.y,
                      left: morph.full.x,
                      width: morph.full.w,
                      height: morph.full.h,
                    }}
                  />
                ) : null}
                {morph ? (
                  <i
                    key={`morph-${morph.n}-${morph.to ? 'go' : 'hold'}`}
                    className={`cs-morph${morph.to ? ' is-moving' : ''}`}
                    aria-hidden="true"
                    style={
                      {
                        '--fx': `${morph.from.x}px`,
                        '--fy': `${morph.from.y}px`,
                        '--fw': `${morph.from.w}px`,
                        '--fh': `${morph.from.h}px`,
                        '--tx': `${(morph.to ?? morph.from).x}px`,
                        '--ty': `${(morph.to ?? morph.from).y}px`,
                        '--tw': `${(morph.to ?? morph.from).w}px`,
                        '--th': `${(morph.to ?? morph.from).h}px`,
                      } as CSSProperties
                    }
                    onAnimationEnd={() => setMorph(null)}
                  />
                ) : null}
                {/* A trava dura a cortina, a página (~150ms) ou enquanto houver peça (M2). */}
                {lock || morph ? (
                  <i
                    key={`guard-${lock?.n ?? 0}-${morph?.n ?? 0}`}
                    className={`cs-wipe-guard${morph ? ' is-held' : ''}`}
                    aria-hidden="true"
                    style={{ '--lock': `${lock?.ms ?? 380}ms` } as CSSProperties}
                    onClick={(event) => event.stopPropagation()}
                    onAnimationEnd={() => setLock(null)}
                  />
                ) : null}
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
            <nav
              className="cs-keypad"
              aria-label="Atalhos"
              inert={titleOn || dialogOpen || undefined}
            >
              {SHORTCUTS.map((shortcut) => {
                const content = (
                  <>
                    <img src={`${ITEM_ICONS}/${shortcut.icon.replaceAll('/', '-')}.png`} width={32} height={32} alt="" loading="lazy" decoding="async" />
                    <span>{shortcut.label}</span>
                  </>
                );
                if (shortcut.href && menu) {
                  const href = shortcut.href(menu.destinations);
                  const here = !titleOn && !menuOpen && pathOnly(href) === currentPath;
                  const warm = () => warmProductPath(pathOnly(href));
                  return (
                    <a
                      key={shortcut.key}
                      className="cs-key"
                      href={href}
                      aria-label={shortcut.name}
                      aria-current={here ? 'page' : undefined}
                      // Com o MENU aberto, o atalho troca a entrada do MENU (replace no App) em vez de empilhar
                      // por cima dela: nenhuma entrada morta fica no histórico.
                      data-hub-primary={menuOpen ? shortcut.key : undefined}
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
                      onFocus={() => {
                        warm();
                        keyEnter(shortcut)();
                      }}
                      onBlur={keyLeave}
                      onPointerDown={warm}
                      onPointerEnter={() => {
                        warm();
                        keyEnter(shortcut)();
                      }}
                      onPointerLeave={keyLeave}
                    >
                      {content}
                    </a>
                  );
                }
                const here = hereKey === shortcut.key;
                return (
                  <button
                    key={shortcut.key}
                    type="button"
                    className="cs-key"
                    aria-label={shortcut.name}
                    aria-current={here ? 'true' : undefined}
                    onFocus={keyEnter(shortcut)}
                    onBlur={keyLeave}
                    onPointerEnter={keyEnter(shortcut)}
                    onPointerLeave={keyLeave}
                    onClick={() => {
                      if (here) {
                        sfx.play('error');
                        return;
                      }
                      openMenuAt(shortcut.view ?? 'main');
                    }}
                  >
                    {content}
                  </button>
                );
              })}
            </nav>
            <div className={`cs-info${blinkClass}`} key={`lcd-${blink}`}>
              {/* placa MAIÚSCULA em Press Start (acento desenhado); com minúscula, DotGothic (G7) */}
              <b className={lcdTitleGame(lcd.title) ? 'is-game' : undefined}>
                {lcdTitleGame(lcd.title) ? lcd.title : <PlateText text={lcd.title} />}
              </b>
              <span>{lcd.text}</span>
            </div>
            <div className="cs-minis" aria-hidden="true">
              {/* o que a tela declarou; sem isso, o que o console já recebeu na sessão (portão final, arte 2) */}
              <i>{minis.left ?? (knownDexMini() || MINIS_DEFAULT.left)}</i>
              {/* o nível conhecido ou, sem ele, a Poké Ball de pixel fixa — nunca "Nv--" nem caixa vazia (G8) */}
              <i>
                {minis.right ?? (knownLevelMini() || (
                  <img
                    className="cs-mini-icon"
                    src={`${ITEM_ICONS}/ball-poke.png`}
                    width={32}
                    height={32}
                    alt=""
                    decoding="async"
                  />
                ))}
              </i>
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
              aria-label={`Tela verde: ${green}${greenFm ? ` · Tocando ${greenFm}` : ''}. Abre a ajuda (SELECT)`}
              data-pressed={isPressed('select')}
              onMouseDown={keepScreenFocus}
              onClick={() => press('select')}
            >
              <span className="cs-green-os" aria-hidden="true">
                BEYOND OS
              </span>
              <span className={`cs-green-text${blinkClass}`} key={`green-${blink}`}>
                {green}
                {/* celular (sem LCD): a 2ª linha diz o que fazer */}
                {noBack && !titleOn ? (
                  <span className="cs-green-hint">
                    {/* pode quebrar depois do "=" na telinha estreita */}
                    {` ${NO_BACK_TEXT.greenHint.split('=')[0]}=`}
                    <wbr />
                    {NO_BACK_TEXT.greenHint.split('=')[1]}
                  </span>
                ) : null}
              </span>
              {/* tocando: ♪ e a faixa (no celular só o ♪; o nome vai no nome acessível). Fora do texto que pisca. */}
              {greenFm ? (
                <span className="cs-green-fm" aria-hidden="true">
                  ♪<span className="cs-green-fm-title"> {greenFm}</span>
                </span>
              ) : null}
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

          <p className="cs-live" role="status">
            {announce}
          </p>

          {/* O aviso visual da skin; o leitor de tela ouve uma vez só, pela região viva (say). */}
          {toast > 0 ? (
            <p key={toast} className="cs-skin-name" aria-hidden="true">
              {skinName}
            </p>
          ) : null}
        </div>
      </div>
    </ConsoleProviders>
  );
}
