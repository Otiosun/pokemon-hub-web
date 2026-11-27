import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { type ActionLatch, createActionLatch } from '../../console/actionLatch';
import { PlateText } from '../../console/PlateText';
import type {
  AdminPlayer360,
  AdminPlayerPokemon,
} from '../../player-api/playerPortalAdminPlayersClient';
import {
  type AdminRewardCatalogAbility,
  type AdminRewardCatalogEffect,
  type AdminRewardCatalogForm,
  type AdminRewardCatalogNature,
  getAdminRewardCatalog,
} from '../../player-api/playerPortalAdminRewardCatalogClient';
import { DeskConfirm } from '../../professor/DeskConfirm';
import { DeskPanel } from '../../professor/DeskPanel';
import { useDeskAnnounce } from '../../professor/DeskStatus';
import { effectLabel, placementLabel, rejectionText, slugLabel } from '../../professor/deskLabels';
import {
  effectProblem,
  grantPokemonProblem,
  nextRequestId,
  reasonHint,
} from '../../professor/deskRules';
import {
  formOptionLabel,
  GENDER_OPTIONS,
  grantSummary,
  monLine,
  monName,
  type SummaryLine,
} from '../../professor/player360/pokemonConfirm';
import { runAdminPokemonOperation } from './adminPokemonOperationWorkflow';

type Props = {
  playerId: string;
  /** O nome aprovado do jogador, para o título da confirmação. */
  playerName: string;
  capabilities: readonly string[];
  pokemon: AdminPlayerPokemon[];
  effects: AdminPlayer360['effects'];
  onApplied: () => void;
};

type Feedback =
  | { kind: 'idle' }
  | { kind: 'busy' }
  | { kind: 'success' | 'approval' | 'error'; text: string };

type Shown = Exclude<Feedback, { kind: 'idle' } | { kind: 'busy' }>;

const REASON_MAX = 2000;

const CATALOG_TEXT = 'Não foi possível carregar o catálogo de Pokémon.';

function resultMessage(
  result: Awaited<ReturnType<typeof runAdminPokemonOperation>>,
  successText: string,
): Shown {
  if (result.status === 'applied') return { kind: 'success', text: successText };
  if (result.status === 'awaiting-approval') {
    return { kind: 'approval', text: 'Esta operação espera a aprovação de outro administrador.' };
  }
  if (result.status === 'denied') {
    return { kind: 'error', text: 'Sua sessão não possui autorização para esta operação.' };
  }
  return { kind: 'error', text: rejectionText(result.code) };
}

/** O desfecho de uma resposta para o ciclo do pedido (aprovação pendente conta como aceito). */
function outcomeOf(
  result: Awaited<ReturnType<typeof runAdminPokemonOperation>>,
): 'success' | 'rejected' | 'denied' {
  if (result.status === 'applied' || result.status === 'awaiting-approval') return 'success';
  return result.status === 'denied' ? 'denied' : 'rejected';
}

const NETWORK_TEXT = 'Falha de rede. Tentar de novo repete o mesmo pedido, sem duplicar.';

/** O Pokémon na versão que os efeitos miraram: outra versão (recarga) é outro alvo. */
const versionOf = (pokemon: AdminPlayerPokemon | undefined) =>
  pokemon ? `${pokemon.id}:${pokemon.revision}` : '';

/** O que a confirmação mostra e o que o SIM envia (o pedido nasce no primeiro SIM e volta igual depois de falha de rede). */
type Confirm = { title: string; subject: string; lines: SummaryLine[]; reason: string } & (
  | { kind: 'grant'; input: Record<string, unknown> }
  | { kind: 'apply'; pokemon: AdminPlayerPokemon; effectId: string }
  | { kind: 'remove'; pokemon: AdminPlayerPokemon; activeEffectId: string }
);

