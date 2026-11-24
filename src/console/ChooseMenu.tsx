import { useEffect, useId, useRef, useState } from 'react';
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
};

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
}: {
  title?: string;
  options: readonly ChooseOption[];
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
  const initial = chooseInitialIndex(options);
  const { accepts, onKeyDown } = useConsoleDialog(
    dialogRef,
    () => listRef.current?.querySelectorAll<HTMLButtonElement>('[data-cursor]')[Math.max(0, initial)],
  );

  const checkMore = () => {
    const list = listRef.current;
    if (list) setMore(list.scrollTop + list.clientHeight < list.scrollHeight - 2);
  };
  // biome-ignore lint/correctness/useExhaustiveDependencies: medido ao abrir (o tamanho vem do --dialog-room)
  useEffect(() => {
    const frame = requestAnimationFrame(checkMore);
    return () => cancelAnimationFrame(frame);
  }, []);

  const settle = (act: () => void) => {
    if (chosenRef.current) return;
    chosenRef.current = true;
    act();
  };

  const choose = (option: ChooseOption) => {
    if (!accepts()) return;
    if (option.disabled) {
      sfx.play('error');
      onBlocked?.(option);
      return;
    }
    settle(() => onPick(option.id));
  };

  return (
    <div
      ref={dialogRef}
      className="cs-choose"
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
            // a desabilitada toca o próprio som (erro), não o select do console
            data-sfx={option.disabled ? '' : undefined}
            data-lcd={option.hint}
            aria-disabled={option.disabled ? true : undefined}
            onClick={() => choose(option)}
          >
            {option.label}
            {option.detail ? <span className="cs-choose-detail">{option.detail}</span> : null}
            {/* Sem LCD (celular), o motivo da opção desabilitada fica escrito nela (no computador o LCD diz). */}
            {option.disabled && option.hint ? <small className="cs-choose-why">{option.hint}</small> : null}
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
