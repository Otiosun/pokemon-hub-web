import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addChampionStoreSku,
  CHAMPION_STORE_CART_STORAGE_KEY,
  type ChampionStoreCartLine,
  removeChampionStoreSku,
  setChampionStoreQuantity,
} from '../../../features/store/championStoreCartModel';
import { safeStorage } from '../../consolePrefs';
import { cartFromStorageEvent, readStoredCart, writeStoredCart } from './storeCartStorage';

export type StoreCartApi = {
  cart: readonly ChampionStoreCartLine[];
  add(code: string, variant?: string): void;
  setQuantity(sku: string, quantity: number): void;
  remove(sku: string): void;
  clear(): void;
  /** Quantas vezes outra aba mudou o carrinho desde a abertura (a página dá o recado curto a cada uma). */
  external: number;
};

/**
 * O carrinho da página: o salvo em localStorage (mesma chave de hoje), saneado; cada mudança grava na hora e outra
 * aba que muda o carrinho chega pelo evento `storage` (escrita estragada de fora nunca apaga o daqui). Sem storage
 * (aba privada, cota cheia), o carrinho segue só em memória. Nenhuma rede.
 */
export function useStoreCart(): StoreCartApi {
  const [cart, setCart] = useState<readonly ChampionStoreCartLine[]>(() =>
    readStoredCart(safeStorage('local')),
  );
  // O carrinho atual fora do ciclo do React: dois toques no mesmo tick somam sobre o valor certo.
  const cartRef = useRef(cart);
  const [external, setExternal] = useState(0);

  const commit = useCallback(
    (change: (current: readonly ChampionStoreCartLine[]) => ChampionStoreCartLine[]) => {
      const next = change(cartRef.current);
      if (JSON.stringify(next) === JSON.stringify(cartRef.current)) return;
      cartRef.current = next;
      writeStoredCart(safeStorage('local'), next);
      setCart(next);
    },
    [],
  );

  // Como a ponte de hoje (code-r1 #8): um carrinho salvo estragado é regravado já saneado ao abrir.
  useEffect(() => {
    const storage = safeStorage('local');
    let raw: string | null = null;
    try {
      raw = storage?.getItem(CHAMPION_STORE_CART_STORAGE_KEY) ?? null;
    } catch {}
    if (raw && raw !== JSON.stringify(cartRef.current)) writeStoredCart(storage, cartRef.current);
  }, []);

  useEffect(() => {
    const storage = safeStorage('local');
    const onStorage = (event: StorageEvent) => {
      const next = cartFromStorageEvent(
        { key: event.key, newValue: event.newValue, local: event.storageArea === storage },
        cartRef.current,
      );
      if (!next) return;
      cartRef.current = next;
      setCart(next);
      setExternal((n) => n + 1);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const add = useCallback(
    (code: string, variant?: string) =>
      commit((current) => addChampionStoreSku(current, code, variant)),
    [commit],
  );
  const setQuantity = useCallback(
    (sku: string, quantity: number) =>
      commit((current) => setChampionStoreQuantity(current, sku, quantity)),
    [commit],
  );
  const remove = useCallback(
    (sku: string) => commit((current) => removeChampionStoreSku(current, sku)),
    [commit],
  );
  const clear = useCallback(() => commit(() => []), [commit]);

  return { cart, add, setQuantity, remove, clear, external };
}
