import type { ReactNode } from 'react';
import { bagItemIcon } from '../../console/screens/bag/bagView';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { DeskPanel } from '../DeskPanel';
import { slugLabel } from '../deskLabels';
import { pointsLabel } from './player360View';

/** Aba Inventário: os itens (nome legível, quantidade e o ícone da Mochila quando houver) e, embaixo, o ajuste. */
export function InventoryTab({
  player,
  children,
}: {
  player: AdminPlayer360;
  children: ReactNode;
}) {
  return (
    <>
      <DeskPanel title="MOCHILA">
        {player.inventory.length > 0 ? (
          <ul className="pd-list">
            {player.inventory.map((item, _index, items) => {
              const icon = bagItemIcon(item.slug);
              return (
                <li className="pd-list-item pd-list-pair pd-item" key={item.itemId}>
                  <span className="pd-item-name">
                    {icon ? (
                      <img
                        className="pd-item-icon"
                        src={icon.src}
                        alt=""
                        width={icon.px}
                        height={icon.px}
                        loading="lazy"
                      />
                    ) : items.some((other) => bagItemIcon(other.slug)) ? (
                      // o vão do ícone só quando outro item da lista tem ícone (os nomes ficam alinhados)
                      <span className="pd-item-icon" aria-hidden="true" />
                    ) : null}
                    <span className="pd-wrap">{slugLabel(item.slug)}</span>
                  </span>
                  <strong className="pd-num">×{pointsLabel(item.quantity)}</strong>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="pd-empty">Inventário vazio.</p>
        )}
      </DeskPanel>
      {children}
    </>
  );
}
