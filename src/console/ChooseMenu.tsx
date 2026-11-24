import { type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { PlateText } from './PlateText';
import { sfx } from './sfx';
import { useConsoleDialog } from './useConsoleDialog';
import './screens/states.css';

export type ChooseOption = {
  id: string;
  /** Placa curta em Press Start (até ~4 palavras, MAIÚSCULAS). */
  label: string;
  /** Frase ou nome em DotGothic logo abaixo da placa (ex.: o golpe que sai). */
  detail?: string;
  /** Fica no cursor (aria-disabled), mas A só toca o som de erro. */
  disabled?: boolean;
  /** Frase do LCD com o cursor na opção (numa desabilitada, diz por quê). */
  hint?: string;
  /** Uma marca antes da placa (a amostra da cor do perfil, A9). */
  mark?: ReactNode;
};

/** O mesmo corte do CSS em que o motivo da opção desabilitada sai da opção (states.css). */
const DESK_MEDIA = '(min-width: 900px) and (min-height: 520px)';

/** O espaço do ▼ "tem mais opções" no pé da caixa (states.css: `.cs-choose.has-more { padding-bottom: 20px }`). */
export const MORE_ROOM_PX = 20;

/**
 * Quantas opções inteiras cabem na lista (`room` = altura dela, `step` = opção + 2px de vão), já sem o espaço do ▼
 * (`reserve`) — nunca menos de uma (I3).
 */
export function fitOptionRows(room: number, step: number, reserve: number): number {
  if (step <= 0) return 1;
  return Math.max(1, Math.floor((room - reserve + 2) / step));
}

/** Onde o cursor entra: a primeira opção habilitada, ou -1 se todas estão desabilitadas. */
export function chooseInitialIndex(options: readonly { disabled?: boolean }[]): number {
  return options.findIndex((option) => !option.disabled);
}

/**
 * Menu de escolha do jogo (protótipo `choose()`): caixa de borda dupla no canto, ▶ na opção do cursor.
 * É um diálogo do próprio console (`data-console-dialog`, `aria-modal`): enquanto aberto, cursor, A, B e Tab andam
 * só nele, e ao fechar o cursor volta a quem o abriu. O cursor entra na primeira opção habilitada; B (ou Escape)
 * chama `onCancel`. A, clique e Enter podem chegar juntos: só a primeira escolha (ou o cancelar) vale, e a que
 * chega nos primeiros 180ms (o mesmo toque que abriu o menu) não vale — para outra pergunta, monte um menu novo
 * (`key`). Cabe na tela: a lista rola por dentro e a opção do cursor fica sempre à vista.
 * Opção desabilitada fica no cursor (aria-disabled): A toca o som de erro e o LCD mostra a dica dela; sem LCD
 * (celular), a dica aparece escrita embaixo da opção.
 * O título é a frase (DotGothic) que diz de quem é o menu; as opções são placas curtas com detalhe opcional.
 */
export function ChooseMenu({
  title,
  options,
  onPick,
  onCancel,
  onBlocked,
  initialId,
}: {
  title?: string;
  options: readonly ChooseOption[];
  /** O cursor entra nesta opção (a escolha atual), se ela existe e está habilitada. */
  initialId?: string;
  onPick(id: string): void;
  onCancel(): void;
  /** A numa opção desabilitada: além do som de erro, a tela pode dizer o motivo (em tom de erro, A9). */
  onBlocked?(option: ChooseOption): void;
}) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const chosenRef = useRef(false);
  // A lista rola por dentro na tela baixa: o ▼ diz que há mais opções embaixo (M2).
  const [more, setMore] = useState(false);
  const current = initialId === undefined ? -1 : options.findIndex((o) => o.id === initialId && !o.disabled);
  const initial = current >= 0 ? current : chooseInitialIndex(options);
  const { accepts, onKeyDown } = useConsoleDialog(
    dialogRef,
    () => listRef.current?.querySelectorAll<HTMLButtonElement>('[data-cursor]')[Math.max(0, initial)],
  );

  const checkMore = () => {
    const list = listRef.current;
    // 8px de folga: arredondamento e a borda da última opção não acendem um ▼ falso
    if (list) setMore(list.scrollTop + list.clientHeight < list.scrollHeight - 8);
  };
  const fitRows = () => {
    const list = listRef.current;
    if (!list) return;
    // A lista que rola mostra só opções inteiras: a altura dela vira um número inteiro de opções (nenhuma opção
    // cortada ao meio embaixo do ▼).
    const option = list.querySelector<HTMLElement>('.cs-choose-option');
    if (option) {
      list.style.maxHeight = '';
      if (list.scrollHeight > list.clientHeight + 8) {
        const step = option.offsetHeight + 2;
        // o ▼ ganha 20px só dele no pé da caixa (.has-more): já descontados aqui, ou a última opção sairia
        // cortada quando ele aparece (I3)
        const reserve = dialogRef.current?.classList.contains('has-more') ? 0 : MORE_ROOM_PX;
        const rows = fitOptionRows(list.clientHeight, step, reserve);
        list.style.maxHeight = `${rows * step - 2}px`;
      }
    }
    checkMore();
  };
  // Medido ao abrir e de novo quando a lista muda de tamanho (girar o celular, E10).
  // biome-ignore lint/correctness/useExhaustiveDependencies: o observador é ligado uma vez por menu
  useEffect(() => {
    const frame = requestAnimationFrame(fitRows);
    // a tela do console mudou de tamanho (girar o celular): mede de novo
    const screen = document.getElementById('console-screen');
    const observer = screen && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fitRows) : null;
    if (screen) observer?.observe(screen);
    return () => {
      cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, []);
  // No computador o motivo da desabilitada sai da opção (vai ao LCD): só aí ele vira descrição (K8); no celular
  // ele já está escrito na própria opção, dentro do nome. Acompanha a mídia (girar o celular, code-r4).
  const [desk, setDesk] = useState(
    () => typeof window.matchMedia === 'function' && window.matchMedia(DESK_MEDIA).matches,
  );
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia(DESK_MEDIA);
    const sync = () => setDesk(query.matches);
    sync();
    query.addEventListener?.('change', sync);
    return () => query.removeEventListener?.('change', sync);
  }, []);

  const settle = (act: () => void) => {
    if (chosenRef.current) return;
    chosenRef.current = true;
    act();
  };

  // Um som por escolha, tocado aqui (as opções têm data-sfx, a casca não toca): nada no toque recusado dos
  // primeiros 180ms; erro na desabilitada; select na que vale (D5).
  const choose = (option: ChooseOption) => {
    if (!accepts() || chosenRef.current) return;
    if (option.disabled) {
      sfx.play('error');
      onBlocked?.(option);
      return;
    }
    sfx.play('select');
    settle(() => onPick(option.id));
  };

  return (
    <div
      ref={dialogRef}
      className={`cs-choose${more ? ' has-more' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : 'Escolha'}
      data-console-dialog=""
      onKeyDown={onKeyDown}
    >
      {title ? (
        <p className="cs-choose-title" id={titleId}>
          {title}
        </p>
      ) : null}
      <div className="cs-choose-options" ref={listRef} data-cursor-cols="1" onScroll={checkMore}>
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className="cs-choose-option"
            data-cursor=""
            // o som sai de choose() (select ou erro), nunca da casca
            data-sfx=""
            data-lcd={option.hint}
            aria-disabled={option.disabled ? true : undefined}
            // no computador o motivo some da opção (vai ao LCD, fora do diálogo): o leitor de tela o ouve aqui (K3)
            aria-describedby={desk && option.disabled && option.hint ? `${titleId}-${option.id}-why` : undefined}
            onClick={() => choose(option)}
          >
            {option.mark ?? null}
            <PlateText text={option.label} />
            {option.detail ? <span className="cs-choose-detail">{option.detail}</span> : null}
            {/* Sem LCD (celular), o motivo da opção desabilitada fica escrito nela (no computador o LCD diz). */}
            {option.disabled && option.hint ? (
              <small className="cs-choose-why" id={`${titleId}-${option.id}-why`}>
                {option.hint}
              </small>
            ) : null}
          </button>
        ))}
      </div>
      {more ? (
        <i className="cs-choose-more" aria-hidden="true">
          ▼
        </i>
      ) : null}
      {/* Alvo do B dentro do diálogo (senão o B voltaria no histórico); só o leitor de tela o vê. */}
      <button
        type="button"
        className="cs-sr"
        tabIndex={-1}
        data-console-back=""
        onClick={() => settle(onCancel)}
      >
        Cancelar
      </button>
    </div>
  );
}
