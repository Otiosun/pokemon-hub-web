import { describe, expect, it } from 'vitest';
import context from './ConsoleContext.tsx?raw';
import shell from './ConsoleShell.tsx?raw';
import { isDpadKey, touchVisibleHints } from './consoleHints';
import { isShortScreen, moreShouldBlink, SHORT_SCREEN_PX } from './shortScreen';

const cssFiles = import.meta.glob(['./console.css'], { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
const css = cssFiles['./console.css'] ?? '';

describe('dicas do direcional (E5)', () => {
  it('▲▼ e ▲ ▼ são a mesma tecla do direcional', () => {
    expect(isDpadKey('▲▼')).toBe(true);
    expect(isDpadKey('▲ ▼')).toBe(true);
    expect(isDpadKey('◀▶')).toBe(true);
    expect(isDpadKey('A')).toBe(false);
  });

  it('com o menu aberto, o celular mostra A confirmar e B voltar (o ▲▼ sai primeiro)', () => {
    const shown = touchVisibleHints([
      ['▲▼', 'escolher'],
      ['A', 'confirmar'],
      ['B', 'voltar'],
    ] as const);
    expect(shown.map(([key]) => key)).toEqual(['A', 'B']);
  });
});

describe('▼ "tem mais" na barra de dicas (E1)', () => {
  it('a tela declara more e a casca desenha o ▼ na ponta da barra (nunca no conteúdo)', () => {
    expect(context).toContain('more?: boolean;');
    expect(shell).toContain("const showMore = !titleOn && !menuChrome && chrome?.more === true;");
    expect(shell).toContain('`cs-hints-more$' + "{blink ? '' : ' is-still'}`");
  });

  it('pisca 3× só na primeira vez em cada tela (F7): a tela já vista mostra o ▼ parado', () => {
    const seen = new Set<string>();
    expect(moreShouldBlink(seen, '/pokemon|')).toBe(true);
    seen.add('/pokemon|');
    expect(moreShouldBlink(seen, '/pokemon|')).toBe(false);
    expect(moreShouldBlink(seen, '/pokemon|filters')).toBe(true);
    expect(shell).toContain('const moreKey = `$' + "{path.split(/[?#]/)[0]}|$" + "{chrome?.subview ?? ''}`;");
    expect(css).toMatch(/\.cs-hints-more\.is-still\s*\{\s*animation: none;/);
  });

  it('as dicas cortam antes do ▼ (padding próprio, F7) e o ponto da dica longa tem respiro (F9)', () => {
    expect(shell).toContain('<span className="cs-hints-row">{hints}</span>');
    expect(css).toMatch(/\.cs-hints-row\s*\{[^}]*overflow: hidden/);
    expect(css).toMatch(/\.cs-hints\.has-more\s*\{[^}]*padding-right: 38px/);
    expect(css).toMatch(/\.cs-hint-dot\s*\{\s*margin-inline: 4px;/);
  });

  it('portão final F17: a 320 a linha termina 6px antes do ▼ (33px), o bastante para "A tentar de novo  B fechar"', () => {
    const narrow = css.slice(css.search(/@media \(max-width: 359px\) \{\s*\.cs-hint \.cs-hint-more/) + 1);
    expect(narrow).toMatch(/^[^@]*\.cs-hints\.has-more\s*\{\s*padding-right: 33px;/);
  });
});

describe('tela baixa (F1)', () => {
  it('a altura útil da tela do console abaixo de 360px é baixa; a casca marca data-short', () => {
    expect(SHORT_SCREEN_PX).toBe(360);
    expect(isShortScreen(203)).toBe(true);
    expect(isShortScreen(281)).toBe(true);
    expect(isShortScreen(359)).toBe(true);
    expect(isShortScreen(360)).toBe(false);
    expect(isShortScreen(469)).toBe(false);
    expect(isShortScreen(0)).toBe(false);
    expect(shell).toContain("screen.setAttribute('data-short', '')");
    // code-r5: digitando (teclado do celular encolhe a tela) o arranjo não troca; remede quando o campo perde o foco
    // etapa 8, A10: a decisão com o campo focado é a função pura nextShortMark (girar e fechar o teclado remedem)
    expect(shell).toMatch(
      /editableFocused:\s+isEditableTarget\(document\.activeElement\) && screen\.contains\(document\.activeElement\),/,
    );
    expect(shell).toContain("screen.addEventListener('focusout', afterField);");
  });
});

describe('recuo da barra de dicas (r3, arte 7)', () => {
  it('a primeira dica à vista começa na borda, com ou sem dica do direcional escondida antes dela', () => {
    // celular: o direcional e as só do computador saem; a primeira que fica não herda o respiro entre pares
    expect(css).toContain(
      '.cs-hint:nth-child(1 of .cs-hint:not(.is-dpad, .is-desk)) {\n    margin-left: 0;',
    );
    // computador: a dica só do celular (✚) sai; a seguinte começa na borda
    expect(css).toContain('.cs-hint:nth-child(1 of .cs-hint:not(.is-touch)) {\n    margin-left: 0;');
  });
});
