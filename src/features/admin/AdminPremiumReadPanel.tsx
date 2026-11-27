import { useCallback, useEffect, useRef, useState } from 'react';
import {
  type AdminPremiumReadResult,
  getAdminPremiumRead,
  type PremiumOrderStatus,
  type PremiumReadResource,
} from '../../player-api/playerPortalAdminPremiumReadClient';
import { DeskPanel } from '../../professor/DeskPanel';
import { deskDate } from '../../professor/deskLabels';
import {
  entitlementLabel,
  entitlementStatusLabel,
  premiumErrorText,
  recipientName,
} from '../../professor/premium/premiumView';

type ReadState =
  | { status: 'choose' | 'loading' | 'unavailable' | 'forbidden' | 'unauthenticated' }
  | { status: 'error'; message: string }
  | AdminPremiumReadResult;

const LABELS: Record<PremiumOrderStatus, string> = {
  PENDING: 'Aguardando pagamento',
  PAID: 'Pagamento registrado',
  APPLIED: 'Entrega concluída',
  CANCELLED: 'Cancelado',
};

function dateText(input: string | null) {
  return input ? deskDate(input) : '—';
}

function currencyText(cents: number, currency: string) {
  try {
    return new Intl.NumberFormat('pt-BR', { style: 'currency', currency }).format(cents / 100);
  } catch {
    return `${cents} centavos`;
  }
}

export function AdminPremiumReadPanel({
  playerId,
  playerName,
  resource,
}: {
  playerId: string | null;
  playerName: string | null;
  resource: PremiumReadResource;
}) {
  const [state, setState] = useState<ReadState>({ status: 'choose' });
  const requestSeq = useRef(0);
  const reload = useCallback(() => {
    const seq = ++requestSeq.current;
    if (!playerId) {
      setState({ status: 'choose' });
      return;
    }
    setState({ status: 'loading' });
    void getAdminPremiumRead(playerId, resource)
      .then((result) => {
        if (seq === requestSeq.current) setState(result);
      })
      .catch((error: unknown) => {
        if (seq === requestSeq.current) {
          setState({
            status: 'error',
            message: premiumErrorText(
              error instanceof Error ? error.message : '',
              'Não foi possível consultar a Central Premium.',
            ),
          });
        }
      });
  }, [playerId, resource]);
  useEffect(() => {
    reload();
    return () => {
      requestSeq.current += 1;
    };
  }, [reload]);

  const title = resource === 'orders' ? 'PEDIDOS DO JOGADOR' : 'BENEFÍCIOS DO JOGADOR';
  const who = recipientName(playerName ?? undefined);

  return (
    <DeskPanel title={title} note="Somente leitura. Nada é comprado ou concedido nesta tela.">
      {state.status === 'choose' ? (
        <p className="pd-empty">
          Escolha o jogador no passo 1 para consultar os registros oficiais.
        </p>
      ) : null}

      {state.status === 'loading' ? <p className="pd-empty">Consultando os registros…</p> : null}
      {state.status === 'unavailable' ? (
        <p className="pd-warn">
          A consulta Premium ainda não está disponível neste ambiente. Não há dados simulados.
        </p>
      ) : null}
      {state.status === 'unauthenticated' || state.status === 'forbidden' ? (
        <p className="pd-warn">
          Acesso negado. A sessão atual precisa ser a do dono para consultar esses registros.
        </p>
      ) : null}
      {state.status === 'error' ? <p className="pd-warn">{state.message}</p> : null}

      {state.status === 'ok' && state.orders !== undefined ? (
        state.orders.length === 0 ? (
          <p className="pd-empty">Nenhum pedido registrado para {who}.</p>
        ) : (
          <ul className="pd-list">
            {state.orders.map((order) => (
              <li className="pd-list-item" key={order.id}>
                <span className="pd-list-pair">
                  <strong className="pd-wrap">Pedido {order.humanId}</strong>
                  <span>{LABELS[order.status] ?? 'Outra situação'}</span>
                </span>
                <span className="pd-list-pair">
                  <span>Criado em {dateText(order.createdAt)}</span>
                  <span>{currencyText(order.totalCents, order.currency)}</span>
                </span>
                <ul className="pd-premium-order-lines">
                  {order.items.map((item) => (
                    <li key={item.id} className="pd-list-pair">
                      <span className="pd-wrap">
                        {item.quantity}× {item.title}
                      </span>
                      <span>{item.fulfilled ? 'Entregue' : 'Pendente'}</span>
                    </li>
                  ))}
                </ul>
                <span className="pd-list-note">
                  Pago em {dateText(order.paidAt)} · Aplicado em {dateText(order.appliedAt)}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : null}

      {state.status === 'ok' && state.entitlements !== undefined ? (
        state.entitlements.length === 0 ? (
          <p className="pd-empty">Nenhum benefício registrado para {who}.</p>
        ) : (
          <ul className="pd-list">
            {state.entitlements.map((entitlement) => (
              <li className="pd-list-item" key={entitlement.entitlementKey}>
                <span className="pd-list-pair">
                  <strong className="pd-wrap">
                    {entitlementLabel(entitlement.entitlementKey)}
                  </strong>
                  <span>{entitlement.currentlyActive ? 'Ativo agora' : 'Inativo'}</span>
                </span>
                <span className="pd-list-pair">
                  <span>{entitlement.grantModel === 'TIMED' ? 'Temporário' : 'Permanente'}</span>
                  <span>{entitlementStatusLabel(entitlement.administrativeStatus)}</span>
                </span>
                <span className="pd-list-note">
                  Início {dateText(entitlement.startsAt)} · Validade{' '}
                  {entitlement.expiresAt ? deskDate(entitlement.expiresAt) : 'sem fim'}
                </span>
              </li>
            ))}
          </ul>
        )
      ) : null}
    </DeskPanel>
  );
}
