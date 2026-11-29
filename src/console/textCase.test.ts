import { describe, expect, it } from 'vitest';
import { readingTitle } from './textCase';

describe('readingTitle: títulos de leitura em caixa de frase (siglas e nomes ficam)', () => {
  it('maiúsculas viram caixa de frase', () => {
    expect(readingTitle('SISTEMAS DA JORNADA')).toBe('Sistemas da jornada');
    expect(readingTitle('TREINAR É UMA CENA')).toBe('Treinar é uma cena');
    expect(readingTitle('1.000 INSÍGNIAS = +1 NÍVEL')).toBe('1.000 insígnias = +1 nível');
  });

  it('siglas e nomes próprios ficam como se escrevem', () => {
    expect(readingTitle('PROGRESSÃO DE XP')).toBe('Progressão de XP');
    expect(readingTitle('XP')).toBe('XP');
    expect(readingTitle('XP PARA O PRÓXIMO NÍVEL')).toBe('XP para o próximo nível');
    expect(readingTitle('PROGRESSÃO DOS POKÉMON')).toBe('Progressão dos Pokémon');
    expect(readingTitle('POKÉMON BEYOND')).toBe('Pokémon Beyond');
    // "xpto" não é a sigla
    expect(readingTitle('XPTO')).toBe('Xpto');
  });

  it('o que já tem minúsculas fica como está', () => {
    expect(readingTitle('Colecionador – TCG')).toBe('Colecionador – TCG');
    expect(readingTitle('Pescador')).toBe('Pescador');
  });
});
