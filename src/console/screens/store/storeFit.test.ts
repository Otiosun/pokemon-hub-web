import { describe, expect, it } from 'vitest';
import { aboutFit } from './storeFit';

describe('aboutFit: a vitrine em repouso termina numa fileira inteira', () => {
  it('o cartão de abertura cresce até a última fileira inteira encostar no pé', () => {
    // tela 400, grade em 80, abertura natural 72 (pé 152), fileiras de 100 com vão de 10: pés 262, 372, 482
    const height = aboutFit({ fold: 400, top: 80, aboutMin: 72, rows: [262, 372, 482], gap: 10 });
    // a fileira de pé 372 desce até 392 (400 − 8): a abertura ganha 20
    expect(height).toBe(92);
  });

  it('nenhuma fileira cabe: a abertura enche a primeira tela sozinha', () => {
    expect(aboutFit({ fold: 203, top: 66, aboutMin: 100, rows: [286, 466], gap: 10 })).toBe(129);
  });

  it('já termina certinho: nada muda', () => {
    expect(
      aboutFit({ fold: 400, top: 80, aboutMin: 72, rows: [262, 392, 502], gap: 10 }),
    ).toBeNull();
  });

  it('nem a abertura cabe, ou a vitrine inteira cabe: nada muda', () => {
    expect(aboutFit({ fold: 120, top: 66, aboutMin: 100, rows: [286], gap: 10 })).toBeNull();
    expect(aboutFit({ fold: 900, top: 80, aboutMin: 72, rows: [262, 372], gap: 10 })).toBeNull();
  });

  it('vão estreito: o pé fica a gap − 1 da borda, a fileira seguinte nunca aparece em fatia', () => {
    // vão 4: o alvo é 400 − 3; a fileira de pé 360 desce até 397 e a seguinte começa em 401
    expect(aboutFit({ fold: 400, top: 80, aboutMin: 72, rows: [260, 360, 460], gap: 4 })).toBe(109);
  });
});
