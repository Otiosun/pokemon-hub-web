import { type KeyboardEvent, useEffect, useId, useRef } from 'react';
import { PlateText } from './PlateText';
import { sfx } from './sfx';
import { useConsoleDialog } from './useConsoleDialog';
import { focusCursor } from './useConsoleInput';
import './screens/states.css';

const ARROWS: ReadonlySet<string> = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

/**
 * Caixa de confirmação de jogo (DA §5: formulários do jogador viram escolhas "Sim / Não").
 * É um diálogo do próprio console (`data-console-dialog`, `aria-modal`): enquanto aberta, cursor, A, B e Tab andam
 * só nela, e ao fechar o cursor volta a quem a abriu. O cursor começa no SIM; numa ação que não se desfaz
 * (`defaultNo`), no NÃO. B (ou Escape) responde NÃO. A resposta que chega nos primeiros 180ms (o mesmo toque que
 * abriu a caixa) não vale. Sons: SIM toca select, NÃO toca back (o B já tocou o dele); o toque recusado, nada.
 * Qualquer seta (do teclado ou do d-pad, `data-cursor-adjust="xy"`) alterna SIM e NÃO.
 */
export function ConfirmBox({
  question,
  yes = 'SIM',
  no = 'NÃO',
  defaultNo = false,
  returnTo,
  onAnswer,
}: {
  question: string;
  yes?: string;
  no?: string;
  /** Ação irreversível: o cursor começa no NÃO. */
  defaultNo?: boolean;
  /**
   * A quem o cursor volta ao fechar, quando quem abriu some no mesmo commit (o ESVAZIAR fica `visibility: hidden` atrás
   * da caixa e perde o foco antes de ela ler `document.activeElement`). Sem ele, quem estava com o foco.
   */
  returnTo?(): HTMLElement | null;
  onAnswer(yes: boolean): void;
}) {
  const questionId = useId();
  const boxRef = useRef<HTMLDivElement>(null);
  const yesRef = useRef<HTMLButtonElement>(null);
  const noRef = useRef<HTMLButtonElement>(null);
  const answeredRef = useRef(false);
  const { accepts, onKeyDown: trapKeys } = useConsoleDialog(
    boxRef,
    () => (defaultNo ? noRef.current : yesRef.current),
    returnTo,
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
  // B cancela sempre (sem a espera dos 180ms): não há o que confirmar por engano (E10).
  const answer = (value: boolean, sound: 'select' | 'back' | null) => {
    if (answeredRef.current || (sound !== null && !accepts())) return;
    answeredRef.current = true;
    if (sound) sfx.play(sound);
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
      {/* empilhados ou lado a lado (tela baixa, loja): o cursor anda pela geometria desenhada (C14) */}
      <div className="cs-confirm-choices" data-cursor-cols="geometry">
        {/* o LCD mostra a pergunta inteira, não só "SIM" */}
        <button
          ref={yesRef}
          type="button"
          data-cursor=""
          data-cursor-adjust="xy"
          data-sfx=""
          data-lcd-title={yes}
          data-lcd={question}
          onClick={() => answer(true, 'select')}
        >
          <PlateText text={yes} />
        </button>
        <button
          ref={noRef}
          type="button"
          data-cursor=""
          data-cursor-adjust="xy"
          data-sfx=""
          data-lcd-title={no}
          data-lcd={question}
          onClick={() => answer(false, 'back')}
        >
          <PlateText text={no} />
        </button>
      </div>
      {/* Alvo do B: responde NÃO em silêncio (a casca já tocou o back); só o leitor de tela o vê. */}
      <button type="button" className="cs-sr" tabIndex={-1} data-console-back="" onClick={() => answer(false, null)}>
        Não
      </button>
    </div>
  );
}
