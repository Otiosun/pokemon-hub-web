import {
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { ChooseMenu } from '../../console/ChooseMenu';
import { ConfirmBox } from '../../console/ConfirmBox';
import { useConsoleChrome, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { screenTransition } from '../../console/consoleTransition';
import { PlateText } from '../../console/PlateText';
import { RotomDialog } from '../../console/RotomDialog';
import { opensHere, readScreenItem, rememberScreenItem } from '../../console/screenMemory';
import { boxCardLcd, hpGauge } from '../../console/screens/collection/boxView';
import {
  boxReturnMemory,
  detailTabs,
  forgetMoveQuestion,
  hasOwnSprite,
  isOwnedRecordRoute,
  moveChoiceOptions,
  neighbourInstance,
  ownedDetailHints,
  recordAnnouncement,
  replaceSlotOfOption,
  returnContext,
  shrinksOnReturn,
  skipMoveQuestion,
  topEdgeSliver,
  writesBoxMemory,
} from '../../console/screens/collection/ownedDetailView';
import { natureLabel } from '../../console/screens/collection/natureNames';
import { SpeciesStage, type StageMode, type StageSpriteProps } from '../../console/screens/pokedex/SpeciesStage';
import { sfx } from '../../console/sfx';
import { cursorItems, focusCursor, stepCursor } from '../../console/useConsoleInput';
import { HubMenuTrigger } from '../../components/HubNavigation';
import { OwnedPokemonImage } from '../../visual-assets/PokemonPreviewImage';
import {
  getPokemon3dCapability,
  type Pokemon3dCapabilityStatus,
} from '../../visual-assets/pokemon3dCapability';
import { TypeBadge } from '../../visual-assets/TypeBadge';
import { typeAccent } from '../pokemon-detail/fieldDexSpecies';
import {
  readOwnedPokemonVisualPreference,
  rememberOwnedPokemonVisualPreference,
} from '../pokemon-detail/pokemonVisualPreference';
import { applyCollectionFilters } from './collectionFilters';
import { readCollectionSession } from './collectionSession';
import {
  createOwnedPokemonView,
  findOwnedPokemonView,
  type OwnedPokemonSex,
  type OwnedPokemonView,
} from './ownedPokemonView';
import { useOwnedPokemonCollection } from './useOwnedPokemonCollection';
import { usePlayerPortalMoveChoices } from './usePlayerPortalMoveChoices';
import '../../console/screens/pokedex/pokedex-species.css';
import '../../console/screens/collection/owned-detail.css';

type OwnedVisualMode = '2d' | '3d';
type OwnedDetailTab = 'summary' | 'moves' | 'data';

/**
 * A aba aberta atravessa ◀ ▶ (a ficha é remontada a cada Pokémon): guardada só quando o palco aceita a virada
 * (C3), lida uma vez. A marca da virada faz a ficha nova anunciar o Pokémon ao leitor de tela (C6).
 */
const TAB_MEMORY = 'owned-detail-tab';
const TURN_MEMORY = 'owned-detail-turn';
/** Memória da Box (Task 2): o Pokémon que o cursor reencontra e a aba onde ele mora. */
const BOX_MEMORY = 'box';
const BOX_TAB_MEMORY = 'box-tab';
/** Memória do Time (Task 4): o membro que o cursor reencontra ao voltar. */
const TEAM_MEMORY = 'team';

const TAB_IDS: readonly OwnedDetailTab[] = ['summary', 'moves', 'data'];
const TAB_LCD: Record<OwnedDetailTab, string> = {
  summary: 'Tipo, natureza, habilidade e estado.',
  moves: 'Os quatro golpes e o aprendizado pendente.',
  data: 'Valores individuais, experiência e local.',
};

const MOVE_CATEGORY_LABELS = {
  PHYSICAL: 'FÍSICO',
  SPECIAL: 'ESPECIAL',
  STATUS: 'STATUS',
} as const;

const IV_ROWS = [
  ['PS', 'hp'],
  ['ATAQUE', 'attack'],
  ['DEFESA', 'defense'],
  ['AT. ESP.', 'spAttack'],
  ['DEF. ESP.', 'spDefense'],
  ['VELOC.', 'speed'],
] as const;
const IV_MAX = 31;
const TAB_KEYS: Record<string, 'up' | 'down' | 'left' | 'right'> = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
};

function sexLabel(sex: OwnedPokemonSex) {
  if (sex === 'M') return 'Macho';
  if (sex === 'F') return 'Fêmea';
  return 'Sem registro';
}

function sexGlyph(sex: OwnedPokemonSex) {
  if (sex === 'M') return '♂';
  if (sex === 'F') return '♀';
  return '—';
}

function conditionLabel(condition: string) {
  const labels: Record<string, string> = {
    BURN: 'QUEIMADO',
    POISON: 'ENVENENADO',
    BAD_POISON: 'TOXIC',
    PARALYSIS: 'PARALISADO',
    SLEEP: 'DORMINDO',
    FREEZE: 'CONGELADO',
  };
  return labels[condition] ?? condition.replaceAll('_', ' ');
}

function ownedStatusLabel(record: { fainted: boolean; conditions: readonly string[] }) {
  if (record.fainted) return 'CAÍDO';
  if (record.conditions.length > 0) return record.conditions.map(conditionLabel).join(' · ');
  return 'OK';
}

function ivLabel(value: number | null) {
  return value === null ? '—' : String(value);
}

function formLabel(formSlug: string | null, speciesSlug: string | null) {
  if (formSlug === null || speciesSlug === null) return 'Não confirmada';
  if (formSlug === speciesSlug) return 'Padrão';
  return formSlug
    .split('-')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function resolveOwnedReturnHref(returnHref: string) {
  const params = new URLSearchParams(window.location.search);
  return params.get('origin') === 'journey-lead' ? '/jornada?pokemonContext=lead' : returnHref;
}

function readInitialTab(): OwnedDetailTab {
  if (new URLSearchParams(window.location.search).get('focus') === 'moves') return 'moves';
  const remembered = readScreenItem(TAB_MEMORY);
  return TAB_IDS.find((tab) => tab === remembered) ?? 'summary';
}

/** As frases de antes para o registro indisponível (carregando, sem sessão, Pokémon que não é seu). */
function stateMessage(status: string): string {
  if (status === 'loading') return 'Sincronizando registro oficial…';
  if (status !== 'authenticated') return 'Sessão do treinador indisponível.';
  return 'Pokémon não encontrado na sua coleção.';
}

function consoleScreen(): HTMLElement | null {
  return document.getElementById('console-screen');
}

/** A máscara das bordas do rolável da ficha (F9): 12px, ou a linha inteira que a borda cortaria. */
const EDGE_MASK_PX = 12;
/** Uma "linha" mais alta que isso (um cartão de golpe) não vira máscara: fica a de 12px. */
const EDGE_FOLD_MAX_PX = 48;
/** Títulos de seção: o último à vista sobre a dobra, sem nada dele embaixo, entra na máscara (sem seção órfã, G6). */
const EDGE_TITLES = '.pds-section-title, .odt-learn-title';
const EDGE_LINES =
  '.odt-place, .pds-name, .pds-meta, .pds-types, .odt-hp-row, .odt-tabs, .odt-tab-count, .pds-row, .odt-stat, .pds-section-title, .odt-learn-title, .odt-move-name, .odt-move-tags, .odt-move-nums, .odt-note, .odt-learn-copy, .odt-new-move, .odt-move, .pds-owned-link';

/**
 * As "linhas" de um elemento para a máscara das bordas: ele inteiro se for baixo; senão, as linhas do texto dele
 * (um cartão alto ou um parágrafo de várias linhas nunca vira uma máscara gigante).
 */
function edgeLineBoxes(line: HTMLElement, view: DOMRect, dialogOpen: boolean): DOMRect[] {
  const box = line.getBoundingClientRect();
  if (box.height <= EDGE_FOLD_MAX_PX) return [box];
  // a ponta de um cartão alto que sobra na borda (o pé do cartão do golpe novo sob a barra) some inteira; com o
  // diálogo aberto, também o pé de um cartão sem cabeça até duas linhas (A3, topEdgeSliver)
  const topSliver = topEdgeSliver(box, view.top, dialogOpen);
  const bottomSliver = box.bottom > view.bottom && box.top < view.bottom && view.bottom - box.top <= EDGE_FOLD_MAX_PX;
  if (topSliver || bottomSliver) return [box];
  if (typeof document.createRange !== 'function') return [];
  const range = document.createRange();
  range.selectNodeContents(line);
  return Array.from(range.getClientRects()).filter((rect) => rect.height > 0 && rect.height <= EDGE_FOLD_MAX_PX);
}

/** Maiúscula com acento agudo/circunflexo: o Press Start a desenha como minúscula (E7). */
const ACCENTED = /[ÁÉÍÓÚÂÊÔ]/;

/**
 * Lista de dados da ficha (o mesmo material das linhas da Pokédex). A fonte é do grupo (F5): se algum rótulo tem
 * acento, a lista inteira vai em DotGothic 15px — nunca NÍVEL em DotGothic ao lado de XP em Press Start.
 */
function Rows({ rows }: { rows: readonly (readonly [label: string, value: ReactNode])[] }) {
  const accented = rows.some(([label]) => ACCENTED.test(label));
  return (
    <dl className={`pds-rows${accented ? ' is-accented' : ''}`}>
      {rows.map(([label, value]) => (
        <div className="pds-row" key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Registro indisponível dito pelo Rotom (DA §5 "Estados"): placa curta em Press Start e a frase de antes na fala.
 * B (o link escondido) volta ao contexto.
 */
function RecordUnavailable({
  returnHref,
  plate,
  message,
}: {
  returnHref: string;
  plate: string;
  message: string;
}) {
  const lines = useMemo(() => [message], [message]);
  return (
    <section className="odt-screen is-state" aria-label="Registro do Pokémon">
      <h1 className="pds-sr">REGISTRO INDISPONÍVEL</h1>
      <a className="pds-up" href={returnHref} data-nav-mode="up" data-console-back="">
        VOLTAR AO CONTEXTO
      </a>
      <div className="odt-state">
        <i className="odt-state-mark" aria-hidden="true" />
        <h2 className="odt-state-plate">{plate}</h2>
        <RotomDialog lines={lines} />
      </div>
    </section>
  );
}

/** Ficha do Pokémon do jogador como tela do console (DA §5 "Fichas"; protótipo SCREENS.mon). */
export function OwnedPokemonDetailPage({
  instanceId,
  returnHref = '/pokemon',
}: {
  instanceId: string;
  returnHref?: string;
}) {
  const [visualMode, setVisualMode] = useState<OwnedVisualMode>(() =>
    readOwnedPokemonVisualPreference('2d'),
  );
  const [viewerReady, setViewerReady] = useState(false);
  const [modelCapability, setModelCapability] =
    useState<Pokemon3dCapabilityStatus>('checking');
  const [modelRetryNonce, setModelRetryNonce] = useState(0);
  const [activeTab, setActiveTab] = useState<OwnedDetailTab>(readInitialTab);
  // Chegou aqui por ◀ ▶ (a ficha é remontada): o palco anuncia o Pokémon novo ao leitor de tela (C6).
  const [arrivedByTurn] = useState(() => readScreenItem(TURN_MEMORY) === '1');
  // ▼ no pé enquanto houver o que rolar (A2, como a Pokédex).
  const [moreBelow, setMoreBelow] = useState(false);
  const [focusMoves] = useState(
    () => new URLSearchParams(window.location.search).get('focus') === 'moves',
  );
  const [artworkReadyKey, setArtworkReadyKey] = useState<string | null>(null);
  const [pendingMoveDecision, setPendingMoveDecision] = useState<{
    choiceId: string;
    replaceSlotNo: number | null;
    expectedPokemonRevision: string;
  } | null>(null);
  // Menu de escolha do golpe novo aberto para esta decisão; `n` remonta o menu (uma resposta por menu).
  const [choosing, setChoosing] = useState<{ choiceId: string; n: number } | null>(null);
  // Remonta a caixa de confirmação: depois de um erro, a mesma decisão pode ser enviada de novo.
  const [confirmKey, setConfirmKey] = useState(0);
  // Trava contra envio duplo (A + clique + Enter chegam juntos; o hook também recusa com 'busy').
  const submittingRef = useRef(false);
  const stageRef = useRef<HTMLButtonElement>(null);
  const screenRef = useRef<HTMLElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef(new Map<OwnedDetailTab, HTMLButtonElement>());
  const bannerRefs = useRef(new Map<string, HTMLButtonElement>());
  const route = useConsoleRoute();
  const collection = useOwnedPokemonCollection();
  const moveChoices = usePlayerPortalMoveChoices();
  const pokemon = useMemo(
    () =>
      collection.status === 'authenticated'
        ? createOwnedPokemonView(collection.pokemon)
        : [],
    [collection],
  );
  const record = findOwnedPokemonView(pokemon, instanceId);
  // Busca e filtros da Box: lidos uma vez por ficha (X6), não a cada desenho.
  const session = useMemo(readCollectionSession, []);
  const resolvedReturnHref = resolveOwnedReturnHref(returnHref);
  const context = returnContext(resolvedReturnHref);
  const capabilitySpeciesSlug =
    record?.catalogResolved ? record.speciesSlug : null;
  const capabilityFormSlug = record?.catalogResolved ? record.formSlug : null;
  const capabilityDex = record?.dex ?? null;
  const capabilityVariant = record?.shiny ? 'shiny' : 'regular';

  const chooseVisualMode = (mode: OwnedVisualMode) => {
    if (mode === '3d') {
      setViewerReady(false);
      if (modelCapability === 'failed') {
        setModelRetryNonce((current) => current + 1);
      }
    }
    setVisualMode(mode);
    rememberOwnedPokemonVisualPreference(mode);
  };

  useEffect(() => {
    let cancelled = false;

    if (capabilityDex === null || !capabilitySpeciesSlug) {
      setModelCapability('unsupported');
      return () => {
        cancelled = true;
      };
    }

    setModelCapability('checking');
    void getPokemon3dCapability({
      dex: capabilityDex,
      species: capabilitySpeciesSlug,
      form: capabilityFormSlug,
      variant: capabilityVariant,
      refresh: modelRetryNonce > 0,
    }).then((capability) => {
      if (!cancelled) setModelCapability(capability.status);
    });

    return () => {
      cancelled = true;
    };
  }, [
    capabilityDex,
    capabilitySpeciesSlug,
    capabilityFormSlug,
    capabilityVariant,
    modelRetryNonce,
  ]);

  useEffect(() => {
    if (modelCapability !== 'unsupported' || visualMode !== '3d') return;
    // Fall back only for this record. Keep the user's persisted 3D preference so
    // the next owned Pokémon can still use a verified model when one exists.
    setViewerReady(false);
    setVisualMode('2d');
  }, [modelCapability, visualMode]);

  // A aba guardada pela seta vale uma vez (a próxima ficha aberta pela Box começa no RESUMO).
  useEffect(() => {
    rememberScreenItem(TAB_MEMORY, null);
    rememberScreenItem(TURN_MEMORY, null);
  }, []);

  // B volta à Box com o cursor no Pokémon que está na tela, também depois de ◀ ▶ (como a Pokédex).
  const recordInstanceId = record?.instanceId ?? null;
  const recordTeamSlot = record?.teamSlot ?? null;
  const recordBoxNo = record?.boxNo ?? null;
  // O primeiro Pokémon desta montagem (guardado, não um "primeira vez": o StrictMode roda o efeito duas vezes): a Box
  // já gravou a memória dela no clique que abriu a ficha (A18). Depois de outro Pokémon, nada mais é montagem.
  const firstRecordRef = useRef<string | null>(null);
  const turnedRef = useRef(false);
  useEffect(() => {
    if (recordInstanceId === null) return;
    firstRecordRef.current ??= recordInstanceId;
    if (recordInstanceId !== firstRecordRef.current) turnedRef.current = true;
    const mounting = !turnedRef.current;
    // No Time, o cursor volta ao membro que está na tela (◀ ▶ seguem a ordem do Time).
    if (context === 'team') {
      rememberScreenItem(TEAM_MEMORY, recordInstanceId);
      return;
    }
    if (!writesBoxMemory({ context, mounting, arrivedByTurn })) return;
    const memory = boxReturnMemory(readScreenItem(BOX_TAB_MEMORY), {
      instanceId: recordInstanceId,
      teamSlot: recordTeamSlot,
      boxNo: recordBoxNo,
    });
    rememberScreenItem(BOX_MEMORY, memory.item);
    rememberScreenItem(BOX_TAB_MEMORY, memory.tab);
  }, [context, recordInstanceId, recordTeamSlot, recordBoxNo, arrivedByTurn]);

  const pendingMoveChoices =
    moveChoices.state.status === 'authenticated'
      ? moveChoices.state.choices.filter((choice) => choice.pokemonInstanceId === instanceId)
      : [];
  const moveLearningBlocked =
    moveChoices.state.status === 'authenticated' && moveChoices.state.blockedByBattle;
  const firstChoiceId = pendingMoveChoices[0]?.choiceId ?? null;

  // O cursor começa no palco; vindo do aviso de golpe (?focus=moves), na faixa do golpe novo (ou na aba GOLPES
  // enquanto as decisões chegam). Um quadro depois: a casca volta a tela ao topo no efeito da troca de rota.
  const onRecordRoute = isOwnedRecordRoute(route);
  const ready = collection.status === 'authenticated' && record !== null;
  const focusedBannerRef = useRef(false);
  useEffect(() => {
    if (!onRecordRoute || !ready) return;
    const frame = requestAnimationFrame(() => {
      const screen = consoleScreen();
      const target = focusMoves ? tabRefs.current.get('moves') : stageRef.current;
      if (screen && target) focusCursor(screen, target, { scroll: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [onRecordRoute, ready, focusMoves]);
  useEffect(() => {
    if (!focusMoves || !onRecordRoute || !ready || !firstChoiceId || focusedBannerRef.current) return;
    const frame = requestAnimationFrame(() => {
      const screen = consoleScreen();
      const banner = bannerRefs.current.get(firstChoiceId);
      if (!screen || !banner) return;
      focusedBannerRef.current = true;
      focusCursor(screen, banner);
    });
    return () => cancelAnimationFrame(frame);
  }, [focusMoves, onRecordRoute, ready, firstChoiceId]);

  const wants3d = visualMode === '3d';
  const stageView =
    record?.dex === null || !wants3d ? '2d' : modelCapability === 'ready' && viewerReady ? '3d-ready' : '3d-busy';
  // Um diálogo está de fato na tela? (as mesmas condições do desenho do menu e do SIM/NÃO, K4)
  const dialogChoice = pendingMoveChoices.find(
    (choice) => choice.choiceId === (choosing?.choiceId ?? pendingMoveDecision?.choiceId),
  );
  const dialogLocked =
    !dialogChoice || moveLearningBlocked || moveChoices.savingChoiceId !== null || !dialogChoice.revision;
  const dialogSaving = dialogChoice !== undefined && moveChoices.savingChoiceId === dialogChoice.choiceId;
  const menuOpen = choosing !== null && !dialogLocked;
  const confirmOpen =
    pendingMoveDecision !== null &&
    dialogChoice !== undefined &&
    pendingMoveDecision.expectedPokemonRevision === dialogChoice.revision &&
    !moveLearningBlocked &&
    (dialogSaving || !dialogLocked);
  const dialogOpen = menuOpen || confirmOpen;
  // Computador (a coluna de dados rola): com o diálogo aberto, o aprendizado pendente sobe ao topo da coluna
  // (nada fatiado acima dele; a folga embaixo vem do CSS) e o menu abre ao lado do cartão; a rolagem de antes,
  // guardada antes do empurrão, volta quando o último diálogo fecha (E6). Antes da pintura: sem quadro no meio.
  const pushedFromRef = useRef<number | null>(null);
  useLayoutEffect(() => {
    const info = infoRef.current;
    if (!info) return;
    if (dialogOpen) {
      const learn = info.querySelector<HTMLElement>('.odt-learn');
      if (pushedFromRef.current !== null || !learn || info.scrollHeight <= info.clientHeight + 1) return;
      pushedFromRef.current = info.scrollTop;
      info.scrollTop += learn.getBoundingClientRect().top - info.getBoundingClientRect().top - 6;
      return;
    }
    if (pushedFromRef.current === null) return;
    info.scrollTop = pushedFromRef.current;
    pushedFromRef.current = null;
  }, [dialogOpen]);
  const hintView = !record ? 'state' : dialogOpen ? 'choose' : stageView;

  // ▼ piscando no pé enquanto houver o que rolar (A2, R5 da Pokédex): o rolável é a coluna (larga) ou a ficha.
  const recordReady = record !== null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: a aba e o registro mudam a altura dos dados
  useEffect(() => {
    const info = infoRef.current;
    const screen = screenRef.current;
    if (!info || !screen) return;
    let frame = 0;
    const check = () => {
      const el = info.scrollHeight > info.clientHeight + 1 ? info : screen;
      const below = el.scrollTop + el.clientHeight < el.scrollHeight - 8;
      setMoreBelow(below);
      // a máscara chapada nas bordas do rolável só quando ele rola daquele lado (F9, owned-detail.css): 12px, ou a
      // parte que apareceria da linha cortada pela borda (como a dobra da Pokédex) — nenhuma fatia de texto fica
      for (const node of [info, screen]) {
        node.toggleAttribute('data-edge-top', node === el && el.scrollTop > 2);
        node.toggleAttribute('data-edge-bottom', node === el && below);
      }
      const view = el.getBoundingClientRect();
      let foldTop = EDGE_MASK_PX;
      let foldBottom = EDGE_MASK_PX;
      for (const line of Array.from(el.querySelectorAll<HTMLElement>(EDGE_LINES))) {
        // um parágrafo de várias linhas conta linha por linha (os retângulos do texto), nunca o bloco inteiro
        for (const box of edgeLineBoxes(line, view, dialogOpen)) {
          if (box.top < view.top + EDGE_MASK_PX && box.bottom > view.top + EDGE_MASK_PX) {
            foldTop = Math.max(foldTop, Math.ceil(box.bottom - view.top));
          }
          if (box.top < view.bottom - EDGE_MASK_PX && box.bottom > view.bottom - EDGE_MASK_PX) {
            foldBottom = Math.max(foldBottom, Math.ceil(view.bottom - box.top));
          }
        }
      }
      // seção órfã: um título inteiro à vista logo acima da dobra, sem nenhuma linha dele à vista embaixo, vai junto
      const foldLine = view.bottom - foldBottom;
      for (const title of Array.from(el.querySelectorAll<HTMLElement>(EDGE_TITLES))) {
        const box = title.getBoundingClientRect();
        if (box.top < view.top || box.bottom > foldLine) continue;
        const after = Array.from(el.querySelectorAll<HTMLElement>(EDGE_LINES)).some((line) => {
          if (title.contains(line) || line.contains(title)) return false;
          const lineBox = line.getBoundingClientRect();
          return lineBox.top >= box.bottom - 1 && lineBox.bottom <= foldLine && lineBox.height > 0;
        });
        if (!after && foldLine - box.bottom < EDGE_FOLD_MAX_PX) foldBottom = Math.ceil(view.bottom - box.top);
      }
      const top = `${foldTop}px`;
      const bottom = `${foldBottom}px`;
      if (el.style.getPropertyValue('--odt-fold-top') !== top) el.style.setProperty('--odt-fold-top', top);
      if (el.style.getPropertyValue('--odt-fold-bottom') !== bottom) el.style.setProperty('--odt-fold-bottom', bottom);
    };
    const schedule = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(check);
    };
    check();
    info.addEventListener('scroll', schedule, { passive: true });
    screen.addEventListener('scroll', schedule, { passive: true });
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    observer?.observe(info);
    observer?.observe(screen);
    for (const child of Array.from(info.children)) observer?.observe(child);
    return () => {
      cancelAnimationFrame(frame);
      info.removeEventListener('scroll', schedule);
      screen.removeEventListener('scroll', schedule);
      observer?.disconnect();
    };
  }, [recordReady, activeTab, choosing, pendingMoveDecision, dialogOpen]);
  // A lista do contexto (Box filtrada, Time, Jornada) e os vizinhos de ◀ ▶: medidos antes das dicas, que só
  // prometem a seta que anda (r3).
  const contextualPokemon = (() => {
    if (!record) return [];
    if (context === 'journey') return [record];

    if (context === 'team') {
      return pokemon
        .filter((item) => item.teamSlot !== null)
        .sort((left, right) => (left.teamSlot ?? 99) - (right.teamSlot ?? 99));
    }

    const contextUrl = new URL(resolvedReturnHref, window.location.origin);
    const speciesRaw = contextUrl.searchParams.get('species');
    const speciesDex = speciesRaw ? Number.parseInt(speciesRaw, 10) : null;
    const needle = session.query
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

    const base = pokemon.filter((item) => {
      if (speciesDex && item.dex !== speciesDex) return false;
      if (!needle) return true;
      const nickname = item.nickname
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      const species = item.species
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      return nickname.includes(needle) || species.includes(needle);
    });

    return applyCollectionFilters(base, session.filters);
  })();

  const contextIds = contextualPokemon.map((item) => item.instanceId);
  const byId = (id: string | null): OwnedPokemonView | null =>
    id === null ? null : (contextualPokemon.find((item) => item.instanceId === id) ?? null);
  const previous = byId(neighbourInstance(contextIds, instanceId, -1));
  const next = byId(neighbourInstance(contextIds, instanceId, 1));
  const hasPrevious = previous !== null;
  const hasNext = next !== null;
  const hints = useMemo(
    () =>
      consoleHints(
        ...ownedDetailHints({ view: hintView, neighbours: { prev: hasPrevious, next: hasNext } }),
      ),
    [hintView, hasPrevious, hasNext],
  );
  const tabLabels = detailTabs();
  const tabIndex = TAB_IDS.indexOf(activeTab);
  useConsoleChrome({
    title: record ? (tabLabels[tabIndex] ?? 'RESUMO') : 'REGISTRO',
    // ▼ "tem mais embaixo" na barra de dicas (E1); com um diálogo aberto, sai
    more: Boolean(record) && moreBelow && !dialogOpen,
    green: 'FICHA',
    hints,
    lcd: record
      ? boxCardLcd({
          nickname: record.nickname,
          species: record.species,
          level: record.level,
          box: record.box,
          teamSlot: record.teamSlot,
          shiny: record.shiny,
          catalogResolved: record.catalogResolved,
        })
      : { title: 'REGISTRO INDISPONÍVEL', text: stateMessage(collection.status) },
    minis: record
      ? {
          left: record.dex === null ? 'Nº ---' : `Nº ${String(record.dex).padStart(3, '0')}`,
          right: `Nv${record.level}`,
        }
      : {},
  });

  if (collection.status !== 'authenticated' || !record) {
    return (
      <RecordUnavailable
        returnHref={resolvedReturnHref}
        plate={
          collection.status === 'loading'
            ? 'SINCRONIZANDO'
            : collection.status === 'authenticated'
              ? 'NADA ACHADO'
              : 'SEM SESSÃO'
        }
        message={stateMessage(collection.status)}
      />
    );
  }

  const dex = record.dex === null ? null : String(record.dex).padStart(3, '0');
  const returnLabel = context === 'team' ? 'TIME' : context === 'journey' ? 'JORNADA' : 'BOX';

  const locationLabel = record.teamSlot ? `TIME · ESPAÇO ${record.teamSlot}` : record.box;
  const speciesSlug = capabilitySpeciesSlug;
  const identityLine = record.catalogResolved
    ? `${record.nickname === record.species ? '' : `${record.species} · `}#${dex} · NV. ${record.level} · ${sexLabel(record.sex)}`
    : `CATÁLOGO INDISPONÍVEL · NV. ${record.level} · ${sexLabel(record.sex)}`;
  const known = record.dex !== null;
  const variant = record.shiny ? 'shiny' : 'regular';
  const stageMode: StageMode = wants3d ? 'model' : 'artwork';
  const modelCanRender = known && wants3d && Boolean(speciesSlug) && modelCapability === 'ready';
  const gauge = hpGauge(record.currentHp, record.maxHp);

  const resolvePendingMove = async (choiceId: string, replaceSlotNo: number | null, expectedPokemonRevision: string) => {
    const result = await moveChoices.resolve({ choiceId, replaceSlotNo, expectedPokemonRevision });
    if (result.status === 'authenticated' || result.status === 'stale') {
      setPendingMoveDecision(null);
      await collection.refresh();
    }
    return result;
  };

  const focusLater = (target: () => HTMLElement | null | undefined) => {
    requestAnimationFrame(() => {
      const screen = consoleScreen();
      const el = target();
      if (screen && el) focusCursor(screen, el);
    });
  };
  const focusBanner = (choiceId: string) =>
    focusLater(() => bannerRefs.current.get(choiceId) ?? tabRefs.current.get('moves'));

  const chooseTab = (tab: OwnedDetailTab) => {
    // Celular (a ficha inteira rola): a fileira de abas sobe ao topo e o painel aparece logo embaixo (D2).
    const info = infoRef.current;
    const tabEl = tabRefs.current.get(tab);
    if (info && tabEl && info.scrollHeight <= info.clientHeight + 1) {
      requestAnimationFrame(() => tabEl.scrollIntoView({ block: 'start' }));
    }
    setActiveTab(tab);
    setChoosing(null);
    setPendingMoveDecision(null);
  };

  // As abas são um tablist (o console deixa as setas com ele): as setas andam o cursor como em qualquer grade —
  // ◀ ▶ entre as abas, ▲ ▼ para fora delas.
  const onTabsKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const direction = TAB_KEYS[event.key];
    if (!direction) return;
    event.preventDefault();
    const screen = consoleScreen();
    const current = event.target instanceof HTMLElement ? event.target : null;
    if (!screen || !current) return;
    const next = stepCursor(screen, cursorItems(screen), current, direction);
    if (next === current) return;
    sfx.play('cursor');
    focusCursor(screen, next);
  };

  // ◀ ▶ (seta ou teclado, que clica a seta): a aba aberta vai junto para o próximo Pokémon — só quando o palco
  // aceitou a virada (C3): o clique cedo demais o palco recusa; com modificador, o navegador abre outra aba.
  const rememberTabOnTurn = () => {
    rememberScreenItem(TAB_MEMORY, activeTab);
    rememberScreenItem(TURN_MEMORY, '1');
  };

  // Forma alternativa (ex.: Mega) não tem sprite de pixel no catálogo: o palco mostra o marcador da forma, em vez
  // de ficar vazio esperando uma imagem que não vem (C1).
  const ownSprite = hasOwnSprite(record.formSlug, record.speciesSlug);
  const formName = formLabel(record.formSlug, record.speciesSlug);
  const renderSprite = (props: StageSpriteProps) => {
    const { variant: spriteVariant, ...rest } = props;
    if (!ownSprite) {
      return (
        <span
          className="pds-sprite is-ready odt-form-mark"
          role="img"
          aria-label={`${record.nickname}: forma ${formName}, sem sprite de pixel`}
          data-sprite-key={(rest as Record<string, unknown>)['data-sprite-key'] as string | undefined}
        >
          <b aria-hidden="true">?</b>
          <small aria-hidden="true">FORMA</small>
        </span>
      );
    }
    return (
      <OwnedPokemonImage
        {...rest}
        shiny={spriteVariant === 'shiny'}
        formSlug={record.formSlug}
        speciesSlug={record.speciesSlug}
      />
    );
  };

  const stageLabel = known
    ? `Palco de ${record.nickname}. Setas esquerda e direita trocam o Pokémon, cima alterna 2D e 3D, baixo vai aos dados${wants3d ? '' : ', A gira'}.`
    : `Palco de ${record.nickname}, sem catálogo. Setas esquerda e direita trocam o Pokémon.`;

  const movesPanel = (
    <>
      <section className="pds-section odt-moves-section" aria-label="Movimentos atuais">
        <h2 className="pds-section-title odt-learn-title">
          <span>MOVESET ATUAL</span>
          <small className="odt-slots">
            <span>{record.moves.length} / 4</span> <span>SLOTS</span>
          </small>
        </h2>
        {record.moves.length > 0 ? (
          <ul className="odt-moves">
            {record.moves.map((move) => (
              <li key={move.slotNo} className="odt-move">
                <strong className="odt-move-name">{move.displayName ?? 'MOVIMENTO INDISPONÍVEL'}</strong>
                <span className="odt-move-tags">
                  {move.typeName ? (
                    <TypeBadge type={move.typeName} accent={typeAccent(move.typeName)} compact />
                  ) : null}
                  <span className="odt-move-cat">
                    {move.category ? MOVE_CATEGORY_LABELS[move.category] : 'CATEGORIA —'}
                  </span>
                </span>
                <span className="odt-move-nums">
                  <span>
                    <span className="odt-move-key">PODER</span> {move.power ?? '—'}
                  </span>
                  <span>
                    <span className="odt-move-key">PREC.</span> {move.accuracy ?? '—'}
                  </span>
                  <span>
                    <span className="odt-move-key">PP</span>{' '}
                    {move.ppCurrent === null || move.maxPp === null ? '—' : `${move.ppCurrent}/${move.maxPp}`}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pds-empty">Nenhum movimento registrado.</p>
        )}
      </section>

      {pendingMoveChoices.length > 0 ? (
        <section className="odt-learn" aria-label="Aprendizado pendente">
          <h2 className="pds-section-title odt-learn-title">
            <span>APRENDIZADO PENDENTE</span>
            <small className={moveLearningBlocked ? 'is-blocked' : undefined}>
              {moveLearningBlocked ? 'BLOQUEADO EM BATALHA' : 'FALTA DECIDIR'}
            </small>
          </h2>

          {pendingMoveChoices.map((choice) => {
            const saving = moveChoices.savingChoiceId === choice.choiceId;
            const locked = moveLearningBlocked || moveChoices.savingChoiceId !== null || !choice.revision;
            const decision =
              pendingMoveDecision?.choiceId === choice.choiceId &&
              pendingMoveDecision.expectedPokemonRevision === choice.revision
                ? pendingMoveDecision
                : null;
            const replacedMove =
              decision?.replaceSlotNo === null || decision === null
                ? null
                : (choice.currentMoves.find((move) => move.slotNo === decision.replaceSlotNo) ?? null);
            const lockedHint = moveLearningBlocked
              ? 'Finalize a batalha ativa antes de alterar os movimentos.'
              : saving || moveChoices.savingChoiceId !== null
                ? 'SALVANDO…'
                : 'O painel mudou. Atualize para escolher de novo.';

            return (
              <div
                className={`odt-learn-choice${(choosing?.choiceId === choice.choiceId && !locked) || (decision && !moveLearningBlocked && (saving || !locked)) ? ' has-dialog' : ''}`}
                key={choice.choiceId}
              >
                <button
                  ref={(el) => {
                    if (el) bannerRefs.current.set(choice.choiceId, el);
                    else bannerRefs.current.delete(choice.choiceId);
                  }}
                  type="button"
                  className={`odt-new-move${saving ? ' is-saving' : ''}`}
                  data-cursor=""
                  data-sfx={locked ? '' : undefined}
                  data-lcd-title={`NOVO GOLPE: ${choice.moveDisplayName.toUpperCase()}`}
                  data-lcd={
                    locked ? lockedHint : 'Selecione o golpe que será substituído. A alteração só é salva após confirmar.'
                  }
                  aria-disabled={locked || undefined}
                  onClick={() => {
                    if (locked) {
                      sfx.play('error');
                      return;
                    }
                    setPendingMoveDecision(null);
                    setChoosing((current) => ({ choiceId: choice.choiceId, n: (current?.n ?? 0) + 1 }));
                  }}
                >
                  <small>NV. {choice.learnLevel}</small>
                  <strong>
                    NOVO GOLPE: <span>{choice.moveDisplayName}</span>
                  </strong>
                  <small className="odt-new-move-action">
                    {saving ? 'SALVANDO…' : locked ? (moveLearningBlocked ? 'BLOQUEADO' : '—') : 'A ESCOLHER'}
                  </small>
                </button>
                <p className="odt-learn-copy">
                  Selecione o golpe que será substituído. A alteração só é salva após confirmar.
                </p>

                {choosing?.choiceId === choice.choiceId && !locked ? (
                  <ChooseMenu
                    key={choosing.n}
                    title="Esquecer qual golpe?"
                    options={moveChoiceOptions(choice).map((option) => ({
                      ...option,
                      hint:
                        replaceSlotOfOption(option.id) === null
                          ? `Não aprender ${choice.moveDisplayName}`
                          : `Trocar por ${choice.moveDisplayName}.`,
                    }))}
                    onPick={(id) => {
                      const replaceSlotNo = replaceSlotOfOption(id);
                      setChoosing(null);
                      if (replaceSlotNo === undefined) {
                        focusBanner(choice.choiceId);
                        return;
                      }
                      setPendingMoveDecision({
                        choiceId: choice.choiceId,
                        replaceSlotNo,
                        expectedPokemonRevision: choice.revision ?? '',
                      });
                      setConfirmKey((current) => current + 1);
                    }}
                    onCancel={() => {
                      setChoosing(null);
                      focusBanner(choice.choiceId);
                    }}
                  />
                ) : null}

                {/* Outra escolha salvando: a caixa sai (não fica na tela sem responder) e volta quando ela termina. */}
                {decision && !moveLearningBlocked && (saving || !locked) ? (
                  <ConfirmBox
                    key={confirmKey}
                    // esquecer um golpe (ou deixar de aprender) não se desfaz: o cursor começa no NÃO (M1)
                    defaultNo
                    question={
                      decision.replaceSlotNo === null
                        ? skipMoveQuestion(choice.moveDisplayName)
                        : forgetMoveQuestion(
                            replacedMove?.displayName ?? `golpe ${decision.replaceSlotNo}`,
                            choice.moveDisplayName,
                          )
                    }
                    yes={saving ? 'SALVANDO…' : 'SIM'}
                    onAnswer={(yes) => {
                      if (!yes) {
                        setPendingMoveDecision(null);
                        focusBanner(choice.choiceId);
                        return;
                      }
                      if (submittingRef.current || locked) return;
                      submittingRef.current = true;
                      void resolvePendingMove(
                        decision.choiceId,
                        decision.replaceSlotNo,
                        decision.expectedPokemonRevision,
                      )
                        .then((result) => {
                          if (result.status === 'authenticated' || result.status === 'stale') {
                            focusBanner(choice.choiceId);
                          } else {
                            // Erro: a mesma decisão pode ser enviada de novo (a caixa pergunta outra vez).
                            setConfirmKey((current) => current + 1);
                          }
                        })
                        .finally(() => {
                          submittingRef.current = false;
                        });
                    }}
                  />
                ) : null}
              </div>
            );
          })}

          {moveLearningBlocked ? (
            <p className="odt-note">Finalize a batalha ativa antes de alterar os movimentos.</p>
          ) : moveChoices.message ? (
            <p className="odt-note is-status" role="status">
              {moveChoices.message}
            </p>
          ) : null}
        </section>
      ) : null}

      {pendingMoveChoices.length === 0 && moveChoices.message ? (
        <p className="odt-note is-status" role="status">
          {moveChoices.message}
        </p>
      ) : null}
      {pendingMoveChoices.length > 0 ? null : moveChoices.state.status === 'loading' ? (
        <p className="odt-note">Sincronizando decisões de aprendizado…</p>
      ) : moveChoices.state.status === 'unauthenticated' ? (
        <p className="odt-note">Abra o Hub novamente pelo WhatsApp para consultar decisões de aprendizado.</p>
      ) : moveChoices.state.status === 'unavailable' ? (
        <p className="odt-note">Não foi possível verificar decisões de aprendizado agora.</p>
      ) : (
        <p className="odt-note">Nenhuma decisão de aprendizado está pendente para este Pokémon.</p>
      )}
    </>
  );

  return (
    <section ref={screenRef} className="pds-screen odt-screen" aria-label={`Registro de ${record.nickname}`}>
      <div className="pds">
        <SpeciesStage
          stageRef={stageRef}
          dex={record.dex ?? 0}
          name={known ? record.species : ''}
          discovered={known}
          slug={speciesSlug ?? ''}
          variant={variant}
          mode={stageMode}
          capability={modelCapability}
          modelCanRender={modelCanRender}
          modelReady={viewerReady}
          waitingFor3d={
            known && wants3d && (modelCapability === 'checking' || (modelCapability === 'ready' && !viewerReady))
          }
          modelUnavailable={known && wants3d && modelCapability === 'unsupported'}
          modelFailed={known && wants3d && modelCapability === 'failed'}
          artworkKey={`${record.instanceId}:${variant}`}
          artworkReadyKey={artworkReadyKey}
          previousDex={previous ? (previous.dex ?? 1) : null}
          nextDex={next ? (next.dex ?? 1) : null}
          {...(previous ? { prevHref: `/pokemon/${previous.instanceId}` } : {})}
          {...(next ? { nextHref: `/pokemon/${next.instanceId}` } : {})}
          navClass="owned-pokemon-side-nav"
          renderSprite={renderSprite}
          announceOnMount={arrivedByTurn}
          onTurnAccepted={rememberTabOnTurn}
          // tela baixa: um chip único de 44 × 44 alterna 2D/3D no lugar da pílula (F4; o CSS escolhe qual aparece)
          toggleChip
          labels={{
            announce: recordAnnouncement({ nickname: record.nickname, species: record.species, dex: record.dex }),
            stage: stageLabel,
            modes: 'Visual do Pokémon',
            chip: '2D 3D: ver em 3D',
            nav: 'Pokémon anterior e próximo na coleção',
            ...(previous ? { previous: `Abrir ${previous.nickname}` } : {}),
            ...(next ? { next: `Abrir ${next.nickname}` } : {}),
          }}
          lcd={boxCardLcd({
            nickname: record.nickname,
            species: record.species,
            level: record.level,
            box: record.box,
            teamSlot: record.teamSlot,
            shiny: record.shiny,
            catalogResolved: record.catalogResolved,
          })}
          onArtworkResolved={setArtworkReadyKey}
          onModelReadyChange={setViewerReady}
          // Como a Pokédex (C2): o 3D que falhou fica no "Não foi possível abrir o modelo 3D" com TENTAR; o 2D é o
          // chip "VER 2D" (a preferência do jogador não muda sozinha).
          onModelFailed={() => {
            setViewerReady(false);
            setModelCapability('failed');
          }}
          onChooseMode={(mode) => chooseVisualMode(mode === 'model' ? '3d' : '2d')}
          onRetry={() => setModelRetryNonce((current) => current + 1)}
          on3dIntent={() => undefined}
        />

        {/* a coluna cuida da própria rolagem com diálogo aberto (empurra ao abrir, devolve ao fechar, I1) */}
        <div className="pds-info odt-info" data-cursor-cols="1" data-dialog-scroll-owner="" ref={infoRef}>
          {/* O voltar da ficha (B clica nele): sobe ao contexto de onde a ficha abriu; na Box e no Time,
              encolhe até o cartão. Fica só para teclado/leitor (aparece com foco). */}
          <a
            className="pds-up"
            href={resolvedReturnHref}
            data-nav-mode="up"
            data-console-back=""
            onClick={(event) => {
              if (!opensHere(event) || !shrinksOnReturn(context)) return;
              screenTransition.request({ kind: 'shrink' }, Date.now());
            }}
          >
            Voltar para {returnLabel}
          </a>

          <header className="odt-head">
            <p className="odt-place">
              <span className="odt-place-dot" aria-hidden="true">
                ●{' '}
              </span>
              <PlateText text={locationLabel} />
              {record.shiny ? <span className="odt-shiny"> · ✦ SHINY</span> : null}
            </p>
            <div className="owned-detail-stage-actions">
              <HubMenuTrigger />
            </div>
            <h1 className="pds-name odt-name">{record.nickname}</h1>
            <p className="pds-meta odt-meta">{identityLine}</p>
            {record.types.length > 0 ? (
              <div className="pds-types">
                {record.types.map((type) => (
                  <TypeBadge key={type} type={type} accent={typeAccent(type)} />
                ))}
              </div>
            ) : null}
            <div className="odt-hp-row">
              <span className="odt-hp-key" aria-hidden="true">
                PS
              </span>
              <span className={`odt-hp is-${gauge.tone}`} aria-hidden="true">
                <i style={{ '--k': gauge.ratio } as CSSProperties} />
              </span>
              <span className="odt-hp-num">
                <span className="pds-sr">PS </span>
                {record.maxHp === null ? record.currentHp : `${record.currentHp} / ${record.maxHp}`}
              </span>
            </div>
            {record.fainted || record.conditions.length > 0 ? (
              <p className="odt-state-chips">
                <span className="pds-sr">Estado do Pokémon: </span>
                {record.fainted ? <strong>CAÍDO</strong> : null}
                {!record.fainted && record.conditions.length > 0 ? (
                  <strong>{record.conditions.map(conditionLabel).join(' · ')}</strong>
                ) : null}
              </p>
            ) : null}
          </header>

          <div
            className="odt-tabs"
            role="tablist"
            aria-label="Seções do Pokémon"
            data-cursor-cols="3"
            onKeyDown={onTabsKeyDown}
          >
            {TAB_IDS.map((tab, index) => (
              <button
                key={tab}
                ref={(el) => {
                  if (el) tabRefs.current.set(tab, el);
                  else tabRefs.current.delete(tab);
                }}
                type="button"
                role="tab"
                id={`odt-tab-${tab}`}
                // só a aba aberta tem painel desenhado (X4)
                aria-controls={activeTab === tab ? `odt-panel-${tab}` : undefined}
                aria-selected={activeTab === tab}
                className={`odt-tab${activeTab === tab ? ' is-active' : ''}${tab === 'moves' && pendingMoveChoices.length > 0 ? ' has-count' : ''}`}
                data-cursor=""
                data-lcd-title={tabLabels[index]}
                data-lcd={TAB_LCD[tab]}
                onClick={() => chooseTab(tab)}
              >
                {tabLabels[index]}
                {/* a contagem vira um selo no canto: o rótulo nunca corta (A1) */}
                {tab === 'moves' && pendingMoveChoices.length > 0 ? (
                  <span className="odt-tab-count">
                    <span className="pds-sr">, </span>
                    {pendingMoveChoices.length}
                    <span className="pds-sr"> {pendingMoveChoices.length === 1 ? 'decisão pendente' : 'decisões pendentes'}</span>
                  </span>
                ) : null}
              </button>
            ))}
          </div>

          {activeTab === 'summary' ? (
            <section
              className="odt-panel"
              id="odt-panel-summary"
              role="tabpanel"
              aria-labelledby="odt-tab-summary"
            >
              <Rows
                rows={[
                  ['TIPO', record.types.length > 0 ? record.types.join(' · ') : 'Indisponível'],
                  [
                    'SEXO',
                    <>
                      <span className="odt-sex" aria-hidden="true">
                        {sexGlyph(record.sex)}
                      </span>{' '}
                      {sexLabel(record.sex)}
                    </>,
                  ],
                  ['NATUREZA', record.nature ? natureLabel(record.nature) : '—'],
                  ['HABILIDADE', record.ability ?? '—'],
                  ['ESTADO', ownedStatusLabel(record)],
                  [
                    'SHINY',
                    <>
                      {record.shiny ? 'Sim' : 'Não'}
                      {record.shiny && modelCapability === 'unsupported' ? (
                        <small className="odt-row-note">3D shiny ainda não está disponível neste pipeline</small>
                      ) : null}
                    </>,
                  ],
                  ['FORMA', formLabel(record.formSlug, record.speciesSlug)],
                ]}
              />
            </section>
          ) : null}

          {activeTab === 'moves' ? (
            <section
              className="odt-panel"
              id="odt-panel-moves"
              role="tabpanel"
              aria-labelledby="odt-tab-moves"
            >
              {movesPanel}
            </section>
          ) : null}

          {activeTab === 'data' ? (
            <section
              className="odt-panel"
              id="odt-panel-data"
              role="tabpanel"
              aria-labelledby="odt-tab-data"
            >
              <section className="odt-ivs" aria-label="Valores individuais">
                <h2 className="pds-section-title">VALORES INDIVIDUAIS</h2>
                <dl className="odt-stats">
                  {IV_ROWS.map(([label, key]) => {
                    const value = record.ivs[key];
                    return (
                      <div className="odt-stat" key={key}>
                        <dt>{label}</dt>
                        <dd>
                          <span className="odt-stat-bar" aria-hidden="true">
                            <i style={{ '--v': (value ?? 0) / IV_MAX } as CSSProperties} />
                          </span>
                          <span className="odt-stat-num">{ivLabel(value)}</span>
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </section>

              <section className="pds-section" aria-label="Experiência e local">
                <h2 className="pds-section-title">REGISTRO</h2>
                <Rows
                  rows={[
                    ['NÍVEL', record.level],
                    ['XP', record.xpToNextLevel > 0 ? `${record.xp} / ${record.xpToNextLevel}` : 'NÍVEL MÁXIMO'],
                    ['LOCAL ATUAL', locationLabel],
                  ]}
                />
              </section>

              {dex !== null ? (
                <a
                  className="pds-owned-link odt-dex-link"
                  href={`/pokedex/${dex}`}
                  data-cursor=""
                  data-lcd="Abrir a ficha da espécie na Pokédex."
                >
                  {/* o rótulo fica para o leitor de tela: à vista, a frase em DotGothic basta e nenhum rótulo
                      acentuado em DotGothic fica no nível dos títulos em Press Start (F5) */}
                  <span className="pds-sr">ESPÉCIE: </span>
                  <strong>VER {record.species.toUpperCase()} NA POKÉDEX →</strong>
                </a>
              ) : (
                <p className="odt-note">Apresentação da espécie indisponível na release atual.</p>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </section>
  );
}
