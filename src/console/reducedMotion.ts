/** O jogador pediu menos movimento (DA §7: cada animação tem a versão reduzida). */
export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** Escuta a preferência de movimento do sistema (muda sem recarregar). */
export function subscribeReducedMotion(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function')
    return () => undefined;
  const query = window.matchMedia('(prefers-reduced-motion: reduce)');
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
}

/** O computador onde a tampa abre na dobradiça (title.css, `@media` da tampa). */
export const LID_MEDIA = '(min-width: 900px) and (min-height: 520px)';

/** A tampa só abre se o computador já cabe quando o título monta (senão ela abriria atrasada ao redimensionar). */
export function lidFitsNow(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia(LID_MEDIA).matches
  );
}
