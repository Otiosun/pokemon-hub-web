import { describe, expect, it } from 'vitest';

// Vitest devolve vazio para `import x from './a.css?raw'`; o glob com query lê o texto de verdade.
const css = import.meta.glob(['./pokedex/pokedex-screen.css'], {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>;
const flat = (text: string | undefined) =>
  (text ?? '').replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s+/g, ' ');
const indexCss = flat(css['./pokedex/pokedex-screen.css']);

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
