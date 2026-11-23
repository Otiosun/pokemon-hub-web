import { describe, expect, it } from 'vitest';
import {
  getPokemonImageSources,
  type PokemonFacing,
  type PokemonImageRole,
} from './pokemonVisualRegistry';

const ROOT = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon';
const s = (
  d: number,
  r: PokemonImageRole,
  v: 'regular' | 'shiny' = 'regular',
  f: PokemonFacing = 'front',
) => getPokemonImageSources(d, r, v, undefined, undefined, f).map((x) => x.src.replace(ROOT, ''));

describe('pixel sprites in the visual registry', () => {
  it('chains animated, still and official artwork', () => {
    expect(s(25, 'pixel-animated')).toEqual([
      '/versions/generation-v/black-white/animated/25.gif',
      '/25.png',
      '/other/official-artwork/25.png',
    ]);
  });

  it('skips the animated gif above dex 649', () => {
    expect(s(650, 'pixel-animated')).toEqual(['/650.png', '/other/official-artwork/650.png']);
  });

  it('resolves shiny and back variants', () => {
    expect(s(25, 'pixel-animated', 'shiny', 'back')[0]).toBe(
      '/versions/generation-v/black-white/animated/back/shiny/25.gif',
    );
    expect(s(25, 'pixel-animated', 'shiny')[0]).toBe(
      '/versions/generation-v/black-white/animated/shiny/25.gif',
    );
    expect(s(25, 'pixel-animated', 'regular', 'back')[0]).toBe(
      '/versions/generation-v/black-white/animated/back/25.gif',
    );
    expect(s(25, 'pixel', 'shiny', 'back')[0]).toBe('/back/shiny/25.png');
  });

  it('chains still pixel sprites', () => {
    expect(s(25, 'pixel', 'shiny')).toEqual(['/shiny/25.png', '/other/official-artwork/shiny/25.png']);
    expect(s(25, 'pixel', 'regular', 'back')).toEqual([
      '/back/25.png',
      '/25.png',
      '/other/official-artwork/25.png',
    ]);
  });

  it('returns nothing for alternate forms', () => {
    expect(getPokemonImageSources(25, 'pixel', 'regular', 'pikachu-cosplay', 'pikachu')).toEqual([]);
  });

  it('keeps old roles unchanged when facing is omitted', () => {
    expect(getPokemonImageSources(25, 'icon').map((x) => x.role)).toEqual([
      'icon',
      'home-artwork',
      'official-artwork',
    ]);
  });
});
