import { RotomDialog } from '../RotomDialog';
import { plateClass, plateFont } from '../plateFont';
import './stage4-shared.css';

/** Poké Bola em pixel (8 × 8, 2px por pixel): metade de cima vermelha, de baixo branca, botão no meio. */
function BallMark() {
  return (
    <svg
      className="cs-mark-ball"
      viewBox="0 0 8 8"
      width="32"
      height="32"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <path className="ball-line" d="M2 0h4v1h1v1h1v4H7v1H6v1H2V7H1V6H0V2h1V1h1z" />
      <path className="ball-top" d="M2 1h4v1h1v2H1V2h1z" />
      <path className="ball-bottom" d="M1 5h6v1H6v1H2V6H1z" />
      <path className="ball-line" d="M0 3h8v2H0z" />
      <path className="ball-button" d="M3 3h2v2H3z" />
    </svg>
  );
}

/**
 * Estado de tela do console (carregando, sem sessão, indisponível, vazio): bola ou ? em pixel, a placa, a fala do
 * Rotom e, se houver, uma ação (botão do cursor). A placa com acento sai em DotGothic (`plateClass`).
 */
export function ScreenState({
  plate,
  mark,
  lines,
  action,
}: {
  plate: string;
  mark: 'ball' | 'question';
  lines: readonly string[];
  action?: { label: string; lcd: string; onPress(): void };
}) {
  return (
    <section className="cs-screen-state" aria-label={plate}>
      <div className="cs-screen-state-main">
        {mark === 'ball' ? (
          <BallMark />
        ) : (
          <span className="cs-mark-question" aria-hidden="true">
            ?
          </span>
        )}
        <h1 className={plateClass(plate)}>{plate}</h1>
        {action ? (
          <button
            type="button"
            className={`cs-screen-state-action${plateFont(action.label) === 'game' ? ' is-game' : ''}`}
            data-cursor=""
            data-lcd={action.lcd}
            onClick={action.onPress}
          >
            {action.label}
          </button>
        ) : null}
      </div>
      <div className="cs-screen-state-talk">
        <RotomDialog lines={lines} />
      </div>
    </section>
  );
}
