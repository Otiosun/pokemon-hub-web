import { type ReactNode, useState } from 'react';
import { PlateText } from '../../console/PlateText';
import { currentPremiumManualUiMode } from '../../player-api/premiumManualUiMode';
import { DeskGate, useDeskAccess } from '../../professor/DeskGate';
import { DeskPanel } from '../../professor/DeskPanel';
import { DeskStatusProvider } from '../../professor/DeskStatus';
import { DeskTabPanel, DeskTabs } from '../../professor/DeskTabs';
import type { DeskAccess } from '../../professor/deskModules';
import { ProfessorDesk } from '../../professor/ProfessorDesk';
import {
  PREMIUM_TABS,
  type PremiumSection,
  premiumModeBanner,
  recipientLines,
} from '../../professor/premium/premiumView';
import { AdminPremiumCasesPanel } from './AdminPremiumCasesPanel';
import { AdminPremiumDeliveryPanel } from './AdminPremiumDeliveryPanel';
import { AdminPremiumFulfillmentCatalog } from './AdminPremiumFulfillmentCatalog';
import { AdminPremiumInventoryPanel } from './AdminPremiumInventoryPanel';
import { AdminPremiumMasterBallPanel } from './AdminPremiumMasterBallPanel';
import { AdminPremiumPokemonPanel } from './AdminPremiumPokemonPanel';
import { AdminPremiumReadPanel } from './AdminPremiumReadPanel';
import { AdminPremiumSupportLedger } from './AdminPremiumSupportLedger';
import { PremiumStagePlayerSearch, type SearchPlayer } from './PremiumStagePlayerSearch';
import { PremiumStagingSessionGate } from './PremiumStagingSessionGate';
import '../../professor/admin.css';

const PLAYER_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** Sem a sessão do ADM (testes isolados sem o Hub): a mesa sem módulos liberados. */
const NO_DESK_ACCESS: DeskAccess = { owner: false, capabilities: [] };

/**
 * O conteúdo da Central Premium (o destinatário e as 7 seções). `initialPlayer` só serve para desenhar o estado
 * "jogador escolhido" nos testes de marcação.
 */
