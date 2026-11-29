import { describe, expect, it } from 'vitest';
import {
  CHAMPION_STORE_CART_STORAGE_KEY,
  type ChampionStoreCartLine,
} from '../../../features/store/championStoreCartModel';
import { cartFromStorageEvent, readStoredCart, writeStoredCart } from './storeCartStorage';

const KEY = CHAMPION_STORE_CART_STORAGE_KEY;
const TERA: ChampionStoreCartLine = {
  sku: 'TERA',
  productCode: 'TERA',
  quantity: 1,
  unitPriceSnapshotCents: 5000,
};

function storageWith(value: string | null) {
  return { getItem: (key: string) => (key === KEY ? value : null) };
}

const throwing = {
  getItem: (): string | null => {
    throw new Error('SecurityError');
  },
  setItem: (): void => {
    throw new Error('QuotaExceededError');
  },
};

describe('readStoredCart', () => {
  it('a chave de hoje', () => {
    expect(KEY).toBe('pokemon-beyond:champion-store-cart:v1');
  });

  it('nada salvo, storage ausente ou que lança → vazio, sem lançar', () => {
    expect(readStoredCart(storageWith(null))).toEqual([]);
    expect(readStoredCart(null)).toEqual([]);
    expect(readStoredCart(throwing)).toEqual([]);
  });

  it('JSON ruim, SKU que não existe ou EGG sem variante → vazio', () => {
    expect(readStoredCart(storageWith('{'))).toEqual([]);
    expect(readStoredCart(storageWith('[{"productCode":"XYZ"}]'))).toEqual([]);
    expect(readStoredCart(storageWith('[{"productCode":"EGG","quantity":2}]'))).toEqual([]);
    expect(readStoredCart(storageWith('"oi"'))).toEqual([]);
  });

  it('quantidade fora da faixa é saneada; snapshot negativo vira o preço atual', () => {
    const cart = readStoredCart(
      storageWith(
        JSON.stringify([
          { productCode: '2XP', quantity: 999, unitPriceSnapshotCents: -5 },
          { productCode: 'P-U', quantity: -3 },
          { productCode: 'TERA', quantity: Number.NaN },
        ]),
      ),
    );
    expect(cart).toEqual([
      { sku: '2XP', productCode: '2XP', quantity: 52, unitPriceSnapshotCents: 4000 },
      { sku: 'P-U', productCode: 'P-U', quantity: 1, unitPriceSnapshotCents: 2500 },
      { sku: 'TERA', productCode: 'TERA', quantity: 1, unitPriceSnapshotCents: 5000 },
    ]);
  });
});

describe('writeStoredCart', () => {
  it('grava o JSON na chave de hoje', () => {
    const saved: Record<string, string> = {};
    writeStoredCart(
      {
        setItem: (key, value) => {
          saved[key] = value;
        },
      },
      [TERA],
    );
    expect(saved[KEY]).toBe(JSON.stringify([TERA]));
  });

  it('storage que lança ou ausente não lança', () => {
    expect(() => writeStoredCart(throwing, [TERA])).not.toThrow();
    expect(() => writeStoredCart(null, [TERA])).not.toThrow();
  });
});

describe('cartFromStorageEvent', () => {
  const event = (
    newValue: string | null,
    extra: Partial<{ key: string | null; local: boolean }> = {},
  ) => ({
    key: KEY,
    newValue,
    local: true,
    ...extra,
  });

  it('ignora outra chave, outra área, JSON ruim e carrinho igual', () => {
    expect(cartFromStorageEvent(event('[]', { key: 'outra' }), [TERA])).toBeNull();
    expect(cartFromStorageEvent(event('[]', { key: null }), [TERA])).toBeNull();
    expect(cartFromStorageEvent(event('[]', { local: false }), [TERA])).toBeNull();
    expect(cartFromStorageEvent(event('{'), [TERA])).toBeNull();
    expect(cartFromStorageEvent(event(JSON.stringify([TERA])), [TERA])).toBeNull();
  });

  it('JSON válido com forma errada nunca apaga o carrinho', () => {
    for (const junk of [
      '{}',
      '"oi"',
      '42',
      'null',
      '',
      '[{"productCode":"XYZ"}]',
      '[1,"a",null]',
    ]) {
      expect(cartFromStorageEvent(event(junk), [TERA]), junk).toBeNull();
    }
  });

  it('lista vazia explícita esvazia; lista com parte válida fica com a parte válida', () => {
    expect(cartFromStorageEvent(event('[]'), [TERA])).toEqual([]);
    expect(
      cartFromStorageEvent(event('[{"productCode":"XYZ"},{"productCode":"2XP","quantity":2}]'), [
        TERA,
      ])?.map((line) => line.sku),
    ).toEqual(['2XP']);
  });

  it('segue a outra aba; apagado → vazio', () => {
    const next = cartFromStorageEvent(
      event(JSON.stringify([TERA, { productCode: '2XP', quantity: 2 }])),
      [TERA],
    );
    expect(next?.map((line) => [line.sku, line.quantity])).toEqual([
      ['TERA', 1],
      ['2XP', 2],
    ]);
    expect(cartFromStorageEvent(event(null), [TERA])).toEqual([]);
    expect(cartFromStorageEvent(event(null), [])).toBeNull();
  });
});
