import {
  type KeyboardEvent,
  type MouseEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useConsoleChrome, useConsoleDepth, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { RotomDialog } from '../../console/RotomDialog';
import { CardArt } from '../../console/screens/pokedex/CardArt';
import { PokedexFilters } from '../../console/screens/pokedex/PokedexFilters';
import {
  cardAriaLabel,
  cardLcd,
  indexHints,
  indexLcdText,
  recordsAnnouncement,
  searchPlaceholder,
} from '../../console/screens/pokedex/pokedexIndexView';
import {
  readPokedexScreenCard,
  readPokedexScreenScroll,
  rememberPokedexScreenCard,
  rememberPokedexScreenScroll,
} from '../../console/screens/pokedex/pokedexScreenScroll';
import { opensHere } from '../../console/screenMemory';
import { sfx } from '../../console/sfx';
import { cursorItems, focusCursor } from '../../console/useConsoleInput';
import { useScreenMore } from '../../console/useScreenMore';
import {
  getCachedNationalDexCatalog,
  loadNationalDexCatalog,
  type NationalDexSpeciesItem,
} from './nationalDexRuntime';
import { resolvePokedexIndexCardVisual } from './pokedexIndexVisual';
import {
  readPokedexIndexSession,
  rememberPokedexIndexFilters,
  type PokedexDiscoveryFilter,
  type PokedexIndexVisualVariant,
  type PokedexRegionFilter,
} from './pokedexIndexSession';
import {
  buildRegisteredShinyDexSet,
  hasShinyHistoryContract,
  matchesPokedexShinyFilter,
  type PokedexShinyFilter,
} from './pokedexShinyFilter';
import {
  getAuthoritativePokedexSpeciesState,
  usePlayerPortalPokedex,
} from './usePlayerPortalPokedex';
import {
  getCachedTypeMembers,
  loadTypeMembers,
  POKEDEX_TYPE_FILTERS,
} from './pokedexTypeFilter';
import '../../console/screens/pokedex/pokedex-screen.css';

const SKELETON_KEYS = [
  'dex-skeleton-01', 'dex-skeleton-02', 'dex-skeleton-03', 'dex-skeleton-04',
  'dex-skeleton-05', 'dex-skeleton-06', 'dex-skeleton-07', 'dex-skeleton-08',
  'dex-skeleton-09', 'dex-skeleton-10', 'dex-skeleton-11', 'dex-skeleton-12',
] as const;
const DEX_TOTAL = 386;

/** Passo da linha TIPO: o tipo só carrega depois de ~250ms parado (I10). */
const TYPE_STEP_MS = 250;
/** A contagem anunciada espera a busca assentar (A6). */
const COUNT_ANNOUNCE_MS = 400;

type TypeFilterStatus = 'idle' | 'loading' | 'ready' | 'failed';
type ScreenView = 'grid' | 'filters';

function regionForDex(dex: number): Exclude<PokedexRegionFilter, 'Todos'> {
  if (dex <= 151) return 'Kanto';
  if (dex <= 251) return 'Johto';
  return 'Hoenn';
}

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function isIndexRoute(route: string | null): boolean {
  if (route === null) return false;
  const path = route.split(/[?#]/)[0];
  return path === '/pokedex' || path === '/pokedex/';
}

function consoleScreen(): HTMLElement | null {
  return document.getElementById('console-screen');
}

function CatalogSkeleton() {
  return (
    <div className="pdx-grid is-loading" aria-hidden="true">
      {SKELETON_KEYS.map((key) => (
        <div className="pdx-card is-skeleton" key={key}>
          <span className="pdx-card-no" />
          <span className="pdx-card-art" />
          <span className="pdx-card-name" />
        </div>
      ))}
    </div>
  );
}

/**
 * Estado da tela dito pelo Rotom (DA §5 "Estados"): a placa curta em Press Start (R6) diz o quê, a frase
 * inteira fica na fala do Rotom (DotGothic). Centrado na área creme com uma peça de pixel (R11): a pokébola
 * apagada (sem registro, sem sinal) ou o "?" (nada achado).
 */
function RotomState({ plate, line, mark }: { plate: string; line: string; mark: 'ball' | 'question' }) {
  const lines = useMemo(() => [line], [line]);
  return (
    <div className="pdx-state">
      <i className={`pdx-state-mark is-${mark}`} aria-hidden="true">
        {mark === 'question' ? '?' : null}
      </i>
      <h2 className="pdx-state-plate">{plate}</h2>
      <RotomDialog lines={lines} />
    </div>
  );
}

/** Título da tela só para o leitor de tela (C8). */
function IndexHeading() {
  return <h1 className="cs-sr">Pokédex — Índice Nacional</h1>;
}

function matchesDiscoveryFilter(filter: PokedexDiscoveryFilter, discovery: 'unknown' | 'seen' | 'caught') {
  if (filter === 'Todos') return true;
  if (filter === 'Avistados') return discovery === 'seen';
  if (filter === 'Capturados') return discovery === 'caught';
  return discovery === 'unknown';
}

/** Índice Nacional como tela do console (DA §5): busca, filtros em sub-tela e a grade de cartões com cursor. */
export function PokedexIndexPage() {
  const initialSession = useMemo(readPokedexIndexSession, []);
  const pokedexState = usePlayerPortalPokedex();
  const cachedCatalog = getCachedNationalDexCatalog();
  const initialTypeMembers = initialSession.typeSlug
    ? getCachedTypeMembers(initialSession.typeSlug)
    : null;
  const [species, setSpecies] = useState<NationalDexSpeciesItem[]>(cachedCatalog ?? []);
  const [query, setQuery] = useState(initialSession.query);
  const [region, setRegion] = useState<PokedexRegionFilter>(initialSession.region);
  const [discovery, setDiscovery] = useState<PokedexDiscoveryFilter>(initialSession.discovery);
  const [shiny, setShiny] = useState<PokedexShinyFilter>(initialSession.shiny);
  const [visualVariant, setVisualVariant] = useState<PokedexIndexVisualVariant>(
    initialSession.visualVariant,
  );
  const [typeSlug, setTypeSlug] = useState<string | null>(initialSession.typeSlug);
  const [typeMembers, setTypeMembers] = useState<ReadonlySet<number> | null>(initialTypeMembers);
  const [typeStatus, setTypeStatus] = useState<TypeFilterStatus>(
    initialSession.typeSlug ? (initialTypeMembers ? 'ready' : 'loading') : 'idle',
  );
  const [catalogReady, setCatalogReady] = useState(Boolean(cachedCatalog));
  const [catalogFailed, setCatalogFailed] = useState(false);
  const [view, setView] = useState<ScreenView>('grid');
  // Passo da linha TIPO ainda não aplicado (undefined = nada pendente).
  const [typeDraft, setTypeDraft] = useState<string | null | undefined>(undefined);
  const [announced, setAnnounced] = useState('');
  // Rolagem e filtros de quando a sub-tela abriu: voltar sem mudar nada devolve a rolagem (I10).
  const beforeFiltersRef = useRef<{ top: number; filters: string } | null>(null);
  const depth = useConsoleDepth();
  // Largura da tela do console: o placeholder da busca encurta abaixo de 720px (P9).
  const [screenWidth, setScreenWidth] = useState(0);
  useEffect(() => {
    const screen = consoleScreen();
    if (!screen || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setScreenWidth(screen.clientWidth));
    observer.observe(screen);
    setScreenWidth(screen.clientWidth);
    return () => observer.disconnect();
  }, []);
  const searchKeyRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const filtersKeyRef = useRef<HTMLButtonElement>(null);
  const gridRef = useRef<HTMLDivElement>(null);

  // Rolagem da tela (Ruling 1): lida uma vez ao montar, devolvida quando a rota do console é o índice e a
  // grade está pronta; só depois disso a tela volta a gravar (a volta ao topo da casca não apaga a memória).
  const [initialScreen] = useState(() => ({ top: readPokedexScreenScroll(), card: readPokedexScreenCard() }));
  const restoredRef = useRef(false);
  const recordingRef = useRef(false);
  const viewRef = useRef<ScreenView>(view);
  viewRef.current = view;
  const route = useConsoleRoute();

  const pokedexByDex = useMemo(() => {
    if (pokedexState.status !== 'authenticated') return new Map();
    return new Map(pokedexState.pokedex.map((entry) => [entry.nationalDex, entry]));
  }, [pokedexState]);
  const shinyDexes = useMemo(
    () =>
      pokedexState.status === 'authenticated'
        ? buildRegisteredShinyDexSet(pokedexState.pokedex)
        : new Set<number>(),
    [pokedexState],
  );
  const progressReady = pokedexState.status === 'authenticated';
  const shinyReady =
    pokedexState.status === 'authenticated' &&
    hasShinyHistoryContract(pokedexState.pokedex);
  const controlsReady = catalogReady && progressReady;

  useEffect(() => {
    let active = true;
    void loadNationalDexCatalog()
      .then((catalog) => {
        if (!active) return;
        setSpecies(catalog);
        setCatalogReady(true);
      })
      .catch((error) => {
        if (!active) return;
        console.warn('National Dex names unavailable', error);
        setCatalogFailed(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!typeSlug) {
      setTypeMembers(null);
      setTypeStatus('idle');
      return;
    }

    const cached = getCachedTypeMembers(typeSlug);
    if (cached) {
      setTypeMembers(cached);
      setTypeStatus('ready');
      return;
    }

    let active = true;
    setTypeStatus('loading');
    void loadTypeMembers(typeSlug)
      .then((members) => {
        if (!active) return;
        setTypeMembers(members);
        setTypeStatus('ready');
      })
      .catch((error) => {
        if (!active) return;
        console.warn(`National Dex type filter ${typeSlug} unavailable`, error);
        setTypeMembers(new Set());
        setTypeStatus('failed');
      });
    return () => {
      active = false;
    };
  }, [typeSlug]);

  useEffect(() => {
    if (shiny === 'Shiny' && !shinyReady) setShiny('Todos');
    if (visualVariant === 'shiny' && !shinyReady) setVisualVariant('regular');
  }, [shiny, shinyReady, visualVariant]);

  useEffect(() => {
    rememberPokedexIndexFilters(query, region, discovery, shiny, visualVariant, typeSlug);
  }, [discovery, query, region, shiny, typeSlug, visualVariant]);

  // Grava a rolagem de #console-screen (um quadro por vez), só na grade e depois da restauração.
  useEffect(() => {
    const screen = consoleScreen();
    if (!screen) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (recordingRef.current && viewRef.current === 'grid') rememberPokedexScreenScroll(screen.scrollTop);
      });
    };
    screen.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      screen.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Devolve a rolagem (e o cursor ao cartão aberto) quando a tela do console é o índice e a grade está pronta.
  // Um quadro depois: a casca volta a tela ao topo no efeito da troca de rota, que roda depois deste.
  const onIndexRoute = isIndexRoute(route);
  useEffect(() => {
    if (!onIndexRoute || !controlsReady || restoredRef.current) return;
    const pending = initialScreen;
    const frame = requestAnimationFrame(() => {
      restoredRef.current = true;
      const screen = consoleScreen();
      if (!screen) return;
      screen.scrollTop = pending.top;
      recordingRef.current = true;
      const card =
        pending.card === null
          ? null
          : gridRef.current?.querySelector<HTMLElement>(`[data-dex="${pending.card}"]`);
      if (!card) {
        shrinkTo(null);
        return;
      }
      // O cursor volta ao cartão mesmo fora da rolagem salva (C7); a peça do B encolhe até ele (I5).
      focusCursor(screen, card);
      shrinkTo(card.getBoundingClientRect());
    });
    return () => cancelAnimationFrame(frame);
  }, [onIndexRoute, controlsReady, initialScreen]);

  // Troca entre a grade e a sub-tela de filtros: a sub-tela abre no topo; voltar sem mudar nada devolve a
  // rolagem de antes (I10); o cursor vai para o lugar certo.
  const filtersSignature = `${region}|${discovery}|${shiny}|${typeSlug ?? ''}`;
  const previousViewRef = useRef<ScreenView>(view);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a troca de sub-tela (view) é o gatilho
  useEffect(() => {
    if (previousViewRef.current === view) return;
    previousViewRef.current = view;
    const screen = consoleScreen();
    if (!screen) return;
    if (view === 'filters') {
      screen.scrollTop = 0;
      const first = cursorItems(screen)[0];
      if (first) focusCursor(screen, first);
      return;
    }
    const before = beforeFiltersRef.current;
    beforeFiltersRef.current = null;
    screen.scrollTop = before && before.filters === filtersSignature ? before.top : 0;
    const back = filtersKeyRef.current;
    if (back) focusCursor(screen, back);
  }, [view]);

  // A linha TIPO mostra o passo na hora e aplica o tipo só depois de ~250ms parado (I10).
  // biome-ignore lint/correctness/useExhaustiveDependencies: o passo pendente (typeDraft) é o gatilho
  useEffect(() => {
    if (typeDraft === undefined) return;
    const timer = window.setTimeout(() => {
      stepType(typeDraft);
      setTypeDraft(undefined);
    }, TYPE_STEP_MS);
    return () => window.clearTimeout(timer);
  }, [typeDraft]);

  const visibleSpecies = useMemo(() => {
    if (!progressReady) return [];
    const needle = normalize(query.replace(/^#/, ''));
    return species.filter((item) => {
      const playerState = getAuthoritativePokedexSpeciesState(pokedexByDex.get(item.dex));
      const paddedDex = String(item.dex).padStart(3, '0');
      if (region !== 'Todos' && regionForDex(item.dex) !== region) return false;
      if (!matchesDiscoveryFilter(discovery, playerState.discovery)) return false;
      if (shiny === 'Shiny' && shinyReady && !matchesPokedexShinyFilter(shiny, item.dex, shinyDexes)) {
        return false;
      }
      if (typeSlug && typeStatus !== 'loading') {
        if (playerState.discovery === 'unknown') return false;
        if (!typeMembers || !typeMembers.has(item.dex)) return false;
      }
      if (!needle) return true;
      if (paddedDex.includes(needle) || String(item.dex) === needle) return true;
      if (playerState.discovery === 'unknown') return false;
      return normalize(item.name).includes(needle);
    });
  }, [
    discovery,
    pokedexByDex,
    progressReady,
    query,
    region,
    shiny,
    shinyDexes,
    shinyReady,
    species,
    typeMembers,
    typeSlug,
    typeStatus,
  ]);

  const dexProgress = useMemo(() => {
    if (!progressReady) return { seen: 0, caught: 0 };
    let seen = 0;
    let caught = 0;
    for (const item of species) {
      const state = getAuthoritativePokedexSpeciesState(pokedexByDex.get(item.dex));
      if (state.discovery !== 'unknown') seen += 1;
      if (state.discovery === 'caught') caught += 1;
    }
    return { seen, caught };
  }, [pokedexByDex, progressReady, species]);

  const activeType = typeSlug
    ? POKEDEX_TYPE_FILTERS.find((item) => item.slug === typeSlug) ?? null
    : null;
  const typeLoading = Boolean(typeSlug && typeStatus === 'loading');
  const activeFilterCount =
    (region !== 'Todos' ? 1 : 0) +
    (discovery !== 'Todos' ? 1 : 0) +
    (shiny !== 'Todos' ? 1 : 0) +
    (typeSlug ? 1 : 0);

  const chooseDiscovery = (nextDiscovery: PokedexDiscoveryFilter) => {
    setDiscovery(nextDiscovery);
    if (nextDiscovery === 'Desconhecidos') setTypeSlug(null);
  };

  const chooseType = (nextTypeSlug: string) => {
    const selected = typeSlug === nextTypeSlug;
    setTypeSlug(selected ? null : nextTypeSlug);
    if (!selected && discovery === 'Desconhecidos') setDiscovery('Todos');
  };

  // A linha TIPO anda por Todos (null) e pelos 18 tipos; escolher um tipo segue a regra de chooseType.
  const stepType = (nextTypeSlug: string | null) => {
    if (nextTypeSlug === null) setTypeSlug(null);
    else if (nextTypeSlug !== typeSlug) chooseType(nextTypeSlug);
  };

  const clearFilters = () => {
    setTypeDraft(undefined);
    setRegion('Todos');
    setDiscovery('Todos');
    setShiny('Todos');
    setTypeSlug(null);
  };

  const openFilters = () => {
    const screen = consoleScreen();
    beforeFiltersRef.current = { top: screen?.scrollTop ?? 0, filters: filtersSignature };
    setView('filters');
  };

  // Voltar à grade aplica na hora um passo de TIPO ainda pendente.
  const closeFilters = () => {
    if (typeDraft !== undefined) {
      stepType(typeDraft);
      setTypeDraft(undefined);
    }
    setView('grid');
  };

  // Tirar um chip: o cursor vai para o chip vizinho ou, sem chips, para FILTROS (C3).
  const removeChip = (event: MouseEvent<HTMLButtonElement>, remove: () => void) => {
    const chips = Array.from(
      event.currentTarget.parentElement?.querySelectorAll<HTMLElement>('[data-cursor]') ?? [],
    );
    const at = chips.indexOf(event.currentTarget);
    remove();
    requestAnimationFrame(() => {
      const screen = consoleScreen();
      if (!screen) return;
      const left = Array.from(screen.querySelectorAll<HTMLElement>('.pdx-chips [data-cursor]'));
      const target = left[Math.min(Math.max(at, 0), left.length - 1)] ?? filtersKeyRef.current;
      if (target) focusCursor(screen, target);
    });
  };

  const stateScreen =
    pokedexState.status === 'unauthenticated' ||
    pokedexState.status === 'unavailable' ||
    (catalogFailed && !catalogReady);
  const loading = !catalogReady || pokedexState.status === 'loading';
  const filtered = query.trim() !== '' || activeFilterCount > 0;
  const progressText = indexLcdText({
    session: pokedexState.status,
    catalogFailed: catalogFailed && !catalogReady,
    ready: controlsReady,
    seen: dexProgress.seen,
    caught: dexProgress.caught,
    filtered,
    results: visibleSpecies.length,
  });
  // Nada achado: sem "✚ escolher" nem "A abrir" (P9).
  const hintView =
    view === 'filters'
      ? 'filters'
      : stateScreen || loading
        ? 'state'
        : visibleSpecies.length === 0
          ? 'empty'
          : 'grid';
  const hints = useMemo(() => consoleHints(...indexHints({ view: hintView, depth })), [hintView, depth]);
  // a grade só existe com resultados: FILTROS, esqueleto e NADA ACHADO refazem a ligação e o ▼ sai (I2)
  const moreBelow = useScreenMore(gridRef, `${view}|${controlsReady}|${loading}|${visibleSpecies.length === 0}`);
  useConsoleChrome({
    title: view === 'filters' ? 'FILTROS' : 'POKÉDEX',
    hints,
    lcd:
      view === 'filters'
        ? { title: 'FILTROS', text: 'Região, descoberta, shiny e tipo da grade.' }
        : { title: 'POKÉDEX', text: progressText },
    minis: controlsReady ? { left: `${dexProgress.seen}/${DEX_TOTAL}` } : {},
    ...(view === 'filters' ? { subview: 'filters' } : {}),
    // ▼ "tem mais embaixo" na barra de dicas (E1)
    more: moreBelow,
  });

  // O leitor de tela ouve só "N registros", depois que a busca assenta (A6).
  const countText = controlsReady && !loading ? recordsAnnouncement(visibleSpecies.length) : '';
  useEffect(() => {
    if (!countText) return;
    const timer = window.setTimeout(() => setAnnounced(countText), COUNT_ANNOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [countText]);

  // Campo de busca: as letras são do campo (o console não mexe no cursor). Esc volta à linha BUSCAR;
  // Enter leva o cursor ao primeiro cartão.
  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' && event.key !== 'Enter') return;
    event.preventDefault();
    const screen = consoleScreen();
    const firstCard = gridRef.current?.querySelector<HTMLElement>('[data-cursor]');
    const target = event.key === 'Enter' && firstCard ? firstCard : searchKeyRef.current;
    if (screen && target) focusCursor(screen, target);
    else event.currentTarget.blur();
  };

  // Só o clique que abre aqui mesmo grava a memória e faz o cartão crescer até virar a ficha (I5); com Ctrl/⌘ ou o
  // botão do meio a ficha abre em outra aba e esta tela fica como estava (A18).
  const rememberOpenedCard = (event: MouseEvent<HTMLAnchorElement>, dex: number) => {
    if (!opensHere(event)) return;
    rememberPokedexScreenCard(dex);
    const screen = consoleScreen();
    if (screen && recordingRef.current) rememberPokedexScreenScroll(screen.scrollTop);
    screenTransition.request(
      { kind: 'grow', from: event.currentTarget.getBoundingClientRect() },
      Date.now(),
    );
  };

  if (pokedexState.status === 'unauthenticated') {
    return (
      <section className="pdx-screen is-state" aria-label="Índice Nacional da Pokédex">
        <IndexHeading />
        <RotomState
          mark="ball"
          plate="SEM REGISTRO"
          line="Abra seu Hub pelo WhatsApp. Use /site no privado para carregar o seu registro de treinador."
        />
      </section>
    );
  }
  if (pokedexState.status === 'unavailable') {
    return (
      <section className="pdx-screen is-state" aria-label="Índice Nacional da Pokédex">
        <IndexHeading />
        <RotomState
          mark="ball"
          plate="SEM SINAL"
          line="Não foi possível carregar seu registro. Tente novamente em instantes."
        />
      </section>
    );
  }
  if (catalogFailed && !catalogReady) {
    return (
      <section className="pdx-screen is-state" aria-label="Índice Nacional da Pokédex">
        <IndexHeading />
        <RotomState
          mark="ball"
          plate="SEM SINAL"
          line="Não foi possível abrir a Pokédex. Tente novamente em instantes."
        />
      </section>
    );
  }

  if (view === 'filters') {
    return (
      <section className="pdx-screen" aria-label="Índice Nacional da Pokédex">
        <IndexHeading />
        <PokedexFilters
          region={region}
          discovery={discovery}
          shiny={shiny}
          shinyReady={shinyReady}
          typeSlug={typeDraft !== undefined ? typeDraft : typeSlug}
          typeFailed={typeDraft === undefined && typeStatus === 'failed'}
          activeFilterCount={activeFilterCount}
          onRegion={setRegion}
          onDiscovery={chooseDiscovery}
          onShiny={setShiny}
          onType={(next) => setTypeDraft(next)}
          onClear={clearFilters}
          onClose={closeFilters}
        />
      </section>
    );
  }

  return (
    <section className="pdx-screen" aria-label="Índice Nacional da Pokédex">
      <IndexHeading />
      <div className="pdx-tools" data-cursor-cols="4">
        <button
          ref={filtersKeyRef}
          type="button"
          className={`pdx-button pdx-filters-key${activeFilterCount ? ' has-active' : ''}`}
          data-cursor=""
          data-lcd="Região, descoberta, shiny e tipo."
          disabled={!controlsReady}
          onClick={openFilters}
        >
          {/* "FILTROS (1)"; na tela estreita "FILTROS 1", sem parênteses (Q2) */}
          FILTROS
          <span className="pdx-filters-count">
            {' '}
            <span className="pdx-filters-paren">(</span>
            {activeFilterCount}
            <span className="pdx-filters-paren">)</span>
          </span>
        </button>
        <fieldset className="pdx-modes" aria-label="Visual do índice">
          <button
            type="button"
            className={`pdx-mode${visualVariant === 'regular' ? ' is-active' : ''}`}
            data-cursor=""
            data-lcd="Cartões com as cores normais."
            aria-pressed={visualVariant === 'regular'}
            disabled={!controlsReady}
            onClick={() => setVisualVariant('regular')}
          >
            NORMAL
          </button>
          {/* Pronto e sem histórico shiny: aria-disabled (o SHINY continua no cursor e a ordem da linha não
              muda). Carregando: disabled como os vizinhos, para o cursor não ficar preso nele (C3). */}
          <button
            type="button"
            className={`pdx-mode is-shiny${visualVariant === 'shiny' ? ' is-active' : ''}`}
            data-cursor=""
            data-sfx=""
            data-lcd={shinyReady ? 'Mostrar variantes shiny registradas.' : 'Histórico shiny indisponível.'}
            aria-pressed={visualVariant === 'shiny'}
            disabled={!controlsReady}
            aria-disabled={!controlsReady || !shinyReady}
            onClick={() => {
              if (!controlsReady || !shinyReady) {
                sfx.play('error');
                return;
              }
              sfx.play('select');
              setVisualVariant('shiny');
            }}
          >
            <span className="pdx-mode-star" aria-hidden="true">
              ✦{' '}
            </span>
            SHINY
          </button>
        </fieldset>
        <div className="pdx-search">
          <button
            ref={searchKeyRef}
            type="button"
            className="pdx-search-key"
            data-cursor=""
            data-lcd="Buscar por nome ou número."
            disabled={!controlsReady}
            onClick={() => searchRef.current?.focus()}
          >
            BUSCAR
          </button>
          <input
            ref={searchRef}
            type="search"
            className="pdx-search-field"
            aria-label="Buscar por nome ou número"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder={searchPlaceholder(screenWidth || 720)}
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            disabled={!controlsReady}
          />
        </div>
      </div>

      {/* estreita: os chips ficam na mesma linha da contagem (a grade sobe na primeira tela) */}
      <div className="pdx-meta">
      {activeFilterCount ? (
        <div className="pdx-chips" data-cursor-cols={String(activeFilterCount)}>
          {region !== 'Todos' ? (
            <button type="button" className="pdx-chip" data-cursor="" onClick={(event) => removeChip(event, () => setRegion('Todos'))} aria-label={`Remover filtro de região ${region}`}>
              {region}<span aria-hidden="true">×</span>
            </button>
          ) : null}
          {discovery !== 'Todos' ? (
            <button type="button" className="pdx-chip" data-cursor="" onClick={(event) => removeChip(event, () => setDiscovery('Todos'))} aria-label={`Remover filtro ${discovery}`}>
              {discovery}<span aria-hidden="true">×</span>
            </button>
          ) : null}
          {shiny !== 'Todos' ? (
            <button type="button" className="pdx-chip" data-cursor="" onClick={(event) => removeChip(event, () => setShiny('Todos'))} aria-label="Remover filtro shiny">
              Shiny registrado<span aria-hidden="true">×</span>
            </button>
          ) : null}
          {activeType ? (
            <button type="button" className="pdx-chip" data-cursor="" onClick={(event) => removeChip(event, () => setTypeSlug(null))} aria-label={`Remover filtro de tipo ${activeType.label}`}>
              {activeType.label}<span aria-hidden="true">×</span>
            </button>
          ) : null}
        </div>
      ) : null}

      {/* A contagem visível não é região viva; o leitor ouve só "N registros" (A6). */}
      <p className="pdx-status">
        {/* estreita: "386 REG · 374 VIS · 365 CAP" numa linha (Q3); o leitor ouve o texto inteiro */}
        <span>
          {controlsReady && !loading ? `${visibleSpecies.length} ` : ''}
          <span className="pdx-reg-long">REGISTROS</span>
          <span className="pdx-reg-short" aria-hidden="true">
            REG
          </span>
        </span>
        <span>
          <b>{controlsReady ? dexProgress.seen : '—'}</b>
          <span className="pdx-long"> AVISTADOS · </span>
          <span className="pdx-short" aria-hidden="true"> VIS · </span>
          <b>{controlsReady ? dexProgress.caught : '—'}</b>
          <span className="pdx-long"> CAPTURADOS</span>
          <span className="pdx-short" aria-hidden="true"> CAP</span>
        </span>
      </p>
      </div>
      <p className="cs-sr" aria-live="polite">
        {announced}
      </p>

      {loading ? (
        <CatalogSkeleton />
      ) : visibleSpecies.length === 0 ? (
        <RotomState
          mark="question"
          plate="NADA ACHADO"
          line="Nenhum registro encontrado. Ajuste a busca ou os filtros."
        />
      ) : (
        <div
          ref={gridRef}
          className={`pdx-grid${typeLoading ? ' is-filtering' : ''}`}
          data-cursor-cols="3"
          aria-busy={typeLoading}
        >
          {visibleSpecies.map((item) => {
            const playerState = getAuthoritativePokedexSpeciesState(pokedexByDex.get(item.dex));
            const discovered = playerState.discovery !== 'unknown';
            const hasShiny = shinyDexes.has(item.dex);
            const cardVisual = resolvePokedexIndexCardVisual(visualVariant, hasShiny);
            const shinyVisualLocked = discovered && cardVisual.locked;
            const paddedDex = String(item.dex).padStart(3, '0');
            const labelInput = {
              dex: item.dex,
              name: discovered ? item.name : '',
              discovery: playerState.discovery,
              seenCount: playerState.seenCount,
              caughtCount: playerState.caughtCount,
              shiny: hasShiny,
            };
            const lcd = cardLcd(labelInput);
            const displayName = discovered ? item.name || `#${paddedDex}` : '???';
            return (
              <a
                className={`pdx-card is-${playerState.discovery}${hasShiny ? ' is-shiny-seen' : ''}${visualVariant === 'shiny' && hasShiny ? ' is-shiny-visual' : ''}`}
                key={item.dex}
                href={`/pokedex/${paddedDex}`}
                data-cursor=""
                data-dex={item.dex}
                data-lcd={lcd.text}
                data-lcd-title={lcd.title}
                aria-label={cardAriaLabel(labelInput)}
                onClick={(event) => rememberOpenedCard(event, item.dex)}
              >
                <span className="pdx-card-top" aria-hidden="true">
                  <span className="pdx-card-no">{paddedDex}</span>
                  {hasShiny ? <span className="pdx-card-shiny">✦</span> : null}
                </span>
                <span className="pdx-card-art" aria-hidden="true">
                  {discovered ? (
                    shinyVisualLocked ? (
                      <span className="pdx-card-glyph is-locked">✦?</span>
                    ) : (
                      <CardArt key={`${item.dex}-${cardVisual.variant}`} dex={item.dex} variant={cardVisual.variant} />
                    )
                  ) : (
                    <span className="pdx-card-glyph">?</span>
                  )}
                </span>
                <span className="pdx-card-name">
                  {displayName}
                </span>
              </a>
            );
          })}
        </div>
      )}
    </section>
  );
}
