import { describe, expect, it } from 'vitest';
import indexHtml from '../../index.html?raw';
import shellSource from './ConsoleShell.tsx?raw';
import reducedMotionSource from './reducedMotion.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const css = import.meta.glob(['./console.css', './screens/title.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const consoleCss = css['./console.css'] ?? '';
const titleCss = css['./screens/title.css'] ?? '';

describe('portão final: menores sem mudança de desenho', () => {
  it('a11y 6: o LED amarelo e o t-fastblink piscam a 0,4 s (menos de 3 por segundo)', () => {
    expect(consoleCss).toContain('animation: cs-led-blink 0.4s steps(2, jump-none) infinite;');
    expect(titleCss).toContain('animation: t-fastblink 0.4s steps(2, start) infinite;');
    expect(consoleCss).not.toContain('cs-led-blink 0.34s');
    expect(titleCss).not.toContain('t-fastblink 0.34s');
  });

  it('a11y 7: a cor da barra do navegador é o creme --cream', () => {
    expect(indexHtml).toContain('<meta name="theme-color" content="#f4ecdc" />');
  });

  it('motion 3: a tampa só fica marcada se o computador já cabe quando o título monta', () => {
    expect(reducedMotionSource).toContain(
      "export const LID_MEDIA = '(min-width: 900px) and (min-height: 520px)';",
    );
    expect(reducedMotionSource).toContain('export function lidFitsNow(): boolean');
    expect(shellSource).toMatch(
      /useState\(\(\) => titleOn && !prefersReducedMotion\(\) && lidFitsNow\(\)\)/,
    );
    expect(titleCss).toContain(
      '@media (min-width: 900px) and (min-height: 520px) and (prefers-reduced-motion: no-preference)',
    );
  });
});

describe('polimento final: casca sem objeto novo a cada renderização', () => {
  it('sem minis declarados, a casca usa uma constante do módulo (o efeito do learnFromMinis não roda à toa)', () => {
    expect(shellSource).toMatch(/^const NO_MINIS: \{ left\?: string; right\?: string \} = Object\.freeze\(\{\}\);$/m);
    expect(shellSource).toContain('const minis = chrome?.minis ?? NO_MINIS;');
    expect(shellSource).not.toContain('chrome?.minis ?? {}');
  });
});

// Arte r2 (F2): a Poké Ball do LCD (sem nível lido) parecia quase vazia na caixa. Ela é desenhada em escala inteira
// do PNG de 32px (a bola tem 18px): 2× (bola de 36px) quando a caixa do mini a comporta, senão 1×, nunca fracionária.
describe('polimento final: a Poké Ball do LCD em escala inteira', () => {
  it('o tamanho é 32px ou 64px (round em degraus de 32px), sem escala fracionária de --u', () => {
    const rule = consoleCss.match(/\.cs-minis \.cs-mini-icon \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toContain('width: 32px;');
    expect(rule).toContain('height: 32px;');
    expect(rule).toContain('image-rendering: pixelated;');
    const scaled =
      consoleCss.match(
        /@supports \(width: round\(down, 1px, 1px\)\) \{\s*\.cs-minis \.cs-mini-icon \{[^}]*\}/,
      )?.[0] ?? '';
    expect(scaled).toContain('width: clamp(32px, round(down, calc(4.95 * var(--u)), 32px), 64px);');
    expect(scaled).toContain('height: clamp(32px, round(down, calc(4.95 * var(--u)), 32px), 64px);');
    expect(rule).not.toContain('calc(2.4 * var(--u))');
  });
});
