import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useConsoleChrome, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { PlateText } from '../../console/PlateText';
import { screenTransition } from '../../console/consoleTransition';
import { RotomDialog } from '../../console/RotomDialog';
import { rememberPokedexScreenCard } from '../../console/screens/pokedex/pokedexScreenScroll';
import { CardArt, SeatGroup } from '../../console/screens/pokedex/CardArt';
import { SpeciesStage } from '../../console/screens/pokedex/SpeciesStage';
import {
  conditionLines,
  foldHeight,
  type EvolutionTreeView,
  evolutionTreeView,
  isSpeciesRoute,
  neighbourDex,
  padDex,
  type StageView,
  shouldWarm3d,
  speciesHints,
  speciesLcd,
} from '../../console/screens/pokedex/speciesView';
import { sfx } from '../../console/sfx';
import { focusCursor } from '../../console/useConsoleInput';
import { getPokemonAssetUrl } from '../../visual-assets/assetBaseUrl';
import {
  getPokemon3dCapability,
  type Pokemon3dCapabilityStatus,
} from '../../visual-assets/pokemon3dCapability';
import { TypeBadge } from '../../visual-assets/TypeBadge';
import type { PokemonVisualVariant } from '../../visual-assets/pokemonVisualRegistry';
import { useOwnedPokemonCollection } from '../collection/useOwnedPokemonCollection';
import {
  FIELD_DEX_REVIEW_SPECIES,
  typeAccent,
  type FieldDexSpecies,
} from '../pokemon-detail/fieldDexSpecies';
import {
  readPokedexVisualPreference,
  rememberPokedexVisualPreference,
} from '../pokemon-detail/pokemonVisualPreference';
import { formatNationalDexName, getCachedNationalDexName } from './nationalDexRuntime';
import {
  getCachedPokedexSpeciesRuntime,
  loadPokedexSpeciesRuntime,
  type EvolutionTreeNode,
  type SpeciesVariety,
} from './pokedexSpeciesRuntime';
import {
  getAuthoritativePokedexSpeciesState,
  usePlayerPortalPokedex,
  type AuthoritativePokedexSpeciesState,
  type PokedexDiscoveryState,
} from './usePlayerPortalPokedex';
import '../../console/screens/pokedex/pokedex-screen.css';
import '../../console/screens/pokedex/pokedex-species.css';

type RecordStatus = 'locked' | 'loading' | 'ready' | 'failed';
type VisualMode = 'artwork' | 'model';

type RecordState = {
  dex: number;
  slug: string;
  status: RecordStatus;
  name: string;
  height: string;
  weight: string;
  types: string[];
  habitat: string;
  varieties: SpeciesVariety[];
  evolutionTree: EvolutionTreeNode | null;
};

type ReviewAssetPayload = {
  model?: string;
  materials?: Record<string, { texture?: string }>;
};

const TOTAL = 386;
const warmedSpecies = new Set<string>();
const TYPE_LABELS: Record<string, string> = {
  normal: 'Normal',
  fire: 'Fogo',
  water: 'Água',
  electric: 'Elétrico',
  grass: 'Planta',
  ice: 'Gelo',
  fighting: 'Lutador',
  poison: 'Veneno',
  ground: 'Terrestre',
  flying: 'Voador',
  psychic: 'Psíquico',
  bug: 'Inseto',
  rock: 'Pedra',
  ghost: 'Fantasma',
  dragon: 'Dragão',
  dark: 'Sombrio',
  steel: 'Aço',
  fairy: 'Fada',
};
const DISCOVERY_LABELS: Record<PokedexDiscoveryState, string> = {
  unknown: 'DESCONHECIDO',
  seen: 'AVISTADO',
  caught: 'CAPTURADO',
};

/** Economia de dados e tipo de rede (Network Information API, quando existe). */
function connectionHints(): { saveData: boolean; effectiveType: string | null } {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } })
    .connection;
  return { saveData: connection?.saveData === true, effectiveType: connection?.effectiveType ?? null };
}

function regionForDex(dex: number) {
  if (dex <= 151) return 'Kanto';
  if (dex <= 251) return 'Johto';
  return 'Hoenn';
}

function translateType(value: string) {
  return TYPE_LABELS[value] ?? formatNationalDexName(value);
}

