import { type FormEvent, useId, useMemo, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import type { AdminOperationPrepareInput } from '../../player-api/playerPortalAdminOperationsClient';
import type { AdminPlayerPokemon } from '../../player-api/playerPortalAdminPlayersClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import {
  majorStatusLabel,
  placementLabel,
  rejectionText,
  workflowText,
} from '../../professor/deskLabels';
import { nextRequestId, reasonHint } from '../../professor/deskRules';
import { pointsLabel } from '../../professor/player360/player360View';
import {
  actionAfterSuccess,
  monLine,
  operationDoneText,
  operationSubject,
  operationSummary,
  operationTitle,
} from '../../professor/player360/pokemonConfirm';
import {
  type AdminPokemonAction,
  type AdminPokemonOperationFields,
  buildAdminPokemonOperation,
  capabilityForPokemonAction,
  runAdminPokemonOperation,
} from './adminPokemonOperationWorkflow';

type AdminPokemonOperationsProps = {
  playerId: string;
  /** O nome aprovado do jogador, para o título da confirmação. */
  playerName: string;
  capabilities: readonly string[];
  pokemon: AdminPlayerPokemon[];
  onApplied: () => void;
};

const ACTION_LABEL: Record<AdminPokemonAction, string> = {
  ROSTER: 'TIME / BOX',
  PROGRESS: 'NÍVEL / XP',
  HP: 'PS',
  STATUS: 'ESTADO',
  ARCHIVE: 'ARQUIVAR',
};

const ALL_ACTIONS: AdminPokemonAction[] = ['ROSTER', 'PROGRESS', 'HP', 'STATUS', 'ARCHIVE'];

const MAJOR_STATUSES = ['BURN', 'POISON', 'PARALYSIS', 'SLEEP', 'FREEZE'] as const;

const REASON_MAX = 2000;

/** Os estados de saúde da correção: o código só como valor da opção, o texto pelo `majorStatusLabel`. */
export function MajorStatusOptions() {
  return (
    <>
      <option value="">Sem estado (limpar)</option>
      {MAJOR_STATUSES.map((key) => (
        <option key={key} value={key}>
          {majorStatusLabel(key)}
        </option>
      ))}
    </>
  );
}

function fieldsForPokemon(pokemon: AdminPlayerPokemon | undefined): AdminPokemonOperationFields {
  const placement = pokemon?.placement;
  return {
    placementKind: placement?.kind ?? 'BOX',
    boxNo: placement?.kind === 'BOX' && placement.boxNo !== null ? String(placement.boxNo) : '1',
    slotNo: placement ? String(placement.slotNo) : '1',
    level: pokemon ? String(pokemon.level) : '1',
    xp: pokemon?.xp ?? '0',
    currentHp: pokemon ? String(pokemon.currentHp) : '0',
    majorStatus: '',
    statusCounter: '',
  };
}

/** O Pokémon na versão que os campos copiaram: outra versão (recarga depois de uma ação) refaz os campos. */
const versionOf = (pokemon: AdminPlayerPokemon | undefined) =>
  pokemon ? `${pokemon.id}:${pokemon.revision}` : '';

type Draft = {
  action: AdminPokemonAction;
  pokemon: AdminPlayerPokemon;
  fields: AdminPokemonOperationFields;
  request: AdminOperationPrepareInput;
};

