import {
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type SyntheticEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ChooseMenu } from '../../console/ChooseMenu';
import { useConsoleChrome, useConsoleDepth, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { screenTransition, shrinkTo } from '../../console/consoleTransition';
import { RotomDialog } from '../../console/RotomDialog';
import { readScreenItem, readScreenScroll, rememberScreenItem, rememberScreenScroll } from '../../console/screenMemory';
import { activeBoxFilterCount, BoxFilters } from '../../console/screens/collection/BoxFilters';
import {
  boxCardAria,
  boxCardLcd,
  boxHints,
  boxNoOfTab,
  boxTabs,
  hpGauge,
  moveOutcomeMessage,
  sexGlyph,
  sexLabel,
  tabChangeClearsMessage,
  tabFromStep,
} from '../../console/screens/collection/boxView';
import { sfx } from '../../console/sfx';
import { focusCursor } from '../../console/useConsoleInput';
import { rememberHubDestination } from '../../navigation/hubNavigationSession';
import {
  movePlayerPortalPokemon,
  type PlayerPortalRosterPlacement,
} from '../../player-api/playerPortalRosterClient';
import { OwnedPokemonImage } from '../../visual-assets/PokemonPreviewImage';
import {
  applyCollectionFilters,
  type CollectionFilterState,
  DEFAULT_COLLECTION_FILTERS,
} from './collectionFilters';
import { blocksLastTeamMemberBoxMove } from './collectionOrganizerRules';
import { type CollectionMode, readCollectionSession, rememberCollectionFilters } from './collectionSession';
import { createOwnedPokemonView, type OwnedPokemonView } from './ownedPokemonView';
import { useOwnedPokemonCollection } from './useOwnedPokemonCollection';
import '../../console/screens/collection/box-screen.css';

/** Memória da tela (screenMemory): o Pokémon aberto fica em 'box'; a aba, em 'box-tab'. */
const SCREEN = 'box';
const TAB_MEMORY = 'box-tab';
const ALL_TAB = 'TODOS';
const TEAM_SLOTS = [1, 2, 3, 4, 5, 6] as const;
const BOX_SLOTS = Array.from({ length: 30 }, (_, index) => index + 1);
const COUNT_ANNOUNCE_MS = 400;

type ScreenView = 'grid' | 'filters';
/** Um item já desenhado, ou seletores do próximo desenho (o primeiro que existir). */
type PendingFocus = HTMLElement | readonly string[] | null;

function normalize(value: string) {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function readSpeciesContextFilter() {
  const raw = new URLSearchParams(window.location.search).get('species');
  if (!raw) return null;
  const dex = Number.parseInt(raw, 10);
  return Number.isInteger(dex) && dex >= 1 && dex <= 386 ? dex : null;
}

function isBoxRoute(route: string | null): boolean {
  if (route === null) return false;
  const path = route.split(/[?#]/)[0];
  return path === '/pokemon' || path === '/pokemon/';
}

function consoleScreen(): HTMLElement | null {
  return document.getElementById('console-screen');
}

function padDex(dex: number) {
  return String(dex).padStart(3, '0');
}

function tabOf(pokemon: OwnedPokemonView): string {
  return pokemon.teamSlot !== null ? 'TIME' : `BOX ${pokemon.boxNo ?? 1}`;
}

function cardInput(pokemon: OwnedPokemonView) {
  return {
    nickname: pokemon.nickname,
    species: pokemon.species,
    level: pokemon.level,
    box: pokemon.box,
    teamSlot: pokemon.teamSlot,
    shiny: pokemon.shiny,
    catalogResolved: pokemon.catalogResolved,
  };
}

/** Clique que abre aqui mesmo (sem nova aba): só esse vira menu de escolha. */
function isPlainClick(event: MouseEvent) {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
}

/** Sprite de pixel do Pokémon do jogador, respeitando a forma; sem sprite (ou sem catálogo), o "?" de reserva. */
function BoxSprite({ pokemon }: { pokemon: OwnedPokemonView }) {
  const [failed, setFailed] = useState(false);
  if (pokemon.dex === null || failed) {
    return (
      <span className="box-sprite-missing" aria-hidden="true">
        ?
      </span>
    );
  }
  const onErrorCapture = (event: SyntheticEvent<HTMLElement>) => {
    const target = event.target;
    if (target instanceof HTMLImageElement && target.dataset.assetRole === 'pixel') setFailed(true);
  };
  return (
    <span className="box-sprite" onErrorCapture={onErrorCapture}>
      <OwnedPokemonImage
        dex={pokemon.dex}
        assetRole="pixel"
        shiny={pokemon.shiny}
        formSlug={pokemon.formSlug}
        speciesSlug={pokemon.speciesSlug}
        alt=""
        aria-hidden="true"
        loading="lazy"
        decoding="async"
        fallbackLabel="?"
      />
    </span>
  );
}

/**
 * Estado da tela dito pelo Rotom (DA §5 "Estados"): placa curta em Press Start, frase inteira na fala do Rotom,
 * a pokébola apagada ou o "?" (nada achado) como peça de pixel.
 */
function BoxState({ plate, line, mark }: { plate: string; line: string; mark: 'ball' | 'question' }) {
  const lines = useMemo(() => [line], [line]);
  return (
    <div className="box-state">
      <i className={`box-state-mark is-${mark}`} aria-hidden="true">
        {mark === 'question' ? '?' : null}
      </i>
      <h2 className="box-state-plate">{plate}</h2>
      <RotomDialog lines={lines} />
    </div>
  );
}

function BoxHeading() {
  return <h1 className="cs-sr">Box — Time e coleção</h1>;
}

/** Conteúdo de um slot do Time no material do protótipo (.mon): sprite, apelido, Nv e barra de HP. */
function MonBody({ pokemon }: { pokemon: OwnedPokemonView }) {
  const gauge = hpGauge(pokemon.currentHp, pokemon.maxHp);
  return (
    <>
      <span className="box-mon-art" aria-hidden="true">
        <BoxSprite pokemon={pokemon} />
      </span>
      <span className="box-mon-main" aria-hidden="true">
        <b>{pokemon.nickname}</b>
        {pokemon.nickname !== pokemon.species ? <small>{pokemon.species}</small> : null}
      </span>
      <span className="box-mon-lv" aria-hidden="true">
        Nv{pokemon.level}
      </span>
      <span className={`box-hp is-${gauge.tone}`} aria-hidden="true">
        <i style={{ '--k': gauge.ratio } as CSSProperties} />
      </span>
      <span className="box-mon-hp" aria-hidden="true">
        {pokemon.currentHp}/{pokemon.maxHp ?? '—'}
      </span>
    </>
  );
}

/** Box como tela do console (DA §5): abas TIME / BOX n / TODOS, A abre RESUMO · MOVER · CANCELAR. */
export function OwnedPokemonCollectionPage() {
  const collection = useOwnedPokemonCollection();
  const initial = useMemo(readCollectionSession, []);
  const pokemon = useMemo(
    () => (collection.status === 'authenticated' ? createOwnedPokemonView(collection.pokemon) : []),
    [collection],
  );
  const team = useMemo(
    () =>
      pokemon
        .filter((item) => item.teamSlot !== null)
        .sort((a, b) => (a.teamSlot ?? 99) - (b.teamSlot ?? 99)),
    [pokemon],
  );
  const [query, setQuery] = useState(initial.query);
  const [filters, setFilters] = useState<CollectionFilterState>(initial.filters);
  const [speciesContextDex, setSpeciesContextDex] = useState(readSpeciesContextFilter);
  // Vindo da Pokédex (?species=), a tela abre na lista TODOS daquela espécie; senão, na última aba usada.
  const [tab, setTab] = useState<string>(() =>
    speciesContextDex ? ALL_TAB : (readScreenItem(TAB_MEMORY) ?? 'TIME'),
  );
  const [view, setView] = useState<ScreenView>('grid');
  const [choose, setChoose] = useState<{ id: string; n: number } | null>(null);
  const [movingId, setMovingId] = useState('');
  const [organizerStatus, setOrganizerStatus] = useState<'idle' | 'saving' | 'error'>('idle');
  const [organizerMessage, setOrganizerMessage] = useState('');
  const [lastMove, setLastMove] = useState<{
    pokemonInstanceId: string;
    previous: PlayerPortalRosterPlacement;
    label: string;
  } | null>(null);
  const [announced, setAnnounced] = useState('');
  const depth = useConsoleDepth();
  const route = useConsoleRoute();
  // Largura da tela do console: o placeholder da busca encurta na tela estreita.
  const [screenWidth, setScreenWidth] = useState(0);
  useEffect(() => {
    const screen = consoleScreen();
    if (!screen || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setScreenWidth(screen.clientWidth));
    observer.observe(screen);
    setScreenWidth(screen.clientWidth);
    return () => observer.disconnect();
  }, []);

  const sectionRef = useRef<HTMLElement>(null);
  const searchKeyRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const filtersKeyRef = useRef<HTMLButtonElement>(null);
  const openerRef = useRef<HTMLAnchorElement | null>(null);
  const allowNavRef = useRef(false);
  const pendingFocusRef = useRef<PendingFocus>(null);
  // Rolagem e filtros de quando a sub-tela abriu: voltar sem mudar nada devolve a rolagem.
  const beforeFiltersRef = useRef<{ top: number; filters: string } | null>(null);
  const [initialScreen] = useState(() => ({ top: readScreenScroll(SCREEN), item: readScreenItem(SCREEN) }));
  const restoredRef = useRef(false);
  const recordingRef = useRef(false);
  const quietRef = useRef(false);
  quietRef.current = view !== 'grid' || movingId !== '';

  const mode: CollectionMode = tab === ALL_TAB ? 'all' : 'boxes';
  useEffect(() => {
    rememberCollectionFilters(mode, query, filters);
  }, [filters, mode, query]);

  const boxNos = useMemo(
    () => pokemon.flatMap((item) => (item.boxNo !== null && item.teamSlot === null ? [item.boxNo] : [])),
    [pokemon],
  );
  const tabs = useMemo(
    () => [...boxTabs(boxNos), ...(movingId ? [] : [ALL_TAB])],
    [boxNos, movingId],
  );
  const activeTab = tabs.includes(tab) ? tab : 'TIME';
  const activeBoxNo = boxNoOfTab(activeTab);

  const visible = useMemo(() => {
    const needle = normalize(query);
    const base = pokemon.filter((item) => {
      if (speciesContextDex && item.dex !== speciesContextDex) return false;
      if (!needle) return true;
      return normalize(item.nickname).includes(needle) || normalize(item.species).includes(needle);
    });
    return applyCollectionFilters(base, filters);
  }, [filters, pokemon, query, speciesContextDex]);

  const contextualSpecies = speciesContextDex
    ? (pokemon.find((item) => item.dex === speciesContextDex)?.species ?? `#${padDex(speciesContextDex)}`)
    : null;
  const movingPokemon = movingId ? (pokemon.find((item) => item.instanceId === movingId) ?? null) : null;
  const choosePokemon = choose ? (pokemon.find((item) => item.instanceId === choose.id) ?? null) : null;
  const teamBySlot = useMemo(() => new Map(team.map((item) => [item.teamSlot, item] as const)), [team]);
  const boxBySlot = useMemo(
    () =>
      new Map(
        pokemon
          .filter((item) => item.boxNo === activeBoxNo && item.storageSlot !== null)
          .map((item) => [item.storageSlot, item] as const),
      ),
    [activeBoxNo, pokemon],
  );

  // O cursor vai para onde a última ação pediu (um item já desenhado, ou um seletor do próximo desenho).
  useEffect(() => {
    const pending = pendingFocusRef.current;
    if (!pending) return;
    const screen = consoleScreen();
    if (!screen) return;
    const target =
      pending instanceof HTMLElement
        ? pending
        : pending
            .map((selector) => sectionRef.current?.querySelector<HTMLElement>(selector) ?? null)
            .find((found) => found !== null);
    pendingFocusRef.current = null;
    if (target?.isConnected) focusCursor(screen, target);
  });

  // A aba aberta fica à vista na faixa de abas (que rola de lado na tela estreita).
  // biome-ignore lint/correctness/useExhaustiveDependencies: a faixa é redesenhada quando as abas, a coleção ou a sub-tela mudam
  useEffect(() => {
    const tabEl = sectionRef.current?.querySelector<HTMLElement>(`[data-box-tab="${activeTab}"]`);
    const strip = tabEl?.parentElement;
    if (!tabEl || !strip) return;
    const left = tabEl.offsetLeft;
    const right = left + tabEl.offsetWidth;
    if (left < strip.scrollLeft || right > strip.scrollLeft + strip.clientWidth) {
      strip.scrollLeft = Math.max(0, left - (strip.clientWidth - tabEl.offsetWidth) / 2);
    }
  }, [activeTab, tabs.length, collection.status, view]);

  // Grava a rolagem de #console-screen (um quadro por vez), só na grade e depois da restauração.
  useEffect(() => {
    const screen = consoleScreen();
    if (!screen) return;
    let frame = 0;
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        if (recordingRef.current && !quietRef.current) rememberScreenScroll(SCREEN, screen.scrollTop);
      });
    };
    screen.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      screen.removeEventListener('scroll', onScroll);
    };
  }, []);

  // Devolve a rolagem e o cursor ao Pokémon aberto quando a tela do console é a Box e a coleção chegou.
  // Um quadro depois: a casca volta a tela ao topo no efeito da troca de rota.
  const onBoxRoute = isBoxRoute(route);
  const ready = collection.status === 'authenticated';
  useEffect(() => {
    if (!onBoxRoute || !ready || restoredRef.current) return;
    const pending = initialScreen;
    const frame = requestAnimationFrame(() => {
      restoredRef.current = true;
      const screen = consoleScreen();
      if (!screen) return;
      // Chegando da Pokédex pela primeira vez (sem Pokémon aberto), a lista começa no topo.
      screen.scrollTop = speciesContextDex && !pending.item ? 0 : pending.top;
      recordingRef.current = true;
      rememberScreenItem(SCREEN, null);
      const card = pending.item
        ? sectionRef.current?.querySelector<HTMLElement>(`[data-instance="${pending.item}"]`)
        : null;
      if (!card) {
        shrinkTo(null);
        return;
      }
      // O cursor volta ao Pokémon aberto; a peça do B encolhe até ele.
      focusCursor(screen, card);
      shrinkTo(card.getBoundingClientRect());
    });
    return () => cancelAnimationFrame(frame);
  }, [onBoxRoute, ready, initialScreen, speciesContextDex]);

  // Troca entre a lista e a sub-tela de filtros: a sub-tela abre no topo; a volta devolve a rolagem e o
  // cursor ao FILTROS.
  const previousViewRef = useRef<ScreenView>(view);
  const filtersSignature = `${filters.presence}|${filters.shiny}|${filters.sort}`;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a troca de sub-tela (view) é o gatilho
  useEffect(() => {
    if (previousViewRef.current === view) return;
    previousViewRef.current = view;
    const screen = consoleScreen();
    if (!screen) return;
    if (view === 'filters') {
      screen.scrollTop = 0;
      const first = sectionRef.current?.querySelector<HTMLElement>('[data-cursor]');
      if (first) focusCursor(screen, first);
      return;
    }
    const before = beforeFiltersRef.current;
    beforeFiltersRef.current = null;
    screen.scrollTop = before && before.filters === filtersSignature ? before.top : 0;
    const back = filtersKeyRef.current;
    if (back) focusCursor(screen, back);
  }, [view]);

  const clearSpeciesContext = () => {
    setSpeciesContextDex(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('species');
    window.history.replaceState(window.history.state, '', `${url.pathname}${url.search}${url.hash}`);
    rememberHubDestination('/pokemon');
    // O botão some com a faixa: o cursor vai para FILTROS (ou para a aba aberta).
    pendingFocusRef.current = ['.box-filters-key', `[data-box-tab="${activeTab}"]`];
  };

  const patchFilters = (patch: Partial<CollectionFilterState>) => {
    setFilters((current) => ({ ...current, ...patch }));
  };

  const chooseTab = (next: string, { focus = true, keepMessage = false } = {}) => {
    setTab(next);
    rememberScreenItem(TAB_MEMORY, next);
    // Um recado sem DESFAZER (cancelado, bloqueado) não segue para a outra aba.
    if (
      tabChangeClearsMessage({
        hasUndo: lastMove !== null,
        moving: movingId !== '',
        saving: organizerStatus === 'saving',
        keepMessage,
      })
    ) {
      setOrganizerMessage('');
    }
    const screen = consoleScreen();
    if (screen && next !== activeTab) screen.scrollTop = 0;
    if (focus) pendingFocusRef.current = [`[data-box-tab="${next}"]`];
  };

  const stepTab = (step: 1 | -1) => {
    sfx.play('cursor');
    chooseTab(tabFromStep(tabs, activeTab, step));
  };

  // A linha de abas fica com ◀ ▶ (data-cursor-adjust): a tecla vira troca de aba, não cursor.
  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    stepTab(event.key === 'ArrowRight' ? 1 : -1);
  };

  const placementForPokemon = (pokemon: OwnedPokemonView): PlayerPortalRosterPlacement =>
    pokemon.teamSlot !== null
      ? { placementKind: 'TEAM', boxNo: null, slotNo: pokemon.teamSlot }
      : {
          placementKind: 'BOX',
          boxNo: pokemon.boxNo ?? 1,
          slotNo: pokemon.storageSlot ?? 1,
        };

  // A num Pokémon: menu RESUMO · MOVER · CANCELAR (protótipo party). Clique com modificador abre a ficha em
  // outra aba, como um link comum.
  const onPokemonClick = (event: MouseEvent<HTMLAnchorElement>, item: OwnedPokemonView) => {
    if (allowNavRef.current) {
      allowNavRef.current = false;
      return;
    }
    if (!isPlainClick(event)) return;
    event.preventDefault();
    openerRef.current = event.currentTarget;
    setChoose((current) => ({ id: item.instanceId, n: (current?.n ?? 0) + 1 }));
  };

  const closeChoose = (focusOpener: boolean) => {
    setChoose(null);
    if (focusOpener && openerRef.current) pendingFocusRef.current = openerRef.current;
  };

  const openSummary = (item: OwnedPokemonView) => {
    const anchor = openerRef.current;
    setChoose(null);
    if (!anchor?.isConnected) return;
    rememberScreenItem(SCREEN, item.instanceId);
    rememberScreenItem(TAB_MEMORY, activeTab);
    const screen = consoleScreen();
    if (screen && recordingRef.current) rememberScreenScroll(SCREEN, screen.scrollTop);
    // O cartão cresce até virar a ficha (DA §7.3).
    screenTransition.request({ kind: 'grow', from: anchor.getBoundingClientRect() }, Date.now());
    allowNavRef.current = true;
    anchor.click();
    allowNavRef.current = false;
  };

  const startMove = (candidate: OwnedPokemonView) => {
    setChoose(null);
    if (organizerStatus === 'saving') return;
    setMovingId(candidate.instanceId);
    setLastMove(null);
    // A aba muda antes do recado: a troca de aba não apaga o "selecionado".
    if (activeTab === ALL_TAB) chooseTab(tabOf(candidate), { focus: false, keepMessage: true });
    setOrganizerMessage(`${candidate.nickname} selecionado. Agora toque no slot de destino.`);
    setOrganizerStatus('idle');
    pendingFocusRef.current = [`[data-instance="${candidate.instanceId}"]`];
  };

  const cancelMove = () => {
    const id = movingId;
    setMovingId('');
    setOrganizerMessage('Seleção cancelada.');
    // O Pokémon pode estar noutra aba: o cursor fica então na aba aberta.
    pendingFocusRef.current = [`[data-instance="${id}"]`, `[data-box-tab="${activeTab}"]`];
  };

  const moveSelectedPokemon = async (target: PlayerPortalRosterPlacement) => {
    const selectedOrganizerPokemon = movingPokemon;
    if (!selectedOrganizerPokemon || organizerStatus === 'saving') return;

    const targetOccupant =
      target.placementKind === 'TEAM'
        ? (teamBySlot.get(target.slotNo) ?? null)
        : (pokemon.find((item) => item.boxNo === target.boxNo && item.storageSlot === target.slotNo) ?? null);

    if (
      target.placementKind === 'BOX' &&
      blocksLastTeamMemberBoxMove({
        sourceInTeam: selectedOrganizerPokemon.teamSlot !== null,
        teamSize: team.length,
        targetOccupied: targetOccupant !== null,
      })
    ) {
      sfx.play('error');
      setOrganizerMessage('O Time precisa manter pelo menos um Pokémon ativo.');
      return;
    }

    const current = placementForPokemon(selectedOrganizerPokemon);
    if (
      current.placementKind === target.placementKind &&
      current.boxNo === target.boxNo &&
      current.slotNo === target.slotNo
    ) {
      sfx.play('error');
      setOrganizerMessage('Esse já é o local atual do Pokémon.');
      return;
    }

    sfx.play('select');
    setOrganizerStatus('saving');
    setOrganizerMessage('Salvando nova posição…');

    try {
      const result = await movePlayerPortalPokemon({
        pokemonInstanceId: selectedOrganizerPokemon.instanceId,
        target,
      });

      if (result.status === 'unauthenticated') {
        setOrganizerStatus('error');
        setOrganizerMessage('Sua sessão expirou. Abra o Hub novamente pelo acesso oficial.');
        return;
      }

      collection.replacePokemon(result.pokemon);
      setLastMove({
        pokemonInstanceId: selectedOrganizerPokemon.instanceId,
        previous: current,
        label: selectedOrganizerPokemon.nickname,
      });
      setMovingId('');
      setOrganizerStatus('idle');
      setOrganizerMessage(
        moveOutcomeMessage({
          nick: selectedOrganizerPokemon.nickname,
          occupant: targetOccupant ? targetOccupant.nickname : null,
          target: { kind: target.placementKind, boxNo: target.boxNo, slotNo: target.slotNo },
        }),
      );
      // O cursor fica no slot de destino (agora com o Pokémon movido).
      pendingFocusRef.current = [`[data-instance="${selectedOrganizerPokemon.instanceId}"]`];
    } catch {
      setOrganizerStatus('error');
      setOrganizerMessage('Não foi possível salvar a posição agora. A coleção não foi alterada.');
    }
  };

  const undoLastMove = async () => {
    if (!lastMove || organizerStatus === 'saving') return;
    setOrganizerStatus('saving');
    setOrganizerMessage(`Desfazendo a última mudança de ${lastMove.label}…`);

    try {
      const result = await movePlayerPortalPokemon({
        pokemonInstanceId: lastMove.pokemonInstanceId,
        target: lastMove.previous,
      });
      if (result.status === 'unauthenticated') {
        setOrganizerStatus('error');
        setOrganizerMessage('Sua sessão expirou. Abra o Hub novamente pelo acesso oficial.');
        return;
      }
      collection.replacePokemon(result.pokemon);
      const previousTab =
        lastMove.previous.placementKind === 'TEAM' ? 'TIME' : `BOX ${lastMove.previous.boxNo}`;
      chooseTab(previousTab, { focus: false, keepMessage: true });
      pendingFocusRef.current = [`[data-instance="${lastMove.pokemonInstanceId}"]`];
      setLastMove(null);
      setOrganizerStatus('idle');
      setOrganizerMessage('Última mudança desfeita.');
    } catch {
      setOrganizerStatus('error');
      setOrganizerMessage('Não foi possível desfazer a última mudança.');
    }
  };

  const openFilters = () => {
    beforeFiltersRef.current = { top: consoleScreen()?.scrollTop ?? 0, filters: filtersSignature };
    setView('filters');
  };

  // Campo de busca: as letras são do campo. Esc volta à tecla BUSCAR; Enter leva o cursor ao primeiro cartão.
  const onSearchKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Escape' && event.key !== 'Enter') return;
    event.preventDefault();
    const screen = consoleScreen();
    const firstCard = sectionRef.current?.querySelector<HTMLElement>('.box-cards [data-cursor]');
    const target = event.key === 'Enter' && firstCard ? firstCard : searchKeyRef.current;
    if (screen && target) focusCursor(screen, target);
    else event.currentTarget.blur();
  };

  const activeFilters = activeBoxFilterCount(filters);
  const stateScreen = collection.status !== 'authenticated';
  const hintView =
    view === 'filters'
      ? 'filters'
      : stateScreen
        ? 'state'
        : movingId
          ? 'move'
          : activeTab === ALL_TAB && visible.length === 0
            ? 'empty'
            : 'grid';
  const hints = useMemo(() => consoleHints(...boxHints({ view: hintView, depth })), [hintView, depth]);
  const lcd =
    view === 'filters'
      ? { title: 'FILTROS', text: 'Local, shiny e ordem da lista.' }
      : collection.status === 'loading'
        ? { title: 'BOX', text: 'Sincronizando sua coleção oficial.' }
        : stateScreen
          ? { title: 'BOX', text: 'A coleção oficial não está disponível nesta sessão.' }
          : movingPokemon
            ? { title: 'MOVER', text: `Escolha o destino de ${movingPokemon.nickname}.` }
            : { title: 'BOX', text: `${pokemon.length} Pokémon · Time ${team.length}/6.` };
  useConsoleChrome({
    title: view === 'filters' ? 'FILTROS' : movingPokemon ? 'MOVER PARA ONDE?' : 'BOX',
    hints,
    lcd,
    minis: ready ? { left: `${pokemon.length} POKÉ` } : {},
    ...(view === 'filters' ? { subview: 'filters' } : {}),
  });

  // O leitor de tela ouve só "N resultados", depois que a busca assenta.
  const countText =
    ready && activeTab === ALL_TAB
      ? `${visible.length} resultado${visible.length === 1 ? '' : 's'}`
      : '';
  useEffect(() => {
    if (!countText) return;
    const timer = window.setTimeout(() => setAnnounced(countText), COUNT_ANNOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [countText]);

  if (collection.status !== 'authenticated') {
    return (
      <section className="box-screen is-state" aria-label="Box">
        <BoxHeading />
        {collection.status === 'loading' ? (
          <BoxState mark="ball" plate="SINCRONIZANDO" line="Sincronizando Box…" />
        ) : (
          <BoxState
            mark="ball"
            plate={collection.status === 'unauthenticated' ? 'SEM SESSÃO' : 'SEM SINAL'}
            line={
              collection.status === 'unauthenticated'
                ? 'Box indisponível. Abra o Hub pelo acesso oficial do seu treinador.'
                : 'Box indisponível. Não foi possível consultar a coleção autoritativa agora.'
            }
          />
        )}
      </section>
    );
  }

  if (view === 'filters') {
    return (
      <section ref={sectionRef} className="box-screen" aria-label="Box">
        <BoxHeading />
        <BoxFilters
          filters={filters}
          onPatch={patchFilters}
          onClear={() => setFilters({ ...DEFAULT_COLLECTION_FILTERS })}
          onClose={() => setView('grid')}
        />
      </section>
    );
  }

  const saving = organizerStatus === 'saving';

  /** Slot do Time: link para a ficha (A abre o menu) ou, no modo mover, destino. */
  const teamSlot = (slot: number) => {
    const occupant = teamBySlot.get(slot) ?? null;
    if (movingPokemon) {
      const isSource = occupant?.instanceId === movingPokemon.instanceId;
      return (
        <li key={slot}>
          <button
            type="button"
            className={`box-mon${occupant ? '' : ' is-empty'}${isSource ? ' is-moving' : ''}${occupant?.fainted ? ' is-fainted' : ''}`}
            data-cursor=""
            data-sfx=""
            data-slot={`team-${slot}`}
            data-instance={occupant?.instanceId}
            data-lcd-title={`TIME · SLOT ${slot}`}
            data-lcd={isSource ? 'Local atual.' : occupant ? `Trocar com ${occupant.nickname}` : `Slot ${slot} vazio`}
            aria-label={isSource ? `${occupant?.nickname}, local atual` : occupant ? `Trocar com ${occupant.nickname}` : `Slot ${slot} vazio`}
            aria-disabled={saving || undefined}
            onClick={() => void moveSelectedPokemon({ placementKind: 'TEAM', boxNo: null, slotNo: slot })}
          >
            {occupant ? <MonBody pokemon={occupant} /> : <span className="box-mon-empty">VAZIO</span>}
          </button>
        </li>
      );
    }
    if (!occupant) {
      return (
        <li key={slot}>
          <button
            type="button"
            className="box-mon is-empty"
            data-cursor=""
            data-sfx=""
            data-slot={`team-${slot}`}
            data-lcd-title={`TIME · SLOT ${slot}`}
            data-lcd="Vazio. Use MOVER num Pokémon da Box."
            aria-label={`Slot ${slot} vazio`}
            aria-disabled="true"
            onClick={() => sfx.play('error')}
          >
            <span className="box-mon-empty">VAZIO</span>
          </button>
        </li>
      );
    }
    const lcd = boxCardLcd(cardInput(occupant));
    return (
      <li key={slot}>
        <a
          className={`box-mon${occupant.fainted ? ' is-fainted' : ''}`}
          href={`/pokemon/${occupant.instanceId}`}
          data-cursor=""
          data-slot={`team-${slot}`}
          data-instance={occupant.instanceId}
          data-lcd-title={lcd.title}
          data-lcd={lcd.text}
          aria-label={`Abrir ${occupant.nickname}, slot ${slot}`}
          onClick={(event) => onPokemonClick(event, occupant)}
        >
          <MonBody pokemon={occupant} />
        </a>
      </li>
    );
  };

  /** Slot de uma Box: sprite (ou "+" vazio); no modo mover, todo slot é destino (o último membro bloqueia). */
  const boxSlot = (boxNo: number, slot: number) => {
    const occupant = boxBySlot.get(slot) ?? null;
    const key = `box-${boxNo}-${slot}`;
    if (movingPokemon) {
      const isSource = occupant?.instanceId === movingPokemon.instanceId;
      const blocked = blocksLastTeamMemberBoxMove({
        sourceInTeam: movingPokemon.teamSlot !== null,
        teamSize: team.length,
        targetOccupied: occupant !== null,
      });
      const label = blocked
        ? 'O Time precisa manter pelo menos um Pokémon ativo'
        : isSource
          ? 'Local atual.'
          : occupant
            ? `Trocar com ${occupant.nickname}`
            : `Slot ${slot} vazio`;
      return (
        <button
          key={key}
          type="button"
          className={`box-slot${occupant ? '' : ' is-empty'}${occupant?.shiny ? ' is-shiny' : ''}${isSource ? ' is-moving' : ''}${blocked ? ' is-blocked' : ''}`}
          data-cursor=""
          data-sfx=""
          data-slot={key}
          data-instance={occupant?.instanceId}
          data-lcd-title={`BOX ${boxNo} · SLOT ${slot}`}
          data-lcd={label}
          title={label}
          aria-label={label}
          aria-disabled={blocked || saving || undefined}
          onClick={() => void moveSelectedPokemon({ placementKind: 'BOX', boxNo, slotNo: slot })}
        >
          {occupant ? <BoxSprite pokemon={occupant} /> : <span aria-hidden="true">+</span>}
        </button>
      );
    }
    if (!occupant) {
      return (
        <button
          key={key}
          type="button"
          className="box-slot is-empty"
          data-cursor=""
          data-sfx=""
          data-slot={key}
          data-lcd-title={`BOX ${boxNo} · SLOT ${slot}`}
          data-lcd="Slot vazio."
          aria-label={`Slot ${slot} vazio`}
          aria-disabled="true"
          onClick={() => sfx.play('error')}
        >
          <span aria-hidden="true">+</span>
        </button>
      );
    }
    const lcd = boxCardLcd(cardInput(occupant));
    return (
      <a
        key={key}
        className={`box-slot${occupant.shiny ? ' is-shiny' : ''}`}
        href={`/pokemon/${occupant.instanceId}`}
        data-cursor=""
        data-slot={key}
        data-instance={occupant.instanceId}
        data-lcd-title={lcd.title}
        data-lcd={lcd.text}
        aria-label={boxCardAria({ ...cardInput(occupant), sex: occupant.sex })}
        onClick={(event) => onPokemonClick(event, occupant)}
      >
        <BoxSprite pokemon={occupant} />
        {occupant.shiny ? (
          <span className="box-slot-shiny" aria-hidden="true">
            ✦
          </span>
        ) : null}
      </a>
    );
  };

  const feedback = organizerMessage ? (
    <div className={`box-feedback${organizerStatus === 'error' ? ' is-error' : ''}`}>
      <p role="status">{organizerMessage}</p>
      {lastMove && !saving ? (
        <button
          type="button"
          className="box-button"
          data-cursor=""
          data-lcd={`Devolve ${lastMove.label} ao lugar de antes.`}
          onClick={() => void undoLastMove()}
        >
          DESFAZER
        </button>
      ) : null}
    </div>
  ) : (
    <p className="cs-sr" role="status" />
  );

  return (
    <section ref={sectionRef} className={`box-screen${movingPokemon ? ' is-moving' : ''}`} aria-label="Box">
      <BoxHeading />
      {feedback}

      <div className="box-tabs">
        <button
          type="button"
          className="box-tab-arrow"
          tabIndex={-1}
          aria-label="Aba anterior"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => stepTab(-1)}
        >
          ◀
        </button>
        <fieldset className="box-tab-strip" aria-label="Time e Boxes">
          {tabs.map((item) => {
            const active = item === activeTab;
            return (
              <button
                key={item}
                type="button"
                className={`box-tab${active ? ' is-active' : ''}${item === ALL_TAB ? ' is-all' : ''}`}
                data-box-tab={item}
                data-cursor={active ? '' : undefined}
                data-cursor-adjust="x"
                data-sfx=""
                data-lcd-title={item}
                data-lcd="◀ ▶ trocam a aba."
                aria-pressed={active}
                tabIndex={active ? 0 : -1}
                onKeyDown={onTabKeyDown}
                onClick={() => {
                  sfx.play('cursor');
                  chooseTab(item);
                }}
              >
                {item}
              </button>
            );
          })}
        </fieldset>
        <button
          type="button"
          className="box-tab-arrow"
          tabIndex={-1}
          aria-label="Próxima aba"
          onMouseDown={(event) => event.preventDefault()}
          onClick={() => stepTab(1)}
        >
          ▶
        </button>
      </div>

      {activeTab === 'TIME' ? (
        <>
          <p className="box-status">
            <span>
              TIME <b>{team.length}/6</b>
            </span>
          </p>
          <ul className="box-party" data-cursor-cols="2" aria-busy={saving}>
            {TEAM_SLOTS.map(teamSlot)}
          </ul>
          {movingPokemon ? null : (
            <p className="box-after">
              <a className="box-link" href="/team" data-cursor="" data-lcd="A tela do seu time ativo.">
                VER TIME <span aria-hidden="true">→</span>
              </a>
            </p>
          )}
        </>
      ) : activeBoxNo !== null ? (
        <>
          <p className="box-status">
            <span>
              BOX {activeBoxNo} <b>{boxBySlot.size}/30</b>
            </span>
          </p>
          <div className="box-grid" data-cursor-cols="6" aria-busy={saving}>
            {BOX_SLOTS.map((slot) => boxSlot(activeBoxNo, slot))}
          </div>
        </>
      ) : (
        <>
          {speciesContextDex ? (
            <div className="box-context">
              <p>
                <span>VINDO DA POKÉDEX</span>
                <strong>
                  {contextualSpecies} · #{padDex(speciesContextDex)}
                </strong>
              </p>
              <button
                type="button"
                className="box-button"
                data-cursor=""
                data-lcd="Mostra a coleção inteira de novo."
                onClick={clearSpeciesContext}
              >
                VER TODA A COLEÇÃO
              </button>
            </div>
          ) : null}
          <div className="box-tools" data-cursor-cols="2">
            <button
              ref={filtersKeyRef}
              type="button"
              className={`box-button box-filters-key${activeFilters ? ' has-active' : ''}`}
              data-cursor=""
              data-lcd="Local, shiny e ordem."
              onClick={openFilters}
            >
              FILTROS{activeFilters ? ` ${activeFilters}` : ''}
            </button>
            <div className="box-search">
              <button
                ref={searchKeyRef}
                type="button"
                className="box-search-key"
                data-cursor=""
                data-lcd="Buscar por apelido ou espécie."
                onClick={() => searchRef.current?.focus()}
              >
                BUSCAR
              </button>
              <input
                ref={searchRef}
                type="search"
                className="box-search-field"
                aria-label="Buscar por apelido ou espécie"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={onSearchKeyDown}
                placeholder={screenWidth >= 440 ? 'Nome ou espécie' : 'Nome'}
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          </div>
          <p className="box-status">
            <span>
              <b>{visible.length}</b> RESULTADO{visible.length === 1 ? '' : 'S'}
            </span>
          </p>
          <p className="cs-sr" aria-live="polite">
            {announced}
          </p>
          {visible.length === 0 ? (
            <BoxState
              mark="question"
              plate="NADA ACHADO"
              line="Nenhum Pokémon encontrado. Ajuste a busca ou os filtros da coleção."
            />
          ) : (
            <div className="box-cards" data-cursor-cols="3">
              {visible.map((item) => {
                const lcd = boxCardLcd(cardInput(item));
                return (
                  <a
                    key={item.instanceId}
                    className={`box-card${item.shiny ? ' is-shiny' : ''}`}
                    href={`/pokemon/${item.instanceId}`}
                    data-cursor=""
                    data-instance={item.instanceId}
                    data-lcd-title={lcd.title}
                    data-lcd={lcd.text}
                    aria-label={boxCardAria({ ...cardInput(item), sex: item.sex })}
                    onClick={(event) => onPokemonClick(event, item)}
                  >
                    <span className="box-card-top" aria-hidden="true">
                      <span>#{item.dex === null ? '---' : padDex(item.dex)}</span>
                      {item.teamSlot !== null ? <span className="box-card-team">T{item.teamSlot}</span> : null}
                      {item.shiny ? <span className="box-card-shiny">✦</span> : null}
                    </span>
                    <span className="box-card-art" aria-hidden="true">
                      <BoxSprite pokemon={item} />
                    </span>
                    <span className="box-card-name">
                      {item.nickname}
                    </span>
                    <span className="box-card-foot" aria-hidden="true">
                      <span>Nv{item.level}</span>
                      <span title={sexLabel(item.sex)}>{sexGlyph(item.sex)}</span>
                    </span>
                  </a>
                );
              })}
            </div>
          )}
        </>
      )}

      {movingPokemon ? (
        // Alvo do B no modo mover: cancela (só o leitor de tela o vê).
        <button type="button" className="cs-sr" tabIndex={-1} data-console-back="" onClick={cancelMove}>
          Cancelar mover
        </button>
      ) : null}

      {choose && choosePokemon ? (
        <div className="box-choose-dock">
          <ChooseMenu
            key={choose.n}
            title={choosePokemon.nickname}
            options={[
              { id: 'RESUMO', label: 'RESUMO', hint: 'Abre a ficha deste Pokémon.' },
              {
                id: 'MOVER',
                label: 'MOVER',
                disabled: saving,
                hint: saving ? 'Salvando a última mudança.' : 'Escolha o destino no Time ou numa Box.',
              },
              { id: 'CANCELAR', label: 'CANCELAR', hint: 'Fecha este menu.' },
            ]}
            onPick={(id) => {
              if (id === 'RESUMO') openSummary(choosePokemon);
              else if (id === 'MOVER') startMove(choosePokemon);
              else closeChoose(true);
            }}
            onCancel={() => closeChoose(true)}
          />
        </div>
      ) : null}
    </section>
  );
}
