import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { DeskPanel } from '../DeskPanel';
import { battleTypeLabel, liveStateLabel } from '../deskLabels';

/*
 * Leituras de cada aba, só para ler (o que a ficha de hoje já mostrava: batalha e encontro), em texto
 * humano. As tarefas de cada aba (6–8) trocam estes painéis pelos definitivos.
 */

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
