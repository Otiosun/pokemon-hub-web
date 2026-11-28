import { useRef, useState } from 'react';
import { useConsoleChrome } from '../ConsoleContext';
import { consoleHints } from '../consoleHints';
import { PlateText } from '../PlateText';
import { RotomDialog } from '../RotomDialog';
import { focusCursor } from '../useConsoleInput';
import './states.css';

const LINES = ['Bzzt! Este endereço não faz parte da versão atual do Hub.'] as const;

// Título curto: cabe na barra e no LCD sem reticências.
const TITLE = 'ERRO 404';
const HINTS_TALKING = consoleHints(['A', 'completar'], ['B', 'voltar à Jornada']);
const HINTS_DONE = consoleHints(['A', 'voltar à Jornada']);

/** 404 (DA §5 "Estados"): o Rotom avisa e o cursor leva de volta à Jornada (B também). */
export function NotFoundScreen() {
  const backRef = useRef<HTMLAnchorElement>(null);
  const [spoken, setSpoken] = useState(false);
  useConsoleChrome({
    title: TITLE,
    green: '???',
    hints: spoken ? HINTS_DONE : HINTS_TALKING,
    lcd: { title: TITLE, text: 'Endereço indisponível. Volte à Jornada pelo link ou com o B.' },
  });

  const screenOf = (el: HTMLElement) => el.closest<HTMLElement>('#console-screen') ?? el;

  // Fala terminada: o cursor vai para o link de volta (se ainda estava na fala), e o A volta à Jornada.
  const onSpoken = () => {
    setSpoken(true);
    const link = backRef.current;
    if (!link) return;
    const active = document.activeElement;
    if (active && active !== document.body && !active.classList.contains('cs-rotom') && active.id !== 'console-screen') return;
    focusCursor(screenOf(link), link);
  };

  // A na fala já terminada: volta à Jornada.
  const onDone = () => backRef.current?.click();

  return (
    <section className="cs-state cs-404" data-hub-fallback="journey" aria-labelledby="cs-404-title">
      <div className="cs-404-main">
        <h1 className="cs-404-plate" id="cs-404-title">
          <span aria-hidden="true">404</span>
          <small>
            <PlateText text="ENDEREÇO INDISPONÍVEL" />
          </small>
        </h1>
        <a
          ref={backRef}
          className="cs-404-back"
          href="/jornada"
          data-cursor=""
          data-console-back=""
          data-lcd="Volta para a sua Jornada."
        >
          <PlateText text="VOLTAR À JORNADA" />
        </a>
      </div>
      <div className="cs-404-talk">
        <RotomDialog lines={LINES} onDone={onDone} onSpoken={onSpoken} />
      </div>
    </section>
  );
}
