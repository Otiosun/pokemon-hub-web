import { type MouseEvent, useEffect, useMemo, useRef, useState } from 'react';
import { useConsoleChrome, useConsoleRoute } from '../../console/ConsoleContext';
import { consoleHints } from '../../console/consoleHints';
import { RotomDialog } from '../../console/RotomDialog';
import { SpeciesStage, speciesHref } from '../../console/screens/pokedex/SpeciesStage';
import {
  isSpeciesRoute,
  neighbourDex,
  padDex,
  speciesLcd,
} from '../../console/screens/pokedex/speciesView';
import { sfx } from '../../console/sfx';
import { focusCursor } from '../../console/useConsoleInput';
import { SpeciesPokemonImage } from '../../visual-assets/PokemonPreviewImage';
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

// Dicas constantes (o shell compara pela chave): espécie descoberta, desconhecida e telas de estado.
const SPECIES_HINTS = consoleHints(
  ['◀ ▶', 'espécie'],
  ['▲', '2D/3D'],
  ['A', 'girar'],
  ['B', 'voltar'],
);
const UNKNOWN_HINTS = consoleHints(['◀ ▶', 'espécie'], ['B', 'voltar']);
const STATE_HINTS = consoleHints(['B', 'voltar']);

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
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'medium',
    timeStyle: 'short',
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

function EvolutionBranch({ node, root = false }: { node: EvolutionTreeNode; root?: boolean }) {
  return (
    <div className={`pds-evo-branch${root ? ' is-root' : ''}`}>
      {!root ? (
        <section className="pds-evo-edge" aria-label="Condição de evolução">
          <span className="pds-evo-arrow" aria-hidden="true" />
          <span className="pds-evo-conditions">
            {(node.conditions.length > 0 ? node.conditions : ['Evolução']).map((condition) => (
              <span key={condition}>{condition}</span>
            ))}
          </span>
        </section>
      ) : null}

      <a
        className="pds-evo-card"
        href={speciesHref(node.species.dex)}
        data-cursor=""
        data-lcd-title={`Nº ${padDex(node.species.dex)} ${node.species.name.toUpperCase()}`}
        data-lcd="Abrir esta ficha."
        aria-label={`Abrir ${node.species.name}, número ${node.species.dex}`}
      >
        <SpeciesPokemonImage
          dex={node.species.dex}
          assetRole="pixel"
          alt=""
          aria-hidden="true"
          loading="lazy"
          decoding="async"
          fallbackLabel="?"
        />
        <span className="pds-evo-no">#{String(node.species.dex).padStart(3, '0')}</span>
        <strong>{node.species.name}</strong>
      </a>

      {node.children.length > 0 ? (
        <div className="pds-evo-children">
          {node.children.map((child) => (
            <EvolutionBranch key={`${node.species.dex}-${child.species.dex}`} node={child} />
          ))}
        </div>
      ) : null}
    </div>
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
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

/** Estado da sessão dito pelo Rotom (DA §5 "Estados"), com as mesmas frases da ficha. */
function PortalStateMessage({ status }: { status: 'loading' | 'unauthenticated' | 'unavailable' }) {
  const title =
    status === 'loading'
      ? 'CARREGANDO SEU REGISTRO'
      : status === 'unauthenticated'
        ? 'ABRA SEU HUB PELO WHATSAPP'
        : 'NÃO FOI POSSÍVEL CARREGAR SEU REGISTRO';
  const detail =
    status === 'unauthenticated'
      ? 'Use /site para acessar a Pokédex vinculada ao seu treinador.'
      : status === 'unavailable'
        ? 'Tente novamente em instantes.'
        : 'Sincronizando sua Pokédex.';

  return (
    <section className="pdx-screen" aria-label="Registro da espécie">
      {/* O voltar da tela (B): sobe ao índice, também numa URL direta. */}
      <a className="pds-up" href="/pokedex" data-nav-mode="up" data-console-back="">
        Voltar ao Índice Nacional
      </a>
      <div className="pdx-state">
        <h2 className="pdx-state-plate">{title}</h2>
        <RotomDialog lines={[detail]} />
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
    if (modelCapability === 'ready' && discovered && activeRecord.slug) {
      void warmSpecies3d(activeRecord.slug);
    }
  }, [activeRecord.slug, discovered, modelCapability]);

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
  useConsoleChrome({
    title: `Nº ${padDex(validDex)}`,
    hints: !authenticated ? STATE_HINTS : discovered ? SPECIES_HINTS : UNKNOWN_HINTS,
    lcd,
    minis: { left: `Nº ${padDex(validDex)}` },
  });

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
    return <PortalStateMessage status={pokedexState.status} />;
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
      aria-label={`Registro visual de ${displayName}`}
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
        />

        <div className="pds-info" data-cursor-cols="1" ref={infoRef}>
          {/* O voltar da ficha (B clica nele): sobe ao índice; se o índice está logo atrás, o App volta no
              histórico e o índice devolve a rolagem. Fica só para teclado/leitor (aparece com foco). */}
          <a className="pds-up" href="/pokedex" data-nav-mode="up" data-console-back="">
            Voltar ao Índice Nacional
          </a>
          <header className="pds-head">
            <p className="pds-no">
              Nº {String(validDex).padStart(3, '0')}
              {visualVariant === 'shiny' ? ' · VARIANTE SHINY' : ''}
            </p>
            <p className={`pds-owned is-${playerState.discovery}`}>
              <span aria-hidden="true">{playerState.discovery === 'caught' ? '● ' : '○ '}</span>
              {DISCOVERY_LABELS[playerState.discovery]}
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
                ✦ SHINY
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
                  <span>MEUS POKÉMON DESTA ESPÉCIE</span>
                  <strong>
                    {ownedCount} registro{ownedCount === 1 ? '' : 's'} →
                  </strong>
                </a>
              ) : (
                <div className="pds-owned-link is-empty" aria-disabled="true">
                  <span>MEUS POKÉMON DESTA ESPÉCIE</span>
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
              {activeRecord.evolutionTree ? (
                <div className="pds-evo">
                  <EvolutionBranch node={activeRecord.evolutionTree} root />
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
