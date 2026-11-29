import { describe, expect, it } from 'vitest';
import main from '../../main.tsx?raw';
import shell from '../ConsoleShell.tsx?raw';
import title from './TitleScreen.tsx?raw';
import boot from '../titleBoot.ts?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./title.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = cssFiles['./title.css'] ?? '';

describe('tela-título', () => {
  it('decide antes de montar o app (o hook de sessão limpa o #hub_ticket depois)', () => {
    expect(main).toContain('shouldShowTitle(');
    expect(main.indexOf('shouldShowTitle(')).toBeLessThan(main.indexOf('createRoot('));
  });

  it('usa a arte local da SILPHWAVE e um PRESS START de verdade', () => {
    expect(boot).toContain('/assets/console/titulo.webp');
    expect(boot).toContain('/assets/console/titulo-1024.webp');
    expect(title).toContain('srcSet={TITLE_ART_SRCSET}');
    expect(title).toContain('fetchPriority="high"');
    expect(title).toContain('PRESS START');
    expect(title).toContain('SILPHWAVE');
    expect(title).toMatch(/<button[^>]*type="button"/);
    expect(title).not.toMatch(/https?:\/\//);
  });

  it('em volta da arte há um campo de cor (nenhuma cópia da arte é baixada) e o título é o marco principal', () => {
    expect(title).not.toContain('titulo-fundo');
    expect(css).toContain('linear-gradient(180deg, #2b2550, #4a3f8a 50%, #2b2550)');
    expect(title).toContain('<main className="cs-title"');
  });

  it('PRESS START nunca encosta na borda do vidro e pisca no máximo ~5s', () => {
    // tela larga: 16px em cima e embaixo; em pé: a placa fica 12px acima do pé do vidro
    expect(css).toContain('calc(100cqh - 32px)');
    expect(css).toContain('bottom: calc(100% - 100cqh + 12px');
    expect(css).toContain('t-blinkp 1.1s steps(2, start) 4');
    expect(css).toContain('t-pulse 2.2s steps(4) 2');
    expect(css).toContain('font: max(2.2cqw, 9px)');
    // tela larga: 1,5% de arte abaixo do anel; aro e sombra dura no quadrado
    expect(css).toContain('bottom: max(1.8%, 8px);');
    expect(css).toContain('0 0 0 2px #2b2550');
    // textos da arte com piso de 9px
    expect(css).toContain('font: max(9px, 2.35cqw)');
    expect(css).toContain('font: max(9px, 2.3cqw)');
  });

  it('cenário leve: sem mix-blend-mode e com poucos tempos fixos', () => {
    expect(css).not.toContain('mix-blend-mode');
    expect(title).not.toMatch(/'--d': sec\(r\(/);
  });

  it('mora dentro da tela do console', () => {
    expect(shell).toContain('<TitleScreen');
  });

  it('tem logo em degraus, tampa suave e versão reduzida sem desfoque', () => {
    expect(css.length).toBeGreaterThan(0);
    expect(css).toContain('steps(12)');
    expect(css).toContain('cubic-bezier(0.3, 0.05, 0.25, 1.1)');
    expect(css).toContain('@media (prefers-reduced-motion: reduce)');
    expect(css).not.toMatch(/blur\(|backdrop-filter/);
  });
});
