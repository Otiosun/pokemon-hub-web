import {
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { createActionLatch } from '../../console/actionLatch';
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
  moveOutcomeMessage,
  sexGlyph,
  sexLabel,
  tabChangeClearsMessage,
  tabFromStep,
} from '../../console/screens/collection/boxView';
import { OwnedSprite } from '../../console/screens/collection/OwnedSprite';
import { StatusStrip, StripCount, StripLink } from '../../console/screens/collection/StatusStrip';
import { UndoIcon } from '../../console/screens/collection/UndoIcon';
import { TeamEmptyBody, TeamMonBody } from '../../console/screens/team/TeamMon';
import { teamMemberLabel } from '../../console/screens/team/teamView';
import { sfx } from '../../console/sfx';
import { focusCursor } from '../../console/useConsoleInput';
import { useScreenMore } from '../../console/useScreenMore';
import { measureStickyHeads, useStickyHeads } from '../../console/useStickyHeads';
import { useWideScreen } from '../../console/useWideScreen';
import { rememberHubDestination } from '../../navigation/hubNavigationSession';
import {
  movePlayerPortalPokemon,
  type PlayerPortalRosterPlacement,
} from '../../player-api/playerPortalRosterClient';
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
/** Quanto tempo o lugar onde o Pokémon chegou fica marcado (o pouso dura 0,36s; sem movimento, a borda teal). */
const LANDED_MS = 1500;
/** A rolagem da tela é gravada só depois que ela para (P3). */
const SCROLL_SAVE_MS = 150;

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

