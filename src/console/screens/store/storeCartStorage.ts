import {
  CHAMPION_STORE_CART_STORAGE_KEY,
  type ChampionStoreCart,
  type ChampionStoreCartLine,
  sanitizeChampionStoreCart,
} from '../../../features/store/championStoreCartModel';

/** O carrinho salvo, saneado; JSON ruim, storage ausente ou que lança → vazio. Nunca lança. */
export function readStoredCart(storage: Pick<Storage, 'getItem'> | null): ChampionStoreCartLine[] {
  if (!storage) return [];
  try {
    const raw = storage.getItem(CHAMPION_STORE_CART_STORAGE_KEY);
    return raw ? sanitizeChampionStoreCart(JSON.parse(raw)) : [];
  } catch {
    return [];
  }
}

/** Grava o carrinho; sem storage (aba privada, cota cheia) o carrinho segue só em memória. */
export function writeStoredCart(
  storage: Pick<Storage, 'setItem'> | null,
  cart: ChampionStoreCart,
): void {
  if (!storage) return;
  try {
    storage.setItem(CHAMPION_STORE_CART_STORAGE_KEY, JSON.stringify(cart));
  } catch {
    // Storage negado ou cheio: o carrinho continua funcionando em memória.
  }
}

/**
 * O carrinho que outra aba gravou (evento `storage`), ou `null` para ignorar: outra chave, outra área, JSON ruim
 * (uma escrita estragada de fora nunca apaga o carrinho) ou nada mudou.
 */
export function cartFromStorageEvent(
  event: { key: string | null; newValue: string | null; local: boolean },
  current: ChampionStoreCart,
): ChampionStoreCartLine[] | null {
  if (event.key !== CHAMPION_STORE_CART_STORAGE_KEY || !event.local) return null;
  let next: ChampionStoreCartLine[];
  try {
    next = event.newValue ? sanitizeChampionStoreCart(JSON.parse(event.newValue)) : [];
  } catch {
    return null;
  }
  return JSON.stringify(next) === JSON.stringify(current) ? null : next;
}
