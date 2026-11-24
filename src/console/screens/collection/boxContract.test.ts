import { describe, expect, it } from 'vitest';
import reexport from '../../../features/collection/OwnedPokemonCollectionPage.tsx?raw';
import page from '../../../features/collection/OwnedPokemonCollectionPageReal.tsx?raw';
import main from '../../../main.tsx?raw';
import filters from './BoxFilters.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre estes CSS).
const ownCss = import.meta.glob(['./box-screen.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = ownCss['./box-screen.css'] ?? '';

const uatCss = import.meta.glob(['../../../styles/player-portal-uat-polish.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const uat = uatCss['../../../styles/player-portal-uat-polish.css'] ?? '';

// Todos os .ts/.tsx de src e o index.html como texto: ninguém importa os CSS apagados da Box.
const sources = {
  ...(import.meta.glob(['../../../**/*.{ts,tsx}', '!../../../**/*.test.{ts,tsx}'], {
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
  '../../../features/collection/owned-pokemon-collection.css',
  '../../../features/collection/owned-pokemon-filters.css',
  '../../../features/collection/owned-pokemon-collection-v2.css',
  '../../../features/collection/owned-pokemon-context-filter.css',
  '../../../features/collection/owned-pokemon-collection-dex-scale.css',
]);

const DELETED_NAMES = [
  'owned-pokemon-collection.css',
  'owned-pokemon-filters.css',
  'owned-pokemon-collection-v2.css',
  'owned-pokemon-context-filter.css',
  'owned-pokemon-collection-dex-scale.css',
];

describe('Box como tela do console', () => {
  it('mantém o arquivo, o export e o motor', () => {
    expect(reexport).toContain('OwnedPokemonCollectionPage');
    expect(page).toContain('export function OwnedPokemonCollectionPage()');
    expect(page).toContain('useOwnedPokemonCollection');
    expect(page).toContain('createOwnedPokemonView');
    expect(page).toContain('applyCollectionFilters');
    expect(page).toContain('blocksLastTeamMemberBoxMove');
    expect(page).toContain('movePlayerPortalPokemon');
    expect(page).toContain('rememberCollectionFilters');
    expect(page).toContain('collection.replacePokemon(result.pokemon)');
  });

  it('a busca tira acentos com o escape visível (não com marcas invisíveis no código)', () => {
    expect(page).toContain(".replace(/[\\u0300-\\u036f]/g, '')");
    expect(page).not.toMatch(/[\u0300-\u036f]/);
  });

  it('links e contexto da Pokédex como hoje', () => {
    expect(page).toContain('href={`/pokemon/${');
    expect(page).toContain('href="/team"');
    expect(page).toContain("get('species')");
    expect(page).toContain('VINDO DA POKÉDEX');
    expect(page).toContain('VER TODA A COLEÇÃO');
    expect(page).toContain('window.history.replaceState(');
    expect(page).toContain("rememberHubDestination('/pokemon')");
  });

  it('mesmas mensagens de mover, desfazer e regra do último membro', () => {
    for (const text of [
      'O Time precisa manter pelo menos um Pokémon ativo.',
      'Esse já é o local atual do Pokémon.',
      'Salvando nova posição…',
      'Sua sessão expirou. Abra o Hub novamente pelo acesso oficial.',
      'Não foi possível salvar a posição agora. A coleção não foi alterada.',
      'Desfazendo a última mudança de',
      'Última mudança desfeita.',
      'Não foi possível desfazer a última mudança.',
      'DESFAZER',
      'Nenhum Pokémon encontrado.',
      'Ajuste a busca ou os filtros da coleção.',
      'Abra o Hub pelo acesso oficial do seu treinador.',
      'Não foi possível consultar a coleção autoritativa agora.',
    ]) {
      expect(page).toContain(text);
    }
    expect(page).not.toContain('EDITAR TIME');
  });

  it('console: escolha RESUMO/MOVER, memória da tela, busca fora do cursor, sem modal nem window.scrollY', () => {
    expect(page).toContain('<ChooseMenu');
    expect(page).toContain("'RESUMO'");
    expect(page).toContain("'MOVER'");
    expect(page).toContain("'CANCELAR'");
    expect(page).toContain('MOVER PARA ONDE?');
    expect(page).toContain('useConsoleRoute');
    expect(page).toContain('rememberScreenItem(');
    expect(page).toContain('readScreenScroll(');
    expect(page).toContain('shrinkTo(');
    expect(page).toContain("kind: 'grow'");
    expect(page).toContain('data-cursor-adjust="x"');
    expect(page).toContain('type="search"');
    expect(page).toContain('assetRole="pixel"');
    expect(page).toContain('POKÉ`');
    expect(page).not.toContain('window.scrollY');
    expect(page).not.toContain('window.scrollTo');
    expect(page).not.toContain('HubModuleHeader');
    expect(page + filters).not.toContain('<dialog');
    expect(page + filters).not.toContain('aria-modal');
    expect(page + filters).not.toContain('<select');
    expect(filters).toContain('data-cursor-adjust="x"');
    expect(filters).toContain('data-console-back');
    for (const label of ['LOCAL', 'SHINY', 'ORDENAR', 'LIMPAR', 'No Time', 'Na Box', 'Somente shiny', 'Não shiny', 'Nº da Pokédex', 'Nome A—Z', 'Nível ↓', 'Nível ↑']) {
      expect(filters).toContain(label);
    }
  });

  it('MOVER a partir de TODOS: a troca de aba não apaga o "selecionado" e o cursor volta depois do contexto', () => {
    expect(page).toMatch(
      /const startMove[\s\S]*?chooseTab\(tabOf\(candidate\), \{ focus: false, keepMessage: true \}\)[\s\S]*?setOrganizerMessage\(`\$\{candidate\.nickname\} selecionado/,
    );
    expect(page).toContain('tabChangeClearsMessage(');
    expect(page).toMatch(/const clearSpeciesContext[\s\S]*?pendingFocusRef\.current = \['\.box-filters-key'/);
    expect(page).toMatch(/view === 'filters'\) \{\s*return \(\s*<section ref=\{sectionRef\}/);
  });

  it('apaga o CSS antigo da Box e ninguém mais importa esses arquivos', () => {
    expect(Object.keys(deletedFiles)).toEqual([]);
    for (const [file, text] of Object.entries(sources)) {
      for (const name of DELETED_NAMES) {
        if (text.includes(name)) throw new Error(`${file} ainda cita ${name}`);
      }
    }
    expect(main).not.toContain('owned-pokemon-context-filter');
    expect(uat.length).toBeGreaterThan(0);
    expect(uat).not.toMatch(/\.owned-/);
  });

  it('CSS da Box segue a DA: sem desfoque nem degradê, nada abaixo de 9px, movimento reduzido', () => {
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toMatch(/blur\(|backdrop-filter|gradient\(/);
    expect(css).not.toMatch(/font-size:\s*[1-8]px/);
    expect(css).not.toMatch(/font:\s*[1-8]px/);
    // rem/em também: nada abaixo de 9px (base 16px)
    for (const match of css.matchAll(/font(?:-size)?:\s*(?:[a-z-]+\s+)*([\d.]+)(r?em)\b/g)) {
      expect(Number(match[1]) * 16, match[0]).toBeGreaterThanOrEqual(9);
    }
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('#ffe3a3');
    expect(css).toMatch(/steps\(/);
    expect(css).toMatch(/\.box-search-field\s*\{[^}]*font: 16px/);
  });
});
