import { type MouseEvent, useState } from 'react';
import { RotomDialog } from '../RotomDialog';

// Uma fala por botão: o cartão do botão de que o Rotom está falando fica vermelho (1/4 … 4/4).
const KEYS = [
  { key: '✚', label: 'escolher' },
  { key: 'A', label: 'abrir' },
  { key: 'B', label: 'voltar' },
  { key: 'START', label: 'menu' },
] as const;

const LINES = [
  'Bzzt! Sou o Rotom, seu guia. O ✚ leva o cursor até o que você quer. ♪',
  'A abre o que está sob o cursor e, comigo, passa para a próxima fala.',
  'B volta uma tela. No MENU, B fecha e você volta para onde estava.',
  'START abre o MENU de qualquer lugar. O botão preto troca a cor da Pokédex. Bzzt! ✦',
] as const;

/** AJUDA: quatro cartões com os botões e o Rotom ancorado embaixo, explicando um botão por fala. */
export function MenuHelp({ onSystems }: { onSystems: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  const [line, setLine] = useState(0);
  return (
    <section className="hub-menu-sub hub-menu-help" aria-label="Ajuda">
      <ul className="hub-help-keys" aria-label="Botões do console">
        {KEYS.map((item, index) => (
          <li key={item.key} className={index === line ? 'is-on' : undefined} aria-current={index === line ? 'step' : undefined}>
            <b>{item.key}</b>
            <span>{item.label}</span>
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
        <span aria-hidden="true">›</span>
      </a>
      <div className="hub-help-talk">
        <RotomDialog lines={LINES} onLine={setLine} cursorStart />
      </div>
    </section>
  );
}
