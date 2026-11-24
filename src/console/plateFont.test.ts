import { describe, expect, it } from 'vitest';
import { plateClass, plateFont } from './plateFont';

describe('plateFont (lição E7/F5, G6)', () => {
  it('placa sem acento fica em Press Start', () => {
    expect(plateFont('BOLSA')).toBe('pixel');
    expect(plateFont('FALTA DECIDIR')).toBe('pixel');
  });

  it('placa com letra acentuada também fica em Press Start (o acento é desenhado, PlateText)', () => {
    expect(plateFont('BENEFÍCIOS')).toBe('pixel');
    expect(plateFont('JORNADA INDISPONÍVEL')).toBe('pixel');
    expect(plateFont('NÃO')).toBe('pixel');
  });

  it('texto com minúscula não é placa: DotGothic', () => {
    expect(plateFont('Vantagem temporária')).toBe('game');
    expect(plateFont('Super Potion')).toBe('game');
  });

  it('"POKé" é a única exceção', () => {
    expect(plateFont('POKéMON')).toBe('pixel');
    expect(plateFont('POKé BOLA')).toBe('pixel');
  });

  it('× e ÷ não são letras', () => {
    expect(plateFont('2×4')).toBe('pixel');
    expect(plateFont('6÷2')).toBe('pixel');
  });

  it('a classe da placa acompanha a fonte', () => {
    expect(plateClass('BOLSA')).toBe('cs-plate');
    expect(plateClass('BENEFÍCIOS')).toBe('cs-plate');
    expect(plateClass('Benefício registrado')).toBe('cs-plate is-game');
  });
});
