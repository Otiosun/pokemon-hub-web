import { type KeyboardEvent, type ReactNode, useState } from 'react';
import {
  type PokemonVisualPreference,
  readPokedexVisualPreference,
  rememberOwnedPokemonVisualPreference,
  rememberPokedexVisualPreference,
} from '../../features/pokemon-detail/pokemonVisualPreference';
import { useConsoleSkin, useConsoleSound } from '../ConsoleContext';
import { cycleSkin, SKINS } from '../consolePrefs';
import { sfx } from '../sfx';

type Step = 1 | -1;

/**
 * Uma linha de opção: A troca para o próximo valor; ◀ ▶ (setas ou o direcional do console,
 * que chega aqui como ArrowLeft/ArrowRight por causa de `data-cursor-adjust`) andam nos dois sentidos.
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
  value: ReactNode;
  lcd: string;
  onStep: (step: Step) => void;
}) {
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    event.stopPropagation();
    onStep(event.key === 'ArrowRight' ? 1 : -1);
  };
  return (
    <li>
      <button
        type="button"
        className="hub-menu-row"
        data-cursor=""
        data-cursor-adjust=""
        data-lcd={lcd}
        onClick={() => onStep(1)}
        onKeyDown={onKeyDown}
      >
        <span className="hub-menu-row-main">
          <b>{label}</b>
          <small>{hint}</small>
        </span>
        <span className="hub-menu-row-value">
          <i aria-hidden="true">◀</i>
          {value}
          <i aria-hidden="true">▶</i>
        </span>
      </button>
    </li>
  );
}

/** OPÇÕES do console: skin, sons e o padrão 2D/3D dos Pokémon. */
export function MenuOptions() {
  const { skin, setSkin } = useConsoleSkin();
  const sound = useConsoleSound();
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
          value={<span>{skinName}</span>}
          lcd="A cor do console. ◀ ▶ troca."
          onStep={changeSkin}
        />
        <OptionRow
          label="SONS"
          hint="Bipes curtos dos botões."
          value={<span>{sound.on ? 'LIGADO' : 'DESLIGADO'}</span>}
          lcd="Bipes dos botões. A liga ou desliga."
          onStep={toggleSound}
        />
        <OptionRow
          label="POKÉMON 2D/3D"
          hint={visual === '3d' ? 'Modelos 3D nas fichas.' : 'Sprites de pixel nas fichas.'}
          value={<span>{visual === '3d' ? '3D' : '2D'}</span>}
          lcd="Como os Pokémon aparecem nas fichas. A troca."
          onStep={toggleVisual}
        />
      </ul>
      <p className="hub-menu-desc">Cada ficha também tem o seu seletor 2D/3D. B volta ao MENU.</p>
    </section>
  );
}
