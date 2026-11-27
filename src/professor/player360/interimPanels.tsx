import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { DeskPanel } from '../DeskPanel';
import {
  battleTypeLabel,
  dexNumber,
  liveStateLabel,
  placementLabel,
  slugLabel,
} from '../deskLabels';
import { pointsLabel, pokemonName } from './player360View';

/*
 * Leituras de cada aba, só para ler (o que a ficha de hoje já mostrava: carteiras, mochila, Pokémon, batalha e
 * encontro), em texto humano. As tarefas de cada aba (5–8) trocam estes painéis pelos definitivos.
 */

export function WalletPanel({ player }: { player: AdminPlayer360 }) {
  return (
    <DeskPanel title="CARTEIRAS">
      {player.wallets.length > 0 ? (
        <ul className="pd-list">
          {player.wallets.map((wallet) => (
            <li className="pd-list-item pd-list-pair" key={wallet.currencyId}>
              <span>{wallet.displayName}</span>
              <strong className="pd-num">{pointsLabel(wallet.amount)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pd-empty">Nenhuma carteira registrada.</p>
      )}
    </DeskPanel>
  );
}

export function InventoryPanel({ player }: { player: AdminPlayer360 }) {
  return (
    <DeskPanel title="MOCHILA">
      {player.inventory.length > 0 ? (
        <ul className="pd-list">
          {player.inventory.map((item) => (
            <li className="pd-list-item pd-list-pair" key={item.itemId}>
              <span>{slugLabel(item.slug)}</span>
              <strong className="pd-num">× {pointsLabel(item.quantity)}</strong>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pd-empty">Inventário vazio.</p>
      )}
    </DeskPanel>
  );
}

export function PokemonListPanel({ player }: { player: AdminPlayer360 }) {
  return (
    <DeskPanel title="POKéMON DO JOGADOR">
      {player.pokemon.length > 0 ? (
        <ul className="pd-list">
          {player.pokemon.map((pokemon) => (
            <li className="pd-list-item" key={pokemon.id}>
              <strong>{pokemonName(pokemon)}</strong>
              <span className="pd-list-note">
                {dexNumber(pokemon.nationalDex)} · Nível {pokemon.level}
                {pokemon.shiny ? ' · Brilhante' : ''}
                {pokemon.status === 'ARCHIVED' ? ' · Arquivado' : ''}
              </span>
              <span className="pd-list-note">{placementLabel(pokemon.placement)}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="pd-empty">Nenhum Pokémon nesta ficha.</p>
      )}
    </DeskPanel>
  );
}

export function LiveSummaryPanel({ player }: { player: AdminPlayer360 }) {
  const battle = player.activeBattle;
  const encounter = player.activeEncounter;
  return (
    <DeskPanel title="AGORA">
      {battle || encounter ? (
        <dl className="pd-facts">
          <div className="pd-fact">
            <dt>Situação</dt>
            <dd>{liveStateLabel(battle, encounter)}</dd>
          </div>
          {battle ? (
            <>
              <div className="pd-fact">
                <dt>Batalha</dt>
                <dd>{battleTypeLabel(battle.battleType)}</dd>
              </div>
              <div className="pd-fact">
                <dt>Turno</dt>
                <dd>{battle.turnNumber}</dd>
              </div>
            </>
          ) : null}
          {encounter ? (
            <div className="pd-fact">
              <dt>Encontro</dt>
              <dd>Em andamento</dd>
            </div>
          ) : null}
        </dl>
      ) : (
        <p className="pd-empty">Nenhuma batalha nem encontro em andamento.</p>
      )}
    </DeskPanel>
  );
}

/** Reparos sem batalha nem encontro: não há o que reparar (as peças de reparo não aparecem). */
export function RepairsEmpty({ player }: { player: AdminPlayer360 }) {
  if (player.activeBattle || player.activeEncounter) return null;
  return (
    <DeskPanel title="REPAROS">
      <p className="pd-empty">Nenhuma batalha nem encontro em andamento.</p>
    </DeskPanel>
  );
}
