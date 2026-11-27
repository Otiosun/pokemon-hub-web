import { type MouseEvent, useState } from 'react';
import { type ConsoleHintKey, useConsoleHint } from '../ConsoleContext';
import { RotomDialog } from '../RotomDialog';

// Uma fala por botão: o cartão do botão de que o Rotom está falando fica vermelho (1/6 … 6/6).
const KEYS: readonly { key: string; label: string; hint: ConsoleHintKey }[] = [
  { key: '✚', label: 'escolher', hint: 'dpad' },
  { key: 'A', label: 'abrir', hint: 'a' },
  { key: 'B', label: 'voltar', hint: 'b' },
  { key: 'START', label: 'menu', hint: 'start' },
  { key: 'SELECT', label: 'ajuda', hint: 'select' },
  { key: '●', label: 'cor', hint: 'skin' },
];

const LINES = [
  'Bzzt! Sou o Rotom, seu guia. O ✚ leva o cursor até o que você quer. ♪',
  'A abre o que está sob o cursor e, comigo, passa para a próxima fala.',
  'B volta uma tela. No MENU, B fecha e você volta para onde estava.',
  'START abre o MENU de qualquer lugar. Lá estão a BEYOND FM, as OPÇÕES e os SISTEMAS.',
  'SELECT é a telinha verde: abre esta ajuda e mostra ♪ quando a rádio toca.',
  'O botão preto troca a cor da Pokédex. Bzzt! ✦',
] as const;

/** AJUDA: seis cartões com os botões e o Rotom ancorado embaixo, explicando um botão por fala. */
export function MenuHelp({
  onSystems,
}: {
  onSystems: (event: MouseEvent<HTMLAnchorElement>) => void;
}) {
  const [line, setLine] = useState(0);
  // A tecla física de que o Rotom fala acende no corpo do console.
  useConsoleHint(KEYS[line]?.hint ?? null);
  return (
    <section className="hub-menu-sub hub-menu-help" aria-label="Ajuda">
      <ul className="hub-help-keys" aria-label="Botões do console">
        {KEYS.map((item, index) => (
          <li
            key={item.key}
            className={index === line ? 'is-on' : undefined}
            data-key={item.hint}
            aria-current={index === line ? 'step' : undefined}
          >
            {/* o desenho da tecla física (mini d-pad, pílulas A, B e START, a telinha verde e a cúpula preta) */}
            <i className={`hub-help-glyph is-${item.hint}`} aria-hidden="true" />
            <span className="hub-help-key-text">
              <b>{item.key}</b> <span>{item.label}</span>
            </span>
          </li>
        ))}
      </ul>
      <a
        className="hub-menu-tile hub-menu-help-link"
        href="/sistemas"
        data-hub-primary="systems"
        data-cursor=""
        data-lcd="Profissões, progressão e treinamentos."
        onClick={onSystems}
      >
        <span>SISTEMAS</span>
        <span className="hub-menu-help-arrow" aria-hidden="true">
          ▶
        </span>
      </a>
      <div className="hub-help-talk">
        <RotomDialog lines={LINES} onLine={setLine} cursorStart />
      </div>
    </section>
  );
}
