import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { DeskPanel } from '../DeskPanel';
import { activityEntries, effectEntries, profileLines } from './player360View';

/** Aba Perfil: perfil e cadastro, efeitos ativos e a atividade recente, tudo em texto humano. */
export function ProfileTab({ player }: { player: AdminPlayer360 }) {
  const effects = effectEntries(player);
  const activity = activityEntries(player);
  return (
    <>
      <DeskPanel title="PERFIL E CADASTRO">
        <dl className="pd-facts">
          {profileLines(player).map((line) => (
            <div className="pd-fact" key={line.term}>
              <dt>{line.term}</dt>
              <dd>{line.value}</dd>
            </div>
          ))}
        </dl>
      </DeskPanel>

      <DeskPanel title="EFEITOS ATIVOS">
        {effects.length > 0 ? (
          <ul className="pd-list">
            {effects.map((effect) => (
              <li className="pd-list-item" key={effect.key}>
                <strong>{effect.name}</strong>
                <span className="pd-list-note">{effect.on}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pd-empty">Nenhum efeito ativo.</p>
        )}
      </DeskPanel>

      <DeskPanel title="ATIVIDADE RECENTE">
        {activity.length > 0 ? (
          <ol className="pd-list">
            {activity.map((entry) => (
              <li className="pd-list-item pd-activity" key={entry.key}>
                <strong>{entry.what}</strong>
                <span className="pd-activity-why">{entry.why}</span>
                <span className="pd-list-note">{entry.when}</span>
              </li>
            ))}
          </ol>
        ) : (
          <p className="pd-empty">Nenhuma atividade recente registrada.</p>
        )}
      </DeskPanel>
    </>
  );
}
