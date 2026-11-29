import { type FormEvent, useId, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import type { AdminOperationPrepareInput } from '../../player-api/playerPortalAdminOperationsClient';
import type { AdminPlayer360 } from '../../player-api/playerPortalAdminPlayersClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { rejectionText } from '../../professor/deskLabels';
import { nextRequestId, reasonHint } from '../../professor/deskRules';
import {
  REPAIR_LABEL,
  repairBlock,
  repairMessage,
  repairSummary,
  repairTarget,
  repairTitle,
} from '../../professor/player360/RepairTab';
import {
  type AdminRepairAction,
  buildAdminRepairOperation,
  capabilityForRepair,
  runAdminRepairOperation,
} from './adminRepairOperationWorkflow';

type AdminRepairOperationsProps = {
  playerId: string;
  /** O nome aprovado do jogador, para o título da confirmação. */
  playerName: string;
  capabilities: readonly string[];
  activeBattle: AdminPlayer360['activeBattle'];
  activeEncounter: AdminPlayer360['activeEncounter'];
  onApplied: () => void;
};

const REASON_MAX = 2000;

type Draft = {
  action: AdminRepairAction;
  request: AdminOperationPrepareInput;
  lines: { term: string; value: string }[];
};

/** Batalha e encontro na versão que o pedido guardado conhece: outra versão (recarga) zera o pedido. */
const versionOf = (
  battle: AdminPlayer360['activeBattle'],
  encounter: AdminPlayer360['activeEncounter'],
) =>
  `${battle?.id ?? 'no-battle'}:${battle?.version ?? '0'}:${encounter?.id ?? 'no-encounter'}:${encounter?.revision ?? '0'}`;

export function AdminRepairOperations({
  playerId,
  playerName,
  capabilities,
  activeBattle,
  activeEncounter,
  onApplied,
}: AdminRepairOperationsProps) {
  const ids = useId();
  const announce = useDeskAnnounce();
  const availableActions: AdminRepairAction[] = [];
  if (activeBattle && capabilities.includes(capabilityForRepair('BATTLE_CANCEL'))) {
    availableActions.push('BATTLE_CANCEL');
  }
  if (activeEncounter && capabilities.includes(capabilityForRepair('ENCOUNTER_CLOSE'))) {
    availableActions.push('ENCOUNTER_CLOSE');
  }

  const [selectedAction, setSelectedAction] = useState<AdminRepairAction>(
    availableActions[0] ?? 'BATTLE_CANCEL',
  );
  const activeAction = availableActions.includes(selectedAction)
    ? selectedAction
    : (availableActions[0] ?? null);
  const [reason, setReason] = useState('');
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [targetVersion, setTargetVersion] = useState(() =>
    versionOf(activeBattle, activeEncounter),
  );
  const [confirm, setConfirm] = useState<Draft | null>(null);
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'submitting' }
    | { kind: 'success' | 'approval' | 'error'; text: string }
  >({ kind: 'idle' });
  // um SIM = um pedido: a trava nasce no primeiro uso e só abre quando a resposta chega
  const sendLatch = useRef<ActionLatch | null>(null);
  // enquanto o pedido anda, os campos ficam só para ler (o foco fica onde está) e nada zera o pedido em voo
  const submitting = state.kind === 'submitting';

  // A ficha recarregou com outra batalha/encontro (ou outra versão): o pedido guardado é de outro alvo e é zerado.
  // Faz o que a remontagem por `key` fazia, sem apagar a mensagem do último envio.
  const currentVersion = versionOf(activeBattle, activeEncounter);
  if (currentVersion !== targetVersion && !submitting) {
    setTargetVersion(currentVersion);
    setPendingRequestId(null);
    // a confirmação aberta era do alvo velho (etapa 8, D12)
    setConfirm(null);
  }

  if (activeAction === null) {
    return (
      <DeskPanel title="REPAROS">
        {state.kind === 'success' || state.kind === 'approval' ? (
          <p className="pd-feedback" data-tone={state.kind}>
            {state.text}
          </p>
        ) : null}
        <p className="pd-empty">Nada travado para reparar.</p>
      </DeskPanel>
    );
  }

  const show = (next: { kind: 'success' | 'approval' | 'error'; text: string }) => {
    setState(next);
    announce(next.text);
  };

  const switchAction = (action: AdminRepairAction) => {
    if (submitting) return;
    setSelectedAction(action);
    setReason('');
    setPendingRequestId(null);
    setState({ kind: 'idle' });
  };

  const block = repairBlock(activeAction, activeBattle, activeEncounter);
  const blocked = block !== null;
  const target = repairTarget(activeAction, activeBattle, activeEncounter);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // enquanto o pedido anda, o botão fica com o foco (sem `disabled`) e não abre outra confirmação
    if (submitting || blocked) return;
    const requestId = pendingRequestId ?? crypto.randomUUID();
    const built = buildAdminRepairOperation({
      action: activeAction,
      playerId,
      activeBattle,
      activeEncounter,
      reason,
      requestId,
    });
    if (!built.ok) {
      show({ kind: 'error', text: repairMessage(built.message) });
      return;
    }
    setConfirm({
      action: activeAction,
      request: built.request,
      lines: repairSummary(activeAction, activeBattle, activeEncounter),
    });
  };

  const send = async (draft: Draft) => {
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;

    const requestId = draft.request.requestId;
    if (pendingRequestId === null) setPendingRequestId(requestId);
    setState({ kind: 'submitting' });

    // a resposta só mexe no pedido guardado se ele ainda for este (uma troca de alvo pode tê-lo zerado no meio)
    const settle = (outcome: 'success' | 'rejected' | 'denied' | 'network') =>
      setPendingRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));

    try {
      const result = await runAdminRepairOperation(draft.request);
      if (result.status === 'applied') {
        settle('success');
        setReason('');
        show({
          kind: 'success',
          text: 'Reparo aplicado e registrado na trilha administrativa.',
        });
        onApplied();
        return;
      }
      if (result.status === 'awaiting-approval') {
        settle('success');
        show({ kind: 'approval', text: 'Este reparo espera a aprovação de outro administrador.' });
        return;
      }
      if (result.status === 'denied') {
        settle('denied');
        show({ kind: 'error', text: 'Sua sessão não possui autorização para este reparo.' });
        return;
      }
      settle('rejected');
      show({ kind: 'error', text: rejectionText(result.code) });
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

  const hintId = `${ids}-hint`;
  const blockId = `${ids}-block`;
  const verb = activeAction === 'BATTLE_CANCEL' ? 'CANCELANDO…' : 'ENCERRANDO…';

  return (
    <DeskPanel
      title="REPAROS"
      note="Para destravar um fluxo preso. Motivo obrigatório; tudo fica na auditoria."
    >
      <form className="pd-adjust" onSubmit={submit}>
        {availableActions.length > 1 ? (
          <fieldset className="pd-choice">
            <legend className="pd-field-label">
              <PlateText text="REPARO" />
            </legend>
            <div className="pd-choice-row">
              {availableActions.map((action) => (
                <label key={action} className="pd-choice-option">
                  <input
                    type="radio"
                    name={`${ids}-action`}
                    checked={activeAction === action}
                    aria-disabled={submitting}
                    onChange={() => switchAction(action)}
                  />
                  <span className="pd-choice-plate">
                    <PlateText text={REPAIR_LABEL[action]} />
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        ) : null}

        <dl className="pd-facts">
          <div className="pd-fact">
            <dt>Alvo</dt>
            <dd>{target}</dd>
          </div>
        </dl>

        {block ? (
          <p className="pd-warn" id={blockId}>
            {block}
          </p>
        ) : null}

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
              setState({ kind: 'idle' });
            }}
            placeholder="Descreva o problema que justifica este reparo."
            maxLength={REASON_MAX}
            rows={4}
            aria-describedby={hintId}
          />
          <span className="pd-hint" id={hintId}>
            {reasonHint(reason, 1, REASON_MAX)}
          </span>
        </label>

        <div className="pd-adjust-actions">
          <button
            type="submit"
            className="pd-btn pd-btn-danger"
            disabled={blocked}
            aria-disabled={submitting}
            {...(block ? { 'aria-describedby': blockId } : {})}
          >
            <PlateText text={submitting ? verb : REPAIR_LABEL[activeAction]} />
          </button>
        </div>
      </form>

      {state.kind === 'success' || state.kind === 'approval' || state.kind === 'error' ? (
        <p className="pd-feedback" data-tone={state.kind}>
          {state.text}
        </p>
      ) : null}

      {confirm ? (
        <DeskConfirm
          title={repairTitle(confirm.action)}
          subject={playerName}
          lines={confirm.lines}
          reason={confirm.request.reason ?? ''}
          yes="SIM"
          danger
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
