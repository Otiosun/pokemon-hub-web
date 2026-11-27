import { describe, expect, it } from 'vitest';
import type { ChampionStoreCartLine } from '../../../features/store/championStoreCartModel';
import {
  CHAMPION_STORE_BY_CODE,
  type ChampionStoreProduct,
} from '../../../features/store/championStoreCatalog';
import { sentenceCase } from '../../text';
import { STORE_OFFERS } from './storeOffers';
import {
  addButtonState,
  addButtonText,
  cartAnnouncement,
  cartLineViews,
  cartSummary,
  offerFacts,
  STORE_COPY,
  stepNames,
  storeBarTitle,
  storeCards,
  storeDisplayPrice,
  storeHints,
  storeMinis,
  storeSpoken,
  storeTitle,
  thumbLoading,
} from './storeView';

const plain = (text: string) => text.replace(/\u00a0/g, ' ');

function product(code: string): ChampionStoreProduct {
  const found = CHAMPION_STORE_BY_CODE.get(code);
  if (!found) throw new Error(code);
  return found;
}

function line(
  productCode: string,
  quantity: number,
  extra: Partial<ChampionStoreCartLine> = {},
): ChampionStoreCartLine {
  const variantCode = extra.variantCode;
  const base = product(productCode);
  const price = variantCode
    ? (base.variants?.find((variant) => variant.code === variantCode)?.unitPriceCents ?? 0)
    : base.unitPriceCents;
  return {
    sku: variantCode ? `${productCode}:${variantCode}` : productCode,
    productCode,
    quantity,
    unitPriceSnapshotCents: price,
    ...extra,
  };
}

describe('preço e título', () => {
  it('preço canônico (os dois casos do teste antigo)', () => {
    expect(plain(storeDisplayPrice(product('2XP')))).toBe('R$ 40,00');
    expect(plain(storeDisplayPrice(product('EGG')))).toBe('A partir de R$ 20,00');
  });

  it('título do catálogo, com a variante depois de um ponto', () => {
    expect(storeTitle(product('LUCK'))).toBe('Bênção da Sorte');
    expect(storeTitle(product('EGG'), 'RARO')).toBe('Ovo Pokémon · Ovo Raro');
    expect(storeTitle(product('EGG'))).toBe('Ovo Pokémon');
  });
});

describe('cartões da grade', () => {
  it('um por oferta, nome do catálogo, sem código de máquina no texto', () => {
    const cards = storeCards([]);
    expect(cards).toHaveLength(23);
    const first = cards[0];
    expect(first?.inCart).toBe(0);
    expect(first?.name).toBe('Terastalização');
    expect(first?.category).toBe('MECÂNICA');
    expect(plain(first?.price ?? '')).toBe('R$ 50,00');
    expect(first?.priceParts.from).toBe(false);
    const egg = cards.find((card) => card.code === 'EGG');
    expect(egg?.priceParts.from).toBe(true);
    expect(plain(egg?.priceParts.value ?? '')).toBe('R$ 20,00');
    expect(plain(first?.lcd.text ?? '')).toBe('R$ 50,00 · Mecânica');
    expect(first?.lcd.title).toBe('Terastalização');
    // O código (SKU) não aparece como palavra solta em nenhum texto, em qualquer caixa. O nome do catálogo
    // é tirado antes: "Movimento Z" e "Save Red" contêm a palavra do código por serem o nome de verdade.
    for (const card of cards) {
      const escaped = card.code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const token = new RegExp(`(^|[^\\p{L}\\p{N}])${escaped}(?=$|[^\\p{L}\\p{N}])`, 'iu');
      const texts = [card.name, card.category, card.price, card.lcd.title, card.lcd.text];
      for (const text of texts) {
        expect(text.split(card.name).join(' '), card.code).not.toMatch(token);
      }
    }
    expect(storeCards([]).find((card) => card.code === 'Z')?.lcd.text).not.toMatch(
      /(^|\s)Z(\s|$)/i,
    );
  });

  it('conta as unidades no carrinho, somando as variantes', () => {
    const cards = storeCards([
      line('EGG', 2, { variantCode: 'COMUM' }),
      line('EGG', 1, { variantCode: 'RARO' }),
    ]);
    expect(cards.find((card) => card.code === 'EGG')?.inCart).toBe(3);
  });
});

