import { describe, expect, it } from 'vitest';
import { hasSlicedItem, REST_MAX, refitStep, restFit } from './restFit';

describe('restFit (r5 E4: a primeira tela termina em item inteiro ou papel)', () => {
  // a batalha a 390×844: cabeçalho, fala, campo e os golpes fatiados pela borda (469)
  const battle = [
    { top: 12, bottom: 58 },
    { top: 68, bottom: 164 },
    { top: 174, bottom: 443 },
    { top: 453, bottom: 547 },
  ];

  it('o item fatiado pela borda desce para baixo dela: o que falta é repartido pelos vãos acima dele', () => {
    // 469 − 453 + 2 = 18px em 3 vãos
    expect(restFit({ fold: 469, items: battle })).toEqual({ index: 3, gap: 6 });
  });

  it('nada fatiado (ou só 1px): nada muda', () => {
    expect(restFit({ fold: 600, items: battle })).toBeNull();
    expect(restFit({ fold: 546, items: battle })).toBeNull();
  });

  it('não empurra mais que 48px (o vão de papel ficaria grande) nem o primeiro item', () => {
    expect(restFit({ fold: 300, items: battle })).toBeNull();
    expect(restFit({ fold: 40, items: battle })).toBeNull();
  });

  it('um item mais alto que a vista nunca cabe: fica como está', () => {
    expect(
      restFit({
        fold: 200,
        items: [
          { top: 0, bottom: 160 },
          { top: 170, bottom: 407 },
        ],
      }),
    ).toBeNull();
  });

  it('só em coluna (itens um embaixo do outro); na grade do pc nada muda', () => {
    const grid = [
      { top: 56, bottom: 115 },
      { top: 56, bottom: 115 },
      { top: 121, bottom: 180 },
    ];
    expect(restFit({ fold: 150, items: grid })).toBeNull();
  });
});

describe('restFit — menores da etapa 4 (etapa 8, Task 4)', () => {
  const battle = [
    { top: 12, bottom: 58 },
    { top: 68, bottom: 164 },
    { top: 174, bottom: 443 },
    { top: 453, bottom: 547 },
  ];

  it('B40: o vão repartido nunca passa de REST_MAX (compara gap·index, não só o empurrão)', () => {
    // 5 vãos e um empurrão de 46 + 2 = 48: ceil(48 / 5) = 10, e 10 · 5 = 50 > 48
    const five = [
      { top: 0, bottom: 40 },
      { top: 50, bottom: 90 },
      { top: 100, bottom: 140 },
      { top: 150, bottom: 190 },
      { top: 200, bottom: 240 },
      { top: 254, bottom: 320 },
    ];
    expect(restFit({ fold: 300, items: five })).toBeNull();
    // o caso de sempre continua: 18px em 3 vãos de 6
    expect(restFit({ fold: 469, items: battle })).toEqual({ index: 3, gap: 6 });
    const fit = restFit({ fold: 469, items: battle });
    expect((fit?.gap ?? 0) * (fit?.index ?? 0)).toBeLessThanOrEqual(REST_MAX);
  });

  it('B31: a coluna tem item fatiado? (medida com os vãos de agora)', () => {
    expect(hasSlicedItem({ fold: 469, items: battle })).toBe(true);
    expect(hasSlicedItem({ fold: 600, items: battle })).toBe(false);
    // 1px de raspão não conta (como no restFit)
    expect(hasSlicedItem({ fold: 546, items: battle })).toBe(false);
  });

  it('B39 + B31: a tela rolada espera; a abertura mede; depois, só refaz se houver item fatiado', () => {
    // B39: a primeira medida com a tela rolada (antes da volta ao alto) é ignorada
    expect(refitStep({ opened: false, scrollTop: 120, sliced: true })).toBe('wait');
    expect(refitStep({ opened: true, scrollTop: 1, sliced: true })).toBe('wait');
    // a abertura, no alto: mede sempre
    expect(refitStep({ opened: false, scrollTop: 0, sliced: false })).toBe('fit');
    // B31: de volta ao alto sem item fatiado, os vãos de agora ficam (nada de reajuste de ~15px)
    expect(refitStep({ opened: true, scrollTop: 0, sliced: false })).toBe('keep');
    expect(refitStep({ opened: true, scrollTop: 0, sliced: true })).toBe('fit');
  });
});
