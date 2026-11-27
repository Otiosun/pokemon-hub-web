import {
  type ChampionStoreCart,
  championStoreCartCount,
  championStoreCartTotal,
} from '../../../features/store/championStoreCartModel';
import {
  CHAMPION_STORE_BY_CODE,
  type ChampionStoreProduct,
  formatBrl,
  resolveChampionStoreSku,
} from '../../../features/store/championStoreCatalog';
import { sentenceCase } from '../../text';
import { STORE_OFFERS, type StoreArt, type StoreOffer } from './storeOffers';

/** A categoria no LCD: só a primeira maiúscula, e a marca das bolas com a caixa certa ("Poké Balls"). */
export function storeLcdCategory(category: string): string {
  return category === 'POKÉ BALLS' ? 'Poké Balls' : sentenceCase(category);
}

/** Os textos fixos da loja de hoje (carrinho e botão), iguais palavra por palavra. */
export const STORE_COPY = {
  checkoutNote:
    'O carrinho prepara seu pedido para o atendimento. Não cobra, não confirma pagamento nem entrega benefícios automaticamente.',
  unavailableNote: 'Mecânica ainda não implementada; novas compras não estão disponíveis.',
  priceChanged:
    'O catálogo mudou desde que um item foi adicionado. O total abaixo já usa o preço atual.',
  emptyTitle: 'CARRINHO VAZIO',
  emptyLine: 'Escolha uma Gamepass ou pacote no catálogo.',
  copied: 'RESUMO COPIADO',
  copyFailed: 'NÃO FOI POSSÍVEL COPIAR',
} as const;

const SUMMARY_HEADER = 'POKÉMON BEYOND — CHAMPION STORE';
const SUMMARY_FOOTER =
  'Este resumo não cria nem confirma um pedido. Pagamento e entrega seguem pelo atendimento.';

/** O preço em partes: o valor (o menor, com variantes) e se ele é "a partir de". */
export function storePriceParts(product: ChampionStoreProduct): { value: string; from: boolean } {
  if (!product.variants?.length) return { value: formatBrl(product.unitPriceCents), from: false };
  const lowestPrice = Math.min(...product.variants.map((variant) => variant.unitPriceCents));
  return { value: formatBrl(lowestPrice), from: true };
}

/** Preço da vitrine: o do catálogo, ou "A partir de {menor}" quando há variantes. */
export function storeDisplayPrice(product: ChampionStoreProduct): string {
  const { value, from } = storePriceParts(product);
  return from ? `A partir de ${value}` : value;
}

/** Nome do catálogo; com variante, "{produto} · {variante}". */
export function storeTitle(product: ChampionStoreProduct, variantCode?: string): string {
  const variant = variantCode
    ? product.variants?.find((candidate) => candidate.code === variantCode)
    : undefined;
  return variant ? `${product.title} · ${variant.label}` : product.title;
}

function unitsOf(cart: ChampionStoreCart, productCode: string): number {
  return cart.reduce(
    (total, line) => (line.productCode === productCode ? total + line.quantity : total),
    0,
  );
}

export type StoreCard = {
  code: string;
  name: string;
  category: string;
  price: string;
  /** O preço em partes, para o desenho: o valor e se ele é "a partir de". */
  priceParts: { value: string; from: boolean };
  art: StoreArt | null;
  inCart: number;
  lcd: { title: string; text: string };
};

/** Um cartão por oferta, na ordem do catálogo; `inCart` soma as variantes. */
export function storeCards(cart: ChampionStoreCart): StoreCard[] {
  return STORE_OFFERS.flatMap((offer) => {
    const product = CHAMPION_STORE_BY_CODE.get(offer.code);
    if (!product) return [];
    const price = storeDisplayPrice(product);
    return [
      {
        code: offer.code,
        name: product.title,
        category: offer.category,
        price,
        priceParts: storePriceParts(product),
        art: offer.art,
        inCart: unitsOf(cart, product.code),
        lcd: { title: product.title, text: `${price} · ${storeLcdCategory(offer.category)}` },
      },
    ];
  });
}

export type AddState = {
  label: 'ADICIONAR AO CARRINHO' | 'NO CARRINHO' | 'INDISPONÍVEL POR ENQUANTO';
  disabled: boolean;
  count: number | null;
  note: string | null;
};

/** A variante escolhida, ou a primeira (a padrão de hoje). */
function chosenVariant(
  product: ChampionStoreProduct,
  variantCode: string | undefined,
): string | undefined {
  return variantCode ?? product.variants?.[0]?.code;
}

function skuQuantity(cart: ChampionStoreCart, sku: string): number {
  return cart.find((line) => line.sku === sku)?.quantity ?? 0;
}

