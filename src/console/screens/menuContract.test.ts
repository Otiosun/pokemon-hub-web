import { describe, expect, it } from 'vitest';
import nav from '../../components/HubNavigation.tsx?raw';
import shell from '../ConsoleShell.tsx?raw';
import help from './MenuHelp.tsx?raw';
import options from './MenuOptions.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./menu.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const menuCss = cssFiles['./menu.css'] ?? '';

describe('MENU como tela do console', () => {
  it('mantém os contratos do menu global e desenha a grade dentro da tela', () => {
    expect(nav).toContain('export function HubMenuTrigger()');
    expect(nav).toContain('id="hub-global-menu"');
    expect(nav).toContain("status === 'admin'");
    expect(nav).toContain('data-cursor-cols="2"');
    expect(nav).toContain('createPortal');
    expect(nav).toContain("getElementById('console-screen')");
    expect(nav).toContain('data-hub-primary');
    expect(nav).toContain('hubMenu: true');
    expect(nav).toContain('openMenuAt');
    expect(nav).not.toContain('hub-pokedex-menu-trigger');
    expect(nav).not.toContain("'./hub-navigation.css'");
  });

  it('tiles com prefixo escondido no celular mantêm o nome acessível completo e ≥ 44px em telas baixas', () => {
    expect(nav).toContain('aria-label={item.prefix ? `${item.prefix} ${item.label}` : undefined}');
    expect(menuCss).not.toMatch(/min-height:\s*40px/);
  });

  it('a casca leva SELECT e os atalhos OPÇ/AJUDA às sub-telas', () => {
    expect(shell).toContain("openMenuAt('help')");
    expect(shell).toContain("view: 'options'");
    expect(shell).toContain('<HubMenuScreen');
  });

  it('a Beyond FM é uma sub-tela do MENU e Opções usa a mesma linha de opção', () => {
    expect(nav).toContain("view: 'fm'");
    expect(nav).toContain('<MenuFm />');
    expect(options).toMatch(/import \{ OptionRow \} from '\.\/OptionRow'/);
  });

  it('Ajuda e Opções têm o conteúdo pedido', () => {
    expect(help).toContain('href="/sistemas"');
    expect(options).toContain('SKIN');
    expect(options).toContain('SONS');
    expect(options).toContain('2D/3D');
    expect(options).toContain('rememberPokedexVisualPreference');
    expect(options).toContain('rememberOwnedPokemonVisualPreference');
    expect(options).toContain("readPokedexVisualPreference('2d')");
  });

  it('o CSS do menu segue a DA: sem desfoque, movimento reduzido e gatilho sem position: fixed', () => {
    expect(menuCss.length).toBeGreaterThan(0);
    expect(menuCss).not.toMatch(/blur\(|backdrop-filter/);
    expect(menuCss).toContain('@media (prefers-reduced-motion: reduce)');
    expect(menuCss).not.toMatch(/\.hub-menu-trigger\s*\{[^}]*position:\s*fixed/s);
  });
});
