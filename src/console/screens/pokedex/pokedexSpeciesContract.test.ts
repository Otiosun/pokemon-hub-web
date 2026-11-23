import { describe, expect, it } from 'vitest';
import app from '../../../App.tsx?raw';
import page from '../../../features/pokedex/PokedexSpeciesPage.tsx?raw';
import main from '../../../main.tsx?raw';
import hintsSource from '../../consoleHints.tsx?raw';
import stage from './SpeciesStage.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre os CSS de src).
const ownCss = import.meta.glob(
  ['./pokedex-species.css', '../../../features/asset-lab/generations-viewer.css'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
) as Record<string, string>;
const css = ownCss['./pokedex-species.css'] ?? '';

const mixedCss = import.meta.glob(
  ['../../../pokedex-qa-fixes.css', '../../../styles/player-portal-uat-polish.css'],
  {
    query: '?raw',
    import: 'default',
    eager: true,
  },
) as Record<string, string>;

// Todos os fontes de src (e o index.html) como texto, para provar que ninguém importa os CSS apagados.
const sources = {
  ...(import.meta.glob(['../../../**/*.{ts,tsx,css}', '!../../../**/*.test.{ts,tsx}'], {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
  ...(import.meta.glob('../../../../index.html', {
    query: '?raw',
    import: 'default',
    eager: true,
  }) as Record<string, string>),
};

// Sem `eager`, o glob só lista os arquivos que existem.
const deletedFiles = import.meta.glob([
  '../../../features/pokedex/pokedex-index.css',
  '../../../features/pokedex/pokedex-species.css',
  '../../../features/pokedex/pokedex-species-review-polish.css',
  '../../../features/pokedex/pokemon-asset-integration.css',
  '../../../features/pokedex/pokedex-species-polish.css',
  '../../../features/pokedex/pokedex-species-research.css',
]);

const DELETED_NAMES = [
  'features/pokedex/pokedex-index.css',
  './pokedex-index.css',
  './pokedex-species.css',
  'pokedex-species-review-polish.css',
  'pokemon-asset-integration.css',
  'pokedex-species-polish.css',
  'pokedex-species-research.css',
];

describe('ficha da espécie como tela do console', () => {
  it('mantém o motor, as rotas e o export', () => {
    expect(page).toContain('export function PokedexSpeciesPage({ dex }: { dex: number })');
    for (const needle of [
      'shinySeenCount',
      'usePlayerPortalPokedex',
      'getAuthoritativePokedexSpeciesState',
      'useOwnedPokemonCollection',
      'loadPokedexSpeciesRuntime',
      'getCachedPokedexSpeciesRuntime',
      'getPokemon3dCapability',
      'readPokedexVisualPreference',
      'rememberPokedexVisualPreference',
      'warmSpecies3d',
      '/pokemon?species=',
      'pokedex-species-side-nav',
    ]) {
      expect(page + stage).toContain(needle);
    }
    expect(page + stage).toContain('GenerationsPokemonViewer');
    expect(page + stage).toContain('assetRole="pixel-animated"');
    expect(page).not.toContain('speciesPlayerStatePreview');
    expect(page).not.toContain('researchLevel');
  });

  it('anterior/próximo ficam dentro de .pokedex-species-side-nav (o App troca o histórico por causa dela)', () => {
    expect(stage).toMatch(/<nav[^>]*className="pokedex-species-side-nav"/);
    expect(app).toContain(
      "anchor.closest('.pokedex-species-side-nav, .dex-nav, .owned-pokemon-side-nav')",
    );
  });

  it('o palco é o item do cursor com ◀▶▲▼ e começa com ele', () => {
    expect(stage).toContain('data-cursor-adjust="xy"');
    expect(stage).toContain('stageKeyAction');
    expect(page).toContain('focusCursor');
    // B sobe ao índice (volta no histórico quando o índice está atrás; sem ele, troca para /pokedex)
    expect(page).toContain(
      '<a className="pds-up" href="/pokedex" data-nav-mode="up" data-console-back="">',
    );
    expect(page).toContain('useConsoleRoute');
    expect(page).toContain('minis:');
    // no celular ficam A e B: as setas (◀ ▶ e ▲ ▼) são dicas do direcional e saem primeiro
    expect(hintsSource).toContain("new Set(['✚', '◀ ▶', '▲ ▼'])");
  });

  it('mesmas frases de estado, do 3D e do registro', () => {
    for (const line of [
      'CARREGANDO SEU REGISTRO',
      'Sincronizando sua Pokédex.',
      'ABRA SEU HUB PELO WHATSAPP',
      'Use /site para acessar a Pokédex vinculada ao seu treinador.',
      'NÃO FOI POSSÍVEL CARREGAR SEU REGISTRO',
      'Tente novamente em instantes.',
      'Registro não identificado',
      'REGISTRO DE JORNADA',
      'Ainda não encontrado',
      'MEUS POKÉMON DESTA ESPÉCIE',
      'LINHA EVOLUTIVA',
      'FORMAS REGISTRADAS',
      'VARIANTE SHINY',
      'Variante shiny ainda não registrada',
      'Histórico shiny ainda não disponível nesta versão do Hub',
    ]) {
      expect(page + stage).toContain(line);
    }
    for (const line of [
      'PREPARANDO MODELO 3D',
      'MODELO 3D INDISPONÍVEL',
      'NÃO FOI POSSÍVEL ABRIR O MODELO 3D',
      'TENTAR NOVAMENTE',
      'VER 2D',
      'ARRASTE PARA GIRAR',
    ]) {
      expect(stage).toContain(line);
    }
    expect(page).toContain('RotomDialog');
  });

  it('cartões da evolução e vizinhos usam /pokedex/NNN (3 dígitos)', () => {
    expect(page + stage).toContain("padStart(3, '0')");
    expect(page).toContain('href={speciesHref(');
  });

  it('desconhecido não vaza nome nem tipos para o palco ou o LCD', () => {
    expect(page).toContain('speciesLcd');
    // o palco recebe o nome só quando a espécie foi descoberta
    expect(page).toContain("name={discovered ? displayName : ''}");
  });

  it('apaga o CSS antigo da ficha e ninguém mais importa esses arquivos', () => {
    expect(Object.keys(deletedFiles)).toEqual([]);
    expect(main).not.toContain('pokedex-species-review-polish.css');
    expect(main).not.toContain('pokemon-asset-integration.css');
    for (const [file, text] of Object.entries(sources)) {
      for (const name of DELETED_NAMES) {
        if (text.includes(name)) throw new Error(`${file} ainda cita ${name}`);
      }
    }
  });

  it('dos CSS mistos sai só o que é da Pokédex (o MENU antigo fica)', () => {
    const qa = mixedCss['../../../pokedex-qa-fixes.css'] ?? '';
    const uat = mixedCss['../../../styles/player-portal-uat-polish.css'] ?? '';
    expect(qa.length).toBeGreaterThan(0);
    expect(uat.length).toBeGreaterThan(0);
    for (const text of [qa, uat]) {
      expect(text).not.toMatch(/\.pokedex-|\.dex-page/);
    }
    expect(qa).toContain('.hub-menu-trigger');
    expect(uat).toContain('.owned-pokemon-page-v2');
    expect(uat).toContain('.champion-store-page');
  });

  it('CSS da ficha segue a DA: palco céu/chão, pixel, sem desfoque, movimento reduzido', () => {
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toMatch(/blur\(|backdrop-filter/);
    expect(css).toContain('image-rendering: pixelated');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('#cdeef0 0 62%, #a9d482 62%');
    expect(css).toMatch(/steps\(/);
  });
});
