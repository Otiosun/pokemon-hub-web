import { describe, expect, it } from 'vitest';
import page from '../../../features/pokedex/PokedexIndexPage.tsx?raw';
import main from '../../../main.tsx?raw';
import shell from '../../ConsoleShell.tsx?raw';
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
    expect(page).toContain('placeholder="Nome ou número"');
    expect(page).toContain('data-cursor-cols');
    expect(page).toContain('assetRole="pixel"');
    expect(page + filters).not.toContain('<dialog');
    expect(page + filters).not.toContain('aria-modal');
    expect(filters).toContain('data-cursor-adjust="x"');
    expect(filters).toContain('data-console-back');
    expect(filters).toContain('Histórico shiny ainda não está disponível nesta versão do Hub.');
    expect(filters).toContain('Não foi possível aplicar este tipo agora.');
  });

  it('diz os estados pelo Rotom com as mesmas frases', () => {
    expect(page).toContain('RotomDialog');
    for (const line of [
      'ABRA SEU HUB PELO WHATSAPP',
      'Use /site no privado para carregar o seu registro de treinador.',
      'NÃO FOI POSSÍVEL CARREGAR SEU REGISTRO',
      'NÃO FOI POSSÍVEL ABRIR A POKÉDEX',
      'Tente novamente em instantes.',
      'NENHUM REGISTRO ENCONTRADO',
      'Ajuste a busca ou os filtros.',
    ]) {
      expect(page).toContain(line);
    }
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
    expect(page).toContain('indexLcdText');
    // sem marcas combinantes literais no código (a regex de acentos fica escapada)
    expect(page).not.toMatch(/[̀-ͯ]/);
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
    expect(css).toContain('image-rendering: pixelated');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).toMatch(/grid-template-columns:\s*repeat\(6/);
    expect(css).toMatch(/grid-template-columns:\s*repeat\(4/);
  });

  it('chips em grade (as colunas do cursor são as desenhadas)', () => {
    expect(css).toMatch(/\.pdx-chips\s*\{[^}]*display:\s*grid/);
    expect(css).not.toMatch(/\.pdx-chips\s*\{[^}]*flex-wrap/);
  });
});
