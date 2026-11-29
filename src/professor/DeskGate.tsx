import type { ReactNode } from 'react';
import { ConsoleShell } from '../console/ConsoleShell';
import { PlateText } from '../console/PlateText';
import { NotFoundScreen } from '../console/screens/NotFoundScreen';
import { usePlayerPortalBrowserSession } from '../player-api/playerPortalBrowserSession';
import {
  type PlayerPortalAdminState,
  usePlayerPortalAdmin,
} from '../player-api/usePlayerPortalAdmin';
import './admin.css';

/** O acesso da sessão ao ADM e o nome de quem está logado (o mesmo hook de hoje + a sessão do navegador). */
export function useDeskAccess(): { state: PlayerPortalAdminState; trainerName: string | null } {
  const state = usePlayerPortalAdmin();
  const session = usePlayerPortalBrowserSession();
  const trainerName = session.status === 'authenticated' ? session.profile.trainerName : null;
  return { state, trainerName };
}

/**
 * Portão das páginas da Central. Carregando: uma tela neutra (sem o nome da Central — um jogador não descobre o ADM).
 * Sem permissão: o mesmo 404 do console de qualquer endereço desconhecido.
 */
export function DeskGate({
  state,
  allowed,
  loadingLabel,
  children,
}: {
  state: PlayerPortalAdminState;
  allowed: boolean;
  loadingLabel: string;
  children: ReactNode;
}) {
  if (state.status === 'loading') {
    return (
      <main className="pd-gate" aria-busy="true">
        <p className="pd-gate-text">
          <PlateText text={loadingLabel} />
        </p>
      </main>
    );
  }
  if (!allowed) {
    return (
      <ConsoleShell section={null} path={window.location.pathname}>
        <NotFoundScreen />
      </ConsoleShell>
    );
  }
  return <>{children}</>;
}
