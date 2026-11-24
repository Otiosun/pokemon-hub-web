import { describe, expect, it } from 'vitest';
import { plateClass, plateFont } from './plateFont';

describe('plateFont (lição E7/F5)', () => {
  it('placa sem acento fica em Press Start', () => {
    expect(plateFont('BOLSA')).toBe('pixel');
    expect(plateFont('FALTA DECIDIR')).toBe('pixel');
  });

  it('placa com letra acentuada sai em DotGothic', () => {
    expect(plateFont('BENEFÍCIOS')).toBe('game');
    expect(plateFont('JORNADA INDISPONÍVEL')).toBe('game');
  });

  it('"POKé" é a única exceção', () => {
    expect(plateFont('POKéMON')).toBe('pixel');
    expect(plateFont('POKé BOLA')).toBe('pixel');
  });

  it('× e ÷ não são letras acentuadas', () => {
    expect(plateFont('2×4')).toBe('pixel');
    expect(plateFont('6÷2')).toBe('pixel');
  });

  it('a classe da placa acompanha a fonte', () => {
    expect(plateClass('BOLSA')).toBe('cs-plate');
    expect(plateClass('BENEFÍCIOS')).toBe('cs-plate is-game');
  });
});