export function PremiumCentral({
  live,
  initialPlayer,
}: {
  live: boolean;
  initialPlayer?: SearchPlayer | undefined;
}) {
  const [draft, setDraft] = useState(initialPlayer?.playerId ?? '');
  const [playerId, setPlayerId] = useState<string | null>(initialPlayer?.playerId ?? null);
  const [selectedPlayer, setSelectedPlayer] = useState<SearchPlayer | null>(initialPlayer ?? null);
  const [section, setSection] = useState<PremiumSection>('delivery');
  const valid = PLAYER_ID.test(draft.trim());
  const who = recipientLines(selectedPlayer);
  // o nome que os painéis mostram e a confirmação lê (nunca o ID)
  const playerName = playerId ? who.name : undefined;

  return (
    <div className="pd-premium">
      <p className="pd-warn pd-premium-banner" data-mode={live ? 'live' : 'test'}>
        {premiumModeBanner(live)}
      </p>

      <DeskPanel
        title="1 · DESTINATÁRIO"
        note="Encontre o treinador pelo nome e confira a conta antes de autorizar qualquer benefício."
      >
        <div className="pd-premium-recipient">
          <PremiumStagePlayerSearch
            onEditing={() => {
              setSelectedPlayer(null);
              setPlayerId(null);
            }}
            onSelect={(player) => {
              setDraft(player.playerId);
              setPlayerId(player.playerId);
              setSelectedPlayer(player);
            }}
          />
          {playerId ? (
            <div className="pd-premium-who">
              <span className="pd-seal">
                <PlateText text="QUEM RECEBE" />
              </span>
              <strong className="pd-premium-who-name pd-wrap">{who.name}</strong>
              <span className="pd-premium-who-detail">{who.detail}</span>
              <button
                type="button"
                className="pd-premium-change"
                onClick={() => {
                  setPlayerId(null);
                  setSelectedPlayer(null);
                  setDraft('');
                }}
              >
                Trocar jogador
              </button>
            </div>
          ) : null}
          <details className="pd-advanced pd-premium-manual">
            <summary className="pd-advanced-summary">
              <span>Não encontrou? Informar o ID manualmente</span>
            </summary>
            <form
              className="pd-advanced-body"
              onSubmit={(event) => {
                event.preventDefault();
                if (valid) {
                  setPlayerId(draft.trim());
                  setSelectedPlayer(null);
                }
              }}
            >
              <label className="pd-premium-manual-label" htmlFor="premium-staging-player-id">
                ID completo do jogador
              </label>
              <div className="pd-premium-manual-row">
                <input
                  id="premium-staging-player-id"
                  className="pd-input pd-premium-manual-input"
                  value={draft}
                  autoComplete="off"
                  spellCheck={false}
                  onChange={(event) => {
                    setDraft(event.target.value);
                    setPlayerId(null);
                    setSelectedPlayer(null);
                  }}
                  placeholder="Cole o ID do cadastro"
                />
                <button type="submit" className="pd-btn pd-btn-go" aria-disabled={!valid}>
                  <PlateText text="USAR ESTE ID" />
                </button>
              </div>
              <p className="pd-hint">
                Use somente quando tiver conferido o ID no cadastro administrativo.
              </p>
            </form>
          </details>
        </div>
      </DeskPanel>

      <DeskTabs
        label="Seções da Central Premium"
        tabs={PREMIUM_TABS}
        active={section}
        onChange={(id) => setSection(id as PremiumSection)}
      >
        <DeskTabPanel id="delivery">
          <AdminPremiumDeliveryPanel
            key={playerId ?? 'unselected'}
            playerId={playerId}
            playerName={playerName}
          />
        </DeskTabPanel>
        <DeskTabPanel id="cases">
          <AdminPremiumCasesPanel
            key={playerId ?? 'unselected'}
            playerId={playerId}
            playerName={playerName}
          />
        </DeskTabPanel>
        <DeskTabPanel id="inventory">
          <AdminPremiumInventoryPanel
            key={playerId ?? 'unselected'}
            playerId={playerId}
            playerName={playerName}
          />
        </DeskTabPanel>
        <DeskTabPanel id="pokemon">
          <AdminPremiumPokemonPanel
            key={playerId ?? 'unselected'}
            playerId={playerId}
            playerName={playerName}
          />
        </DeskTabPanel>
        <DeskTabPanel id="catalog">
          <AdminPremiumFulfillmentCatalog />
          <AdminPremiumMasterBallPanel
            key={playerId ?? 'unselected'}
            playerId={playerId}
            playerName={playerName}
          />
        </DeskTabPanel>
        <DeskTabPanel id="entitlements">
          <AdminPremiumReadPanel
            playerId={playerId}
            playerName={playerName ?? null}
            resource="entitlements"
          />
        </DeskTabPanel>
        <DeskTabPanel id="support">
          <AdminPremiumSupportLedger
            key={playerId ?? 'unselected'}
            playerId={playerId}
            playerName={playerName ?? null}
          />
        </DeskTabPanel>
      </DeskTabs>

      <p className="pd-hint pd-premium-foot">
        Somente o ADM concede e registra benefícios. Nenhum pagamento é confirmado aqui.
      </p>
    </div>
  );
}

/**
 * Testes isolados sem a sessão do ADM: só o portão do ticket numa moldura simples (a mesa creme e a região de anúncio),
 * sem os módulos nem o nome da Central (quem não é do ADM não descobre a Central por aqui).
 */
export function PremiumGateFrame({ children }: { children: ReactNode }) {
  return (
    <DeskStatusProvider>
      <div className="pd" data-desk="">
        <main className="pd-solo-main" id="pd-main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </DeskStatusProvider>
  );
}

export function AdminPremiumStagingPage() {
  // o modo 'local' do Premium é o ao vivo (mexe em dados reais); o outro é o de testes isolados
  const live = currentPremiumManualUiMode() === 'local';
  const { state, trainerName } = useDeskAccess();
  const access = state.status === 'admin' ? state.admin : NO_DESK_ACCESS;
  // Ao vivo: a mesma checagem do portão de hoje (dono + central.view), agora com o 404 do console.
  // Testes isolados: quem decide é a sessão de testes do portão, como hoje.
  const allowed = live
    ? state.status === 'admin' &&
      state.admin.owner &&
      state.admin.capabilities.includes('central.view')
    : true;

  return (
    <DeskGate state={state} allowed={allowed} loadingLabel="ABRINDO…">
      {!live && state.status !== 'admin' ? (
        <PremiumGateFrame>
          <PremiumStagingSessionGate access="owner">
            <PremiumCentral live={live} />
          </PremiumStagingSessionGate>
        </PremiumGateFrame>
      ) : (
        <ProfessorDesk
          module="premium"
          title="CENTRAL PREMIUM"
          access={access}
          trainerName={trainerName}
        >
          <PremiumStagingSessionGate access="owner">
            <PremiumCentral live={live} />
          </PremiumStagingSessionGate>
        </ProfessorDesk>
      )}
    </DeskGate>
  );
}
