import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { PlateText } from '../../console/PlateText';
import {
  type AdminPlayer360,
  getAdminPlayer,
} from '../../player-api/playerPortalAdminPlayersClient';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { ProfessorDesk } from '../../professor/ProfessorDesk';
import { InventoryTab } from '../../professor/player360/InventoryTab';
import { LiveSummaryPanel, RepairsEmpty } from '../../professor/player360/interimPanels';
import { PlayerBackLink, PlayerHero, SheetPhrase } from '../../professor/player360/PlayerHero';
import { PlayerTabs } from '../../professor/player360/PlayerTabs';
import { PokemonTab } from '../../professor/player360/PokemonTab';
import { ProfileTab } from '../../professor/player360/ProfileTab';
import { WalletTab } from '../../professor/player360/WalletTab';
import { AdminBattleCorrection } from './AdminBattleCorrection';
import { AdminPlayerAdjustments } from './AdminPlayerAdjustments';
import { AdminPokemonGrantAndEffects } from './AdminPokemonGrantAndEffects';
import { AdminPokemonOperations } from './AdminPokemonOperations';
import { AdminRepairOperations } from './AdminRepairOperations';
import '../../professor/admin.css';

type LoadState = 'loading' | 'ready' | 'not-found' | 'error';

const PHRASES: Record<Exclude<LoadState, 'ready'>, string> = {
  loading: 'Carregando ficha…',
  'not-found': 'Jogador não encontrado.',
  error: 'Não foi possível abrir a ficha.',
};

const NO_NAME =
  'Nome aprovado não encontrado. Este registro não deveria aparecer na lista normal de jogadores.';

/** Os estados da ficha sem jogador: título, a frase de hoje numa caixa e o anúncio na região única. */
function SheetState({
  text,
  title,
  tone,
  announce: speak = false,
}: {
  text: string;
  title: string;
  tone: 'normal' | 'error';
  announce?: boolean;
}) {
  const announce = useDeskAnnounce();
  // só não achado, erro e sem nome vão à região (uma vez cada); "carregando" não é anunciado
  useEffect(() => {
    if (speak) announce(text);
  }, [announce, speak, text]);
  return (
    <>
      <h1 className="pd-title">
        <PlateText text={title} />
      </h1>
      <SheetPhrase text={text} tone={tone} />
    </>
  );
}

export function AdminPlayerDetailPage({ playerId }: { playerId: string }) {
  const { state: admin, trainerName } = useDeskAccess();
  const [player, setPlayer] = useState<AdminPlayer360 | null>(null);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const canReadPlayers =
    admin.status === 'admin' && admin.admin.capabilities.includes('player.read');

  const loadPlayer = useCallback(
    async (signal?: AbortSignal) => {
      setLoadState('loading');
      try {
        const result = await getAdminPlayer(playerId);
        if (signal?.aborted) return;
        if (result.status === 'not-found') {
          setPlayer(null);
          setLoadState('not-found');
          return;
        }
        if (result.status !== 'ok') {
          setPlayer(null);
          setLoadState('error');
          return;
        }
        setPlayer(result.player);
        setLoadState('ready');
      } catch {
        if (signal?.aborted) return;
        setPlayer(null);
        setLoadState('error');
      }
    },
    [playerId],
  );

  useEffect(() => {
    if (!canReadPlayers) return;
    const controller = new AbortController();
    void loadPlayer(controller.signal);
    return () => {
      controller.abort();
    };
  }, [canReadPlayers, loadPlayer]);

  // Recarregar depois de uma ação (`onApplied`) mantém a ficha montada: a aba aberta e os rascunhos ficam.
  const shown = player !== null && player.player.id === playerId ? player : null;

  let content: ReactNode;
  if (shown === null) {
    const state = loadState === 'ready' ? 'loading' : loadState;
    content = (
      <SheetState
        title="FICHA DO JOGADOR"
        text={PHRASES[state]}
        tone={state === 'loading' ? 'normal' : 'error'}
        announce={state !== 'loading'}
      />
    );
  } else if (!shown.profile.trainerName) {
    content = <SheetState title="FICHA INCONSISTENTE" text={NO_NAME} tone="error" announce />;
  } else {
    content = (
      <>
        <PlayerHero player={shown} />
        <PlayerTabs
          player={shown}
          panels={{
            perfil: <ProfileTab player={shown} />,
            carteira: (
              <WalletTab player={shown}>
                <AdminPlayerAdjustments
                  playerId={shown.player.id}
                  playerName={shown.profile.trainerName}
                  capabilities={admin.status === 'admin' ? admin.admin.capabilities : []}
                  kinds={['PROGRESSION', 'WALLET']}
                  inventory={shown.inventory}
                  wallets={shown.wallets}
                  onApplied={() => {
                    void loadPlayer();
                  }}
                />
              </WalletTab>
            ),
            inventario: (
              <InventoryTab player={shown}>
                <AdminPlayerAdjustments
                  playerId={shown.player.id}
                  playerName={shown.profile.trainerName}
                  capabilities={admin.status === 'admin' ? admin.admin.capabilities : []}
                  kinds={['INVENTORY']}
                  inventory={shown.inventory}
                  wallets={shown.wallets}
                  onApplied={() => {
                    void loadPlayer();
                  }}
                />
              </InventoryTab>
            ),
            pokemon: (
              <PokemonTab player={shown}>
                <AdminPokemonOperations
                  playerId={shown.player.id}
                  playerName={shown.profile.trainerName}
                  capabilities={admin.status === 'admin' ? admin.admin.capabilities : []}
                  pokemon={shown.pokemon}
                  onApplied={() => {
                    void loadPlayer();
                  }}
                />
                <AdminPokemonGrantAndEffects
                  playerId={shown.player.id}
                  playerName={shown.profile.trainerName}
                  capabilities={admin.status === 'admin' ? admin.admin.capabilities : []}
                  pokemon={shown.pokemon}
                  effects={shown.effects}
                  onApplied={() => {
                    void loadPlayer();
                  }}
                />
              </PokemonTab>
            ),
            batalha: (
              <>
                <LiveSummaryPanel player={shown} />
                <AdminBattleCorrection
                  playerId={shown.player.id}
                  capabilities={admin.status === 'admin' ? admin.admin.capabilities : []}
                  activeBattle={shown.activeBattle}
                  pokemon={shown.pokemon}
                  onApplied={() => {
                    void loadPlayer();
                  }}
                />
              </>
            ),
            reparos: (
              <>
                <RepairsEmpty player={shown} />
                <AdminRepairOperations
                  key={`${shown.activeBattle?.id ?? 'no-battle'}:${shown.activeBattle?.version ?? '0'}:${shown.activeEncounter?.id ?? 'no-encounter'}:${shown.activeEncounter?.revision ?? '0'}`}
                  playerId={shown.player.id}
                  capabilities={admin.status === 'admin' ? admin.admin.capabilities : []}
                  activeBattle={shown.activeBattle}
                  activeEncounter={shown.activeEncounter}
                  onApplied={() => {
                    void loadPlayer();
                  }}
                />
              </>
            ),
          }}
        />
      </>
    );
  }

  return (
    <DeskGate state={admin} allowed={canReadPlayers} loadingLabel="ABRINDO…">
      {admin.status === 'admin' ? (
        <ProfessorDesk module="players" access={admin.admin} trainerName={trainerName}>
          <PlayerBackLink />
          {content}
        </ProfessorDesk>
      ) : null}
    </DeskGate>
  );
}
