import { lazy, startTransition, Suspense, type ReactNode, useEffect, useState } from 'react';
import { HubNavigation } from './components/HubNavigation';
import { ConsoleShell } from './console/ConsoleShell';
import { NotFoundScreen } from './console/screens/NotFoundScreen';
import { type LoadingModule, RouteLoading } from './console/screens/RouteLoading';
import { rememberPokedexIndexScroll } from './features/pokedex/pokedexIndexSession';
import { ChampionStorePage } from './features/store/ChampionStorePage';
import {
  hubSectionForPath,
  readHubDestinations,
  rememberHubDestination,
  shouldTraverseBackForUp,
  type HubDestinations,
  type HubSection,
} from './navigation/hubNavigationSession';
import { resolveProductRoute } from './navigation/productIntegrity';
import { preloadProductRoute } from './navigation/productRoutePreload';
import { usePlayerPortalBrowserSession } from './player-api/playerPortalBrowserSession';
import { currentPremiumManualUiMode } from './player-api/premiumManualUiMode';

const JourneyPage = lazy(() =>
  import('./features/journey/JourneyPage').then((module) => ({ default: module.JourneyPage })),
);
const PokedexIndexPage = lazy(() =>
  import('./features/pokedex/PokedexIndexPage').then((module) => ({ default: module.PokedexIndexPage })),
);
const PokedexSpeciesPage = lazy(() =>
  import('./features/pokedex/PokedexSpeciesPage').then((module) => ({ default: module.PokedexSpeciesPage })),
);
const OwnedPokemonCollectionPage = lazy(() =>
  import('./features/collection/OwnedPokemonCollectionPage').then((module) => ({ default: module.OwnedPokemonCollectionPage })),
);
const OwnedPokemonDetailPage = lazy(() =>
  import('./features/collection/OwnedPokemonDetailPage').then((module) => ({ default: module.OwnedPokemonDetailPage })),
);
const TeamPage = lazy(() =>
  import('./features/team/TeamPage').then((module) => ({ default: module.TeamPage })),
);
const InventoryPage = lazy(() =>
  import('./features/inventory/InventoryPage').then((module) => ({ default: module.InventoryPage })),
);
const BenefitsPage = lazy(() =>
  import('./features/benefits/BenefitsPage').then((module) => ({ default: module.BenefitsPage })),
);
const SystemsPage = lazy(() =>
  import('./features/systems/SystemsPage').then((module) => ({ default: module.SystemsPage })),
);
const ProfessionsPage = lazy(() =>
  import('./features/systems/SystemsPage').then((module) => ({ default: module.ProfessionsPage })),
);
const ProgressionPage = lazy(() =>
  import('./features/systems/SystemsPage').then((module) => ({ default: module.ProgressionPage })),
);
const TrainingPage = lazy(() =>
  import('./features/systems/SystemsPage').then((module) => ({ default: module.TrainingPage })),
);
const AdminPage = lazy(() =>
  import('./features/admin/AdminPage').then((module) => ({ default: module.AdminPage })),
);
const AdminPremiumStagingPage = lazy(() =>
  import('./features/admin/AdminPremiumStagingPage').then((module) => ({ default: module.AdminPremiumStagingPage })),
);
const AdminPlayersPage = lazy(() =>
  import('./features/admin/AdminPlayersPage').then((module) => ({ default: module.AdminPlayersPage })),
);
const AdminPlayerDetailPage = lazy(() =>
  import('./features/admin/AdminPlayerDetailPage').then((module) => ({ default: module.AdminPlayerDetailPage })),
);
const AdminBatchRewardsPage = lazy(() =>
  import('./features/admin/AdminBatchRewardsPage').then((module) => ({ default: module.AdminBatchRewardsPage })),
);
const AdminTeamPage = lazy(() =>
  import('./features/admin/AdminTeamPage').then((module) => ({ default: module.AdminTeamPage })),
);
const AdminContentPage = lazy(() =>
  import('./features/admin/AdminContentPage').then((module) => ({ default: module.AdminContentPage })),
);
const AdminAuditPage = lazy(() =>
  import('./features/admin/AdminAuditPage').then((module) => ({ default: module.AdminAuditPage })),
);
const AdminGuidePage = lazy(() =>
  import('./features/admin/AdminGuidePage').then((module) => ({ default: module.AdminGuidePage })),
);

