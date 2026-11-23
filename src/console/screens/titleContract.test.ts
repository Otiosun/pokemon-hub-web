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