describe('botão ADICIONAR', () => {
  it('item único já no carrinho: NO CARRINHO, desabilitado, sem contagem', () => {
    expect(addButtonState(product('TERA'), undefined, [line('TERA', 1)])).toEqual({
      label: 'NO CARRINHO',
      disabled: true,
      count: null,
      note: null,
    });
  });

  it('com quantidade: mostra a contagem e para no máximo', () => {
    expect(addButtonState(product('2XP'), undefined, [line('2XP', 3)])).toEqual({
      label: 'ADICIONAR AO CARRINHO',
      disabled: false,
      count: 3,
      note: null,
    });
    const full = addButtonState(product('2XP'), undefined, [line('2XP', 52)]);
    expect(full.label).toBe('ADICIONAR AO CARRINHO');
    expect(full.disabled).toBe(true);
    expect(full.count).toBe(52);
  });

  it('carrinho vazio: sem contagem; variante padrão = a primeira', () => {
    expect(addButtonState(product('2XP'), undefined, []).count).toBeNull();
    expect(
      addButtonState(product('EGG'), undefined, [line('EGG', 2, { variantCode: 'COMUM' })]).count,
    ).toBe(2);
    expect(
      addButtonState(product('EGG'), 'RARO', [line('EGG', 2, { variantCode: 'COMUM' })]).count,
    ).toBeNull();
  });

  it('indisponível: rótulo e nota', () => {
    const state = addButtonState({ ...product('GMAX'), available: false }, undefined, []);
    expect(state.label).toBe('INDISPONÍVEL POR ENQUANTO');
    expect(state.disabled).toBe(true);
    expect(state.note).toBe(
      'Mecânica ainda não implementada; novas compras não estão disponíveis.',
    );
    expect(STORE_COPY.unavailableNote).toBe(state.note);
  });
});

describe('fatos da ficha', () => {
  const offer = (code: string) => {
    const found = STORE_OFFERS.find((candidate) => candidate.code === code);
    if (!found) throw new Error(code);
    return found;
  };

  it('preço, duração e quanto há no carrinho', () => {
    const facts = offerFacts(product('2XP'), offer('2XP'), undefined, [line('2XP', 2)]);
    expect(facts.map((fact) => fact.term)).toEqual(['Preço', 'Duração', 'No carrinho']);
    expect(plain(facts[0]?.value ?? '')).toBe('R$ 40,00');
    expect(facts[1]?.value).toBe('7 DIAS');
    expect(facts[2]?.value).toBe('2');
  });

  it('sem duração nem carrinho: só o preço; variante escolhida dá o preço dela', () => {
    expect(
      offerFacts(product('TERA'), offer('TERA'), undefined, []).map((fact) => fact.term),
    ).toEqual(['Preço']);
    expect(plain(offerFacts(product('EGG'), offer('EGG'), 'RARO', [])[0]?.value ?? '')).toBe(
      'R$ 30,00',
    );
    expect(plain(offerFacts(product('EGG'), offer('EGG'), undefined, [])[0]?.value ?? '')).toBe(
      'A partir de R$ 20,00',
    );
  });
});

describe('linhas do carrinho', () => {
  it('preço mudou desde a entrada: aviso com o antigo, subtotal pelo atual', () => {
    const [view] = cartLineViews([line('Z', 1, { unitPriceSnapshotCents: 4000 })]);
    expect(view?.priceWas).not.toBeNull();
    const [changed] = cartLineViews([line('TERA', 1, { unitPriceSnapshotCents: 3000 })]);
    expect(plain(changed?.priceWas ?? '')).toBe('R$ 30,00');
    expect(plain(changed?.subtotal ?? '')).toBe('R$ 50,00');
    const [again] = cartLineViews([line('2XP', 2, { unitPriceSnapshotCents: 3000 })]);
    expect(plain(again?.subtotal ?? '')).toBe('R$ 80,00');
    expect(plain(again?.unit ?? '')).toBe('R$ 40,00 cada');
  });

  it('single só com máximo 1; canIncrease até o máximo', () => {
    const views = cartLineViews([line('TERA', 1), line('2XP', 52), line('P-U', 3)]);
    expect(views.map((view) => view.single)).toEqual([true, false, false]);
    expect(views.map((view) => view.canIncrease)).toEqual([false, false, true]);
    expect(views[0]?.priceWas).toBeNull();
    expect(views[0]?.title).toBe('Terastalização');
  });

  it('título com a variante', () => {
    expect(cartLineViews([line('EGG', 1, { variantCode: 'RARO' })])[0]?.title).toBe(
      'Ovo Pokémon · Ovo Raro',
    );
  });
});

describe('resumo e anúncio', () => {
  it('resumo igual ao de hoje', () => {
    const cart = [line('2XP', 2), line('EGG', 1, { variantCode: 'RARO' })];
    const brl = (cents: number) =>
      new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
    expect(cartSummary(cart)).toBe(
      [
        'POKÉMON BEYOND — CHAMPION STORE',
        '',
        `2× XP em Dobro — ${brl(8000)}`,
        `1× Ovo Pokémon · Ovo Raro — ${brl(3000)}`,
        '',
        `TOTAL: ${brl(11000)}`,
        'Este resumo não cria nem confirma um pedido. Pagamento e entrega seguem pelo atendimento.',
      ].join('\n'),
    );
    expect(plain(cartSummary(cart))).toContain('2× XP em Dobro — R$ 80,00');
  });

  it('anúncio com singular e plural', () => {
    // gate r1 (S21): a fala usa vírgula, nunca o "·" (o leitor de tela diz "ponto")
    expect(plain(cartAnnouncement([]))).toBe('Carrinho com 0 itens, R$ 0,00');
    expect(plain(cartAnnouncement([line('TERA', 1)]))).toBe('Carrinho com 1 item, R$ 50,00');
    expect(plain(cartAnnouncement([line('2XP', 2)]))).toBe('Carrinho com 2 itens, R$ 80,00');
  });

  it('textos fixos de hoje', () => {
    expect(STORE_COPY.checkoutNote).toBe(
      'O carrinho prepara seu pedido para o atendimento. Não cobra, não confirma pagamento nem entrega benefícios automaticamente.',
    );
    expect(STORE_COPY.priceChanged).toBe(
      'O catálogo mudou desde que um item foi adicionado. O total abaixo já usa o preço atual.',
    );
    expect(STORE_COPY.emptyTitle).toBe('CARRINHO VAZIO');
    expect(STORE_COPY.emptyLine).toBe('Escolha uma Gamepass ou pacote no catálogo.');
    expect(STORE_COPY.copied).toBe('RESUMO COPIADO');
    expect(STORE_COPY.copyFailed).toBe('NÃO FOI POSSÍVEL COPIAR');
  });
});

