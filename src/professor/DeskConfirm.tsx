import { type KeyboardEvent, useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { type ActionLatch, createActionLatch } from '../console/actionLatch';
import { PlateText } from '../console/PlateText';

const TOGGLE: ReadonlySet<string> = new Set([
  'Tab',
  'ArrowLeft',
  'ArrowRight',
  'ArrowUp',
  'ArrowDown',
]);

/**
 * Teclas do diálogo: Esc responde NÃO (cancel); Tab, Shift+Tab e as setas passam de um botão ao outro (o foco fica
 * preso nos dois); outra tecla, nada (Enter e espaço são do próprio botão).
 */
export function deskConfirmFocus(
  event: { key: string; shiftKey: boolean },
  onNo: boolean,
): 'yes' | 'no' | 'cancel' | null {
  if (event.key === 'Escape') return 'cancel';
  if (!TOGGLE.has(event.key)) return null;
  return onNo ? 'yes' : 'no';
}

/**
 * O começo do motivo para o resumo antes dos botões: espaços juntados, até `max` letras, cortado na palavra (ou no
 * meio, se a palavra for enorme), com "…".
 */
export function reasonExcerpt(reason: string, max: number): string {
  const clean = reason.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const head = clean.slice(0, max);
  const space = head.lastIndexOf(' ');
  const cut = space > max / 2 ? head.slice(0, space) : head;
  return `${cut.replace(/[\s.,;:!?]+$/, '')}…`;
}

const EXCERPT = 140;

/**
 * Confirmação única do ADM (plano, "Confirmação"): mostra o resumo e o motivo digitado; o foco começa no NÃO, Esc é
 * NÃO, a mesa inteira fica `inert` enquanto está aberta e o foco volta a quem abriu. A resposta passa por uma trava
 * guardada em ref: dois cliques ou Enter + clique no SIM viram um pedido só.
 */
export function DeskConfirm({
  title,
  subject,
  lines,
  reason,
  yes,
  danger = false,
  onAnswer,
}: {
  /** O verbo em placa (maiúsculas, até 4 palavras). */
  title: string;
  /** Os nomes (Pokémon, jogador) numa linha em Atkinson, abaixo do título. */
  subject?: string | undefined;
  lines: readonly { term: string; value: string }[];
  reason: string;
  yes: string;
  danger?: boolean;
  onAnswer(yes: boolean): void;
}) {
  const titleId = useId();
  const linesId = `${titleId}-lines`;
  const excerpt = reasonExcerpt(reason, EXCERPT);
  const noRef = useRef<HTMLButtonElement>(null);
  const yesRef = useRef<HTMLButtonElement>(null);
  // a trava nasce uma vez só, no primeiro uso (nada de uma trava nova a cada renderização)
  const latchRef = useRef<ActionLatch | null>(null);

  useEffect(() => {
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const desk = document.querySelector<HTMLElement>('[data-desk]');
    desk?.setAttribute('inert', '');
    noRef.current?.focus();
    return () => {
      desk?.removeAttribute('inert');
      if (opener?.isConnected) opener.focus();
    };
  }, []);

  const answer = (value: boolean) => {
    latchRef.current ??= createActionLatch();
    if (!latchRef.current.enter()) return;
    onAnswer(value);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const action = deskConfirmFocus(event, document.activeElement === noRef.current);
    if (action === null) return;
    event.preventDefault();
    if (action === 'cancel') answer(false);
    else (action === 'yes' ? yesRef : noRef).current?.focus();
  };

  const dialog = (
    <div className="pd-confirm-layer">
      <div
        className="pd-confirm"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={linesId}
        data-danger={danger ? '' : undefined}
        onKeyDown={onKeyDown}
      >
        <h2 className="pd-confirm-title" id={titleId}>
          <span className="pd-confirm-plate">
            <PlateText text={title} />
          </span>
          {subject ? <span className="pd-confirm-subject">{subject}</span> : null}
        </h2>
        {/* o resumo, com o começo do motivo: quem confirma lê o motivo antes do SIM */}
        <dl className="pd-confirm-lines" id={linesId}>
          {lines.map((line) => (
            <div key={line.term} className="pd-confirm-line">
              <dt>{line.term}</dt>
              <dd>{line.value}</dd>
            </div>
          ))}
          {excerpt ? (
            <div className="pd-confirm-line pd-confirm-line-reason">
              <dt>Motivo</dt>
              <dd>{excerpt}</dd>
            </div>
          ) : null}
        </dl>
        <div className="pd-confirm-actions">
          <button
            ref={noRef}
            type="button"
            className="pd-btn"
            data-default=""
            onClick={() => answer(false)}
          >
            <PlateText text="NÃO" />
          </button>
          <button
            ref={yesRef}
            type="button"
            className={danger ? 'pd-btn pd-btn-danger' : 'pd-btn pd-btn-go'}
            onClick={() => answer(true)}
          >
            <PlateText text={yes} />
          </button>
        </div>
        {/* o motivo inteiro vem por último: com 2000 letras, o foco no NÃO ainda deixa o título e o resumo à vista.
            Quando o resumo já mostra o motivo inteiro (curto, sem quebras de linha), o bloco não repete o texto. */}
        {excerpt === reason.trim() ? null : (
          <div className="pd-confirm-reason">
            <span className="pd-confirm-reason-label">Motivo completo</span>
            <p>{reason}</p>
          </div>
        )}
      </div>
    </div>
  );

  // No navegador o diálogo vai para o <body>, fora da mesa que fica inerte; sem DOM (testes), sai no lugar.
  return typeof document === 'undefined' ? dialog : createPortal(dialog, document.body);
}
