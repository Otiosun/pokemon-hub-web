import { describe, expect, it } from 'vitest';
import reexport from '../../../features/collection/OwnedPokemonCollectionPage.tsx?raw';
import page from '../../../features/collection/OwnedPokemonCollectionPageReal.tsx?raw';
import main from '../../../main.tsx?raw';
import filters from './BoxFilters.tsx?raw';
import sprite from './OwnedSprite.tsx?raw';
import statusStrip from './StatusStrip.tsx?raw';
import sticky from '../../useStickyHeads.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre estes CSS).
const ownCss = import.meta.glob(['./box-screen.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = ownCss['./box-screen.css'] ?? '';
const partsFiles = import.meta.glob(['./owned-parts.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const parts = partsFiles['./owned-parts.css'] ?? '';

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
    expect(page).toContain('<OwnedSprite');
    expect(sprite).toContain('assetRole="pixel"');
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

  it('gate 1: trava, pouso, faixa reservada, TODOS desabilitada, cartão comum, rótulos', () => {
    // C5: trava por ref no mover e no desfazer
    expect(page).toContain('createActionLatch');
    expect(page).toMatch(/const moveSelectedPokemon[\s\S]*?if \(!latch\.enter\(\)\) return;[\s\S]*?latch\.leave\(\)/);
    expect(page).toMatch(/const undoLastMove[\s\S]*?if \(!latch\.enter\(\)\) return;[\s\S]*?latch\.leave\(\)/);
    // M7: erro toca o som de erro
    expect(page).toMatch(/catch \{\s*sfx\.play\('error'\);/);
    // A9: o bloqueio do último membro é tom de erro
    expect(page).toMatch(/O Time precisa manter pelo menos um Pokémon ativo\.'\);\s*setOrganizerTone\('error'\);/);
    // M4 + D6: pouso no destino, recomeçando a cada pouso
    expect(page).toContain('` is-landed is-landed-$' + '{landed.n % 2}`');
    // D4: uma só região do leitor de tela, fora dos ramos de aba; a faixa visual sem role
    expect(page.match(/role="status"/g)).toHaveLength(1);
    expect(page).toContain('setSrText(organizerMessage || announced)');
    // D5: tocar enquanto salva dá erro
    expect(page).toMatch(/if \(organizerStatus === 'saving' \|\| latch\.busy\) \{\s*sfx\.play\('error'\);/);
    // D1 + D3: abas presas no topo; faixa de 60px, recado em 2 linhas e preso abaixo das abas
    expect(css).toMatch(/\.box-tabs\s*\{[^}]*position: sticky;[^}]*top: 0/);
    expect(parts).toMatch(/\.box-strip\.has-message,\s*\.team-strip\.has-message\s*\{[^}]*position: sticky/);
    // F1: o recado longo cresce num prolongamento por cima da grade (até 3 linhas; o erro inteiro), sem empurrar
    // G1/code-r5: nenhum recado corta (nem o de sucesso) e nada esconde a moldura do cursor nos botões ao lado
    expect(parts).toMatch(/\.strip-msg\s*\{[^}]*position: absolute;[^}]*display: flow-root;/);
    expect(parts).not.toMatch(/\.strip-msg\s*\{[^}]*(max-height|overflow: hidden)/);
    // G1: com recado, na tela estreita ou baixa, VER TIME / ABRIR A BOX viram ícone de 44px (nome para o leitor)
    expect(statusStrip).toContain('export function StripLink(');
    expect(page).toContain('<StripLink className="box-link" href="/team"');
    expect(parts).toMatch(/\.has-message \.strip-link\s*\{\s*position: relative;\s*width: 44px;/);
    // G2: na faixa baixa os botões são segmentos dela (altura inteira, filete de 2px, sem sombra)
    expect(parts).toMatch(/#console-screen\[data-short\] \.strip-aside > a,\s*#console-screen\[data-short\] \.strip-aside > button\s*\{[^}]*height: 100%;[^}]*border-left: 2px solid var\(--ink\);[^}]*box-shadow: none;/);
    // code-r5: --strip-lines remedido quando o lado da faixa muda (ResizeObserver no recado)
    expect(statusStrip).toContain('observer?.observe(msg);');
    expect(statusStrip).toContain('data-sticky-overhang=""');
    // R4: slot bloqueado mantém a identidade
    expect(page).toContain('vazio, bloqueado: o Time precisa manter pelo menos um Pokémon ativo');
    // E1: o ▼ "tem mais" vai à barra de dicas da casca; E4: cabeçalhos presos medidos
    expect(page).toContain('more: moreBelow && !choose');
    expect(page).not.toContain('cs-more');
    expect(page).toContain('<div className="box-tabs" data-sticky-head="">');
    expect(page).toContain('useStickyHeads(sectionRef');
    // M3: TODOS fica na faixa (desabilitada) durante o MOVER; a faixa de recado tem altura reservada
    expect(page).toContain('const tabs = useMemo(() => [...boxTabs(boxNos), ALL_TAB], [boxNos]);');
    expect(page).toContain('aria-disabled={off || undefined}');
    // E3: superfície desenhada, mesma altura parada e com recado; 3 linhas e ícone ↶ na tela estreita
    expect(parts).toMatch(/\.box-strip,\s*\.team-strip\s*\{[^}]*--strip-h: 60px;[^}]*height: var\(--strip-h\);[^}]*background: var\(--white\)/);
    expect(css).not.toContain('.box-strip');
    expect(parts).toMatch(/@container \(max-width: 439px\) \{[\s\S]*?--strip-h: 74px;[\s\S]*?\.box-undo-text \{\s*display: none;/);
    // F1: tela baixa medida na tela do console (data-short), nunca a janela — faixa fixa de 52px com o ↶ de 44px
    expect(parts).not.toContain('@media (max-height: 519px)');
    expect(parts).toMatch(/#console-screen\[data-short\] \.box-strip,\s*#console-screen\[data-short\] \.team-strip\s*\{\s*--strip-h: 52px;\s*padding-block: 0;/);
    expect(parts).toMatch(/\.strip-count > b\s*\{[^}]*font: 16px\/1 var\(--font-pixel\)/);
    expect(page).toContain('aria-label="Desfazer"');
    expect(page).toContain('<StatusStrip');
    expect(page).toContain('kind="box"');
    expect(statusStrip).toContain('className={`$' + '{kind}-strip-text`} aria-hidden="true"');
    // F1: o VER TIME fica ao lado do recado (aside nos dois estados); contadores do console
    expect(page).toContain('<StripCount label="TIME" value={`$' + '{team.length}/6`} />');
    // F2: presos medidos antes da pintura e de novo antes do cursor pendente
    expect(sticky).toContain('useLayoutEffect(() => {');
    expect(sticky).toContain('export function measureStickyHeads(');
    expect(page).toMatch(/measureStickyHeads\(sectionRef\.current\);\s*focusCursor\(screen, target\);/);
    // G8: o cursor pendente roda antes da pintura
    expect(page).toMatch(/pintura \(G8\): o cursor e a rolagem chegam no mesmo quadro do desenho novo\.\r?\n\s*useLayoutEffect/);
    // F9: o Pokémon em movimento sacode 3 ciclos e fica parado (o amarelo continua)
    expect(css).toMatch(/\.box-slot\.is-moving\s*\{[^}]*animation: box-moving 0\.6s steps\(2, jump-none\) 3;/);
    // E9: o VER TIME mora na faixa (nada fatiado no pé)
    expect(page).not.toContain('box-after');
    // E10: origem do mover com o lugar; recado repetido lido de novo
    expect(page).toContain('Box $' + '{boxNo} slot $' + '{slot}, local atual');
    expect(page).toContain('setSayAgain((n) => n + 1);');
    // A4: a aba TIME usa a cápsula do Time; os cartões, o mini-cartão comum
    expect(page).toContain('<TeamMonBody');
    expect(page).toContain('className="team-party"');
    expect(page).toContain('mon-card');
    // A12: vazio sem "+", ▼ no destino do mover
    expect(page).not.toMatch(/>\+</);
    expect(page).toContain("{blocked ? '' : '▼'}");
    // X2: "Opções de" e aria-haspopup
    expect(page).toContain('aria-haspopup="dialog"');
    // X6: só o booleano de largura
    expect(page).toContain('useWideScreen()');
    expect(page).not.toContain('setScreenWidth');
    // A1: abas inteiras (1/k da faixa, rolagem que para no começo de uma aba)
    expect(css).toMatch(/\.box-tab-strip\s*\{[^}]*scroll-snap-type: x mandatory/);
    expect(css).toMatch(/\.box-tab\s*\{[^}]*scroll-snap-align: start/);
    // A7: a margem negativa da grade só no celular de 320px
    expect(css).toMatch(/@container box \(max-width: 270px\) \{\s*\.box-grid \{\s*margin-inline: -4px;/);
    expect(css).not.toMatch(/\.box-grid\s*\{[^}]*margin-inline: auto/);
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
    // cores fora da paleta viram tokens definidos uma vez em tokens.css (A10)
    expect(css).toContain('var(--moving)');
    expect(css).not.toMatch(/#[0-9a-f]{3,6}\b/i);
    expect(css).toMatch(/steps\(/);
    expect(css).toMatch(/\.box-search-field\s*\{[^}]*font: 16px/);
  });
});
