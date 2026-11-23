import { describe, expect, it } from 'vitest';
import {
  readPokedexScreenCard,
  readPokedexScreenScroll,
  rememberPokedexScreenCard,
  rememberPokedexScreenScroll,
} from './pokedexScreenScroll';

describe('memória de rolagem da tela da Pokédex (só de view, Ruling 1)', () => {
  it('começa em 0, grava, arredonda e nunca fica negativa', () => {
    expect(readPokedexScreenScroll()).toBe(0);
    rememberPokedexScreenScroll(840);
    expect(readPokedexScreenScroll()).toBe(840);
    rememberPokedexScreenScroll(120.6);
    expect(readPokedexScreenScroll()).toBe(121);
    rememberPokedexScreenScroll(-5);
    expect(readPokedexScreenScroll()).toBe(0);
    rememberPokedexScreenScroll(Number.NaN);
    expect(readPokedexScreenScroll()).toBe(0);
  });

  it('lembra o cartão aberto', () => {
    expect(readPokedexScreenCard()).toBeNull();
    rememberPokedexScreenCard(25);
    expect(readPokedexScreenCard()).toBe(25);
  });
});
