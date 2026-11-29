import { describe, expect, it } from 'vitest';

/*
 * Contrato do portão r1 (arte 3): nenhuma placa em Press Start com minúsculas na mesa inteira. A única minúscula
 * aprovada é o "é" de POKéMON. Nomes de gente (jogador, Pokémon) nunca entram numa placa: vão em Atkinson.
 */

const sources = import.meta.glob(
  ['/src/professor/**/*.tsx', '/src/features/admin/*.tsx', '!/src/**/*.test.tsx'],
  { query: '?raw', import: 'default', eager: true },
) as Record<string, string>;

const cssFiles = import.meta.glob('./admin.css', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const css = cssFiles['./admin.css'] ?? '';

/** Sem o "é" aprovado, sobra alguma minúscula? */
const lower = (text: string) => /\p{Ll}/u.test(text.replaceAll('é', ''));

describe('placas em Press Start: só maiúsculas', () => {
  it('a varredura enxerga as páginas da mesa', () => {
    expect(Object.keys(sources).length).toBeGreaterThan(20);
  });

  it('todo texto fixo de PlateText está em maiúsculas', () => {
    for (const [name, source] of Object.entries(sources)) {
      for (const match of source.matchAll(/<PlateText text="([^"]*)"/g)) {
        expect(lower(match[1] ?? ''), `${name}: ${match[1]}`).toBe(false);
      }
      for (const match of source.matchAll(/<PlateText text=\{([^}]*)\}/g)) {
        // só os textos dos ramos (? 'A' : 'B'), não as comparações (=== 'loading')
        for (const literal of (match[1] ?? '').matchAll(/[?:]\s*'([^']*)'/g)) {
          expect(lower(literal[1] ?? ''), `${name}: ${literal[1]}`).toBe(false);
        }
      }
    }
  });

  it('o título da confirmação nunca é montado com nomes (template) e o h1 da ficha não é placa', () => {
    for (const [name, source] of Object.entries(sources)) {
      expect(source, name).not.toMatch(/<DeskConfirm[^>]*?\btitle=\{`/s);
      expect(source, name).not.toMatch(/title: `[^`]*\$\{/);
    }
    const hero = sources['/src/professor/player360/PlayerHero.tsx'] ?? '';
    expect(hero).not.toMatch(/<h1[^>]*>\s*<PlateText/);
  });

  it('o nome do jogador no topo da ficha: Atkinson 700 entre 20 e 22px', () => {
    const rule = css.match(/\.pd-hero-name\s*\{([^}]*)\}/)?.[1] ?? '';
    expect(rule).toContain('font-family: var(--font-work)');
    expect(rule).toContain('font-weight: 700');
    const size = Number(rule.match(/font-size:\s*(\d+)px/)?.[1]);
    expect(size).toBeGreaterThanOrEqual(20);
    expect(size).toBeLessThanOrEqual(22);
  });
});
