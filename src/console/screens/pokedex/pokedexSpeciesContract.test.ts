import { describe, expect, it } from 'vitest';
import app from '../../../App.tsx?raw';
import page from '../../../features/pokedex/PokedexSpeciesPage.tsx?raw';
import main from '../../../main.tsx?raw';
import hintsSource from '../../consoleHints.tsx?raw';
import cardArtSource from './CardArt.tsx?raw';
import stage from './SpeciesStage.tsx?raw';
import view from './speciesView.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade
// (vite.config.ts: test.css.include cobre estes CSS).
const ownCss = import.meta.glob(['./pokedex-species.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = ownCss['./pokedex-species.css'] ?? '';

// O pokedex-qa-fixes.css só tinha o MENU antigo e saiu na etapa 8 (Task 1): sem `eager`, o glob só lista o que existe.
const mixedCss = import.meta.glob(['../../../pokedex-qa-fixes.css']);

// O CSS do UAT só tinha a loja velha e saiu inteiro na etapa 5 (spec 5.8): sem `eager`, o glob só lista o que existe.
const uatFile = import.meta.glob(['../../../styles/player-portal-uat-polish.css']);

// Todos os .ts/.tsx de src e o index.html como texto: ninguém importa os CSS apagados (CSS de src não usa @import).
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
    expect(page + stage).toContain("'pixel-animated'");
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
    expect(stage).toContain('data-cursor-adjust="x+up"');
    // ▼ não fica preso no palco: o palco e os dados são listas do cursor (▼ desce, ▲ do 1º dado volta)
    expect(stage).toContain('className="pds-frame" data-cursor-cols="1"');
    expect(page).toContain('className="pds-info" data-cursor-cols="1"');
    expect(stage).toContain('stageKeyAction');
    expect(page).toContain('focusCursor');
    // B sobe ao índice (volta no histórico quando o índice está atrás; sem ele, troca para /pokedex)
    expect(page).toContain(
      '<a className="pds-up" href="/pokedex" data-nav-mode="up" data-console-back="">',
    );
    expect(page).toContain('useConsoleRoute');
    expect(page).toContain('minis:');
    // no celular ficam A e B: as setas (◀ ▶ e ▲ ▼) são dicas do direcional e saem primeiro
    expect(hintsSource).toContain("new Set(['✚', '◀ ▶', '▲ ▼', '▲', '▼'])");
    expect(page).toContain('speciesHints(');
    // estados da sessão também têm o voltar (B numa URL direta)
    expect(page.split('data-console-back=""').length - 1).toBe(2);
    // movimento reduzido: sprite parado em vez do GIF animado; o pronto do sprite inclui o lado (frente/costas)
    expect(stage).toContain('prefersReducedMotion');
    expect(stage).toContain("reducedMotion ? 'pixel' : 'pixel-animated'");
    // o movimento reduzido acompanha o sistema (matchMedia change, I10)
    expect(stage).toContain('subscribeReducedMotion');
    expect(stage).toContain(['const resolvedKey = `', '$', '{artworkKey}:', '$', '{facing}`;'].join(''));
    expect(stage).toContain('const spriteReady = fit?.key === spriteKey;');
    // tecla segurada limitada (I1), escala inteira (R1), 3D só com intenção (A4)
    expect(stage).toContain('acceptStageKey');
    expect(stage).toContain('spriteFit');
    expect(page).toContain('shouldWarm3d');
    // B grava a espécie na memória do cartão (I3) e pede o encolher (I5)
    expect(page).toContain('rememberPokedexScreenCard(validDex)');
    expect(page).toContain("screenTransition.request({ kind: 'shrink' }");
  });

  it('mesmas frases de estado, do 3D e do registro', () => {
    for (const line of [
      'Carregando seu registro.',
      'Sincronizando sua Pokédex.',
      'Abra seu Hub pelo WhatsApp.',
      'Use /site para acessar a Pokédex vinculada ao seu treinador.',
      'Não foi possível carregar seu registro.',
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
      '3D OFF',
      'Modelo 3D indisponível.',
      'Não foi possível abrir o modelo 3D.',
      'TENTAR',
      'Tentar novamente',
      'VER 2D',
      'Arraste para girar',
      'roda para zoom',
      'pinça para zoom',
    ]) {
      expect(stage + view).toContain(line);
    }
    expect(page).toContain('RotomDialog');
  });

  it('cartões da evolução e vizinhos usam /pokedex/NNN (3 dígitos)', () => {
    expect(page + stage).toContain("padStart(3, '0')");
    expect(stage).toContain('href={speciesHref(');
    // a linha evolutiva passa pela decisão pura (EV): desconhecido sem nome nem imagem
    expect(page).toContain('evolutionTreeView(');
    expect(page).toContain('href={node.href}');
    expect(page).not.toMatch(/<section className="pds-evo-edge"/);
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

  it('dos CSS mistos não sobra nenhum: o pokedex-qa-fixes e o CSS do UAT não existem mais', () => {
    // o MENU antigo que restava nele não é desenhado desde as etapas 1–6 (etapa 8, Task 1)
    expect(Object.keys(mixedCss)).toEqual([]);
    // a loja virou tela do console (etapa 5) e o UAT, que só tinha a loja velha, saiu inteiro
    expect(Object.keys(uatFile)).toEqual([]);
  });

  it('CSS da ficha segue a DA: palco céu/chão, pixel, sem desfoque, movimento reduzido', () => {
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toMatch(/blur\(|backdrop-filter/);
    // pixel só pela classe por papel (.pokemon-asset-pixel), nunca num seletor genérico (C6)
    expect(css).not.toContain('image-rendering');
    // R12: as cores soltas viraram tokens
    expect(css).not.toMatch(/#(fbf6ea|c9b48d|fff1d6|fff7e3)/i);
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toContain('#cdeef0 0 62%, #a9d482 62%');
    expect(css).toMatch(/steps\(/);
  });
});

describe('rodada 3 do portão: ficha', () => {
  it('K1: a medida do sprite que chega atrasada (outra chave) é descartada', () => {
    expect(stage).toMatch(/measureKeyRef\.current = spriteKey/);
    expect(stage).toMatch(/if \(measureKeyRef\.current !== key\) return;/);
  });

  it('K2: a linha evolutiva não herda estado da espécie anterior', () => {
    expect(page).toMatch(/<SeatGroup\s+key=\{/);
    expect(page).toMatch(/<CardArt\s+key=\{`\$\{view\.dex\}-regular`\}/);
  });

  it('Q7: ◀ ▶ decidem pelo clique (primário, sem modificador, 250ms também no toque)', () => {
    expect(stage).toContain('pageTurnDecision(');
    expect(stage).toMatch(/decision === 'block'[\s\S]{0,80}event\.preventDefault\(\)/);
  });

  it('Q10: "Ver 2D" igual ao texto e espécie + 3D numa frase', () => {
    expect(stage).toContain('aria-label="Ver 2D"');
    expect(stage).not.toContain('Ver em 2D');
    expect(stage).toContain('joinAnnouncements(');
  });

  it('Q4: entrar no 3D OFF avisa por 2,4s pelo caminho dos avisos do palco; o celular mostra só TENTAR', () => {
    expect(stage).toContain("'Modelo 3D indisponível'");
    expect(stage).toContain('pds-chip-button is-2d');
    expect(css).toMatch(/@container pds \(max-width: 719px\)[\s\S]*\.pds-chip-button\.is-2d\s*\{\s*display: none;/);
  });

  it('Q5: a arte da linha evolutiva tem a altura do maior recorte × escala', () => {
    expect(cardArtSource).toContain('seatHeight(');
    expect(cardArtSource).toContain("'--evo-art-h'");
    expect(css).toMatch(/height: var\(--evo-art-h, var\(--evo-box-h\)\)/);
  });

  it('Q6: o ▼ segue o tamanho dos dados e a primeira tela não corta uma linha', () => {
    expect(page).toContain('MutationObserver');
    expect(page).toContain('foldHeight(');
    expect(css).toContain('var(--pds-fold');
  });

  it('Q9: condição a 15px, cartões com "Nº 001" e rolagem que para em cartão inteiro no deitado', () => {
    expect(page).toContain('Nº {padDex(view.dex)}');
    expect(css).toMatch(/\.pds-evo-conditions\s*\{[^}]*font: 15px/);
    expect(css).toMatch(/scroll-snap-type: y proximity/);
    expect(css).toMatch(/\.pds-evo-card\s*\{[^}]*scroll-snap-align/);
  });

  it('Q2: nada abaixo de 9px na ficha', () => {
    expect(css).not.toMatch(/font-size:\s*[1-8]px/);
    expect(css).not.toMatch(/font:\s*[1-8]px/);
  });
});

// Polimento final (arte r2, pc-e2-11-ficha-2d): o Press Start não tem Ã nem Ú — "REGIÃO" lia "REGIAO". Os rótulos
// da tabela de registro passam pela PlateText, que desenha o acento em pixel.
describe('ficha: rótulos da tabela de registro com acento desenhado (polimento final)', () => {
  it('o rótulo da linha (REGIÃO, ÚLTIMO AVISTAMENTO, ÚLTIMA CAPTURA) vai pela PlateText', () => {
    expect(page).toMatch(/<dt>\s*<PlateText text=\{label\} \/>\s*<\/dt>/);
    expect(page).toContain("import { PlateText } from '../../console/PlateText';");
    expect(page).toContain('<ResearchRow label="REGIÃO"');
    expect(css).toMatch(/\.pds-row dt \{\s*color: var\(--ink-2\);\s*font: 10px\/1\.6 var\(--font-pixel\);/);
  });
});

// Polimento final (varredura do Press Start sem acento): "MEUS POKÉMON DESTA ESPÉCIE" (9px pixel) lia "ESPéCIE";
// a PlateText desenha o É de ESPÉCIE e deixa o "POKÉ" da marca como aprovado.
describe('ficha: o atalho para os Pokémon da espécie com o É desenhado (polimento final)', () => {
  it('as duas formas (com e sem registros) passam pela PlateText', () => {
    expect(page.split('<span><PlateText text="MEUS POKÉMON DESTA ESPÉCIE" /></span>').length).toBe(3);
    expect(page).not.toContain('<span>MEUS POKÉMON DESTA ESPÉCIE</span>');
  });
});
