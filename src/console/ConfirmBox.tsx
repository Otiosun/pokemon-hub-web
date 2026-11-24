import { type KeyboardEvent, useEffect, useId, useRef } from 'react';
import { sfx } from './sfx';
import { useConsoleDialog } from './useConsoleDialog';
import { focusCursor } from './useConsoleInput';

const ARROWS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);
import './screens/states.css';

/**
 * Caixa de confirmação de jogo (DA §5: formulários do jogador viram escolhas "Sim / Não").
 * É um diálogo do próprio console (`data-console-dialog`, `aria-modal`): enquanto aberta, cursor, A, B e Tab andam
 * só nela, e ao fechar o cursor volta a quem a abriu. O cursor começa no SIM; numa ação que não se desfaz
 * (`defaultNo`), no NÃO. B (ou Escape) responde NÃO. A resposta que chega nos primeiros 180ms (o mesmo toque que
 * abriu a caixa) não vale.
 */
export function ConfirmBox({
  question,
  yes = 'SIM',
  no = 'NÃO',
  defaultNo = false,
  onAnswer,
}: {
  question: string;
  yes?: string;
  no?: string;
  /** Ação irreversível: o cursor começa no NÃO. */
  defaultNo?: boolean;
  onAnswer(yes: boolean): void;
}) {
  const questionId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const yesRef = useRef<HTMLButtonElement>(null);
  const noRef = useRef<HTMLButtonElement>(null);
  const answeredRef = useRef(false);
  const { accepts, onKeyDown: trapKeys } = useConsoleDialog(boxRef, () =>
    defaultNo ? noRef.current : yesRef.current,
  );

  // Só duas respostas: qualquer seta passa de uma para a outra — na tela baixa, SIM e NÃO ficam lado a lado.
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    trapKeys(event);
    if (!ARROWS.has(event.key) || event.defaultPrevented) return;
    const yesButton = yesRef.current;
    const noButton = noRef.current;
    if (!yesButton || !noButton) return;
    event.preventDefault();
    const target = document.activeElement === yesButton ? noButton : yesButton;
    sfx.play('cursor');
    focusCursor(target.closest<HTMLElement>('#console-screen') ?? target, target);
  };

  // Pergunta nova na mesma caixa: aceita resposta de novo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a troca de pergunta é o gatilho
  useEffect(() => {
    answeredRef.current = false;
  }, [question]);

  // A, clique e Enter podem chegar juntos: só a primeira resposta vale (e nunca a do toque que abriu a caixa).
  const answer = (value: boolean) => {
    if (answeredRef.current || !accepts()) return;
    answeredRef.current = true;
    onAnswer(value);
  };

  return (
    <div
      ref={boxRef}
      className="cs-confirm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={questionId}
      data-console-dialog=""
      onKeyDown={onKeyDown}
    >
      <p className="cs-confirm-question" id={questionId}>
        {question}
      </p>
      <div className="cs-confirm-choices" data-cursor-cols="1">
        {/* o LCD mostra a pergunta inteira, não só "SIM" */}
        <button
          ref={yesRef}
          type="button"
          data-cursor=""
          data-lcd-title={yes}
          data-lcd={question}
          onClick={() => answer(true)}
        >
          {yes}
        </button>
        <button
          ref={noRef}
          type="button"
          data-cursor=""
          data-console-back=""
          data-lcd-title={no}
          data-lcd={question}
          onClick={() => answer(false)}
        >
          {no}
        </button>
      </div>
    </div>
  );
}
