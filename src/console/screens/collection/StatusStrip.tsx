import { type ReactNode, useLayoutEffect, useRef } from 'react';

/**
 * Contador da faixa no desenho do console (F1, arte r4 1b): o número grande em Press Start 16px sobre a plaquinha
 * de 9px — na tela baixa, os dois numa linha só. Na ordem do leitor de tela, a plaquinha vem antes do número.
 */
export function StripCount({
  label,
  value,
  end = false,
}: {
  label: ReactNode;
  value: ReactNode;
  end?: boolean;
}) {
  return (
    <span className={`strip-count${end ? ' is-end' : ''}`}>
      <small>{label}</small> <b>{value}</b>
    </span>
  );
}

/**
 * Seta "ir" em pixel (8 × 8, 2px por pixel), a irmã do ↶ do DESFAZER: a cor é a do link. Sozinha é o ícone de 44px
 * do link com recado; com `strip-link-arrow`, é a seta ao lado do texto (A11: no lugar do glifo → miúdo da fonte).
 */
export function GoIcon({ className = 'strip-link-icon' }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 8 8"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <rect x="0" y="3" width="4" height="2" fill="currentColor" />
      <rect x="4" y="1" width="1" height="6" fill="currentColor" />
      <rect x="5" y="2" width="1" height="4" fill="currentColor" />
      <rect x="6" y="3" width="1" height="2" fill="currentColor" />
    </svg>
  );
}

/**
 * O link da faixa (VER TIME, ABRIR A BOX). Com recado, na tela estreita ou baixa, ele vira o ícone de 44 × 44 (como o
 * ↶): o texto sai da vista mas continua sendo o nome do link para o leitor de tela (G1) — o recado nunca é cortado.
 */
export function StripLink({
  className,
  href,
  lcd,
  children,
}: {
  className: string;
  href: string;
  lcd: string;
  children: ReactNode;
}) {
  return (
    <a className={`${className} strip-link`} href={href} data-cursor="" data-lcd={lcd}>
      <span className="strip-link-text">
        {children} <GoIcon className="strip-link-arrow" />
      </span>
      <GoIcon />
    </a>
  );
}

export type StripKind = 'box' | 'team' | 'bag' | 'benefits' | 'journey' | 'store' | 'systems';

/**
 * Faixa de recado da Box, do Time e das telas da etapa 4 (Bolsa, Benefícios, Jornada) (M3, E3, F1): uma superfície desenhada de altura FIXA em cada tela — parada e com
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
  dockCeiling = false,
  grow = false,
  lead,
  blinkKey = 0,
}: {
  kind: StripKind;
  message: string;
  error: boolean;
  counters: ReactNode;
  aside?: ReactNode;
  /** O menu do pé (doca) não sobe além do fim desta faixa (o Time, G4). */
  dockCeiling?: boolean;
  /**
   * A faixa cresce com o recado (a Jornada, G1): o recado longo empurra o que vem abaixo em vez de passar por cima
   * (o recado da Jornada sem sessão é permanente) — sem prolongamento, sem altura fixa.
   */
  grow?: boolean;
  /** Uma marca antes do recado (o ✔ de pixel do "Perfil salvo.", G12). */
  lead?: ReactNode;
  /** Muda a cada erro novo: a faixa pisca duas vezes (como o LCD no B sem volta, G12). */
  blinkKey?: number;
}) {
  const stripRef = useRef<HTMLDivElement>(null);
  const msgRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const hasAside = Boolean(aside);
  // Quantas linhas o recado ocupa (as linhas de um <span> são os retângulos dele): o CSS centra o recado curto na
  // faixa e encosta no alto o que precisa do prolongamento. Medido antes da pintura e de novo quando a faixa ou o
  // recado mudam de tamanho (girar o celular; o DESFAZER ou o VER TIME entrando ao lado mudam a quebra, code-r5).
  // biome-ignore lint/correctness/useExhaustiveDependencies: o recado novo e o lado da faixa são os gatilhos
  useLayoutEffect(() => {
    const strip = stripRef.current;
    const text = textRef.current;
    const msg = msgRef.current;
    if (!strip) return;
    // sem recado a faixa sai do topo preso: o `top` medido de quando ela estava presa não a desloca (ela é
    // position: relative, a âncora do prolongamento)
    if (!text || !msg) {
      strip.style.top = '';
      return;
    }
    const measure = () => {
      const lines = String(Math.max(1, text.getClientRects().length));
      if (strip.style.getPropertyValue('--strip-lines') !== lines)
        strip.style.setProperty('--strip-lines', lines);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    observer?.observe(strip);
    observer?.observe(msg);
    return () => observer?.disconnect();
  }, [message, hasAside]);

  // erro novo: a faixa pisca (a classe sai e volta depois do desenho)
  useLayoutEffect(() => {
    const strip = stripRef.current;
    if (!strip || !blinkKey) return;
    strip.classList.remove('is-blink');
    void strip.offsetWidth;
    strip.classList.add('is-blink');
  }, [blinkKey]);

  return (
    <div
      ref={stripRef}
      className={`cs-strip ${kind}-strip${grow ? ' is-grow' : ''}${message ? ' has-message' : ''}${message && error ? ' is-error' : ''}`}
      data-sticky-head={message ? '' : undefined}
      data-dock-ceiling={dockCeiling ? '' : undefined}
    >
      {message ? (
        <div ref={msgRef} className={`strip-msg ${kind}-strip-msg`} data-sticky-overhang="">
          {aside ? <span className="strip-aside">{aside}</span> : null}
          <span ref={textRef} className={`strip-text ${kind}-strip-text`} aria-hidden="true">
            {lead}
            {message}
          </span>
        </div>
      ) : (
        <>
          <p className={`strip-status ${kind}-status`}>{counters}</p>
          {aside ? <span className="strip-aside">{aside}</span> : null}
        </>
      )}
    </div>
  );
}
