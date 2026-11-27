import { type ReactNode, useState } from 'react';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { DeskTabPanel, DeskTabs } from '../DeskTabs';
import { PLAYER360_TABS, type Player360Tab, tabBadges } from './player360View';

/**
 * As abas da ficha. A aba aberta mora só aqui (`useState`, decisão 4: não vai ao endereço); os 6 painéis ficam
 * montados e os fechados só com `hidden`, então rascunhos e pedidos em andamento continuam vivos.
 */
export function PlayerTabs({
  player,
  panels,
}: {
  player: AdminPlayer360;
  panels: Record<Player360Tab, ReactNode>;
}) {
  const [active, setActive] = useState<Player360Tab>('perfil');
  const badges = tabBadges(player);
  const tabs = PLAYER360_TABS.map((tab) => {
    const badge = badges[tab.id];
    return badge ? { ...tab, badge } : tab;
  });
  return (
    <DeskTabs
      label="Ficha do jogador"
      tabs={tabs}
      active={active}
      onChange={(id) => {
        const next = PLAYER360_TABS.find((tab) => tab.id === id);
        if (next) setActive(next.id);
      }}
    >
      {PLAYER360_TABS.map((tab) => (
        <DeskTabPanel key={tab.id} id={tab.id}>
          {panels[tab.id]}
        </DeskTabPanel>
      ))}
    </DeskTabs>
  );
}
