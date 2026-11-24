import { describe, expect, it } from 'vitest';
import teamPage from '../../features/team/TeamPage.tsx?raw';
import boxPage from '../../features/collection/OwnedPokemonCollectionPageReal.tsx?raw';
import detailCard from './DetailCard.tsx?raw';
import screenState from './ScreenState.tsx?raw';
import statusStrip from './collection/StatusStrip.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob(
  [
    './collection/owned-parts.css',
    './stage4-shared.css',
    './journey/*.css',
    './bag/*.css',
    './benefits/*.css',
    '../../styles/tokens.css',
  ],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;
const parts = cssFiles['./collection/owned-parts.css'] ?? '';
const shared = cssFiles['./stage4-shared.css'] ?? '';
const tokens = cssFiles['../../styles/tokens.css'] ?? '';
const stageCss = Object.entries(cssFiles).filter(
  ([path]) => path === './stage4-shared.css' || /\.\/(journey|bag|benefits)\//.test(path),
);

describe('etapa 4: peças compartilhadas', () => {
  it('a faixa tem classe base e os 5 kinds', () => {
    expect(statusStrip).toContain('cs-strip');
    expect(statusStrip).toContain("export type StripKind = 'box' | 'team' | 'bag' | 'benefits' | 'journey';");
    expect(statusStrip).toContain('className={`cs-strip $' + '{kind}-strip');
    expect(parts).toMatch(/\.cs-strip\s*\{[^}]*min-height/);
    expect(boxPage).toContain('kind="box"');
    expect(teamPage).toContain('kind="team"');
  });

  it('a tela de estado fala pelo Rotom e a ação é um botão do cursor', () => {
    expect(screenState).toContain('<RotomDialog');
    expect(screenState).toContain('plateClass(');
    expect(screenState).toMatch(/<button[^>]*data-cursor=""[^>]*data-lcd=/s);
  });

  it('rótulo da ação e categoria passam por plateFont (acento vira DotGothic 15px)', () => {
    expect(screenState).toContain("plateFont(action.label) === 'game'");
    expect(detailCard).toContain("plateFont(category) === 'game'");
    expect(shared).toMatch(/\.cs-screen-state-action\.is-game\s*\{[^}]*15px ?\/ ?1\.2 var\(--font-game\)/);
    expect(shared).toMatch(/\.dt-category\.is-game\s*\{[^}]*15px ?\/ ?1\.3 var\(--font-game\)/);
    expect(shared).toMatch(/img\[src\*=["']\.png\?["']\]/);
  });

  it('o cartão de detalhe: fatos em <dl>, pixelado só para .png', () => {
    expect(detailCard).toContain('<dl');
    expect(shared).toMatch(/\.dt-art[^{}]*\{[^{}]*\}/);
    expect(shared).toContain('image-rendering: pixelated');
  });

  it('o azul dos botões A é o único token novo', () => {
    expect(tokens).toContain('--accent-blue: #2b9be0;');
  });

  it('paleta: nenhum hex nos CSS de tela da etapa 4', () => {
    expect(stageCss.length).toBeGreaterThan(0);
    for (const [path, css] of stageCss) {
      expect(css.match(/#[0-9a-f]{3,8}\b/gi) ?? [], path).toEqual([]);
    }
  });

  it('fonte: DotGothic nunca abaixo de 15px', () => {
    for (const [path, css] of stageCss) {
      for (const block of css.match(/[^{}]*\{[^{}]*\}/g) ?? []) {
        if (!block.includes('var(--font-game)')) continue;
        const sizes = [...block.matchAll(/font(?:-size)?:\s*(?:[a-z0-9 ]*\s)?(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]));
        for (const size of sizes) expect(size, `${path}: ${block.trim().slice(0, 60)}`).toBeGreaterThanOrEqual(15);
      }
    }
  });
});
