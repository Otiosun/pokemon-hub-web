import { describe, expect, it } from 'vitest';
import indexCss from './pokedex-screen.css?raw';
import speciesCss from './pokedex-species.css?raw';

/**
 * Fix round 1 da Task 8 (captura, target-44): alvos de toque de 44px sem mudar nada à vista. A área a mais é
 * invisível e fica dentro da moldura do próprio grupo (a borda de 3px da barra de busca; o padding 2px + borda 3px
 * do seletor NORMAL/SHINY), sem encostar no alvo vizinho.
 */
const block = (css: string, selector: string) => {
  const start = css.indexOf(`${selector} {`);
  return start < 0 ? '' : css.slice(start, css.indexOf('}', start) + 1);
};

describe('alvos de 44px invisíveis na Pokédex', () => {
  it('BUSCAR: o ::before cobre a borda de 3px da barra (38 + 6 = 44)', () => {
    expect(block(indexCss, '.pdx-search-key::before')).toMatch(/content: '';[\s\S]*position: absolute;[\s\S]*inset: -3px 0;/);
    expect(indexCss).toMatch(/\.pdx-search-key \{[^}]*position: relative;/);
  });

  it('o campo da busca se estica sobre a borda da barra (margem -3px, fundo transparente)', () => {
    expect(block(indexCss, '.pdx-search-field')).toMatch(/margin-block: -3px;/);
    expect(block(indexCss, '.pdx-search-field')).toMatch(/background: transparent;/);
  });

  it('NORMAL/SHINY: o ::before cobre 4px de cada lado, dentro do padding + borda do seletor (36 + 8 = 44)', () => {
    expect(block(speciesCss, '.pds-variant::before')).toMatch(/content: '';[\s\S]*position: absolute;[\s\S]*inset: -4px 0;/);
    expect(speciesCss).toMatch(/\.pds-variant \{[^}]*position: relative;/);
  });

  it('TENTAR NOVAMENTE (3D indisponível): o ::after sobe 14px por fora da borda de 2px (30 + 14 = 44)', () => {
    expect(speciesCss).toMatch(/\.pds-chip-button::after \{\s*content: '';\s*position: absolute;\s*inset: -16px -4px 0;/);
  });
});
