import { useEffect, useId, useRef } from 'react';
import { focusCursor } from './useConsoleInput';
import './screens/states.css';

/**
 * Caixa de confirmação de jogo (DA §5: formulários do jogador viram escolhas "Sim / Não").
 * É um diálogo do próprio console (`data-console-dialog`): enquanto aberta, cursor, A e B andam só nela.
 * O cursor começa no SIM; B (ou Escape) responde NÃO.
 */
export function ConfirmBox({
  question,
  yes = 'SIM',
  no = 'NÃO',
  onAnswer,
}: {
  question: string;
  yes?: string;
  no?: string;
  onAnswer(yes: boolean): void;
}) {
  const questionId = useId();
  const yesRef = useRef<HTMLButtonElement>(null);
  const answeredRef = useRef(false);

  useEffect(() => {
    const first = yesRef.current;
    if (!first) return;
    focusCursor(first.closest<HTMLElement>('#console-screen') ?? first, first);
  }, []);

  // Pergunta nova na mesma caixa: aceita resposta de novo.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a troca de pergunta é o gatilho
  useEffect(() => {
    answeredRef.current = false;
  }, [question]);

  // A, clique e Enter podem chegar juntos: só a primeira resposta vale.
  const answer = (value: boolean) => {
    if (answeredRef.current) return;
    answeredRef.current = true;
    onAnswer(value);
  };

  return (
    <div className="cs-confirm" role="alertdialog" aria-labelledby={questionId} data-console-dialog="">
      <p className="cs-confirm-question" id={questionId}>
        {question}
      </p>
      <div className="cs-confirm-choices" data-cursor-cols="1">
        <button ref={yesRef} type="button" data-cursor="" onClick={() => answer(true)}>
          {yes}
        </button>
        <button type="button" data-cursor="" data-console-back="" onClick={() => answer(false)}>
          {no}
        </button>
      </div>
    </div>
  );
}
