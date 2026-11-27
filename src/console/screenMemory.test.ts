import { describe, expect, it } from 'vitest';
import boxPage from '../features/collection/OwnedPokemonCollectionPageReal.tsx?raw';
import detailPage from '../features/collection/OwnedPokemonDetailPageReal.tsx?raw';
import pokedexIndex from '../features/pokedex/PokedexIndexPage.tsx?raw';
import teamPage from '../features/team/TeamPage.tsx?raw';
import {
  knownLevelMini,
  opensHere,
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

// Etapa 8, A18 (e3 L29): o clique que abre em outra aba do navegador (Ctrl/⌘, Shift, Alt ou o botão do meio) não
// mexe na memória desta tela — ela continua onde estava.
describe('opensHere: só o clique que abre aqui grava a memória (A18)', () => {
  const plain = { button: 0, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false };

  it('o clique primário sem modificador abre aqui', () => {
    expect(opensHere(plain)).toBe(true);
  });

  it('Ctrl, ⌘, Shift, Alt e o botão do meio abrem fora: não gravam', () => {
    expect(opensHere({ ...plain, ctrlKey: true })).toBe(false);
    expect(opensHere({ ...plain, metaKey: true })).toBe(false);
    expect(opensHere({ ...plain, shiftKey: true })).toBe(false);
    expect(opensHere({ ...plain, altKey: true })).toBe(false);
    expect(opensHere({ ...plain, button: 1 })).toBe(false);
  });

  it('a Pokédex, a Box e o Time perguntam ao opensHere antes de gravar', () => {
    expect(pokedexIndex).toMatch(
      /if \(!opensHere\(event\)\) return;\s+rememberPokedexScreenCard\(dex\)/,
    );
    expect(boxPage).toContain('opensHere(event)');
    expect(teamPage).toContain('opensHere(event)');
    for (const source of [boxPage, teamPage, detailPage])
      expect(source).not.toContain('function isPlainClick');
  });
});
