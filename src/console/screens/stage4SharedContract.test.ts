import { describe, expect, it } from 'vitest';
import benefitsPageSource from '../../features/benefits/BenefitsPage.tsx?raw';
import boxPage from '../../features/collection/OwnedPokemonCollectionPageReal.tsx?raw';
import bagPageSource from '../../features/inventory/InventoryPage.tsx?raw';
import teamPage from '../../features/team/TeamPage.tsx?raw';
import statusStrip from './collection/StatusStrip.tsx?raw';
import detailCard from './DetailCard.tsx?raw';
import screenState from './ScreenState.tsx?raw';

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

/** Os px de todo tamanho de fonte de um bloco: px, rem e em (1rem = 1em = 16px). */
function fontSizesPx(block: string): number[] {
  return [
    ...block.matchAll(/font(?:-size)?:\s*(?:[a-z0-9 ]*\s)?(\d+(?:\.\d+)?)(px|rem|em)\b/g),
  ].map((m) => Number(m[1]) * (m[2] === 'px' ? 1 : 16));
}

describe('etapa 4: peças compartilhadas', () => {
  it('a faixa tem classe base e os 7 kinds (a loja entrou na etapa 5, os Sistemas na 6)', () => {
    expect(statusStrip).toContain('cs-strip');
    expect(statusStrip).toContain(
      "export type StripKind = 'box' | 'team' | 'bag' | 'benefits' | 'journey' | 'store' | 'systems';",
    );
    expect(statusStrip).toContain('className={`cs-strip $' + '{kind}-strip');
    // a altura fixa da faixa (o min-height igual ao lado era redundante e saiu: etapa 8, Task 4, B3)
    expect(parts).toMatch(/\.cs-strip\s*\{[^}]*[^-]height: var\(--strip-h\)/);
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
    expect(shared).toMatch(
      /\.cs-screen-state-action\.is-game\s*\{[^}]*15px ?\/ ?1\.2 var\(--font-game\)/,
    );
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
    // a arte do cartão compartilhável (trainer-card-art.css, etapa 8) é a exceção de cor aprovada, como o title.css
    for (const [path, css] of stageCss.filter(
      ([path]) => path !== './journey/trainer-card-art.css',
    )) {
      expect(css.match(/#[0-9a-f]{3,8}\b/gi) ?? [], path).toEqual([]);
    }
  });

  it('o teste de fonte lê px, rem e em (etapa 8, Task 4, B1: antes só px)', () => {
    expect(fontSizesPx('a { font: 0.8rem / 1.2 var(--font-game); }')).toEqual([12.8]);
    expect(fontSizesPx('a { font-size: 1em; }')).toEqual([16]);
    expect(fontSizesPx('a { font: 15px / 1.3 var(--font-game); }')).toEqual([15]);
  });

  it('fonte: DotGothic nunca abaixo de 15px', () => {
    for (const [path, css] of stageCss) {
      for (const block of css.match(/[^{}]*\{[^{}]*\}/g) ?? []) {
        if (!block.includes('var(--font-game)')) continue;
        for (const size of fontSizesPx(block))
          expect(size, `${path}: ${block.trim().slice(0, 60)}`).toBeGreaterThanOrEqual(15);
      }
    }
  });
});

describe('etapa 4 — rodada 3 do portão (arte 5): arte genérica numa escala só', () => {
  const bagCss = cssFiles['./bag/bag-screen.css'] ?? '';
  const benefitsCss = cssFiles['./benefits/benefits-screen.css'] ?? '';

  it('o cartão marca a arte genérica e, no pc, o palco dela tem a altura do bloco de texto', () => {
    expect(detailCard).toContain("className={`dt-art${genericArt ? ' is-generic' : ''}`}");
    expect(shared).toMatch(
      /\.cs-detail \.dt:has\(> \.dt-pill\):has\(> \.dt-art\.is-generic\) \{\s*grid-template-areas:\s*"\. \."\s*"art cat"/,
    );
    expect(bagPageSource).toContain('genericArt={!openRow.icon}');
    expect(benefitsPageSource).toMatch(/genericArt=\{!isBannerArt\(openRow\.art\)\}/);
  });

  it('saquinho e ovo: 4× no cartão (pc e celular), 3× no cartão compacto da tela baixa', () => {
    // saquinho: pixel de 2px da arte → scale 2 = 4×, scale 1.5 = 3×
    expect(bagCss).toMatch(/\n\.bag-detail \.dt-art > \.bag-sack \{\s*scale: 2;/);
    expect(bagCss).toMatch(/\[data-short\] \.bag-detail \.dt-art > \.bag-sack \{\s*scale: 1\.5;/);
    expect(bagCss).not.toMatch(/scale: 2\.5;/);
    // ovo: PNG de 32px → 128px = 4×, 96px = 3×; nunca 256px (8×)
    expect(benefitsCss).toMatch(
      /\.benefit-detail \.dt-art > \.benefit-art:not\(\.is-banner\) \{\s*width: 128px;/,
    );
    expect(benefitsCss).not.toMatch(/benefit-art[^{]*:not\(\.is-banner\)[^{]*\{\s*width: 256px;/);
  });
});

describe('etapa 4 — rodada 3: tela de estado inteira na tela baixa', () => {
  it('no celular baixo em pé a marca sai da tela de estado (nada pela metade no alto)', () => {
    expect(shared).toMatch(
      /@container \(max-width: 439px\) \{\s*#console-screen\[data-short\] \.cs-screen-state-main > \.cs-mark-ball,\s*#console-screen\[data-short\] \.cs-screen-state-main > \.cs-mark-question \{\s*display: none;/,
    );
  });

  it('no deitado o Rotom da tela de estado não passa sob a barra de dicas (vãos e fala compactos)', () => {
    expect(shared).toMatch(
      /#console-screen\[data-short\] \.cs-screen-state \{\s*gap: 10px;\s*padding-block: 8px;/,
    );
    expect(shared).toMatch(
      /#console-screen\[data-short\] \.cs-screen-state-talk \.cs-rotom \{\s*min-height: 0;/,
    );
  });
});

/** Tira os blocos `@keyframes` (chaves aninhadas): um quadro de animação pode partir de opacidade 0. */
function withoutKeyframes(css: string): string {
  let out = '';
  let i = 0;
  while (i < css.length) {
    const at = css.indexOf('@keyframes', i);
    if (at < 0) return out + css.slice(i);
    out += css.slice(i, at);
    let j = css.indexOf('{', at);
    let depth = 0;
    for (; j < css.length; j++) {
      if (css[j] === '{') depth++;
      else if (css[j] === '}' && --depth === 0) break;
    }
    i = j + 1;
  }
  return out;
}

describe('etapa 4 — rodada 4: sem dobra por opacidade (D1)', () => {
  it('nenhuma regra da etapa 4 esconde um item por opacidade 0 (texto some, foco some)', () => {
    expect(stageCss.length).toBeGreaterThan(3);
    for (const [path, css] of stageCss) {
      const rules = withoutKeyframes(css.replace(/\/\*[\s\S]*?\*\//g, ''));
      expect(rules, path).not.toMatch(/(^|[;{\s])opacity:\s*0(\.0+)?\s*(;|\}|!)/);
      expect(css, path).not.toContain('data-fold');
    }
  });

  it('o mecanismo da dobra saiu (foldClip, useFoldClip, data-fold-*)', () => {
    const fold = import.meta.glob(['./journey/foldClip.ts', './journey/foldClip.test.ts']);
    expect(Object.keys(fold)).toEqual([]);
    const tsx = import.meta.glob(['./journey/*.tsx', '../../features/journey/*.tsx'], {
      query: '?raw',
      import: 'default',
      eager: true,
    }) as Record<string, string>;
    expect(Object.keys(tsx).length).toBeGreaterThan(3);
    for (const [path, source] of Object.entries(tsx)) {
      expect(source, path).not.toMatch(/useFoldClip|data-fold|foldClip/);
    }
  });
});