const SECTION_ROOTS: Record<HubSection, string> = {
  journey: '/jornada',
  pokedex: '/pokedex',
  box: '/pokemon',
  store: '/champion-store',
};

type HubHistoryState = {
  hubSection?: HubSection;
  hubParent?: string;
  hubParentInHistory?: boolean;
};

type FallbackModule = LoadingModule;

function HubFrame({
  path,
  active,
  destinations,
  children,
}: {
  path: string;
  active: HubSection | null;
  destinations: HubDestinations;
  children: ReactNode;
}) {
  // O ADM (Central do Professor) desenha a própria mesa fora do console; o resto do Hub vive dentro dele.
  if (window.location.pathname.startsWith('/admin')) {
    return (
      <HubNavigation active={active} destinations={destinations}>
        {children}
      </HubNavigation>
    );
  }
  return (
    <HubNavigation active={active} destinations={destinations}>
      <ConsoleShell section={active} path={path}>
        {children}
      </ConsoleShell>
    </HubNavigation>
  );
}

// Carregando e 404 são telas do console (DA §5 "Estados"); data-hub-fallback e aria-busy moram nelas.
function RouteFallback({ label, module }: { label: string; module: FallbackModule }) {
  return <RouteLoading label={label} module={module} />;
}

function ProductNotFound({ path, destinations }: { path: string; destinations: HubDestinations }) {
  return (
    <HubFrame path={path} active={null} destinations={destinations}>
      <NotFoundScreen />
    </HubFrame>
  );
}

function getPath() {
  const rawPath = window.location.pathname === '/' ? '/jornada' : window.location.pathname;
  const resolution = resolveProductRoute(rawPath);
  if (resolution.kind === 'redirect') {
    const nextLocation = `${resolution.to}${window.location.search}${window.location.hash}`;
    window.history.replaceState(window.history.state, '', nextLocation);
    return resolution.to;
  }
  return rawPath;
}

function getHubLocation() {
  return `${window.location.pathname}${window.location.search}`;
}

function getPokemonRouteSlug(path: string) {
  return path.split('/').filter(Boolean).at(-1) ?? '';
}

function isOwnedPokemonInstancePath(path: string) {
  return path.startsWith('/pokemon/') && resolveProductRoute(path).kind === 'route';
}

function getPokedexDex(path: string) {
  const raw = path.split('/').filter(Boolean)[1] ?? '1';
  return Number.parseInt(raw, 10);
}

function getAdminPlayerId(path: string) {
  return path.split('/').filter(Boolean)[2] ?? '';
}

function resetRecordViewport() {
  requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: 'auto' }));
}

function isRecordPath(path: string) {
  return path.startsWith('/pokemon/') || path.startsWith('/pokedex/');
}

function isPokedexIndexPath(path: string) {
  return path === '/pokedex' || path === '/pokedex/';
}

function usesSiblingHistoryReplacement(anchor: HTMLAnchorElement) {
  return Boolean(anchor.closest('.pokedex-species-side-nav, .dex-nav, .owned-pokemon-side-nav'));
}

function explicitParentForNavigation(anchor: HTMLAnchorElement) {
  const raw = anchor.dataset.hubParent;
  if (!raw?.startsWith('/')) return undefined;
  const parent = new URL(raw, window.location.origin);
  if (parent.origin !== window.location.origin) return undefined;
  return `${parent.pathname}${parent.search}${parent.hash}`;
}

function rootForPath(path: string) {
  const section = hubSectionForPath(path);
  return section ? SECTION_ROOTS[section] : null;
}

