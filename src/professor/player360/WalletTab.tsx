import type { ReactNode } from 'react';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { DeskPanel } from '../DeskPanel';
import { pointsLabel } from './player360View';

/** Aba Carteira: as carteiras (nome e valor), os pontos do treinador e, embaixo, os ajustes (vindos da página). */
export function WalletTab({ player, children }: { player: AdminPlayer360; children: ReactNode }) {
  return (
    <>
      <DeskPanel title="CARTEIRAS">
        {player.wallets.length > 0 ? (
          <ul className="pd-list">
            {player.wallets.map((wallet) => (
              <li className="pd-list-item pd-list-pair" key={wallet.currencyId}>
                <span className="pd-wrap">{wallet.displayName}</span>
                <strong className="pd-num">{pointsLabel(wallet.amount)}</strong>
              </li>
            ))}
          </ul>
        ) : (
          <p className="pd-empty">Nenhuma carteira registrada.</p>
        )}
        <p className="pd-list-item pd-list-pair pd-points">
          <span>Pontos do treinador</span>
          <strong className="pd-num">{pointsLabel(player.progression.insigniaPoints)}</strong>
        </p>
      </DeskPanel>
      {children}
    </>
  );
}
