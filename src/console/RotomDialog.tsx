import { useEffect, useId, useRef, useState } from 'react';
import { useConsoleTalking } from './ConsoleContext';
import { prefersReducedMotion } from './reducedMotion';
import { dialogPress, dialogStart, dialogTick, LETTER_MS, lineDone, splitShown } from './rotomLines';
import { sfx } from './sfx';
import { focusCursor } from './useConsoleInput';
import './screens/states.css';

/** Ninguém tem o cursor na tela: o foco está no corpo da página ou na própria tela do console. */
function screenIsIdle(screen: HTMLElement | null): boolean {
  const active = document.activeElement;
  return !active || active === document.body || active === screen;
}

/**
 * Caixa de diálogo do Rotom (DA §7.5), a mesma em todas as telas.
 * Letra a letra (~30/s); A (ou clique) completa a fala, A de novo passa para a próxima;
 * depois da última, chama `onDone` (sem `onDone`, volta à primeira quando há mais de uma fala).
 * `onLine` avisa a fala atual; `onSpoken`, quando a última fala terminou de ser escrita.
 * Movimento reduzido: a fala inteira de uma vez. Enquanto escreve, o LED amarelo da casca pisca.
 * Tem som próprio (`data-sfx`): o A não soma o select da casca.
 */
export function RotomDialog({
  lines,
  onDone,
  onLine,
  onSpoken,
  cursorStart = false,
  speaker = 'ROTOM',
  lcd,
  announce = true,
  srLines,
}: {
  lines: readonly string[];
  onDone?: () => void;
  onLine?: (line: number) => void;
  onSpoken?: () => void;
  /** O cursor do MENU começa aqui (e não no primeiro item da tela). */
  cursorStart?: boolean;
  speaker?: string;
  /** O que o LCD diz com o cursor na fala (o item ou benefício aberto); sem ele, o LCD explica o A. */
  lcd?: { title: string; text: string } | undefined;
  /** A fala vai à região viva própria. `false` quando a página já diz o mesmo na região única dela (G16). */
  announce?: boolean;
  /** O que o leitor de tela ouve no lugar de cada fala (a tela mostra a versão curta, o leitor a frase inteira; r4b). */
  srLines?: readonly string[];
}) {
  const textId = useId();
  const boxRef = useRef<HTMLButtonElement>(null);
  const linesRef = useRef(lines);
  linesRef.current = lines;
  const [state, setState] = useState(() => dialogStart(lines, prefersReducedMotion()));
  // A na fala única que já terminou: um som baixo e o ▼ pisca (o A nunca fica sem resposta, G12)
  const [nudge, setNudge] = useState(0);

  // Outras falas (mesma caixa, texto novo): recomeça do começo.
  const key = lines.join('\u0000');
  const [shownKey, setShownKey] = useState(key);
  if (shownKey !== key) {
    setShownKey(key);
    setState(dialogStart(lines, prefersReducedMotion()));
    setNudge(0);
  }

  const text = lines[state.line] ?? '';
  const [written, rest] = splitShown(text, state.shown);
  const done = lineDone(state, lines);
  useConsoleTalking(!done);

  const lineRef = useRef(onLine);
  lineRef.current = onLine;
  const spokenRef = useRef(onSpoken);
  spokenRef.current = onSpoken;
  useEffect(() => {
    lineRef.current?.(state.line);
  }, [state.line]);
  const lastSpoken = done && state.line === lines.length - 1;
  useEffect(() => {
    if (lastSpoken) spokenRef.current?.();
  }, [lastSpoken]);

  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(
      () => setState((current) => dialogTick(current, linesRef.current)),
      LETTER_MS,
    );
    return () => window.clearInterval(timer);
  }, [done]);

  // Tela sem cursor: o cursor começa na fala, para o A completar direto.
  useEffect(() => {
    const box = boxRef.current;
    if (!box) return;
    const screen = box.closest<HTMLElement>('#console-screen');
    if (screen && screenIsIdle(screen) && !box.closest('[inert]')) focusCursor(screen, box);
  }, []);

  const advance = () => {
    const reduced = prefersReducedMotion();
    const result = dialogPress(state, lines, reduced);
    if (result.kind !== 'end') {
      sfx.play('page');
      setState(result.state);
      return;
    }
    if (onDone) {
      onDone();
      return;
    }
    if (lines.length > 1) {
      sfx.play('page');
      setState(dialogStart(lines, reduced));
      return;
    }
    sfx.play('cursor');
    setNudge((n) => n + 1);
  };

  const many = lines.length > 1;
  const next = onDone || many;

  return (
    <>
    {/* Cada fala nova é anunciada inteira uma vez (o botão escrevendo letra a letra não é lido), e a mesma
        fala descreve o botão (G17). Um só texto: com `announce` é a região viva; sem, fica `hidden` (a página
        já diz o mesmo) e só serve de descrição — nunca lido em dobro no modo de leitura (K1). */}
    <span className="cs-sr" id={textId} aria-live={announce ? 'polite' : undefined} hidden={!announce}>
      {srLines?.[state.line] ?? text}
    </span>
    <button
      ref={boxRef}
      type="button"
      className={done ? 'cs-rotom is-done' : 'cs-rotom'}
      data-cursor=""
      data-sfx=""
      data-cursor-start={cursorStart ? '' : undefined}
      data-lcd-title={lcd?.title}
      data-lcd={lcd ? lcd.text : next ? 'A completa a fala e passa para a próxima.' : 'A completa a fala.'}
      // nome fixo do botão; a fala é a descrição (aria-describedby), nunca repetida no nome
      aria-label={
        many
          ? `${speaker} diz, fala ${state.line + 1} de ${lines.length}. A continua`
          : next
            ? `${speaker} diz. A continua`
            : `${speaker} diz:`
      }
      aria-describedby={textId}
      onClick={advance}
    >
      <b className="cs-rotom-who" aria-hidden="true">
        {speaker}
      </b>
      <span className="cs-rotom-text" aria-hidden="true">
        {written}
        {/* O resto da frase guarda o lugar: a caixa não pula de altura enquanto escreve. */}
        <span className="cs-rotom-rest">{rest}</span>
      </span>
      {many ? (
        <small className="cs-rotom-count" aria-hidden="true">
          {state.line + 1}/{lines.length}
        </small>
      ) : null}
      {next ? (
        <i className="cs-rotom-next" aria-hidden="true">
          ▼
        </i>
      ) : nudge > 0 ? (
        <i key={nudge} className="cs-rotom-next is-nudge" aria-hidden="true">
          ▼
        </i>
      ) : null}
    </button>
    </>
  );
}
