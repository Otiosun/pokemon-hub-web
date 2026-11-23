import { describe, expect, it } from 'vitest';
import { chooseInitialIndex } from './ChooseMenu';
import source from './ChooseMenu.tsx?raw';
import stage from './screens/pokedex/SpeciesStage.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob(['./screens/states.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const statesCss = cssFiles['./screens/states.css'] ?? '';

describe('menu de escolha (o choose() do protótipo)', () => {
  it('o cursor entra na primeira opção habilitada; -1 se todas estão desabilitadas', () => {
    expect(chooseInitialIndex([{ disabled: true }, {}, {}])).toBe(1);
    expect(chooseInitialIndex([{}, { disabled: true }])).toBe(0);
    expect(chooseInitialIndex([{ disabled: true }])).toBe(-1);
    expect(chooseInitialIndex([])).toBe(-1);
  });

  it('é um diálogo do console: B cancela, só a primeira escolha vale', () => {
    expect(source).toContain('data-console-dialog=""');
    expect(source).toContain('data-console-back=""');
    expect(source).toContain('onCancel');
    expect(source).toContain('chosenRef.current');
    expect(source).toContain('focusCursor(');
  });

  it('opção desabilitada fica no cursor (aria-disabled), toca erro e mostra a dica no LCD', () => {
    expect(source).toContain('aria-disabled={option.disabled');
    expect(source).not.toMatch(/\sdisabled=\{/);
    expect(source).toContain("sfx.play('error')");
    expect(source).toContain('data-lcd={option.hint}');
  });

  it('caixa dupla com ▶ na opção do cursor (styles.css .choice)', () => {
    expect(statesCss).toMatch(/\.cs-choose\s*\{[^}]*border: 4px double var\(--ink\)/);
    expect(statesCss).toMatch(/\.cs-choose-option[^{]*::before\s*\{[^}]*content: '▶'/);
    expect(statesCss).toMatch(/\.cs-choose-option\s*\{[^}]*min-height: 44px/);
  });
});

describe('palco da ficha parametrizado (a Pokédex não muda)', () => {
  it('nav, links, sprite e textos viram props com o padrão da Pokédex', () => {
    expect(stage).toContain("navClass = 'pokedex-species-side-nav'");
    expect(stage).toContain('prevHref');
    expect(stage).toContain('nextHref');
    expect(stage).toContain('renderSprite = defaultSprite');
    expect(stage).toContain('labels');
  });
});
