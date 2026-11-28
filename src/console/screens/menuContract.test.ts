import { describe, expect, it } from 'vitest';
import nav from '../../components/HubNavigation.tsx?raw';
import context from '../ConsoleContext.tsx?raw';
import shell from '../ConsoleShell.tsx?raw';
import help from './MenuHelp.tsx?raw';
import options from './MenuOptions.tsx?raw';
import view from './menuView.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./menu.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const menuCss = cssFiles['./menu.css'] ?? '';
const consoleCssFiles = import.meta.glob('../console.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const consoleCss = consoleCssFiles['../console.css'] ?? '';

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
  it('Ajuda: 6 falas (✚, A, B, START, SELECT e o botão de cor) e a tecla física acende', () => {
    for (const line of [
      'Bzzt! Sou o Rotom, seu guia. O ✚ leva o cursor até o que você quer. ♪',
      'A abre o que está sob o cursor e, comigo, passa para a próxima fala.',
      'B volta uma tela. No MENU, B fecha e você volta para onde estava.',
      'START abre o MENU de qualquer lugar. Lá estão a BEYOND FM, as OPÇÕES e os SISTEMAS.',
      'SELECT é a telinha verde: abre esta ajuda e mostra ♪ quando a rádio toca.',
      'O botão preto troca a cor da Pokédex. Bzzt! ✦',
    ]) {
      expect(help).toContain(`'${line}'`);
    }
    expect(help).toContain("hint: 'select'");
    expect(help).toContain("hint: 'skin'");
    expect(help).toContain('href="/sistemas"');
    // a Ajuda abre rolada até a fala do Rotom (etapa 1); as outras sub-telas abrem no alto do papel
    expect(nav).toContain("else if (view === 'help' && preferred) focusCursor(panel, preferred);");
    expect(context).toMatch(/export type ConsoleHintKey = [^;]*'select'[^;]*;/);
    expect(context).toMatch(/export type ConsoleHintKey = [^;]*'skin'[^;]*;/);
    expect(consoleCss).toContain("[data-hint='select'] .cs-green");
    expect(consoleCss).toContain("[data-hint='skin'] .cs-skin");
    expect(menuCss).toContain('.hub-help-glyph.is-select');
    expect(menuCss).toContain('.hub-help-glyph.is-skin');
  });

  it('Opções: uma frase só no tile, na tecla e no LCD; a música aponta para a FM', () => {
    expect(view).toContain(
      "export const OPTIONS_TEXT = 'Skin do console, sons, atalhos de uma tecla e 2D/3D.'",
    );
    expect(nav).toContain('OPTIONS_TEXT');
    expect(shell).toContain('OPTIONS_TEXT');
    for (const source of [nav, shell]) {
      expect(source).not.toContain('Skin do console, sons e Pokémon em 2D ou 3D.');
      expect(source).not.toContain("'Skin do console, sons, atalhos de uma tecla e 2D/3D.'");
    }
    expect(options).toContain('A música fica na BEYOND FM.');
  });
});

describe('MENU: portão r1 da etapa 6 (A17)', () => {
  it('toda sub-tela do MENU (e o MENU, portão final) tem o ▼ ligado à área que rola (as Opções rolam a própria lista)', () => {
    expect(shell).toContain(
      "document.querySelector<HTMLElement>('#hub-global-menu .hub-menu-sub')",
    );
    expect(shell).toContain('const menuView = menu?.open === true ? menu.view : null;');
    expect(shell).toContain("menuView === 'options' ? 'hub-menu-options-list' : 'hub-global-menu'");
    expect(options).toContain('id="hub-menu-options-list"');
  });

  it('A antes de B nas dicas das Opções; o "›" da Ajuda vira o ▶ vermelho; o nome da skin com acentos de pixel', () => {
    expect(shell).toContain(
      "consoleHints(['◀ ▶', 'mudar'], ['A', 'trocar', 'touch'], ['B', 'voltar'])",
    );
    expect(help).not.toContain('›');
    expect(help).toContain('hub-menu-help-arrow');
    expect(menuCss).toMatch(/\.hub-menu-help-arrow\s*\{[^}]*color:\s*var\(--red\)/);
    expect(options).toContain("<PlateText text={skinName.toLocaleUpperCase('pt-BR')} />");
  });

  it('portão r2 (B6): o ▶ da Ajuda tem o mesmo tamanho e letra dos ◀ ▶ das Opções', () => {
    const font = (selector: string) =>
      menuCss.match(new RegExp(`${selector}\\s*\\{[^}]*?font:\\s*([^;]+);`))?.[1]?.trim();
    expect(font('\\.hub-menu-row-arrow')).toBe('16px/1 var(--font-game)');
    expect(font('\\.hub-menu-help-arrow')).toBe(font('\\.hub-menu-row-arrow'));
  });
});

describe('etapa 8, Task 5 (C36): a plaquinha da SKIN na Ajuda', () => {
  const rule = (selector: string) => {
    const at = menuCss.indexOf(`${selector} {`);
    return at < 0 ? '' : menuCss.slice(at, menuCss.indexOf('}', at));
  };

  it('tem o tamanho das plaquinhas de uma letra (A, B): 1em + 10px de largura, 1.2em + 6px de altura', () => {
    const chip = rule(".hub-help-keys li[data-key='skin'] b");
    expect(chip).toMatch(/width:\s*calc\(1em \+ 10px\)/);
    expect(chip).toMatch(/height:\s*calc\(1\.2em \+ 6px\)/);
  });

  it('o botão redondo continua redondo (tamanho fixo, no meio), não esticado com a plaquinha', () => {
    const dot = rule(".hub-help-keys li[data-key='skin'] b::after");
    expect(dot).not.toMatch(/inset:\s*25%/);
    expect(dot).toMatch(/width:\s*calc\(0\.6em \+ 3px\)/);
    expect(dot).toMatch(/height:\s*calc\(0\.6em \+ 3px\)/);
    expect(dot).toMatch(/translate:\s*-50% -50%/);
  });
});
