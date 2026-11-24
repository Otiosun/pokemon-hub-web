/**
 * Seta de "desfazer" em pixel (8 × 8, 2px por pixel): a curva volta e a ponta aponta para a esquerda. Desenhada
 * em retângulos (sem fonte do sistema); a cor é a do botão.
 */
export function UndoIcon() {
  return (
    <svg
      className="box-undo-icon"
      viewBox="0 0 8 8"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
      shapeRendering="crispEdges"
    >
      <rect x="1" y="0" width="1" height="1" fill="currentColor" />
      <rect x="0" y="1" width="7" height="1" fill="currentColor" />
      <rect x="1" y="2" width="1" height="1" fill="currentColor" />
      <rect x="7" y="2" width="1" height="3" fill="currentColor" />
      <rect x="6" y="1" width="1" height="1" fill="currentColor" />
      <rect x="6" y="5" width="1" height="1" fill="currentColor" />
      <rect x="2" y="6" width="5" height="1" fill="currentColor" />
    </svg>
  );
}
