import { type ReactNode, useLayoutEffect, useRef } from 'react';

/**
 * Contador da faixa no desenho do console (F1, arte r4 1b): o número grande em Press Start 16px sobre a plaquinha
 * de 9px — na tela baixa, os dois numa linha só. Na ordem do leitor de tela, a plaquinha vem antes do número.
 */
export function StripCount({ label, value, end = false }: { label: ReactNode; value: ReactNode; end?: boolean }) {
  return (
    <span className={`strip-count${end ? ' is-end' : ''}`}>
      <small>{label}</small> <b>{value}</b>
    </span>
  );
}

/**
 * Faixa de recado da Box e do Time (M3, E3, F1): uma superfície desenhada de altura FIXA em cada tela — parada e com
 * recado iguais, nada empurra nada. Parada: os contadores à esquerda e `aside` (VER TIME, ABRIR A BOX) à direita.
 * Com recado: o recado no lugar dos contadores, `aside` (e o DESFAZER) continua à direita; as primeiras linhas
 * cabem na faixa e, se o recado precisar de mais (até 3 linhas; o erro sempre inteiro), o resto aparece num
 * prolongamento por cima da grade enquanto o recado existe. O texto inteiro vai à região do leitor de tela da
 * página (este é só o visual, `aria-hidden`).
 */
export function StatusStrip({
  kind,
  message,
  error,
  counters,
  aside,
}: {
  kind: 'box' | 'team';
  message: string;
  error: boolean;
  counters: ReactNode;
  aside?: ReactNode;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  // Quantas linhas o recado ocupa (as linhas de um <span> são os retângulos dele): o CSS centra o recado curto na
  // faixa e encosta no alto o que precisa do prolongamento. Medido antes da pintura e de novo quando a faixa muda
  // de largura (girar o celular).
  // biome-ignore lint/correctness/useExhaustiveDependencies: o recado novo é o gatilho da medida
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const text = textRef.current;
    if (!strip) return;
    // sem recado a faixa sai do topo preso: o `top` medido de quando ela estava presa não a desloca (ela é
    // position: relative, a âncora do prolongamento)
    if (!text) {
      strip.style.top = '';
      return;
    }
    const measure = () => {
      strip.style.setProperty('--strip-lines', String(Math.max(1, text.getClientRects().length)));
    };
    measure();
    let width = strip.clientWidth;
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(() => {
            if (strip.clientWidth === width) return;
            width = strip.clientWidth;
            measure();
          });
    observer?.observe(strip);
    return () => observer?.disconnect();
  }, [message]);

  return (
    <div
      ref={stripRef}
      className={`${kind}-strip${message ? ' has-message' : ''}${message && error ? ' is-error' : ''}`}
      data-sticky-head={message ? '' : undefined}
    >
      {message ? (
        <div className={`strip-msg ${kind}-strip-msg`} data-sticky-overhang="">
          {aside ? <span className="strip-aside">{aside}</span> : null}
          <span ref={textRef} className={`${kind}-strip-text`} aria-hidden="true">
            {message}
          </span>
        </div>
      ) : (
        <>
          <p className={`${kind}-status`}>{counters}</p>
          {aside ? <span className="strip-aside">{aside}</span> : null}
        </>
      )}
    </div>
  );
}
