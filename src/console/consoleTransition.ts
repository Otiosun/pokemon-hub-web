/**
 * Abrir/fechar um item (DA §5 e §7.3): o cartão cresce até virar a tela e encolhe de volta no B.
 * A tela pede a transição antes de trocar de rota; a casca a consome na troca de tela seguinte (no lugar da
 * cortina) e desenha a peça por cima da tela — nunca transform/clip-path num ancestral de #console-screen.
 */
export type Box = { left: number; top: number; width: number; height: number };

/**
 * `grow`/`shrink`: abrir/fechar um cartão. `page`: virar a página entre espécies vizinhas (◀ ▶, Ruling 4) —
 * sem cortina nem peça, só uma trava curta contra o toque duplo.
 */
export type ScreenTransition = { kind: 'grow'; from: Box } | { kind: 'shrink' } | { kind: 'page' };

/** O que a casca desenha numa troca de tela e por quanto tempo segura os cliques (null = enquanto a peça existir). */
export type ScreenChangePlan = { piece: 'wipe' | 'morph' | 'none'; lockMs: number | null };

const WIPE_LOCK_MS = 380;
const REDUCED_LOCK_MS = 250;
const PAGE_LOCK_MS = 150;

export function planScreenChange(transition: ScreenTransition | null, reducedMotion: boolean): ScreenChangePlan {
  if (transition?.kind === 'page') return { piece: 'none', lockMs: PAGE_LOCK_MS };
  if (reducedMotion) return { piece: 'none', lockMs: REDUCED_LOCK_MS };
  if (transition) return { piece: 'morph', lockMs: null };
  return { piece: 'wipe', lockMs: WIPE_LOCK_MS };
}

/** Um pedido vale só para a próxima troca de tela, e só por pouco tempo (o clique não virou navegação). */
const TTL_MS = 1000;

export function createScreenTransition() {
  let pending: { value: ScreenTransition; at: number } | null = null;
  return {
    request(value: ScreenTransition, now: number): void {
      pending = { value, at: now };
    },
    /** Consome o pedido (uma vez); null se não há pedido ou se ele expirou. */
    take(now: number): ScreenTransition | null {
      const current = pending;
      pending = null;
      if (!current || now - current.at > TTL_MS) return null;
      return current.value;
    },
  };
}

/**
 * Caixa de `rect` em coordenadas de `container` (a moldura onde a peça é desenhada). A peça é posicionada a
 * partir da borda de dentro: `border` é a borda do vidro (clientLeft/clientTop), descontada (M8).
 */
export function relativeBox(
  rect: Box,
  container: Box,
  border: { left: number; top: number } = { left: 0, top: 0 },
): { x: number; y: number; w: number; h: number } {
  return {
    x: Math.round(rect.left - container.left - border.left),
    y: Math.round(rect.top - container.top - border.top),
    w: Math.round(rect.width),
    h: Math.round(rect.height),
  };
}

/** O pedido compartilhado entre as telas e a casca. */
export const screenTransition = createScreenTransition();

type ShrinkTarget = (rect: Box | null) => void;
let shrinkTarget: ShrinkTarget | null = null;

/** A casca registra quem recebe o cartão de destino do encolher. */
export function onShrinkTarget(listener: ShrinkTarget | null): void {
  shrinkTarget = listener;
}

/** A tela de destino (o índice) diz onde está o cartão restaurado; null = sem cartão na tela (só some). */
export function shrinkTo(rect: Box | null): void {
  shrinkTarget?.(rect);
}
