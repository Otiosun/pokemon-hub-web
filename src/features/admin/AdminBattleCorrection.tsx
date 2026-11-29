import { type FormEvent, useId, useMemo, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import type {
  AdminPlayer360,
  AdminPlayerPokemon,
} from '../../player-api/playerPortalAdminPlayersClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { rejectionText } from '../../professor/deskLabels';
import { battleCorrection, nextRequestId, reasonHint } from '../../professor/deskRules';
import {
  type CorrectionStatus,
  CorrectionStatusOptions,
  correctionSummary,
  moveLine,
  moveName,
  participantLine,
} from '../../professor/player360/BattleTab';
import { runAdminRepairOperation } from './adminRepairOperationWorkflow';

type Props = {
  playerId: string;
  /** O nome aprovado do jogador, para o título da confirmação. */
  playerName: string;
  capabilities: readonly string[];
  activeBattle: AdminPlayer360['activeBattle'];
  pokemon: AdminPlayerPokemon[];
  onApplied: () => void;
};

const REASON_MAX = 2000;

type Draft = {
  correction: Record<string, unknown>;
  lines: { term: string; value: string }[];
  reason: string;
  requestId: string;
};

/** A batalha na versão que o pedido guardado conhece: outra versão (recarga depois de uma ação) zera o pedido. */
const versionOf = (battle: AdminPlayer360['activeBattle']) =>
  battle ? `${battle.id}:${battle.version}` : '';

export function AdminBattleCorrection({
  playerId,
  playerName,
  capabilities,
  activeBattle,
  pokemon,
  onApplied,
}: Props) {
  const ids = useId();
  const announce = useDeskAnnounce();
  const canCorrect = capabilities.includes('battle.correct_state');
  const participants = activeBattle?.participants ?? [];
  const [participantId, setParticipantId] = useState(participants[0]?.participantId ?? '');
  const selected =
    participants.find((participant) => participant.participantId === participantId) ??
    participants[0];
  const [hp, setHp] = useState('');
  const [status, setStatus] = useState<CorrectionStatus>('UNCHANGED');
  const [statusCounter, setStatusCounter] = useState('');
  const [moveSlot, setMoveSlot] = useState('');
  const [movePp, setMovePp] = useState('');
  const [reason, setReason] = useState('');
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
  const [fieldsVersion, setFieldsVersion] = useState(() => versionOf(activeBattle));
  const [fieldsBattleId, setFieldsBattleId] = useState<string | null>(activeBattle?.id ?? null);
  const [confirm, setConfirm] = useState<Draft | null>(null);
  const [state, setState] = useState<
    | { kind: 'idle' }
    | { kind: 'submitting' }
    | { kind: 'success' | 'error' | 'approval'; text: string }
  >({ kind: 'idle' });
  // um SIM = um pedido: a trava nasce no primeiro uso e só abre quando a resposta chega
  const sendLatch = useRef<ActionLatch | null>(null);
  // enquanto o pedido anda, os campos ficam só para ler (o foco fica onde está) e nada zera o pedido em voo
  const submitting = state.kind === 'submitting';

  const pokemonById = useMemo(() => new Map(pokemon.map((entry) => [entry.id, entry])), [pokemon]);

  // A ficha recarregou com outra versão da batalha: o pedido guardado é de outro alvo, então é zerado.
  const currentVersion = versionOf(activeBattle);
  if (currentVersion !== fieldsVersion && !submitting) {
    setFieldsVersion(currentVersion);
    setPendingRequestId(null);
    // a confirmação aberta era da versão velha (etapa 8, D12)
    setConfirm(null);
  }
  // Outra batalha: os campos da correção eram da velha e voltam ao começo, com o pedido (etapa 8, D13).
  const currentBattleId = activeBattle?.id ?? null;
  if (currentBattleId !== fieldsBattleId && !submitting) {
    setFieldsBattleId(currentBattleId);
    setParticipantId(participants[0]?.participantId ?? '');
    setHp('');
    setStatus('UNCHANGED');
    setStatusCounter('');
    setMoveSlot('');
    setMovePp('');
    setPendingRequestId(null);
    setConfirm(null);
  }

  if (!activeBattle) return null;

  if (!canCorrect) {
    return (
      <DeskPanel title="CORREÇÃO">
        <p className="pd-empty">Esta conta não pode corrigir o estado da batalha.</p>
      </DeskPanel>
    );
  }

  if (activeBattle.battleType === 'PVP') {
    return (
      <DeskPanel title="CORREÇÃO">
        <p className="pd-warn">Batalha contra jogador: a correção por aqui não é permitida.</p>
      </DeskPanel>
    );
  }

  if (!selected) {
    return (
      <DeskPanel title="CORREÇÃO">
        <p className="pd-empty">Esta batalha não tem participantes para corrigir.</p>
      </DeskPanel>
    );
  }

  const owned = (participant: { pokemonInstanceId: string | null }) =>
    participant.pokemonInstanceId === null
      ? undefined
      : pokemonById.get(participant.pokemonInstanceId);
  const selectedOwned = owned(selected);

  const show = (next: { kind: 'success' | 'approval' | 'error'; text: string }) => {
    setState(next);
    announce(next.text);
  };

  /** Toda edição invalida o pedido guardado (o próximo SIM leva um id novo). */
  const touched = () => {
    setPendingRequestId(null);
    setState({ kind: 'idle' });
  };

  const switchParticipant = (nextId: string) => {
    if (submitting) return;
    setParticipantId(nextId);
    setHp('');
    setMoveSlot('');
    setMovePp('');
    setPendingRequestId(null);
    setState({ kind: 'idle' });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // enquanto o pedido anda, o botão fica com o foco (sem `disabled`) e não abre outra confirmação
    if (submitting) return;
    const checked = battleCorrection({
      battleType: activeBattle.battleType,
      participant: selected,
      hp,
      status,
      statusCounter,
      moveSlot,
      movePp,
      reason,
    });
    if (!checked.ok) {
      show({ kind: 'error', text: checked.message });
      return;
    }
    const move = moveSlot
      ? selected.moves.find((entry) => String(entry.slotNo) === moveSlot)
      : undefined;
    setConfirm({
      correction: checked.correction,
      lines: correctionSummary({
        participant: participantLine(selected, selectedOwned),
        currentHp: selected.currentHp,
        currentStatus: selected.majorStatus,
        move: move ? { name: moveName(move, selectedOwned), ppCurrent: move.ppCurrent } : null,
        correction: checked.correction,
      }),
      reason: reason.trim(),
      requestId: pendingRequestId ?? crypto.randomUUID(),
    });
  };

  const send = async (draft: Draft) => {
    sendLatch.current ??= createActionLatch();
    if (!sendLatch.current.enter()) return;

    const requestId = draft.requestId;
    if (pendingRequestId === null) setPendingRequestId(requestId);
    setState({ kind: 'submitting' });

    // a resposta só mexe no pedido guardado se ele ainda for este (uma troca de alvo pode tê-lo zerado no meio)
    const settle = (outcome: 'success' | 'rejected' | 'denied' | 'network') =>
      setPendingRequestId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));

    try {
      const result = await runAdminRepairOperation({
        requestId,
        operationType: 'battle.correct_state',
        input: {
          playerId,
          battleId: activeBattle.id,
          ...draft.correction,
        },
        reason: draft.reason,
        expectedRevision: activeBattle.version,
      });
      if (result.status === 'applied') {
        settle('success');
        setHp('');
        setStatus('UNCHANGED');
        setStatusCounter('');
        setMoveSlot('');
        setMovePp('');
        setReason('');
        show({ kind: 'success', text: 'Estado da batalha corrigido e auditado.' });
        onApplied();
        return;
      }
      if (result.status === 'awaiting-approval') {
        settle('success');
        show({
          kind: 'approval',
          text: 'Esta correção espera a aprovação de outro administrador.',
        });
        return;
      }
      if (result.status === 'denied') {
        settle('denied');
        show({ kind: 'error', text: 'Sua sessão não possui autorização para esta correção.' });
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
  const hasStatus = status !== 'UNCHANGED' && status !== 'CLEAR';
  const digits = (value: string) => value.replace(/\D/g, '');

  return (
    <DeskPanel
      title="CORRIGIR ESTADO"
      note="PS, estado e PP de um participante. Motivo obrigatório; tudo fica na auditoria."
    >
      <form className="pd-adjust" onSubmit={submit}>
        <label className="pd-field">
          <span className="pd-field-label">
            <PlateText text="PARTICIPANTE" />
          </span>
          <select
            className="pd-input"
            value={selected.participantId}
            aria-disabled={submitting}
            onChange={(event) => switchParticipant(event.target.value)}
          >
            {participants.map((participant) => (
              <option key={participant.participantId} value={participant.participantId}>
                {participantLine(participant, owned(participant))}
              </option>
            ))}
          </select>
        </label>

        <div className="pd-mon-fields">
          <label className="pd-field">
            <span className="pd-field-label">
              <PlateText text="NOVO PS" />
            </span>
            <input
              className="pd-input pd-num"
              inputMode="numeric"
              value={hp}
              readOnly={submitting}
              placeholder={`opcional · 1 a ${selected.maxHp}`}
              autoComplete="off"
              onChange={(event) => {
                setHp(digits(event.target.value));
                touched();
              }}
            />
          </label>

          <label className="pd-field">
            <span className="pd-field-label">
              <PlateText text="ESTADO" />
            </span>
            <select
              className="pd-input"
              value={status}
              aria-disabled={submitting}
              onChange={(event) => {
                if (submitting) return;
                setStatus(event.target.value as CorrectionStatus);
                touched();
              }}
            >
              <CorrectionStatusOptions />
            </select>
          </label>

          {hasStatus ? (
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="CONTADOR" />
              </span>
              <input
                className="pd-input pd-num"
                inputMode="numeric"
                value={statusCounter}
                readOnly={submitting}
                placeholder="opcional · 0 a 15"
                autoComplete="off"
                onChange={(event) => {
                  setStatusCounter(digits(event.target.value));
                  touched();
                }}
              />
            </label>
          ) : null}

          <label className="pd-field">
            <span className="pd-field-label">
              <PlateText text="GOLPE / PP" />
            </span>
            <select
              className="pd-input"
              value={moveSlot}
              aria-disabled={submitting}
              onChange={(event) => {
                if (submitting) return;
                setMoveSlot(event.target.value);
                setMovePp('');
                touched();
              }}
            >
              <option value="">Não alterar</option>
              {selected.moves.map((move) => (
                <option key={move.slotNo} value={String(move.slotNo)}>
                  {moveLine(move, selectedOwned)}
                </option>
              ))}
            </select>
          </label>

          {moveSlot ? (
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="NOVO PP" />
              </span>
              <input
                className="pd-input pd-num"
                inputMode="numeric"
                value={movePp}
                readOnly={submitting}
                autoComplete="off"
                onChange={(event) => {
                  setMovePp(digits(event.target.value));
                  touched();
                }}
              />
            </label>
          ) : null}
        </div>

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
              touched();
            }}
            placeholder="Explique o que ficou incorreto na batalha."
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
            <PlateText text={submitting ? 'CORRIGINDO…' : 'CORRIGIR'} />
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
          title="CORRIGIR BATALHA"
          subject={playerName}
          lines={confirm.lines}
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
