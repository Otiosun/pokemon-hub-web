import { PlateText } from '../../console/PlateText';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { playerStatusLabel } from '../deskLabels';
import { heroStats, statusTone } from './player360View';

/** `‹ JOGADORES`: a volta para a lista, no topo da ficha. */
export function PlayerBackLink() {
  return (
    <a className="pd-backlink" href="/admin/players">
      <span aria-hidden="true">‹</span>
      <span>
        <PlateText text="JOGADORES" />
      </span>
    </a>
  );
}

/** Caixa de frase dos estados da ficha e da lista (carregando, não achado, erro, vazio). */
export function SheetPhrase({
  text,
  tone = 'normal',
}: {
  text: string;
  tone?: 'normal' | 'error';
}) {
  return (
    <p className="pd-phrase" data-tone={tone}>
      {text}
    </p>
  );
}

/** O topo da ficha: o nome (h1), a situação e os 4 quadros. */
export function PlayerHero({ player }: { player: AdminPlayer360 }) {
  const name = player.profile.trainerName?.trim() ?? '';
  return (
    <header className="pd-hero">
      <div className="pd-hero-id">
        {/* o nome é de gente (minúsculas, acentos): Atkinson em negrito, nunca placa */}
        <h1 className="pd-hero-name">{name}</h1>
        <p className="pd-hero-status" data-tone={statusTone(player.player.status)}>
          <span className="pd-hero-status-label">Situação</span>{' '}
          <strong>{playerStatusLabel(player.player.status)}</strong>
        </p>
      </div>
      <dl className="pd-hero-stats">
        {heroStats(player).map((stat) => (
          <div className="pd-stat" key={stat.term}>
            <dt>{stat.term}</dt>
            <dd>
              <strong className="pd-stat-value">{stat.value}</strong>
              <span className="pd-stat-note">{stat.note}</span>
            </dd>
          </div>
        ))}
      </dl>
    </header>
  );
}
