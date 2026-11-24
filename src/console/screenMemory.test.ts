import { describe, expect, it } from 'vitest';
import {
  knownLevelMini,
  readScreenItem,
  readScreenScroll,
  rememberScreenItem,
  rememberScreenScroll,
  rememberTrainerLevel,
} from './screenMemory';
import pokedexScroll from './screens/pokedex/pokedexScreenScroll.ts?raw';

describe('memória de tela (rolagem + item por tela, só de view)', () => {
  it('cada tela tem a sua rolagem: começa em 0, arredonda e nunca fica negativa', () => {
    expect(readScreenScroll('box')).toBe(0);
    rememberScreenScroll('box', 900);
    expect(readScreenScroll('box')).toBe(900);
    expect(readScreenScroll('pokedex')).toBe(0);
    rememberScreenScroll('pokedex', 120.6);
    expect(readScreenScroll('pokedex')).toBe(121);
    expect(readScreenScroll('box')).toBe(900);
    rememberScreenScroll('box', -5);
    expect(readScreenScroll('box')).toBe(0);
    rememberScreenScroll('box', Number.NaN);
    expect(readScreenScroll('box')).toBe(0);
  });

  it('cada tela lembra o seu item; null apaga', () => {
    expect(readScreenItem('box')).toBeNull();
    rememberScreenItem('box', 'abc-123');
    expect(readScreenItem('box')).toBe('abc-123');
    expect(readScreenItem('team')).toBeNull();
    rememberScreenItem('box', null);
    expect(readScreenItem('box')).toBeNull();
  });

  it('a memória da Pokédex passa a usar a memória de tela (mesma API exportada)', () => {
    expect(pokedexScroll).toContain("from '../../screenMemory'");
    for (const name of [
      'rememberPokedexScreenScroll',
      'readPokedexScreenScroll',
      'rememberPokedexScreenCard',
      'readPokedexScreenCard',
    ]) {
      expect(pokedexScroll).toContain(`export function ${name}(`);
    }
  });
});

describe('nível conhecido nos minis (G8)', () => {
  it('sem nível lido: nada; com nível: Nv{n}', () => {
    rememberTrainerLevel(null);
    expect(knownLevelMini()).toBe('');
    rememberTrainerLevel(73);
    expect(knownLevelMini()).toBe('Nv73');
    rememberTrainerLevel(null);
  });
});
