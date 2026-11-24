import { describe, expect, it } from 'vitest';
import page from '../../../features/team/TeamPage.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre os CSS de src/console).
const ownCss = import.meta.glob(['./team-screen.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = ownCss['./team-screen.css'] ?? '';

// Todos os .ts/.tsx de src e o index.html como texto: ninguém importa o CSS apagado do Time.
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
const deletedFiles = import.meta.glob(['../../../features/team/team-page.css']);

const FORBIDDEN_MARKERS = [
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
  'rememberTeamDraftOrder',
  'editingSlot',
  'team-picker',
];

describe('Time como tela do console', () => {
  it('mantém o arquivo, o export, as props e o motor', () => {
    expect(page).toContain('export function TeamPage({ playerPortalSession }: TeamPageProps)');
    expect(page).toContain('playerPortalSession: PlayerPortalBrowserSessionState');
    expect(page).toContain("playerPortalSession.status === 'loading'");
    for (const engine of [
      'useOwnedPokemonCollection',
      'createOwnedPokemonView',
      'movePlayerPortalPokemon({ pokemonInstanceId, target })',
      'collection.replacePokemon(result.pokemon)',
      'blocksLastTeamMemberBoxMove',
      'firstFreeBoxTarget(pokemon)',
    ]) {
      expect(page).toContain(engine);
    }
    // A regra mora em teamView.ts (testada lá), não copiada na página.
    expect(page).not.toContain('function firstFreeBoxTarget');
  });

  it('nenhum marcador proibido', () => {
    for (const marker of FORBIDDEN_MARKERS) expect(page).not.toContain(marker);
  });

  it('links como hoje: a Box e a ficha de cada membro', () => {
    expect(page).toContain('href="/pokemon"');
    expect(page).toContain('href={`/pokemon/${');
    expect(page).toContain('ABRIR A BOX');
  });

  it('tela do console: menu de escolha, mover, trazer da Box, memória e cartão que cresce/encolhe', () => {
    expect(page).toContain('<ChooseMenu');
    expect(page).toContain('teamMemberOptions(');
    expect(page).toContain('teamEmptyOptions(');
    expect(page).toContain("'MOVER PARA ONDE?'");
    expect(page).toContain('TRAZER DA BOX');
    expect(page).toContain("id === 'TROCAR'");
    expect(page).toContain('teamSwapMessage(');
    expect(page).toContain('useConsoleChrome(');
    expect(page).toContain("minis: ready ? { left: `TIME $" + '{team.length}/6` }');
    expect(page).toContain("const SCREEN = 'team'");
    expect(page).toContain('rememberScreenItem(SCREEN');
    expect(page).toContain("kind: 'grow'");
    expect(page).toContain('shrinkTo(');
    expect(page).toContain('data-console-back');
    expect(page).toContain('<OwnedPokemonImage');
    expect(page).toContain('formSlug={pokemon.formSlug}');
    expect(page).toContain('assetRole="pixel"');
    expect(page).toContain('<h1 className="cs-sr">Meu Time</h1>');
    expect(page).not.toContain('<dialog');
    expect(page).not.toContain('aria-modal');
    expect(page).not.toContain('HubModuleHeader');
  });

  it('as mesmas frases de antes', () => {
    for (const text of [
      'Salvando formação oficial…',
      'Sua sessão expirou. Abra o Hub novamente pelo acesso oficial.',
      'Não foi possível alterar a formação agora.',
      'O Time precisa manter pelo menos um Pokémon ativo.',
      'Seleção cancelada.',
      'Nenhum Pokémon está equipado no time ativo deste treinador.',
      'Sincronizando a formação oficial do treinador.',
      'O time oficial não está disponível nesta sessão.',
      'CARREGANDO TIME',
      'TIME INDISPONÍVEL',
      'Nenhum Pokémon da Box corresponde à busca.',
      'VAZIO',
    ]) {
      expect(page).toContain(text);
    }
  });

  it('a busca tira acentos com o escape visível', () => {
    expect(page).toContain(".replace(/[\\u0300-\\u036f]/g, '')");
    expect(page).not.toMatch(/[\u0300-\u036f]/);
  });

  it('o CSS antigo saiu e ninguém o importa', () => {
    expect(Object.keys(deletedFiles)).toEqual([]);
    for (const [file, text] of Object.entries(sources)) {
      expect(text.includes('team-page.css'), file).toBe(false);
    }
    expect(page).toContain("import '../../console/screens/team/team-screen.css'");
  });

  it('CSS no material do console (DA): bordas ink, sem degradê nem desfoque, nada abaixo de 9px, toque ≥ 44px', () => {
    expect(css).not.toBe('');
    expect(css).not.toMatch(/gradient\(|blur\(|backdrop-filter/);
    for (const match of css.matchAll(/font(?:-size)?:[^;]*?(\d+(?:\.\d+)?)px/g)) {
      expect(Number(match[1]), match[0]).toBeGreaterThanOrEqual(9);
    }
    expect(css).toMatch(/\.team-mon\s*\{[^}]*border:\s*3px solid var\(--ink\)/s);
    expect(css).toMatch(/\.team-mon\s*\{[^}]*min-height:\s*(4[4-9]|[5-9]\d)px/s);
    expect(css).toContain('.team-hp.is-warn');
    expect(css).toContain('.team-hp.is-low');
    expect(css).toContain('.team-mon.is-moving');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
