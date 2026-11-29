import { describe, expect, it } from 'vitest';

const cssFiles = import.meta.glob(['./console.css'], { query: '?raw', import: 'default', eager: true }) as Record<
  string,
  string
>;
const css = cssFiles['./console.css'] ?? '';

// a diagonal do canto de baixo à esquerda da moldura nunca pode entrar no vidro: ela é medida pela folga de baixo
// da moldura (--bezel-pb), não por porcentagem da altura (no celular alto 12% da altura passava da folga)
describe('canto chanfrado da moldura', () => {
  it('o recorte da moldura usa a folga de baixo, não 88% da altura', () => {
    const rule = css.match(/\.cs-bezel-plate::before,\s*\.cs-bezel-plate::after\s*\{[^}]*\}/)?.[0] ?? '';
    expect(rule).toContain('var(--bezel-pb)');
    expect(rule).not.toMatch(/,\s*0 88%\)/);
  });

  it('toda folga de baixo da moldura vem de --bezel-pb', () => {
    const bezelRules = [...css.matchAll(/\.cs-bezel\s*\{[^}]*\}/g)].map((m) => m[0]);
    expect(bezelRules.length).toBeGreaterThan(0);
    for (const rule of bezelRules) {
      const padding = rule.match(/padding:\s*([^;]+);/)?.[1];
      if (padding) expect(padding).toContain('var(--bezel-pb)');
    }
  });
});
