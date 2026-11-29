import type { ReactNode } from 'react';
import { PlateText } from '../../console/PlateText';
import { OwnedSprite } from '../../console/screens/collection/OwnedSprite';
import type {
  AdminPlayer360,
  AdminPlayerPokemon,
} from '../../player-api/playerPortalAdminPlayersClient';
import { DeskPanel } from '../DeskPanel';
import { dexNumber, placementLabel } from '../deskLabels';
import { monName, monSprite } from './pokemonConfirm';

/** Ordem dos cartões: Time (por espaço), Box (por Box e espaço), fora dos dois, e os arquivados por último. */
function rank(pokemon: AdminPlayerPokemon): number[] {
  if (pokemon.status !== 'ACTIVE') return [3, 0, 0];
  const placement = pokemon.placement;
  if (!placement) return [2, 0, 0];
  if (placement.kind === 'TEAM') return [0, 0, placement.slotNo];
  return [1, placement.boxNo ?? 0, placement.slotNo];
}

function byPlace(a: AdminPlayerPokemon, b: AdminPlayerPokemon): number {
  const ra = rank(a);
  const rb = rank(b);
  for (let index = 0; index < ra.length; index += 1) {
    const diff = (ra[index] ?? 0) - (rb[index] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

/**
 * A aba Pokémon da ficha: a grade de cartões (sprite pela camada visual da Box, nome, Nº, nível, lugar e o selo
 * SHINY; arquivados apagados) e, embaixo, os painéis de ação que a página passa como filhos.
 */
export function PokemonTab({ player, children }: { player: AdminPlayer360; children: ReactNode }) {
  const cards = [...player.pokemon].sort(byPlace);
  return (
    <>
      <DeskPanel title="POKéMON DO JOGADOR">
        {cards.length > 0 ? (
          <ul className="pd-mons">
            {cards.map((pokemon) => {
              const archived = pokemon.status !== 'ACTIVE';
              return (
                <li key={pokemon.id} className="pd-mon" data-archived={archived ? '' : undefined}>
                  <span className="pd-mon-art">
                    <OwnedSprite pokemon={monSprite(pokemon)} max={2} size={96} />
                  </span>
                  <strong className="pd-mon-name">{monName(pokemon)}</strong>
                  <span className="pd-mon-note">
                    {dexNumber(pokemon.nationalDex)} · Nv. {pokemon.level}
                  </span>
                  <span className="pd-mon-note">
                    {archived ? 'Arquivado' : placementLabel(pokemon.placement)}
                  </span>
                  {pokemon.shiny ? (
                    <span className="pd-seal pd-mon-shiny">
                      <PlateText text="SHINY" />
                    </span>
                  ) : null}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="pd-empty">Nenhum Pokémon nesta ficha.</p>
        )}
      </DeskPanel>
      {children}
    </>
  );
}
