import { type KeyboardEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useConsoleChrome, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { RotomDialog } from '../../console/RotomDialog';
import { PokedexFilters } from '../../console/screens/pokedex/PokedexFilters';
import { cardAriaLabel, cardLcd, indexLcdText } from '../../console/screens/pokedex/pokedexIndexView';
import {
  readPokedexScreenCard,
  readPokedexScreenScroll,
  rememberPokedexScreenCard,
  rememberPokedexScreenScroll,
} from '../../console/screens/pokedex/pokedexScreenScroll';
import { sfx } from '../../console/sfx';
import { cursorItems, focusCursor } from '../../console/useConsoleInput';
import { SpeciesPokemonImage } from '../../visual-assets/PokemonPreviewImage';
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

const GRID_HINTS = consoleHints(['✚', 'escolher'], ['A', 'abrir'], ['B', 'voltar']);
const FILTER_HINTS = consoleHints(['◀ ▶', 'mudar'], ['A', 'mudar'], ['B', 'ver registros']);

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

/** Estado da tela dito pelo Rotom (DA §5 "Estados"): a placa diz o quê, o Rotom diz o que fazer. */
function RotomState({ plate, line }: { plate: string; line: string }) {
  return (
    <div className="pdx-state">
      <h2 className="pdx-state-plate">{plate}</h2>
      <RotomDialog lines={[line]} />
    </div>
  );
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
      if (pending.card === null) return;
      const card = gridRef.current?.querySelector<HTMLElement>(`[data-dex="${pending.card}"]`);
      if (!card) return;
      const box = screen.getBoundingClientRect();
      const rect = card.getBoundingClientRect();
      if (rect.bottom > box.top && rect.top < box.bottom) focusCursor(screen, card);
    });
    return () => cancelAnimationFrame(frame);
  }, [onIndexRoute, controlsReady, initialScreen]);

  // Troca entre a grade e a sub-tela de filtros: a tela volta ao topo e o cursor vai para o lugar certo.
  const previousViewRef = useRef<ScreenView>(view);
  useEffect(() => {
    if (previousViewRef.current === view) return;
    previousViewRef.current = view;
    const screen = consoleScreen();
    if (!screen) return;
    screen.scrollTop = 0;
    if (view === 'filters') {
      const first = cursorItems(screen)[0];
      if (first) focusCursor(screen, first);
      return;
    }
    const back = filtersKeyRef.current;
    if (back) focusCursor(screen, back);
  }, [view]);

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
    setRegion('Todos');
    setDiscovery('Todos');
    setShiny('Todos');
    setTypeSlug(null);
  };

  const progressText = indexLcdText({
    session: pokedexState.status,
    catalogFailed: catalogFailed && !catalogReady,
    ready: controlsReady,
    seen: dexProgress.seen,
    caught: dexProgress.caught,
  });
  useConsoleChrome({
    title: view === 'filters' ? 'FILTROS' : 'POKÉDEX',
    hints: view === 'filters' ? FILTER_HINTS : GRID_HINTS,
    lcd:
      view === 'filters'
        ? { title: 'FILTROS', text: '◀ ▶ trocam o valor. B volta à grade.' }
        : { title: 'POKÉDEX', text: progressText },
    minis: controlsReady ? { left: `${dexProgress.seen}/${DEX_TOTAL}` } : {},
  });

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

  const rememberOpenedCard = (dex: number) => {
    rememberPokedexScreenCard(dex);
    const screen = consoleScreen();
    if (screen && recordingRef.current) rememberPokedexScreenScroll(screen.scrollTop);
  };

  if (pokedexState.status === 'unauthenticated') {
    return (
      <section className="pdx-screen" aria-label="Índice Nacional da Pokédex">
        <RotomState
          plate="ABRA SEU HUB PELO WHATSAPP"
          line="Use /site no privado para carregar o seu registro de treinador."
        />
      </section>
    );
  }
  if (pokedexState.status === 'unavailable') {
    return (
      <section className="pdx-screen" aria-label="Índice Nacional da Pokédex">
        <RotomState plate="NÃO FOI POSSÍVEL CARREGAR SEU REGISTRO" line="Tente novamente em instantes." />
      </section>
    );
  }
  if (catalogFailed && !catalogReady) {
    return (
      <section className="pdx-screen" aria-label="Índice Nacional da Pokédex">
        <RotomState plate="NÃO FOI POSSÍVEL ABRIR A POKÉDEX" line="Tente novamente em instantes." />
      </section>
    );
  }

  if (view === 'filters') {
    return (
      <section className="pdx-screen" aria-label="Índice Nacional da Pokédex">
        <PokedexFilters
          region={region}
          discovery={discovery}
          shiny={shiny}
          shinyReady={shinyReady}
          typeSlug={typeSlug}
          typeFailed={typeStatus === 'failed'}
          activeFilterCount={activeFilterCount}
          onRegion={setRegion}
          onDiscovery={chooseDiscovery}
          onShiny={setShiny}
          onType={stepType}
          onClear={clearFilters}
          onClose={() => setView('grid')}
        />
      </section>
    );
  }

  const loading = !catalogReady || pokedexState.status === 'loading';

  return (
    <section className="pdx-screen" aria-label="Índice Nacional da Pokédex">
      <div className="pdx-tools" data-cursor-cols="4">
        <button
          ref={filtersKeyRef}
          type="button"
          className={`pdx-button pdx-filters-key${activeFilterCount ? ' has-active' : ''}`}
          data-cursor=""
          data-lcd="Região, descoberta, shiny e tipo."
          disabled={!controlsReady}
          onClick={() => setView('filters')}
        >
          FILTROS ({activeFilterCount})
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
          {/* aria-disabled (não disabled): o SHINY continua no cursor e a ordem da linha não muda */}
          <button
            type="button"
            className={`pdx-mode is-shiny${visualVariant === 'shiny' ? ' is-active' : ''}`}
            data-cursor=""
            data-sfx=""
            data-lcd={shinyReady ? 'Mostrar variantes shiny registradas.' : 'Histórico shiny indisponível.'}
            aria-pressed={visualVariant === 'shiny'}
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
            SHINY
          </button>
        </fieldset>
        <div className="pdx-search">
          <button
            ref={searchKeyRef}
            type="button"
            className="pdx-search-key"
            data-cursor=""
            data-lcd="Nome ou número. A escreve; Enter vai aos cartões."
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
            placeholder="Nome ou número"
            inputMode="search"
            enterKeyHint="search"
            autoComplete="off"
            spellCheck={false}
            disabled={!controlsReady}
          />
        </div>
      </div>

      {activeFilterCount ? (
        <div className="pdx-chips" data-cursor-cols={String(activeFilterCount)}>
          {region !== 'Todos' ? (
            <button type="button" className="pdx-chip" data-cursor="" onClick={() => setRegion('Todos')} aria-label={`Remover filtro de região ${region}`}>
              {region}<span aria-hidden="true">×</span>
            </button>
          ) : null}
          {discovery !== 'Todos' ? (
            <button type="button" className="pdx-chip" data-cursor="" onClick={() => setDiscovery('Todos')} aria-label={`Remover filtro ${discovery}`}>
              {discovery}<span aria-hidden="true">×</span>
            </button>
          ) : null}
          {shiny !== 'Todos' ? (
            <button type="button" className="pdx-chip" data-cursor="" onClick={() => setShiny('Todos')} aria-label="Remover filtro shiny">
              Shiny registrado<span aria-hidden="true">×</span>
            </button>
          ) : null}
          {activeType ? (
            <button type="button" className="pdx-chip" data-cursor="" onClick={() => setTypeSlug(null)} aria-label={`Remover filtro de tipo ${activeType.label}`}>
              {activeType.label}<span aria-hidden="true">×</span>
            </button>
          ) : null}
        </div>
      ) : null}

      <p className="pdx-status" aria-live="polite">
        <span>{controlsReady && !loading ? `${visibleSpecies.length} REGISTROS` : 'REGISTROS'}</span>
        <span>
          <b>{controlsReady ? dexProgress.seen : '—'}</b> AVISTADOS · <b>{controlsReady ? dexProgress.caught : '—'}</b> CAPTURADOS
        </span>
      </p>

      {loading ? (
        <CatalogSkeleton />
      ) : visibleSpecies.length === 0 ? (
        <RotomState plate="NENHUM REGISTRO ENCONTRADO" line="Ajuste a busca ou os filtros." />
      ) : (
        <div
          ref={gridRef}
          className={`pdx-grid${typeLoading ? ' is-filtering' : ''}`}
          data-cursor-cols="6"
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
                onClick={() => rememberOpenedCard(item.dex)}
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
                      <SpeciesPokemonImage
                        dex={item.dex}
                        assetRole="pixel"
                        variant={cardVisual.variant}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        fallbackLabel="?"
                      />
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