/** As regras do botão de hoje: NO CARRINHO só com máximo 1 cheio; contagem só com máximo > 1. */
export function addButtonState(
  product: ChampionStoreProduct,
  variantCode: string | undefined,
  cart: ChampionStoreCart,
): AddState {
  const resolved = resolveChampionStoreSku(product.code, chosenVariant(product, variantCode));
  if (!resolved) return { label: 'ADICIONAR AO CARRINHO', disabled: true, count: null, note: null };
  const quantity = skuQuantity(cart, resolved.sku);
  const count = quantity > 0 && resolved.maxQuantity > 1 ? quantity : null;
  if (product.available === false) {
    return {
      label: 'INDISPONÍVEL POR ENQUANTO',
      disabled: true,
      count,
      note: STORE_COPY.unavailableNote,
    };
  }
  const full = quantity >= resolved.maxQuantity;
  return {
    label: full && resolved.maxQuantity === 1 ? 'NO CARRINHO' : 'ADICIONAR AO CARRINHO',
    disabled: full,
    count,
    note: null,
  };
}

/** Os dados da ficha: Preço · Duração (se houver) · No carrinho (se > 0). */
export function offerFacts(
  product: ChampionStoreProduct,
  offer: StoreOffer,
  variantCode: string | undefined,
  cart: ChampionStoreCart,
): { term: string; value: string }[] {
  const variant = variantCode ? resolveChampionStoreSku(product.code, variantCode) : null;
  const facts = [
    {
      term: 'Preço',
      value: variant ? formatBrl(variant.unitPriceCents) : storeDisplayPrice(product),
    },
  ];
  if (offer.duration) facts.push({ term: 'Duração', value: offer.duration });
  const resolved = resolveChampionStoreSku(product.code, chosenVariant(product, variantCode));
  const quantity = resolved ? skuQuantity(cart, resolved.sku) : 0;
  if (quantity > 0) facts.push({ term: 'No carrinho', value: String(quantity) });
  return facts;
}

export type CartLineView = {
  sku: string;
  title: string;
  unit: string;
  subtotal: string;
  quantity: number;
  single: boolean;
  canIncrease: boolean;
  priceWas: string | null;
};

/** As linhas do carrinho pelo preço atual; `priceWas` quando o catálogo mudou desde que o item entrou. */
export function cartLineViews(cart: ChampionStoreCart): CartLineView[] {
  return cart.flatMap((line) => {
    const resolved = resolveChampionStoreSku(line.productCode, line.variantCode);
    const product = CHAMPION_STORE_BY_CODE.get(line.productCode);
    if (!resolved || !product) return [];
    return [
      {
        sku: line.sku,
        title: storeTitle(product, resolved.variantCode),
        unit: `${formatBrl(resolved.unitPriceCents)} cada`,
        subtotal: formatBrl(resolved.unitPriceCents * line.quantity),
        quantity: line.quantity,
        single: resolved.maxQuantity === 1,
        canIncrease: line.quantity < resolved.maxQuantity,
        priceWas:
          resolved.unitPriceCents !== line.unitPriceSnapshotCents
            ? formatBrl(line.unitPriceSnapshotCents)
            : null,
      },
    ];
  });
}

/** O resumo para o atendimento, byte a byte o de hoje. */
export function cartSummary(cart: ChampionStoreCart): string {
  const lines = cart.flatMap((line) => {
    const resolved = resolveChampionStoreSku(line.productCode, line.variantCode);
    if (!resolved) return [];
    const title = resolved.variantLabel
      ? `${resolved.productTitle} · ${resolved.variantLabel}`
      : resolved.productTitle;
    return [`${line.quantity}× ${title} — ${formatBrl(resolved.unitPriceCents * line.quantity)}`];
  });
  return [
    SUMMARY_HEADER,
    '',
    ...lines,
    '',
    `TOTAL: ${formatBrl(championStoreCartTotal(cart))}`,
    SUMMARY_FOOTER,
  ].join('\n');
}

/** A fala curta do carrinho para leitores de tela (vírgula, nunca o "·": o leitor diria "ponto"). */
export function cartAnnouncement(cart: ChampionStoreCart): string {
  const count = championStoreCartCount(cart);
  return `Carrinho com ${count} ${count === 1 ? 'item' : 'itens'}, ${formatBrl(championStoreCartTotal(cart))}`;
}

/** O texto da tela na fala: o "·" dos títulos ("Ovo Pokémon · Ovo Raro") vira vírgula. */
export function storeSpoken(text: string): string {
  return text.replace(/\s+·\s+/g, ', ');
}

/** As minis do LCD em toda a loja (lista, ficha e carrinho): `ITENS n` à esquerda, o total à direita. */
export function storeMinis(cart: ChampionStoreCart): { left: string; right: string } {
  return {
    left: `ITENS ${championStoreCartCount(cart)}`,
    right: formatBrl(championStoreCartTotal(cart)),
  };
}

