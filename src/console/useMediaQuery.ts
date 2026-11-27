import { useCallback, useSyncExternalStore } from 'react';

/** O computador (o mesmo limite da casca em console.css): o console deitado, com tampa e base. */
export const DESK_QUERY = '(min-width: 900px) and (min-height: 520px)';

function queryList(query: string): MediaQueryList | null {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(query)
    : null;
}

/**
 * A janela bate com a consulta de mídia? Um limite de desenho (nada é medido), certo já no primeiro quadro e de
 * novo a cada mudança (girar o celular, redimensionar a janela). Sem janela (servidor, testes), `false`.
 */
export function useMediaQuery(query: string): boolean {
  // a assinatura muda só com a consulta: o React não desassina e reassina a cada desenho
  const subscribe = useCallback(
    (onChange: () => void) => {
      const list = queryList(query);
      list?.addEventListener('change', onChange);
      return () => list?.removeEventListener('change', onChange);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => queryList(query)?.matches ?? false,
    () => false,
  );
}
