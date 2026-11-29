import { describe, expect, it } from 'vitest';
import hubNavigationSource from '../components/HubNavigation.tsx?raw';
import consoleShellSource from '../console/ConsoleShell.tsx?raw';
import viewerSource from '../features/asset-lab/GenerationsPokemonViewer.tsx?raw';
import collectionPageSource from '../features/collection/OwnedPokemonCollectionPage.tsx?raw';
import ownedDetailSource from '../features/collection/OwnedPokemonDetailPageReal.tsx?raw';
import pokedexIndexSource from '../features/pokedex/PokedexIndexPage.tsx?raw';
import pokedexSpeciesSource from '../features/pokedex/PokedexSpeciesPage.tsx?raw';
import teamPageSource from '../features/team/TeamPage.tsx?raw';

const teamModules = import.meta.glob('../features/team/*');

const PLAYER_FACING_TECHNICAL_MARKERS = [
  'SEM MUTAÇÃO LOCAL',
  'SALVAR COM API',
  'APLICAR COM API',
  'Requer API do RPG',
  'API PENDENTE',
  'ORDEM NÃO SALVA',
  'PRÉVIA LOCAL',
  'TROCA EM PRÉVIA',
  'Nenhuma mudança é aplicada localmente',
  'regras reais do RPG',
  'Abrir build de',
] as const;

describe('player-facing product integrity', () => {
  it('does not expose backend, integration or dev vocabulary in Team surfaces', () => {
    const playerFacingSource = [teamPageSource, collectionPageSource, ownedDetailSource].join('\n');

    for (const marker of PLAYER_FACING_TECHNICAL_MARKERS) {
      expect(playerFacingSource).not.toContain(marker);
    }
  });

  it('does not keep local-only Team mutation state without a real mutation contract', () => {
    expect(teamPageSource).not.toContain('rememberTeamDraftOrder');
    expect(teamPageSource).not.toContain('editingSlot');
    expect(teamPageSource).not.toContain('team-picker');
    expect(ownedDetailSource).not.toContain('readTeamDraftOrder');
    expect(Object.keys(teamModules)).not.toContain('../features/team/teamSession.ts');
    expect(Object.keys(teamModules)).not.toContain('../features/team/teamSession.test.ts');
    expect(Object.keys(teamModules)).not.toContain('../features/team/team-picker.css');
  });

  it('does not promise Team editing from Box before mutation is real', () => {
    expect(collectionPageSource).not.toContain('EDITAR TIME');
  });

  it('does not let preview-only Pokedex state reach player-facing surfaces', () => {
    const pokedexSource = [pokedexIndexSource, pokedexSpeciesSource].join('\n');

    expect(pokedexSource).not.toContain('speciesPlayerStatePreview');
    expect(pokedexSource).not.toContain('researchLevel');
    expect(pokedexSource).toContain('usePlayerPortalPokedex');
    expect(pokedexSource).toContain('shinySeenCount');
  });

  it('paints the loaded 3D model before announcing the viewer as ready', () => {
    const firstPaint = viewerSource.indexOf(
      'activeRuntime.renderer.render(activeRuntime.scene, activeRuntime.camera);',
    );
    const readySignal = viewerSource.indexOf("setViewerState('ready');", firstPaint);

    expect(firstPaint).toBeGreaterThan(-1);
    expect(readySignal).toBeGreaterThan(firstPaint);
  });

  it('mounts the global menu on the console START key and keeps HubMenuTrigger for the owned-Pokémon stage', () => {
    expect(hubNavigationSource).toContain('export function HubMenuTrigger()');
    expect(hubNavigationSource).not.toContain('className="hub-menu-chrome"');
    expect(hubNavigationSource).toContain('className="hub-menu-trigger"');
    expect(consoleShellSource).toContain('aria-label="START: abre o menu"');
    expect(consoleShellSource).toMatch(/case 'start':\s+openMenuAt\('main'\);/);
  });

  it('keeps the global menu reachable in the immersive owned-Pokémon stage', () => {
    expect(ownedDetailSource).toContain('className="owned-detail-stage-actions"');
    expect(ownedDetailSource).toContain('<HubMenuTrigger />');
  });
});
