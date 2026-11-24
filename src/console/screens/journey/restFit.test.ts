import { describe, expect, it } from 'vitest';
import { restFit } from './restFit';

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