export function AdminPokemonOperations({
  playerId,
  playerName,
  capabilities,
  pokemon,
  onApplied,
}: AdminPokemonOperationsProps) {
  const ids = useId();
  const announce = useDeskAnnounce();
  const activePokemon = useMemo(
    () => pokemon.filter((entry) => entry.status === 'ACTIVE'),
    [pokemon],
  );
  const availableActions = ALL_ACTIONS.filter((action) =>
    capabilities.includes(capabilityForPokemonAction(action)),
  );
  const [selectedPokemonId, setSelectedPokemonId] = useState(activePokemon[0]?.id ?? '');
  const selectedPokemon =
    activePokemon.find((entry) => entry.id === selectedPokemonId) ?? activePokemon[0];
  const [selectedAction, setSelectedAction] = useState<AdminPokemonAction>(
    availableActions[0] ?? 'ROSTER',
  );
  const activeAction = availableActions.includes(selectedAction)
    ? selectedAction
    : (availableActions[0] ?? null);
  const [fields, setFields] = useState<AdminPokemonOperationFields>(() =>
    fieldsForPokemon(selectedPokemon),
  );
  const [fieldsVersion, setFieldsVersion] = useState(() => versionOf(selectedPokemon));
  const [reason, setReason] = useState('');
  const [pendingRequestId, setPendingRequestId] = useState<string | null>(null);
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

  // A ficha recarregou com outra versão deste Pokémon (ou ele saiu dos ativos): os campos voltam aos valores novos
  // e o pedido guardado é outro alvo, então é zerado. A mensagem do último envio fica no painel.
  const currentVersion = versionOf(selectedPokemon);
  if (currentVersion !== fieldsVersion && !submitting) {
    setFieldsVersion(currentVersion);
    setFields(fieldsForPokemon(selectedPokemon));
    setPendingRequestId(null);
    // a confirmação aberta era da versão velha (etapa 8, D12)
    setConfirm(null);
  }

  if (activeAction === null) {
    // só com `pokemon.create` a aba mostra só o Dar Pokémon; sem nenhuma capacidade de Pokémon, uma frase
    if (capabilities.includes('pokemon.create')) return null;
    return (
      <DeskPanel title="MANUTENÇÃO">
        <p className="pd-empty">Esta conta não pode mexer nos Pokémon desta ficha.</p>
      </DeskPanel>
    );
  }

  if (!selectedPokemon) {
    return (
      <DeskPanel title="MANUTENÇÃO">
        <p className="pd-empty">Não há Pokémon ativo nesta ficha.</p>
      </DeskPanel>
    );
  }

  const show = (next: { kind: 'success' | 'approval' | 'error'; text: string }) => {
    setState(next);
    announce(next.text);
  };

  const patchFields = (patch: Partial<AdminPokemonOperationFields>) => {
    setFields((current) => ({ ...current, ...patch }));
    setPendingRequestId(null);
    setState({ kind: 'idle' });
  };

  const switchPokemon = (pokemonId: string) => {
    if (submitting) return;
    const nextPokemon = activePokemon.find((entry) => entry.id === pokemonId);
    setSelectedPokemonId(pokemonId);
    setFields(fieldsForPokemon(nextPokemon));
    setFieldsVersion(versionOf(nextPokemon));
    setReason('');
    setPendingRequestId(null);
    setState({ kind: 'idle' });
  };

  const switchAction = (action: AdminPokemonAction) => {
    if (submitting) return;
    setSelectedAction(action);
    setFields(fieldsForPokemon(selectedPokemon));
    setReason('');
    setPendingRequestId(null);
    setState({ kind: 'idle' });
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    // enquanto o pedido anda, o botão fica com o foco (sem `disabled`) e não abre outra confirmação
    if (submitting) return;
    const requestId = pendingRequestId ?? crypto.randomUUID();
    const built = buildAdminPokemonOperation({
      action: activeAction,
      playerId,
      pokemon: selectedPokemon,
      fields,
      reason,
      requestId,
    });
    if (!built.ok) {
      show({ kind: 'error', text: workflowText(built.message) });
      return;
    }
    setConfirm({ action: activeAction, pokemon: selectedPokemon, fields, request: built.request });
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
      const result = await runAdminPokemonOperation(draft.request);
      if (result.status === 'applied') {
        settle('success');
        setReason('');
        // o arquivado sai da lista: a próxima escolha não começa com ARQUIVAR marcado
        setSelectedAction(actionAfterSuccess(draft.action, availableActions));
        show({ kind: 'success', text: operationDoneText(draft.action, draft.pokemon) });
        onApplied();
        return;
      }
      if (result.status === 'awaiting-approval') {
        settle('success');
        show({
          kind: 'approval',
          text: 'Esta operação espera a aprovação de outro administrador.',
        });
        return;
      }
      if (result.status === 'denied') {
        settle('denied');
        show({ kind: 'error', text: 'Sua sessão não possui autorização para esta operação.' });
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

  const archive = activeAction === 'ARCHIVE';
  const submitLabel = submitting
    ? archive
      ? 'ARQUIVANDO…'
      : 'APLICANDO…'
    : archive
      ? 'ARQUIVAR POKéMON'
      : 'APLICAR CORREÇÃO';
  const hintId = `${ids}-hint`;
  const numberField = (
    label: string,
    key: 'boxNo' | 'slotNo' | 'level' | 'xp' | 'currentHp' | 'statusCounter',
    placeholder?: string,
  ) => (
    <label className="pd-field">
      <span className="pd-field-label">
        <PlateText text={label} />
      </span>
      <input
        className="pd-input pd-num"
        inputMode="numeric"
        value={fields[key]}
        readOnly={submitting}
        onChange={(event) => patchFields({ [key]: event.target.value })}
        autoComplete="off"
        {...(placeholder ? { placeholder } : {})}
      />
    </label>
  );

  return (
    <DeskPanel title="MANUTENÇÃO" note="Motivo obrigatório. Tudo fica registrado na auditoria.">
      <form className="pd-adjust" onSubmit={submit}>
        <label className="pd-field">
          <span className="pd-field-label">
            <PlateText text="POKéMON" />
          </span>
          <select
            className="pd-input"
            value={selectedPokemon.id}
            aria-disabled={submitting}
            aria-describedby={`${ids}-mon`}
            onChange={(event) => switchPokemon(event.target.value)}
          >
            {activePokemon.map((entry) => (
              <option key={entry.id} value={entry.id}>
                {monLine(entry)}
              </option>
            ))}
          </select>
          <span className="pd-hint" id={`${ids}-mon`}>
            {placementLabel(selectedPokemon.placement)} · PS {selectedPokemon.currentHp} · XP{' '}
            {pointsLabel(selectedPokemon.xp)}
          </span>
        </label>

        <fieldset className="pd-choice">
          <legend className="pd-field-label">
            <PlateText text="OPERAÇÃO" />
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
                  <PlateText text={ACTION_LABEL[action]} />
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        {activeAction === 'ROSTER' ? (
          <div className="pd-mon-fields">
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="DESTINO" />
              </span>
              <select
                className="pd-input"
                value={fields.placementKind}
                aria-disabled={submitting}
                onChange={(event) => {
                  if (submitting) return;
                  patchFields({ placementKind: event.target.value as 'TEAM' | 'BOX' });
                }}
              >
                <option value="TEAM">Time</option>
                <option value="BOX">Box</option>
              </select>
            </label>
            {fields.placementKind === 'BOX' ? numberField('BOX', 'boxNo') : null}
            {numberField('ESPAÇO', 'slotNo')}
          </div>
        ) : null}

        {activeAction === 'PROGRESS' ? (
          <div className="pd-mon-fields">
            {numberField('NÍVEL', 'level')}
            {numberField('XP', 'xp')}
          </div>
        ) : null}

        {activeAction === 'HP' ? (
          <div className="pd-mon-fields">{numberField('PS ATUAL', 'currentHp')}</div>
        ) : null}

        {activeAction === 'STATUS' ? (
          <div className="pd-mon-fields">
            <label className="pd-field">
              <span className="pd-field-label">
                <PlateText text="ESTADO" />
              </span>
              <select
                className="pd-input"
                value={fields.majorStatus}
                aria-disabled={submitting}
                onChange={(event) => {
                  if (submitting) return;
                  patchFields({
                    majorStatus: event.target.value as AdminPokemonOperationFields['majorStatus'],
                    ...(event.target.value ? {} : { statusCounter: '' }),
                  });
                }}
              >
                <MajorStatusOptions />
              </select>
            </label>
            {fields.majorStatus
              ? numberField('CONTADOR', 'statusCounter', 'opcional · 0 a 10')
              : null}
          </div>
        ) : null}

        {archive ? (
          <p className="pd-mon-warning">
            O Pokémon sai do Time e da Box e fica arquivado. A confirmação mostra o resumo antes do
            envio.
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
            placeholder="Explique por que esta manutenção está sendo feita."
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
            className={archive ? 'pd-btn pd-btn-danger' : 'pd-btn pd-btn-go'}
            aria-disabled={submitting}
          >
            <PlateText text={submitLabel} />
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
          title={operationTitle(confirm.action)}
          subject={operationSubject(confirm.pokemon, playerName)}
          lines={operationSummary(confirm.action, confirm.pokemon, confirm.fields)}
          reason={confirm.request.reason ?? ''}
          yes="SIM"
          danger={confirm.action === 'ARCHIVE'}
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