function parentForNavigation(currentPath: string, currentSearch: string, destinationPath: string) {
  const currentSection = hubSectionForPath(currentPath);
  const destinationSection = hubSectionForPath(destinationPath);
  const currentRoot = rootForPath(currentPath);
  const normalizedCurrent = currentPath.replace(/\/$/, '');

  if (
    isOwnedPokemonInstancePath(destinationPath) &&
    currentSection === 'box' &&
    (normalizedCurrent === '/pokemon' || normalizedCurrent === '/team')
  ) {
    return `${normalizedCurrent}${currentSearch}`;
  }

  if (!destinationSection || currentSection !== destinationSection) return undefined;
  const destinationRoot = SECTION_ROOTS[destinationSection];
  if (destinationPath === destinationRoot || destinationPath === `${destinationRoot}/`) return undefined;
  if (currentRoot === normalizedCurrent) {
    return `${normalizedCurrent}${currentSearch}`;
  }
  return undefined;
}

function stateForPrimaryDestination(destinationPath: string): HubHistoryState {
  const destinationSection = hubSectionForPath(destinationPath);
  if (!destinationSection) return {};
  const destinationRoot = SECTION_ROOTS[destinationSection];
  const isRoot = destinationPath === destinationRoot || destinationPath === `${destinationRoot}/`;
  return {
    hubSection: destinationSection,
    ...(!isRoot ? { hubParent: destinationRoot } : {}),
  };
}

function warmAnchorTarget(target: EventTarget | null) {
  if (!(target instanceof Element)) return;
  const anchor = target.closest('a[href]');
  if (!(anchor instanceof HTMLAnchorElement)) return;
  if (anchor.target && anchor.target !== '_self') return;
  if (anchor.hasAttribute('download')) return;

  const destination = new URL(anchor.href, window.location.href);
  if (destination.origin !== window.location.origin) return;

  const pending = preloadProductRoute(destination.pathname);
  if (pending) void pending.catch(() => undefined);
}

