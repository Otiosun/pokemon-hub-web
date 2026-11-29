import { describe, expect, it } from 'vitest';
import shell from '../ConsoleShell.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const css = import.meta.glob(
  [
    './pokedex/pokedex-screen.css',
    './menu.css',
    './store/store-screen.css',
    './pokedex/pokedex-species.css',
    './collection/owned-detail.css',
    './fm/fm-screen.css',
  ],
  {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const flat = (text: string | undefined) =>
  (text ?? '').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s+/g, ' ');
const indexCss = flat(css['./pokedex/pokedex-screen.css']);
const menuCss = flat(css['./menu.css']);
const storeCss = flat(css['./store/store-screen.css']);
const speciesCss = flat(css['./pokedex/pokedex-species.css']);
const ownedCss = flat(css['./collection/owned-detail.css']);
const fmCss = flat(css['./fm/fm-screen.css']);
const sliceAfter = (text: string, marker: string) => text.slice(text.indexOf(marker) + marker.length);

/** Portão final, arte r1: só o que a crítica pediu, sem esticar, empurrar nem esconder para fugir da dobra. */
describe('F1: nomes da Pokédex nunca cortam glifo (tamanho pela largura do cartão)', () => {
  it('o cartão é o container do nome; o nome começa em 15px', () => {
    expect(indexCss).toMatch(/\.pdx-card \{[^}]*container: pdx-card \/ inline-size;/);
    expect(indexCss).toMatch(/\.pdx-card-name \{[^}]*font: 15px\/1\.2 var\(--font-game\);/);
  });

  it('desce em degraus inteiros 14 → 13 → 12px conforme o cartão estreita (10 letras a 0,5em cabem)', () => {
    expect(indexCss).toContain(
      '@container pdx-card (max-width: 76.49px) { .pdx-card-name { font-size: 14px; } }',
    );
    expect(indexCss).toContain(
      '@container pdx-card (max-width: 70.99px) { .pdx-card-name { font-size: 13px; } }',
    );
    expect(indexCss).toContain(
      '@container pdx-card (max-width: 65.49px) { .pdx-card-name { font-size: 12px; } }',
    );
  });

  it('o tamanho não depende mais da largura da janela', () => {
    expect(indexCss).not.toContain('@media (max-width: 359px) { .pdx-card-name');
  });
});

describe('F3: os 9 itens do MENU inteiros', () => {
  it('computador: fileiras de 52px e gap de 6px (5 × 52 + 4 × 6 = 284 cabem acima da descrição)', () => {
    const pc = sliceAfter(menuCss, '@media (min-width: 900px) and (min-height: 520px) {');
    expect(pc).toMatch(/^[^@]*\.hub-menu-grid \{ gap: 6px 18px; \}/);
    expect(pc).toMatch(
      /^[^@]*\.hub-menu-grid > \.hub-menu-tile \{ min-height: 52px; padding-block: 5px; \}/,
    );
    // o SISTEMAS da Ajuda (um .hub-menu-tile fora da grade) continua com 58px
    expect(pc).toMatch(/^[^@]*\.hub-menu-tile \{ min-height: 58px; font-size: 12px; \}/);
  });

  it('celular alto: fileiras de 64px com gap de 6px e o ícone 30px em cima do nome, os 9 cabem', () => {
    const tall = sliceAfter(menuCss, '@media (max-width: 899px) and (min-height: 760px) {');
    expect(tall).toMatch(
      /^[^@]*\.hub-menu-screen\.is-main > \.hub-menu-grid \{ flex: 1 1 auto; grid-auto-rows: minmax\(64px, 1fr\); row-gap: 6px; \}/,
    );
    expect(tall).toMatch(
      /^[^@]*\.hub-menu-grid > \.hub-menu-tile \{[^}]*gap: 4px; padding-block: 5px;/,
    );
    expect(tall).toMatch(
      /^[^@]*\.hub-menu-grid > \.hub-menu-tile img \{ width: 30px; height: 30px; \}/,
    );
  });

  it('a lista do MENU que continua embaixo mostra o ▼ na barra de dicas (como as sub-telas)', () => {
    expect(shell).toContain(
      "document.querySelector<HTMLElement>('#hub-global-menu .hub-menu-grid')",
    );
    expect(shell).toContain("menuView === 'main' ? MENU_MAIN_CONTENT : MENU_SUB_CONTENT");
    expect(shell).toContain(
      'const hintsMore = showMore || (!titleOn && menuView !== null && subMore);',
    );
  });
});

describe('F4: o anel do cursor do carrinho abraça o cartão da linha', () => {
  it('o título com o cursor não desenha o anel; o cartão da linha desenha (neon, 2 degraus)', () => {
    expect(storeCss).toContain(
      '#console-screen .store-line-title.store-read[data-cursor]:focus-visible, #console-screen .store-line-title.store-read[data-cursor][data-cursor-on]:focus { outline-color: transparent; animation: none; }',
    );
    expect(storeCss).toContain(
      '#console-screen .store-line:has(> .store-line-title[data-cursor]:focus-visible), #console-screen .store-line:has(> .store-line-title[data-cursor][data-cursor-on]:focus) { outline: 3px solid var(--neon-soft); outline-offset: 2px; animation: store-cursor 0.6s steps(2, jump-none) infinite; }',
    );
  });

  it('movimento reduzido: o anel do cartão fica parado', () => {
    const reduced = storeCss.slice(storeCss.lastIndexOf('@media (prefers-reduced-motion: reduce)'));
    expect(reduced).toContain('#console-screen .store-line:has(> .store-line-title[data-cursor][data-cursor-on]:focus) { animation: none; }');
  });
});

describe('F8: a faixa do pé da tabela da ficha no computador não fica vazia', () => {
  // a faixa que cobre a linha que a borda cortaria (Q6, F9) diz que a tabela continua: o ▼ pequeno no meio, que só
  // aparece quando a faixa tem altura para ele (14px ou mais), e o mesmo papel pautado da tela
  it('Pokédex: a faixa da coluna leva o ▼ (escondido do leitor) só quando cabe', () => {
    const veil = speciesCss.slice(speciesCss.indexOf('.pds-info::after {'));
    const rule = veil.slice(0, veil.indexOf('}'));
    expect(rule).toContain("content: '▼' / '';");
    expect(rule).toContain('font-size: clamp(0px, (var(--pds-fold, 0px) - 13px) * 100, 15px);');
    expect(rule).toContain('line-height: var(--pds-fold, 0px);');
    expect(rule).toContain('text-align: center;');
  });

  it('ficha do Pokémon: a faixa do pé da coluna leva o ▼ quando cabe (creme chapado: sem degradê neste arquivo)', () => {
    const veil = ownedCss.slice(ownedCss.indexOf('.odt-screen .odt-info::after {'));
    const rule = veil.slice(0, veil.indexOf('}'));
    expect(rule).toContain("content: '▼' / '';");
    expect(rule).toContain('font-size: clamp(0px, (var(--odt-fold-bottom, 12px) - 13px) * 100, 15px);');
    expect(rule).toContain('line-height: var(--odt-fold-bottom, 12px);');
    expect(rule).toContain('background: var(--cream);');
  });
});

describe('F8: o nome da faixa da FM sem palavra sozinha na 2ª linha', () => {
  it('o título tocando e o nome na lista quebram equilibrados (text-wrap: balance)', () => {
    expect(fmCss).toMatch(/\.fm-title \{[^}]*text-wrap: balance;/);
    expect(fmCss).toMatch(/\.fm-track-name b \{[^}]*text-wrap: balance;/);
  });
});
