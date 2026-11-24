import { describe, expect, it } from 'vitest';
import page from '../../../features/pokedex/PokedexIndexPage.tsx?raw';
import main from '../../../main.tsx?raw';
import shell from '../../ConsoleShell.tsx?raw';
import cardArt from './CardArt.tsx?raw';
import filters from './PokedexFilters.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./pokedex-screen.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = cssFiles['./pokedex-screen.css'] ?? '';

describe('índice da Pokédex como tela do console', () => {
  it('mantém o motor e as rotas', () => {
    expect(page).toContain('export function PokedexIndexPage()');
    expect(page).toContain('usePlayerPortalPokedex');
    expect(page).toContain('getAuthoritativePokedexSpeciesState');
    expect(page).toContain('rememberPokedexIndexFilters');
    expect(page).toContain('resolvePokedexIndexCardVisual');
    expect(page).toContain('href={`/pokedex/');
    expect(page).toContain("padStart(3, '0')");
  });

  it('usa a rota do console e a memória de rolagem da própria tela', () => {
    expect(page).toContain('useConsoleRoute');
    expect(page).toContain('rememberPokedexScreenScroll');
    expect(page).toContain('readPokedexScreenScroll');
    expect(page).not.toContain('window.scrollTo');
    expect(page).not.toContain('window.scrollY');
  });

  it('busca de verdade e filtros como sub-tela (sem modal de página)', () => {
    expect(page).toContain('type="search"');
    expect(page).toContain('placeholder={searchPlaceholder(');
    expect(page).toContain('data-cursor-cols');
    expect(page).toContain('<CardArt');
    expect(cardArt).toContain('assetRole="pixel"');
    expect(page + filters).not.toContain('<dialog');
    expect(page + filters).not.toContain('aria-modal');
    expect(filters).toContain('data-cursor-adjust="x"');
    expect(filters).toContain('data-console-back');
    expect(filters).toContain('Histórico shiny ainda não está disponível nesta versão do Hub.');
    expect(filters).toContain('Não foi possível aplicar este tipo agora.');
  });

  it('diz os estados pelo Rotom com as mesmas frases (placa curta em pixel, frase na fala, R6)', () => {
    expect(page).toContain('RotomDialog');
    for (const line of [
      'Abra seu Hub pelo WhatsApp.',
      'Use /site no privado para carregar o seu registro de treinador.',
      'Não foi possível carregar seu registro.',
      'Não foi possível abrir a Pokédex.',
      'Tente novamente em instantes.',
      'Nenhum registro encontrado.',
      'Ajuste a busca ou os filtros.',
    ]) {
      expect(page).toContain(line);
    }
    for (const plate of ['plate="SEM REGISTRO"', 'plate="SEM SINAL"', 'plate="NADA ACHADO"']) {
      expect(page).toContain(plate);
    }
  });

  it('título só para leitor, contagem anunciada uma vez e sprite que falha não vira arte oficial', () => {
    expect(page).toContain('<h1 className="cs-sr">Pokédex — Índice Nacional</h1>');
    expect(page).not.toContain('className="pdx-status" aria-live');
    expect(page).toContain('recordsAnnouncement');
    expect(cardArt).toContain('onErrorCapture');
    expect(filters).not.toContain('pdx-filter-value" aria-live');
    // LIMPAR continua no cursor (C3)
    expect(filters).toContain('aria-disabled={!activeFilterCount}');
    // FILTROS é uma sub-tela da casca (mesma cortina e trava, I2)
    expect(page).toContain("subview: 'filters'");
  });

  it('deixa o CSS antigo do índice e os remendos de lado', () => {
    expect(page).not.toContain('pokedex-index.css');
    expect(filters).not.toContain('pokedex-index.css');
    expect(page).toContain("import '../../console/screens/pokedex/pokedex-screen.css';");
    expect(filters).not.toContain('pokedex-screen.css');
    expect(main).not.toContain('pokedex-index-discovery.css');
    expect(main).not.toContain('pokedex-progress-readout.css');
  });

  it('SHINY bloqueado continua no cursor (aria-disabled, recusa no clique) e o LCD segue o estado', () => {
    expect(page).toContain('aria-disabled={!controlsReady || !shinyReady}');
    expect(page).not.toMatch(/\sdisabled=\{!controlsReady \|\| !shinyReady\}/);
    // carregando, o SHINY sai do cursor junto com os vizinhos (C3)
    expect(page).toMatch(/disabled=\{!controlsReady\}\s+aria-disabled=\{!controlsReady \|\| !shinyReady\}/);
    expect(page).toContain('indexLcdText');
    // sem marcas combinantes literais no código (a regex de acentos fica escapada)
    expect(page).not.toMatch(/[\u0300-\u036f]/);
    expect(page).toContain('/[\\u0300-\\u036f]/g');
  });

  it('o LCD aceita título por item (data-lcd-title) para o cartão sob o cursor', () => {
    // a casca guarda o elemento e lê o título/texto na hora (C1: nada de cópia congelada)
    expect(shell).toContain('readItemLcd(focusItem)');
    expect(shell).toContain('focusText.title ?? title');
    expect(shell).toContain('MutationObserver');
    expect(page).toContain('data-lcd-title');
  });

  it('CSS da tela segue a DA: sem desfoque, pixel, colunas reais e movimento reduzido', () => {
    expect(css.length).toBeGreaterThan(0);
    expect(css).not.toMatch(/blur\(|backdrop-filter/);
    // pixel só pela classe por papel (.pokemon-asset-pixel), nunca num seletor de imagem genérico (C6)
    expect(css).not.toContain('image-rendering');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toMatch(/grid-template-columns:\s*repeat\(6/);
    expect(css).toMatch(/grid-template-columns:\s*repeat\(3/);
    // busca a 16px (C2) e nenhuma cor solta
    expect(css).toMatch(/\.pdx-search-field\s*\{[^}]*font:\s*16px/);
    expect(css).not.toMatch(/\.pdx-search-field\s*\{[^}]*font-size:\s*1[0-5]px/);
    expect(css).not.toMatch(/#[0-9a-f]{6}/i);
  });

  it('chips em grade (as colunas do cursor são as desenhadas)', () => {
    expect(css).toMatch(/\.pdx-chips\s*\{[^}]*display:\s*grid/);
    expect(css).not.toMatch(/\.pdx-chips\s*\{[^}]*flex-wrap/);
  });
});

describe('rodada 3 do portão: índice', () => {
  it('K2: a arte do cartão recomeça ao trocar de espécie ou de variante', () => {
    expect(page).toMatch(/<CardArt\s+key=\{`\$\{item\.dex\}-\$\{cardVisual\.variant\}`\}/);
  });

  it('Q2: nada abaixo de 9px na barra; com filtro ativo "FILTROS 1" sem parênteses e folga de 3px', () => {
    expect(css).not.toMatch(/font-size:\s*[1-8]px/);
    expect(css).not.toMatch(/font:\s*[1-8]px/);
    expect(page).toContain('pdx-filters-paren');
    expect(css).toMatch(/\.pdx-filters-paren,[\s\S]{0,80}\{\s*display: none;/);
    expect(css).toMatch(/padding: 0 5px;/);
    expect(css).toMatch(/padding: 0 3px;/);
  });

  it('Q3: contagem numa linha só na tela estreita ("386 REG · 374 VIS · 365 CAP")', () => {
    expect(page).toContain('pdx-reg-short');
    expect(css).toMatch(/\.pdx-status\s*\{[^}]*flex-wrap: nowrap/);
  });
});