export function App() {
  const [path, setPath] = useState(getPath);
  const [hubDestinations, setHubDestinations] = useState(readHubDestinations);
  const playerPortalSession = usePlayerPortalBrowserSession();

  useEffect(() => {
    if (window.location.pathname === '/') {
      window.history.replaceState({ hubSection: 'journey' } satisfies HubHistoryState, '', '/jornada');
    }

    const initialSection = hubSectionForPath(window.location.pathname);
    const existing = (window.history.state ?? {}) as HubHistoryState;
    if (initialSection && !existing.hubSection) {
      const root = SECTION_ROOTS[initialSection];
      const currentPath = window.location.pathname;
      const isRoot = currentPath === root || currentPath === `${root}/`;
      window.history.replaceState(
        {
          ...existing,
          hubSection: initialSection,
          ...(!isRoot ? { hubParent: root } : {}),
        },
        '',
        window.location.href,
      );
    }
    setHubDestinations(rememberHubDestination(getHubLocation()));
  }, []);

  useEffect(() => {
    if (isRecordPath(path)) {
      resetRecordViewport();
    } else if (!isPokedexIndexPath(path)) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [path]);

  useEffect(() => {
    const onPopState = () => {
      window.dispatchEvent(new CustomEvent('pokemon-beyond:navigation', { detail: { kind: 'pop' } }));
      const nextPath = getPath();
      const remembered = rememberHubDestination(getHubLocation());
      startTransition(() => {
        setPath(nextPath);
        setHubDestinations(remembered);
      });
    };

    const onDocumentPreloadIntent = (event: Event) => {
      warmAnchorTarget(event.target);
    };

    const onDocumentClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      ) {
        return;
      }

      const target = event.target;
      if (!(target instanceof Element)) return;
      const anchor = target.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.target && anchor.target !== '_self') return;
      if (anchor.hasAttribute('download')) return;

      const destination = new URL(anchor.href, window.location.href);
      if (destination.origin !== window.location.origin) return;

      const resolution = resolveProductRoute(destination.pathname);
      if (resolution.kind === 'redirect') {
        destination.pathname = resolution.to;
      }

      const currentPath = window.location.pathname;
      const sameDocumentHash =
        destination.pathname === currentPath &&
        destination.search === window.location.search &&
        Boolean(destination.hash) &&
        destination.hash !== window.location.hash;
      if (sameDocumentHash) return;

      const sameDestination =
        destination.pathname === currentPath &&
        destination.search === window.location.search &&
        destination.hash === window.location.hash;

      if (sameDestination) {
        event.preventDefault();
        return;
      }

      if (isPokedexIndexPath(currentPath)) {
        rememberPokedexIndexScroll(window.scrollY);
      }

      event.preventDefault();
      const nextLocation = `${destination.pathname}${destination.search}${destination.hash}`;
      const historyState = (window.history.state ?? {}) as HubHistoryState;
      const isPrimaryNavigation = Boolean(anchor.dataset.hubPrimary);
      let navigationKind: 'push' | 'replace' | 'up' = 'push';

      if (anchor.dataset.navMode === 'up') {
        if (
          shouldTraverseBackForUp(
            historyState.hubParent,
            historyState.hubParentInHistory,
            nextLocation,
          )
        ) {
          window.history.back();
          return;
        }
        const destinationSection = hubSectionForPath(destination.pathname);
        const nextState: HubHistoryState = destinationSection ? { hubSection: destinationSection } : {};
        window.history.replaceState(nextState, '', nextLocation);
        navigationKind = 'up';
      } else if (isPrimaryNavigation) {
        window.history.replaceState(stateForPrimaryDestination(destination.pathname), '', nextLocation);
        navigationKind = 'replace';
      } else if (usesSiblingHistoryReplacement(anchor)) {
        window.history.replaceState(historyState, '', nextLocation);
        navigationKind = 'replace';
      } else {
        const destinationSection = hubSectionForPath(destination.pathname);
        const parent =
          explicitParentForNavigation(anchor) ??
          parentForNavigation(currentPath, window.location.search, destination.pathname);
        const nextState: HubHistoryState = {
          ...(destinationSection ? { hubSection: destinationSection } : {}),
          ...(parent ? { hubParent: parent, hubParentInHistory: true } : {}),
        };
        window.history.pushState(nextState, '', nextLocation);
      }

      window.dispatchEvent(
        new CustomEvent('pokemon-beyond:navigation', { detail: { kind: navigationKind } }),
      );
      const remembered = rememberHubDestination(`${destination.pathname}${destination.search}`);
      startTransition(() => {
        setPath(destination.pathname);
        setHubDestinations(remembered);
      });
    };

    window.addEventListener('popstate', onPopState);
    document.addEventListener('pointerover', onDocumentPreloadIntent);
    document.addEventListener('pointerdown', onDocumentPreloadIntent);
    document.addEventListener('focusin', onDocumentPreloadIntent);
    document.addEventListener('click', onDocumentClick);
    return () => {
      window.removeEventListener('popstate', onPopState);
      document.removeEventListener('pointerover', onDocumentPreloadIntent);
      document.removeEventListener('pointerdown', onDocumentPreloadIntent);
      document.removeEventListener('focusin', onDocumentPreloadIntent);
      document.removeEventListener('click', onDocumentClick);
    };
  }, []);

  if (
    (path === '/admin/premium' || path === '/admin/premium/') &&
    currentPremiumManualUiMode() !== null
  ) {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO CENTRAL PREMIUM" />}>
          <AdminPremiumStagingPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/admin/guia' || path === '/admin/guia/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO MANUAL DO ADM" />}>
          <AdminGuidePage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/admin/audit' || path === '/admin/audit/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO AUDITORIA" />}>
          <AdminAuditPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/admin/content' || path === '/admin/content/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO CONTEÚDO" />}>
          <AdminContentPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/admin/team' || path === '/admin/team/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO EQUIPE ADMINISTRATIVA" />}>
          <AdminTeamPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/admin/rewards' || path === '/admin/rewards/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO RECOMPENSAS EM MASSA" />}>
          <AdminBatchRewardsPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/admin/players' || path === '/admin/players/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO PLAYER 360" />}>
          <AdminPlayersPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (
    /^\/admin\/players\/[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\/?$/i.test(
      path,
    )
  ) {
    const playerId = getAdminPlayerId(path);
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO FICHA OPERACIONAL" />}>
          <AdminPlayerDetailPage key={playerId} playerId={playerId} />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/admin' || path === '/admin/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="VALIDANDO CENTRAL ADM" />}>
          <AdminPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/sistemas/profissoes' || path === '/sistemas/profissoes/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO PROFISSÕES" />}>
          <ProfessionsPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/sistemas/progressao' || path === '/sistemas/progressao/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO PROGRESSÃO" />}>
          <ProgressionPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/sistemas/treinamentos' || path === '/sistemas/treinamentos/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO TREINAMENTOS" />}>
          <TrainingPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/sistemas' || path === '/sistemas/') {
    return (
      <HubFrame path={path} active={null} destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO SISTEMAS" />}>
          <SystemsPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/champion-store' || path === '/champion-store/') {
    return (
      <HubFrame path={path} active="store" destinations={hubDestinations}>
        <ChampionStorePage />
      </HubFrame>
    );
  }

  if (path === '/jornada/beneficios' || path === '/jornada/beneficios/') {
    return (
      <HubFrame path={path} active="journey" destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="CONSULTANDO BENEFÍCIOS" />}>
          <BenefitsPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/jornada/inventario' || path === '/jornada/inventario/') {
    return (
      <HubFrame path={path} active="journey" destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="ABRINDO INVENTÁRIO" />}>
          <InventoryPage />
        </Suspense>
      </HubFrame>
    );
  }

  if (path === '/jornada' || path === '/jornada/') {
    return (
      <HubFrame path={path} active="journey" destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="journey" label="RETOMANDO JORNADA" />}>
          <JourneyPage playerPortalSession={playerPortalSession} />
        </Suspense>
      </HubFrame>
    );
  }
  if (path === '/pokemon' || path === '/pokemon/') {
    return (
      <HubFrame path={path} active="box" destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="box" label="ABRINDO BOX" />}>
          <OwnedPokemonCollectionPage />
        </Suspense>
      </HubFrame>
    );
  }
  if (path === '/team' || path === '/team/') {
    return (
      <HubFrame path={path} active="box" destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="box" label="ABRINDO TIME" />}>
          <TeamPage playerPortalSession={playerPortalSession} />
        </Suspense>
      </HubFrame>
    );
  }
  if (isOwnedPokemonInstancePath(path)) {
    const historyState = (window.history.state ?? {}) as HubHistoryState;
    const instanceId = getPokemonRouteSlug(path);
    return (
      <HubFrame path={path} active="box" destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="box" label="ABRINDO POKÉMON" />}>
          <OwnedPokemonDetailPage
            key={instanceId}
            instanceId={instanceId}
            returnHref={historyState.hubParent ?? '/pokemon'}
          />
        </Suspense>
      </HubFrame>
    );
  }
  if (path.startsWith('/pokedex/') && resolveProductRoute(path).kind === 'route') {
    return (
      <HubFrame path={path} active="pokedex" destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="pokedex" label="ABRINDO REGISTRO" />}>
          <PokedexSpeciesPage dex={getPokedexDex(path)} />
        </Suspense>
      </HubFrame>
    );
  }
  if (path === '/pokedex' || path === '/pokedex/') {
    return (
      <HubFrame path={path} active="pokedex" destinations={hubDestinations}>
        <Suspense fallback={<RouteFallback module="pokedex" label="PREPARANDO ÍNDICE" />}>
          <PokedexIndexPage />
        </Suspense>
      </HubFrame>
    );
  }

  return <ProductNotFound path={path} destinations={hubDestinations} />;
}
