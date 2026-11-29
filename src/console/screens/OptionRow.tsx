import { type KeyboardEvent, type MouseEvent, type ReactNode, useRef } from 'react';
import { focusCursor } from '../useConsoleInput';

type Step = 1 | -1;

/**
 * Uma linha de opção: A troca para o próximo valor; ◀ ▶ (setas ou o direcional do console,
 * que chega aqui como ArrowLeft/ArrowRight por causa de `data-cursor-adjust`) andam nos dois sentidos.
 * No toque, ◀ e ▶ são alvos próprios de 44px (◀ = -1, ▶ = +1); o cursor vai junto para a linha.
 * Cada mudança toca o próprio som (`data-sfx`): o A não soma o select da casca.
 * `valueLabel` é o nome e o valor ditos ao leitor de tela ("SKIN: Kanto"; vai no nome da linha); `value` é o que a
 * tela desenha.
 * `fmControl` marca a linha como controle da Beyond FM (o desbloqueio do som não pede um segundo play).
 */
export function OptionRow({
  label,
  hint,
  value,
  valueLabel,
  lcd,
  hintA,
  fmControl = false,
  onStep,
}: {
  label: string;
  hint: string;
  value: ReactNode;
  valueLabel: string;
  lcd: string;
  hintA?: string;
  fmControl?: boolean;
  onStep: (step: Step) => void;
}) {
  const mainRef = useRef<HTMLButtonElement>(null);
  const fm = fmControl ? '' : undefined;
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    onStep(event.key === 'ArrowRight' ? 1 : -1);
  };
  const arrow = (step: Step) => (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const main = mainRef.current;
    if (main)
      focusCursor(main.closest<HTMLElement>('[data-console-dialog]') ?? main, main, {
        scroll: false,
      });
    onStep(step);
  };
  return (
    <li className="hub-menu-row">
      <button
        ref={mainRef}
        type="button"
        className="hub-menu-row-main"
        data-cursor=""
        data-cursor-adjust=""
        data-sfx=""
        data-lcd={lcd}
        data-hint-a={hintA}
        data-fm-control={fm}
        aria-label={`${valueLabel}. ${hint}`}
        onClick={() => onStep(1)}
        onKeyDown={onKeyDown}
      >
        <b>{label}</b>
        <small>{hint}</small>
      </button>
      <button
        type="button"
        className="hub-menu-row-arrow"
        tabIndex={-1}
        data-fm-control={fm}
        aria-label={`${label}: anterior`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={arrow(-1)}
      >
        ◀
      </button>
      {/* o leitor de tela ouve o valor novo a cada mudança */}
      <span className="hub-menu-row-value" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="hub-menu-row-arrow"
        tabIndex={-1}
        data-fm-control={fm}
        aria-label={`${label}: próximo`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={arrow(1)}
      >
        ▶
      </button>
    </li>
  );
}
