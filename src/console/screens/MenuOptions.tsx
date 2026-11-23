import { type KeyboardEvent, type MouseEvent, useRef, useState } from 'react';
import {
  type PokemonVisualPreference,
  readPokedexVisualPreference,
  rememberOwnedPokemonVisualPreference,
  rememberPokedexVisualPreference,
} from '../../features/pokemon-detail/pokemonVisualPreference';
import { useConsoleLetters, useConsoleSkin, useConsoleSound } from '../ConsoleContext';
import { cycleSkin, SKINS } from '../consolePrefs';
import { sfx } from '../sfx';
import { focusCursor } from '../useConsoleInput';

type Step = 1 | -1;

/**
 * Uma linha de opção: A troca para o próximo valor; ◀ ▶ (setas ou o direcional do console,
 * que chega aqui como ArrowLeft/ArrowRight por causa de `data-cursor-adjust`) andam nos dois sentidos.
 * No toque, ◀ e ▶ são alvos próprios de 44px (◀ = -1, ▶ = +1); o cursor vai junto para a linha.
 * Cada mudança toca o próprio som (`data-sfx`): o A não soma o select da casca.
 */
function OptionRow({
  label,
  hint,
  value,
  lcd,
  onStep,
}: {
  label: string;
  hint: string;
  value: string;
  lcd: string;
  onStep: (step: Step) => void;
}) {
  const mainRef = useRef<HTMLButtonElement>(null);
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    onStep(event.key === 'ArrowRight' ? 1 : -1);
  };
  const arrow = (step: Step) => (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    const main = mainRef.current;
    if (main) focusCursor(main.closest<HTMLElement>('[data-console-dialog]') ?? main, main, { scroll: false });
    onStep(step);
  };
  return (
    <li className="hub-menu-row">
      <button
        ref={mainRef}
        type="button"
        className="hub-menu-row-main"
        data-cursor=""
        data-cursor-adjust=""
        data-sfx=""
        data-lcd={lcd}
        aria-label={`${label}: ${value}. ${hint}`}
        onClick={() => onStep(1)}
        onKeyDown={onKeyDown}
      >
        <b>{label}</b>
        <small>{hint}</small>
      </button>
      <button
        type="button"
        className="hub-menu-row-arrow"
        tabIndex={-1}
        aria-label={`${label}: anterior`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={arrow(-1)}
      >
        ◀
      </button>
      {/* o leitor de tela ouve o valor novo a cada mudança */}
      <span className="hub-menu-row-value" aria-live="polite">
        {value}
      </span>
      <button
        type="button"
        className="hub-menu-row-arrow"
        tabIndex={-1}
        aria-label={`${label}: próximo`}
        onMouseDown={(event) => event.preventDefault()}
        onClick={arrow(1)}
      >
        ▶
      </button>
    </li>
  );
}

/** OPÇÕES do console: skin, sons e o padrão 2D/3D dos Pokémon. */
export function MenuOptions() {
  const { skin, setSkin } = useConsoleSkin();
  const sound = useConsoleSound();
  const letters = useConsoleLetters();
  const [visual, setVisual] = useState<PokemonVisualPreference>(() => readPokedexVisualPreference('2d'));
  const skinName = SKINS.find((s) => s.id === skin)?.name ?? '';

  const changeSkin = (step: Step) => {
    setSkin(cycleSkin(skin, step));
    sfx.play('skin');
  };
  const toggleSound = () => {
    const next = !sound.on;
    sound.setOn(next);
    if (next) sfx.play('select');
  };
  const toggleLetters = () => {
    letters.setOn(!letters.on);
    sfx.play('cursor');
  };
  const toggleVisual = () => {
    const next: PokemonVisualPreference = visual === '2d' ? '3d' : '2d';
    rememberPokedexVisualPreference(next);
    rememberOwnedPokemonVisualPreference(next);
    setVisual(next);
    sfx.play('cursor');
  };

  return (
    <section className="hub-menu-sub" aria-label="Opções">
      <ul className="hub-menu-list">
        <OptionRow
          label="SKIN"
          hint="A cor do corpo da Pokédex."
          value={skinName}
          lcd="A cor do console. ◀ ▶ troca."
          onStep={changeSkin}
        />
        <OptionRow
          label="SONS"
          hint="Bipes curtos dos botões."
          value={sound.on ? 'LIGADO' : 'DESLIGADO'}
          lcd="Bipes dos botões. A liga ou desliga."
          onStep={toggleSound}
        />
        <OptionRow
          label="ATALHOS DE UMA TECLA"
          hint="WASD, Z/J, X/K, C e Shift sozinho."
          value={letters.on ? 'LIGADO' : 'DESLIGADO'}
          lcd="Letras e Shift sozinho (SELECT). Setas, Enter, Esc e Espaço sempre funcionam; SELECT também na telinha verde."
          onStep={toggleLetters}
        />
        <OptionRow
          label="POKÉMON 2D/3D"
          hint={visual === '3d' ? 'Modelos 3D nas fichas.' : 'Sprites de pixel nas fichas.'}
          value={visual === '3d' ? '3D' : '2D'}
          lcd="Como os Pokémon aparecem nas fichas. A troca."
          onStep={toggleVisual}
        />
      </ul>
      <p className="hub-menu-desc">Cada ficha também tem o seu seletor 2D/3D. B volta ao MENU.</p>
    </section>
  );
}