/**
 * As dicas da ficha e do carrinho: o A diz o verbo do item sob o cursor (`data-hint-a`); num texto de leitura (sem
 * verbo) o A não faz nada, então só ✚ ler e B voltar; num controle apagado (verbo vazio: NO CARRINHO, + no máximo, C17)
 * o A também não faz nada, mas ali não se lê: ✚ escolher e B voltar. Nunca "✚ escolher · A escolher".
 */
export function storeHints(hintA: string | null): readonly (readonly [string, string])[] {
  if (hintA === null) {
    return [
      ['✚', 'ler'],
      ['B', 'voltar'],
    ];
  }
  if (hintA === '') {
    return [
      ['✚', 'escolher'],
      ['B', 'voltar'],
    ];
  }
  return [
    ['✚', 'escolher'],
    ['A', hintA],
    ['B', 'voltar'],
  ];
}

/** O texto visível de ADICIONAR: com contagem, só "ADICIONAR" (a plaquinha ao lado leva o número; uma linha só). */
export function addButtonText(state: AddState): string {
  return state.count !== null && state.label === 'ADICIONAR AO CARRINHO'
    ? 'ADICIONAR'
    : state.label;
}

/** Os nomes de − e + de uma linha: o efeito e a quantidade ("quantidade 3"); − no 1 tira a linha. */
export function stepNames(line: { title: string; quantity: number; canIncrease: boolean }): {
  dec: string;
  inc: string;
} {
  return {
    dec:
      line.quantity <= 1
        ? `Tirar ${line.title} do carrinho`
        : `Diminuir ${line.title}, quantidade ${line.quantity}`,
    inc: `Aumentar ${line.title}, quantidade ${line.quantity}${line.canIncrease ? '' : ', no máximo'}`,
  };
}

/**
 * O cursor numa linha que sumiu do carrinho (outra aba, REMOVER, − até zero): a linha seguinte que ficou, senão a
 * anterior que ficou, senão null (o cursor vai para COPIAR RESUMO, ou para o VER GAMEPASSES do vazio). A linha que
 * continua lá fica com o cursor.
 */
export function nextCursorSku(
  before: readonly string[],
  after: readonly string[],
  at: string,
): string | null {
  const kept = new Set(after);
  if (kept.has(at)) return at;
  const index = before.indexOf(at);
  if (index < 0) return after[0] ?? null;
  for (let next = index + 1; next < before.length; next += 1) {
    const sku = before[next];
    if (sku !== undefined && kept.has(sku)) return sku;
  }
  for (let previous = index - 1; previous >= 0; previous -= 1) {
    const sku = before[previous];
    if (sku !== undefined && kept.has(sku)) return sku;
  }
  return null;
}

export type CopyState = 'idle' | 'copied' | 'failed';

/** O rótulo de COPIAR RESUMO, numa linha: copiado volta ao normal em 2,2 s; o erro é a placa curta. */
export function copyLabel(state: CopyState): 'COPIAR RESUMO' | 'RESUMO COPIADO' | 'NÃO COPIOU' {
  if (state === 'copied') return STORE_COPY.copied;
  if (state === 'failed') return 'NÃO COPIOU';
  return 'COPIAR RESUMO';
}

/** O LCD com o cursor em COPIAR RESUMO: o que ele faz, ou o retorno da cópia (o texto de hoje do erro, por extenso). */
export function copyLcd(state: CopyState): { title: string; text: string } {
  if (state === 'copied') {
    return { title: STORE_COPY.copied, text: 'Cole na conversa com o atendimento.' };
  }
  if (state === 'failed') {
    return {
      title: 'NÃO COPIOU',
      text: 'Não foi possível copiar. Tente de novo.',
    };
  }
  return { title: 'RESUMO', text: 'Copia o pedido para mandar ao atendimento.' };
}

/** A fala da cópia para o leitor de tela. */
export function copySpoken(state: Exclude<CopyState, 'idle'>): string {
  return state === 'copied' ? 'Resumo copiado.' : 'Não foi possível copiar o resumo.';
}

/** O título da barra: na tela estreita (abaixo de 360px) CHAMPION STORE vira STORE e cabe sem corte. */
export function storeBarTitle(title: string, narrow: boolean): string {
  return narrow && title === 'CHAMPION STORE' ? 'STORE' : title;
}

/** Quantas miniaturas da grade carregam já (a primeira tela): 4 no celular, 8 no computador; as outras, tardias. */
export function thumbLoading(index: number, desk: boolean): 'lazy' | undefined {
  return index >= (desk ? 8 : 4) ? 'lazy' : undefined;
}
