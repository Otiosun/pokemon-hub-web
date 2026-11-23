import { describe, expect, it } from 'vitest';
import { neighbourDex, speciesLcd, stageKeyAction } from './speciesView';

describe('vizinhos da ficha (sem volta ao começo, como o Hub de hoje)', () => {
  it('para nas pontas', () => {
    expect(neighbourDex(1, -1)).toBeNull();
    expect(neighbourDex(386, 1)).toBeNull();
  });
  it('anda um número', () => {
    expect(neighbourDex(25, 1)).toBe(26);
    expect(neighbourDex(25, -1)).toBe(24);
    expect(neighbourDex(1, 1)).toBe(2);
    expect(neighbourDex(386, -1)).toBe(385);
  });
});

describe('teclas do palco', () => {
  it('◀ anterior, ▶ próximo, ▲▼ alternam 2D/3D', () => {
    expect(stageKeyAction('ArrowLeft')).toBe('prev');
    expect(stageKeyAction('ArrowRight')).toBe('next');
    expect(stageKeyAction('ArrowUp')).toBe('toggle-view');
    expect(stageKeyAction('ArrowDown')).toBe('toggle-view');
  });
});

describe('LCD da ficha', () => {
  it('desconhecido nunca mostra nome nem tipos', () => {
    const lcd = speciesLcd({ dex: 150, name: 'Mewtwo', discovery: 'unknown', types: ['Psíquico'] });
    expect(JSON.stringify(lcd)).not.toMatch(/Mewtwo|Psíquico/i);
    expect(lcd).toEqual({ title: 'Nº 150 ???', text: 'Registro não identificado.' });
  });
  it('avistado e capturado mostram nome, tipos e o estado', () => {
    expect(
      speciesLcd({ dex: 1, name: 'Bulbasaur', discovery: 'caught', types: ['Planta', 'Veneno'] }),
    ).toEqual({
      title: 'Nº 001 BULBASAUR',
      text: 'Planta · Veneno · capturado.',
    });
    expect(speciesLcd({ dex: 25, name: 'Pikachu', discovery: 'seen', types: [] })).toEqual({
      title: 'Nº 025 PIKACHU',
      text: 'Avistado.',
    });
  });
});
