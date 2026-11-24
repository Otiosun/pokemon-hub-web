import { describe, expect, it } from 'vitest';
import page from '../../../features/team/TeamPage.tsx?raw';
import sprite from '../collection/OwnedSprite.tsx?raw';
import mon from './TeamMon.tsx?raw';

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
    // o sprite do Time é a peça comum (A4): pixel, respeitando a forma, assentado na caixa
    expect(page).toContain('<OwnedSprite');
    expect(page).toContain('<TeamMonBody');
    expect(mon).toContain('<OwnedSprite');
    expect(sprite).toContain('<OwnedPokemonImage');
    expect(sprite).toContain('formSlug={pokemon.formSlug}');
    expect(sprite).toContain('assetRole="pixel"');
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
    ]) {
      expect(page).toContain(text);
    }
    expect(mon).toContain('VAZIO');
  });

  it('gate 1: trava, cursor no erro, sons, pouso, tela verde, rótulos e contagem da busca', () => {
    // C5: A + clique + Enter no mesmo tick = uma requisição
    expect(page).toContain('createActionLatch');
    expect(page).toMatch(/const persistMove[\s\S]*?if \(!latch\.enter\(\)\) return false;[\s\S]*?latch\.leave\(\)/);
    // C4 + M7: no erro, o cursor volta ao slot e toca o erro
    expect(page).toMatch(/catch \{\s*sfx\.play\('error'\);[\s\S]*?pendingFocusRef\.current = focus;/);
    // D5: o ENVIAR não toca select de novo (o menu já tocou)
    const send = page.slice(page.indexOf('const sendToBox'), page.indexOf('const openBring'));
    expect(send).not.toContain("sfx.play('select')");
    // M4 + D6: o destino (e a origem da troca) pousa, e cada pouso recomeça; o ENVIAR não faz pousar o vazio
    expect(page).toContain('` is-landed is-landed-$' + '{landed.n % 2}`');
    expect(send).not.toContain('landing:');
    // D4: uma só região do leitor de tela por vista; a faixa visual sem role
    expect(page).not.toMatch(/team-strip-text" role=/);
    // P3: a rolagem é gravada depois que para
    expect(page).toContain('SCROLL_SAVE_MS');
    // R3: nada de "A cancela" no rótulo
    expect(page).not.toContain('A cancela');
    // A3: a telinha verde diz TIME
    expect(page).toContain("green: 'TIME'");
    // A6: TROCAR COM A BOX
    expect(page).toContain("'TROCAR COM A BOX'");
    expect(page).not.toContain('COM DA BOX');
    // X2: rótulo completo e "Opções de"
    expect(page).toContain('Opções de $' + '{teamMemberLabel(member, slot)}');
    expect(page).toContain('aria-haspopup="dialog"');
    // X5: a contagem da busca é anunciada
    // sayAgain também no Time (code-r4): o recado repetido é limpo e reposto; a busca diz a contagem
    expect(page).toContain('setSrText(srMessage || srCount)');
    expect(page).toContain('n: (current?.n ?? 0) + 1');
    // F1: a mesma faixa da Box (altura fixa), com o ABRIR A BOX dentro dela, como o VER TIME
    expect(page).toContain('kind="team"');
    expect(page).not.toContain('team-after');
    expect(page).toMatch(/<StripCount label="TIME"[\s\S]*?ABRIR A BOX/);
    // G1: ABRIR A BOX vira ícone com recado; G5: "19 NA BOX" no contador do console; G4: o menu para sob a faixa
    expect(page).toContain('<StripLink className="team-link" href="/pokemon"');
    expect(page).toContain('<StripCount label="NA BOX" value={visibleStorage.length} end />');
    expect(page).toContain('dockCeiling');
    expect(css).toMatch(/\.team-mon\.is-moving\s*\{[^}]*animation: team-moving 0\.6s steps\(2, jump-none\) 3;/);
    // M5: com o menu aberto, as dicas são do menu
    expect(page).toMatch(/choose\s*\?\s*'choose'/);
    // A8: entrando, o cursor começa no 1º membro
    expect(page).toContain("'.team-party [data-instance]'");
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
    // A10: cores fora da paleta viram tokens
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    for (const token of ['--hp-ok', '--hp-warn', '--hp-low', '--party-tint', '--moving']) {
      expect(css).toContain(`var(${token})`);
    }
    expect(css).toContain('.team-hp.is-low');
    expect(css).toContain('.team-mon.is-moving');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
  });
});