describe('gate r1: dicas, minis, rótulos e nomes dos controles', () => {
  it('S14: o A diz o verbo do item sob o cursor; sem verbo (texto de leitura), só ✚ ler e B', () => {
    expect(storeHints('adicionar')).toEqual([
      ['✚', 'escolher'],
      ['A', 'adicionar'],
      ['B', 'voltar'],
    ]);
    expect(storeHints(null)).toEqual([
      ['✚', 'ler'],
      ['B', 'voltar'],
    ]);
    // C17: um controle apagado (verbo vazio: NO CARRINHO, + no máximo) não é texto de leitura nem promete o A
    expect(storeHints('')).toEqual([
      ['✚', 'escolher'],
      ['B', 'voltar'],
    ]);
    for (const verb of [
      'adicionar',
      'ver carrinho',
      '−1',
      '+1',
      'remover',
      'copiar',
      'esvaziar',
      'marcar',
    ]) {
      expect(storeHints(verb)).not.toContainEqual(['A', 'escolher']);
    }
  });

  it('S8: as minis do LCD seguem uma regra só (ITENS n · total), curtas para nunca quebrar', () => {
    expect(storeMinis([])).toEqual({ left: 'ITENS 0', right: 'R$ 0,00' });
    const minis = storeMinis([line('2XP', 3), line('TERA', 1)]);
    expect(minis.left).toBe('ITENS 4');
    expect(plain(minis.right)).toBe('R$ 170,00');
  });

  it('S10: ADICIONAR com contagem fica numa palavra (a plaquinha leva o número)', () => {
    expect(addButtonText(addButtonState(product('2XP'), undefined, [line('2XP', 3)]))).toBe(
      'ADICIONAR',
    );
    expect(addButtonText(addButtonState(product('2XP'), undefined, []))).toBe(
      'ADICIONAR AO CARRINHO',
    );
    expect(addButtonText(addButtonState(product('TERA'), undefined, [line('TERA', 1)]))).toBe(
      'NO CARRINHO',
    );
  });

  it('S20: − e + dizem o efeito e a quantidade; − no 1 diz que tira a linha', () => {
    expect(stepNames({ title: 'XP em Dobro', quantity: 3, canIncrease: true })).toEqual({
      dec: 'Diminuir XP em Dobro, quantidade 3',
      inc: 'Aumentar XP em Dobro, quantidade 3',
    });
    expect(stepNames({ title: 'XP em Dobro', quantity: 1, canIncrease: true }).dec).toBe(
      'Tirar XP em Dobro do carrinho',
    );
    expect(stepNames({ title: 'XP em Dobro', quantity: 52, canIncrease: false }).inc).toBe(
      'Aumentar XP em Dobro, quantidade 52, no máximo',
    );
  });

  it('S21: a fala troca o "·" do título por vírgula', () => {
    expect(storeSpoken('Ovo Pokémon · Ovo Raro, R$ 30,00.')).toBe(
      'Ovo Pokémon, Ovo Raro, R$ 30,00.',
    );
  });
});

describe('portão r2 (T4, T7, T10)', () => {
  it('T4: abaixo de 360px a barra diz STORE (o h1 escondido segue com o nome inteiro)', () => {
    expect(storeBarTitle('CHAMPION STORE', true)).toBe('STORE');
    expect(storeBarTitle('CHAMPION STORE', false)).toBe('CHAMPION STORE');
    // os títulos curtos não mudam
    expect(storeBarTitle('CARRINHO', true)).toBe('CARRINHO');
    expect(storeBarTitle('GAMEPASSES', true)).toBe('GAMEPASSES');
  });

  it('T7: as miniaturas carregam já só na primeira tela (celular: 4; computador: 8)', () => {
    expect([0, 1, 2, 3].map((index) => thumbLoading(index, false))).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(thumbLoading(4, false)).toBe('lazy');
    expect(thumbLoading(7, true)).toBeUndefined();
    expect(thumbLoading(8, true)).toBe('lazy');
    expect(thumbLoading(22, true)).toBe('lazy');
  });

  it('T10 (code-r2 #5): uma sentenceCase só', () => {
    expect(sentenceCase('MECÂNICA')).toBe('Mecânica');
    expect(sentenceCase('CONTÉM')).toBe('Contém');
  });
});
