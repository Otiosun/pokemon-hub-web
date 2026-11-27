import { type FormEvent, useId, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import {
  type AdminPlayer360,
  type AdminPlayerAdjustmentInput,
  adjustAdminPlayer,
} from '../../player-api/playerPortalAdminPlayersClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { rejectionText, slugLabel } from '../../professor/deskLabels';
import { adjustmentProblem, nextRequestId, reasonHint } from '../../professor/deskRules';
import { pointsLabel } from '../../professor/player360/player360View';

type AdjustmentKind = 'PROGRESSION' | 'WALLET' | 'INVENTORY';

type AdminPlayerAdjustmentsProps = {
  playerId: string;
  /** O nome aprovado do jogador, para o título da confirmação. */
  playerName: string;
  capabilities: readonly string[];
  /** Os tipos que esta aba oferece; aparecem só os que a sessão também pode usar. */
  kinds: readonly AdjustmentKind[];
  inventory: AdminPlayer360['inventory'];
  wallets: AdminPlayer360['wallets'];
  onApplied: () => void;
};

const KIND_CAPABILITY: Record<AdjustmentKind, string> = {
  PROGRESSION: 'progression.adjust',
  WALLET: 'wallet.adjust',
  INVENTORY: 'inventory.adjust',
};

const KIND_LABEL: Record<AdjustmentKind, string> = {
  PROGRESSION: 'PROGRESSÃO',
  WALLET: 'DINHEIRO',
  INVENTORY: 'ITENS',
};

/** O tipo como se lê na confirmação (Atkinson, não placa). */
const KIND_LINE: Record<AdjustmentKind, string> = {
  PROGRESSION: 'Progressão',
  WALLET: 'Dinheiro',
  INVENTORY: 'Itens',
};

const REASON_MAX = 2000;

type Draft = {
  kind: AdjustmentKind;
  delta: string;
  reason: string;
  itemId: string;
  currencyId: string;
  target: string;
};

/** `50` → `+50`, `-1200` → `-1.200` (o número que se lê; o pedido leva o texto digitado). */
function signed(delta: string): string {
  return delta.startsWith('-') ? pointsLabel(delta) : `+${pointsLabel(delta)}`;
}

export function AdminPlayerAdjustments({
  playerId,
  playerName,
  capabilities,
  kinds,
  inventory,
  wallets,
  onApplied,
}: AdminPlayerAdjustmentsProps) {
  const ids = useId();
  const announce = useDeskAnnounce();
  const availableKinds = (Object.keys(KIND_CAPABILITY) as AdjustmentKind[]).filter(
    (kind) => kinds.includes(kind) && capabilities.includes(KIND_CAPABILITY[kind]),
  );
  const [selectedKind, setSelectedKind] = useState<AdjustmentKind>('PROGRESSION');
  const [delta, setDelta] = useState('');
  const [reason, setReason] = useState('');
  const [itemId, setItemId] = useState('');
  const [currencyId, setCurrencyId] = useState('');
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<Draft | null>(null);
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'submitting' }
    | { kind: 'success'; text: string }
    | { kind: 'error'; text: string }
  >({ kind: 'idle' });
  // um SIM = um pedido: a trava nasce no primeiro uso e só abre quando a resposta chega
  const sendLatch = useRef<ActionLatch | null>(null);
  // enquanto o pedido anda, os campos ficam só para ler (o foco fica onde está) e nada zera o pedido em voo
  const submitting = state.kind === 'submitting';

  const activeKind = availableKinds.includes(selectedKind)
    ? selectedKind
    : (availableKinds[0] ?? null);
  const resolvedItemId = itemId || inventory[0]?.itemId || '';
  const resolvedCurrencyId = currencyId || wallets[0]?.currencyId || '';

  if (activeKind === null) {
    return (
      <DeskPanel title="AJUSTES AUDITADOS">
        <p className="pd-empty">
          {kinds.length === 1 && kinds[0] === 'INVENTORY'
            ? 'Esta conta não pode ajustar itens.'
            : 'Esta conta não pode ajustar carteira nem progressão.'}
        </p>
      </DeskPanel>
    );
  }

  const show = (next: { kind: 'success' | 'error'; text: string }) => {
    setState(next);
    announce(next.text);
  };

  const targetName = (kind: AdjustmentKind): string => {
    if (kind === 'WALLET') {
      return wallets.find((wallet) => wallet.currencyId === resolvedCurrencyId)?.displayName ?? '';
    }
    if (kind === 'INVENTORY') {
      const item = inventory.find((entry) => entry.itemId === resolvedItemId);
      return item ? slugLabel(item.slug) : '';
    }
    return 'Pontos do treinador';
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // enquanto o pedido anda, o botão fica com o foco (sem `disabled`) e não abre outra confirmação
    if (submitting) return;
    const problem = adjustmentProblem({
      kind: activeKind,
      delta,
      reason,
      itemId: resolvedItemId,
      currencyId: resolvedCurrencyId,
    });
    if (problem) {
      show({ kind: 'error', text: problem });
      return;
    }
    setConfirm({
      kind: activeKind,
      delta: delta.trim(),
      reason: reason.trim(),
      itemId: resolvedItemId,
      currencyId: resolvedCurrencyId,
      target: targetName(activeKind),
    });
  };

  const send = async (draft: Draft) => {
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;

    const requestId = pendingRequestId ?? crypto.randomUUID();
    if (pendingRequestId === null) setPendingRequestId(requestId);
    setState({ kind: 'submitting' });

    // a resposta só mexe no pedido guardado se ele ainda for este (uma edição pode tê-lo zerado no meio)
    const settle = (outcome: 'success' | 'rejected' | 'denied' | 'network') =>
      setPendingRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));

    const base = { requestId, delta: draft.delta, reason: draft.reason };
    const input: AdminPlayerAdjustmentInput =
      draft.kind === 'INVENTORY'
        ? { ...base, kind: 'INVENTORY', itemId: draft.itemId }
        : draft.kind === 'WALLET'
          ? { ...base, kind: 'WALLET', currencyId: draft.currencyId }
          : { ...base, kind: 'PROGRESSION' };

    try {
      const result = await adjustAdminPlayer(playerId, input);
      if (result.status === 'ok') {
        settle('success');
        setDelta('');
        setReason('');
        show({
          kind: 'success',
          text: result.replayed
            ? 'Operação já aplicada anteriormente; replay seguro confirmado.'
            : 'Ajuste aplicado e registrado na trilha administrativa.',
        });
        onApplied();
        return;
      }

      settle(result.status === 'rejected' ? 'rejected' : 'denied');
      show({
        kind: 'error',
        text:
          result.status === 'rejected'
            ? rejectionText(result.code)
            : 'Sua sessão não possui autorização para esta operação.',
      });
    } catch {
      settle('network');
      show({
        kind: 'error',
        text: 'Falha de rede. Tentar de novo repete o mesmo pedido, sem duplicar.',
      });
    } finally {
      sendLatch.current.leave();
    }
  };

  const switchKind = (kind: AdjustmentKind) => {
    if (submitting) return;
    setSelectedKind(kind);
    setPendingRequestId(null);
    setDelta('');
    setReason('');
    setState({ kind: 'idle' });
  };

  const hintId = `${ids}-hint`;

  return (
    <DeskPanel
      title="AJUSTES AUDITADOS"
      note="Motivo obrigatório. Tudo fica registrado na auditoria."
    >
      <form className="pd-adjust" onSubmit={submit}>
        {availableKinds.length > 1 ? (
          <fieldset className="pd-choice">
            <legend className="pd-field-label">
              <PlateText text="TIPO" />
            </legend>
            <div className="pd-choice-row">
              {availableKinds.map((kind) => (
                <label key={kind} className="pd-choice-option">
                  <input
                    type="radio"
                    name={`${ids}-kind`}
                    checked={activeKind === kind}
                    aria-disabled={submitting}
                    onChange={() => switchKind(kind)}
                  />
                  <span className="pd-choice-plate">
                    <PlateText text={KIND_LABEL[kind]} />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : (
          <p className="pd-adjust-kind">
            <span className="pd-field-label">
              <PlateText text="TIPO" />
            </span>
            <strong className="pd-choice-plate">
              <PlateText text={KIND_LABEL[activeKind]} />
            </strong>
          </p>
        )}

        {activeKind === 'WALLET' ? (
          wallets.length > 0 ? (
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="CARTEIRA" />
              </span>
              <select
                className="pd-input"
                value={resolvedCurrencyId}
                aria-disabled={submitting}
                onChange={(event) => {
                  if (submitting) return;
                  setCurrencyId(event.target.value);
                  setPendingRequestId(null);
                }}
              >
                {wallets.map((wallet) => (
                  <option key={wallet.currencyId} value={wallet.currencyId}>
                    {wallet.displayName} · tem {pointsLabel(wallet.amount)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="pd-empty">Nenhuma carteira para ajustar nesta ficha.</p>
          )
        ) : null}

        {activeKind === 'INVENTORY' ? (
          inventory.length > 0 ? (
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="ITEM" />
              </span>
              <select
                className="pd-input"
                value={resolvedItemId}
                aria-disabled={submitting}
                onChange={(event) => {
                  if (submitting) return;
                  setItemId(event.target.value);
                  setPendingRequestId(null);
                }}
              >
                {inventory.map((item) => (
                  <option key={item.itemId} value={item.itemId}>
                    {slugLabel(item.slug)} · tem ×{pointsLabel(item.quantity)}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="pd-empty">Nenhum item para ajustar nesta ficha.</p>
          )
        ) : null}

        <label className="pd-field">
          <span className="pd-field-label">
            <PlateText text="QUANTIDADE" />
          </span>
          <input
            className="pd-input pd-num"
            inputMode="numeric"
            value={delta}
            readOnly={submitting}
            onChange={(event) => {
              setDelta(event.target.value);
              setPendingRequestId(null);
            }}
            placeholder="50 ou -20"
            autoComplete="off"
          />
        </label>

        <label className="pd-field">
          <span className="pd-field-label">
            <PlateText text="MOTIVO" />
          </span>
          <textarea
            className="pd-input pd-textarea"
            value={reason}
            readOnly={submitting}
            onChange={(event) => {
              setReason(event.target.value);
              setPendingRequestId(null);
            }}
            placeholder="Explique por que este ajuste está sendo feito."
            maxLength={REASON_MAX}
            rows={4}
            aria-describedby={hintId}
          />
          <span className="pd-hint" id={hintId}>
            {reasonHint(reason, 1, REASON_MAX)}
          </span>
        </label>

        <div className="pd-adjust-actions">
          <button type="submit" className="pd-btn pd-btn-go" aria-disabled={submitting}>
            <PlateText text={submitting ? 'APLICANDO…' : 'APLICAR AJUSTE'} />
          </button>
        </div>
      </form>

      {state.kind === 'success' || state.kind === 'error' ? (
        <p className="pd-feedback" data-tone={state.kind}>
          {state.text}
        </p>
      ) : null}

      {confirm ? (
        <DeskConfirm
          title="CONFIRMAR AJUSTE"
          subject={`${signed(confirm.delta)} em ${confirm.target} para ${playerName}`}
          lines={[
            { term: 'Tipo', value: KIND_LINE[confirm.kind] },
            { term: 'Alvo', value: confirm.target },
            { term: 'Quantidade', value: signed(confirm.delta) },
          ]}
          reason={confirm.reason}
          yes="SIM"
          onAnswer={(yes) => {
            const draft = confirm;
            setConfirm(null);
            if (yes) void send(draft);
          }}
        />
      ) : null}
    </DeskPanel>
  );
}
