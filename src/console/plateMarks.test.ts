import { describe, expect, it } from 'vitest';
import { plateParts } from './plateMarks';

const css = Object.values(
  import.meta.glob('./plate-text.css', { query: '?raw', import: 'default', eager: true }),
)[0] as string;

describe('plateParts (G6: acento desenhado em pixel sobre o Press Start)', () => {
  it('placa sem acento fica inteira (nada a desenhar)', () => {
    expect(plateParts('BOLSA')).toEqual(['BOLSA']);
    expect(plateParts('FALTA DECIDIR')).toEqual(['FALTA DECIDIR']);
  });

  it('letra maiúscula acentuada vira a letra base com a marca', () => {
    expect(plateParts('BENEFÍCIOS')).toEqual(['BENEF', { base: 'I', mark: 'acute' }, 'CIOS']);
    expect(plateParts('NÃO')).toEqual(['N', { base: 'A', mark: 'tilde' }, 'O']);
    expect(plateParts('APARÊNCIA')).toEqual(['APAR', { base: 'E', mark: 'circ' }, 'NCIA']);
    expect(plateParts('À')).toEqual([{ base: 'A', mark: 'grave' }]);
  });

  it('cedilha e til juntos (DESCRIÇÃO)', () => {
    expect(plateParts('DESCRIÇÃO')).toEqual([
      'DESCRI',
      { base: 'C', mark: 'cedilla' },
      { base: 'A', mark: 'tilde' },
      'O',
    ]);
  });

  it('"POKéMON" continua como está (o é minúsculo é a forma aprovada)', () => {
    expect(plateParts('POKéMON LEAGUE')).toEqual(['POKéMON LEAGUE']);
  });

  it('K2: a marca POKÉ (POKÉDEX, POKÉMON BEYOND) fica com o glifo da fonte, como a etapa 1 aprovou', () => {
    expect(plateParts('POKÉDEX')).toEqual(['POKÉDEX']);
    expect(plateParts('POKÉMON BEYOND')).toEqual(['POKÉMON BEYOND']);
    // o resto da placa continua desenhado
    expect(plateParts('POKÉMON NÃO')).toEqual(['POKÉMON N', { base: 'A', mark: 'tilde' }, 'O']);
  });

  it('× e ÷ não são letras', () => {
    expect(plateParts('2×4÷2')).toEqual(['2×4÷2']);
  });

  it('acento sem desenho (trema) fica com o glifo da fonte', () => {
    expect(plateParts('Ü')).toEqual(['Ü']);
  });
});

describe('plate-text.css (G6)', () => {
  it('cada marca tem desenho de pixel em em (cresce com a placa, 9–16px)', () => {
    for (const mark of ['acute', 'grave', 'circ', 'tilde', 'cedilla']) {
      expect(css).toMatch(new RegExp(`\\[data-mark=["']${mark}["']\\]::before\\s*\\{[^}]*box-shadow:`));
    }
    expect(css).toMatch(/\.pt-mark::before\s*\{[^}]*width:\s*0\.125em;[^}]*height:\s*0\.125em;/);
  });

  it('sem cor crua: o acento é da cor do texto', () => {
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
  });
});

describe('plate-text.css na barra de título (12px no celular, portão r1 da etapa 6)', () => {
  it('o pixel do acento vira px inteiro e as posições são múltiplos dele (nada de barras soltas acima do Õ)', () => {
    expect(css).toContain('--pt-u: round(nearest, 0.125em, 1px);');
    for (const mark of ['acute', 'grave', 'circ', 'tilde', 'cedilla']) {
      expect(css).toMatch(
        new RegExp(
          `\\.cs-bar-title \\.pt-mark\\[data-mark="${mark}"\\]::before \\{\\s*box-shadow:\\s*calc\\(`,
        ),
      );
    }
  });
});

describe('plate-text.css em cores forçadas (X2)', () => {
  it('os acentos desenhados continuam à vista (o box-shadow não é apagado), na cor do texto forçada', () => {
    expect(css).toMatch(
      /@media \(forced-colors: active\) \{\s*\.pt-mark::before \{\s*forced-color-adjust: none;\s*color: CanvasText;/,
    );
  });

  it('dentro de botão o acento acompanha a letra do botão (ButtonText), não a do papel (r3, a11y 1)', () => {
    expect(css).toMatch(/button \.pt-mark::before \{\s*color: ButtonText;/);
    // o foco do console não usa Highlight (o anel é o contorno do sistema): nada de HighlightText solto
    expect(css).not.toContain('HighlightText');
  });
});