export function AdminPokemonGrantAndEffects({
  playerId,
  playerName,
  capabilities,
  pokemon,
  effects,
  onApplied,
}: Props) {
  const ids = useId();
  const announce = useDeskAnnounce();
  const canCreate = capabilities.includes('pokemon.create');
  const canEffects = capabilities.includes('pokemon.edit.mechanics');
  const [forms, setForms] = useState<AdminRewardCatalogForm[]>([]);
  const [abilities, setAbilities] = useState<AdminRewardCatalogAbility[]>([]);
  const [natures, setNatures] = useState<AdminRewardCatalogNature[]>([]);
  const [effectCatalog, setEffectCatalog] = useState<AdminRewardCatalogEffect[]>([]);
  const [catalogError, setCatalogError] = useState(false);

  const [formId, setFormId] = useState('');
  const [level, setLevel] = useState('5');
  const [nickname, setNickname] = useState('');
  const [shiny, setShiny] = useState(false);
  const [gender, setGender] = useState('');
  const [natureId, setNatureId] = useState('');
  const [abilityId, setAbilityId] = useState('');
  const [placementKind, setPlacementKind] = useState<'TEAM' | 'BOX'>('TEAM');
  const [boxNo, setBoxNo] = useState('1');
  const [slotNo, setSlotNo] = useState('1');
  const [createReason, setCreateReason] = useState('');
  const [createState, setCreateState] = useState<Feedback>({ kind: 'idle' });

  const selectedForm = forms.find((entry) => entry.formId === formId);
  const formAbilities = useMemo(() => {
    if (!selectedForm) return [];
    return abilities.filter((entry) => selectedForm.abilityIds.includes(entry.abilityId));
  }, [abilities, selectedForm]);
  // a habilidade escolhida que não é desta forma volta a "automática" (como o efeito de hoje fazia)
  const resolvedAbilityId = formAbilities.some((entry) => entry.abilityId === abilityId)
    ? abilityId
    : '';
  const activePokemon = useMemo(
    () => pokemon.filter((entry) => entry.status === 'ACTIVE'),
    [pokemon],
  );
  const [pokemonId, setPokemonId] = useState(activePokemon[0]?.id ?? '');
  const selectedPokemon = activePokemon.find((entry) => entry.id === pokemonId) ?? activePokemon[0];
  const pokemonEffects = useMemo(
    () => effects.filter((effect) => effect.pokemonInstanceId === selectedPokemon?.id),
    [effects, selectedPokemon?.id],
  );
  const [effectId, setEffectId] = useState('');
  const [removeEffectId, setRemoveEffectId] = useState('');
  // o efeito ativo escolhido que não é deste Pokémon volta ao primeiro dele (como o efeito de hoje fazia)
  const resolvedRemoveId = pokemonEffects.some((effect) => effect.id === removeEffectId)
    ? removeEffectId
    : (pokemonEffects[0]?.id ?? '');
  const [effectReason, setEffectReason] = useState('');
  const [effectState, setEffectState] = useState<Feedback>({ kind: 'idle' });
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  /*
   * Ciclo do pedido (decisão da etapa 7, mudança deliberada em relação a hoje, que mandava um id novo a cada envio):
   * o id nasce no primeiro SIM, fica depois de falha de rede (tentar de novo não entrega duas vezes) e é zerado no
   * sucesso, na recusa, em qualquer edição e na troca de alvo. Aplicar e remover têm cada um o seu.
   */
  const [pendingGrantId, setPendingGrantId] = useState<string | null>(null);
  const [pendingApplyId, setPendingApplyId] = useState<string | null>(null);
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);
  const [effectVersion, setEffectVersion] = useState(() => versionOf(selectedPokemon));
  // um SIM = um pedido: as travas nascem no primeiro uso e só abrem quando a resposta chega
  const grantLatch = useRef<ActionLatch | null>(null);
  const effectLatch = useRef<ActionLatch | null>(null);
  // enquanto o pedido anda, os campos ficam só para ler (o foco fica onde está)
  const createBusy = createState.kind === 'busy';
  const effectBusy = effectState.kind === 'busy';
  const clearGrantRequest = () => setPendingGrantId(null);
  const clearEffectRequests = () => {
    setPendingApplyId(null);
    setPendingRemoveId(null);
  };

  // A ficha recarregou com outra versão do Pokémon dos efeitos (ou ele saiu dos ativos): é outro alvo, os pedidos
  // guardados de efeito são zerados. Nunca durante o envio.
  const currentEffectVersion = versionOf(selectedPokemon);
  if (currentEffectVersion !== effectVersion && !effectBusy) {
    setEffectVersion(currentEffectVersion);
    setPendingApplyId(null);
    setPendingRemoveId(null);
    // só a confirmação de efeito era deste alvo; a da entrega continua (etapa 8, D12)
    setConfirm((cur) => (cur?.kind === 'grant' ? cur : null));
  }

  useEffect(() => {
    if (!canCreate && !canEffects) return;
    let active = true;
    void getAdminRewardCatalog()
      .then((result) => {
        if (!active) return;
        if (result.status !== 'ok') {
          setCatalogError(true);
          return;
        }
        const availableForms = result.forms;
        const pokemonEffectsOnly = result.effects.filter((effect) => effect.scope === 'POKEMON');
        setForms(availableForms);
        setAbilities(result.abilities);
        setNatures(result.natures);
        setEffectCatalog(pokemonEffectsOnly);
        setFormId((current) => current || availableForms[0]?.formId || '');
        setEffectId((current) => current || pokemonEffectsOnly[0]?.effectId || '');
      })
      .catch(() => {
        if (active) setCatalogError(true);
      });
    return () => {
      active = false;
    };
  }, [canCreate, canEffects]);

  // a falha do catálogo vai uma vez à região única (carregar não é anunciado)
  useEffect(() => {
    if (catalogError) announce(CATALOG_TEXT);
  }, [announce, catalogError]);

  if (!canCreate && !canEffects) return null;

  const showCreate = (next: Shown) => {
    setCreateState(next);
    announce(next.text);
  };
  const showEffect = (next: Shown) => {
    setEffectState(next);
    announce(next.text);
  };

  const reviewGrant = () => {
    if (createBusy) return;
    const problem = grantPokemonProblem({
      formId,
      level,
      placementKind,
      boxNo,
      slotNo,
      reason: createReason,
      occupied: activePokemon.flatMap((entry) => (entry.placement ? [entry.placement] : [])),
    });
    if (problem) {
      showCreate({ kind: 'error', text: problem });
      return;
    }
    const parsedLevel = Number(level);
    const parsedSlotNo = Number(slotNo);
    const parsedBoxNo = Number(boxNo);
    const target =
      placementKind === 'TEAM'
        ? { placementKind: 'TEAM' as const, boxNo: null, slotNo: parsedSlotNo }
        : { placementKind: 'BOX' as const, boxNo: parsedBoxNo, slotNo: parsedSlotNo };
    const form = forms.find((entry) => entry.formId === formId);
    const nature = natures.find((entry) => entry.natureId === natureId);
    const ability = abilities.find((entry) => entry.abilityId === resolvedAbilityId);
    setConfirm({
      kind: 'grant',
      title: 'DAR POKéMON',
      subject: `${form?.displayName ?? 'Pokémon'} para ${playerName}`,
      lines: grantSummary({
        formName: form ? formOptionLabel(form) : 'Selecionado',
        level: parsedLevel,
        nickname,
        shiny,
        gender,
        natureName: nature ? slugLabel(nature.slug) : null,
        abilityName: ability ? slugLabel(ability.slug) : null,
        destination: placementLabel({
          kind: target.placementKind,
          boxNo: target.boxNo,
          slotNo: target.slotNo,
        }),
      }),
      reason: createReason.trim(),
      input: {
        playerId,
        formId,
        level: parsedLevel,
        nickname: nickname.trim() || null,
        shiny,
        gender: gender || null,
        natureId: natureId || null,
        abilityId: resolvedAbilityId || null,
        target,
      },
    });
  };

  const sendGrant = async (draft: Extract<Confirm, { kind: 'grant' }>) => {
    grantLatch.current ??= createActionLatch();
    if (!grantLatch.current.enter()) return;
    const requestId = pendingGrantId ?? crypto.randomUUID();
    if (pendingGrantId === null) setPendingGrantId(requestId);
    setCreateState({ kind: 'busy' });
    // a resposta só mexe no pedido guardado se ele ainda for este (uma edição pode tê-lo zerado no meio)
    const settle = (outcome: 'success' | 'rejected' | 'denied' | 'network') =>
      setPendingGrantId((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));
    try {
      const result = await runAdminPokemonOperation({
        requestId,
        operationType: 'pokemon.create',
        input: draft.input,
        reason: draft.reason,
      });
      settle(outcomeOf(result));
      const feedback = resultMessage(result, 'Pokémon entregue e registrado na auditoria.');
      showCreate(feedback);
      if (feedback.kind === 'success') {
        setNickname('');
        setShiny(false);
        setGender('');
        setNatureId('');
        setAbilityId('');
        setCreateReason('');
        onApplied();
      }
    } catch {
      settle('network');
      showCreate({ kind: 'error', text: NETWORK_TEXT });
    } finally {
      grantLatch.current.leave();
    }
  };

  const reviewEffect = (mode: 'apply' | 'remove') => {
    if (effectBusy) return;
    const chosen = mode === 'apply' ? effectId : resolvedRemoveId;
    const problem = effectProblem({
      pokemonId: selectedPokemon?.id ?? '',
      effectId: chosen,
      reason: effectReason,
      mode,
    });
    if (problem || !selectedPokemon) {
      showEffect({ kind: 'error', text: problem ?? 'Escolha um Pokémon e um efeito.' });
      return;
    }
    const slug =
      mode === 'apply'
        ? (effectCatalog.find((effect) => effect.effectId === chosen)?.slug ?? '')
        : (pokemonEffects.find((effect) => effect.id === chosen)?.effectSlug ?? '');
    const name = effectLabel(slug);
    const lines = [
      { term: 'Pokémon', value: monLine(selectedPokemon) },
      { term: 'Efeito', value: name },
    ];
    const reason = effectReason.trim();
    setConfirm(
      mode === 'apply'
        ? {
            kind: 'apply',
            title: 'APLICAR EFEITO',
            subject: `${name} em ${monName(selectedPokemon)}`,
            lines,
            reason,
            pokemon: selectedPokemon,
            effectId: chosen,
          }
        : {
            kind: 'remove',
            title: 'REMOVER EFEITO',
            subject: `${name} de ${monName(selectedPokemon)}`,
            lines,
            reason,
            pokemon: selectedPokemon,
            activeEffectId: chosen,
          },
    );
  };

  const sendEffect = async (draft: Extract<Confirm, { kind: 'apply' | 'remove' }>) => {
    effectLatch.current ??= createActionLatch();
    if (!effectLatch.current.enter()) return;
    const pending = draft.kind === 'apply' ? pendingApplyId : pendingRemoveId;
    const setPending = draft.kind === 'apply' ? setPendingApplyId : setPendingRemoveId;
    const requestId = pending ?? crypto.randomUUID();
    if (pending === null) setPending(requestId);
    setEffectState({ kind: 'busy' });
    // a resposta só mexe no pedido guardado se ele ainda for este (uma edição pode tê-lo zerado no meio)
    const settle = (outcome: 'success' | 'rejected' | 'denied' | 'network') =>
      setPending((cur) => (cur === requestId ? nextRequestId(requestId, outcome) : cur));
    const selectedPokemon = draft.pokemon;
    try {
      const result =
        draft.kind === 'apply'
          ? await runAdminPokemonOperation({
              requestId,
              operationType: 'pokemon.effect.apply',
              input: { playerId, pokemonInstanceId: selectedPokemon.id, effectId: draft.effectId },
              reason: draft.reason,
              expectedRevision: selectedPokemon.revision,
            })
          : await runAdminPokemonOperation({
              requestId,
              operationType: 'pokemon.effect.remove',
              input: {
                playerId,
                pokemonInstanceId: selectedPokemon.id,
                activeEffectId: draft.activeEffectId,
              },
              reason: draft.reason,
              expectedRevision: selectedPokemon.revision,
            });
      settle(outcomeOf(result));
      const feedback = resultMessage(
        result,
        draft.kind === 'apply'
          ? 'Efeito aplicado e registrado na auditoria.'
          : 'Efeito removido e registrado na auditoria.',
      );
      showEffect(feedback);
      if (feedback.kind === 'success') {
        setEffectReason('');
        onApplied();
      }
    } catch {
      settle('network');
      showEffect({ kind: 'error', text: NETWORK_TEXT });
    } finally {
      effectLatch.current.leave();
    }
  };

  const plate = (text: string) => (
    <span className="pd-field-label">
      <PlateText text={text} />
    </span>
  );
  const feedback = (state: Feedback) =>
    state.kind === 'success' || state.kind === 'approval' || state.kind === 'error' ? (
      <p className="pd-feedback" data-tone={state.kind}>
        {state.text}
      </p>
    ) : null;
  const catalogProblem = catalogError ? (
    <p className="pd-feedback" data-tone="error">
      {CATALOG_TEXT}
    </p>
  ) : null;
  const waiting = catalogError ? 'Catálogo indisponível' : 'Carregando o catálogo…';
  const createHint = `${ids}-create-hint`;
  const effectHint = `${ids}-effect-hint`;

  return (
    <>
      {canCreate ? (
        <DeskPanel
          title="DAR POKéMON"
          note="Entrega um Pokémon novo ao jogador. Motivo obrigatório; tudo fica na auditoria."
        >
          {catalogProblem}
          <form
            className="pd-adjust"
            onSubmit={(event) => {
              event.preventDefault();
              reviewGrant();
            }}
          >
            <div className="pd-mon-fields">
              <label className="pd-field pd-mon-wide">
                {plate('ESPÉCIE / FORMA')}
                <select
                  className="pd-input"
                  value={formId}
                  aria-disabled={createBusy}
                  onChange={(event) => {
                    if (createBusy) return;
                    setFormId(event.target.value);
                    clearGrantRequest();
                  }}
                >
                  {forms.length > 0 ? (
                    forms.map((form) => (
                      <option key={form.formId} value={form.formId}>
                        {formOptionLabel(form)}
                      </option>
                    ))
                  ) : (
                    <option value="">{waiting}</option>
                  )}
                </select>
              </label>
              <label className="pd-field">
                {plate('NÍVEL')}
                <input
                  className="pd-input pd-num"
                  inputMode="numeric"
                  value={level}
                  readOnly={createBusy}
                  onChange={(event) => {
                    setLevel(event.target.value.replace(/\D/g, ''));
                    clearGrantRequest();
                  }}
                  autoComplete="off"
                />
              </label>
              <label className="pd-field">
                {plate('APELIDO')}
                <input
                  className="pd-input"
                  value={nickname}
                  maxLength={64}
                  readOnly={createBusy}
                  onChange={(event) => {
                    setNickname(event.target.value);
                    clearGrantRequest();
                  }}
                  placeholder="Opcional · sem apelido"
                  autoComplete="off"
                />
              </label>
              <label className="pd-field">
                {plate('SHINY')}
                <select
                  className="pd-input"
                  value={shiny ? 'yes' : 'no'}
                  aria-disabled={createBusy}
                  onChange={(event) => {
                    if (createBusy) return;
                    setShiny(event.target.value === 'yes');
                    clearGrantRequest();
                  }}
                >
                  <option value="no">Não</option>
                  <option value="yes">Sim</option>
                </select>
              </label>
              <label className="pd-field">
                {plate('GÊNERO')}
                <select
                  className="pd-input"
                  value={gender}
                  aria-disabled={createBusy}
                  onChange={(event) => {
                    if (createBusy) return;
                    setGender(event.target.value);
                    clearGrantRequest();
                  }}
                >
                  {GENDER_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label className="pd-field">
                {plate('NATUREZA')}
                <select
                  className="pd-input"
                  value={natureId}
                  aria-disabled={createBusy}
                  onChange={(event) => {
                    if (createBusy) return;
                    setNatureId(event.target.value);
                    clearGrantRequest();
                  }}
                >
                  <option value="">Automática</option>
                  {natures.map((nature) => (
                    <option key={nature.natureId} value={nature.natureId}>
                      {slugLabel(nature.slug)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="pd-field">
                {plate('HABILIDADE')}
                <select
                  className="pd-input"
                  value={resolvedAbilityId}
                  aria-disabled={createBusy}
                  onChange={(event) => {
                    if (createBusy) return;
                    setAbilityId(event.target.value);
                    clearGrantRequest();
                  }}
                >
                  <option value="">Automática</option>
                  {formAbilities.map((ability) => (
                    <option key={ability.abilityId} value={ability.abilityId}>
                      {slugLabel(ability.slug)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="pd-field">
                {plate('DESTINO')}
                <select
                  className="pd-input"
                  value={placementKind}
                  aria-disabled={createBusy}
                  onChange={(event) => {
                    if (createBusy) return;
                    setPlacementKind(event.target.value as 'TEAM' | 'BOX');
                    clearGrantRequest();
                  }}
                >
                  <option value="TEAM">Time</option>
                  <option value="BOX">Box</option>
                </select>
              </label>
              {placementKind === 'BOX' ? (
                <label className="pd-field">
                  {plate('BOX')}
                  <input
                    className="pd-input pd-num"
                    inputMode="numeric"
                    value={boxNo}
                    readOnly={createBusy}
                    onChange={(event) => {
                      setBoxNo(event.target.value.replace(/\D/g, ''));
                      clearGrantRequest();
                    }}
                    autoComplete="off"
                  />
                </label>
              ) : null}
              <label className="pd-field">
                {plate('ESPAÇO')}
                <input
                  className="pd-input pd-num"
                  inputMode="numeric"
                  value={slotNo}
                  readOnly={createBusy}
                  onChange={(event) => {
                    setSlotNo(event.target.value.replace(/\D/g, ''));
                    clearGrantRequest();
                  }}
                  autoComplete="off"
                />
              </label>
            </div>
            <label className="pd-field">
              {plate('MOTIVO')}
              <textarea
                className="pd-input pd-textarea"
                value={createReason}
                readOnly={createBusy}
                onChange={(event) => {
                  setCreateReason(event.target.value);
                  clearGrantRequest();
                }}
                placeholder="Ex.: recompensa de evento"
                maxLength={REASON_MAX}
                rows={4}
                aria-describedby={createHint}
              />
              <span className="pd-hint" id={createHint}>
                {reasonHint(createReason, 1, REASON_MAX)}
              </span>
            </label>
            <div className="pd-adjust-actions">
              <button type="submit" className="pd-btn pd-btn-go" aria-disabled={createBusy}>
                <PlateText text={createBusy ? 'ENTREGANDO…' : 'REVISAR E DAR'} />
              </button>
            </div>
          </form>
          {feedback(createState)}
        </DeskPanel>
      ) : null}

      {canEffects && selectedPokemon ? (
        <DeskPanel
          title="EFEITOS"
          note="Aplicar ou remover um efeito de um Pokémon ativo, com motivo."
        >
          {catalogProblem}
          <div className="pd-adjust">
            <div className="pd-mon-fields pd-effect-fields">
              <label className="pd-field pd-mon-wide">
                {plate('POKéMON')}
                <select
                  className="pd-input"
                  value={selectedPokemon.id}
                  aria-disabled={effectBusy}
                  onChange={(event) => {
                    if (effectBusy) return;
                    setPokemonId(event.target.value);
                    clearEffectRequests();
                  }}
                >
                  {activePokemon.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {monLine(entry)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="pd-field">
                {plate('APLICAR')}
                <select
                  className="pd-input"
                  value={effectId}
                  aria-disabled={effectBusy}
                  onChange={(event) => {
                    if (effectBusy) return;
                    setEffectId(event.target.value);
                    clearEffectRequests();
                  }}
                >
                  {effectCatalog.length > 0 ? (
                    effectCatalog.map((effect) => (
                      <option key={effect.effectId} value={effect.effectId}>
                        {effectLabel(effect.slug)}
                      </option>
                    ))
                  ) : (
                    <option value="">{waiting}</option>
                  )}
                </select>
              </label>
              {pokemonEffects.length > 0 ? (
                <label className="pd-field">
                  {plate('REMOVER')}
                  <select
                    className="pd-input"
                    value={resolvedRemoveId}
                    aria-disabled={effectBusy}
                    onChange={(event) => {
                      if (effectBusy) return;
                      setRemoveEffectId(event.target.value);
                      clearEffectRequests();
                    }}
                  >
                    {pokemonEffects.map((effect) => (
                      <option key={effect.id} value={effect.id}>
                        {effectLabel(effect.effectSlug)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <p className="pd-empty pd-mon-wide">Este Pokémon não tem efeito ativo.</p>
              )}
            </div>
            <label className="pd-field">
              {plate('MOTIVO')}
              <textarea
                className="pd-input pd-textarea"
                value={effectReason}
                readOnly={effectBusy}
                onChange={(event) => {
                  setEffectReason(event.target.value);
                  clearEffectRequests();
                }}
                placeholder="Explique a alteração."
                maxLength={REASON_MAX}
                rows={4}
                aria-describedby={effectHint}
              />
              <span className="pd-hint" id={effectHint}>
                {reasonHint(effectReason, 1, REASON_MAX)}
              </span>
            </label>
            <div className="pd-adjust-actions pd-mon-actions">
              <button
                type="button"
                className="pd-btn pd-btn-go"
                aria-disabled={effectBusy}
                onClick={() => reviewEffect('apply')}
              >
                <PlateText text={effectBusy ? 'ENVIANDO…' : 'APLICAR EFEITO'} />
              </button>
              {pokemonEffects.length > 0 ? (
                <button
                  type="button"
                  className="pd-btn pd-btn-danger"
                  aria-disabled={effectBusy}
                  onClick={() => reviewEffect('remove')}
                >
                  <PlateText text="REMOVER EFEITO" />
                </button>
              ) : null}
            </div>
          </div>
          {feedback(effectState)}
        </DeskPanel>
      ) : null}

      {confirm ? (
        <DeskConfirm
          title={confirm.title}
          subject={confirm.subject}
          lines={confirm.lines}
          reason={confirm.reason}
          yes="SIM"
          danger={confirm.kind === 'remove'}
          onAnswer={(yes) => {
            const draft = confirm;
            setConfirm(null);
            if (!yes) return;
            if (draft.kind === 'grant') void sendGrant(draft);
            else void sendEffect(draft);
          }}
        />
      ) : null}
    </>
  );
}
