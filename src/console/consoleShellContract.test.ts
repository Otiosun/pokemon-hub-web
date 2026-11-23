import { describe, expect, it } from 'vitest';
import appSource from '../App.tsx?raw';
import shellSource from './ConsoleShell.tsx?raw';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./console.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const cssSource = cssFiles['./console.css'] ?? '';

describe('casca do console', () => {
  it('envolve as rotas do jogador no console', () => {
    expect(appSource).toContain('<ConsoleShell');
  });

  it('tem a tela e os botões A, B e START', () => {
    expect(shellSource).toContain('id="console-screen"');
    expect(shellSource).toContain('data-console-action="a"');
    expect(shellSource).toContain('data-console-action="b"');
    expect(shellSource).toContain('data-console-action="start"');
  });

  it('tem as seis skins, movimento reduzido e nenhum desfoque', () => {
    expect(cssSource.length).toBeGreaterThan(0);
    for (const s of ['kanto', 'pikachu', 'sombra', 'mare', 'champion', 'perola']) {
      expect(cssSource).toContain(`[data-skin='${s}']`);
    }
    expect(cssSource).toContain('@media (prefers-reduced-motion: reduce)');
    expect(cssSource).not.toMatch(/blur\(|backdrop-filter/);
  });
});
