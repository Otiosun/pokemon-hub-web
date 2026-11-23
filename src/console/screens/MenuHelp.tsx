import type { MouseEvent } from 'react';
import { RotomDialog } from '../RotomDialog';

const LINES = [
  'Bzzt! Eu sou o Rotom, o guia do seu Hub. Deixa eu te mostrar os botões! ♪',
  'Use o ✚ para escolher, A para abrir e B para voltar uma tela.',
  'START abre o MENU de qualquer lugar. SELECT me chama aqui na ajuda!',
  'O botão preto redondo troca a cor da Pokédex. Quer saber das profissões? Abra SISTEMAS. Bzzt! ✦',
] as const;

/** AJUDA: o Rotom explica os controles em 4 falas; A completa a frase e passa para a próxima. */
export function MenuHelp({ onSystems }: { onSystems: (event: MouseEvent<HTMLAnchorElement>) => void }) {
  return (
    <section className="hub-menu-sub" aria-label="Ajuda">
      <RotomDialog lines={LINES} />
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
