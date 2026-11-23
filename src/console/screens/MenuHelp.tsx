import { type MouseEvent, useEffect, useState } from 'react';
import { sfx } from '../sfx';

// Caixa do Rotom simples e local; a Task 8 troca pelo RotomDialog compartilhado.
const LINES = [
  'Bzzt! Eu sou o Rotom, o guia do seu Hub. Deixa eu te mostrar os botões! ♪',
  'Use o ✚ para escolher, A para abrir e B para voltar uma tela.',
  'START abre o MENU de qualquer lugar. SELECT me chama aqui na ajuda!',
  'O botão preto redondo troca a cor da Pokédex. Quer saber das profissões? Abra SISTEMAS. Bzzt! ✦',
] as const;

const LETTER_MS = 33; // ~30 letras por segundo (DA §7.5)

function prefersReducedMotion(): boolean {
  return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** AJUDA: o Rotom explica os controles em 4 falas, letra a letra; A completa a frase e passa para a próxima. */
export function MenuHelp({ onSystems }: { onSystems: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  const [line, setLine] = useState(0);
  const [shown, setShown] = useState(() => (prefersReducedMotion() ? (LINES[0]?.length ?? 0) : 0));
  const text = LINES[line] ?? '';
  const done = shown >= text.length;

  useEffect(() => {
    if (done) return;
    const timer = window.setInterval(() => setShown((n) => n + 1), LETTER_MS);
    return () => window.clearInterval(timer);
  }, [done]);

  const advance = () => {
    if (!done) {
      setShown(text.length);
      return;
    }
    sfx.play('page');
    const next = (line + 1) % LINES.length;
    setLine(next);
    setShown(prefersReducedMotion() ? (LINES[next]?.length ?? 0) : 0);
  };

  return (
    <section className="hub-menu-sub" aria-label="Ajuda">
      <button
        type="button"
        className={`hub-menu-rotom${done ? ' is-done' : ''}`}
        data-cursor=""
        data-lcd="A completa a fala e passa para a próxima."
        aria-label={`Rotom, fala ${line + 1} de ${LINES.length}: ${text}`}
        onClick={advance}
      >
        <b className="hub-menu-rotom-who" aria-hidden="true">
          ROTOM
        </b>
        <span className="hub-menu-rotom-text" aria-hidden="true">
          {text.slice(0, shown)}
        </span>
        <small className="hub-menu-rotom-count" aria-hidden="true">
          {line + 1}/{LINES.length}
        </small>
        <i className="hub-menu-rotom-next" aria-hidden="true">
          ▼
        </i>
      </button>
      <a
        className="hub-menu-tile hub-menu-help-link"
        href="/sistemas"
        data-hub-primary="systems"
        data-cursor=""
        data-lcd="Profissões, progressão e treinamentos."
        onClick={onSystems}
      >
        <span>SISTEMAS</span>
        <span aria-hidden="true">›</span>
      </a>
    </section>
  );
}
