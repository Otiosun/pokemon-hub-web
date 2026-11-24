import { useEffect, useId, useRef } from 'react';
import { sfx } from './sfx';
import { focusCursor } from './useConsoleInput';
import './screens/states.css';

export type ChooseOption = {
  id: string;
  label: string;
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
 * É um diálogo do próprio console (`data-console-dialog`): enquanto aberto, cursor, A e B andam só nele.
 * O cursor entra na primeira opção habilitada; B (ou Escape) chama `onCancel`. A, clique e Enter podem chegar
 * juntos: só a primeira escolha (ou o cancelar) vale — para outra pergunta, monte um menu novo (`key`).
 * Opção desabilitada fica no cursor (aria-disabled): A toca o som de erro e o LCD mostra a dica dela; sem LCD
 * (celular), a dica aparece escrita embaixo da opção.
 */
export function ChooseMenu({
  title,
  options,
  onPick,
  onCancel,
}: {
  title?: string;
  options: readonly ChooseOption[];
  onPick(id: string): void;
  onCancel(): void;
}) {
  const titleId = useId();
  const listRef = useRef<HTMLDivElement>(null);
  const chosenRef = useRef(false);
  const initial = chooseInitialIndex(options);

  // biome-ignore lint/correctness/useExhaustiveDependencies: o cursor entra uma vez, quando o menu abre
  useEffect(() => {
    const list = listRef.current;
    const buttons = list?.querySelectorAll<HTMLButtonElement>('[data-cursor]');
    const first = buttons?.[Math.max(0, initial)];
    if (!list || !first) return;
    focusCursor(list.closest<HTMLElement>('#console-screen') ?? list, first);
  }, []);

  const settle = (act: () => void) => {
    if (chosenRef.current) return;
    chosenRef.current = true;
    act();
  };

  const choose = (option: ChooseOption) => {
    if (option.disabled) {
      sfx.play('error');
      return;
    }
    settle(() => onPick(option.id));
  };

  return (
    <div
      className="cs-choose"
      role="dialog"
      aria-labelledby={title ? titleId : undefined}
      aria-label={title ? undefined : 'Escolha'}
      data-console-dialog=""
    >
      {title ? (
        <p className="cs-choose-title" id={titleId}>
          {title}
        </p>
      ) : null}
      <div className="cs-choose-options" ref={listRef} data-cursor-cols="1">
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
            {/* Sem LCD (celular), o motivo da opção desabilitada fica escrito nela (no computador o LCD diz). */}
            {option.disabled && option.hint ? <small className="cs-choose-why">{option.hint}</small> : null}
          </button>
        ))}
      </div>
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
