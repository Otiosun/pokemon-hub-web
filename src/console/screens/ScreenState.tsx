import type { ReactNode } from 'react';
import { PlateText } from '../PlateText';
import { plateClass, plateFont } from '../plateFont';
import { RotomDialog } from '../RotomDialog';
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
 * Rotom e, se houver, uma ação (botão do cursor). A placa é Press Start com os acentos desenhados (`PlateText`, G6);
 * ela não é título (o h1 é o da página, G20). Quem fala ao leitor de tela é a região única da página (G16): a fala
 * do Rotom aqui não tem região viva própria.
 */
export function ScreenState({
  plate,
  mark,
  art,
  lines,
  action,
}: {
  plate: string;
  mark: 'ball' | 'question';
  /** Um desenho próprio da tela no lugar da marca (a bola da Champion Store); sem ele, a marca de sempre. */
  art?: ReactNode;
  lines: readonly string[];
  /** `hint` = o verbo do A nas dicas da tela (`data-hint-a`). */
  action?: { label: string; lcd: string; hint?: string; onPress(): void };
}) {
  return (
    <section className="cs-screen-state" aria-label={plate}>
      <div className="cs-screen-state-main">
        {art ? (
          art
        ) : mark === 'ball' ? (
          <BallMark />
        ) : (
          <span className="cs-mark-question" aria-hidden="true">
            ?
          </span>
        )}
        <p className={plateClass(plate)}>
          <PlateText text={plate} />
        </p>
        {action ? (
          <button
            type="button"
            className={`cs-screen-state-action${plateFont(action.label) === 'game' ? ' is-game' : ''}`}
            data-cursor=""
            data-lcd={action.lcd}
            data-hint-a={action.hint}
            onClick={action.onPress}
          >
            <PlateText text={action.label} />
          </button>
        ) : null}
      </div>
      <div className="cs-screen-state-talk">
        <RotomDialog lines={lines} announce={false} />
      </div>
    </section>
  );
}