function formatMetric(value: number | null, unit: string) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return '—';
  return `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} ${unit}`;
}

function formatTimestamp(value: string | null) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  // sem zero à esquerda no dia e na hora ("1 de set. de 2026, 9:00"); os minutos ficam com 2 dígitos
  return new Intl.DateTimeFormat('pt-BR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}

function readDexReview(dex: number) {
  return FIELD_DEX_REVIEW_SPECIES.find((species) => species.dex === dex);
}

function initialRecord(
  dex: number,
  review: FieldDexSpecies | undefined,
  playerState: AuthoritativePokedexSpeciesState,
): RecordState {
  if (playerState.discovery === 'unknown') {
    return {
      dex,
      slug: '',
      status: 'locked',
      name: 'Registro não identificado',
      height: '—',
      weight: '—',
      types: [],
      habitat: '—',
      varieties: [],
      evolutionTree: null,
    };
  }

  const cached = getCachedPokedexSpeciesRuntime(dex);
  return {
    dex,
    slug: cached?.slug ?? review?.slug ?? '',
    status: cached ? 'ready' : 'loading',
    name:
      cached?.name ??
      review?.name ??
      getCachedNationalDexName(dex) ??
      `Nº ${String(dex).padStart(3, '0')}`,
    height: formatMetric(cached?.height ?? null, 'm'),
    weight: formatMetric(cached?.weight ?? null, 'kg'),
    types: cached?.typeSlugs.map(translateType) ?? review?.types ?? [],
    habitat: cached?.habitat ?? '—',
    varieties: cached?.varieties ?? [],
    evolutionTree: cached?.evolutionTree ?? null,
  };
}

async function warmSpecies3d(slug: string) {
  if (!slug || warmedSpecies.has(slug)) return;
  warmedSpecies.add(slug);

  try {
    const assetPromise = fetch(getPokemonAssetUrl(slug, 'asset.json'), { cache: 'force-cache' });
    await Promise.all([
      import('three'),
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      import('three/examples/jsm/loaders/DRACOLoader.js'),
      import('three/examples/jsm/controls/OrbitControls.js'),
    ]);

    const assetResponse = await assetPromise;
    if (!assetResponse.ok) throw new Error(`asset.json HTTP ${assetResponse.status}`);
    const payload = (await assetResponse.json()) as ReviewAssetPayload;
    if (!payload.model) return;

    const textureNames = Object.values(payload.materials ?? {})
      .map((binding) => binding.texture)
      .filter((value): value is string => Boolean(value));
    const assetNames = [payload.model, ...new Set(textureNames)];
    await Promise.all(
      assetNames.map((assetName) =>
        fetch(getPokemonAssetUrl(slug, assetName), { cache: 'force-cache' }).catch(() => undefined),
      ),
    );
  } catch (error) {
    warmedSpecies.delete(slug);
    console.warn(`3D warmup failed for ${slug}`, error);
  }
}

/** Peças da coluna de dados que nunca aparecem cortadas ao meio na borda de baixo (Q6). */
const FOLD_ATOMS = '.pds-row, .pds-section-title, .pds-owned-link, .pds-variants, .pds-forms li';
/** Mais alto que isso (um cartão da evolução, a descrição longa): fica cortado mesmo. */
const FOLD_MAX_PX = 56;

/** Uma condição em duas linhas centradas: "Nível" em cima, "16" embaixo (P4). */
function EvolutionCondition({ condition }: { condition: string }) {
  const [head, rest] = conditionLines(condition);
  return (
    <span className="pds-evo-condition">
      <span>{head} </span>
      {rest ? <span>{rest}</span> : null}
    </span>
  );
}

/**
 * Um ramo da linha evolutiva, já decidido por `evolutionTreeView` (EV): espécie não descoberta é "?" sem
 * imagem e "???", com o link para a ficha desconhecida. A condição entre os nós continua; sem <section> por
 * seta (A6): a condição é texto do ramo, com "evolui por" só para o leitor de tela.
 */
function EvolutionBranch({ view, root = false }: { view: EvolutionTreeView; root?: boolean }) {
  const { node } = view;
  return (
    <div className={`pds-evo-branch${root ? ' is-root' : ''}`}>
      {!root ? (
        <div className="pds-evo-edge">
          <span className="pds-evo-arrow" aria-hidden="true" />
          <span className="pds-evo-conditions">
            <span className="pds-sr">Evolui por: </span>
            {/* cada condição em duas linhas centradas: "Nível" / "16" (P4) */}
            {(view.conditions.length > 0 ? view.conditions : ['Evolução']).map((condition) => (
              <EvolutionCondition key={condition} condition={condition} />
            ))}
          </span>
        </div>
      ) : null}

      <a
        className={`pds-evo-card${node.known ? '' : ' is-unknown'}`}
        href={node.href}
        data-cursor=""
        data-lcd-title={node.lcdTitle}
        data-lcd={node.known ? 'Abrir esta ficha.' : 'Ainda não encontrado.'}
        aria-label={node.ariaLabel}
      >
        {/* a mesma arte dos cartões do índice (X3): sprite de pixel em escala inteira, apoiado embaixo (P5) */}
        {node.showSprite ? (
          <span className="pds-evo-art" aria-hidden="true">
            <CardArt key={`${view.dex}-regular`} dex={view.dex} seat={{ max: 3 }} />
          </span>
        ) : (
          <span className="pds-evo-glyph" aria-hidden="true">
            ?
          </span>
        )}
        <span className="pds-evo-no">Nº {padDex(view.dex)}</span>
        <strong>{node.name}</strong>
      </a>

      {view.children.length > 0 ? (
        <div className="pds-evo-children">
          {view.children.map((child) => (
            <EvolutionBranch key={`${view.dex}-${child.dex}`} view={child} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

function countKnownNodes(view: EvolutionTreeView): number {
  return (
    (view.node.showSprite ? 1 : 0) + view.children.reduce((sum, child) => sum + countKnownNodes(child), 0)
  );
}

function ResearchRow({
  label,
  value,
  tone = 'neutral',
}: {
  label: string;
  value: string;
  tone?: 'neutral' | 'locked' | 'ready';
}) {
  return (
    <div className={`pds-row is-${tone}`}>
      <dt>
        <PlateText text={label} />
      </dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Estado da sessão dito pelo Rotom (DA §5 "Estados"), com as mesmas frases da ficha. */
/**
 * Estado da sessão dito pelo Rotom (DA §5 "Estados"): placa curta em Press Start (R6) e a frase inteira na fala,
 * centrados na área creme com a pokébola apagada (R11).
 */
function PortalStateMessage({
  dex,
  status,
}: {
  dex: number;
  status: 'loading' | 'unauthenticated' | 'unavailable';
}) {
  const plate =
    status === 'loading' ? 'CARREGANDO' : status === 'unauthenticated' ? 'SEM REGISTRO' : 'SEM SINAL';
  const detail =
    status === 'unauthenticated'
      ? 'Abra seu Hub pelo WhatsApp. Use /site para acessar a Pokédex vinculada ao seu treinador.'
      : status === 'unavailable'
        ? 'Não foi possível carregar seu registro. Tente novamente em instantes.'
        : 'Carregando seu registro. Sincronizando sua Pokédex.';
  const lines = useMemo(() => [detail], [detail]);

  return (
    <section className="pdx-screen is-state" aria-label="Registro da espécie">
      {/* Título da tela para o leitor (X6): o número da ficha. */}
      <h1 className="pds-sr">Nº {padDex(dex)}</h1>
      {/* O voltar da tela (B): sobe ao índice, também numa URL direta. */}
      <a className="pds-up" href="/pokedex" data-nav-mode="up" data-console-back="">
        Voltar ao Índice Nacional
      </a>
      <div className="pdx-state">
        <i className="pdx-state-mark is-ball" aria-hidden="true" />
        <h2 className="pdx-state-plate">{plate}</h2>
        <RotomDialog lines={lines} />
      </div>
    </section>
  );
}

function portalStateDetail(status: 'loading' | 'unauthenticated' | 'unavailable') {
  if (status === 'unauthenticated') return 'Abra o seu Hub pelo WhatsApp.';
  if (status === 'unavailable') return 'Não foi possível carregar seu registro.';
  return 'Sincronizando sua Pokédex.';
}

/** Ficha da espécie como tela do console (DA §5 "Fichas"; protótipo SCREENS.species). */
export function PokedexSpeciesPage({ dex }: { dex: number }) {
  const validDex = Number.isInteger(dex) && dex >= 1 && dex <= TOTAL ? dex : 1;
  const review = useMemo(() => readDexReview(validDex), [validDex]);
  const pokedexState = usePlayerPortalPokedex();
  const ownedPokemonState = useOwnedPokemonCollection();
  const pokedexByDex = useMemo(() => {
    if (pokedexState.status !== 'authenticated') return new Map();
    return new Map(pokedexState.pokedex.map((entry) => [entry.nationalDex, entry]));
  }, [pokedexState]);
  const playerState = useMemo(
    () => getAuthoritativePokedexSpeciesState(pokedexByDex.get(validDex)),
    [pokedexByDex, validDex],
  );
  const ownedCount = useMemo(() => {
    if (ownedPokemonState.status !== 'authenticated') return null;
    return ownedPokemonState.pokemon.filter((pokemon) => pokemon.nationalDex === validDex).length;
  }, [ownedPokemonState, validDex]);
  const [record, setRecord] = useState<RecordState>(() =>
    initialRecord(validDex, review, playerState),
  );
  const [artworkReadyKey, setArtworkReadyKey] = useState<string | null>(null);
  const [visualVariant, setVisualVariant] = useState<PokemonVisualVariant>('regular');
  const [visualMode, setVisualMode] = useState<VisualMode>(() =>
    readPokedexVisualPreference('2d') === '3d' ? 'model' : 'artwork',
  );
  const [modelCapability, setModelCapability] = useState<Pokemon3dCapabilityStatus>('checking');
  const [modelReady, setModelReady] = useState(false);
  const [modelRetryNonce, setModelRetryNonce] = useState(0);
  // O 3D só aquece com intenção (A4): preferência salva 3D, foco/toque no 3D ou ▲.
  const [warmIntent, setWarmIntent] = useState(() => readPokedexVisualPreference('2d') === '3d');
  const [moreBelow, setMoreBelow] = useState(false);
  const stageRef = useRef<HTMLButtonElement>(null);
  const infoRef = useRef<HTMLDivElement>(null);
  const screenRef = useRef<HTMLElement>(null);
  const route = useConsoleRoute();

  const activeRecord =
    record.dex === validDex ? record : initialRecord(validDex, review, playerState);
  const artworkKey = `${validDex}:${visualVariant}`;
  const discovered = playerState.discovery !== 'unknown';
  const shinyRegistered =
    playerState.shinyHistoryAvailable &&
    (() => {
      try {
        return BigInt(playerState.shinySeenCount) > 0n;
      } catch {
        return false;
      }
    })();
  const wants3d = discovered && visualMode === 'model';
  const modelCanRender = wants3d && modelCapability === 'ready';
  const waitingFor3d =
    wants3d && (modelCapability === 'checking' || (modelCapability === 'ready' && !modelReady));
  const modelUnavailable = wants3d && modelCapability === 'unsupported';
  const modelFailed = wants3d && modelCapability === 'failed';

  const chooseVisualVariant = (variant: PokemonVisualVariant) => {
    if (variant === 'shiny' && !shinyRegistered) return;
    setVisualVariant(variant);
    setArtworkReadyKey(null);
    setModelReady(false);
    if (variant === 'shiny' && visualMode === 'model') {
      setVisualMode('artwork');
    }
  };

  const chooseVisualMode = (mode: VisualMode) => {
    if (mode === 'model') {
      setWarmIntent(true);
      setModelReady(false);
      if (modelCapability === 'failed') {
        setModelRetryNonce((current) => current + 1);
      }
    }
    setVisualMode(mode);
    rememberPokedexVisualPreference(mode === 'model' ? '3d' : '2d');
  };

  useEffect(() => {
    let cancelled = false;

    if (!discovered || !activeRecord.slug) {
      setModelCapability('unsupported');
      return () => {
        cancelled = true;
      };
    }

    setModelReady(false);
    setModelCapability('checking');
    void getPokemon3dCapability({
      dex: validDex,
      species: activeRecord.slug,
      variant: visualVariant,
      refresh: modelRetryNonce > 0,
    }).then((capability) => {
      if (!cancelled) setModelCapability(capability.status);
    });

    return () => {
      cancelled = true;
    };
  }, [activeRecord.slug, discovered, modelRetryNonce, validDex, visualVariant]);

  useEffect(() => {
    if (modelCapability !== 'ready' || !discovered || !activeRecord.slug) return;
    if (!shouldWarm3d({ intent: warmIntent, ...connectionHints() })) return;
    void warmSpecies3d(activeRecord.slug);
  }, [activeRecord.slug, discovered, modelCapability, warmIntent]);

  // B volta ao índice com o cursor na espécie que está na tela, também depois de ◀ ▶ (I3).
  useEffect(() => {
    rememberPokedexScreenCard(validDex);
  }, [validDex]);

  useEffect(() => {
    if (visualMode !== 'model' || modelCapability !== 'unsupported') return;
    // Fall back only for the current record. Keep the persisted 3D preference so
    // the next species can still use a verified model when one exists.
    setModelReady(false);
    setVisualMode('artwork');
  }, [modelCapability, visualMode]);

  useEffect(() => {
    const controller = new AbortController();
    setArtworkReadyKey(null);
    setVisualVariant('regular');
    setModelReady(false);
    setRecord(initialRecord(validDex, review, playerState));

    if (!discovered) return () => controller.abort();

    async function loadRecord() {
      try {
        const payload = await loadPokedexSpeciesRuntime(validDex, controller.signal);
        setRecord({
          dex: validDex,
          slug: payload.slug,
          status: 'ready',
          name: payload.name,
          height: formatMetric(payload.height, 'm'),
          weight: formatMetric(payload.weight, 'kg'),
          types: payload.typeSlugs.map(translateType),
          habitat: payload.habitat,
          varieties: payload.varieties,
          evolutionTree: payload.evolutionTree,
        });
      } catch (error) {
        if (controller.signal.aborted) return;
        console.warn(`National Dex record ${validDex} unavailable`, error);
        setRecord((current) =>
          current.dex === validDex ? { ...current, status: 'failed' } : current,
        );
      }
    }

    void loadRecord();
    return () => controller.abort();
  }, [discovered, playerState, review, validDex]);

  const authenticated = pokedexState.status === 'authenticated';
  const displayName = discovered ? activeRecord.name : 'Registro não identificado';
  const lcd = authenticated
    ? speciesLcd({
        dex: validDex,
        name: discovered ? activeRecord.name : '',
        discovery: playerState.discovery,
        types: discovered ? activeRecord.types : [],
      })
    : {
        title: `Nº ${padDex(validDex)}`,
        text: portalStateDetail(pokedexState.status),
      };
  // Dicas por modo e estado (I4, I9, R8): A só promete girar no 2D.
  const stageView: StageView = !wants3d ? '2d' : modelCanRender && modelReady ? '3d-ready' : '3d-busy';
  // a dica só promete a seta que anda (Nº 001 não tem anterior, r3)
  const hasPreviousDex = neighbourDex(validDex, -1) !== null;
  const hasNextDex = neighbourDex(validDex, 1) !== null;
  const hints = useMemo(
    () =>
      consoleHints(
        ...speciesHints({
          authenticated,
          discovered,
          view: stageView,
          neighbours: { prev: hasPreviousDex, next: hasNextDex },
        }),
      ),
    [authenticated, discovered, stageView, hasPreviousDex, hasNextDex],
  );
  useConsoleChrome({
    title: `Nº ${padDex(validDex)}`,
    hints,
    lcd,
    minis: { left: `Nº ${padDex(validDex)}` },
    // ▼ "tem mais embaixo" na barra de dicas da casca (E1), não por cima dos dados
    more: moreBelow,
  });

  // Linha evolutiva com o que o jogador descobriu (EV): espécie desconhecida não mostra nome nem imagem.
  const evolutionView = useMemo(() => {
    if (!activeRecord.evolutionTree) return null;
    const isKnown = (dex: number) =>
      getAuthoritativePokedexSpeciesState(pokedexByDex.get(dex)).discovery !== 'unknown';
    return evolutionTreeView(activeRecord.evolutionTree, isKnown);
  }, [activeRecord.evolutionTree, pokedexByDex]);

  // ▼ piscando no pé dos dados enquanto houver o que rolar (R5): o rolável é a coluna (larga) ou a ficha.
  // Recalculado por ResizeObserver em .pds-info e em cada filho dela — também nos que nascem depois (registro,
  // formas, evolução chegam depois da 1ª pintura): um MutationObserver passa os novos ao ResizeObserver (Q6).
  // Na coluna larga, a linha que a borda de baixo cortaria ao meio fica atrás da faixa creme (--pds-fold).
  // biome-ignore lint/correctness/useExhaustiveDependencies: espécie e registro mudam a altura dos dados
  useEffect(() => {
    const info = infoRef.current;
    const screen = screenRef.current;
    if (!info || !screen) return;
    const columnScrolls = () => info.scrollHeight > info.clientHeight + 1;
    let frame = 0;
    const check = () => {
      const el = columnScrolls() ? info : screen;
      setMoreBelow(el.scrollTop + el.clientHeight < el.scrollHeight - 8);
      let fold = 0;
      if (el === info && el.scrollTop + el.clientHeight < el.scrollHeight - 8) {
        const box = info.getBoundingClientRect();
        const visibleBottom = box.top + info.clientTop + info.clientHeight;
        const atoms = Array.from(info.querySelectorAll<HTMLElement>(FOLD_ATOMS), (atom) => {
          const rect = atom.getBoundingClientRect();
          return { top: rect.top, bottom: rect.bottom };
        });
        fold = foldHeight(visibleBottom, atoms, FOLD_MAX_PX);
      }
      info.style.setProperty('--pds-fold', `${fold}px`);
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
    const watchChildren = () => {
      for (const child of Array.from(info.children)) observer?.observe(child);
    };
    watchChildren();
    const mutations =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver(() => {
            watchChildren();
            schedule();
          });
    mutations?.observe(info, { childList: true, subtree: true });
    return () => {
      cancelAnimationFrame(frame);
      info.removeEventListener('scroll', schedule);
      screen.removeEventListener('scroll', schedule);
      observer?.disconnect();
      mutations?.disconnect();
    };
  }, [validDex, activeRecord.status, authenticated]);

  // O cursor começa no palco a cada espécie (e a ficha volta ao topo). Um quadro depois: a casca volta a
  // tela ao topo e limpa o LCD no efeito da troca de rota, que roda depois deste.
  const onSpeciesRoute = isSpeciesRoute(route);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a troca de espécie (validDex) é o gatilho
  useEffect(() => {
    if (!onSpeciesRoute || !authenticated) return;
    const frame = requestAnimationFrame(() => {
      if (screenRef.current) screenRef.current.scrollTop = 0;
      if (infoRef.current) infoRef.current.scrollTop = 0;
      const screen = document.getElementById('console-screen');
      const stage = stageRef.current;
      if (screen && stage) focusCursor(screen, stage, { scroll: false });
    });
    return () => cancelAnimationFrame(frame);
  }, [onSpeciesRoute, authenticated, validDex]);

  if (pokedexState.status !== 'authenticated') {
    return <PortalStateMessage dex={validDex} status={pokedexState.status} />;
  }

  const previousDex = neighbourDex(validDex, -1);
  const nextDex = neighbourDex(validDex, 1);
  const region = regionForDex(validDex);
  const description = !discovered
    ? 'Esta espécie ainda não foi registrada na sua jornada.'
    : review?.description
      ? review.description
      : 'Identificação confirmada na sua Pokédex.';
  const varietiesValue =
    activeRecord.status === 'loading'
      ? 'Carregando'
      : activeRecord.varieties.length > 0
        ? `${activeRecord.varieties.length} registro${activeRecord.varieties.length === 1 ? '' : 's'}`
        : 'Forma base';
  const evolutionValue =
    activeRecord.status === 'loading'
      ? 'Carregando'
      : activeRecord.evolutionTree
        ? 'Disponível'
        : 'Sem evolução catalogada';
  const shinyTitle = playerState.shinyHistoryAvailable
    ? 'Variante shiny ainda não registrada'
    : 'Histórico shiny ainda não disponível nesta versão do Hub';

  const onShiny = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    if (!shinyRegistered) {
      sfx.play('error');
      return;
    }
    sfx.play('select');
    chooseVisualVariant('shiny');
  };

  return (
    <section
      ref={screenRef}
      className={`pds-screen is-${playerState.discovery}`}
      aria-label={discovered ? `Registro visual de ${displayName}` : 'Registro não identificado'}
    >
      <div className="pds">
        <SpeciesStage
          stageRef={stageRef}
          dex={validDex}
          name={discovered ? displayName : ''}
          discovered={discovered}
          slug={activeRecord.slug}
          variant={visualVariant}
          mode={visualMode}
          capability={modelCapability}
          modelCanRender={modelCanRender}
          modelReady={modelReady}
          waitingFor3d={waitingFor3d}
          modelUnavailable={modelUnavailable}
          modelFailed={modelFailed}
          artworkKey={artworkKey}
          artworkReadyKey={artworkReadyKey}
          previousDex={previousDex}
          nextDex={nextDex}
          lcd={lcd}
          onArtworkResolved={setArtworkReadyKey}
          onModelReadyChange={setModelReady}
          onModelFailed={() => {
            setModelReady(false);
            setModelCapability('failed');
          }}
          onChooseMode={chooseVisualMode}
          onRetry={() => setModelRetryNonce((current) => current + 1)}
          on3dIntent={() => setWarmIntent(true)}
        />

        <div className="pds-info" data-cursor-cols="1" ref={infoRef}>
          {/* O voltar da ficha (B clica nele): sobe ao índice; se o índice está logo atrás, o App volta no
              histórico e o índice devolve a rolagem. Fica só para teclado/leitor (aparece com foco). */}
          {/* B encolhe a ficha até o cartão no índice (I5). */}
          <a
            className="pds-up"
            href="/pokedex"
            data-nav-mode="up"
            data-console-back=""
            onClick={(event) => {
              // Só um clique que volta aqui mesmo (o B do console é um clique primário, M8).
              if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
              screenTransition.request({ kind: 'shrink' }, Date.now());
            }}
          >
            Voltar ao Índice Nacional
          </a>
          <header className="pds-head">
            {/* o número já está na barra e no LCD (R13) */}
            <p className={`pds-owned is-${playerState.discovery}`}>
              <span className="pds-owned-dot" aria-hidden="true">
                {playerState.discovery === 'caught' ? '● ' : '○ '}
              </span>
              {DISCOVERY_LABELS[playerState.discovery]}
              {visualVariant === 'shiny' ? ' · SHINY' : ''}
            </p>
            <h1 className="pds-name">{displayName}</h1>
            {discovered && activeRecord.types.length > 0 ? (
              <div className="pds-types">
                {activeRecord.types.map((type) => (
                  <TypeBadge key={type} type={type} accent={typeAccent(type)} />
                ))}
              </div>
            ) : null}
            {discovered ? (
              <p className="pds-meta">
                <span className="pds-sr">Altura </span>
                {activeRecord.height}
                <span aria-hidden="true"> · </span>
                <span className="pds-sr">, peso </span>
                {activeRecord.weight}
              </p>
            ) : null}
            <p className="pds-counts">
              <span>
                {playerState.seenCount} avistamento{playerState.seenCount === '1' ? '' : 's'}
              </span>
              <span aria-hidden="true"> · </span>
              <span>
                {playerState.caughtCount} captura{playerState.caughtCount === '1' ? '' : 's'}
              </span>
            </p>
          </header>

          {discovered ? (
            <fieldset
              className="pds-variants"
              data-cursor-cols="2"
              aria-label="Variante visual da espécie"
            >
              <button
                type="button"
                className={`pds-variant${visualVariant === 'regular' ? ' is-active' : ''}`}
                data-cursor=""
                data-lcd="Cores normais da espécie."
                aria-pressed={visualVariant === 'regular'}
                onClick={() => chooseVisualVariant('regular')}
              >
                NORMAL
              </button>
              <button
                type="button"
                className={`pds-variant is-shiny${visualVariant === 'shiny' ? ' is-active' : ''}`}
                data-cursor=""
                data-sfx=""
                data-lcd={
                  shinyRegistered ? 'Variante shiny registrada (sempre em 2D).' : `${shinyTitle}.`
                }
                aria-pressed={visualVariant === 'shiny'}
                aria-disabled={!shinyRegistered}
                title={shinyRegistered ? undefined : shinyTitle}
                onClick={onShiny}
              >
                <span aria-hidden="true">✦ </span>SHINY
              </button>
            </fieldset>
          ) : null}

          <p className="pds-desc">{description}</p>

          <section className="pds-section" aria-label="Registro da espécie">
            <h2 className="pds-section-title">REGISTRO</h2>
            <dl className="pds-rows">
              {discovered ? (
                <>
                  <ResearchRow label="REGIÃO" value={region} tone="ready" />
                  <ResearchRow
                    label="PRIMEIRO AVISTAMENTO"
                    value={formatTimestamp(playerState.firstSeenAt)}
                    tone="ready"
                  />
                  <ResearchRow
                    label="ÚLTIMO AVISTAMENTO"
                    value={formatTimestamp(playerState.lastSeenAt)}
                    tone="ready"
                  />
                  {playerState.discovery === 'caught' ? (
                    <>
                      <ResearchRow
                        label="PRIMEIRA CAPTURA"
                        value={formatTimestamp(playerState.firstCaughtAt)}
                        tone="ready"
                      />
                      <ResearchRow
                        label="ÚLTIMA CAPTURA"
                        value={formatTimestamp(playerState.lastCaughtAt)}
                        tone="ready"
                      />
                    </>
                  ) : null}
                  <ResearchRow label="HABITAT" value={activeRecord.habitat} tone="ready" />
                  <ResearchRow label="FORMAS / VARIEDADES" value={varietiesValue} tone="ready" />
                  <ResearchRow label="LINHA EVOLUTIVA" value={evolutionValue} tone="ready" />
                  <ResearchRow
                    label="VARIANTE SHINY"
                    value={
                      !playerState.shinyHistoryAvailable
                        ? 'Histórico indisponível'
                        : shinyRegistered
                          ? `Registrado · ${playerState.shinySeenCount} avist. · ${playerState.shinyCaughtCount} capt.`
                          : 'Não registrado'
                    }
                    tone={shinyRegistered ? 'ready' : 'neutral'}
                  />
                </>
              ) : (
                <ResearchRow
                  label="REGISTRO DE JORNADA"
                  value="Ainda não encontrado"
                  tone="locked"
                />
              )}
            </dl>

            {discovered && ownedCount !== null ? (
              ownedCount > 0 ? (
                <a
                  className="pds-owned-link"
                  href={`/pokemon?species=${validDex}`}
                  data-cursor=""
                  data-lcd="Abrir os seus Pokémon desta espécie."
                >
                  <span><PlateText text="MEUS POKÉMON DESTA ESPÉCIE" /></span>
                  <strong>
                    {ownedCount} registro{ownedCount === 1 ? '' : 's'} →
                  </strong>
                </a>
              ) : (
                <div className="pds-owned-link is-empty">
                  <span><PlateText text="MEUS POKÉMON DESTA ESPÉCIE" /></span>
                  <strong>0 registros</strong>
                </div>
              )
            ) : null}
          </section>

          {discovered && activeRecord.varieties.length > 1 ? (
            <section className="pds-section" aria-label="Formas e variedades registradas">
              <h2 className="pds-section-title">FORMAS REGISTRADAS</h2>
              <ul className="pds-forms">
                {activeRecord.varieties.slice(0, 8).map((variety) => (
                  <li key={variety.name} className={variety.isDefault ? 'is-default' : undefined}>
                    {variety.name}
                    {variety.isDefault ? ' · BASE' : ''}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {discovered ? (
            <section className="pds-section" aria-label="Linha evolutiva">
              <h2 className="pds-section-title">LINHA EVOLUTIVA</h2>
              {evolutionView ? (
                <div className="pds-evo">
                  {/* a linha inteira na mesma escala inteira (P5) */}
                  {/* uma `key` por linha (K2): outra espécie, escalas e alturas novas */}
                  <SeatGroup key={`${validDex}-${evolutionView.dex}`} expected={countKnownNodes(evolutionView)}>
                    <EvolutionBranch view={evolutionView} root />
                  </SeatGroup>
                </div>
              ) : (
                <p className="pds-empty">Sem evolução catalogada.</p>
              )}
            </section>
          ) : null}
        </div>
      </div>
    </section>
  );
}
