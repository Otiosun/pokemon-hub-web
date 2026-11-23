import { describe, expect, it } from 'vitest';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const cssFiles = import.meta.glob('./{fonts,tokens}.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const fontFiles = import.meta.glob('../../public/fonts/*.woff2', { query: '?url', import: 'default' });

const fontsCss = cssFiles['./fonts.css'] ?? '';
const tokensCss = cssFiles['./tokens.css'] ?? '';

describe('fontes e tokens do console', () => {
  it('declara só fontes locais que existem em public/fonts', () => {
    const urls = [...fontsCss.matchAll(/url\(['"]?([^'")]+)['"]?\)/g)].map((m) => m[1] ?? '');
    expect(urls.length).toBe(4);
    for (const url of urls) {
      expect(url.startsWith('/fonts/')).toBe(true);
      expect(Object.keys(fontFiles)).toContain(`../../public${url}`);
    }
    for (const family of ['Press Start 2P', 'DotGothic16', 'Atkinson Hyperlegible']) {
      expect(fontsCss).toContain(`font-family: '${family}'`);
    }
  });
  it('tem a paleta aprovada', () => {
    for (const pair of ['--cream: #f4ecdc', '--ink: #2b2b2b', '--red: #d9433f', '--red-dark: #a92f2c',
      '--teal: #187c8d', '--gold: #9a7621', '--neon: #b026ff', '--cream-2: #e9dcc3']) {
      expect(tokensCss).toContain(pair);
    }
  });
});
