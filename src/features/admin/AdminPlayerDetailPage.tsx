import { type ReactNode, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { PlateText } from '../../console/PlateText';
import { getAdminPlayer } from '../../player-api/playerPortalAdminPlayersClient';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { ProfessorDesk } from '../../professor/ProfessorDesk';
import { BattleTab } from '../../professor/player360/BattleTab';
import { InventoryTab } from '../../professor/player360/InventoryTab';
import { PlayerBackLink, PlayerHero, SheetPhrase } from '../../professor/player360/PlayerHero';
import { PlayerTabs } from '../../professor/player360/PlayerTabs';
import { PokemonTab } from '../../professor/player360/PokemonTab';
import { ProfileTab } from '../../professor/player360/ProfileTab';
import {
  createLoadSequence,
  EMPTY_SHEET,
  holdRemaining,
  lastTryText,
  REFRESH_FAILED,
  type SheetResult,
  type SheetState,
  settleSheet,
} from '../../professor/player360/sheetLoad';
import { WalletTab } from '../../professor/player360/WalletTab';
import { AdminBattleCorrection } from './AdminBattleCorrection';
import { AdminPlayerAdjustments } from './AdminPlayerAdjustments';
import { AdminPokemonGrantAndEffects } from './AdminPokemonGrantAndEffects';
import { AdminPokemonOperations } from './AdminPokemonOperations';
import { AdminRepairOperations } from './AdminRepairOperations';
import '../../professor/admin.css';

const PHRASES: Record<Exclude<SheetState['load'], 'ready'>, string> = {
  loading: 'Carregando ficha…',
  'not-found': 'Jogador não encontrado.',
  error: 'Não foi possível abrir a ficha.',
};

const NO_NAME =
  'Nome aprovado não encontrado. Este registro não deveria aparecer na lista normal de jogadores.';

/** Os estados da ficha sem jogador: título, a frase de hoje numa caixa e o anúncio na região única. */
function SheetMessage({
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

/**
 * A recarga falhou: a ficha anterior fica na tela, com a frase, a hora da última tentativa e o TENTAR DE NOVO. Cada
 * falha é anunciada (uma vez cada, pela hora dela). Enquanto tenta, o botão diz ATUALIZANDO… e não pede de novo.
 * Quando some (a nova tentativa deu certo) com o foco dentro, o foco vai para o conteúdo, nunca para o <body>.
 */
function RefreshFailed({
  failedAt,
  retrying,
  onRetry,
}: {
  failedAt: number;
  retrying: boolean;
  onRetry(): void;
}) {
  const announce = useDeskAnnounce();
  const boxRef = useRef<HTMLDivElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a hora da falha é o gatilho (uma falha nova, outro anúncio)
  useEffect(() => {
    announce(REFRESH_FAILED);
  }, [announce, failedAt]);
  useLayoutEffect(() => {
    const box = boxRef.current;
    return () => {
      if (box?.contains(document.activeElement)) document.getElementById('pd-main')?.focus();
    };
  }, []);
  return (
    <div className="pd-refresh" ref={boxRef}>
      <p className="pd-phrase" data-tone="error">
        {/* durante a nova tentativa a hora velha sai; a próxima falha traz a hora nova (etapa 8, D6) */}
        {REFRESH_FAILED}{' '}
        {retrying ? null : <span className="pd-hint">{lastTryText(failedAt)}</span>}
      </p>
      <button
        type="button"
        className="pd-btn"
        aria-disabled={retrying ? 'true' : undefined}
        onClick={onRetry}
      >
        <PlateText text={retrying ? 'ATUALIZANDO…' : 'TENTAR DE NOVO'} />
      </button>
    </div>
  );
}

export function AdminPlayerDetailPage({ playerId }: { playerId: string }) {
  const { state: admin, trainerName } = useDeskAccess();
  const [sheet, setSheet] = useState<SheetState>(EMPTY_SHEET);
  const [retrying, setRetrying] = useState(false);
  const retryTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (retryTimer.current !== null) clearTimeout(retryTimer.current);
    },
    [],
  );
  // só a resposta da última carga vale (duas recargas seguidas chegam fora de ordem)
  const sequence = useRef<ReturnType<typeof createLoadSequence> | null>(null);
  const canReadPlayers =
    admin.status === 'admin' && admin.admin.capabilities.includes('player.read');

  const loadPlayer = useCallback(
    async (signal?: AbortSignal) => {
      sequence.current ??= createLoadSequence();
      const seq = sequence.current;
      const n = seq.next();
      const settle = (result: SheetResult) => {
        if (signal?.aborted || !seq.isCurrent(n)) return;
        const at = Date.now();
        setSheet((prev) => settleSheet(prev, result, playerId, at));
      };
      try {
        const result = await getAdminPlayer(playerId);
        settle(
          result.status === 'ok'
            ? { status: 'ok', player: result.player }
            : { status: result.status === 'not-found' ? 'not-found' : 'error' },
        );
      } catch {
        settle({ status: 'error' });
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
  // Uma recarga que falha mantém a ficha (com o aviso e o TENTAR DE NOVO), nunca a apaga.
  const player = sheet.player;
  const shown = player !== null && player.player.id === playerId ? player : null;
  const retry = () => {
    if (retrying) return;
    setRetrying(true);
    // só segura o estado (sem animação): a resposta rápida não faz o ATUALIZANDO… passar sem ser visto
    const startedAt = Date.now();
    void loadPlayer().finally(() => {
      const wait = holdRemaining(startedAt, Date.now());
      if (wait === 0) {
        setRetrying(false);
        return;
      }
      retryTimer.current = setTimeout(() => setRetrying(false), wait);
    });
  };

  let content: ReactNode;
  if (shown === null) {
    const state = sheet.load === 'ready' ? 'loading' : sheet.load;
    content = (
      <SheetMessage
        title="FICHA DO JOGADOR"
        text={PHRASES[state]}
        tone={state === 'loading' ? 'normal' : 'error'}
        announce={state !== 'loading'}
      />
    );
  } else if (!shown.profile.trainerName) {
    content = <SheetMessage title="FICHA INCONSISTENTE" text={NO_NAME} tone="error" announce />;
  } else {
    content = (
      <>
        <PlayerHero player={shown} />
        {sheet.refreshFailed && sheet.failedAt !== null ? (
          <RefreshFailed failedAt={sheet.failedAt} retrying={retrying} onRetry={retry} />
        ) : null}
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
              <BattleTab player={shown}>
                <AdminBattleCorrection
                  playerId={shown.player.id}
                  playerName={shown.profile.trainerName}
                  capabilities={admin.status === 'admin' ? admin.admin.capabilities : []}
                  activeBattle={shown.activeBattle}
                  pokemon={shown.pokemon}
                  onApplied={() => {
                    void loadPlayer();
                  }}
                />
              </BattleTab>
            ),
            reparos: (
              <AdminRepairOperations
                playerId={shown.player.id}
                playerName={shown.profile.trainerName}
                capabilities={admin.status === 'admin' ? admin.admin.capabilities : []}
                activeBattle={shown.activeBattle}
                activeEncounter={shown.activeEncounter}
                onApplied={() => {
                  void loadPlayer();
                }}
              />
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
