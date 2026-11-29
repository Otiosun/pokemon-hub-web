import { useState } from 'react';
import {
  type PokemonVisualPreference,
  readPokedexVisualPreference,
  rememberOwnedPokemonVisualPreference,
  rememberPokedexVisualPreference,
} from '../../features/pokemon-detail/pokemonVisualPreference';
import { useConsoleLetters, useConsoleSkin, useConsoleSound } from '../ConsoleContext';
import { cycleSkin, SKINS } from '../consolePrefs';
import { PlateText } from '../PlateText';
import { sfx } from '../sfx';
import { OptionRow } from './OptionRow';

type Step = 1 | -1;

/** OPÇÕES do console: skin, sons e o padrão 2D/3D dos Pokémon. */
export function MenuOptions() {
  const { skin, setSkin } = useConsoleSkin();
  const sound = useConsoleSound();
  const letters = useConsoleLetters();
  const [visual, setVisual] = useState<PokemonVisualPreference>(() =>
    readPokedexVisualPreference('2d'),
  );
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
      {/* a lista das Opções rola sozinha (o papel do MENU fica parado): o ▼ da casca olha esta rolagem */}
      <ul className="hub-menu-list" id="hub-menu-options-list">
        <OptionRow
          label="SKIN"
          hint="A cor do corpo da Pokédex."
          // os acentos em pixel (PlateText): "KANTO (CLÁSSICA)", "MARÉ", "PÉROLA"
          value={<PlateText text={skinName.toLocaleUpperCase('pt-BR')} />}
          valueLabel={`SKIN: ${skinName}`}
          lcd="A cor do console. ◀ ▶ troca."
          onStep={changeSkin}
        />
        <OptionRow
          label="SONS"
          hint="Bipes curtos dos botões."
          value={sound.on ? 'LIGADO' : 'DESLIGADO'}
          valueLabel={`SONS: ${sound.on ? 'LIGADO' : 'DESLIGADO'}`}
          lcd="Bipes dos botões. A liga ou desliga."
          onStep={toggleSound}
        />
        <OptionRow
          label="ATALHOS DE UMA TECLA"
          hint="WASD, Z/J, X/K, C e Shift sozinho."
          value={letters.on ? 'LIGADO' : 'DESLIGADO'}
          valueLabel={`ATALHOS DE UMA TECLA: ${letters.on ? 'LIGADO' : 'DESLIGADO'}`}
          lcd="Letras e Shift sozinho (SELECT). Setas, Enter, Esc e Espaço sempre funcionam; SELECT também na telinha verde."
          onStep={toggleLetters}
        />
        <OptionRow
          label="POKÉMON 2D/3D"
          hint={visual === '3d' ? 'Modelos 3D nas fichas.' : 'Sprites de pixel nas fichas.'}
          value={visual === '3d' ? '3D' : '2D'}
          valueLabel={`POKÉMON 2D/3D: ${visual === '3d' ? '3D' : '2D'}`}
          lcd="Como os Pokémon aparecem nas fichas. A troca."
          onStep={toggleVisual}
        />
      </ul>
      <p className="hub-menu-desc">
        {/* "B volta" nunca se separa (o B não fica sozinho no fim da linha) */}
        Cada ficha também tem o seu seletor 2D/3D. A música fica na BEYOND FM. B&nbsp;volta ao MENU.
      </p>
    </section>
  );
}
