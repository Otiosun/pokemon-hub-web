import { useRef } from 'react';
import { useConsoleChrome } from '../ConsoleContext';
import { RotomDialog } from '../RotomDialog';
import { focusCursor } from '../useConsoleInput';
import './states.css';

const LINES = ['Bzzt! Este endereço não faz parte da versão atual do Hub.'] as const;

const HINTS = (
  <>
    <b>A</b> falar <b>B</b> voltar à Jornada
  </>
);

/** 404 (DA §5 "Estados"): o Rotom avisa e o cursor leva de volta à Jornada (B também). */
export function NotFoundScreen() {
  const backRef = useRef<HTMLAnchorElement>(null);
  useConsoleChrome({
    title: 'ENDEREÇO INDISPONÍVEL',
    green: '???',
    hints: HINTS,
    lcd: { title: 'ENDEREÇO INDISPONÍVEL', text: 'Volte à Jornada pelo link ou com o B.' },
  });

  // Depois da fala, o A leva o cursor ao link de volta.
  const toLink = () => {
    const link = backRef.current;
    if (!link) return;
    focusCursor(link.closest<HTMLElement>('#console-screen') ?? link, link);
  };

  return (
    <section className="cs-state cs-404" data-hub-fallback="journey" aria-labelledby="cs-404-title">
      <div className="cs-404-main">
        <h1 className="cs-404-plate" id="cs-404-title">
          <span aria-hidden="true">404</span>
          <small>ENDEREÇO INDISPONÍVEL</small>
        </h1>
        <a
          ref={backRef}
          className="cs-404-back"
          href="/jornada"
          data-cursor=""
          data-console-back=""
          data-lcd="Volta para a sua Jornada."
        >
          VOLTAR À JORNADA
        </a>
      </div>
      <div className="cs-404-talk">
        <RotomDialog lines={LINES} onDone={toLink} />
      </div>
    </section>
  );
}