/** Chave do lugar (o `data-slot` do slot): onde o pouso (is-landed) acontece. */
function placeKey(placement: PlayerPortalRosterPlacement): string {
  return placement.placementKind === 'TEAM'
    ? `team-${placement.slotNo}`
    : `box-${placement.boxNo ?? 1}-${placement.slotNo}`;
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

/** O que o leitor de tela ouve de um Pokémon da Box (X2). */
function cardAria(pokemon: OwnedPokemonView): string {
  return boxCardAria({
    ...cardInput(pokemon),
    sex: pokemon.sex,
    currentHp: pokemon.currentHp,
    maxHp: pokemon.maxHp,
    fainted: pokemon.fainted,
  });
}

/** Clique que abre aqui mesmo (sem nova aba): só esse vira menu de escolha. */
function isPlainClick(event: MouseEvent) {
  return event.button === 0 && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey;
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
  // Tom do recado (A9): o bloqueio do último membro e os erros são vermelhos, nunca de sucesso.
  const [organizerTone, setOrganizerTone] = useState<'ok' | 'error'>('ok');
  // Onde o Pokémon acabou de chegar (e de onde saiu o da troca): pousa em 3 degraus (M4).
  const [landed, setLanded] = useState<{ keys: readonly string[]; n: number } | null>(null);
  const [lastMove, setLastMove] = useState<{
    pokemonInstanceId: string;
    previous: PlayerPortalRosterPlacement;
    label: string;
  } | null>(null);
  const [announced, setAnnounced] = useState('');
  // O que a região do leitor de tela diz; um recado repetido é limpo e reposto, para ser lido de novo (E10).
  const [srText, setSrText] = useState('');
  const [sayAgain, setSayAgain] = useState(0);
  const depth = useConsoleDepth();
  const route = useConsoleRoute();
  // Tela larga ou estreita (só o booleano, X6): o placeholder da busca e o título do mover encurtam na estreita.
  const wide = useWideScreen();
  // Trava de mover/desfazer (C5): A + clique + Enter no mesmo tick fazem uma requisição só.
  const [latch] = useState(createActionLatch);
  useEffect(() => {
    if (!landed) return;
    const timer = window.setTimeout(() => setLanded(null), LANDED_MS);
    return () => window.clearTimeout(timer);
  }, [landed]);
  const land = (keys: readonly string[]) => setLanded((current) => ({ keys, n: (current?.n ?? 0) + 1 }));
  // Cada pouso alterna o nome da animação (is-landed-0/1): um DESFAZER logo depois pousa de novo (D6).
  const landedClass = (key: string) =>
    landed?.keys.includes(key) ? ` is-landed is-landed-${landed.n % 2}` : '';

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
  // TODOS fica na faixa durante o MOVER, desabilitada (não some: nada pula na faixa, M3).
  const tabs = useMemo(() => [...boxTabs(boxNos), ALL_TAB], [boxNos]);
  const disabledTabs = useMemo(() => (movingId ? [ALL_TAB] : []), [movingId]);
  const activeTab = tabs.includes(tab) && !disabledTabs.includes(tab) ? tab : 'TIME';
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

  // O cursor vai para onde a última ação pediu (um item já desenhado, ou um seletor do próximo desenho) — antes da
  // pintura (G8): o cursor e a rolagem chegam no mesmo quadro do desenho novo.
  useLayoutEffect(() => {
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
    if (!target?.isConnected) return;
    // a faixa com recado acabou de aparecer (ou mudar de tamanho): a folga dos presos é medida agora, antes do
    // scrollIntoView — o Pokémon escolhido ou o que pousou nunca para embaixo da faixa (F2)
    measureStickyHeads(sectionRef.current);
    focusCursor(screen, target);
  });

  // A aba aberta fica à vista na faixa de abas (que rola de lado na tela estreita): a faixa mostra k abas inteiras
  // (A1) e para sempre no começo de uma aba — a janela de k abas que deixa a aberta no meio (ou na ponta).
  // biome-ignore lint/correctness/useExhaustiveDependencies: a faixa é redesenhada quando as abas, a coleção ou a sub-tela mudam
  useEffect(() => {
    const tabEl = sectionRef.current?.querySelector<HTMLElement>(`[data-box-tab="${activeTab}"]`);
    const strip = tabEl?.parentElement;
    if (!tabEl || !strip) return;
    const all = Array.from(strip.querySelectorAll<HTMLElement>('[data-box-tab]'));
    const at = all.indexOf(tabEl);
    const styles = getComputedStyle(strip);
    const pad = Number.parseFloat(styles.paddingLeft) || 0;
    const gap = Number.parseFloat(styles.columnGap) || 0;
    const step = tabEl.offsetWidth + gap;
    const k = Math.max(1, Math.round((strip.clientWidth - 2 * pad + gap) / step));
    const start = Math.min(Math.max(0, at - Math.floor((k - 1) / 2)), Math.max(0, all.length - k));
    const first = all[start];
    if (first) strip.scrollLeft = Math.max(0, first.offsetLeft - pad);
  }, [activeTab, tabs.length, collection.status, view]);

  // Grava a rolagem de #console-screen 150ms depois que ela para (P3), só na grade e depois da restauração.
  useEffect(() => {
    const screen = consoleScreen();
    if (!screen) return;
    let timer = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (recordingRef.current && !quietRef.current) rememberScreenScroll(SCREEN, screen.scrollTop);
      }, SCROLL_SAVE_MS);
    };
    screen.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer);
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
    if (disabledTabs.includes(next)) {
      sfx.play('error');
      return;
    }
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
    chooseTab(tabFromStep(tabs, activeTab, step, disabledTabs));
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
    setOrganizerTone('ok');
    setOrganizerStatus('idle');
    pendingFocusRef.current = [`[data-instance="${candidate.instanceId}"]`];
  };

  const cancelMove = () => {
    const id = movingId;
    setMovingId('');
    setOrganizerMessage('Seleção cancelada.');
    setOrganizerTone('ok');
    // O Pokémon pode estar noutra aba: o cursor fica então na aba aberta.
    pendingFocusRef.current = [`[data-instance="${id}"]`, `[data-box-tab="${activeTab}"]`];
  };

  const moveSelectedPokemon = async (target: PlayerPortalRosterPlacement) => {
    const selectedOrganizerPokemon = movingPokemon;
    if (!selectedOrganizerPokemon) return;
    // Salvando (ou a trava fechada): o toque não fica mudo, toca o erro (D5).
    if (organizerStatus === 'saving' || latch.busy) {
      sfx.play('error');
      return;
    }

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
      setOrganizerTone('error');
      setSayAgain((n) => n + 1);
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
      setOrganizerTone('error');
      setSayAgain((n) => n + 1);
      return;
    }

    if (!latch.enter()) return;
    sfx.play('select');
    setOrganizerStatus('saving');
    setOrganizerMessage('Salvando nova posição…');
    setOrganizerTone('ok');

    try {
      const result = await movePlayerPortalPokemon({
        pokemonInstanceId: selectedOrganizerPokemon.instanceId,
        target,
      });

      if (result.status === 'unauthenticated') {
        sfx.play('error');
        setOrganizerStatus('error');
        setOrganizerMessage('Sua sessão expirou. Abra o Hub novamente pelo acesso oficial.');
        setOrganizerTone('error');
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
      // O cursor fica no slot de destino (agora com o Pokémon movido); o destino pousa (e a origem, na troca).
      pendingFocusRef.current = [`[data-instance="${selectedOrganizerPokemon.instanceId}"]`];
      land([placeKey(target), ...(targetOccupant ? [placeKey(current)] : [])]);
    } catch {
      sfx.play('error');
      setOrganizerStatus('error');
      setOrganizerMessage('Não foi possível salvar a posição agora. A coleção não foi alterada.');
      setOrganizerTone('error');
    } finally {
      latch.leave();
    }
  };

  const undoLastMove = async () => {
    if (!lastMove || organizerStatus === 'saving') return;
    if (!latch.enter()) return;
    // Onde ele está agora e quem ocupa o lugar de antes (troca de volta: os dois pousam).
    const moved = pokemon.find((item) => item.instanceId === lastMove.pokemonInstanceId) ?? null;
    const previous = lastMove.previous;
    const occupantBack =
      previous.placementKind === 'TEAM'
        ? (teamBySlot.get(previous.slotNo) ?? null)
        : (pokemon.find((item) => item.boxNo === previous.boxNo && item.storageSlot === previous.slotNo) ?? null);
    setOrganizerStatus('saving');
    setOrganizerMessage(`Desfazendo a última mudança de ${lastMove.label}…`);
    setOrganizerTone('ok');

    try {
      const result = await movePlayerPortalPokemon({
        pokemonInstanceId: lastMove.pokemonInstanceId,
        target: lastMove.previous,
      });
      if (result.status === 'unauthenticated') {
        sfx.play('error');
        setOrganizerStatus('error');
        setOrganizerMessage('Sua sessão expirou. Abra o Hub novamente pelo acesso oficial.');
        setOrganizerTone('error');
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
      setOrganizerTone('ok');
      land([placeKey(previous), ...(occupantBack && moved ? [placeKey(placementForPokemon(moved))] : [])]);
    } catch {
      sfx.play('error');
      setOrganizerStatus('error');
      setOrganizerMessage('Não foi possível desfazer a última mudança.');
      setOrganizerTone('error');
    } finally {
      latch.leave();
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
    const firstCard = sectionRef.current?.querySelector<HTMLElement>('.mon-cards [data-cursor]');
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
        : choose
          ? 'choose'
          : movingId
          ? 'move'
          : activeTab === ALL_TAB && visible.length === 0
            ? 'empty'
            : 'grid';
  const hints = useMemo(() => consoleHints(...boxHints({ view: hintView, depth })), [hintView, depth]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: sayAgain é o gatilho do recado repetido
  useEffect(() => {
    setSrText('');
    const frame = requestAnimationFrame(() => setSrText(organizerMessage || announced));
    return () => cancelAnimationFrame(frame);
  }, [organizerMessage, announced, sayAgain]);
  const moreBelow = useScreenMore(
    sectionRef,
    `${activeTab}|${view}|${collection.status}|${visible.length}|${movingId}`,
  );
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
  // abas e faixa com recado presas no topo, medidas de verdade (E4)
  useStickyHeads(sectionRef, `${activeTab}|${view}|${collection.status}|${organizerMessage ? 1 : 0}`);
  useConsoleChrome({
    // ▼ "tem mais embaixo" na barra de dicas (E1); com o menu aberto, sai
    more: moreBelow && !choose,
    // a placa longa não cabe na barra estreita (A11): lá, só PARA ONDE? (o LCD diz quem está sendo movido)
    title: view === 'filters' ? 'FILTROS' : movingPokemon ? (wide ? 'MOVER PARA ONDE?' : 'PARA ONDE?') : 'BOX',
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
  /** O cartão ou slot que abriu o menu fica marcado enquanto o menu está aberto (M6). */
  const choosingClass = (item: OwnedPokemonView) => (choose?.id === item.instanceId ? ' is-choosing' : '');

  /** Slot do Time (a mesma cápsula da tela do Time, A4): link para a ficha (A abre o menu) ou, no mover, destino. */
  const teamSlot = (slot: number) => {
    const occupant = teamBySlot.get(slot) ?? null;
    const key = `team-${slot}`;
    if (movingPokemon) {
      const isSource = occupant?.instanceId === movingPokemon.instanceId;
      const label = isSource
        ? `${occupant?.nickname}, Time slot ${slot}, local atual`
        : occupant
          ? `Trocar com ${teamMemberLabel(occupant, slot)}`
          : `Slot ${slot} do Time vazio`;
      return (
        <li key={slot}>
          <button
            type="button"
            className={`team-mon${occupant ? '' : ' is-empty'}${isSource ? ' is-moving' : ''}${occupant?.fainted ? ' is-fainted' : ''}${occupant?.shiny ? ' is-shiny' : ''}${landedClass(key)}`}
            data-cursor=""
            data-sfx=""
            data-slot={key}
            data-instance={occupant?.instanceId}
            data-lcd-title={`TIME · SLOT ${slot}`}
            data-lcd={isSource ? 'Local atual.' : occupant ? `Trocar com ${occupant.nickname}` : `Slot ${slot} vazio`}
            aria-label={label}
            aria-disabled={saving || undefined}
            onClick={() => void moveSelectedPokemon({ placementKind: 'TEAM', boxNo: null, slotNo: slot })}
          >
            {occupant ? <TeamMonBody pokemon={occupant} slot={slot} /> : <TeamEmptyBody slot={slot} target />}
          </button>
        </li>
      );
    }
    if (!occupant) {
      return (
        <li key={slot}>
          <button
            type="button"
            className={`team-mon is-empty${landedClass(key)}`}
            data-cursor=""
            data-sfx=""
            data-slot={key}
            data-lcd-title={`TIME · SLOT ${slot}`}
            data-lcd="Vazio. Use MOVER num Pokémon da Box."
            aria-label={`Slot ${slot} do Time vazio`}
            aria-disabled="true"
            onClick={() => sfx.play('error')}
          >
            <TeamEmptyBody slot={slot} />
          </button>
        </li>
      );
    }
    const lcd = boxCardLcd(cardInput(occupant));
    return (
      <li key={slot}>
        <a
          className={`team-mon${occupant.fainted ? ' is-fainted' : ''}${occupant.shiny ? ' is-shiny' : ''}${choosingClass(occupant)}${landedClass(key)}`}
          href={`/pokemon/${occupant.instanceId}`}
          data-cursor=""
          data-slot={key}
          data-instance={occupant.instanceId}
          data-lcd-title={lcd.title}
          data-lcd={lcd.text}
          aria-label={`Opções de ${teamMemberLabel(occupant, slot)}`}
          aria-haspopup="dialog"
          onClick={(event) => onPokemonClick(event, occupant)}
        >
          <TeamMonBody pokemon={occupant} slot={slot} />
        </a>
      </li>
    );
  };

  /** Slot de uma Box: sprite (vazio sem glifo); no mover, todo slot é destino (o último membro bloqueia). */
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
        ? `Slot ${slot} vazio, bloqueado: o Time precisa manter pelo menos um Pokémon ativo`
        : isSource
          ? `${occupant?.nickname}, Box ${boxNo} slot ${slot}, local atual`
          : occupant
            ? `Trocar com ${occupant.nickname}`
            : `Slot ${slot} vazio`;
      return (
        <button
          key={key}
          type="button"
          className={`box-slot${occupant ? '' : ' is-empty'}${occupant?.shiny ? ' is-shiny' : ''}${isSource ? ' is-moving' : ''}${blocked ? ' is-blocked' : ''}${landedClass(key)}`}
          data-cursor=""
          data-sfx=""
          data-slot={key}
          data-instance={occupant?.instanceId}
          data-lcd-title={`BOX ${boxNo} · SLOT ${slot}`}
          data-lcd={label}
          title={label}
          aria-label={occupant && !isSource && !blocked ? `Trocar com ${cardAria(occupant).replace(/^Opções de /, '')}` : label}
          aria-disabled={blocked || saving || undefined}
          onClick={() => void moveSelectedPokemon({ placementKind: 'BOX', boxNo, slotNo: slot })}
        >
          {occupant ? (
            <OwnedSprite pokemon={occupant} />
          ) : (
            // destino livre: o ▼ diz "aqui" (A12); bloqueado, nada
            <span className="box-slot-drop" aria-hidden="true">
              {blocked ? '' : '▼'}
            </span>
          )}
        </button>
      );
    }
    if (!occupant) {
      return (
        <button
          key={key}
          type="button"
          className={`box-slot is-empty${landedClass(key)}`}
          data-cursor=""
          data-sfx=""
          data-slot={key}
          data-lcd-title={`BOX ${boxNo} · SLOT ${slot}`}
          data-lcd="Slot vazio."
          aria-label={`Slot ${slot} vazio`}
          aria-disabled="true"
          onClick={() => sfx.play('error')}
        />
      );
    }
    const lcd = boxCardLcd(cardInput(occupant));
    return (
      <a
        key={key}
        className={`box-slot${occupant.shiny ? ' is-shiny' : ''}${occupant.fainted ? ' is-fainted' : ''}${choosingClass(occupant)}${landedClass(key)}`}
        href={`/pokemon/${occupant.instanceId}`}
        data-cursor=""
        data-slot={key}
        data-instance={occupant.instanceId}
        data-lcd-title={lcd.title}
        data-lcd={lcd.text}
        aria-label={cardAria(occupant)}
        aria-haspopup="dialog"
        onClick={(event) => onPokemonClick(event, occupant)}
      >
        <OwnedSprite pokemon={occupant} />
        {occupant.shiny ? (
          <span className="box-slot-shiny" aria-hidden="true">
            ✦
          </span>
        ) : null}
      </a>
    );
  };

  // A faixa de recado (M3, E3, F1): uma superfície desenhada de altura fixa, parada e com recado. Parada, os
  // contadores do console (o número grande sobre a plaquinha); com recado, o recado (o prolongamento por cima da
  // grade se precisar, o texto inteiro na região do leitor de tela) e o DESFAZER — ícone de 44px na tela estreita.
  // O VER TIME fica ao lado nos dois estados.
  const undo =
    organizerMessage && lastMove && !saving ? (
      <button
        type="button"
        className="box-button box-undo"
        data-cursor=""
        data-lcd={`Devolve ${lastMove.label} ao lugar de antes.`}
        aria-label="Desfazer"
        onClick={() => void undoLastMove()}
      >
        <span className="box-undo-text" aria-hidden="true">
          DESFAZER
        </span>
        <UndoIcon />
      </button>
    ) : null;
  const strip = (counters: ReactNode, side: ReactNode = null) => (
    <StatusStrip
      kind="box"
      message={organizerMessage}
      error={organizerTone === 'error'}
      counters={counters}
      aside={
        undo || side ? (
          <>
            {undo}
            {side}
          </>
        ) : null
      }
    />
  );
  const total = <StripCount label="TOTAL" value={pokemon.length} end />;

  return (
    <section ref={sectionRef} className={`box-screen${movingPokemon ? ' is-moving' : ''}`} aria-label="Box">
      <BoxHeading />
      {/* Uma só região do leitor de tela por tela (D4): o recado, ou a contagem da busca em TODOS. */}
      <p className="cs-sr" role="status">
        {srText}
      </p>

      <div className="box-tabs" data-sticky-head="">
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
            const off = disabledTabs.includes(item);
            return (
              <button
                key={item}
                type="button"
                className={`box-tab${active ? ' is-active' : ''}${item === ALL_TAB ? ' is-all' : ''}`}
                data-box-tab={item}
                data-cursor={active ? '' : undefined}
                data-cursor-adjust="x"
                data-sfx={off ? '' : undefined}
                data-lcd-title={item}
                data-lcd={off ? 'Volte da escolha do destino para ver todos.' : '◀ ▶ trocam a aba.'}
                aria-pressed={active}
                aria-disabled={off || undefined}
                tabIndex={active ? 0 : -1}
                onKeyDown={onTabKeyDown}
                onClick={() => {
                  if (off) {
                    sfx.play('error');
                    return;
                  }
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
          {strip(
            <StripCount label="TIME" value={`${team.length}/6`} />,
            // o VER TIME mora na faixa (E9) e fica ao lado do recado (F1); some só no mover
            movingPokemon ? null : (
              // com recado, na tela estreita ou baixa, vira ícone de 44px com o nome para o leitor de tela (G1)
              <StripLink className="box-link" href="/team" lcd="A tela do seu time ativo.">
                VER TIME
              </StripLink>
            ),
          )}
          <div className="team-party-host">
            <ul className="team-party" data-cursor-cols="2" aria-busy={saving}>
              {TEAM_SLOTS.map(teamSlot)}
            </ul>
          </div>
        </>
      ) : activeBoxNo !== null ? (
        <>
          {strip(
            <>
              <StripCount label={`BOX ${activeBoxNo}`} value={`${boxBySlot.size}/30`} />
              {total}
            </>,
          )}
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
                placeholder={wide ? 'Nome ou espécie' : 'Nome'}
                inputMode="search"
                enterKeyHint="search"
                autoComplete="off"
                spellCheck={false}
              />
            </div>
          </div>
          {strip(
            <>
              <StripCount label={`RESULTADO${visible.length === 1 ? '' : 'S'}`} value={visible.length} />
              {total}
            </>,
          )}
          {visible.length === 0 ? (
            <BoxState
              mark="question"
              plate="NADA ACHADO"
              line="Nenhum Pokémon encontrado. Ajuste a busca ou os filtros da coleção."
            />
          ) : (
            <div className="mon-cards" data-cursor-cols="3">
              {visible.map((item) => {
                const lcd = boxCardLcd(cardInput(item));
                return (
                  <a
                    key={item.instanceId}
                    className={`mon-card${item.shiny ? ' is-shiny' : ''}${choosingClass(item)}`}
                    href={`/pokemon/${item.instanceId}`}
                    data-cursor=""
                    data-instance={item.instanceId}
                    data-lcd-title={lcd.title}
                    data-lcd={lcd.text}
                    aria-label={cardAria(item)}
                    aria-haspopup="dialog"
                    onClick={(event) => onPokemonClick(event, item)}
                  >
                    <span className="mon-card-top" aria-hidden="true">
                      <span>#{item.dex === null ? '---' : padDex(item.dex)}</span>
                      {item.teamSlot !== null ? <span className="mon-card-team">T{item.teamSlot}</span> : null}
                      {item.shiny ? <span className="mon-card-shiny">✦</span> : null}
                    </span>
                    <span className="mon-card-art" aria-hidden="true">
                      <OwnedSprite pokemon={item} />
                    </span>
                    <span className="mon-card-name">
                      {item.nickname}
                    </span>
                    <span className="mon-card-foot" aria-hidden="true">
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
