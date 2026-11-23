import { useConsoleChrome } from '../ConsoleContext';
import './states.css';

export type LoadingModule = 'journey' | 'pokedex' | 'box';

const HINTS = (
  <>
    <b>B</b> voltar <b>START</b> menu
  </>
);

/**
 * Carregando (DA §5 "Estados"): a barra diz o que está abrindo e a Poké Bola gira em 8 degraus.
 * Movimento reduzido: a bola fica parada com "…".
 * Aparece só depois de um instante, para não piscar quando a tela já estava quase pronta.
 */
export function RouteLoading({ label, module }: { label: string; module: LoadingModule }) {
  useConsoleChrome({
    title: label,
    hints: HINTS,
    lcd: { title: label, text: 'Só um instante…' },
  });

  return (
    <section className="cs-state cs-loading" data-hub-fallback={module} aria-busy="true" aria-label={label}>
      <span className="cs-loading-ball" aria-hidden="true">
        <i />
      </span>
      <p className="cs-loading-dots" aria-hidden="true">
        …
      </p>
      {/* Fora do console (ADM) não há barra: o rótulo aparece aqui. */}
      <p className="cs-loading-label" aria-hidden="true">
        {label}
      </p>
    </section>
  );
}
