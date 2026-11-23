/**
 * Abrir/fechar um item (DA §5 e §7.3): o cartão cresce até virar a tela e encolhe de volta no B.
 * A tela pede a transição antes de trocar de rota; a casca a consome na troca de tela seguinte (no lugar da
 * cortina) e desenha a peça por cima da tela — nunca transform/clip-path num ancestral de #console-screen.
 */
export type Box = { left: number; top: number; width: number; height: number };

export type ScreenTransition = { kind: 'grow'; from: Box } | { kind: 'shrink' };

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

/** Caixa de `rect` em coordenadas de `container` (a moldura onde a peça é desenhada). */
export function relativeBox(rect: Box, container: Box): { x: number; y: number; w: number; h: number } {
  return {
    x: Math.round(rect.left - container.left),
    y: Math.round(rect.top - container.top),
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
