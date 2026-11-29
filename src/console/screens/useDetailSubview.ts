import { useCallback, useState } from 'react';

/**
 * A chave do detalhe aberto depois de uma consulta: uma lista que recarregou indisponível (ou sem sessão) não guarda
 * o detalhe — a próxima recarga boa não o reabre sozinha, sem a animação de crescer (B10). Carregando ou com a lista,
 * a chave fica: o item que sumiu da lista é com a página, que dá o recado.
 */
export function subviewKeyAfterLoad(openKey: string | null, status: string): string | null {
  return status === 'unauthenticated' || status === 'unavailable' ? null : openKey;
}

/**
 * O detalhe que cresce da linha da lista (Bolsa, Benefícios): a chave aberta, `open` e `close` (B9). A chave zera na
 * mesma pintura em que a lista fica indisponível (B10).
 */
export function useDetailSubview(status: string): {
  openKey: string | null;
  open(key: string): void;
  close(): void;
} {
  const [openKey, setOpenKey] = useState<string | null>(null);
  const kept = subviewKeyAfterLoad(openKey, status);
  // o ajuste durante o desenho (não num efeito): nenhuma pintura com a chave velha
  if (kept !== openKey) setOpenKey(kept);
  const open = useCallback((key: string) => setOpenKey(key), []);
  const close = useCallback(() => setOpenKey(null), []);
  return { openKey: kept, open, close };
}
